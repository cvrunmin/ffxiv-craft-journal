# 08 — 工作慣例與待決事項

## 先問，不要自己決定

使用者的明確要求：**遇到無法決定的事，先問**。以下幾類一定要問：

- UI 呈現方式（chips 還是下拉、預設值、排序）
- 遊戲分類／資料語意（不要用猜的，見 04）
- 要不要把某資料放進版控、要不要引入外部資料
- 影響範圍大的重構或依賴升級

問的時候給選項與取捨，不要只問「可以嗎」。

## 資料與版控策略

| 路徑 | 進 git？ | 說明 |
| --- | --- | --- |
| `tool/data_processor/sheets/` | ❌ | 約 32 MB 遊戲 CSV，需自行取得 |
| `tool/data_processor/schemas/` | ❌ | EXDSchema YAML |
| `public/data/*.json` | ✅ | ETL 產物，前端建置與部署都靠它 |
| `.cache/` | ❌ | pnpm store、corepack、npm cache、瀏覽器 profile、暫存腳本 |
| `docs/screenshots/` | ✅ | 驗證截圖（目前是） |
| `agent-docs/` | ✅ | 本知識庫 |

- 改動資料欄位時，**同時**更新 `public/data`（`pnpm data:build`）與 [03-data-pipeline.md](03-data-pipeline.md)、README。
- 不要把原始 CSV、`node_modules`、`dist` 加進版控。

## 程式風格

- TypeScript 嚴格模式（見 02）；匯入帶 `.ts`；型別匯入用 `import type`。
- 純邏輯放 `src/logic.ts`（可測），元件只做 UI 與狀態。
- ETL 一律在 `tool/data_processor/src/extract.ts` 的 `build*` 函式，`build.ts` 只負責寫檔。
- 命名：型別 `PascalCase`、函式／變數 `camelCase`、常數 `UPPER_SNAKE`；JSON 欄位 camelCase。
- 註解：程式碼用英文；面向使用者的字串用中文（繁體）。
- 不要留 `console.log`；除錯用暫存腳本（放 `.cache/`，用完刪）。

## UI 慣例

- 導覽列：三個頂層項目（製作筆記／採集筆記／玩具箱），製作筆記有子頁籤。
- 配方頁：搜尋框＋職業下拉＋筆記類型分組下拉＋每頁下拉；等級用 chips。
- 宇宙探索頁：**全部用 chips，不用下拉**；沒有名稱搜尋；預設渴望灣＋木工。
- 配裝器：左右各六槽（左：主手／頭部／身體／手臂／腿部／腳部；右：副手／耳部／頸部／腕部／右指／左指），
  沒有中間人物模型；`GearBuilder` 受控、資料由頁面傳入，不要讓元件自己 fetch。可設職業等級；
  可 HQ 的裝備預設 HQ（`.hq-mark`）；每個職業的配置存 localStorage。模擬頁用 compact 版：
  6 行 × 2 列、只顯示圖示、點擊開詳情 popup；手動模式下 `disabled`，且不再加專家之證屬性。
- 模擬器：不是導覽列頁籤；由配方搜尋／宇宙探索的「模擬」連結進入 `#/craft/sim/<id>`。
  角色數值與配裝器共用 `character.ts` 的 `CharacterConfig`；可切換配裝／手動（手動時
  `GearBuilder disabled`）、食物、藥水、專家之證。動作可用性與數值一律問 wasm，不要在前端
  另寫一套公式。頁面用 `.app--wide` 放寬到 80rem。
- 主題：顏色一律用 CSS 變數（亮／暗），暗色導覽列要深色。
- 列表圖片：`loading="lazy"`，固定 `width`/`height` 避免跳版。
- 文案：繁體中文；空狀態要有提示（「找不到符合的配方。」）。

## 開發流程

1. 先讀 [04-game-data.md](04-game-data.md) 與相關原始碼，必要時用 `pnpm data:inspect` 對照 CSV。
2. 改 ETL → `pnpm data:build` → 檢查筆數與抽樣。
3. 改前端 → `pnpm dev` 或截圖驗證（WSL 先 `export COREPACK_HOME="$PWD/.cache/corepack"`，見 06）。
4. 收工前：
   - `pnpm typecheck`
   - `pnpm test`
   - `pnpm build`
   - 截圖（有 UI 改動時）
   - 更新 README／agent-docs（行為有變時）
   - 刪暫存腳本、關背景程序（dev server、瀏覽器）

## 不要做的事

- 不要加 `COOP` / `COEP`（單執行緒 wasm，且 GitHub Pages 不能設標頭）。
- 不要引入後端、資料庫或需要自訂標頭的服務。
- 不要用 npm 安裝；不要改回 pnpm 的 symlink 佈局。
- 不要引入社群採集座標（使用者明確禁止）。
- 不要用 `SecretRecipeBook` 或 `CollectableMetadataKey` 重新發明分類（以 `RecipeNotebookList` 為準）。
- 不要在列表頁載入 `recipes.json` / `items.json`。
- 不要重試被拒絕的權限核准。

## 待決事項（下次遇到要問）

1. `manifest.json` 的 `generatedAt` 會造成每次 build 的 diff 噪音——要不要移除？
2. 「重建伊修加爾德」目前只看得到合併後的一組；傳承錄（255）依使用者決定隱藏，未來要不要開放？
3. 配方詳情頁（材料樹、數值面板）、專家配方求解與求解歷史尚未設計；HQ 材料初始品質已接，
   模擬器／自動求解在 `#/craft/sim`，配裝器在 `#/craft/gear`。設計參考見
   [../docs/crafting-ui-reference.md](../docs/crafting-ui-reference.md)。
4. ~~採集筆記頁在沒有座標的前提下，要顯示到什麼程度~~ 已決定：顯示地圖／地名／類型／等級／ET 時窗、
   地圖標記（`ExportedGatheringPoint` + `Map`）、頁內鬧鐘（開窗前 3 分鐘）＋遊戲內 `/alarm ... et rp` 指令。
5. 玩具箱頁的內容定義（目前只有佔位）。
6. 是否要加 `404.html`／`robots.txt`／OG meta（部署到 GitHub Pages 時）。
7. 測試是否要補 jsdom 渲染測試（曾提過，未做）。

## 部署備忘

- `pnpm build` → `dist/`；`base: "./"` 讓子路徑部署可用。
- hash 路由不需要伺服器重寫。
- 圖片來自 `v2.xivapi.com`（外部依賴）；若對方掛掉，列表圖示會空白但不影響功能。
