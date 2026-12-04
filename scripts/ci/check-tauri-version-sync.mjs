#!/usr/bin/env node
/**
 * 檢查 Tauri 的 npm 包與 Rust crate 的 major.minor 是否一致。
 *
 * Tauri CLI 在 build 前會做同樣的檢查，不一致直接失敗——但那要等到打 tag
 * 才會發現。這支把它提早到每次 CI，讓 main 上的 lock 一直是對的，
 * release 就不必再跑 cargo update（那會讓同一個 tag 的產物不可複現）。
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

const PAIRS = [
  ['tauri', '@tauri-apps/api'],
  ['tauri-plugin-shell', '@tauri-apps/plugin-shell'],
  ['tauri-plugin-updater', '@tauri-apps/plugin-updater'],
  ['tauri-plugin-process', '@tauri-apps/plugin-process'],
];

const cargoLock = read('src-tauri/Cargo.lock');
const pkgLock = JSON.parse(read('package-lock.json'));

const crateVersion = (name) => {
  const m = new RegExp(`name = "${name}"\\r?\\nversion = "([^"]+)"`).exec(cargoLock);
  return m ? m[1] : null;
};
const npmVersion = (name) => pkgLock.packages?.[`node_modules/${name}`]?.version ?? null;
const minor = (v) => (v ? v.split('.').slice(0, 2).join('.') : null);

let failed = false;
for (const [crate, pkg] of PAIRS) {
  const c = crateVersion(crate);
  const n = npmVersion(pkg);
  if (!c || !n) {
    console.log(`⚠️  找不到版本：${crate}=${c} / ${pkg}=${n}`);
    failed = true;
    continue;
  }
  const ok = minor(c) === minor(n);
  console.log(`${ok ? '✓' : '✗'} ${crate} ${c} : ${pkg} ${n}`);
  if (!ok) failed = true;
}

if (failed) {
  console.error('\nTauri 的 npm 包與 Rust crate 的 major.minor 不一致，tauri build 會失敗。');
  console.error('修法：調整 src-tauri/Cargo.toml 的 ~ 約束或 package.json 的版本，讓兩邊 minor 相同。');
  process.exit(1);
}
console.log('\n✓ Tauri 版本全部對齊');
