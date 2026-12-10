# 05 — 前端

## 路由與外殼

`src/App.tsx` 用 `parseHash()` 解析 `window.location.hash`：

```
#/craft/recipes  → { tab: "craft", view: "recipes" }   （預設）
#/craft/gear     → { tab: "craft", view: "gear" }
#/craft/sim      → { tab: "craft", view: "sim" }
#/craft/wks      → { tab: "craft", view: "wks" }
#/gathering/search → { tab: "gathering", view: "gathering-search" }
#/gathering/list   → { tab: "gathering", view: "gathering-list" }
#/gathering        → 搜尋（舊網址）
#/gathering?item=<id> → 搜尋頁並預選該素材（材料 popup 的舊連結）
#/toys           → { tab: "toys" }
#/recipes、#/wks  → 舊網址，對應到 craft 的兩個子頁
```

- 用 `hashchange` 監聽，不需要 react-router；`GatheringPage` 用 `key={window.location.hash}` 重新掛載。
- 導覽列：綠色底、左邊是品牌名＋**虛線框 logo 佔位**（`span.navbar__logo`，等使用者提供圖再換），
  右邊三個項目：製作筆記／採集筆記／玩具箱。
- 「製作筆記」下方有子頁籤：配方搜尋／配裝器／宇宙探索（`subtab`）。
- 「採集筆記」下方有子頁籤：素材搜尋／採集清單。`GatheringPage` 載入
  `gathering-items.json`（索引）與 `gathering.json`（點）；搜尋頁可展開素材詳情，
  清單頁由 `localStorage` 還原並排序。玩具箱仍是 `Placeholder`。
- 採集純邏輯在 `src/gathering/`：`time.ts`（ET／時窗／倒數／`/alarm` 指令）、
  `filter.ts`（篩選）、`storage.ts`（清單）、`alarm.ts`（due 計算）、
  `useGatheringAlarms.ts`（React hook＋Web Audio）。元件只負責 UI。

### 加一個新頁面

1. `src/pages/XxxPage.tsx` 建元件。
2. `App.tsx` 的 `Tab` / `parseHash()` 加路由與導覽項目。
3. 需要資料：`src/data.ts` 加記憶化 loader、`src/types.ts` 加型別。
4. 樣式沿用 `.page`、`.toolbar`、`.chips`、`.result-list` 等既有 class。

## 主題（亮／暗）

`src/styles.css` 用 CSS 變數；`:root` 是亮色，`@media (prefers-color-scheme: dark)` 覆寫：

| 變數 | 用途 |
| --- | --- |
| `--bg` / `--surface` / `--surface-hover` | 背景、卡片、hover |
| `--border` / `--text` / `--muted` / `--accent` | 框線、文字、次要文字、強調色 |
| `--code-bg` / `--chip-bg` / `--chip-active-bg` / `--grade-bg` | 小元件底色 |
| `--navbar-bg` / `--navbar-border` / `--navbar-text` | 導覽列（亮色＝綠色，暗色＝深綠） |
| `--navbar-tab-text` / `--navbar-tab-hover` / `--navbar-tab-active-bg` / `--navbar-tab-active-text` | 導覽列頁籤 |
| `--danger` | 錯誤訊息 |

- `color-scheme: light dark` 讓原生控件（select、scrollbar）跟著切換。
- **不要在元件裡寫死顏色**；新元件一律用變數，否則暗色會壞。
- 暗色時導覽列必須是深色（使用者要求）。

## 配方搜尋頁（`src/pages/RecipesPage.tsx`）

狀態：`query`、`job`（字串，`""`＝全部）、`levelRange`（`"all"` 或 `"1-10"`…）、
`notebook`（`"all"`、`"0"`＝一般、或 division id 字串）、`pageSize`（10／20／50，預設 10）、`page`。

流程：

1. `loadRecipes()`、`loadCraftTypes()`、`loadNotebookDivisions()`（`useEffect`，各自 `.catch`）。
2. `filterRecipes(...)` → `sortRecipes(filtered, selectedDivisionName)`（`useMemo`）。
3. `paginate(filtered, page, pageSize)`。
4. 篩選變更時 `setPage(1)`。

UI：

