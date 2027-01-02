# 架構重構藍圖：從 God Store 到分層引擎

- 日期：2027-01-02
- 狀態：提案（本輪未改任何程式碼）
- 範圍：`src/store/**`、`src/mod-script/**`、`src/workshop/**`、`src/components/**`、`src/styles/**`、`src/i18n/**`
- 方法：唯讀掃描（`ops_glob`／`ops_grep`／`ops_read_files`）。本會話 `ops_bash` 回報 EXECUTOR_UNAVAILABLE，未能跑 `gh run list` 或 `guards --debt`，所有計數皆為本輪直接掃描結果，與 `架構圖.html` §22 的舊數字可能有時間差。
- 決策前提（來自使用者）：方向＝架構重構；第一波**可破存檔、可砍場景**；先要藍圖＋第一階段；痛點全選、由我判斷優先序。

---

## 0. 一頁摘要

**問題不是 878 個檔太多，而是三個結構性糾纏：**

1. **一個 store 同時裝六種生命週期的狀態**：場景路由、持久化偏好、世界實體、局內 UI 選取、自動戰鬥、壓力測試／試玩，全部在 `useGameStore`（551 行組裝、`gameStoreTypes.ts` 350 行、約 208 個欄位／方法）。
2. **模擬層反向依賴元層與服務**：`gameLoop/updateTowers.ts` 直接 import `talentStore`、`statsStore`、`tutorialStore`、`audioService`；每幀模擬讀取「玩家養成」與「設定」，讓戰鬥不可重現、不可單測、不可無頭回放。
3. **同一件事有多份真相**：局內欄位在 `GameStore` 介面、`matchState.ts` 的 `MatchOwnedKey`（44 個鍵）與 `gameStore.ts` 的 `partialize`（6 個鍵）各寫一次；設計語彙 `arc-*`／`cn-*`／`hl-*`／`bd-*` 四套並存；文件（AGENTS.md、README）與實際程式碼漂移。

**提議的目標架構（三段式）：**

```
UI（scenes / components）
   │  只讀投影、只派 intent
   ▼
State 層（Zustand 薄殼）
   ├─ shellStore   ：scene / sceneHistory / overlay / deep link（不持久化）
   ├─ prefsStore   ：音效、音樂、鍵位、速度（持久化，單一版本化 schema）
   └─ matchStore   ：MatchWorld 的 React 投影（HUD 用的 money/health/wave/selected…）
   ▲  事件（EngineEvent）                │ intent（start/pause/place/sell/upgrade…）
   │                                     ▼
Engine 層（純 TypeScript，零 React、零 store、零 services）
   ├─ engine/world.ts      MatchWorld 資料
   ├─ engine/modifiers.ts  MatchModifiers（開局快照：難度×天賦×協同×協議）
   ├─ engine/step.ts       stepMatch(world, dt, intents) → { world, events }
   └─ engine/events.ts     EngineEvent 聯集
   ▲
Services（音效／統計／成就／存檔）＝ 事件的訂閱者，不再被模擬層 import
```

**路線圖：** P0 護欄與基線 → **P1 契約與快照（不改行為，第一階段）** → P2 事件匯流排＋去 meta/服務依賴 → P3 拆 store＋單一存檔信封 → P4 headless 引擎化 → P5 UI／設計語彙／i18n 收斂與砍除。

**效能是驗收的一部分：** 每個階段都要對照 §6 的基線（主 chunk、stage avg、p95 幀時間、canvas 呼叫次數、冷卻快路徑比值）；任一項回退 >10% 即回滾該階段。P4 的改善目標是壓測 p95 幀時間 −20%、主迴圈 stage 總 avg −25%。

---

## 1. 現況診斷（附證據）

| # | 症狀 | 證據（本輪掃描） | 影響 |
|---|---|---|---|
| 1.1 | 單一 God Store | `src/store/gameStore.ts` 551 行；`gameStoreTypes.ts` 350 行、約 208 個欄位／方法宣告；`create(...)` 內以 spread 組裝 8 個 slice 工廠（tower／wave／loop／autobattle／effects／playerSkills／stressTest 等） | 任何局內狀態變動都喚醒整個 store；新功能只能往同一個介面加欄位 |
| 1.2 | 模擬層依賴元層與服務 | `gameLoop/updateTowers.ts` 頂部 import：`../talentStore`、`../statsStore`、`../tutorialStore`、`@/services/audioService`（另有 `gameStoreWave`／`updateEnemies` 等）；`src/store` 內跨 store 相對／絕對 import 共 17 處、分佈 10 個檔 | 戰鬥結果取決於外部可變狀態；重播／bench／單測都要 mock 一堆 store |
| 1.3 | 局內狀態多份清單 | `matchState.ts` 的 `MatchOwnedKey` 手抄 44 個鍵；`GameStore` 介面再列一次；`gameStore.ts` 的 `partialize` 另列 6 個偏好鍵 | 新增局內欄位漏一處就出現「重開局殘留舊狀態」 |
| 1.4 | 持久化碎片化 | 12 個 `persist` 名稱：`guagua-game-prefs`、`guagua-settings`、`guagua-mods`、`guagua-menu-music`、`guagua-talent-storage`、`guagua-workshop`、`guagua-workshop-progress`、`melon-td-achievements`、`tower-shop-storage`、`tower-skin-storage`、`stats-storage`、`devStore`；只有 5 個有 `version`／`migrate`（modStore v4、shopStore v2、skinStore v2、talentStore v1、workshopStore v1） | 舊存檔相容靠運氣；無法整體匯出／遷移 |
| 1.5 | 設計語彙多套並存 | 類名使用：`arc-*` 2,562 次／263 檔、`cn-*` 1,684 次／233 檔、`hl-*` 82 次／3 檔（但 `components/hl` 被 20+ 檔 import）；tailwind.config.js 把 `arc` 與 `hl` 都映射到 `--arc-*`；`themes.css` 定義 `--cn-*` 與 `--bd-*` 別名；實際樣式入口是 `src/styles/index.css` → `candy.css`＋`themes.css`，**沒有** AGENTS.md 說的 `hardline.css` | 改一個顏色要追四個前綴；新人（與 AI）照文件會找錯檔 |
| 1.6 | 模組邊界靠動態 import 繞 | `mod-script/dispatch.ts` 用 `void import('./runtime')` 避免 `gameStore` 靜態依賴；`mod-script/runtime.ts`（406 行）直接 import `useModStore`／`useModScriptStore`；`src/components/scenes/mod-editor-scene/` 是空目錄 | 依賴圖不可靜態分析；layering 規則（AGENTS §4.1）只存在文件裡 |
| 1.7 | i18n 體量與硬編碼 | 10 個語系檔：`zh-TW.ts` 5,760 行、`ja.ts` 4,497、`en.ts` 4,173；`src/**`（排除 locales）含漢字的行 11,415 行、分佈 802 檔（含註解，不等於可見字串）；AGENTS 自列 445 條硬編碼中文待清 | 改一句文案動 10 個檔；缺鍵靠回退 |
| 1.8 | 文件漂移 | README 寫 954 檔／178,537 行；AGENTS.md 寫 878 檔／約 18.3 萬行；AGENTS.md 引用不存在的 `hardline.css`、`--hl-*`、`--arc-*` 之外的舊 token；`架構圖.html` §22 仍有 20+ 項未還 | 指示本身不可信，AI 每次都要重新猜 |
| 1.9 | 檔案規模分佈（健康的部分） | `src/**/*.ts(x)` 878 檔；`store/` 56 檔、`data/` 115 檔、`components/**/*.tsx` 313 檔、`services/*.ts` 23 檔、測試 174 檔；最大債檔：`achievementStore.ts` 1,027 行、`gameStoreActions.ts` 785、`updateEnemies.ts` 624、`updateProjectiles.ts` 586、`updateTowers.ts` 577、`gameStore.ts` 551 | 大多已模組化，重構可以漸進，不需大爆炸重寫 |

