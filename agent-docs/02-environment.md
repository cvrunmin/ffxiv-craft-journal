# 02 — 環境與工具鏈

## 版本

| 工具 | 版本 | 備註 |
| --- | --- | --- |
| Node.js | ≥ 24 | `engines.node`；直接執行 `.ts`（原生 type stripping），不需要 `tsx` |
| pnpm | 10.28.2 | `packageManager` 欄位；**不要用 npm**（workspace 支援）。WSL 上要先 `export COREPACK_HOME="$PWD/.cache/corepack"`（`/mnt/c` 的 shim 才不會去寫家目錄），見 06 A 節第 1 步 |
| TypeScript | 6.0.3 | **不要升 7**：TS7 的原生平台套件在 pnpm 下解析失敗（`@typescript/typescript-win32-x64`） |
| Vite | 8.4.0 | 底層是 `rolldown` |
| React / React DOM | 19.3.x | |
| `@vitejs/plugin-react` | 6.3.0 | |
| `csv-parse` | 7.0.3 | 只在 `tool/data_processor` 使用 |

## `package.json` 與 workspace

- 根 `package.json` 的 `dependencies` / `devDependencies` **必須與 `pnpm-lock.yaml` 的 `importers` 一致**。
  曾經發生：lock 有依賴、`package.json` 被清空 → `pnpm install --frozen-lockfile` 會失敗、`pnpm install` 會把套件砍掉。
  修好後請跑一次 `pnpm install --frozen-lockfile` 確認。
- `pnpm-workspace.yaml` 只有 `packages: ["tool/*"]`，所以 `tool/data_processor` 是唯一的 workspace 套件。
- 安裝：`pnpm install`（或 `pnpm install --frozen-lockfile` 驗證）。

## `.npmrc`：兩個刻意的設定

```ini
cache=.cache/npm
store-dir=.cache/pnpm-store
node-linker=hoisted
```

1. **cache / store 指到 `.cache/`**：沙箱不能寫使用者家目錄（`%LOCALAPPDATA%`、`~/.cache`），放在 repo 內才裝得起來。
   WSL 也一樣；corepack 的家則另外用 `COREPACK_HOME=.cache/corepack` 指進來。
2. **`node-linker=hoisted`**：pnpm 預設的 symlink 佈局在 Windows 會讓 Vite 找不到自己的 `rolldown` 依賴
   （`Cannot find package 'rolldown'`）。改成扁平 `node_modules` 才正常。**不要改回預設。**
   這是 **Windows 時期**的坑；WSL 用同一份設定也沒問題（npm 會警告 unknown config，忽略即可）。

## 指令

| 指令 | 作用 |
| --- | --- |
| `pnpm dev` | Vite dev server（預設 `localhost:5173`） |
| `pnpm build` | `pnpm run typecheck && vite build` → `dist/` |
| `pnpm preview` | 預覽 `dist/` |
| `pnpm typecheck` | 根 `tsc -p tsconfig.json` **加上** `tool/data_processor/tsconfig.json` |
| `pnpm test` | `node --test --test-isolation=none "tool/data_processor/test/*.test.ts" "src/*.test.ts"` |
| `pnpm data:inspect` | 檢視 sheets：`pnpm data:inspect Recipe`、`--columns`、`--row 36183` |
| `pnpm data:build` | 重建 `public/data/*.json`（需要 `tool/data_processor/sheets/`） |

## TypeScript 設定（嚴格）

根 `tsconfig.json` 開啟：`strict`、`noUncheckedIndexedAccess`、`exactOptionalPropertyTypes`、
`noUnusedLocals`、`noUnusedParameters`、`noFallthroughCasesInSwitch`、`verbatimModuleSyntax`、
`isolatedModules`、`allowImportingTsExtensions`、`noEmit`。

實務影響：

- 匯入相對路徑要帶 `.ts` 副檔名（`import { filterRecipes } from "./logic.ts"`）。
- 型別匯入要寫 `import type { ... }`（`verbatimModuleSyntax`）。
- 陣列索引一律視為可能 `undefined`，要明確處理（`at(-1)`、`?? fallback`）。
- 沒用到的變數／參數會讓 typecheck 失敗。

