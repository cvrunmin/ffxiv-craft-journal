# 10 — Raphael wasm（模擬核心）

## 現況

`#/craft/sim` 的動作預覽與狀態由 [`raphael-sim` v0.29.3](https://github.com/KonaeAkira/raphael-rs)
的 wasm 計算。求解器（`raphael-solver`）**尚未接**。

- 包裝：`tool/raphael-wasm/`（Rust `cdylib`）。
- 產物：`public/wasm/raphael.wasm`（進版控，約 200 KB）。
- 前端：`src/sim/raphael.ts`。

## 為什麼不用 wasm-bindgen

需求只有「送 JSON 進去、拿 JSON 出來」，所以包裝直接匯出 C ABI：

```
alloc(len) -> ptr
simulate(ptr, len) -> ptr   // [u32 LE length][UTF-8 JSON]
dealloc(ptr, len)
```

前端用 `WebAssembly.instantiate`，沒有 JS glue、沒有 `wasm-bindgen`、沒有 `SharedArrayBuffer`，
所以 GitHub Pages 不需要 `COOP`／`COEP`。

## 重建

```bash
rustup target add wasm32-unknown-unknown
./scripts/build-raphael-wasm.sh
```

- `Cargo.toml` 以 git tag `v0.29.3` 拉 `raphael-sim`；`Cargo.lock` 固定在該 commit。
- 沙箱內 `~/.rustup` 可能是唯讀的；把 `RUSTUP_HOME`／`CARGO_HOME` 指到可寫的 workspace
  路徑，並用 `rustup target add` 安裝 wasm std。
- 建置後把 wasm 複製到 `public/wasm/raphael.wasm`；這是部署產物，請一起 commit。

## 輸入／輸出

前端送：

```json
{
  "settings": {
    "maxCp": 700, "maxDurability": 80, "maxProgress": 2838, "maxQuality": 3000,
    "baseProgress": 213, "baseQuality": 226, "jobLevel": 100,
    "specialist": false, "stellarSteadyHandCharges": 0
  },
  "actions": [100001, 100002],
  "candidates": [100001, 100002, 4631]
}
```

- `actions` 是目前手法；`candidates` 是要預覽的動作 id（與 `actions.json` 相同）。
- 回傳 `{ ok, state, previews }`；`state` 有 cp／durability／progress／quality／effects。
- 動作 precondition 不成立時，該 preview 的 `ok=false` 並附 `error`（例如 `InsufficientCP`）。
- 條件目前固定 `Condition::Normal`；專家配方在 UI 直接擋掉。

## 已知限制

- 只支援 100% 成功率的動作：Raphael 會拒絕 `HastyTouch`／`RapidSynthesis`／`DaringTouch`
  （除非有 Stellar Steady Hand），所以模擬頁把它們顯示為不可用。
- `TrainedEye` 的配方等級／專家條件由 UI gate；Raphael 本身只檢查 combo。
- 沒有 `CarefulObservation`（設計變動），`actions.json` 的 100395 已排除。
- 沒有求解器、沒有 HQ 材料初始品質、沒有食藥。
