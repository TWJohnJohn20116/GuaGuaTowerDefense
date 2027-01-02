# 效能基線（重構期間）

- 日期：2027-01-02
- 來源：GitHub Actions 手動觸發 run `53264125783`（`workflow_dispatch`，`main` @ `6cd4203`）；對照 run `53260270619`（P1 完成時）；接線後對照 run `53265687271`（push，`main` @ `176adef`）
- 說明：本檔只記錄**量到的數字**，不宣稱任何效能提升；尚未量測的項目列在最後。

## 1. 主 chunk（bundle 預算）

| 時點 | 實測 | 預算 | 佔比 | 來源 |
|---|---|---|---|---|
| P1 完成（run 53260270619） | 856,203 bytes | 1,180,000 bytes | 72.6% | 靜態 job「打包體積預算」 |
| P4 四刀＋測試後（run 53264125783） | 858,192 bytes | 1,180,000 bytes | 72.7% | 同上 |
| P4 完成（stepMatch／stepMatchFrame 接線後，run 53265687271） | 862,078 bytes | 1,180,000 bytes | 73.1% | 同上 |

- 差異（P1 → P4 完成）：856,203 → 862,078 = **+5,875 bytes（+0.69%）**，仍遠低於預算（73.1%）；P4 抽取＋接線沒有造成可觀的體積增加。

## 2. 測試規模（run 53264125783）

- 單元測試 6 個分片合計（run 53264125783）：**183 個測試檔、1,390 個測試全數通過**（各分片：31/310、30/282、31/242、31/145、30/249、30/162）。
- 單元測試 6 個分片合計（run 53265687271，P4 接線後）：**186 個測試檔、1,396 個測試全數通過**（各分片：31/164、31/254、31/242、31/284、31/305、31/147）。
- `test:bench` 另計：1 檔 1 測試，Vitest Duration 134.05s（tests 133.40s）。
- 靜態檢查與建置：success；`guards --debt`、`boundaries.mjs` 皆持平。

## 3. 自動戰鬥 A/B 基準（run 53264125783，bench job 07:07:27→07:09:41）

原始輸出（節錄）：`[autobattle-bench] {...}`

| 指標 | legacy | utility |
|---|---|---|
| wavesSurvived | 67 | 80 |
| leaks | 0 | 2 |
| firstLeakWave | -1 | 79 |
| moneyLeft | 72,843 | 3,683 |
| coverageSum | 395 | 836 |
| towerCount | 59 | 66 |
| totalDps | 2,950 | 6,894 |
| levelSum | 295 | 330 |
| placed / upgraded / fused | 59 / 236 / 0 | 69 / 264 / 3 |
| typeMix | basic:59 | laser:26\|basic:21\|sniper:14\|demolisher:3\|lightning:1\|machine:1 |
| skillCasts / skillSoloCasts | 49,140 / 1,643 | 56,530 / 2,153 |
| skillDamage | 8,351,051 | 22,829,742 |
| decideMs（每次決策） | 0.039 | 1.032 |
| decideCalls | 62,934 | 62,921 |
| ticks | 63,000 | 63,000 |
| msPerTick | 0.3457 | 1.7714 |
| wallMs | 21,782.2 | 111,597.5 |
| wallOverCalib | 6,722.901 | 34,443.673 |

- 校準：`calibMs` 3.24（before 3.25／after 3.23）。
- `utilityOverLegacyWall`：5.123（utility 的牆鐘時間約為 legacy 的 5.1 倍；這是策略研究數字，不是效能回歸門檻）。

## 4. 尚未量測（待補）

- `perfMonitor` 各 stage avg／max（`updateEnemies`／`updateTowers`／`updateProjectiles`／`updateVisualEffects`／`updateSkills`／`updatePlayerSkills`／`runAutoBattleLogic`／`removeAndReward`）——需在 CI 或使用者本機 Dev 面板（`PerfSection`）開啟後量。
- `StressTestHud` 的幀時間 p50／p95／max、FPS、jank（1600×900、固定 60 秒、4,500 敵人 × 100 塔與 7,587 敵人畫面）。
- `renderPerfCache` 的 canvas 呼叫次數——由 CI 測試分片跑過（全綠），尚未把具體數字抄進本表。`updateTowersPerf` 的冷卻快路徑比值已於 §6 補上（15.5×）。

## 5. 使用規則（對應藍圖 §6）

- 同一 runner（ubuntu-24.04）、同一 Node（24），3 次取中位數；本表目前是單次量測。
- 任何階段若主 chunk 超過 1,180,000 bytes 或既有測試紅即回滾。
- 目前**沒有**任何「效能提升 X%」的結論：P1–P4 是行為中性重構；真正的 p95／stage avg 改善要等 `stepMatch` 與投影節流完成後，用同一套指標對比。

## 6. jsdom 參考數字（CI log，非回歸門檻）

來源：run `53267732135`（main @ `ea8f134`，push CI，Node 24／ubuntu-24.04）。這些是 Vitest jsdom 內的 `performance.now()` 量測，**只供同 runner 跨 commit 相對比較**，不是真實瀏覽器 FPS。

| 測試 | 場景 | 數字 |
|---|---|---|
| `updateTowersPerf.test.ts` | 4,500 敵人 × 100 塔：冷卻中 vs 可開火 | 冷卻中 **2.87 ms/幀**、可開火 **44.52 ms/幀**（**15.5×** 差距；測試斷言冷卻中 < 可開火 × 0.5） |
| `stepMatchFramePerf.test.ts`（round 25） | 500 敵人 × 30 塔 × 20 幀 `stepMatchFrame` | **4.21 ms/幀**（測試本身 97ms；只斷言不拋錯、數值有限） |
| `stepMatchFramePerf.test.ts`（round 33，run `53271347293`，main @ `e569de2`） | 500 敵人 × 30 塔 × 20 幀 `stepMatchFrame`（逐幀計時） | avg **4.36** · p95 **9.45** · max **14.84** ms/幀 |
| 同上 | 2,000 敵人 × 50 塔 × 15 幀 `stepMatchFrame`（逐幀計時） | avg **11.60** · p95 **21.11** · max **21.11** ms/幀 |

- 解讀：冷卻快路徑的相對優勢（15.5×）維持；`stepMatchFrame` 在 jsdom 的 500×30 場景約 4.21ms/幀，可作為日後接線調整的對照起點。
- 仍**沒有**真實瀏覽器（Dev 面板 perfMonitor／StressTestHud）的 stage avg／p95 幀時間與 canvas 呼叫次數的實測；上表是 jsdom 的逐幀計時參考值。亦未宣稱效能提升。

