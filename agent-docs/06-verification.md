# 06 — 視覺驗證（headless Chromium + CDP）

Typecheck 只能證明型別正確；版面、圖示、主題、排序一定要**看圖**。
這份記錄「在這個環境怎麼截圖」以及所有會卡住的點。

環境分兩種，限制完全不同：

- **WSL / Linux（現行，2026-12）**：`workspace-write` 就夠，**不需要 `danger-full-access`**。
- **Windows Desktop（歷史紀錄）**：headless Edge 需要 full-access；流程保留在 B 節。

## A. WSL / Linux：workspace-write 就夠（2026-12 實測）

在 `workspace-write`、零核准的情況下跑完 `scripts/screenshot.mjs`，全部截圖與 DOM 斷言
都與 Windows 版一致：

| 檢查 | 結果 |
| --- | --- |
| 導覽列 | 製作筆記／採集筆記／玩具箱 |
| 筆記類型選項 | 54 |
| 配方預設 | 共 13,074 個配方（Lv.1 起） |
| 91–100 + 秘笈：第11卷 | 共 162 個配方 |
| 重建伊修加爾德 | 共 184 個配方（第四期在最前） |
| 渴望灣 + 木工 | 共 50 個任務 |
| 採集搜尋 | 共 1,008 個素材；筆記／父地圖／ET 時鐘；子頁籤為素材搜尋／採集清單 |
| 水薄荷詳情 | 2 個採集地點、1 個限時；指令含 `et rp 0000`；不顯示 HQ |
| 採集地圖 | 「查看地圖」開啟 xivapi 地圖與標記；摩杜納／雲冠群島 fallback 正常；標記用圖片像素百分比 |
| 採集清單 | localStorage 還原、現在可採／下一次倒數、鬧鐘開關 |
| 採集鬧鐘跨頁 | `GatheringAlarmHost` 掛在 `App`，切到配方／模擬頁仍會顯示 banner |

Windows 的 `FATAL mojo … 存取被拒` 與 full-access 問題在 Linux **完全不存在**。

### 1. pnpm（WSL 需要 `COREPACK_HOME`）

WSL 裡的 `pnpm` 解析到 `/mnt/c/Program Files/nodejs/pnpm`（Windows 的 corepack shim）。
不設定的話 corepack 會想寫 `~/.cache/node/corepack`（沙箱外）→ `ENOENT … mkdir`。
把 corepack 的家指進 repo 就好：

```bash
export COREPACK_HOME="$PWD/.cache/corepack"
pnpm --version    # 10.28.2；第一次會下載，之後快取在 .cache/corepack
```

（`.cache/` 已 gitignore；第一次需要網路，之後離線可用。）

### 2. 依賴：`node_modules/` 必須是 Linux 版

2026-12 已用 Linux pnpm 重裝過（`pnpm install --frozen-lockfile`），產物是
`@rolldown/binding-linux-x64-gnu`、`lightningcss-linux-x64-gnu`。

如果 `vite` 噴 `Cannot find native binding … @rolldown/binding-linux-x64-gnu`，
代表 `node_modules/` 是從 **Windows** 帶過來的（只有 `win32-x64` 綁定）——直接重裝：

```bash
CI=true pnpm install --frozen-lockfile
```

`CI=true` 是必要的：pnpm 要砍掉舊的 `node_modules`，沒有 TTY 時會拒絕
（`ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY`）。
Windows 端要繼續開發時，在 Windows 重跑一次 `pnpm install` 即可——**兩邊不要共用 `node_modules/`**。

### 3. 開發伺服器

```bash
COREPACK_HOME="$PWD/.cache/corepack" pnpm dev --host 127.0.0.1 --port 5210 --strictPort
```

- 用背景工作跑，記下 job id；收工要關。
- 一樣綁 `127.0.0.1`（慣例；WSL 的 `localhost` 通常也通）。
- 如果使用者的 dev server 已經在 5173，Vite 的 command lock 會拒絕第二個：加 `--bypass-lock`。
- 生產建置：`pnpm build`（會先跑 typecheck；輸出 `dist/`，已 gitignore）。

### 4. headless Chromium + CDP

Playwright 1.65.2 是全域安裝，Chromium 在 `~/.cache/ms-playwright/`。
用 **`chrome-headless-shell`**（不是完整版 `chrome`）開 CDP：

```bash
BROWSER="$HOME/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
XDG_CACHE_HOME="$PWD/.cache" "$BROWSER" \
  --disable-gpu --disable-dev-shm-usage \
  --remote-debugging-port=9222 \
  --user-data-dir="$PWD/.cache/cdp-1" about:blank
```

- 用背景工作跑；stderr 出現 `DevTools listening on ws://…` 才算起來。
- 路徑中的 `1255` 是 Playwright 1.65.2 對應的 Chromium build；`playwright install` 更新後
  會變，用 `ls ~/.cache/ms-playwright` 找目前的資料夾。