- 搜尋框（`aria-label="搜尋物品名稱"`）、職業下拉、**筆記類型分組下拉**（`<optgroup>` 依分類）、每頁下拉。
- 等級 chips：全部＋1–10…91–100。**chip 的顯示文字用 en dash（`–`）**，但 `LEVEL_RANGES` 的 id 用
  hyphen（`"91-100"`）；截圖腳本點 chip 時要用 en dash。
- 列表：圖示（`loading="lazy"`）、名稱、`Lv.N`＋星號、職業 badge；點擊詳情頁尚未實作。
- 空狀態：「找不到符合的配方。」
- 分頁：上一頁／第 N / M 頁／下一頁，邊界 disable。

排序：

- 預設是 ETL 給的順序：`jobLevel → stars → rlvl → id`（`search-recipes.json` 已排好）。
- 選到「重建伊修加爾德」時改用 `DisplayPriority → jobLevel → stars → id`（見 04）。
- 其他情況不要重排，否則「全部」會失去等級順序。

## 配裝器（`src/components/GearBuilder.tsx` + `src/pages/GearPage.tsx`）

- `GearBuilder` 是**受控、無資料抓取**的元件：`items`、`materia`、`job`、`level`、`value`、`onChange`、
  `disabled`、`compact` 都由外部傳入；模擬頁用 compact（6 行 × 2 列、只顯示裝備圖示，
  點選後開詳情 popup）重用。
- 版面左右各六槽，沒有中間人物模型：
  - 左：主手、頭部、身體、手臂、腿部、腳部。
  - 右：副手、耳部、頸部、腕部、右指、左指。
  - 資料的 `slot` 仍是 `ring`；右指／左指共用。
- 點空槽開裝備選擇器；點已選槽開詳情（HQ、NQ/HQ 屬性、鑲嵌位、上限）。
- 裝備選擇器只列 `item.level <= level` 的項目；職業等級在 `CharacterSettings` 設定。
- 選擇器另有 iLvl 範圍（預設 `defaultIlvlRange`：100 級是 560–750，90 級是 430–640）；
  可手動改 min/max 或按「預設範圍」重設。
- 可 HQ 的裝備預設 HQ；名字後用 `.hq-mark`（PUA U+E03C）標示，不要另外寫「HQ」文字。
  選擇器的可 HQ 裝備也用同一個圖標。
- 已選槽的 iLv 旁顯示 `${item.level}級以上`；等級不足時卡片給警告，總和不計入。
- `meld-dots`：一般槽藍、禁忌槽紅；空心＝未鑲嵌、實心＝已鑲嵌。
- 詳情魔晶石用一行五格；`.materia-table--grid` 是屬性×型號矩陣，型號由大至小排序。
  popup 有「依鑲嵌位過濾型號」toggle（預設開）：開＝普通位／第一個禁忌位雙數、其餘單數；
  關＝顯示所有可用型號（仍受裝備 iLvl 限制）。禁忌第二槽以後額外允許**貳型／肆型**。
- 魔晶石只能鑲在 `item.itemLevel >= tier.itemLevel` 的裝備；矩陣會直接隱藏 iLvl 不足的型號
  （例如 iLvl 610 的裝備看不到 XI／XII 型）。屬性已達上限時整列灰掉，但未達上限時可以選
  超過上限的魔晶石（總和會標紅）。
- 裝備選擇器只列 `jobs.includes(job)` 且 `slot` 相符的 `gear-items.json` 項目。
- 魔晶石表格欄位：簡稱、屬性、屬性加成、型號、操作；普通位與第一個禁忌位列雙數型號，
  其餘禁忌位單數（`materiaTiersForSlot`）。
- 角色基礎 `CP 180`、`GP 400` 由 `CHARACTER_BASE_STATS` 加進 `gearTotals`；頂部摘要只顯示
  作業／加工／CP 三項（GP 400 仍在 totals，等採集職業支援再顯示）。
- 專家之證由 `character.ts` 加 `+20 作業／+20 加工／+15 CP`，不是裝備列。
- 角色設定（等級、配裝／手動、specialist、食物、藥水）都在 `src/character.ts` 的
  `CharacterConfig`。
- 手動模式：`GearBuilder disabled`，由 `CharacterSettings` 的 4 個數字輸入提供
  等級／作業／加工／CP；手動值直接視為角色數值（可含專家之證），**不再加專家之證屬性**；
  食物／藥水仍會加。