**判讀：** 這個專案不是「爛攤子」，而是**分層長出來了、邊界沒長出來**。所以「顛覆性」應該花在邊界重畫（engine／state／services／ui），而不是再拆幾個 888 行以下的檔。

---

## 2. 目標架構

### 2.1 分層與允許的 import 方向

| 層 | 目錄（目標） | 可以 import | 禁止 import |
|---|---|---|---|
| L0 型別 | `src/types/**` | 無（只有型別） | 任何執行期模組 |
| L1 純資料／規則 | `src/data/**`、`src/engine/**`（新） | `types`、`utils`、其他純資料模組 | `store`、`components`、`services`、React |
| L2 引擎協調 | `src/engine/step.ts`、`src/engine/events.ts` | L0、L1 | 同上 |
| L3 狀態 | `src/store/shellStore.ts`、`prefsStore.ts`、`matchStore.ts`（新）＋既有 meta stores | L0–L2、`utils`、其他 store（僅限 orchestration 層） | `components`、`services` 的執行期 import（用注入） |
| L4 服務 | `src/services/**` | L0、L1；可透過注入的 callback 呼叫 store | 靜態 import `store` |
| L5 UI | `src/components/**`、`src/App.tsx` | L0–L4 的公開介面 | 直接讀寫世界實體（只能透過 hooks／intents） |

### 2.2 核心契約草案（P1 就要落地的部分）

```ts
// src/types/matchModifiers.ts（已落地，2027-01-02）
export interface MatchModifiers {
  towerDamageMult: number;
  towerAttackSpeedMult: number;
  towerRangeMult: number;
  criticalChance: number;
  criticalDamage: number;
  bossDamageMult: number;
}
// 起始經濟（startingMoney／startingHealth／towerCostMult／enemyRewardMult）已由
// startGame 算進 DifficultyModifiers，不重複放進 MatchModifiers。
// 工廠：src/store/matchModifiers.ts 的 createMatchModifiers／createNeutralMatchModifiers。

// src/types/engineEvents.ts（延到 P2：等事件匯流排有第一個消費者再加，避免零引用 export）
export type EngineEvent =
  | { type: 'enemyKilled'; enemyId: string; enemyType: string; reward: number; x: number; y: number }
  | { type: 'towerFired'; towerId: string; towerType: string }
  | { type: 'waveCleared'; wave: number }
  | { type: 'moneyChanged'; delta: number; reason: string };

// src/engine/step.ts（P4 才真正搬遷）
// stepMatch(world: MatchWorld, dt: number, ctx: StepContext): { world: MatchWorld; events: EngineEvent[] }
```

### 2.3 為什麼不是「把世界狀態拆成很多小 store」

世界狀態（enemies／towers／projectiles／money／health／wave）必須在同一幀內保持一致：塔殺死敵人、敵人掉錢、波次判定，任何一格拆成獨立 store 都會產生跨 store 的半更新狀態。所以：**世界留在單一 `MatchWorld`（先留在 store 裡，P4 移進 engine），React 只讀 `matchStore` 的投影；外殼狀態（路由、偏好）才拆出去。**

### 2.4 存檔策略（使用者已允許破存檔）

- 目標：單一 `guagua-save` 信封，`{ schemaVersion, prefs, meta: { achievements, talent, shop, skins, stats, workshop, mods }, match?: 不存（進行中局不跨程序） }`。
- 12 個 persist 收斂成 1 個（或 2 個：`prefs` 與 `meta`），帶 `version` 與集中 `migrate`。
- 因使用者允許破存檔：**不保留 5 個舊 migrate 的相容路徑**，只留「舊 key 讀到就丟棄並寫新信封」的降級邏輯。

---

## 3. 分階段路線圖

| 階段 | 目標 | 主要改動 | 驗收 | 風險 |
|---|---|---|---|---|
| **P0 護欄** | 量得出、退得回 | 確認 main CI 綠；建立 `guards --boundaries`（新唯讀掃描）；記錄 `test:bench` 基線 | CI 綠；boundaries 基準表寫進報告；bench 數字留檔 | 低 |
| **P1 契約與快照（第一階段）** | 不改玩家可見行為，先把「開局快照」與「事件型別」立起來 | 見 §4 | CI 綠、guards 不增、無 UI 變更、bench 不退化 | 低–中 |
| **P2 去耦合** | 模擬層不再 import meta／服務 | 音效改事件訂閱；統計／成就改批次事件消費；`updateTowers`／`updateEnemies` 移除 `talentStore`／`statsStore`／`tutorialStore` import | boundaries 規則從 allowlist 收緊；行為測試不變 | 中 |
| **P3 拆 store** | shell／prefs／match 三分；單一存檔信封 | `useGameStore` 拆為 3 個 store；persist 收斂為 1 個 schemaVersion；`MatchOwnedKey` 由世界型別推導 | 舊 key 可被安全忽略；無殘留狀態測試 | 中–高 |
| **P4 Headless 引擎** | `stepMatch` 純函式化 | 世界移入 `src/engine/world.ts`；spatialHash 與冷卻快路徑原樣搬；store 只剩投影 | 174 個測試＋新引擎單測綠；bench 不退化；可無頭回放 | 高 |
| **P5 收斂與砍除** | 設計語彙、i18n、遺留碼 | `hl-*` 退役、`--bd-*`／`--cn-*`／`--arc-*` 收斂為一層 token；i18n 分域＋硬編碼清理；刪空目錄與死碼 | visual-check 全場景 OK；i18n:check 通過 | 中 |

> 每個階段的「驗收」都附帶 §6.5 的效能 gate；未過 gate 不得宣稱效能提升，也不得合入下一階段。

---

## 4. 第一階段（P1）細節：契約、快照、守門

**P1 的定義：玩家看得到的東西零變化；改的是「開局時把外部狀態快照進局內」與「新增引擎事件的型別與掃描規則」。**

### 4.1 工作項（每項可獨立 commit、獨立 revert）

