# brain-view

Memory > **Brain** for arra Studio: every file the Oracle learned is one glowing point, files that share a concept are
linked, and a time machine on the right replays how the brain grew, with lightning on every new link.

Visualization only. It reads `GET /api/map3d` and `GET /api/v1/search` and serves nothing.

## Install

Copy or clone this folder into `~/.arra/plugins/brain-view`, then restart arra. The Brain tab appears in Memory.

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

## Credits

Look, colours, curves and the time machine are ported from maw brain's `lib/brain.html`
(nat-build-with-oracle/maw-atlas, MIT).
