# 01 — 專案總覽

## 這是什麼

《最終幻想 14》（FFXIV）的製作／採集筆記工具，純前端網頁，部署目標 GitHub Pages。
原始需求在根目錄的 `task.md`：

1. 搜尋製作配方
2. 對選定配方做**模擬**或**求解**（按製作職業屬性）
3. 以配裝或直接輸入數值調整屬性
4. 顯示配方所需材料、作業精度、加工精度
5. 材料可跳到對應的製作／採集頁
6. 搜尋採集素材
7. 顯示採集位置
8. 限時採集點提供鬧鐘
9. 採集清單＋鬧鐘

模擬／求解要接 [`raphael-sim` / `raphael-solver`](https://github.com/KonaeAkira/raphael-rs) 的 `v0.29.3`。

## 關鍵技術決定（不要再翻案）

- **單執行緒 wasm**：不開啟 `SharedArrayBuffer`，因此不需要 `COOP` / `COEP` 標頭。GitHub Pages 不能自訂 HTTP 標頭，這是唯一可行路線。`vite.config.ts` 刻意不設這兩個標頭，不要「順手」加回去。
- **`base: "./"`**：站台會放在 `https://<user>.github.io/<repo>/` 子路徑，所有資產用相對路徑。
- **`public/data/` 進版控**：前端執行時只讀這些 JSON；原始 CSV 不進版控。
- **hash 路由**：`#/craft/recipes` 這種形式，重新整理不會 404，不需要 404.html 或伺服器重寫。
- **沒有後端**：所有資料是建置時產生的靜態 JSON。

## 現況

| 部分 | 狀態 |
| --- | --- |
| Vite + React + TypeScript 骨架 | ✅ |
| CSV → JSON ETL（`tool/data_processor`） | ✅ |
| 配方搜尋頁（篩選、排序、分頁、圖示） | ✅ |
| 宇宙探索（WKS）任務搜尋頁 | ✅ |
| 綠色導覽列＋子頁籤＋亮／暗主題 | ✅ |
| 採集筆記頁 | ✅ 素材搜尋、筆記／父地圖篩選、ET 時鐘、採集點詳情、地圖標記、採集清單 |
| 玩具箱頁 | ⏳ 佔位頁 |
| 配裝器（12 槽、HQ、鑲嵌、localStorage） | ✅ |
| 配方詳情（材料／數值） | ⏳ 未開始 |
| 模擬器（手動加動作、raphael wasm 預覽） | ✅ |
| Raphael 求解（單執行緒 wasm + Worker） | ✅ HQ／只求過／指定品質；含 HQ 材料初始品質 |
| 採集鬧鐘、採集清單 | ✅ 跨頁頁內提示＋音效、localStorage、遊戲內 `/alarm` 指令 |

## 目錄

```
src/                        前端（React + TS）
  App.tsx                   路由、導覽列、子頁籤
  data.ts                   前端 fetch 載入器（記憶化）
  logic.ts                  純函式：篩選、排序、分頁、圖示 URL
  types.ts                  前端資料型別
  pages/RecipesPage.tsx     配方搜尋頁
  pages/GearPage.tsx        配裝器
  pages/SimPage.tsx         模擬頁（手動／自動求解）
  pages/GatheringPage.tsx   採集筆記（素材搜尋／採集清單）
  components/GearBuilder.tsx 受控配裝器（compact／disabled）
  components/CharacterSettings.tsx 配裝／手動、專家、食藥
  components/HqMaterials.tsx HQ 材料與初始品質
  components/Gathering*.tsx 採集搜尋、詳情、清單、鬧鐘 banner
  character.ts              角色設定與最終數值（GearPage／SimPage 共用）
  gathering/                採集純邏輯（ET 時窗、篩選、storage、alarm hook）
  sim/                      raphael wasm ABI、配方設定、動作分組
  styles.css                全域樣式（CSS 變數＋亮／暗主題）
  assets/FFXIV_Lodestone_SSF.woff  遊戲 PUA 圖示字型
tool/data_processor/        Node 端 ETL（以 Node 24 原生 TS 直接執行）
  sheets/                   遊戲 CSV 匯出（不進 git）
  schemas/                  EXDSchema YAML（不進 git）
  src/csv.ts                csv-parse 包裝
  src/sheet.ts              Sheet / SheetRow（索引、子列）
  src/extract.ts            所有 build* 函式
  src/search-index.ts       搜尋用精簡清單
  src/build.ts              CLI 入口：寫出 public/data
  src/cli.ts                `pnpm data:inspect`
  test/                     node:test 單元測試
public/data/                ETL 產物（進 git，約 18 MB）
public/wasm/raphael.wasm    raphael-sim v0.29.3 單執行緒 wasm
public/wasm/raphael-solver.wasm raphael-solver v0.29.3 單執行緒 wasm
tool/raphael-wasm/          sim wasm 包裝（Rust，無 wasm-bindgen）
tool/raphael-solver-wasm/   solver wasm 包裝（Rust，無 wasm-bindgen）
tool/web-time-stub/         solver wasm 的 web-time 零長度 stub
scripts/screenshot.mjs      headless Chromium 截圖驗證腳本（CDP）
docs/screenshots/           截圖產物
agent-docs/                 本知識庫
```

## 路由

| 路徑 | 內容 |
| --- | --- |
| `#/craft/recipes` | 配方搜尋（預設頁） |
| `#/craft/sim/<recipeId>` | 模擬器（由配方／WKS 的「模擬」連結進入；`#/craft/sim` 是配方搜尋器） |
| `#/craft/wks` | 宇宙探索任務 |
| `#/gathering/search` | 採集素材搜尋（名稱／類型／地圖／等級／時限） |
| `#/gathering/list` | 採集清單（localStorage、鬧鐘、遊戲內 `/alarm` 指令） |
| `#/gathering?item=<id>&name=<name>` | 舊連結：搜尋頁直接選取該素材 |
| `#/toys` | 玩具箱（佔位） |
| `#/recipes`、`#/wks` | 舊網址，仍對應到上述兩頁 |

路由解析在 `src/App.tsx` 的 `parseHash()`：以 `#/` 切開，第一段是頂層頁籤，第二段是「製作筆記」下的子頁。

## 資料量（參考）

- `items.json` 約 3.0 MB、`recipes.json` 約 5.4 MB（**前端不要載入**）
- `search-recipes.json` 約 1.8 MB（13,074 筆）、`search-wks.json` 約 290 KB（760 筆）
- `gathering.json` 約 1006 KB（2,368 點）、`gathering-items.json` 約 315 KB（1,008 筆）
- 全部 `public/data/*.json` 合計約 19 MB
- 筆數：items 14,827／recipes 13,074／gathering points 2,368／gathering items 1,008／WKS 760／notebook divisions 52
