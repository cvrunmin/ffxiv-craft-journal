# 04 — 遊戲資料語意（最重要的一份）

這份文件記錄「FFXIV 的資料欄位到底代表什麼」。**動到分類、數值、排序之前先讀完對應章節**。
所有結論都對照過實際 CSV（`pnpm data:inspect` 或 `loadSheet`），不是憑欄位名稱猜的。

## 0. 基本慣例

- 每個 sheet 的第一欄是索引 `#`；`123.4` 代表 key 123 的子列 4。
- 值都是字串；`True` / `False` 不是布林，`-1` 常常是「無」。
- 「link」欄位存的是**另一張表的 key**（例如 `Recipe.ItemResult` → `Item`）。
- 屬性類欄位常以「欄位名稱 = `Xxx[N]`」陣列形式出現，索引從 0 開始（`AllowedCraftTypes[0..7]`）。

## 1. 配方（Recipe / RecipeLevelTable）

關鍵欄位：

| 欄位 | 語意 |
| --- | --- |
| `ItemResult` | 產物 item id；`0` 的配方一律排除（1,335 筆） |
| `CraftType` | 製作職業（0 木工 … 7 烹調） |
| `RecipeLevelTable` | `rlvl`（配方等級列） |
| `ClassJobLevel`（在 RLT） | 顯示用等級（`Lv.90` 的來源） |
| `DifficultyFactor` / `QualityFactor` / `DurabilityFactor` | 百分比係數，要除以 100 |
| `MaterialQualityFactor` | HQ 材料的初期品質係數 |
| `MaxAdjustableJobLevel` | 等級同步上限；`0` = 不同步 |
| `DisplayPriority` | 遊戲內排序權重（見「重建伊修加爾德」） |
| `RecipeNotebookList` | 筆記分組（見第 3 節） |
| `SecretRecipeBook` | 秘笈 id（不要再用它推分類，見第 3 節） |
| `CollectableMetadataKey` | 收藏品／老主顧等旗標（舊分類用過，已被 NotebookDivision 取代） |

`RecipeLevelTable` 每列有基礎 `Difficulty` / `Quality` / `Durability` / `ProgressDivider` /
`QualityDivider` / `ProgressModifier` / `QualityModifier` 等值。

### 配方 JSON 不預乘

`recipes.json` 只存 `rlvl` 與三個 factor，**不存最終數值**。原因是等級同步：
同一配方對不同玩家等級會有不同 `rlvl`，數值必須在執行時算。

## 2. 等級同步與模擬參數

`rlvl` 的換算（對應 raphael 的 `get_game_settings`）：

```
effectiveRlvl = maxLevelScaling === 0
  ? recipe.rlvl
  : levelSync[min(maxLevelScaling, playerLevel)]
```

- `levelSync` 由 `GathererCrafterLvAdjustTable` 產生（`public/data/level-sync.json`）。
- 等級同步的配方，**耐久基礎值固定用 80**（不是 RLT 的 durability）。
- 有效數值：

```
maxProgress = rlvlTable.maxProgress × recipe.progressFactor / 100
maxQuality  = rlvlTable.maxQuality  × recipe.qualityFactor  / 100
maxDurability = (同步 ? 80 : rlvlTable.maxDurability) × recipe.durabilityFactor / 100
```

- 初期品質（HQ 材料）：

```
maxQuality × materialFactor × (HQ 材料 itemLevel 總和 / 全部材料 itemLevel 總和) / 100
```

  所以 `items.json` 也帶 `itemLevel`。

- 等級同步的配方共 480 筆，`maxLevelScaling` 全部是 100。

## 2.1 動作表（CraftAction + Action）

製作動作分成兩張表，`actions.json` 會合併：

| 來源 | 內容 | 列數 |
| --- | --- | --- |
| `CraftAction` | 進展／品質／耐久／專家類動作（製作、加工、坯料加工、工匠的神速技巧…） | 29 個動作 × 8 職業 |
| `Action`（`ActionCategory = 7`、`ClassJob` 8–15） | buff 動作：儉約、崇敬、闊步、改革、最終確認、長期儉約、掌握 | 7 個動作 × 8 職業 |

- **廢棄列**：`CraftAction.ClassJob = -1` 有 201 列（精修II、元素之印記、舊版比爾格…），
  一定要先過濾；另有 50 列空名稱的佔位列，也要跳過。
- 每個動作有 8 個職業副本，`Name`、`Level`、`Cost` 相同，但基本動作的圖示不同
  （例：製作的 CRP 圖示 1501、BSM 1551…）。`buildActions` 以 `Name` 去重，輸出
  `icons`（job index → icon）與預設 `icon`。
