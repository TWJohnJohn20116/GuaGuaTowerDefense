# 瓜瓜塔防 更新日誌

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
