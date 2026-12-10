# 白巧拿鐵生產日記

《最終幻想 14》的製作配方搜尋、模擬與求解工具，以及採集點／限時提示。純網頁版，部署目標為 GitHub Pages。

## 現況

| 部分 | 狀態 |
| --- | --- |
| 前端骨架（Vite + React + TypeScript） | ✅ 可啟動、可建置 |
| 配裝器（`#/craft/gear`） | ✅ 12 槽、裝備選擇、HQ、魔晶石 |
| 資料讀取（`tool/data_processor`） | ✅ 能解析 `tool/data_processor/sheets/*.csv` |
| CSV → JSON 的 ETL | ✅ `pnpm data:build` 產出 `public/data/` |
| 手動模擬（單執行緒 wasm） | ✅ 配方→角色數值→動作→巨集 |
| 自動求解（單執行緒 wasm） | ✅ HQ／只求過／指定品質；含 HQ 材料初始品質；Worker 執行 |
| 採集筆記（素材搜尋／採集清單） | ✅ 開放世界＋雲冠群島、筆記／父地圖篩選、ET 時鐘、時窗倒數、localStorage 清單 |
| 採集鬧鐘 | ✅ 頁內提示＋音效（開窗前 3 分鐘）＋遊戲內 `/alarm ... et rp` 指令 |
| 採集地圖 | ✅ `ExportedGatheringPoint` + `Map` 轉座標，xivapi 地圖＋標記 |

## 環境需求

- **Node.js ≥ 24**：資料處理模組直接以 Node 內建的 TypeScript type stripping 執行 `.ts`，不需要 `tsx` 或預先編譯。
- **pnpm 10**：`npm install` 沒有 workspace 支援，請用 `pnpm`。

```bash
pnpm install
pnpm dev        # http://localhost:5173
pnpm build      # 型別檢查 + 產生 dist/
pnpm test       # 資料處理＋前端純邏輯（含採集 ET／鬧鐘）單元測試
pnpm data:build # 重新產生 public/data/*.json
./scripts/build-raphael-wasm.sh         # 只有改 tool/raphael-wasm 時才需要
./scripts/build-raphael-solver-wasm.sh  # 只有改 tool/raphael-solver-wasm 時才需要
```

在 WSL 上先 `export COREPACK_HOME="$PWD/.cache/corepack"`（corepack 才不會去寫家目錄），
且 `node_modules/` 要用 Linux 的 `pnpm install` 重裝；細節見 `agent-docs/06-verification.md`。

## 目錄結構

```
agent-docs/              給後續代理的知識庫（遊戲資料語意、踩坑、驗證流程）
docs/                    介面參考（crafting-ui-reference.md）與驗證截圖
src/                     前端（React）
  components/GearBuilder.tsx  可複用的配裝器（受控、compact／disabled）
  components/CharacterSettings.tsx 配裝／手動、專家之證、食物／藥水
  components/HqMaterials.tsx  HQ 材料與初始品質
  components/Gathering*.tsx   採集搜尋、素材詳情、採集清單、鬧鐘 banner
  pages/GatheringPage.tsx   採集筆記頁（子頁籤：素材搜尋／採集清單）
  gathering/                採集純邏輯：ET 換算、時窗、篩選、localStorage、鬧鐘
  character.ts             角色設定與最終數值（配裝器／模擬器共用）
  sim/                     模擬核心（raphael wasm ABI、配方設定、動作分組）
tool/raphael-wasm/          raphael-sim v0.29.3 的 wasm 包裝（Rust）
tool/raphael-solver-wasm/   raphael-solver v0.29.3 的 wasm 包裝（Rust）
tool/web-time-stub/         solver wasm 用的零長度 web-time stub
public/wasm/raphael.wasm    模擬用 wasm（進版控）
public/wasm/raphael-solver.wasm 求解用 wasm（進版控）
tool/data_processor/     讀取 sheets/*.csv 的 Node 模組
  sheets/                遊戲資料的原始 CSV 匯出（不進 git）
  schemas/               每張表的欄位定義與連結目標（EXDSchema 格式）
  src/csv.ts             CSV 解析（包裝 csv-parse）
  src/sheet.ts           把 CSV 變成 Sheet / SheetRow（含 index 與 sub-row）
  src/cli.ts             命令列檢查工具
  test/                  單元測試（node:test）
```