- `冒進` 的 `ClassJob` 是 0，不是 8–15；它的職業要從 `ClassJobCategory`（9–16）推。
- 專家動作由 `Specialist = True` 標記：設計變動、專心致志、快速改革。
- CP 在 `CraftAction.Cost`；buff 動作在 `Action.PrimaryCostValue`。
- **效果數值不在這兩張表**：`CraftAction.Description` 有文字（效率、成功率、耐久），
  但 buff 動作的 `Action` 表沒有描述欄。效率／耐久／buff 回合數一律以 raphael-sim
  的動作表為準，不要從說明文字硬解析。

## 3. NotebookDivision（筆記類型分類）— 曾整組做錯，必讀

### 資料結構

- `Recipe.RecipeNotebookList`：一般升級配方是 **0**；特殊分組是 **≥ 1000** 的 row id。
- `NotebookDivision`：每個分組一列，欄位有 `Name`、`NotebookDivisionCategory`、
  `CraftOpeningLevel`、`AllowedCraftTypes[0..7]`（bool）。
- `NotebookDivisionCategory`：分類名稱（秘笈、房屋、其他、職業故事、友好部族任務、老主顧交易、
  支線任務、收藏品交易、傳承錄）。

### 正確的 row 對應：每個 division 固定 8 列

```
row = 1000 + (divisionId - 1000) * 8      // 該 division 佔 8 列
```

**`AllowedCraftTypes` 有幾個 `true` 並不會讓游標少走幾列**——它只表示這 8 列裡哪幾個職業有內容，
沒開放的職業那一列就是空的。這點和最初的理解不同，是實際比對「row 內容 vs 分組名稱」才確認的：

| division | 名稱 | row 範圍 | 驗證內容 |
| --- | --- | --- | --- |
| 1000 | 秘笈：第1卷 | 1000–1007 | Lv.50 秘笈配方 |
| 1003 | 秘笈：第4卷 | 1024–1031 | Lv.60 |
| 1011 | 染劑 | 1088–1095 | Lv.30 染劑 |
| 1013 | 職業任務 | 1104–1111 | Lv.61–70 職業任務道具 |
| 1017 | 鳥人族 | 1136–1143 | Lv.1 長風船體元件 |
| 1020 | 熙洛・阿里亞珀 | 1160–1167 | 近東風格收藏品 |
| 1025 | 重建伊修加爾德 | 1200–1207 | 重建用的合板（Lv.20） |
| 1038 | 秘笈：第9卷 | 1304–1311 | Lv.90 |
| 1039 | 收藏品交易 81–90 | 1312–1319 | Lv.81–90 收藏品 |
| 1051 | 秘笈：第10卷 | 1408–1415 | Lv.90／100 |
| 1061 | 秘笈：第11卷 | 1488–1495 | 全部 Lv.100（162 筆） |
| 1064 | 秘笈：第12卷 | 1512–1519 | 全部 Lv.100 |

> 教訓：最初照「AllowedCraftTypes 的 true 數量累加」實作，結果秘笈第11卷落到 1392–1399（Lv.50 的房屋配方）。
> 正確模型是固定 8 列。**遇到這類規則，先用 `loadSheet` 印出 row 內容驗證，再寫程式。**

### 隱藏分組（CraftOpeningLevel = 255）

`CraftOpeningLevel = 255` 代表「不適用」。這些分組**仍佔用它們的 8 列**，但依使用者決定
**不出現在篩選器與畫面上**：

- 傳承錄與地區分類（2000–2019）、收藏品交易 50–70／71–80、重建伊修加爾德 2/3/4、`[翻訳不要] 検索対象外カテゴリ`。
- 這些 row 上的配方仍然有 division id，只是該 id 不在下拉選單裡 → 它們只會出現在「全部」。

### 同名合併

同一分類下同名的 division 是遊戲裡同一套玩法，合併成一個選項（代表 id 取第一個）：

| 名稱 | 原始 id | 合併後代表 |
| --- | --- | --- |
| 中庸工藝館交易 | 1014 / 1015 / 1016 | 1014 |
| 魔法大學交易 | 1040 / 1041 / 1042 | 1040 |
| 珠串萬貨街交易 | 1058 / 1059 / 1060 | 1058 |

合併後共 52 個選項（58 個扣掉 6 個重複）。

### 排序規則

- 分類（`NotebookDivisionCategory`）依第一次出現的順序，**「其他」分類排最後**。
- 同分類內，名稱含「其他」的項目（例如「秘笈：其他」）排最後。
- 其餘依 id。

### 重建伊修加爾德：DisplayPriority

`Recipe.DisplayPriority` 是遊戲內的排列權重。選到「重建伊修加爾德」時：

