# brain-view

Memory > **Brain** for arra Studio: every file the Oracle learned is one glowing point, files that share a concept are
linked, and a time machine on the right replays how the brain grew, with lightning on every new link.

Visualization only. It reads `GET /api/map3d` and `GET /api/v1/search` and serves nothing.

## Install

From any MCP client connected to arra (or Studio's Plugins page):

```
oracle_plugin_install  { "source": "Soul-Brews-Studio/arra-brain-view", "enable": true }
```

Or clone it into a plugin folder arra searches (`~/.arra/plugins/brain-view`, `~/.maw/plugins/brain-view`). No restart
needed: the Brain tab appears in Memory.

## Use

- drag turns the brain around the point under the mouse, wheel zooms, the spin button stops the auto-rotate
- click a point: its project lights up, earlier / later, its concepts, a story line (blue = old, red = new)
- type and press Enter: full-text search, hits lit
- legend: colour by project, concept or month; click an entry to hide it
- Combined / Separate: one space, or one island per project
- time machine: click or drag the column, hold ▲ ▼, Now, ⏮ start, ▶ replay. Keys: ↑ ↓ Esc R

## Config

| key | default | |
|---|---|---|
| `mode` | `project` | `project`, `concept` or `month` |
| `motion` | `true` | `false` jumps instead of sweeping, no lightning |

## Layout in WebAssembly

The two hot passes of the layout (the links pull, then centre and scale) run in `brain_layout.wasm` when it loads,
and in JavaScript otherwise. Both give the same bytes: the Rust sums in f64 and stores f32 as JavaScript does.

```
./wasm/build.sh          # cargo build --target wasm32-unknown-unknown, copies brain_layout.wasm here
bun test                 # tests/equiv.test.mjs: wasm = JS = the layout before WebAssembly (commit 6bca510)
BRAIN_MAP3D=map3d.json bun test   # the same on a saved GET /api/map3d body
```

Or with [just](https://just.systems): `just build`, `just test`, `just map3d` then `just test-real`, `just check`,
`just mode concept`. `just` lists them all. `ORACLE_URL` points the API recipes at a server (default `http://localhost:47778`).

Real brain, 10,322 files: identical in bun and Chrome 158; Chrome 17.8 ms JS, 6.5 ms WASM.

## Credits

Look, colours, curves and the time machine are ported from maw brain's `lib/brain.html`
(nat-build-with-oracle/maw-atlas, MIT).