## 前端

綠色導覽列有三個項目：**製作筆記**、**採集筆記**、**玩具箱**（左上角是待補的 logo 佔位框）。`製作筆記` 底下分成「配方搜尋」、「配裝器」與「宇宙探索」三個子頁籤；`採集筆記` 底下分成「素材搜尋」與「採集清單」，玩具箱仍是「尚未實作」的佔位頁。

- `#/craft/recipes` 配方搜尋：物品名稱搜尋、製作職業（單選下拉）、等級區間（1–10 … 91–100）、筆記類型（依 NotebookDivision 分組的下拉選單）、每頁 10／20／50 項（預設 10）。未輸入關鍵字時列出全部配方，依等級由低至高（同級再依星數）；列表顯示圖示、名稱、等級（含星數）與製作職業；整列點擊直接進模擬頁。
- `#/craft/gear` 配裝器：左右各六個部位（主手／頭部／身體／手臂／腿部／腳部；副手／耳部／頸部／腕部／右指／左指），可設定職業等級與 iLvl 範圍、選裝備、預設 HQ、鑲嵌魔晶石；也可切換「手動輸入」（互動式配裝停用）。專家之證 +20／+20／+15 會計入；每個職業的配置存在 `localStorage`，與模擬器共用。
- `#/craft/sim` 模擬器：從配方列或宇宙探索展開的配方進入；角色數值與配裝器同步，可切手動輸入（不再加專家之證屬性）、選食物／藥水、HQ 材料初始品質。配裝器以 6×2 圖示格顯示，點擊開詳情；材料區把碎晶／水晶／晶簇放上方，其餘素材用普通／優質按鈕分配；點素材名稱可開啟來源 popup（製作／採集／市場）。配方名稱第三行顯示難度／品質／耐久；數值不足配方需求時顯示警告但仍可模擬。可交易成品在配方名旁有「繁中市場工具」新分頁連結，不可交易成品不顯示。製作狀態橫跨右側，動作／求解與手法／巨集並排；求解結果直接顯示在製作狀態與右側手法／巨集，steps 自動套用；「手動動作／自動求解」在動作面板切換；手動模式由 raphael-sim wasm 計算動作預覽與巨集；自動求解由 raphael-solver wasm 在 Worker 執行；「返回」回到上一頁。
- `#/craft/wks` 宇宙探索：預設「渴望灣 + 木工」；星球、職業、任務類型全部展開（非下拉）。任務類型可選「全部」或 D／C／B／A／高難／高難+／時間限定／天氣限定／連續任務／緊急任務。星球 3、4 尚未開放，介面上不顯示。點任務列可展開對應配方，再點配方進模擬頁。
- `#/gathering/search` 採集素材搜尋：名稱、採集類型、筆記（`GatheringSubCategory`，2000 起）、父地圖分組的地圖、等級區間、常時／限時／傳說、每頁 10／20／50 項；頁首有 `\ue0db` 前綴的 ET 時鐘；點一列展開該素材的採集點，採集點可開地圖標記。
- `#/gathering/list` 採集清單：`localStorage` 持久化、依下一次時窗排序、現在可採 highlight、每項鬧鐘開關、複製遊戲內 `/alarm` 指令。
- `#/gathering?item=<id>&name=<name>` 舊的材料 popup 連結，會直接選取該素材；`#/toys` 仍是佔位頁。

