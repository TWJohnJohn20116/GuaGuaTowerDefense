/**
 * 邊界棘輪（boundary ratchet）
 *
 * 規則：模擬層 src/store/gameLoop/** 只能依賴純資料／工具與自己的型別，
 * 不得 import 其他 store（talentStore／statsStore／tutorialStore／achievementStore…）
 * 或 services（音效、存檔…）。模擬層要的是「開局快照」與「領域事件」，
 * 不是即時讀取局外狀態（見 docs/research/2027-01-02-architecture-refactor-blueprint.md §2）。
 * 例外（P3 prefsStore 抽出後）：gameLoop 的 orchestrator 可讀寫 @/store/prefsStore 的 gameSpeed，
 * 因為「遊戲速度」是每幀控制輸入（原本就在 GameStore 狀態內），不是局外養成資料。
 *
 * 規則二：引擎層 src/engine/** 不得 import store 實作、services、components、react、zustand；
 * 只允許純資料／工具／型別（@/store/gameStoreUtils、gameStoreWindHelper、gameStoreTypes、gameLoop/pathHelpers）。
 *
 * 用法：node scripts/ci/boundaries.mjs
 * 基準只准降不准升；修掉一條就把 BASELINE 往下調。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const LOOP_DIR = path.join(ROOT, 'src/store/gameLoop');
const ENGINE_DIR = path.join(ROOT, 'src/engine');

/** 現況基準（2027-01-02 P2 完成後）：0 條，只能維持或往下（目前已是 0）。 */
const BASELINE = 0;

const IMPORT_RE = /^\s*import\s+(?:type\s+)?(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/gm;

function collect(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collect(full, out);
    else if (entry.name.endsWith('.ts')) out.push(full);
  }
  return out;
}

/** 回傳違規原因；允許則回傳 null。gameStoreUtils／gameStoreWindHelper／gameStoreTypes 是純工具與型別，不算 store。 */
function violation(spec) {
  if (spec === '@/store/prefsStore') return null; // P3：gameSpeed 是每幀控制輸入
  if (spec.startsWith('@/services/')) return 'services';
  const isStorePath = spec.startsWith('@/store/') || spec.startsWith('../');
  const last = spec.split('/').pop() ?? '';
  if (isStorePath && last.endsWith('Store')) return 'store';
  return null;
}

/** 引擎層允許的 store 路徑（純工具／型別，不是 store 實作） */
const ENGINE_ALLOWED_STORE = ['@/store/gameStoreUtils', '@/store/gameStoreWindHelper', '@/store/gameStoreTypes', '@/store/gameLoop/pathHelpers'];

/** 引擎層邊界：回傳違規原因；允許則回傳 null */
function engineViolation(spec) {
  if (spec === 'react' || spec.startsWith('react/') || spec === 'react-dom' || spec.startsWith('react-dom/')) return 'react';
  if (spec === 'zustand' || spec.startsWith('zustand/')) return 'zustand';
  if (spec.startsWith('@/services/')) return 'services';
  if (spec.startsWith('@/components/')) return 'components';
  if (spec.startsWith('@/store/')) {
    if (ENGINE_ALLOWED_STORE.some((p) => spec === p || spec.startsWith(p + '/'))) return null;
    return 'store';
  }
  if (/(^|\/)store\//.test(spec)) return 'store';
  return null;
}

const files = collect(LOOP_DIR);
const rows = [];
for (const file of files) {
  const text = fs.readFileSync(file, 'utf8');
  for (const m of text.matchAll(IMPORT_RE)) {
    const kind = violation(m[1]);
    if (kind) rows.push({ file: path.relative(ROOT, file), spec: m[1], kind });
  }
}

console.log(`\n[邊界棘輪] 掃描 ${files.length} 個 gameLoop 檔，違規 import ${rows.length} 條（上限 ${BASELINE}）\n`);
for (const r of rows) console.log(`  ${r.file}: ${r.spec}  [${r.kind}]`);

if (rows.length > BASELINE) {
  console.error('\n✗ 模擬層新增了對 store／services 的 import——請改用開局快照（MatchModifiers）或領域事件。');
  process.exitCode = 1;
} else if (rows.length < BASELINE) {
  console.log(`\n✓ 已低於上限，請把 BASELINE 調降為 ${rows.length} 以鎖住成果。`);
} else {
  console.log('\n✓ 持平');
}

const engineFiles = collect(ENGINE_DIR);
const engineRows = [];
for (const file of engineFiles) {
  const text = fs.readFileSync(file, 'utf8');
  for (const m of text.matchAll(IMPORT_RE)) {
    const kind = engineViolation(m[1]);
    if (kind) engineRows.push({ file: path.relative(ROOT, file), spec: m[1], kind });
  }
}

console.log(`\n[引擎邊界] 掃描 ${engineFiles.length} 個 engine 檔，違規 import ${engineRows.length} 條（上限 0）\n`);
for (const r of engineRows) console.log(`  ${r.file}: ${r.spec}  [${r.kind}]`);
if (engineRows.length > 0) {
  console.error('\n✗ engine 層不得 import store 實作／services／components／react／zustand。');
  process.exitCode = 1;
} else {
  console.log('\n✓ 引擎邊界 0 條');
}