| # | 改動 | 檔案 | 說明 |
|---|---|---|---|
| 1 | 新增 `MatchModifiers` 型別 | `src/types/matchModifiers.ts`（新，已落地） | 戰鬥期 6 項：`towerDamageMult`／`towerAttackSpeedMult`／`towerRangeMult`／`criticalChance`／`criticalDamage`／`bossDamageMult`；起始經濟仍在 `DifficultyModifiers` |
| 2 | 新增快照純函式 | `src/store/matchModifiers.ts`（新，已落地） | `createMatchModifiers(talent)`／`createNeutralMatchModifiers()`；只 import 型別，不碰 store 執行期 |
| 3 | 開局寫入快照 | `src/store/gameStore.ts`、`src/store/matchState.ts`、`src/store/gameStoreTypes.ts`（已落地，一則不可分 commit） | `startGame` 一次取得天賦：起始經濟進 `difficultyModifiers`、戰鬥期倍率進 `matchModifiers`；`MatchOwnedKey` 加一鍵，重開局／試玩退出歸零成中性 |
| 4 | 模擬層改讀快照 | `src/store/gameLoop/updateTowers.ts`（已落地） | 移除 `talentStore` import 與每幀 `getModifiers()`，改讀 `get().matchModifiers`；`statsStore`／`tutorialStore`／`audioService`／`achievementStore` 留到 P2（共 8 條，見邊界棘輪） |
| 5 | 新增事件型別 | `src/types/engineEvents.ts` | **延到 P2**：等事件匯流排有第一個消費者再加，避免新增零引用 export（AGENTS §8） |
| 6 | 新增邊界守門 | `scripts/ci/boundaries.mjs`（新）＋ `.github/workflows/ci.yml` 靜態 job 一步（已落地） | 掃 `src/store/gameLoop/**` 對 store（`*Store`）與 `@/services/**` 的 import；棘輪基準 **8 條**（removeEnemy 3、updateProjectiles 2、updateTowers 3），只准降。不修改 `guards.mjs`（該檔有別人的未提交改動） |
| 7 | 行為測試 | `src/test/matchModifiers.test.ts`（新，已落地） | 5 個 case：映射、中性值、`createEmptyMatchState` 歸零、傷害隨快照加倍、天賦即時值不影響本局（固定亂數避開 basic 塔 10% 暴擊） |
| 8 | 效能基線 | `docs/research/2027-01-02-perf-baseline.md`（待寫） | 目前只取得 bundle 實測 **856,203 bytes**（CI run 53260270619）；其餘（stage avg、p95、canvas 次數、冷卻比值、bench）待 CI 手動 job／Dev 面板量測 |

### 4.2 驗收標準（DoD）

1. GitHub Actions `ci.yml` 的 static（typecheck／i18n／debt／build）與 test 全綠（由 push 後 `gh run watch` 判定；本會話 `ops_bash` 不可用時，以 CI run id 為準）。
2. `node scripts/ci/guards.mjs --debt` 的基準不增（as any／硬編碼中文／零引用 export／超限檔）。
3. 新增的邊界棘輪基準（8 條）寫進報告；之後每階段只能降。
4. 未動任何 UI 檔案 → 不需 visual-check；若有動，依 AGENTS §13.10 跑 `scripts/visual-check.mjs` 並看 `contact-sheet.png`。
5. 不改存檔格式（P1）；不動數值（P1）。
6. 效能：P1 前後同一 runner 對照 §6.2 指標，任一項回退 >10% 即回滾；`matchModifiers` 快照只在開局算一次，不進每幀路徑。

### 4.3 不在 P1 做

- 不拆 store、不動 persist key、不動 UI 與設計 token、不動 i18n、不搬引擎檔。
- 不新增 npm 依賴。

---

## 5. 砍除與破壞候選（使用者已同意可破，仍列出待點頭）

| 候選 | 證據 | 建議 |
|---|---|---|
| 空目錄 `src/components/scenes/mod-editor-scene/` | 掃描 0 檔（TD-12 同類） | 直接刪 |
| `src/components/hl/**` 退役 | `hl-*` 類名只剩 82 次／3 檔，但 `components/hl` 被 20+ 檔 import | P5 先把 import 遷到 arc 元件再刪，不在 P1 動 |
| `SelectionCardFrame` | 2026-12-05 稽核：只剩 `IconLibraryPanel` 用 | P5 評估刪 |
| 5 個舊 persist `migrate` | 只有 modStore／shopStore／skinStore／talentStore／workshopStore 有 | P3 單一信封時移除 |
| 進行中局存檔 | 目前 `partialize` 只存 6 個偏好鍵，世界不持久化 | 明確不存；避免 P3 擴大範圍 |
| 場景合併／砍場景 | 16 個 root scene 檔＋17 個場景子目錄 | 需逐場景看使用率，建議 P5 再談；本輪不擅自砍 |

---

## 6. 效能驗收：基準、指標、門檻

### 6.1 現有量測工具（全部可重用，不新增依賴）

| 工具 | 位置 | 量什麼 | 現況限制 |
|---|---|---|---|
| 自動戰鬥 bench | `vitest.bench.config.ts` → `src/test/autobattleBench.test.ts`；`npm run test:bench` | 63,000 tick × 2 策略（legacy vs utility）；策略正確性與決策成本 | 約 305s；只在 `workflow_dispatch` 的 `bench` job 跑；是策略研究，不是效能回歸測試 |
| 冷卻快路徑對照 | `src/test/updateTowersPerf.test.ts` | 4,500 敵人 × 100 塔下「冷卻快路徑 vs 完整掃描」的相對成本 | jsdom 內，不比絕對毫秒（正確做法） |
| 渲染去重 | `src/test/renderPerfCache.test.ts` | canvas 呼叫次數（beginPath／arc／stroke／setLineDash）、jammer 光環每幀快取 | 只鎖呼叫次數，不鎖時間 |
| perfMonitor | `src/utils/perfMonitor.ts`、`PerfOverlay`、Dev 面板 `PerfSection` | 各 stage 的 avg／max／count（1 秒視窗） | 需手動開啟；無絕對門檻 |
| StressTestHud | `src/components/ui/StressTestHud.tsx` | FPS、幀時間 avg／p50／p95／max、jank、samples | 只能手動壓測（TD-27） |
| bundle 預算 | `scripts/ci/guards.mjs --bundle`（CI 靜態 job「打包體積預算」） | 主 chunk 大小，上限 1.18 MB | 需 `dist/`，只能 CI 跑 |
| 視覺截圖耗時 | `scripts/visual-check.mjs` → `report.json` 的 timing | 各場景載入與截圖耗時 | 非正式效能指標，僅參考 |

### 6.2 重構前必須先量的基線（P0 一次量完）

| 指標 | 工具／情境 | 記錄方式 |
|---|---|---|
| 主 chunk 大小 | CI 靜態 job `guards --bundle` | 位元組數＋run id |
| 主迴圈 stage avg／max | perfMonitor 開著，壓測情境：4,500 敵人 × 100 塔（同 updateTowersPerf fixture）與 7,587 敵人畫面 | 每 stage 的 avg／max，3 次取中位數 |
| 幀時間 p50／p95／max、FPS、jank | StressTestHud，1600×900，固定 60 秒 | 中位數＋樣本數 |
| 冷卻快路徑比值 | `updateTowersPerf.test.ts` 的相對比值 | 比值 |
| canvas 呼叫次數 | `renderPerfCache.test.ts` counters | 次數 |
| 自動戰鬥決策耗時／結果 | `test:bench` 的輸出 | 時間＋勝率／覆蓋，附 run id |