搜尋頁只載入 `public/data/search-recipes.json`（約 1.8 MB）與 `search-wks.json`（約 290 KB），不會一次拉完整的 `recipes.json` / `items.json`。採集筆記只載入 `gathering-items.json`（約 315 KB）與 `gathering.json`（約 1006 KB）。

任務名稱裡的等級同步／HQ 圖示使用 FFXIV Lodestone 字型（`src/assets/FFXIV_Lodestone_SSF.woff`，`unicode-range: U+E020-E0DB`）。

### 筆記類型（NotebookDivision）

`Recipe.RecipeNotebookList` 的值 ≥ 1000 時指向特殊分組；一般升級配方是 0（顯示為「一般」）。 每個 NotebookDivision 在 `RecipeNotebookList` 佔用固定 8 列（每個製作職業一列，未開放的職業留空），從 1000 開始依 division id 排序：

```
row = 1000 + (divisionId - 1000) * 8
```

`NotebookDivision.CraftOpeningLevel = 255` 的分組（例如傳承錄、收藏品交易 71–80、搜尋対象外）仍佔用它們的 8 列，但不會出現在篩選器與畫面上。

同一分類下同名的分組（職業故事的中庸工藝館交易／魔法大學交易／珠串萬貨街交易，各拆成 3 個 division）會合併成一個選項；名稱含「其他」的項目（含「秘笈：其他」與整個「其他」分類）一律排在兄弟項目的最後。

選到「重建伊修加爾德」時，配方依 `Recipe.DisplayPriority` 由小到大排序（第四期優先），同一優先級再依等級、星數、id 排序。

主題：預設亮色，跟隨系統切換暗色；暗色時導覽列使用深綠色。

要重新截圖驗證：先用 `--remote-debugging-port=9222` 開一個 headless Chromium（或 Edge），再跑
`BASE_URL=http://127.0.0.1:5210 node scripts/screenshot.mjs`，圖會輸出到 `docs/screenshots/`。
環境差異（WSL 只需 `workspace-write`、Windows 需要 full-access）見 `agent-docs/06-verification.md`。

## 資料處理模組

### 為什麼需要它

`tool/data_processor/sheets/` 裡的 CSV 有以下特性，所以不能用 `split(",")` 硬幹：

- `Item.csv` 有約 1.7 萬個欄位內含換行（描述文字），必須靠真正的 CSV 解析器。
- 第一欄固定是索引欄 `#`，可能是 `123`，也可能是 `123.4`（子列，例如 `GatheringItemPoint.csv`）。
- 每個檔案都有表頭；欄位順序不等於 `#` 之後照順序排。

