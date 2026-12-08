#!/usr/bin/env bash
# Rebuild the raphael-solver wasm used by the simulator's auto-solve mode.
# Requires: rustup target add wasm32-unknown-unknown
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TARGET_DIR="${CARGO_TARGET_DIR:-$ROOT/.cache/raphael-solver-target}"

CARGO_TARGET_DIR="$TARGET_DIR" cargo build \
  --manifest-path "$ROOT/tool/raphael-solver-wasm/Cargo.toml" \
  --release --target wasm32-unknown-unknown

cp "$TARGET_DIR/wasm32-unknown-unknown/release/ffxiv_craft_solver_wasm.wasm" \
  "$ROOT/public/wasm/raphael-solver.wasm"
echo "wrote public/wasm/raphael-solver.wasm"
