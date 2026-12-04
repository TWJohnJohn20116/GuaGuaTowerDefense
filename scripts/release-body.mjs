#!/usr/bin/env node
/**
 * 從 CHANGELOG.md 抽出「本次版本」那一段，寫進 GitHub Actions 的 step output，
 * 讓 Release 頁面直接顯示更新內容，而不是一句「詳見 CHANGELOG.md」。
 *
 * 版本對應：package.json 的 0.0.0-dev.N → CHANGELOG 的 ## [dev-000N]。
 * 找不到就退回一句提示，不要讓 release 因為日誌格式而失敗。
 */
import { appendFileSync, readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const match = /^0\.0\.0-dev\.(\d+)$/.exec(pkg.version);
const display = match ? `dev-${match[1].padStart(4, '0')}` : pkg.version;

const lines = readFileSync('CHANGELOG.md', 'utf8').split(/\r?\n/);
const heading = `## [${display}]`;

const body = [];
let inside = false;
for (const line of lines) {
  if (line.startsWith('## [')) {
    if (inside) break;
    if (line.startsWith(heading)) { inside = true; continue; }
  }
  if (inside) body.push(line);
}

const text = body.join('\n').trim() || `詳見 [CHANGELOG.md](CHANGELOG.md)（找不到 ${display} 段落）`;

const out = process.env.GITHUB_OUTPUT;
if (out) {
  appendFileSync(out, `body<<__RELEASE_BODY_EOF__\n${text}\n__RELEASE_BODY_EOF__\n`);
} else {
  console.log(text);
}