- **不要**用 `chromium-1255/chrome-linux64/chrome`（完整版）手動開 CDP：這個環境會死在
  `chrome_crashpad_handler: --database is required`，然後 `Trace/breakpoint trap`。
  headless shell 沒這問題（Playwright 的 `chromium.launch({ headless: true })` 也是用 headless shell）。
- `--no-sandbox` **不需要**（實測 Playwright 預設 launch 也能跑）；加了也無害。
- `XDG_CACHE_HOME` 指進 repo，避免 fontconfig 想寫 `~/.cache/fontconfig` 而噴
  `Fontconfig error: No writable cache directories`（字型仍可用，只是很吵）。
- 每次換一個 `cdp-N` 資料夾，避免殘留狀態。
- 中文（Noto Sans CJK）與 Lodestone PUA 字型這台機器都有，截圖不會變豆腐。

### 5. 截圖與驗證

```bash
BASE_URL=http://127.0.0.1:5210 node scripts/screenshot.mjs
```

- 腳本與 Windows 版**完全相同**（CDP + Node 24 內建 `WebSocket`），不需改一行。
- 預設輸出到 `docs/screenshots/`；`docs/screenshots/` 在 2026-12 已換成 WSL 的截圖
  （畫面與 Windows 版一致，只是字型渲染略有差異）。想先試打可加 `OUT_DIR=.cache/shots`。
- 同時會印 DOM 斷言（navbar、選項數、筆數、前幾列）；先看數字再看圖。

### 6. 收工

```bash
ss -ltnp | grep -E ':(5210|9222)'   # Linux 找 PID
kill <pid>
```

- 背景工作用 `job_kill`；瀏覽器有時會脫離 job 繼續跑，務必用 `ss` 確認埠已釋放。

## B. Windows Desktop（歷史紀錄：headless Edge + CDP）

> 2026-12 之前在 Windows 的 DeepSeek Harness Desktop 的經驗，保留給日後回到 Windows 時參考。
> 這裡的限制**不要**套用到 WSL。

### 為什麼不是 Chrome / 一般 headless

- Chrome headless 在 Windows 沙箱會失敗：`FATAL mojo platform_channel.cc … 存取被拒 (0x5)`（命名管道被沙箱擋）。
  `--no-sandbox`、`--single-process`、`--headless=old` 都救不了。
- **Edge 可以**，但必須用 `danger-full-access` 權限啟動（沙箱核准）。
  被拒絕就不要再試——先問使用者或改用其他驗證方式。
- `dsh_browser_open` 對 localhost 不能用（"sidebar cannot host this machine"）；
  `surface:"builtin"` 會 quarantine。不要繞路，直接用 CDP。

### 1. 開發伺服器

```powershell
pnpm dev --host 127.0.0.1 --port 5210 --strictPort
```

- **一定要綁 `127.0.0.1`**：預設 `localhost` 在這裡只監聽 IPv6（`::1`），Edge 連 `127.0.0.1` 會
  `ERR_CONNECTION_REFUSED`。
- 如果專案已經有 dev server 在 5173（使用者的），Vite 的 command lock 會拒絕再開一個：
  加上 `--bypass-lock` 即可同時跑 5210。
- 用背景工作跑，記下 job id；收工要關。

### 2. 啟動 Edge（背景，需 danger-full-access）

```powershell
& "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" `
  --headless=new --no-sandbox --disable-gpu --no-first-run `
  --remote-debugging-port=9222 `
  --user-data-dir="C:/Users/<你>/Documents/Git/ffxiv-craft-journal/.cache/edge-cdpN" `
  about:blank
```

- `--user-data-dir` 一定要給，而且**用 Windows 路徑**（`C:/…`）。用 MSYS 風格 `/c/...` 會被路徑轉換搞爛。
- 每次換一個 `edge-cdpN` 資料夾，避免殘留狀態。
- Edge 會把 `DevTools listening on ws://127.0.0.1:9222/...` 印到 stderr；
  **程序可能脫離 job 繼續跑**，job 顯示 completed 不代表 Edge 關了。

### 3. 跑截圖腳本

```powershell
$env:BASE_URL="http://127.0.0.1:5210"
node scripts/screenshot.mjs
```

可用環境變數：`CDP_URL`（預設 `http://127.0.0.1:9222`）、`BASE_URL`（預設 `http://127.0.0.1:5173`）、
`OUT_DIR`（預設 `docs/screenshots`）。

腳本會輸出 `docs/screenshots/`：

| 檔案 | 內容 |
| --- | --- |
| `recipes-default.png` | 亮色、配方頁預設（Lv.1 起） |
| `recipes-filtered.png` | 91–100 + 秘笈：第11卷（162 筆） |
| `recipes-ishgard.png` | 重建伊修加爾德（DisplayPriority，第四期優先） |
| `recipes-dark.png` | 暗色主題（導覽列深色） |
| `wks-default.png` | 宇宙探索（渴望灣＋木工，50 筆） |