- 設定存在 `localStorage` 的 `ffxiv-craft-journal.character.v1`，以職業分開存完整
  `{ level, mode, gear, manual, specialist, food, medicine }`。
- 魔晶石配置另有 session cache（`slotId:itemId`），換掉裝備再換回來會還原；目前只在
  當前瀏覽 session 有效，重新載入頁面後只保留目前裝備的設定。
- 樣式 class：`.gear-builder`、`.gear-slot`、`.gear-summary`、`.overlay`、`.picker`、
  `.gear-detail`、`.meld-slot`、`.meld-dots`、`.materia-table--grid`。

## 模擬器（`src/pages/SimPage.tsx`）

- 入口不是導覽列頁籤：配方搜尋的整列可點，WKS 任務展開後點配方，兩者都指向
  `#/craft/sim/<recipeId>`。沒有 id 時（`#/craft/sim`）顯示「請從配方搜尋或宇宙探索進入」，
  不再提供第二個配方搜尋器；頁首「返回」用 `history.back()` 回上一頁。
- 「動作」面板有「手動動作／自動求解」切換；自動求解由 raphael-solver wasm 在 Web Worker
  執行，完成後可把 steps 套回手動模式。
- 配方材料（`HqMaterials`）把碎晶／水晶／晶簇放在上方，其餘材料用「素材／普通／優質」
  按鈕分配數量；「普通」「優質」欄位本身也是全部改普通／全部改優質的按鈕，沒有可 HQ 材料時
  灰掉。不可 HQ 的材料只顯示普通。依 `material_factor`、材料 iLvl 與 HQ 數量算初始品質；
  模擬與求解的 `maxQuality` 都會先扣掉初始品質，結果再加回去顯示。
- 配方名稱區塊第三行直接顯示「難度／品質／耐久」，不再有左側配方目標卡片。
- 配方名旁有「繁中市場工具」外部連結（新分頁）；`isUntradable` 的成品不顯示。URL 由
  `src/market.ts` 的 `marketItemUrl(itemId, itemName)` 產生並編碼名稱。
- 材料列／碎晶可點擊開啟 `MaterialPopup`：製作（列出該素材的配方）、採集（連到
  GatheringPage）、市場（可交易時）。`material-sources.json` 會把三無素材標成友好部族、
  釣魚、WKS 任務中採集、同地圖雜貨商人、任務提供、工票兌換、FATE 怪物掉落、
  軍票／同盟徽章兌換或鯰魚精商人兌換，popup 直接顯示來源；remaining 才顯示建議。
- 若目前作業／加工低於配方需求，配方名稱下方顯示警告橫額，但仍可模擬。
- 版面：左側角色／材料；右側上方「製作狀態」橫跨整個內容寬度，下方
  「動作／求解」與「手法／巨集」並排。切到自動求解時，手法與巨集仍然保留在右側。
- 求解完成後，結果直接反映在「製作狀態」與右側「手法／巨集」；求解 steps 會自動成為目前手法，
  不再另外開結果區塊，也沒有「套用到手動模擬」按鈕。
- 自動求解 checkbox 會依條件顯示不可用原因：掌握需 Lv.65 職業任務、專心致志需專家之證＋Lv.86、
  快速改革需專家之證＋Lv.96、工匠的神速技巧需 Lv.80 且配方低 10 級以上；原因放在 checkbox
  文字第二行。
- 角色數值與配裝器共用 `CharacterConfig`：`CharacterSettings` 可切配裝／手動、設等級、
  專家之證、食物、藥水；配裝器是 compact `GearBuilder`，直接以 6 行 × 2 列顯示裝備圖示，
  點擊已選槽開裝備詳情 popup，空槽開選擇器。
- 最終數值由 `computeCharacterStats` 計算：配裝 base → 專家之證 → 食物／藥水
  （`relative` 用 `min(floor(base × value / 100), max)`）；手動 base 不再加專家之證。
- 食物／藥水下拉按 **iLvl 由大至小** 排序，選項文字含 iLvl、「目前 base 下的實際加成＋
  （百分比／上限）」；選中後下方再顯示 NQ/HQ 的實際加成。