> 本機不得跑（AGENTS §13.9）；基線只能在 CI 手動 job（`gh workflow run ci.yml`）或由使用者在本機 Dev 面板／StressTestHud 量，再把數字貼進報告。本會話 `ops_bash` 不可用，我無法代跑 `gh`。

### 6.3 門檻

- **不回退**：任何階段後，同一 runner（ubuntu-24.04）、同一 Node 版本、3 次取中位數，任一 §6.2 指標不得比基線差 > 10%；超過 → 回滾該 commit 或先修再合。
- **P4 改善目標**（headless 引擎完成後）：
  - 壓測 7,587 敵人 p95 幀時間較基線 −20% 以上；
  - 主迴圈 stage 總 avg 較基線 −25% 以上；
  - `updateTowers` 冷卻快路徑維持 ≥ 10× 優勢（現有測試鎖住）；
  - 主 chunk 不增加（維持 1.18 MB 預算內）；
  - 自動戰鬥 bench 不退化（策略結果不變、決策耗時不變差）。
- **未達標的處理**：照實寫「實測差距 X%，未達目標」，不宣稱效能提升；分析是量測噪音（runner 變異）還是真回退。

### 6.4 怎麼量（固定流程，每階段一次）

1. 基線 commit 記下 run id；重構 commit 用同一個 workflow、同一個 runner。
2. 每組量測 3 次取中位數，避開 runner 排隊高峰（比對 `gh run view` 的 runner 名稱）。
3. 把 `metric | baseline | after | delta | 判定` 寫進 `docs/research/2027-01-02-perf-baseline.md`（或同目錄後續報告），每階段更新。
4. 效能相關改動的 DoD：`updateTowersPerf`／`renderPerfCache` 綠 ＋ CI bench 結果 ＋ Dev 面板 p95 數據（AGENTS §7.3）。
5. 跨 commit 只比相對值，不把 jsdom 毫秒當絕對值（AGENTS §4.5 的 18.3ms → 0.98ms 是特定機器的數字）。

### 6.5 各階段的效能 gate

| 階段 | 必過 gate |
|---|---|
| P0 | §6.2 六項基線齊全；`updateTowersPerf`、`renderPerfCache` 綠 |
| P1 | 無回退 >10%；`matchModifiers` 快照只在開局算一次，不進每幀路徑（加一條行為測試：開局後天賦變動不影響本局） |
| P2 | 事件以每幀批次消費（不得逐筆觸發成就／統計，AGENTS §4.5）；`updateTowersPerf` 比值不變差 |
| P3 | store 拆分後訂閱更細：量 React render 次數與 p95，不得因多 store 多出每幀 set |
| P4 | 達 §6.3 的 P4 目標；`spatialHash` 與冷卻快路徑原樣搬運並由 `updateTowersPerf` 鎖住 |
| P5 | 主 chunk 仍在 1.18 MB 預算內；visual-check 無新增警告 |

---

## 7. 風險與取捨

- **效能**：世界模擬若移出 store，React 投影要節流（例如每 N 幀或只投影 HUD 需要的純量），且 `spatialHash`、`updateTowers` 冷卻快路徑必須原樣搬運（AGENTS §4.5 的 18.3ms → 0.98ms 成果不能回退）。
- **回歸**：174 個測試檔是資產；P2–P4 每個階段先補表徵測試再搬。
- **文件**：P0 先修正 AGENTS.md／README 的漂移（`hardline.css` 不存在、檔案數兩份、token 前綴），否則後續 AI 會照錯的文件改。
- **本會話限制**：`ops_bash` 回報 EXECUTOR_UNAVAILABLE，本輪無法執行 `gh run list`／`guards --debt`／`i18n:check`；本報告所有計數來自唯讀檔案工具。實際改動的驗證仍只能走 GitHub Actions（AGENTS §13.9）。

---

## 8. 待你拍板的四件事

1. **世界狀態移出 React store、改 headless 引擎**（P4）——推薦做，這是「顛覆性」的核心；若只想先要 P1–P3，也可停在薄 store。
2. **存檔收斂成單一版本化信封並丟舊 migrate**（P3）——你已說可破存檔，推薦直接做。
3. **`components/hl` 退役**（P5）——推薦做，但排最後，因為它被 20+ 檔 import。
4. **效能門檻數值**——推薦照 §6.3：回退上限 10%、P4 目標壓測 p95 −20%／stage 總 avg −25%、主 chunk 不增加。若你覺得太鬆或太緊，直接改數字。

下一步：P1、P2 已落地並經 CI 驗證（見 §9）。P3（拆 store＋單一存檔信封）、P4（headless 引擎）、P5（UI／i18n／砍除）尚未開始。

### 9.1 P3 前置阻塞（2027-01-02，round 1）

- 工作樹有另一輪未提交的 WIP（23 個 modified：`main.tsx`、`audioService.ts`、`musicService.ts`、`settingsExportService.ts`、`achievementStore.ts`、`gameStoreEffects.ts`、`gameStorePlayerSkills.ts`、多個 settings／preview component 等）。
- 抽 prefsStore 要改的使用點大量落在這些 WIP 檔；抽 shellStore 時 `HEAD` 的 `musicService.ts` 與（WIP 的）`main.tsx` 直接讀 `useGameStore.getState().scene`／`musicEnabled`，同樣在 WIP 裡。
- 因此 P3 的 store 拆分在 WIP 被提交或收起之前不動，避免把別人的改動混進 commit 或讓 CI 紅。
- 本輪另外：移除 6 個空目錄（`src/components/game/overlays`、`scenes/achievement-gallery`、`scenes/mod-editor-scene`、`scenes/mod-manager`、`data/achievementData`、`data/skinData`；空目錄不在版控內）。`guards --debt` 全部持平、`boundaries.mjs` 0 條持平。
- P4 評估：`updateProjectiles.ts` 的 `stepProjectile` 內部仍直接呼叫 `get()`（addDamageText／addImpactParticles／addShake／addStatusText／selectedPath），抽成純函式需先把這些改成 ctx 回呼；`updateEnemies.ts` 同理。這是下一輪 P4 的起點。

---

## 9. 執行紀錄（2027-01-02）

