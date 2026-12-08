# 07 — 踩坑總表（症狀 → 原因 → 解法）

遇到怪問題先掃這張表。每一條都是實際發生過的。

## 工具鏈／安裝

> 這一節主要是 **Windows Desktop 時期**的坑（`%LOCALAPPDATA%`、`node-linker=hoisted`、TypeScript 7 平台套件）。
> WSL 上的 pnpm／原生綁定問題放在下面「沙箱／工具」節。

| 症狀 | 原因 | 解法 |
| --- | --- | --- |
| `Cannot find package 'rolldown'`（Vite 啟動或 build） | pnpm 預設 symlink 佈局，Vite 解析不到自己的相依 | `.npmrc` 加 `node-linker=hoisted`，重新 `pnpm install` |
| `Unable to resolve @typescript/typescript-win32-x64` | 升到 TypeScript 7 後原生平台套件在 pnpm 下裝不起來 | 固定 `typescript@6.0.3`，不要升 7 |
| `pnpm install --frozen-lockfile` 失敗，或 install 後套件消失 | `package.json` 的 dependencies 與 `pnpm-lock.yaml` 不一致（曾整個被清空） | 從 lock 的 `importers` 補回依賴，再跑 `--frozen-lockfile` 驗證 |
| `npm install` 之後 workspace 壞掉 | 這個 repo 用 pnpm workspace | 只用 pnpm；必要時刪 `node_modules` 重裝 |
| 安裝時寫入 `%LOCALAPPDATA%` 被拒 | 沙箱不能寫使用者目錄 | `.npmrc` 的 `cache=.cache/npm`、`store-dir=.cache/pnpm-store` 已處理 |

## 測試

| 症狀 | 原因 | 解法 |
| --- | --- | --- |
| `spawn EPERM`（`node --test`，Windows 沙箱） | 沙箱禁止子程序；Node 測試 runner 預設每個檔案開子程序 | `--test-isolation=none` + 明確 glob（`pnpm test` 已設定）；WSL 沒這個限制 |
| 測試裡 `exec`／`spawn` 外部程式失敗 | 同上 | 測試只做純函式與檔案讀取，不要叫外部程式 |
| 沒有 sheets 時資料測試炸掉 | `extract.test.ts` 直接讀 `sheets/` | 取得 CSV 或只跑 `src/*.test.ts`；不要把測試改成跳過而不說 |

## 沙箱／工具

| 症狀 | 原因 | 解法 |
| --- | --- | --- |
| `unknown tool "ops_bash"` / `"ops_inspect_local_file"` | 不同 session 掛載的工具不同 | 改用 `pwsh`、`write`、`edit`；先試一次再決定 |
| `Get-CimInstance` → `拒絕存取` | WMI 被沙箱擋 | 找程序用 `netstat -ano` + `Stop-Process` |
| `無法覆寫變數 PID，因為它是唯讀` | PowerShell `$PID` 是自動變數 | 變數改名（例如 `$procId`） |
| `ReplaceFileW EIO`（存檔時） | 檔案被其他程序占用（dev server、編輯器） | 重試一次；必要時先關 dev server |
| 核准被拒絕 | 使用者拒絕了 `danger-full-access` | **不要重試**、不要繞路；換方法或問使用者 |
| `dsh_browser_open` localhost 失敗 | 內建瀏覽器面板不支援本機 | 走 CDP + headless Chromium（見 06） |
| WSL：`pnpm` 噴 `ENOENT … mkdir '~/.cache/node/corepack/v1'` | WSL 的 `pnpm` 是 `/mnt/c` 的 Windows corepack shim，要寫家目錄 | `export COREPACK_HOME="$PWD/.cache/corepack"`（06 A 節第 1 步） |
| WSL：`Cannot find native binding … @rolldown/binding-linux-x64-gnu` | `node_modules/` 是從 Windows 帶過來的（只有 win32 原生綁定） | `CI=true pnpm install --frozen-lockfile` 重裝（06 A 節第 2 步） |
| WSL：`chrome_crashpad_handler: --database is required` + Trace/breakpoint trap | 用完整版 `chrome` 手動開 CDP | 改用 `chrome-headless-shell`（06 A 節第 4 步） |
| WSL：`Fontconfig error: No writable cache directories` | fontconfig 想寫 `~/.cache/fontconfig` | `XDG_CACHE_HOME="$PWD/.cache"` |
| 截圖腳本 `ECONNREFUSED 9222` | headless shell 沒起來 | 背景工作要看 `DevTools listening`；換 `cdp-N` 資料夾 |

