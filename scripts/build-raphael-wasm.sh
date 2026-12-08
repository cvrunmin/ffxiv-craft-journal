#!/usr/bin/env bash
# Rebuild the raphael-sim wasm used by the simulator page.
# Requires: rustup target add wasm32-unknown-unknown
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TARGET_DIR="${CARGO_TARGET_DIR:-$ROOT/.cache/raphael-target}"

CARGO_TARGET_DIR="$TARGET_DIR" cargo build \
  --manifest-path "$ROOT/tool/raphael-wasm/Cargo.toml" \
  --release --target wasm32-unknown-unknown

cp "$TARGET_DIR/wasm32-unknown-unknown/release/ffxiv_craft_sim_wasm.wasm" \
  "$ROOT/public/wasm/raphael.wasm"
echo "wrote public/wasm/raphael.wasm"