同時會在 stdout 印 DOM 斷言（navbar 項目、選項數、筆數、前幾列），先看這些再看圖。

## 腳本內部（兩個環境共用，`scripts/screenshot.mjs`）

1. `GET /json/list` 找回頁面 target，用 Node 24 內建 `WebSocket` 連 `webSocketDebuggerUrl`。
2. `Network.enable` + `Network.setCacheDisabled`（**重要**：否則 `public/data/*.json` 會吃到舊快取，
   篩選結果會是上一次的）。
3. `Page.enable`、`Runtime.enable`、`Emulation.setDeviceMetricsOverride({ 1280×1100, dpr 1 })`。
4. `Page.navigate("about:blank")` → 再導到目標頁：**只改 hash 不會重新載入**，會沿用上一次的 React state
   （例如上一次套用的篩選），造成 0 筆或逾時。
5. `waitFor(".result-row")` / `.mission-row`，必要時 `sleep(1800)` 等延遲載入的圖示。
6. `Page.captureScreenshot` 寫檔。
7. 互動：
   - 點 chip：找 `button.chip` 且 `textContent` 完全相符（記得 en dash `91–100`）。
   - 選 `<select>`：React 受控元件不能只設 `value`；要

     ```js
     const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set;
     setter.call(select, "1061");
     select.dispatchEvent(new Event("change", { bubbles: true }));
     ```

8. 暗色：`Emulation.setEmulatedMedia({ features: [{ name: "prefers-color-scheme", value: "dark" }] })`，
   截完再切回 `light`。

## 收工清理（Windows）

```powershell
# 找 9222 的 PID（沙箱不能用 Get-CimInstance/WMI，會「拒絕存取」）
$line = netstat -ano | Select-String ":9222" | Select-Object -First 1
$procId = ($line.ToString().Trim() -split '\s+')[-1]   # 注意：$PID 是唯讀的，變數要改名
Stop-Process -Id $procId -Force
```

別忘了關掉 dev server 的背景工作（用 job_kill，不要只關終端）。

## 常見失敗

| 症狀 | 原因 | 解法 |
| --- | --- | --- |
| `ERR_CONNECTION_REFUSED` | dev server 只綁 IPv6 | `--host 127.0.0.1` |
| `timeout: document.querySelectorAll('.result-row')` | 頁面沿用舊 state（篩選到 0 筆）或資料快取 | 先 `about:blank`、開 cache disabled |
| 截圖是空的／灰的 | 太早截圖 | `waitFor` + `sleep` |
| 圖示是破圖 | xivapi 圖片未載入 | 等 1.5–2 秒再截 |
| `DevTools remote debugging requires a non-default data directory` | 沒給 `--user-data-dir` | 給路徑（Windows 用 `C:/…`） |
| `ECONNREFUSED 9222` | 瀏覽器沒起來或已死 | 檢查 stderr 的 `DevTools listening`；換 `cdp-N` 資料夾 |
| Windows：Edge 啟動 `mojo … 存取被拒` | 不是 Edge 或沒有 full-access | 換 Edge、申請 `danger-full-access` |
| WSL：`pnpm` 噴 `ENOENT … mkdir '/home/…/.cache/node/corepack/v1'` | WSL 的 `pnpm` 是 Windows corepack shim，要寫家目錄 | `export COREPACK_HOME="$PWD/.cache/corepack"`（A 節第 1 步） |
| WSL：`Cannot find native binding … @rolldown/binding-linux-x64-gnu` | `node_modules/` 是從 Windows 帶過來的（只有 win32 綁定） | `CI=true pnpm install --frozen-lockfile` 重裝（A 節第 2 步） |
| WSL：`chrome_crashpad_handler: --database is required` + Trace/breakpoint trap | 用完整版 `chrome` 手動開 CDP | 改用 `chrome-headless-shell` |
| WSL：`Fontconfig error: No writable cache directories` | fontconfig 想寫 `~/.cache/fontconfig` | `XDG_CACHE_HOME="$PWD/.cache"` |

## 驗證清單（UI 改動收工前）

- [ ] typecheck：`pnpm typecheck`（WSL：`node node_modules/typescript/bin/tsc -p tsconfig.json && node node_modules/typescript/bin/tsc -p tool/data_processor/tsconfig.json`）
- [ ] test：`pnpm test`（WSL：`node --test --test-isolation=none "tool/data_processor/test/*.test.ts" "src/*.test.ts"`）
- [ ] build：`pnpm build`（WSL 先 `export COREPACK_HOME="$PWD/.cache/corepack"`）
- [ ] 截圖：亮色、暗色、以及被改到的畫面
- [ ] DOM 斷言數字合理（筆數、選項數、預設篩選）
- [ ] 背景程序與瀏覽器都關掉（`ss -ltnp | grep -E ':(5210|9222)'`）
