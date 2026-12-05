# 卡片家族與空狀態收斂稽核

- 日期：2026-12-05
- 範圍：`src/components/scenes/**/*Card*.tsx`（8 個）、三套 Empty API、全域 `hover:border-[var(--arc-line-hot)]` 使用點
- 方法：逐檔讀外層殼與互動狀態，比對 class 與 DOM 結構；不執行、不編譯

## 結論

**兩者都不該收斂成單一元件。** 這是稽核後推翻的假設，不是待辦事項。

## 卡片：八個檔、四種物種

| 元件 | 物種 | 互動 | 選中態來源 |
|---|---|---|---|
| `AchievementGridCard` | 密集列（grid-cols 列） | `aria-pressed` + 底色切換 | 自己算 `bg-[var(--arc-deck-2)]` |
| `StatsHistoryCard` | 密集列（`arc-row`） | 左緣訊號條 + `bg-[var(--arc-gold-veil)]` | 自己算 |
| `EncyclopediaMapCard` | Deck 卡 | 內層 `<button>` 包整張 | 無（只開詳情） |
| `SkinCard` | Deck 卡 | 內層按鈕 + 收藏鍵 | `selected` → 條件式 hover |
| `SkinSetCard` | Deck 卡 | 絕對定位透明按鈕覆蓋 | `Deck active={selected}` |
| `ChangelogVersionCard` | 內容卡 | 左欄版本號按鈕展開 | 無 |
| `MapCard` | CANDY 凸起磚 | `-translate-y-1` + `shadow-[0_8px_0]` | `aria-current` |
| `MenuHomeCard` | CANDY 凸起磚 | 同上 + 鍵盤焦點態 | `focused` |

四種物種的差異不是樣式參數，是**互動語意**：列是「掃描 + 選取」，Deck 卡是「開啟詳情」，內容卡是「展開」，凸起磚是「進場」。壓成一個元件，等於把四種語意塞進同一個 props 表。

## 被推翻的兩個前提

1. **`SelectionCardFrame` 不是「共用卡框」，是舊的玻璃設計**（`SCENE_GLASS` + ring + 光暈 + `whileHover scale`）。HARDLINE 改版後只剩 `IconLibraryPanel` 在用。把六張卡併進去＝把設計退回舊版。
2. **「5 處手寫空狀態」其中一處是誤判**：`DifficultyPicker` 的 `flex flex-col items-center justify-center` 是難度選項按鈕，不是空狀態。真正的空狀態只有 2 處（設定頁的本機檔案、備份管理）。

## 空狀態：三套 API 對應三種情境

| API | 情境 | 外觀 |
|---|---|---|
| `hl.Empty` | 大面積空白（搜尋無結果） | 虛線框 + 氣泡 emoji + 標題 + 動作 |
| `SceneBrowseEmptyState` | 瀏覽區（三種 variant） | scroll／panel／inline |
| `DetailEmptyState` | 詳情欄 | 方框圖示 + mono `empty` + 說明 + 提示 |

兩處手寫（`SettingsLocalFilePanel`、`SettingsFileManagerDialog`）是「無框圖示 + 粗體標題 + 說明」，與上面三套的 chrome 都不同。換成任一套都會改畫面，換來的只是少 6 行。

## 若要收斂，前提是什麼

- **卡片**：先決定「選中態」要不要統一走 `Deck active`（目前 3 張 Deck 卡有 2 種寫法）。這是設計決策，不是重構。
- **hover 線色**：`hover:border-[var(--arc-line-hot)]` 在全域有 20+ 處，各自搭配不同 duration 與條件。這是設計 token，正確做法是 CSS utility（`.arc-interactive`），不是 React 元件；但一次掃 20+ 檔要另開一批，且要逐一驗 hover 態。
- **空狀態**：等第 3 個「無框圖示 + 粗體標題」的實例出現再抽；兩個實例不值得。

## 下一步建議

改做超限檔拆分（6 個檔案超過 888 行硬上限），那是規則明確、可量測的債；本報告的結論是「這一區沒有可做的重構」。
