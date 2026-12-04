/**
 * 瀏覽器與 dev server 的收尾：孤兒程序清理、profile 目錄清掃。
 *
 * 為什麼拆成獨立檔：visual-check.mjs 已到 865 行（§3 上限 888），而這裡要處理的
 * 是 Windows 特有的兩個洩漏，塞回主檔會直接撞線。
 *
 * 兩個洩漏的實際代價（2026-11-15 實測）：
 *   %TEMP% 積了 82 份 vc-profile-*（每次跑都留一份，每份數十 MB）
 *   系統上留著 56 支沒有視窗的 chrome 孤兒程序
 * 症狀是使用者看到「截圖工具開了一堆空白視窗」，其實是進程沒人收。
 */
import { spawn } from 'node:child_process';
import { readdirSync, rmSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * Windows 的 child.kill() 只終止直接子程序：Chrome 會把工作分給 renderer／gpu／
 * crashpad 這些孫程序，殺掉 launcher 之後它們繼續活著，下次執行再開一份就疊上去。
 * 用 taskkill /T 從根砍整棵樹；非 Windows 維持原本的 signal 行為。
 */
export function killTree(child) {
  if (!child?.pid || child.exitCode !== null) return;
  if (process.platform === 'win32') {
    try {
      spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' }).on('error', () => {});
    } catch {
      /* 程序已經結束，沒有東西可殺 */
    }
    return;
  }
  try {
    child.kill('SIGKILL');
  } catch {
    /* 程序已經結束 */
  }
}

/**
 * 刪掉單次執行用的瀏覽器 profile。
 * Chrome 剛結束時還握著 profile 裡的檔案鎖，rmSync 會拋 EBUSY／EPERM；
 * 呼叫端要自己重試（見 visual-check.mjs 的 finally），這裡只回報成功與否。
 */
export function removeProfileDir(dir) {
  if (!dir) return true;
  try {
    rmSync(dir, { recursive: true, force: true });
    return true;
  } catch {
    return false;
  }
}

const PROFILE_PREFIX = 'vc-profile-';
// 一小時內的 profile 可能屬於同時在跑的另一個實例，不要動
const STALE_MS = 60 * 60 * 1000;

/**
 * 清掃 %TEMP% 裡過期的 profile。
 * Ctrl+C、CI 逾時、程序被砍這幾種中斷都不會走 finally，profile 就永遠留在磁碟上；
 * 下次執行開頭掃一遍，才不會每跑一次就多一份。
 */
export function sweepStaleProfiles(now = Date.now()) {
  const root = os.tmpdir();
  let names = [];
  try {
    names = readdirSync(root);
  } catch {
    return 0;
  }
  let removed = 0;
  for (const name of names) {
    if (!name.startsWith(PROFILE_PREFIX)) continue;
    const target = path.join(root, name);
    try {
      if (now - statSync(target).mtimeMs < STALE_MS) continue;
      rmSync(target, { recursive: true, force: true });
      removed += 1;
    } catch {
      /* 還被別的實例占用就跳過，留給下一輪 */
    }
  }
  return removed;
}

/* ------------------------------------------------------------- CDP 客戶端 */

const truncate = (s, n) => (s.length > n ? `${s.slice(0, n)}…` : s);

// CDP 的 console 參數是 RemoteObject：字串在 value，其他型別只有 description
function remoteArgText(a) {
  if (!a) return '';
  if (a.type === 'string') return String(a.value ?? '');
  return String(a.description ?? a.value ?? '');
}

// 只過濾明確的雜訊來源；不要用寬鬆規則，否則會把真錯誤一起吃掉
const CONSOLE_NOISE = ['[vite]', 'Download the React DevTools', 'React DevTools']
function isIgnorableConsole(text) {
  const head = text.slice(0, 120);
  return CONSOLE_NOISE.some((s) => head.includes(s));
}

export async function launchBrowser(browser) {
  const userDir = path.join(os.tmpdir(), `vc-profile-${Date.now()}`);
  const child = spawn(
    browser,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      // headless 的非活動分頁會被節流：innerText 停在舊佈局值、rAF 被壓到 1s+，
      // 於是「文字已穩定」是假的，截圖才強制渲染出骨架（實測單幀 settle 8.7s、fonts 10.4s）
      '--disable-background-timer-throttling',
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding',
      '--disable-features=CalculateNativeWinOcclusion',
      '--remote-debugging-port=0',
      `--user-data-dir=${userDir}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );

  const wsUrl = await new Promise((resolve, reject) => {
    let buf = '';
    // 逾時也要收掉剛 spawn 的瀏覽器：不殺就留一支沒有視窗的孤兒，重跑幾次疊成一片
    const timer = setTimeout(() => {
      killTree(child);
      removeProfileDir(userDir);
      reject(new Error('瀏覽器 DevTools 沒起來（20s）'));
    }, 20000);
    child.stderr.on('data', (d) => {
      buf += d.toString();
      const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    });
  });

  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', () => {
      killTree(child);
      removeProfileDir(userDir);
      reject(new Error('CDP WebSocket 連線失敗'));
    }, { once: true });
  });

  let seq = 0;
  const pending = new Map();
  const waiters = new Map();
  // 持久監聽：waiters 是一次性的，console／網路錯誤要跨整個 lane 持續收
  const persistent = new Map();

  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(`${msg.error.message}`));
      else resolve(msg.result);
      return;
    }
    const key = `${msg.sessionId ?? ''}:${msg.method}`;
    const waiter = waiters.get(key);
    if (waiter) {
      waiters.delete(key);
      waiter(msg.params);
    }
    const hs = persistent.get(key);
    if (hs) for (const h of [...hs]) h(msg.params);
  });

  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });

  const waitEvent = (method, sessionId, timeoutMs = 15000) =>
    new Promise((resolve, reject) => {
      const key = `${sessionId ?? ''}:${method}`;
      const timer = setTimeout(() => {
        waiters.delete(key);
        reject(new Error(`等待 ${method} 逾時`));
      }, timeoutMs);
      waiters.set(key, (params) => {
        clearTimeout(timer);
        resolve(params);
      });
    });

  const on = (sessionId, method, handler) => {
    const key = `${sessionId ?? ''}:${method}`;
    if (!persistent.has(key)) persistent.set(key, new Set());
    persistent.get(key).add(handler);
    return () => persistent.get(key)?.delete(handler);
  };

  return { child, ws, send, waitEvent, on, userDir };
}

/** 開一個分頁當 worker：整條 lane 共用，之後只換 hash，不重新載入 */
export async function openWorker(cdp) {
  const { send } = cdp;
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Page.enable', {}, sessionId);
  await send('Runtime.enable', {}, sessionId);
  await send('Log.enable', {}, sessionId);
  await send('Network.enable', {}, sessionId);
  // headless 會把「沒有焦點的分頁」當背景頁：rAF 被壓到 1s+、計時器降頻，
  // 於是「等兩帧渲染」變成等好幾秒（實測單幀 3.3s）。這兩道是頁面級的正規解法。
  await send('Emulation.setFocusEmulationEnabled', { enabled: true }, sessionId).catch(() => {});

  // 用 CDP 事件取代正則嗅探 innerHTML：正則抓不到 React warning、chunk 404、CSP 拒絕
  const events = [];
  // loadingFailed 只給 requestId，沒有 URL；要自己建表才查得出是哪個資源掛了
  const reqUrls = new Map();
  const unsubs = [
    cdp.on(sessionId, 'Network.requestWillBeSent', (p) => {
      if (p.requestId && p.request?.url) reqUrls.set(p.requestId, p.request.url);
    }),
    cdp.on(sessionId, 'Runtime.consoleAPICalled', (p) => {
      if (p.type !== 'error' && p.type !== 'warning' && p.type !== 'assert') return;
      const text = (p.args ?? '').map(remoteArgText).join(' ').trim();
      if (!text || text === '%c' || isIgnorableConsole(text)) return;
      // dev 環境的更新檢查會撞 GitHub API 限流（403），那是環境不是畫面問題：降成警告
      const level = text.includes('[更新檢查]') ? 'update' : p.type === 'assert' ? 'error' : p.type;
      events.push({ kind: 'console', level, text: truncate(text, 400) });
    }),
    cdp.on(sessionId, 'Log.entryAdded', (p) => {
      const e = p.entry ?? {};
      if (e.level !== 'error' && e.level !== 'warning') return;
      const text = String(e.text ?? '').trim();
      const url = String(e.url ?? '');
      if (!text || isIgnorableConsole(text)) return;
      // favicon 在 dev 幾乎必然 404，報它只會訓練使用者忽略紅字
      if (/\/favicon\.ico(\?|$)/.test(url)) return;
      events.push({ kind: 'log', level: e.level, source: e.source ?? '', text: truncate(text, 400), url });
    }),
    cdp.on(sessionId, 'Network.loadingFailed', (p) => {
      // ERR_ABORTED 是 hash 切場景與主動取消造成的正常現象，不算錯誤
      if (p.errorText === 'net::ERR_ABORTED') return;
      const url = reqUrls.get(p.requestId) ?? '';
      if (/\/favicon\.ico(\?|$)/.test(url)) return;
      events.push({
        kind: 'network',
        level: 'error',
        text: `${p.type ?? 'resource'} ${p.errorText ?? 'failed'}`,
        url,
      });
    }),
  ];

  // target 關掉後 handler 與 events 還被 persistent Map 引用著：一定要有 cleanup
  const cleanup = () => {
    for (const off of unsubs) off();
    reqUrls.clear();
    events.length = 0;
  };

  return { targetId, sessionId, warm: false, sizeKey: '', events, cleanup };
}