## 測試的限制

- 測試用 Node 內建 runner：`node --test`。
- **必須加 `--test-isolation=none`**：沙箱禁止子程序（`spawn EPERM`），Node 預設會為每個測試檔開子程序。
- 必須給明確的 glob；不要把 `node_modules` 掃進來。
- 測試裡不要 `spawn` / `exec` 外部程式（同上，EPERM）。
- 資料處理測試會直接讀 `tool/data_processor/sheets/`，所以**沒有 sheets 的環境跑不了資料測試**。
- 注意：`spawn EPERM` 是 **Windows 沙箱**的限制。WSL 可以 spawn，但保留 `--test-isolation=none` 沒壞處。
- WSL 的 `pnpm test` 可直接用（記得 `export COREPACK_HOME="$PWD/.cache/corepack"`）；
  不用 pnpm 的等價指令是
  `node --test --test-isolation=none "tool/data_processor/test/*.test.ts" "src/*.test.ts"`
  （2026-12 實測 53 個全過）。

## 開發伺服器

- 預設 `pnpm dev` 綁 `localhost`；在 Windows 上常常只有 IPv6（`::1`），
  headless Edge 連 `127.0.0.1` 會 `ERR_CONNECTION_REFUSED`。
  截圖驗證請用：`pnpm dev --host 127.0.0.1 --port 5210 --strictPort`。
- **WSL 上 `pnpm dev` 可用**：先 `export COREPACK_HOME="$PWD/.cache/corepack"`，且 `node_modules/`
  必須是 Linux 版（2026-12 已重裝）。若 Vite 噴 `Cannot find native binding … linux-x64-gnu`，
  代表依賴是從 Windows 帶過來的，`CI=true pnpm install --frozen-lockfile` 重裝即可；見 06 A 節第 1～2 步。
- **Vite 有 command lock**：同一專案已經有 dev server 在跑時，再開第二個會失敗：
  `Found another Vite dev process for this project at http://localhost:5173/ (PID …)`。
  真的需要第二個埠（例如不影響使用者的 5173）時加 `--bypass-lock`；否則優先用既有的伺服器。

## 沙箱與工具

- 檔案權限是 `workspace-write`：只能寫 session workspace。
- **WSL / Linux（現行環境）**：截圖驗證只要 `workspace-write`，**不需要** `danger-full-access`。
  headless Chromium 用 Playwright 全域安裝的 `chrome-headless-shell`，流程見
  [06-verification.md](06-verification.md) A 節。實測（2026-12）在零核准下完成五張截圖與 DOM 斷言。
- **Windows（歷史紀錄）**：headless Edge 需要 `danger-full-access` 核准；被拒絕就不要再試。
  以下幾條只在 Windows 成立：
  - Windows 的 `Get-CimInstance`（WMI）在沙箱會被拒絕存取；找程序改用 `netstat -ano`。
  - PowerShell 的 `$PID` 是唯讀自動變數，變數名稱要換（例如 `$procId`）。
  - 檔案編輯偶爾會遇到 `ReplaceFileW EIO`（檔案被占用）；重試一次通常就好。
- 不同 session 可用的工具名稱可能不同：某一輪 `ops_bash`、`ops_inspect_local_file` 不存在，
  要用 `pwsh`、`write`、`edit` 完成同樣的事。先試一次再決定用哪個。
- WSL 的 `pnpm` 指向 `/mnt/c/Program Files/nodejs/pnpm`（Windows 的 corepack shim），corepack 要寫
  `~/.cache/node/corepack`（沙箱外）→ 直接跑會 `ENOENT … mkdir`。
  解法是 `export COREPACK_HOME="$PWD/.cache/corepack"`：corepack 會把 pnpm 10.28.2 下載到
  `.cache/corepack`（第一次要網路），之後 `pnpm install` / `build` / `dev` / `test` 都正常。
  2026-12 已用這個方式把 `node_modules/` 重裝成 Linux 版。