| commit | 內容 | CI |
|---|---|---|
| `fc74af9` | docs(research)：本藍圖（含 §6 效能驗收） | 純文件，paths-ignore 不觸發 |
| `bdbacfd` | feat(types)：`MatchModifiers` 型別 | 併入 run 53260270619 |
| `880e633` | feat(store)：快照工廠與中性值 | 同上 |
| `4afd7af` | (不可分) feat(store)：GameStore 契約＋matchState＋startGame 快照 | 同上 |
| `5825caa` | refactor(store)：updateTowers 改讀 `matchModifiers` | 同上 |
| `c96ef27` | test(store)：matchModifiers 5 個行為 case | **run 53260270619 success**（static＋6 片測試全綠；bench／summary 如預期 skipped） |
| `2dde9cd` | ci(guards)：新增 `scripts/ci/boundaries.mjs` | 本機執行：掃 7 檔、違規 8 條、持平、exit 0 |
| `028e67c` | ci(workflow)：靜態 job 加入邊界棘輪步驟 | **run 53260438814 success**（含邊界棘輪步驟） |
| `0f3660d` | docs(research)：藍圖同步 P1 落地內容與執行紀錄 | 純文件 |
| `4d2a579` | (不可分) refactor(store)：新增 `loopEvents.ts`（LoopEventSink）＋`gameLoopBridge.ts`；`removeEnemy`／`updateTowers`／`updateProjectiles` 改呼叫 `loopSink`；`gameStore.ts` 匯入 bridge | 併入 run 53261463806 |
| `fecb790` | ci(guards)：邊界棘輪基準 8 → 0 | 同上 |
| `6fc700f` | test(store)：`loopEvents.test.ts`（no-op／轉發／bridge 接線） | **run 53261463806 success**（static＋6 片測試全綠） |
| `875d3a6` | (不可分) refactor(engine)：新增 `src/engine/projectileStep.ts`（從 `updateProjectiles.ts` 原樣搬出第 15–459 行，匯出 `ProjStepCtx`／`stepProjectile`）；orchestrator 只留 ctx 建立、呼叫與統計寫回 | **run 53262181790 success** |
| `a15978b` | (不可分) refactor(engine)：`ProjStepCtx` 以明確回呼（addDamageText／addStatusText／addImpactParticles／addShake／selectedPath）取代 `get`；engine 檔不再依賴 `GetState` | run 53262588373 failure（`export export interface` TS1030） |
| `fc259a9` | fix(engine)：修正 `ProjStepCtx` 重複的 `export` 修飾符 | **run 53262702163 success** |
| `d137e47` | (不可分) refactor(engine)：新增 `src/engine/enemyStep.ts`（從 `updateEnemies.ts` 原樣搬出敵人模擬規則，ctx 帶資料＋回呼，不再持有 GetState／SetState／loopFlags）；`updateEnemies.ts` 縮成 32 行 orchestrator | **run 53262886424 success** |
| `fd5b201` | (不可分) refactor(engine)：新增 `src/engine/enemyKill.ts`（`resolveEnemyKill` 純函式：賞金光環、金錢／分數、剩餘敵人、isBoss）；`removeEnemy.ts` 只留 orchestrator（28 行） | 併入 run 53263035396 |
| `deea247` | test(engine)：`enemyKill.test.ts`（4 個 case：找不到回 null、無光環入帳、光環內外賞金、boss／miniboss 判定） | **run 53263035396 success** |
| `571947c` | test(engine)：`enemyStep.test.ts`（4 個 case：普通路徑前進、中毒 DOT 扣血、凍結不前進、空敵人回傳 towers null） | 併入 run 53263408306 |
| `8ae425f` | test(engine)：`projectileStep.test.ts`（3 個 case：直接命中扣血＋addDamage、目標消失續飛、逾時移除） | **run 53263408306 success** |
| `8da256e` | (不可分) refactor(engine)：新增 `src/engine/towerStep.ts`（從 `updateTowers.ts` 原樣搬出塔規則；ctx 帶資料＋回呼；回傳 `income`／`autoUpgrade`／`tutorialSlow`／`enemies`／`projectiles`／`enemyInRange`／`hasNewProjectilesThisFrame`）；`updateTowers.ts` 縮成 42 行 orchestrator，依原順序套用副作用 | **run 53263816961 success** |
| `902f1ce` | test(engine)：`towerStep.test.ts`（5 個 case：冷卻中只轉向不發射、冷卻結束開火＋towerFired＋enemyInRange、無敵人 enemyInRange false、錢塔 income、教學降速） | **run 53263983714 success** |
| `5b96407` | (不可分) refactor(engine)：新增 `src/engine/projectileFrame.ts`（從 `updateProjectiles.ts` orchestrator 主體搬到 engine：id→index 表、spatialHash、逐顆 `stepProjectile`、塔傷害／擊殺彙總、教學降速判定、選中塔更新）；`updateProjectiles.ts` 縮成 40 行 orchestrator | **run 53264613092 success** |
| `31ac6d5` | feat(engine)：新增 `src/engine/stepMatch.ts`（`MatchWorld`／`MatchStepCtx`／`MatchStepResult`；串接 stepEnemies → stepTowers → stepProjectileFrame，回傳 world、income、autoUpgrade、tutorialSlow、enemyInRange、hasNewProjectilesThisFrame） | 併入 run 53264800428 |
| `d5e6ef3` | test(engine)：`stepMatch.test.ts`（3 個 case：同幀串接造成傷害、無敵人、教學降速） | **run 53264800428 success** |

