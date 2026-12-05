# 瓜瓜塔防 更新日誌

## [dev-0024] - 2026-12-05
### 超限檔拆分（三）：nodeLibrary

- `nodeLibrary.ts` 1217 → 361 行。拆成三檔：`nodeLibraryParts`（埠／參數輔助／事件表，112 行）、`nodeLibraryExtraSpecs`（第二輪節點規格，757 行）、主檔只留核心規格與組裝。
- 沒有造成循環：輔助先下沉到 parts，規格檔與主檔都往 parts 取用；主檔仍是節點規格的唯一對外入口（`nodeSpec`／`nodeSpecsByCategory`／`eventSpecByHook`／`defaultParams` 路徑不變）。

## [dev-0023] - 2026-12-05
### 超限檔拆分（二）：gameStoreActions

- `gameStoreActions.ts` 897 → 787 行。把「融合系統」（`enterFusionMode`／`cancelFusion`／`fuseTowers`）整組搬到 `gameStoreFusionActions.ts`，行為零改動。
- 新增 `gameStoreActionDeps.ts` 放 `GetState`／`SetState`，兩個 slice 共用同一份簽名。
- 搬移後清掉三個孤兒 import（`getFusionRecipe`／`isFusionTower`／`computeFusionCost`）。

## [dev-0022] - 2026-12-05
### 超限檔拆分（一）：GraphCanvas

- `GraphCanvas.tsx` 939 → 755 行（上限 888）。把幾何常數、內部型別與 15 個純函式整段搬到 `graphCanvasGeometry.ts`，行為零改動。
- 只搬移、不改邏輯：常數數值、貝茲曲線演算法、文字裁切、矩形相交判定全部原樣。
- `GraphSelection`／`GraphCanvasProps` 留在原檔，維持 `GraphPage` 的 import 路徑不變。

## [dev-0021] - 2026-12-05
### 卡片家族與空狀態稽核

- 稽核 8 個 `*Card` 元件與 3 套 Empty API，結論是**不該收斂**：卡片是四種互動語意（密集列／Deck 卡／內容卡／CANDY 凸起磚），空狀態三套各對應一種版面情境。
- 推翻兩個前提：`SelectionCardFrame` 是舊玻璃設計（只剩 2 檔在用），併進去等於設計倒退；`DifficultyPicker` 被誤判為空狀態，實際是難度選項按鈕。
- 報告：`docs/research/2026-12-05-card-family-and-empty-state-audit.md`。下一步改做超限檔拆分。

## [dev-0020] - 2026-12-05
### 共用元件行為測試

- 這個 repo 原本 174 個測試全是純邏輯，沒有任何元件測試；本輪新增 4 個，覆蓋 `ConfirmDialog`、`SearchField`、`StatusLine`、`FilterChipGroup`。
- `ConfirmDialog` 的熱鍵是唯一有分支的邏輯：Esc 取消、Enter 確認、可被自訂解析器完全接管；壞了會同時影響戰績清空與天賦重置，優先補測。
- 測試一律用行為斷言（真的按鍵、真的點擊、檢查 data-active 與回呼），不讀原始碼字串。

## [dev-0019] - 2026-12-05
### 共用 UI 元件收斂（第三批）

- 新增 `hl.FilterChipGroup`：皮膚／成就／回放／戰績四條篩選列共 8 處「選項陣列 → 一排 Chip」收斂成一顆。
- 需要維持原版面時傳 `className="contents"`，讓 Chip 直接參與父層 flex，不多一層容器、不改變換行行為。
- 視覺驗證：4 個場景 1600x900 全部正常，篩選列、稀有度列、頁籤列與三組戰績條件的排位與原本一致。

## [dev-0018] - 2026-12-05
### 視覺驗證假 PASS 修復

- 根因：截圖工具只等「文字 > 120 字且穩定」，但載入畫面自己就有品牌字、提示與版號，字數早就超標，於是 19 個場景有 11 個拍到骨架仍判 PASS。
- `Loading` 加上 `data-scene-loading`；`App` 把目前場景寫進 `<html data-scene>`，轉場容器標記 `data-scene-root`。
- `visual-check` 改為同時要求「場景標記相符 + 載入標記消失 + 轉場 opacity 達 1」才截圖，逾時直接判 FAIL，不再靜默給假綠。
- 實測 19/19 全部為真實內容，總耗時 14.5s（修正前 18.0s，且其中 11 幀是假的）。

## [dev-0017] - 2026-12-05
### 共用 UI 元件收斂（第二批）

- 新增 `ui/ConfirmDialog`：戰績清空與天賦重置兩份確認框共用同一套外殼（遮罩、置中 Deck notch、警示章、直向全寬按鈕、Esc／Enter 熱鍵），標題與內容由呼叫端傳入，熱鍵解析器可覆寫。
- `StatsClearConfirmDialog`、`ResetConfirmModal` 改為只負責文案與內容，各自減少約 25 行重複樣板。
- 視覺驗證：天賦重置框以 fiber onClick 開啟後截圖，警示章、標題、說明、點數列、不可逆提示、主行動與取消按鈕版位均與原本一致；戰績清空框需先有對戰紀錄才會出現觸發按鈕，本次僅做到標記層等價核對。

## [dev-0016] - 2026-12-05
### 共用 UI 元件收斂（第一批）

