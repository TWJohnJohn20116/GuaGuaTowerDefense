#!/usr/bin/env node
/**
 * dev 版本遞增：讀 package.json 的 `0.0.0-dev.NNNN`，+1 並同步所有寫死版本的地方。
 *
 * 用法：
 *   npm run bump:dev -- "這次改了什麼"
 *
 * 為什麼需要這支：版本號散在 5 個檔案（package.json、package-lock.json 兩處、
 * Cargo.toml、Cargo.lock 的本包），人工同步漏一處就是 CI 紅。
 * tauri.conf.json 與 APP_VERSION 已改成自動跟隨，不在此列。
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const touched = [];
const write = (p, s) => {
  touched.push(p);
  if (!dryRun) writeFileSync(join(root, p), s, 'utf8');
};

const pkgRaw = read('package.json');
const current = JSON.parse(pkgRaw).version;
const match = /^0\.0\.0-dev\.(\d+)$/.exec(current);
if (!match) {
  console.error(`package.json 的版本不是 0.0.0-dev.NNNN：${current}`);
  process.exit(1);
}

const nextNum = Number(match[1]) + 1;
// semver 的數字識別碼不得有前導零（0.0.0-dev.0004 會被 Cargo/Tauri 拒絕），顯示層才補零
const nextFull = `0.0.0-dev.${nextNum}`;
const nextDisplay = `dev-${String(nextNum).padStart(4, '0')}`;
const note = args.filter((a) => a !== '--dry-run').join(' ').trim() || '變更';

// 1) package.json
write('package.json', pkgRaw.replace(`"version": "${current}"`, `"version": "${nextFull}"`));

// 2) package-lock.json（根套件與 packages[""] 兩處）
const lock = read('package-lock.json');
write('package-lock.json', lock.split(`"version": "${current}"`).join(`"version": "${nextFull}"`));

// 3) Cargo.toml
const cargoToml = read('src-tauri/Cargo.toml');
write('src-tauri/Cargo.toml', cargoToml.replace(`version = "${current}"`, `version = "${nextFull}"`));

// 3b) tauri.conf.json：Tauri 2 要求 semver 字串，不能用路徑引用 package.json
const tauriConf = read('src-tauri/tauri.conf.json');
write('src-tauri/tauri.conf.json', tauriConf.replace(`"version": "${current}"`, `"version": "${nextFull}"`));

// 4) Cargo.lock：只改本包，依賴的 1.2.0 之類不動
const cargoLock = read('src-tauri/Cargo.lock');
write(
  'src-tauri/Cargo.lock',
  cargoLock.replace(
    /(name = "guagua-tower-defense"\r?\nversion = ")[^"]+(")/,
    `$1${nextFull}$2`,
  ),
);

// 5) CHANGELOG 頂部插一段
const changelog = read('CHANGELOG.md');
const date = new Date().toISOString().slice(0, 10);
const section = `## [${nextDisplay}] - ${date}\n### ${note}\n\n- \n\n`;
const heading = /(^# .*\r?\n\r?\n)/;
write('CHANGELOG.md', heading.test(changelog)
  ? changelog.replace(heading, `$1${section}`)
  : `${section}${changelog}`);

if (dryRun) {
  console.log(`🔎 dry-run：${current} → ${nextFull}（顯示 ${nextDisplay}），沒有寫入任何檔案`);
} else {
  console.log(`✅ ${current} → ${nextFull}（顯示 ${nextDisplay}）`);
}
console.log(`   受影響：${touched.join('、')}`);
console.log('   自動跟隨：APP_VERSION（推導）、測試斷言');
if (!dryRun) {
  console.log(`   提交：git add ${touched.join(' ')}`);
  console.log('   下一步：補 CHANGELOG 那一段的條目，然後 commit + push');
}