因此模組以 [`csv-parse`](https://csv.js.org/parse/) 解析，再把結果組成 `Sheet`：

```ts
import { loadSheet } from "./tool/data_processor/src/index.ts";

const sheet = loadSheet("tool/data_processor/sheets/Recipe.csv");

sheet.columns;              // ["RequiredQuality", "Quest", ...]
sheet.require(0).get("ItemResult");   // "0"
sheet.row(0, 0)?.cells;     // 對應欄位的原始字串
sheet.group(1234);          // 某個 key 的所有子列
```

數值一律保留原始字串，轉型（`Number()`、`=== "True"`）留給之後的 ETL 決定，避免在這裡猜測遊戲資料的語意。

### 命令列

```bash
pnpm data:inspect                # 列出 sheets/ 下每個表的摘要
pnpm data:inspect Recipe         # 單一表（自動到 sheets/ 找 Recipe.csv）
pnpm data:inspect Item --columns # 連欄位名稱一起列出
pnpm data:inspect Recipe --row 36183 --sample 2
```

摘要包含索引欄、欄位數、key 數、資料列數與子列數，用來決定「哪個功能要哪些表」。

### 產出的 JSON（`public/data/`）

`pnpm data:build` 會讀 `tool/data_processor/sheets/*.csv` 並輸出：

| 檔案 | 內容 |
| --- | --- |
| `items.json` | 與製作相關的道具（配方引用、魔晶石引用、帶製作/採集屬性、食物與藥品），含圖示 id、HQ、堆疊、部位、NQ/HQ 屬性值 |
| `recipes.json` | 配方：產物、製作職業、`rlvl`、難度/品質/耐久 factor、材料、可調等級（**不預乘**，因為等級同步會改變實際數值） |
| `rlvls.json` | `RecipeLevelTable`：每個 `rlvl` 的基礎作業/加工/耐久與除數、係數 |
| `craft-types.json` | 製作職業 id → 名稱（木工…烹調） |
| `actions.json` | 36 個製作動作：名稱、各職業圖示、CP、等級、專家旗標、說明（`ClassJob = -1` 的廢棄列已過濾） |
| `materia.json` | 六種屬性（GP/CP/作業/加工/獲得力/鑑別力）的魔晶石：簡稱、型號（1–12）、數值、iLvl |
| `gear-items.json` | 配裝器用的精簡目錄：可裝備、有屬性、工匠可用的 2,227 件；含職業 flags、NQ/HQ 屬性、鑲嵌上限 |
| `gear.json` | `ItemLevel` 的屬性預算、每個部位可用的千分比、屬性名稱（屬性上限用） |
| `level-sync.json` | 玩家等級 → 換算後的 `rlvl`（等級同步） |
| `food.json` / `medicine.json` | 食物與藥品的效果（NQ/HQ 數值與上限） |
| `gathering.json` | 採集點（地圖、父地圖、地名、類型、等級、筆記分類、ET 時窗、是否傳說、地圖 id／座標／半徑）與道具 → 採集點索引；共 2,368 點／1,008 素材 |
| `gathering-items.json` | 採集筆記搜尋用精簡目錄（1,008 筆）：名稱、圖示、iLvl、等級範圍、類型、常時／限時／傳說、地點／父地圖、筆記分類、點數 |
| `wks.json` | 宇宙探索任務：名稱、階級（D/C/B/A/高難/高難+）、職業、產物、配方、時段／天氣需求、連續與緊急旗標 |
| `notebook-divisions.json` | 筆記類型下拉選單的分組（52 個 NotebookDivision，同名者已合併） |
| `sim-recipes.json` | 模擬頁配方：名稱、圖示、職業、rlvl、三個 factor、必要品質、專家、等級同步、必要作業／加工、是否不可交易、材料 id／數量 |
| `sim-ingredient-items.json` | 配方材料 metadata：名稱、圖示、iLvl、可否 HQ（初始品質用） |
| `material-sources.json` | 270 件無製作／採集／市場素材的來源分類（友好部族／釣魚／WKS／雜貨商人／任務／工票／FATE／軍票與同盟徽章／鯰魚精商人） |
| `manifest.json` | 版本、產生時間、各項筆數 |

### 宇宙探索任務的分類

`WKSMissionUnit.LevelGroup` 對應任務階級：1–4 = D/C/B/A，5 = 高難，6 = 高難+。
`WKSMissionUnit.WKSMissionLotterySpecialCond` 指向 `WKSMissionLotterySpecialCond`：

- 1–12：2 小時時段（0–2、2–4 … 22–24），17–22：4 小時時段 → **時間限定**
- 13–16：`WeatherRequired` 非零 → **天氣限定**
- `LockedBehind` 非零 → **連續任務**；`IsSpecialQuest` → **緊急任務**

### 採集筆記的範圍與時間

- 只排除 `TerritoryType = 1`（艾奧傑亞佔位：任務／活動／舊雲冠群島）。雲冠群島（901／929／939 等 Diadem 副本）是有效內容，會保留。
- `GatheringSubCategory` 屬於「重建伊修加爾德」但地圖不是雲冠群島的點已失效，ETL 直接跳過（148 點）；雲冠群島內的重建素材保留。
- 筆記篩選來自 `GatheringSubCategory`（列 2000 起）：類別名稱取 `FolkloreBook`，`Division` 作分組，`GatheringType` 仍由「採集類型」篩選。沒有分類的素材歸在「一般（未分類）」。
- 搜尋結果排序：一般素材先按等級；有筆記分類的素材之後按 `GatheringSubCategory` 的 `Division` → `GatheringType` 0–3 → row id 排，對齊採集筆記。
- 地圖下拉依 `TerritoryType.PlaceNameRegion`（父地圖）分組，`PlaceName` 是子地圖；同名的 Diadem 副本合併成一個「雲冠群島」選項。
- 頁首顯示目前 ET 時鐘，時間前綴是 Lodestone 的 `\ue0db` 圖示。
- 所有採集物已不再有 HQ，詳情頁不顯示「可 HQ／不可 HQ」。
- 釣魚（`GatheringType = 5`）仍未收錄；魚類明細在未匯出的 `SpearfishingItem`。
- 時間一律是 ET（艾歐澤亞時間）：1 ET 小時＝175 真實秒，1 ET 日＝70 真實分鐘，所以同一個時窗每 70 分鐘重開一次。`GatheringRarePopTimeTable` 的 `160` 是 HHMM 的「1:60」＝2 小時，不是 1.6 小時。
- `GatheringPointTransient` 沒有天氣需求欄位；傳說點只顯示時間窗，不顯示天氣資訊。
- 採集位置地圖：`ExportedGatheringPoint` 的世界 `X/Y` 用 xivapi MapCoordinates 的 pixel 公式轉換；遊戲座標是 `pixel / sizeFactor * 2 + 1`，地圖標記則用 `pixel / 2048 * 100`（不是遊戲座標百分比）。用 `/asset/map/<Map.Id>` 顯示（例 `s1f1/00`）；929／939 的 Diadem fallback 到 `a2fx/00`。只顯示標記，不做導航。
- 頁內鬧鐘在整個網站運作（`GatheringAlarmHost` 掛在 `App`，切到配方／模擬／配裝頁也會響）；開窗前 3 分鐘顯示 banner 並播放音效，沒有後端／Service Worker 推播。
- 每個時窗提供一行遊戲內指令，例如 `/alarm "採集 水薄荷" et rp 0000 3 se04`。`rp` 會在每個 ET 日重複（Lodestone 寫「hourly」是錯的；實測是每到該 ET 時間響一次）。

### 等級同步與模擬參數

- 配方的 `rlvl` 只是「未同步」時的值；實際值為
  `rlvl = maxLevelScaling === 0 ? rlvl : levelSync[min(maxLevelScaling, 玩家等級)]`。
- 有效數值由 `rlvls.json` 的基礎值乘上配方 factor：
  `maxProgress = rlvls[rlvl].maxProgress × progressFactor / 100`，品質與耐久同理。
- 等級同步的配方，耐久基礎值固定用 **80**（raphael `get_game_settings` 的規則）。
- 初期品質由 HQ 材料換算：
  `maxQuality × materialFactor × (HQ 材料 ilvl 總和 / 全部材料 ilvl 總和) / 100`，
  所以 `items.json` 也帶了每個道具的 `itemLevel`。

## 幾個環境上的決定

- `.npmrc` 把 pnpm store 與 npm cache 指到 `.cache/`，避免寫入使用者設定檔；`node-linker=hoisted` 是因為 pnpm 預設的符號連結佈局在 Windows 上會讓 Vite 找不到自己的 `rolldown` 依賴。
- `sheets/` 與 `schemas/` 目前不進 git（約 32 MB 遊戲資料）。衍生出的 JSON 之後會進 git，讓建置不必依賴原始 CSV。
- 前端刻意沒有設定 `COOP`／`COEP`：求解器走單執行緒 wasm，不需要 `SharedArrayBuffer`，這樣才能部署在不能自訂標頭的 GitHub Pages。