- 目標值由 `src/sim/recipe.ts` 的 `buildSimConfig` 依 `rlvls.json`、`level-sync.json`
  和三個 factor 計算；等級同步配方耐久固定 80。
- 動作面板由 `src/sim/actions.ts` 分組（進展／品質／Buff／耐久回復／其他）；送目前動作
  序列＋所有候選到 wasm，取得目前 state 與每個動作的 preview。
- wasm 在 `src/sim/raphael.ts`：`fetch("wasm/raphael.wasm")` → `WebAssembly.instantiate`，
  用 `alloc/simulate/dealloc` 的 JSON ABI；單執行緒，不需要 COOP/COEP。
- 每一步、每個候選都由 raphael-sim 實際計算；狀態列、buff chip、巨集、復原／重設都在頁面上。
- 尚未支援：專家配方條件、求解歷史／URL 分享、配方匯出。
- 樣式 class：`.app--wide`、`.sim-layout`、`.sim-panel`、`.sim-bar`、`.sim-action`、`.sim-steps`、
  `.sim-macro`、`.sim-modes`、`.sim-auto`、`.character-settings`。

## 宇宙探索頁（`src/pages/WksPage.tsx`）

- 星球 chips（只列 0 渴望灣、1 行星法恩娜；2/3 未開放隱藏）。
- 職業 chips（由 `craft-types.json` 動態產生）。
- 任務類型 chips：`MISSION_TYPES`（全部、D/C/B/A、高難、高難+、時間限定、天氣限定、連續任務、緊急任務）。
- **全部用 chips，不用下拉**（使用者明確要求）；沒有名稱搜尋。
- 預設：`planet = 0`（渴望灣）、`job = 0`（木工）、`type = "全部"`。
- 任務列：名稱、階級 badge、職業、產物（icon＋名稱）；`typeTags()` 產生時間／天氣／連續／緊急標籤。
- 整列是 `role="button"` 的 summary；點擊／Enter／Space 展開該任務的配方清單
  （`mission.recipes` 已含 id、名稱、圖示、job、jobLevel、stars），再點配方進 `#/craft/sim/<id>`。

## 採集筆記（`src/pages/GatheringPage.tsx`）

- 子頁籤：`#/gathering/search` 素材搜尋、`#/gathering/list` 採集清單。
- 頁首有 `EorzeaClock`：`formatEtNow(eorzeaHours(now))`，前面加 Lodestone 的 `\ue0db`（U+E0DB）圖示。
- 搜尋頁載入 `gathering-items.json`（索引）與 `gathering.json`（點）；篩選有名稱、採集類型、
  筆記（`GatheringSubCategory` 的 `FolkloreBook`；`Division` 作 optgroup）、父地圖分組的地圖、
  等級 chips、常時／限時／傳說 chips，每頁 10／20／50。地圖下拉用 `<optgroup>` 依
  `PlaceNameRegion` 分組；同名 Diadem 只留一個「雲冠群島」選項，過濾時用名稱比對。
- 搜尋結果排序在 ETL 的 `buildGatheringSearchList`：一般素材先按等級；有筆記分類的素材之後按
  `GatheringSubCategory.Division` → `GatheringType` 0–3 → row id，對齊採集筆記順序。
- 點一列在上方展開 `GatheringItemDetail`（地圖分組、每個點的時間窗、下一次本地時間／倒數、
  複製 `/alarm` 指令）；詳情頁不再顯示「可 HQ／不可 HQ」，有筆記分類的素材會顯示類別名稱。
- 每個有座標的採集點有「查看地圖」按鈕，開 `GatheringMapPopup`：xivapi
  `/api/asset/map/<Map.Id>`；標記位置用 `imageX/imageY`（2048×2048 圖片的百分比，
  不是遊戲座標百分比），圈用 `radius`；929／939 的 Diadem 以同名「雲冠群島」fallback 到
  `a2fx/00`。沒有導航路徑。
- 點列可加入清單（預設鬧鐘開）；`MaterialPopup` 的「採集」區塊也有「加入採集清單」。
- 清單頁由 `localStorage` 的 `ffxiv-craft-journal.gathering.v1` 還原（`{ items: [{ id, alarm }] }`），
  依「現在可採 → 下一次開始 → 常時」排序；每列有鬧鐘開關、移除、複製下一組時窗的遊戲指令。