- 新增 `ui/SearchField`：圖鑑與設定各一份 SearchBox 收斂成一顆，以 `variant` 保留 hardline／candy 兩種 token，外觀逐字搬移。
- 新增 `ui/StatusLine`：AboutTab 單行、AboutUpdatePanel 雙行兩份狀態列收斂成一顆，`desc` 可選。
- `hl/data.tsx` 新增 `TopStat`：商店／皮膚／戰績／天賦四份逐字相同的頂列統計收斂成一顆，`value` 放寬為 `string | number`。
- 修改 9 檔淨減 126 行（+60／−186），另新增兩個共用件 113 行，合計 +173／−186（淨減 13 行）。視覺驗證：受影響 6 個場景 1600x900 正常渲染，搜尋框與頂列統計外觀不變。

## [dev-0015] - 2026-12-05
### 依賴 PR 審核與 Dependabot 收斂

- 審核 4 張 Dependabot PR：`actions/cache` 4→6、`zustand` 4.5.7→5.1.0、`framer-motion` 11.18→14.13 三張 CI 綠；`@vitejs/plugin-react` 6.3.0 因 peer `vite@^8` 與現行 vite 5.4.21 衝突，8 個 job 全紅。
- 關閉 #10 並在 `dependabot.yml` 擋掉 `@vitejs/plugin-react` 的 major，等專屬的 vite 5 → 8 升級 PR 一起處理。
- 修正 `dependabot.yml` 檔頭註解：原本寫「本機要重跑 npm run check」，與 §13.9「本機不得編譯／測試」衝突。

## [dev-0014] - 2026-12-04
### Release 頁面自動帶更新日誌

- `releaseBody` 不再寫死「詳見 CHANGELOG.md」，改由 `scripts/release-body.mjs` 從 CHANGELOG 抽出本次版本段落。
- 找不到對應段落時退回一句提示，不會讓 release 因日誌格式而失敗。

## [dev-0013] - 2026-12-04
### 打 tag 後不再等 release

- release 要跑 Windows 的 Rust 編譯，5–15 分鐘；打完 tag 立刻回報 run id 並繼續下一件事。
- 紅燈當下一件事修，不再阻塞等待。

## [dev-0012] - 2026-12-04
### release 不再改 lock

- `Cargo.lock` 已回填對齊版本（`tauri` 2.12.7 ↔ `@tauri-apps/api` 2.12.x、`plugin-process` 2.4.0）。
- `release.yml` 移除 `cargo update`：同一個 tag 現在產出同一份依賴，可複現。
- 新增 `scripts/ci/check-tauri-version-sync.mjs` 並接進 CI 靜態檢查，npm 與 crate 的 minor 不一致就紅。

## [dev-0011] - 2026-12-04
### 匯出對齊後的 Cargo.lock

- 為移除 release 時的 `cargo update`（不可複現），先讓流程把對齊後的 lock 上傳成 artifact。
- 取回後提交到 `main`，之後 release 只讀 lock。

## [dev-0010] - 2026-12-04
### 版本號系統完善

- release 流程校驗 tag 與 `package.json` 一致，不一致直接停，避免發出「tag 說 10、安裝包是 9」的版本。
- 新增測試：`CHANGELOG.md` 首段版本必須等於 `APP_VERSION`。
- `bump:dev` 支援 `--dry-run`，並在結尾列出待提交的六個檔案。

## [dev-0009] - 2026-12-04
### release workflow 補寫入權限

- `GITHUB_TOKEN` 預設只有讀取權限，建立 Release 時報 `Resource not accessible by integration`。
- `release.yml` 加上 `permissions: contents: write`。

## [dev-0008] - 2026-12-04
### 鎖定 Tauri crate 的 minor

- `^2.12` 讓 cargo 解析到 2.13.0，反而離 npm 的 2.12.4 更遠。
- 四個 Tauri crate 改用 `~` 鎖 minor：`~2.12`／`~2.6`／`~2.14`／`~2.4`，與 npm 包對齊。
- `plugin-process` 一併處理（2.3.1 → 2.4.x）。

## [dev-0007] - 2026-12-04
### release 前對齊 Cargo.lock 的 Tauri 版本

- `Cargo.toml` 的約束改了，但 `Cargo.lock` 仍鎖著舊版；Tauri CLI 讀的是 lock 解析後的版本，所以照樣判不匹配。
- `release.yml` 在 build 前加 `cargo update -p tauri`／`-p tauri-plugin-shell`／`-p tauri-plugin-updater`，把 lock 解到約束內的最新版。

## [dev-0006] - 2026-12-04
### 對齊 Tauri npm 與 Rust 版本

- `tauri` crate 由 `2` 提到 `2.12`、`tauri-plugin-shell` 到 `2.6`、`tauri-plugin-updater` 到 `2.14`，與 npm 包的 minor 對齊。
- Tauri CLI 要求 npm 與 Rust 的 major/minor 一致，否則 build 直接失敗；這個問題第一次打 tag 才暴露。

## [dev-0005] - 2026-12-04
### 修正 semver 前導零

- 版本元資料改為 `0.0.0-dev.5`：semver 的數字識別碼不得有前導零，Rust 解析器會直接拒絕 `0.0.0-dev.0004`，npm 卻放行。
- 顯示層仍補零成 `dev-0005`；`bump:dev` 改成「元資料不補零、顯示補零」。
- 這解釋了前兩次 release 都卡在 `must be a semver string`。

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