## 資料

| 症狀 | 原因 | 解法 |
| --- | --- | --- |
| 食物 408 筆／藥品 121 筆 | 沒過濾 `ItemAction` 效果，混入戰鬥食物 | 只留有效果的（`effects.length > 0`），得 103／12 |
| NotebookDivision 分類整組錯位 | 以為「AllowedCraftTypes 的 true 數量」決定佔幾列 | 實際是每個 division 固定 8 列：`row = 1000 + (id-1000)*8` |
| 秘笈第11卷變成 Lv.50 房屋配方 | 同上（row 1392 vs 正確 1488） | 修 ETL，重新 `pnpm data:build` |
| 一般配方被分到奇怪分組 | `RecipeNotebookList = 0` 要當「一般」，不是 division 0 的名稱 | 見 04 第 3 節 |
| `Ingredient[7] = -1` 讓程式爆掉 | 材料 id 可能為負（Recipe 37429） | 讀取時容忍負值／跳過 |
| 配方數多 1,335 筆 | `ItemResult = 0` 的列 | ETL 一律排除（已做） |
| 重建伊修加爾德排序和遊戲不同 | 用了等級排序 | 依 `DisplayPriority` 由小到大（第四期 = 1 優先） |
| 「秘笈：其他」排在中間 | 只按 id 排 | 名稱含「其他」的排最後（ETL 的 `isOtherName`） |
| 前端吃到舊的 `public/data` | 瀏覽器快取 JSON | CDP `Network.setCacheDisabled`；或換 dev server／清快取 |

## 前端／瀏覽器

| 症狀 | 原因 | 解法 |
| --- | --- | --- |
| 任務名稱前出現豆腐方塊 | PUA 字元（U+E0BE 等）沒有字型 | 加 Lodestone 字型（見 04 第 7 節） |
| 截圖裡圖示是空白 | `loading="lazy"` + 太早截圖 | 等 1.5–2 秒再 `Page.captureScreenshot` |
| 截圖頁面是上一次的篩選結果 | 只改 hash 不會 reload，React state 留著 | 先導到 `about:blank` 再導目標頁 |
| `timeout: .result-row` | 同上，或資料載入失敗 | 看 console／network；先 about:blank |
| 用 JS 設 `<select>` 沒反應 | React 受控元件只認自己派發的 change | 用原生 value setter + `new Event("change", { bubbles: true })` |
| 截圖腳本連 5173 失敗 | 預設 BASE_URL 是 5173，但驗證伺服器在 5210 | `BASE_URL=http://127.0.0.1:5210` |
| 暗色截圖沒變 | 沒設 `prefers-color-scheme` | `Emulation.setEmulatedMedia` |
| 前端載入很慢 | 不小心載了 `recipes.json` / `items.json` | 列表頁只載 `search-*.json` |

## 開發伺服器

| 症狀 | 原因 | 解法 |
| --- | --- | --- |
| `ERR_CONNECTION_REFUSED`（Edge 連 localhost） | Vite 預設只綁 IPv6 | `pnpm dev --host 127.0.0.1 --port 5210 --strictPort` |
| `Found another Vite dev process … (PID …)` | Vite command lock（使用者的 5173 在跑） | 加 `--bypass-lock` 開第二個埠 |
| `DevTools remote debugging requires a non-default data directory` | Edge 沒給 `--user-data-dir` | 給 Windows 路徑（`C:/…`） |
| `ECONNREFUSED 9222` | Edge 沒起來／已死 | 看 stderr 的 `DevTools listening`；換 `edge-cdpN` 資料夾 |

## 版控／檔案

| 症狀 | 原因 | 解法 |
| --- | --- | --- |
| `git status` 出現大量 CSV | `sheets/` 沒被忽略 | `.gitignore` 已有 `tool/data_processor/sheets/`、`schemas/` |
| `manifest.json` 每次 build 都 diff | `generatedAt` 時間戳 | 已知問題，尚未決定要不要移除（見 08） |
| 暫存分析腳本留在 repo | 忘記清 | 放 `.cache/`（已忽略）或做完就刪 |
