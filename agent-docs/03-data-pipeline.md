# 03 — 資料管線（CSV → JSON）

## 原始資料從哪來

| 東西 | 來源 |
| --- | --- |
| `tool/data_processor/sheets/*.csv` | [fae-industries/xiv-data](https://github.com/fae-industries/xiv-data) 的 `exd/tc`，commit `2943e87a40ab55270fff74ad003a31cb7627abe6` |
| `tool/data_processor/schemas/*.yml` | [xivdev/EXDSchema](https://github.com/xivdev/EXDSchema) `ver/2025.07.30.0000.0000` |

兩者都**不進版控**（約 32 MB，`.gitignore` 有列）。要重建資料的人必須自己取得。
`public/data/*.json` 則是產物，會進版控（決定見 [08-conventions.md](08-conventions.md)）。

## CSV 的坑（為什麼不能 `split(",")`）

- BOM 在檔頭（`csv-parse` 的 `bom: true` 處理）。
- 欄位裡有**引號包住的換行**：光 `Item.csv` 就約 1.7 萬個（描述文字）。手寫 splitter 一定壞。
- 第一欄是索引欄 `#`：`123`（一般列）或 `123.4`（子列）；某些匯出會用「空索引＝接續上一列的子列」。
- 每個檔都有表頭，欄位順序不是「`#` 之後照順序」；一律用欄位名稱取值。
- 檔案必須依 key 排序、子列必須從 0 連續；解析器會檢查，壞掉就丟 `SheetError`（含行號）。

## 模組

### `src/csv.ts`

`parseCsv(text, source)` → `{ header, records }`。
`csv-parse` 設定：`bom`、`info`（取得行號）、`skip_empty_lines`、`relax_column_count: false`
（欄數不符直接報錯，不要放寬）。

### `src/sheet.ts`

- `SheetRow`：`key`、`subRow`、`line`、`cells`、`get(column)`、`has(column)`、`toJSON()`。
- `Sheet`：`header`、`columns`（不含索引欄）、`rows`、`row(key, subRow=0)`、`require(...)`、
  `group(key)`（同 key 的所有子列）、`keyCount`、`rowCount`、`subRowCount`、`keys()`。
- `parseSheet(name, text, options)`、`loadSheet(path)`。
- 值**一律保留原始字串**；`Number()`、`=== "True"` 這類轉型留給 `extract.ts`，避免在解析層猜語意。

```ts
import { loadSheet } from "./tool/data_processor/src/index.ts";
const sheet = loadSheet("tool/data_processor/sheets/Recipe.csv");
sheet.row(36183)?.get("ItemResult");
```

### `src/extract.ts`

所有 `build*` 函式都在這裡；`buildDataset(sheets)` 把 `SheetBundle` 變成完整 `Dataset`。
`SheetBundle` 的欄位就是 `build.ts` 的 `SHEET_NAMES`，兩邊要同步（測試也有一份清單）。

主要 builder：`buildItemIds`、`buildItems`、`buildRecipes`、`buildRecipeLevels`、
`buildCraftTypes`、`buildActions`、`buildMateria`、`buildFood`、`buildMedicine`、`buildGear`、
`buildGearItems`、`buildLevelSync`、`buildGathering`、`buildWks`、`buildNotebookDivisions`。

### `src/search-index.ts`

把 `Dataset` 壓成前端搜尋頁要用的精簡陣列：

- `buildRecipeSearchList`：`{ id, item, name, icon, rlvl, job, jobLevel, stars, notebook, displayPriority }`，
  排序 `jobLevel asc → stars asc → rlvl asc → id asc`。
- 採集搜尋 `buildGatheringSearchList`：一般素材（無筆記）先按 `minLevel → name → id`；
  有筆記分類的素材之後按 `GatheringSubCategory.Division → GatheringType → row id`，
  同分類再按 `minLevel → name → id`。
- `buildSimRecipeList`：模擬頁專用的配方清單（含三個 factor、`requiredQuality`、`expert`、
  `maxLevelScaling`、材料 id／數量），獨立成 `sim-recipes.json`，避免搜尋頁多載。
- `buildSimIngredientItems`：所有配方材料用到的 item metadata（名稱、圖示、iLvl、可否 HQ），
  獨立成 `sim-ingredient-items.json`，避免在每筆配方重複名稱／圖示。
- `buildWksSearchList`：任務名稱、階級、職業、產物、配方物件（id、名稱、圖示、job、jobLevel、
  stars）、時段／天氣、連續／緊急旗標、星球。點任務展開配方後可直接連到 `#/craft/sim/<id>`。

### `src/build.ts`

`pnpm data:build` 的入口。讀 `SHEET_NAMES`、呼叫 `buildDataset`，把 19 個 JSON 寫到 `public/data/`
（含 `actions.json`、`notebook-divisions.json`、`search-recipes.json`、`search-wks.json`）。

**新增一張表時要改**：`build.ts` 的 `SHEET_NAMES`、`tool/data_processor/test/extract.test.ts` 的 `SHEET_NAMES`、
`SheetBundle` 介面、對應 builder、`Dataset` 與輸出檔、README 的檔案表。

## 產物（`public/data/`）

| 檔案 | 大小（參考） | 內容 |
| --- | --- | --- |
| `items.json` | ~3.2 MB | 與製作相關的道具：圖示、HQ、堆疊、部位、NQ 屬性值、HQ 屬性值、`itemLevel` |
| `recipes.json` | ~5.6 MB | 配方：產物、職業、`rlvl`、三個 factor、材料、`maxLevelScaling`、`materialFactor`、`notebook`、`displayPriority` |
| `rlvls.json` | 小 | `RecipeLevelTable` 每列：基礎作業／加工／耐久、除數、係數 |
| `craft-types.json` | 小 | 職業 id → 名稱 |
| `actions.json` | ~11 KB | 36 個製作動作：名稱、圖示（各職業）、CP、等級、專家、說明；`ClassJob = -1` 已過濾 |
| `materia.json` | 小 | 六種屬性（GP/CP/作業/加工/獲得力/鑑別力）的魔晶石：簡稱、型號（1–12）、數值、iLvl |
| `gear.json` | ~58 KB | `ItemLevel` 屬性預算、部位千分比、屬性名稱 |
| `gear-items.json` | ~570 KB | 配裝器目錄：2,227 件工匠可用裝備、職業 flags、NQ/HQ 屬性、鑲嵌上限 |
| `level-sync.json` | 小 | 玩家等級 → 換算 `rlvl` |
| `food.json` / `medicine.json` | 小 | 食物／藥品效果（iLvl、NQ/HQ、上限）；下拉按 iLvl 降冪 |
| `gathering.json` | ~1006 KB | 採集點（地圖、父地圖、地名、類型、等級、筆記分類、ET 時窗、`ephemeral`、Map id／座標／半徑）＋道具 → 採集點索引；2,368 點／1,008 素材 |
| `gathering-items.json` | ~315 KB | 採集筆記搜尋清單（1,008 筆）：名稱、圖示、iLvl、等級範圍、類型、常時／限時／傳說、地點／父地圖、筆記分類、點數 |
| `wks.json` | ~192 KB | 宇宙探索任務 |
| `notebook-divisions.json` | ~4 KB | 筆記類型下拉選單（52 個，同名已合併） |
| `sim-recipes.json` | ~5.8 MB | 模擬頁配方：id、名稱、圖示、職業、rlvl、三個 factor、必要品質、專家、等級同步、必要作業／加工、是否不可交易、材料 id／數量 |
| `sim-ingredient-items.json` | ~310 KB | 配方材料 metadata：名稱、圖示、iLvl、可否 HQ、是否碎晶 |
| `material-sources.json` | 小 | 270 件三無素材的來源分類（友好部族／釣魚／WKS／雜貨商人／任務／工票／FATE／軍票與同盟徽章／鯰魚精商人；靜態分析產物） |
| `search-recipes.json` | ~1.8 MB | 配方搜尋清單（13,074 筆） |
| `search-wks.json` | ~290 KB | 任務搜尋清單（760 筆，含展開用的配方物件） |
| `manifest.json` | 小 | `{ version: 2, generatedAt, counts }` |

`manifest.generatedAt` 每次重建都會變，會製造 diff 噪音；曾提議移除但**尚未決定**（見 08）。

## 資料不變量與已知怪癖

- `ItemResult = 0` 的配方不輸出（1,335 筆），ETL 前就排除。
- `Recipe 37429` 的 `Ingredient[7] = -1`：材料 id 可能為負，讀取時要能容忍（不要 `require` 到爆）。
- 食物／藥品只留有效果的列：`ItemAction` 過濾後食物 103、藥品 12；若不過濾會混入 408／121 筆戰鬥食物。
  讀法見 [04-game-data.md](04-game-data.md) 的「食物與藥品」。
- 等級同步配方 480 筆，`maxLevelScaling` 全部是 100；實際 `rlvl` 依玩家等級變動，**JSON 不預乘**。
- `RecipeNotebookList` 只有 `0` 與 `≥1000` 兩種值；一般配方一律 0。
- 有 24 筆配方同時是秘笈又是收藏品類；分類以 `RecipeNotebookList` 為準（不要再用 `SecretRecipeBook` 猜）。
- 宇宙探索任務 760 筆，其中 528 筆名稱含 U+E0BE（等級同步圖示）。
- 採集資料跳過 `TerritoryType = 1`（艾奧傑亞佔位）與釣魚（`GatheringType = 5`）；雲冠群島 Diadem（901／929／939）保留。
- `GatheringSubCategory.FolkloreBook` 以「重建伊修加爾德」開頭且地圖不是雲冠群島的點已失效，ETL 跳過；雲冠群島內的重建素材保留。
- 筆記篩選用 `GatheringSubCategory` 的 `FolkloreBook`／`Division`（列 2000 起），`GatheringType` 仍由採集類型篩選；地圖用 `TerritoryType.PlaceName`，父地圖用 `PlaceNameRegion`。
- `gathering.json` 不再依 `items.json` 過濾，所以非配方素材也會出現。
- 採集時窗的 `160` 是 HHMM 的「1:60」＝2 小時；`300`＝3 小時；傳說點 `EphemeralStartTime`／`End` 是 4 小時。`ephemeral` 標記只有時間窗，天氣需求不在匯出的表裡。

## 測試

`tool/data_processor/test/`：

- `csv.test.ts`：BOM、引號換行、欄數不符、空檔。
- `sheet.test.ts`：索引／子列、排序檢查、欄位查詢。
- `extract.test.ts`：對真實 sheets 跑 `buildDataset`，驗證筆數、排序、分類、NotebookDivision、
  DisplayPriority、星球分類等不變量。

跑測試需要 `sheets/`；沒有 sheets 時至少跑 `src/*.test.ts` 與 typecheck。
