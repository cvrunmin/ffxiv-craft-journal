# 自動求解器（raphael-solver wasm）

## 結論

- 模擬頁的「自動求解」已接上 [`raphael-solver` v0.29.3](https://github.com/KonaeAkira/raphael-rs)。
- 編成**單執行緒 wasm**，在 Web Worker 中執行；不需要 `COOP`／`COEP`。
- wasm：`public/wasm/raphael-solver.wasm`（約 649 KB）；只在按下「開始解析」時載入。
- UI 可選 HQ 優先／只求過／指定品質，以及掌握、專心致志、快速改革、工匠的神速技巧。
- 求解完成後可「套用到手動模擬」，接手步驟、巨集與預覽。

## 為什麼可以不用 SharedArrayBuffer

`raphael-solver` 上游在 web 上用 `wasm-bindgen-rayon` 開多執行緒，官網因此需要
`Cross-Origin-Opener-Policy`／`Cross-Origin-Embedder-Policy`。GitHub Pages 不能自訂這些
header，所以本專案改成：

1. 直接以 `wasm32-unknown-unknown` 編譯 `raphael-solver`；Rayon 在沒有 thread pool 時
   以單執行緒路徑執行。
2. 把 `web-time` 換成 `tool/web-time-stub`（零長度 `Instant`），避免 wasm-bindgen imports。
3. 用 Web Worker 隔離求解；主執行緒只收結果，求解期間 UI 不凍結。

Worker 只用 `postMessage`；按「取消求解」直接 `worker.terminate()`。因為 wasm 內沒有
JS callback，所以目前沒有百分比進度，只有已花秒數。

## ABI

`tool/raphael-solver-wasm/src/lib.rs`：

- `alloc(len) -> ptr`
- `dealloc(ptr, len)`
- `solve(ptr, len) -> outPtr`：回傳 `[u32 LE length][UTF-8 JSON]`

輸入 JSON：

```json
{
  "settings": {
    "maxCp": 700,
    "maxDurability": 80,
    "maxProgress": 2838,
    "maxQuality": 3000,
    "baseProgress": 255,
    "baseQuality": 226,
    "jobLevel": 100,
    "specialist": false,
    "stellarSteadyHandCharges": 0
  },
  "disabledActions": [100283],
  "allowNonMaxQualitySolutions": true
}
```

輸出：

```json
{
  "ok": true,
  "actions": [4574, 100403],
  "quality": 3073,
  "progress": 2938,
  "cp": 364,
  "durability": 20,
  "steps": 9
}
```

## 重建

```bash
./scripts/build-raphael-solver-wasm.sh
```

需要 `wasm32-unknown-unknown` target。腳本輸出到 `public/wasm/raphael-solver.wasm`。
`tool/raphael-solver-wasm/Cargo.lock` 會記錄 git dependency；`tool/web-time-stub` 是
solver build 專用的 patch crate，不參與前端 bundle。

## 求解目標 semantics

- **HQ 優先**：`maxQuality = 配方最大品質`，`allowNonMaxQualitySolutions = true`；
  求解器回傳它能找到的最佳解，若低於目標會在 UI 標「未達目標品質」。
- **只求過**：`maxQuality = 必要品質（沒有則 0）`，允許非最大品質；適合快速找進展解。
- **指定品質**：`maxQuality = 使用者輸入`，`allowNonMaxQualitySolutions = false`；
  達不到就回 `NoSolution`。

技巧 checkbox 會轉成 `disabledActions`；專家之證、配方等級與高難度仍會限制
專心致志／快速改革／工匠的神速技巧。

## HQ 材料初始品質

模擬頁的 `HqMaterials` 會把 HQ 數量換成初始品質，公式同
`maxQuality × materialFactor × providedIlvl / maxIlvl / 100`。求解時送進 solver 的
`maxQuality` 是「目標品質 − 初始品質」，回傳 quality 再加回初始品質顯示；套用到手動模擬後
也沿用同一組 HQ 材料。

## 已知限制

- 尚未支援專家配方條件、天氣／狀態隨機。
- 沒有求解進度百分比；取消是終止 Worker。
- 單執行緒速度低於官網多執行緒版本；高難度配方可能較久。
- 求解結果尚未存成歷史／URL 分享。
- 指定品質若不可行會直接顯示 `NoSolution`。