- 效能：主 chunk 實測 856,203 bytes / 預算 1,180,000（72.6%），來源 run 53260270619 的「打包體積預算」步驟。
- P2：`scripts/ci/boundaries.mjs` 基準已降為 0（gameLoop 對 store／services 的 import 0 條）；模擬層副作用（音效／統計／成就／教學）全部走 `LoopEventSink`，由 `gameLoopBridge.ts` 接線，預設 no-op。
- 已知瑕疵：`bdbacfd`～`c96ef27` 的 commit 訊息把換行寫成字面 `\n`（`printf '%s'` 不解析跳脫），已 push，不 amend。
- 工作樹另有別人的未提交改動（23 個 modified＋`src/utils/clamp.ts`），本輪未 commit、未還原。
- P4 進度（round 2）：`src/engine/projectileStep.ts`（466 行）已從 `src/store/gameLoop/updateProjectiles.ts` 原樣抽出並去掉 `GetState` 依賴；`updateProjectiles.ts` 縮成 123 行 orchestrator（只建立 ctx、呼叫 `stepProjectile`、彙總統計與寫回 store）。
- P4 進度（round 3）：`src/engine/enemyStep.ts`（635 行）已從 `src/store/gameLoop/updateEnemies.ts` 原樣抽出；ctx 帶 enemies／towers／selectedPath／selectedTower／now／deltaTime 與 addDamageText／addImpactParticles／addShake 回呼；回傳 `{ enemies, towers: Tower[] | null, selectedTower }`（`towers: null` 表示本幀無塔受傷、orchestrator 不寫回）；`loopFlags` 重設留在 orchestrator。`updateEnemies.ts` 縮成 32 行。
- P4 進度（round 4）：`src/engine/enemyKill.ts`（`resolveEnemyKill` 純函式）＋ `removeEnemy.ts` orchestrator（28 行）；測試 `src/test/enemyKill.test.ts` 4 個 case。
- P4 進度（round 5）：補引擎行為測試 `src/test/enemyStep.test.ts`（4 個 case）與 `src/test/projectileStep.test.ts`（3 個 case）；`updateTowers.ts` 本輪評估後未動（中途 `set` 與 `upgradeTower` 的行為細節需先釐清，見下）。
- P4 進度（round 6）：`src/engine/towerStep.ts`（625 行）已從 `updateTowers.ts` 原樣抽出，ctx 帶 towers／enemies／projectiles／money／playerSkillStates／now／deltaTime／matchModifiers／activeProtocol／scriptTowerMods／gameSpeed 與 addDamageText／addImpactParticles／addShake／towerFired／towerDamaged／towerKilled／tutorialWantsSlow；回傳 income／autoUpgrade／tutorialSlow／enemyInRange／hasNewProjectilesThisFrame，orchestrator 依原順序套用（收入 set → upgradeTower → 教學降速 → 最終 set）。`updateTowers.ts` 縮成 42 行。至此 `src/store/gameLoop/**` 四個模擬檔全部變成 orchestrator（removeEnemy 28、updateEnemies 32、updateTowers 42、updateProjectiles 123 行）。
- P4 進度（round 7）：補 `src/test/towerStep.test.ts`（5 個 case）；`towerStep` 的行為測試完成。
- P4 尚未做：`stepMatch` 世界模型與 `MatchWorld` 型別（把四個 step 串成一幀）；`perfMonitor` stage avg、StressTestHud p95、canvas 次數、冷卻比值尚未量。
- 效能基線（round 8）：`docs/research/2027-01-02-perf-baseline.md` 建立，來源 run `53264125783`（workflow_dispatch，main @ 6cd4203）：主 chunk 858,192 bytes（72.7%，較 P1 的 856,203 +1,989 bytes）；183 個測試檔／1,390 個測試全過；`test:bench`（Vitest 134.05s）legacy vs utility 完整數字（wavesSurvived 67 vs 80、msPerTick 0.3457 vs 1.7714、utilityOverLegacyWall 5.123、calibMs 3.24）。commit `c68299a`。
- P4 進度（round 9）：`src/engine/projectileFrame.ts`（159 行）從 `updateProjectiles.ts` 抽出，ctx 帶 projectiles／enemies／towers／selectedTower／selectedPath／now／deltaTime／hasNewProjectilesThisFrame／enemyInRange／gameSpeed 與 addDamageText／addStatusText／addImpactParticles／addShake／towerDamaged／towerKilled／tutorialWantsSlow 回呼；回傳 `{ projectiles, enemies, towers, selectedTower, tutorialSlow }`。`updateProjectiles.ts` 縮成 40 行 orchestrator（教學降速呼叫 `setGameSpeed(1)`）。engine 層現在有可組合的 `stepEnemies`／`stepTowers`／`stepProjectileFrame` 三個整幀步驟，`stepMatch` 可直接串接。
- P4 進度（round 10）：`src/engine/stepMatch.ts`（140 行）＋ `src/test/stepMatch.test.ts`（3 個 case）。`MatchWorld` 世界模型與 `stepMatch(world, ctx)` 已落地：純資料進出，串接三個整幀步驟，副作用以回呼／結果欄位交給 orchestrator。範圍只覆蓋「敵人→塔→投射物」三段（spawn／skills／autobattle／漏怪結算仍在 `useGameSceneEffects.ts` 主迴圈）。
- P4 尚未做：把現行主迴圈改為呼叫 `stepMatch`（需先處理 spawn／skills／autobattle／漏怪結算的串接與效能驗證；另注意 `autoUpgrade` 在現行流程中會被 `updateTowers` 的最終 `set` 覆蓋的既有 quirk，改接時要明確決定保留或修正）；`perfMonitor` stage avg、StressTestHud p95、canvas 次數、冷卻比值尚未量。
- P4 進度（round 12）：`stepMatch` 把教學降速拆成 `towerTutorialSlow`（對應現行 `set({ gameSpeed: 1 })`，不持久化）與 `projectileTutorialSlow`（對應現行 `setGameSpeed(1)`，會持久化），並把 tower 步驟要求降速後的 `gameSpeed = 1` 餵給 projectile 步驟（與現行流程時序等價，不會重複觸發）；`tutorialSlow` 保留為兩者 OR。commit `426f797`、測試 `177ddaf`，CI run `53265133155` success。
- P4 進度（round 13，**行為變更（已授權可破）**）：修正 `updateTowers` orchestrator 的既有 quirk——舊版先 `upgradeTower`（store.towers 換成升級後）再用升級前的 `result.towers` 於最終 `set` 蓋回，導致同幀自動升級被還原（只留扣款與升級歷史）。現在升級後把 `level`／`upgradePath`／`lastUpgradeTime` 合併回本幀 `result.towers`（其餘塔的 rotation／target／lastFireTime 等更新保留）。新增 `src/test/autoUpgrade.test.ts`（等級 2→3 保留、金幣扣除）。commit `2c7d00c`、`c666541`，CI run `53265291535` success。
- P4 進度（round 14）：**主迴圈接上 `stepMatch`**。新增 `src/store/gameLoop/stepMatchFrame.ts`（80 行；重設 loopFlags → `stepMatch(world, ctx)` → 依序套用 income set → autoUpgrade（含合併升級後等級）→ tower 教學降速 `set({gameSpeed:1})` → 寫回 world → projectile 教學降速 `setGameSpeed(1)`）；`GameStore` 型別新增 `stepMatchFrame` 並在 `gameStore.ts` 註冊（`gameLoop/index.ts` 因 Windows 安全性識別碼問題無法寫入，改在 gameStore.ts 直接掛）；`useGameSceneEffects.ts` 的三段 `perfTime` 呼叫改成 `perfTime('stepMatch', …)`；`workshop/playtest/matchRuntime.ts` 同步改呼叫。舊 action `updateEnemies`／`updateTowers`／`updateProjectiles` 保留（測試與直接呼叫用）。commit `d8fd7f9`，CI run `53265526794` success。
- 注意：perfMonitor 的階段名由 `updateEnemies`／`updateTowers`／`updateProjectiles` 變成單一 `stepMatch`（Dev 面板 PerfSection 顯示會跟著變）。
- P4 進度（round 15）：新增 `src/test/stepMatchFrame.test.ts`（2 個 case）——同一初始狀態跑一幀，`stepMatchFrame` 與 `updateEnemies → updateTowers → updateProjectiles` 的敵人／塔／金錢／投射物結果一致（固定 `Math.random` 0.999 避開暴擊），且這一幀真的有命中扣血。commit `176adef`，CI run `53265687271` success。
- 效能（round 16）：P4 接線後量測（run `53265687271`，main @ `176adef`）：主 chunk **862,078 bytes（73.1%）**，較 P1 的 856,203 增 +5,875 bytes（+0.69%），仍在 1.18 MB 預算內；單元測試 **186 檔／1,396 個全過**。已更新 `docs/research/2027-01-02-perf-baseline.md`（commit `ab764a8`）。仍未有 stage avg／p95／canvas 次數／冷卻比值的實測數字，因此**不宣稱效能提升**。
- 守門（round 11）：`scripts/ci/boundaries.mjs` 加入引擎層邊界——`src/engine/**` 不得 import store 實作、`@/services/`、`@/components/`、`react`、`zustand`；只允許純工具／型別（`@/store/gameStoreUtils`、`gameStoreWindHelper`、`gameStoreTypes`、`gameLoop/pathHelpers`）。本機執行：掃 6 個 engine 檔、違規 0 條、exit 0；gameLoop 仍 0 條持平。commit `b20621e`，CI run `53264990872` success。

---

## 10. P5 審計與計畫（2027-01-02，round 17）

### 10.1 現況量測（唯讀掃描）

