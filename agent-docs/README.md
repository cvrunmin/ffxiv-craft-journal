# agent-docs — 給後續代理的知識庫

這個資料夾記錄「白巧拿鐵生產日記」專案的**決策、遊戲資料語意、環境限制與踩坑經驗**。
目的是讓下一個接手的人（或代理）不必重新踩一次同樣的坑。

> 這裡寫的是「為什麼」和「怎麼做才不會壞」，不是 API 文件；程式碼細節請直接看原始碼與 `README.md`。

## 閱讀順序

| 文件 | 內容 | 什麼時候看 |
| --- | --- | --- |
| [01-overview.md](01-overview.md) | 專案目標、現況、目錄、路由、部署前提 | 第一次進來 |
| [02-environment.md](02-environment.md) | Node／pnpm／TS／Vite 設定、指令、沙箱限制 | 安裝、跑不起來、換版本前 |
| [03-data-pipeline.md](03-data-pipeline.md) | CSV → Sheet → `public/data/*.json` 的 ETL、資料不變量 | 改資料、加欄位、重建 JSON |
| [04-game-data.md](04-game-data.md) | 遊戲資料語意：等級同步、NotebookDivision、宇宙探索、圖示、字型… | 動任何與遊戲數值／分類有關的程式前 |
| [05-frontend.md](05-frontend.md) | 路由、導覽列、篩選、排序、主題、資料載入 | 改 UI／加頁面 |
| [06-verification.md](06-verification.md) | headless Chromium + CDP 截圖驗證（WSL 免 full-access；Windows 用 Edge） | 需要視覺驗證時 |
| [07-pitfalls.md](07-pitfalls.md) | 症狀 → 原因 → 解法 的踩坑總表 | 遇到怪問題先查這裡 |
| [08-conventions.md](08-conventions.md) | 工作慣例、待決問題、資料進版控的策略 | 開工前 |
| [09-decision-log.md](09-decision-log.md) | 決策記錄與「已被推翻的做法」 | 想改設計前 |
| [10-raphael-wasm.md](10-raphael-wasm.md) | raphael-sim wasm 的 ABI、重建流程、已知限制 | 改模擬核心／重建 wasm |
| [11-auto-solver.md](11-auto-solver.md) | raphael-solver 單執行緒 wasm、Worker、求解 UI | 改求解器／重建 solver wasm |

## 黃金守則

1. **遇到無法決定的事，先問使用者**（使用者的明確要求，不要自己拍板）。尤其是：UI 呈現方式、遊戲分類語意、要不要把資料寫進 repo。
2. **遊戲資料的語意不要用猜的**：先看 [04-game-data.md](04-game-data.md)，再用 `pnpm data:inspect` 對照原始 CSV。曾經因為「照字面規則」實作 NotebookDivision 而整組分類錯位（詳見 04）。
3. **`tool/data_processor/sheets/` 與 `schemas/` 不在版控裡**（約 32 MB 遊戲資料）；`public/data/*.json` 會進版控，讓前端建置不依賴原始 CSV。
4. **UI 改動要用截圖驗證**，不是只看 typecheck。流程見 [06-verification.md](06-verification.md)。
5. **收工前**：`pnpm typecheck`、`pnpm test`、`pnpm build` 全綠；暫存腳本刪掉；背景程序關掉。
   （WSL 上 `pnpm` 不可用，等價指令見 [06-verification.md](06-verification.md) 的驗證清單。）

## 目前狀態（2026-12）

- 已完成：CSV→JSON ETL、配方搜尋頁、宇宙探索任務搜尋頁、綠色導覽列（三個頂層項目）、亮／暗主題、NotebookDivision 篩選。
- 已完成（續）：配裝器（12 槽／HQ／鑲嵌）、模擬器（手動動作＋raphael wasm 預覽）、自動求解（raphael-solver wasm + Worker）。
- 已完成：採集筆記（素材搜尋／採集點／ET 時窗／localStorage 清單／頁內鬧鐘＋遊戲內 `/alarm` 指令）。
- 未開始：玩具箱頁、採集天氣資料、配方詳情頁（材料樹／數值面板）。
- 測試：`pnpm test` 共 104 個（資料處理＋前端純邏輯）。
