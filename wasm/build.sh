#!/bin/sh
# Build brain_layout.wasm into the plugin folder (named in plugin.json ui[]). Needs: rustup target add wasm32-unknown-unknown
set -eu
cd "$(dirname "$0")"
T="${CARGO_TARGET_DIR:-${TMPDIR:-/tmp}/brain-layout-target}"
cargo build --release --target wasm32-unknown-unknown --target-dir "$T"
cp "$T/wasm32-unknown-unknown/release/brain_layout.wasm" ../brain_layout.wasm
ls -l ../brain_layout.wasm