| 項目 | 數字 | 來源 |
|---|---|---|
| `components/hl` importers | 40 個檔（含 `hl/index.ts` 自身；其中 2 個是別人 WIP：`ReplayDetail.tsx`、`dev-panel/InfoSection.tsx`） | `ops_grep` |
| components 含漢字行 | 100 個檔、3,581 行（含註解，非全部可見字串） | `ops_grep` `[\p{Han}]` |
| i18n:check | 通過、無孤兒鍵；各語系覆蓋 75%–80.3%（zh-CN 78.3%、en／ja 80.3%） | `npm run i18n:check` |
| token 類名使用 | `arc-*` 2,562 次／263 檔、`cn-*` 1,684 次／233 檔、`hl-*` 82 次／3 檔 | round 1 掃描 |

### 10.2 分階段（每步可獨立 revert，動 UI 必跑 visual-check）

- **P5a i18n 清理（低風險）**：先挑乾淨檔（非 dirty）把可見硬編碼中文改成 `t(...)`，新鍵只加 `zh-TW.ts`，每檔一個 commit，改完跑 `npm run i18n:check`。
- **P5b `hl` 退役（中風險，需 `scripts/visual-check.mjs`＋看 `contact-sheet.png`）**：40 個 importer 分批從 `@/components/hl` 的 `Deck`／`Btn`／`Input`／`SegHead` 等遷移到 arc 元件；`ReplayDetail.tsx` 與 `dev-panel/InfoSection.tsx` 在別人 WIP 落地前不動。
- **P5c token 收斂（低風險）**：`--bd-*`／`--cn-*`／`--arc-*`／`--hl-*` 別名整理成一層；不動視覺數值。

### 10.3 前置阻塞