- 鬧鐘：`GatheringAlarmHost` 掛在 `App`，因此切到配方／模擬／配裝頁也會響。它用
  `useTrackedGatheringItems` 監聽 localStorage，只有列表裡有開啟鬧鐘的項目時才載入採集資料；
  `useGatheringAlarms` 每秒用 `now` 比對 `findDueAlarms`，開窗前 3 分鐘顯示 banner 並播放
  Web Audio 音效。沒有瀏覽器 Notification、沒有後端；已響過的 `(item, point, startAt)` 存在
  模組層級 Set，切換頁面不會重響。
- 遊戲指令：每個時窗一行 `/alarm "<name>" et rp <HHMM> 3 se04`；`rp` 在每個 ET 日重複。
  名稱截到 10 字（社群回報的上限），多時窗加 ` 1`／` 2` 後綴。
- 時間邏輯全部在 `src/gathering/time.ts`：`ET_HOUR_MS = 175_000`、`windowTiming`（含跨午夜）、
  `nextWindowAtPoint(s)`、`formatCountdown`、`inGameAlarmCommands`。`pointsForItem` 會把同一個
  地點／等級／類型／時窗的重複 `GatheringPoint` 去重。
- 樣式 class：`.et-clock`、`.gathering-result-list`、`.gathering-result`、`.gathering-detail`、
  `.gathering-point`、`.gathering-window`、`.gathering-list-row`、`.alarm-banner`、`.gathering-copy`、
  `.gathering-map-popup`、`.gathering-map`、`.gathering-map__dot`、`.gathering-map__ring`。

## `src/logic.ts`（純函式，都有測試）

| 函式 | 行為 |
| --- | --- |
| `LEVEL_RANGES` | `{ id: "1-10", min, max }` … `"91-100"` |
| `filterRecipes(list, { query, job, levelRange, notebook })` | query 去空白轉小寫、`includes`；job／notebook 用字串比對；levelRange 含頭尾 |
| `sortRecipes(list, divisionName)` | 只有「重建伊修加爾德」按 `displayPriority` 重排，其餘回傳複本 |
| `paginate(items, page, pageSize)` | 頁數至少 1、clamp `page`，回傳 `{ items, page, pageCount }` |
| `MISSION_TYPES` / `matchesType` / `filterMissions` | WKS 的類型比對與篩選 |
| `formatHour(hour)` | 艾歐澤亞時間 → `HH:MM` |
| `iconUrl(icon)` | xivapi 圖示 URL（見 04 第 6 節） |

## 資料載入（`src/data.ts`）

- 用 `fetch("./data/<file>.json")`（相對路徑，配合 `base: "./"`）。
- 每個 loader 用模組層級的 promise 記憶化，重複呼叫不會重抓。
- 配方／WKS 列表只載入 `search-recipes.json`、`search-wks.json`、`craft-types.json`、
  `notebook-divisions.json`；採集頁另載 `gathering-items.json` 與 `gathering.json`。
  **不要**在列表頁載入 `recipes.json` / `items.json`（5.4 MB / 3.0 MB）。

## 字型

`src/assets/FFXIV_Lodestone_SSF.woff` 由 Vite 打包（`url("./assets/…")` 會被改寫成 hashed 檔名）。
`@font-face` 的 `unicode-range: U+E020-E0DB` 只在 PUA 字元生效，不影響中英文。

## 可及性／小細節

- 圖示 `<img alt="" width={40} height={40} loading="lazy">`（裝飾性）。
- 搜尋框有 `aria-label`；按鈕都是 `<button type="button">`。
- 顏色對比：暗色與亮色都要檢查（截圖看）。

## 樣式 class 速查

`.page`、`.toolbar`、`.toolbar__search`、`.toolbar__field`、`.filter-group`、`.filter-group__label`、
`.chips`、`.chip`、`.chip--active`、`.result-count`、`.result-list`、`.result-row`、`.result-row__icon`、
`.result-row__name`、`.result-row__meta`、`.result-row__stars`、`.result-row__badge`、`.pager`、
`.pager__status`、`.filters`、`.mission-row`、`.mission-row__title`、`.mission-row__meta`、`.notice`