```
DisplayPriority 由小到大 → jobLevel 由小到大 → stars 由小到大 → id
```

`DisplayPriority` 1–4；**第四期是 1**，所以會排在最前面，和遊戲一致。
其他分組**不要**套這個排序（維持等級排序），否則「全部」列表會變得很怪。

## 4. 宇宙探索（WKS）任務分類

`WKSMissionUnit.LevelGroup`：

| LevelGroup | 顯示 |
| --- | --- |
| 1 / 2 / 3 / 4 | D / C / B / A |
| 5 | 高難 |
| 6 | 高難+ |

`WKSMissionUnit.WKSMissionLotterySpecialCond` → `WKSMissionLotterySpecialCond`：

- 1–12：2 小時時窗（0–2、2–4 … 22–24）
- 17–22：4 小時時窗
- 13–16：`WeatherRequired` 非零 → 天氣限定
- `LockedBehind` 非零 → 連續任務
- `IsSpecialQuest` → 緊急任務

星球（`planetOf`）：

| id 範圍 | 星球 |
| --- | --- |
| 1–544 | 渴望灣 |
| 545–1039 | 法恩娜 |
| 1040–1369 | 未開放（UI 隱藏） |
| 1370+ | 未開放（UI 隱藏） |

預設篩選：渴望灣 + 木工（50 個任務）。任務名稱可能以 U+E0BE（等級同步圖示）開頭。

## 5. 食物與藥品

1. `Item.ItemAction` → `ItemAction` 的列。
2. `ItemAction.Data[0] = 48`（食物旗標）、`Data[1] = ItemFood` 的 row、`Data[2] = 持續秒數`。
3. `ItemFood` 除了 `EXPBonusPercent` 以外全讀，依陣列索引分組（NQ/HQ）。
4. **只留有 `Data` 效果的列**：不然會混入沒有食物效果的一般道具（曾得到 408／121，正確是 103／12）。

## 6. 圖示 URL

```
https://v2.xivapi.com/api/asset?path=ui/icon/{folder:06d}/{icon:06d}_hr1.tex&format=png
folder = floor(icon / 1000) * 1000
```

例：icon 20803 → `ui/icon/020000/020803_hr1.tex`。實作在 `src/logic.ts` 的 `iconUrl()`。
這是外部服務（xivapi v2）；**圖片載入較慢，截圖時要等**（見 06）。

## 7. PUA 圖示字型（等級同步、HQ）

遊戲文字裡的 U+E020–E0DB 是私有區圖示，普通字型會顯示成豆腐（▯）。解法：

1. 下載 `https://img.finalfantasyxiv.com/lds/pc/global/fonts/FFXIV_Lodestone_SSF.woff`
   → `src/assets/FFXIV_Lodestone_SSF.woff`（16 KB，進版控）。
2. CSS：

```css
@font-face {
  font-family: "FFXIV";
  src: url("./assets/FFXIV_Lodestone_SSF.woff") format("woff");
  unicode-range: U+E020-E0DB;
}
```

3. 把 `"FFXIV"` 放進 `body` 的 `font-family` 後備清單（`unicode-range` 會讓它只套用到 PUA 字元）。

常見字元：U+E0BE = 等級同步、U+E03C = HQ。

## 8. 配裝上限（Gear）

- `ItemLevel` 每列是該 ilvl 的屬性預算；欄位索引對應 `BaseParam` 的 row（例：ItemLevel 的
  `Vitality` 欄 → BaseParam 的「耐力」列）。
- 每個部位的上限：

```
cap = floor(ItemLevel[ilvl][stat] × BaseParam[stat].slotPercent[slot] / 1000)
```

`gear.json` 提供 `ItemLevel` 表、部位千分比與屬性名稱，前端算上限即可。

**配裝要注意的地方**：

- `items.json` 是配方驅動的，只收錄配方材料／產物等；但**數值相關的工匠裝備已覆蓋**：
  `Item.csv` 有 2,235 件帶製作屬性的工匠裝備，`items.json` 有 2,227 件＋8 個專家之證
  （10337–10344，`slot: null`）。
- `Item.csv` 另有 4,043 件工匠可穿、但沒有追蹤屬性的外觀／舊裝備／戰鬥裝；只有要做
  「全裝備目錄」才需要補。
- **HQ 數值**：`HQ = BaseParamValue[i] + BaseParamValueSpecial[i]`，但 special 的索引
  對應 `BaseParamSpecial[i]`，不是 `BaseParam[i]`（工具類會錯位，例：43263 的
  `BaseParamSpecial` 是 `[12,13,70,71]`）。`items.json` 直接輸出 `statsHq`。
- `items.json.jobCategory` 只存 row id；`buildGearItems` 已把 `ClassJobCategory` 的
  CRP..CUL flags 轉成 `gear-items.json.jobs`（job index 0–7）。