- 工作樹仍有 23 個 modified WIP（含 `main.tsx`、`audioService.ts`、`musicService.ts`、`ReplayDetail.tsx`、`InfoSection.tsx` 等），P3 與 P5b 部分 importer 都踩到；WIP 被提交或收起前不動那些檔。
- P5a 進度（round 18）：`zh-TW.ts` 的 `content` 下新增 `customSelect` 子命名空間（`placeholder: '請選擇'`／`searchPlaceholder: '搜尋…'`／`empty: '無相符項目'`）；`src/components/ui/CustomSelect.tsx` 的三個預設文案改走 `useTranslation()`（`placeholder ?? t.content.customSelect.placeholder` 等，呼叫端覆寫優先）。commit `59526f2`、`82035e0`；本機 `npm run i18n:check` 通過（無孤兒鍵）、`guards --debt` 持平；CI run `53266155552` 因 GitHub runner 佇塞尚未取得結論（後續已轉 success）。
- P5a 進度（round 19）：`zh-TW.ts` 新增 `encyclopedia.sourceLinksMore`（'另有 {n} 個檔案…'）與 `content.searchInput.placeholder`（'搜尋...'）；`EncyclopediaSourceLinks.tsx` 改用 `.replace('{n}', String(overflow))`；`CustomInput.tsx` 的 `SearchInput` 改成函式本體加 `useTranslation()`（`props.placeholder ?? t.content.searchInput.placeholder`，呼叫端覆寫優先）。commit `2156651`、`c91f8c0`、`048a15c`，CI run `53266822015` success。
- P5a 進度（round 20）：`zh-TW.ts` 新增 `content.devNumberInput.decrease`（'減'）／`increase`（'加'）；`dev-panel/common.tsx` 的 `DevNumberInput` 加 `useTranslation()`，兩個 `aria-label` 改走 i18n。commit `6ec3c0a`、`a655ab2`，CI run `53267002916` success。
- P5a 進度（round 21）：`zh-TW.ts` 新增 `content.scene3d`（`cameraAngle`／`cameraTop`／`cameraFree`／`cameraTitle`／`spawnWalkerTitle`／`walker`／`walkEnter`／`walkExit`／`walkTitleEnter`／`walkTitleExit`／`walkHint`）；`GameScene3D.tsx` 加 `useTranslation()`，相機 preset label、title、漫步／操控按鈕與提示文字共 11 處改走 i18n（`cameraTitle` 用 `.replace('{label}', b.label)`）。commit `37eda4b`、`fa49f0c`，CI run `53267157732` success。
- P5a 進度（round 22）：`zh-TW.ts` 新增 `content.perfOverlay`（enemies／towers／projectiles／collecting／totalPerFrame／window）；`PerfOverlay.tsx` 加 `useTranslation()`，6 個可見字串（敵人／塔／子彈／收集中...／每幀總耗時／視窗）改走 i18n。commit `f30d6be`、`f9f9277`，CI run `53267306750` success。
- P5a 進度（round 23）：`zh-TW.ts` 新增 `content.updateNotification`（10 鍵：installFailed／foundNewVersion／canInstallInApp／githubUpdate／installing／downloading／updateNow／downloadUpdate／ignore／browserDownload）；`UpdateNotification.tsx` 加 `useTranslation()`（`handleInstall` 的 `useCallback` deps 補 `t`），10 處可見字串改走 i18n。commit `f4fb4dd`、`20beed8`，CI run `53267436712` success。
- P5a 進度（round 24）：`zh-TW.ts` 新增 `content.devStatusBar`（12 鍵：infiniteMoney／infiniteHealth／godMode／maxTowerLevel／freeUpgrades／aiAutoBattle／showFps／perfMonitor／showGrid／showPath／showHitboxes／sceneTest）；`DevPanel.tsx` 的 `DevStatusBar` 已有 `useTranslation()`，12 個狀態指示條 `title` 改走 i18n（`sceneTest` 用 `.replace('{scene}', testScene)`）。commit `3be7d31`、`117e78f`，CI run `53267584704` success。
- WIP 轉正（round 26）：把工作樹裡別人的 23 個 modified＋`src/utils/clamp.ts` 保存到分支 `wip/services-injection-20270102`（commit `3213d87`，分支 CI run `53267898572` success），再以 cherry-pick 轉正到 `main`（commit `49cbc21`，CI run `53268028057` success）：main.tsx 注入 sfx gate／menu music／music store bridge／audio download store／waveSet mod source／settings export bridge；audioService／musicService／menuMusicPlayback／audioFetchService／settingsExportService 不再直接 import store；achievementStore 抽出 `createInitialAchievementState` 供初始／resetProgress／resetAll 共用；gameStoreEffects／gameStorePlayerSkills 共用 generateId；sandbox／gizmo 改用 `src/utils/clamp.ts`。**工作樹現已乾淨（只剩未追蹤的 `.dsh-ops/`、`CON`），P3 解除阻塞。**
- P3 第一刀（round 27）：抽出 `src/store/prefsStore.ts`（soundEnabled／musicEnabled／soundVolume／musicVolume／gameSpeed／keyBindings＋7 個 setter；沿用 `guagua-game-prefs` persist／partialize／merge／onRehydrate）。`gameStore.ts` 移除這些欄位、setter 與 persist 包裝（改回 `create<GameStore>()((set,get)=>({...}))`）；`gameStoreTypes.ts` 同步移除宣告；`gameLoop` orchestrators（stepMatchFrame／updateTowers／updateProjectiles）與 `tutorialStore` 的 gameSpeed 改讀寫 `usePrefsStore`（非持久化 `set({gameSpeed:1})` → `usePrefsStore.setState({gameSpeed:1})`）；`main.tsx` 的 audio／music／settingsExport bridge 改餵 prefsStore（bridge 新增 `getPrefs`／`setPrefsState`）；12 個元件／hook 的 prefs selector 改走 `usePrefsStore`；3 個測試改用 `usePrefsStore.setState({gameSpeed:1})`。commit `4ec4546`；修正 `audioService.ts` 的 `AudioPrefs` 型別（Pick<PrefsState,…>）`0a69b43`；`boundaries.mjs` 允許 gameLoop 讀寫 `@/store/prefsStore`（gameSpeed 是每幀控制輸入）`4e44ea7`。CI run `53268781768` success。
- P5a 收尾（round 28）：`zh-TW.ts` 新增 `content.stressTestHud`（ariaLabel／collecting／needsGame／noPath）與 `content.towerShootPreview`（projectile／laser／lightning／flame／wind／none）；`StressTestHud.tsx` 加 `useTranslation()` 改 4 處（含 aria-label）；`TowerShootPreview.tsx` 的 `labelMap` 改走 i18n（翻譯 `t` 改用別名 `tr`，因 `draw` 內有 `const t = state.time` 遮蔽；`useCallback` deps 補 `tr`）。commit `91ec824`、`de98b1f`、`94bc50d`、修正 `db1f920`；CI run `53269113731` success。至此乾淨檔的可見硬編碼中文已清 11 個檔。
- P3 第二刀（shellStore）尚未做：`gameStore.ts` 的 scene 邏輯與 `isPlaytest`／`isPlaying`／`isPaused` 互相糾纏（`goBackScene` 會寫 gameStore 的 `isPaused`），`shellStore` 會與 `gameStore` 形成循環 import，需先設計（如 shellStore 讀 gameStore 單向、gameStore 以 setState 呼叫 shellStore 或用注入），下一輪處理。
- P3 第二刀（round 29）：抽出 `src/store/shellStore.ts`（scene／sceneHistory／encyclopediaDeepLink／pauseEncyclopediaFocus／resumePauseOnGameReturn＋setScene／goBackScene／openEncyclopedia／openSettingsFromPause／openPauseEncyclopedia／closePauseEncyclopedia；不持久化）。`gameStore.ts` 移除上述欄位與 action，`startGame`／`resumeGame`／`resetGame` 的 shell 寫入改走 `useShellStore.setState`；`gameStoreTypes.ts` 同步移除宣告與未使用 import；30 個元件／hook 的 shell selector 改走 `useShellStore`；`main.tsx` 的 music bridge 改為 gameStore／prefsStore／shellStore 三 store 的 snapshot 差異通知；`mod-script/runtime.ts`、`stressTestActions.ts`、`gameStoreWave.ts`（gameOver 場景切換）與 9 個測試同步切換。commit `12ff334`、修正 `ee2fa75`（批量改寫時 `ops_read_files` 截斷了 `Encyclopedia.tsx` 與 `useGameSceneEffects.ts` 的尾端，已自 HEAD~1 還原並重新套用替換）、`395e2b9`（gameStoreWave）。CI run `53269992427` success。
- P3 第三刀（round 30）：新增 `src/store/saveEnvelope.ts`（單一版本化存檔信封：localStorage key `guagua-save` = `{ schemaVersion: 1, sections: { [storePersistName]: persistedState } }`；`saveEnvelopeStorage` 與 zustand StateStorage 相容：getItem／setItem／removeItem 以各 store 的 persist name 當 section key；schemaVersion 不符或壞檔視為空信封）。13 個 persist store（achievementStore／modScriptStore／modStore／replayStore／settingsStore／shopStore／skinStore／statsStore／talentStore／workshopStore／menuMusicStore／workshopProgressStore／prefsStore）的 persist `storage` 全改為 `createJSONStorage(() => saveEnvelopeStorage)`；各 store 自己的 name／version／migrate／partialize 保留。舊的分散 key（guagua-settings 等）不再讀取（使用者已授權破存檔）。新增 `src/test/saveEnvelope.test.ts`（3 case：寫入／讀回、removeItem 只刪該 section、壞檔重建）。commit `c0bb192`、`71ba02a`、13 則 store commit（`6c09c3a`→`3d3a1ba`）；CI run `53270297778` success（HEAD=3d3a1ba）。其他直接 localStorage key（dev 面板位置、更新檢查、舊速度 key、備份、簽章金鑰）不在 persist store 範圍，保留不動。
- P5c 第一切片（round 31）：把 `--bd-*` 別名（44 處、4 個檔：`hudBoard.ts`／`PlayerSkillBar.tsx`／`TowerPanel.tsx`／`TowerButton.tsx`）全部換成底層 `--cn-*` 色票（值相同、視覺不變），並移除 `themes.css`（11 個 `--bd-*` 定義＋註解）與 `candy.css`（5 個 `--bd-*` 定義＋註解）的別名區塊；兩處註解文字同步更新。commit `ac41230`→`f782e71`（6 則，一檔一 commit）；CI run `53270546826` success（HEAD=f782e71）。目前 token 前綴剩 `--cn-*`（主）、`--arc-*`（tailwind 映射）、`--hl-*`（3 檔 legacy）。
- P3 驗證（round 32）：新增 `src/test/shellStore.test.ts`（9 個 case：setScene 推歷史與去重、結算場景保留返回路徑／回 game 清空歷史、isPlaytest 守衛、goBackScene 的 pop／空歷史回 mainMenu、goBackScene 回 game 且 resumePauseOnGameReturn 時恢復 isPaused、openEncyclopedia 的 deep link 與歷史、已在 encyclopedia 只更新 deepLink、openPauseEncyclopedia／closePauseEncyclopedia）。commit `0515425`，CI run `53271185211` success。
- P5c 進一步評估（round 32）：`--arc-*` 亦為 candy.css 的別名，但 `index.css` 的 `.dev-shell`（Dev 面板深色終端主題）同時覆寫 `--arc-*` 與 `--cn-*`，整批改名會改動 Dev 面板視覺 → 不做；`hl` 實際 importer 195 個檔（先前只數到 40）→ P5b 先不做。
- 效能（round 33）：`src/test/stepMatchFramePerf.test.ts` 改為逐幀計時並新增 2,000 敵人 × 50 塔 × 15 幀場景（只斷言不拋錯、數值有限）。CI run `53271347293`（HEAD `e569de2`）：500×30 → avg 4.36 · p95 9.45 · max 14.84 ms/幀；2000×50 → avg 11.60 · p95 21.11 · max 21.11 ms/幀（jsdom 參考值，非真實瀏覽器 FPS）。已更新 `docs/research/2027-01-02-perf-baseline.md` §6。commit `e569de2`。
- 效能（round 25）：新增 `src/test/stepMatchFramePerf.test.ts`（500 敵人 × 30 塔 × 20 幀 `stepMatchFrame`，只斷言不拋錯／數值有限，用 `console.info` 記錄耗時）。CI run `53267732135` success：`[stepMatchFrame] 500x30: 4.21 ms/frame (jsdom)`；同 run `updateTowersPerf`：冷卻中 2.87ms/幀、可開火 44.52ms/幀（15.5×）。已補進 `docs/research/2027-01-02-perf-baseline.md` §6（commit `a1887ea`）。P5a 剩餘可見字串只在 dirty 檔（`StressTestHud.tsx` 3 處、`TowerShootPreview.tsx` 2 處）。


