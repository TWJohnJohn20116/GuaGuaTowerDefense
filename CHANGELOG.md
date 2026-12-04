# 瓜瓜塔防 更新日誌

## [dev-0004] - 2026-12-04
### 修正 Tauri 版本字段與發版參數

- `tauri.conf.json` 的 `version` 改回 semver 字串：Tauri 2 不接受 `"../package.json"`，會報 `must be a semver string`。
- `bump:dev` 補上 `tauri.conf.json` 的同步，版本仍是一條命令。
- `release.yml` 移除 `tauri-action` 不認識的 `includeUpdaterArtifacts` 輸入。

## [dev-0003] - 2026-12-04
### 修復發版流程並開放打 tag

- `release.yml` 的 Node 由 20 改 24，與 CI 一致，避免 `npm ci` 因 lock 版本不符而紅。
- 關閉 `createUpdaterArtifacts`：repo 沒有 `TAURI_SIGNING_PRIVATE_KEY`，簽名會讓 release 直接失敗。
- `releaseBody` 改回引用 CHANGELOG；tag 格式定為 `v<package.json 的 version>`。

## [dev-0002] - 2026-12-04
### 版本號收斂為單一真相源

- 版本號只寫在 `package.json`；`tauri.conf.json` 改引用 `../package.json`，`APP_VERSION` 由 `package.json` 推導。
- 新增 `scripts/bump-dev-version.mjs`（`npm run bump:dev -- "說明"`）：一條命令同步 5 個檔案並插入日誌段。
- 測試改為「格式 + 推導一致」斷言，不再寫死數字。

## [dev-0001] - 2026-12-04
### 版本號改為遞增制

- 版本號改為 `dev-NNNN` 遞增：每次改動 +1，並在本檔新增一段。
- 建置元資料同步為 `0.0.0-dev.NNNN`；Cargo 與 Tauri 要求合法 semver，不能直接寫 `dev-NNNN`。
- 顯示層 `APP_VERSION` 與版本斷言一併同步。

## [dev-0000] - 2026-12-04
### 初始

- 版本號起始值。