- 部位名稱沒有現成表：硬編碼在 `src/gear.ts` 的 `GEAR_SLOTS`（主手…右指／左指）；
  資料的 `slot` 仍是 `ring`，UI 的兩個戒指槽共用。
- 每件裝備的鑲嵌上限就是 `cap`；`gear-items.json` 已預算好 `caps`，
  `MateriaSlotCount`／`IsAdvancedMeldingPermitted` 也在同一筆。
- `materia.json` 每階有 `grade`（1–12）與 `gradeLabel`（壹型…拾貳型），`MateriaRecord`
  有 `shortName`（名匠／巨匠／魔匠…）。前端規則：普通位與第一個禁忌位列雙數型號，
  其餘禁忌位列單數型號（`materiaTiersForSlot`）。
- 專家之證不是一般裝備：`slot` 是 null，效果是各職 +20 作業／+20 加工／+15 CP，
  做成開關。
- 角色基礎是 CP 180、GP 400（`CHARACTER_BASE_STATS`），不是裝備資料；由前端計入總和。
  能工巧匠摘要只顯示作業／加工／CP。
- `materia.json` 每階有 `itemLevel`（例：I=15、II=30、XII=690）；裝備 iLvl 必須 ≥ 它。
  禁忌第二槽以後除了單數型號，也允許貳型與肆型。

## 9. 採集資料的限制

- `gathering.json` 現在有 **2,368 個採集點、1,008 個素材**；另有 `gathering-items.json` 的搜尋索引。
- 跳過 `TerritoryType = 1`（艾奧傑亞佔位：任務／活動／舊雲冠群島），但**保留雲冠群島 Diadem**（901／929／939 等）。
- `GatheringSubCategory` 屬於「重建伊修加爾德」但地圖不是雲冠群島的點已失效，ETL 跳過；雲冠群島內的重建素材保留。
- 筆記篩選來自 `GatheringSubCategory`（`FolkloreBook` 名稱、`Division` 分組；列 2000 起），`GatheringType` 仍由「採集類型」篩選。沒有分類的素材歸「一般（未分類）」。
- 地圖名用 `TerritoryType.PlaceName`（例如「庫爾札斯中央高地」），父地圖用 `PlaceNameRegion`（例如「庫爾札斯」）；同名的 Diadem 副本在地圖下拉合併為一個「雲冠群島」。
- 釣魚（`GatheringType = 5`）未收錄；魚類明細在 `SpearfishingItem`，目前沒有匯出。
- **座標**：`ExportedGatheringPoint` 以 `GatheringPointBase` 為 key，提供世界座標 `X/Y` 與 `Radius`。用 [xivapi MapCoordinates](https://github.com/xivapi/ffxiv-datamining/blob/master/docs/MapCoordinates.md) 的 pixel 公式
  `pixel = (world + offset) / 100 * sizeFactor + 1024`，遊戲座標是 `pixel / sizeFactor * 2 + 1`。
  **地圖標記不能用遊戲座標的百分比**：要用 `pixel / 2048 * 100`（2048×2048 composed map）。半徑同理 `radius * sizeFactor / 2048`。
- **地圖圖像**：xivapi `https://v2.xivapi.com/api/asset/map/<Map.Id>`，例如 `s1f1/00`。929／939 沒有自己的 `Map` row，fallback 到同名「雲冠群島」的 `a2fx/00`。
- **不要引入社群座標**（使用者明確禁止）；地圖座標只用來顯示標記，不做導航路徑，也不要承諾尋路。
- **時間**：ET 1 小時＝175 真實秒、1 ET 日＝70 真實分鐘；`GatheringRarePopTimeTable.Duration` 的 `160` 是 HHMM 的「1:60」＝2 小時，不是 1.6 小時。頁首時鐘用 `eorzeaHours`／`formatEtNow`，前綴是 Lodestone 的 `\ue0db`（U+E0DB）。
- **天氣**：`GatheringPointTransient` 只有 `GatheringRarePopTimeTable`、`EphemeralStartTime`、`EphemeralEndTime`，沒有天氣需求；UI 不顯示天氣。
- 同一地點可能有多個 `GatheringPoint` 列（相同 map／place／level／type／時窗）；前端 `pointsForItem` 會去重，避免重複列與重複鬧鐘。

## 10. 刻意不做的資料

- 社群座標、地圖截圖。
- 未開放的星球（1800+ 任務）不顯示。
- 玩家庫存／角色資料（純前端、無後端）。
- 傳說採集點的天氣需求、釣魚明細（`SpearfishingItem` 未匯出）：現有資料做不到，不要用猜的。
