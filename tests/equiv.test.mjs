// The WebAssembly passes must give the same bytes as the JavaScript ones (Nat 2026-12-07: "make it exactly the same
// as the past"). On a seeded brain: wasm against the JS passes, and both against commit 6bca510, the last layout before
// WebAssembly. Bytes, not a tolerance: an f32 sum where JS sums in f64 differs by ~2e-5 and fails here.
// Run: `bun test` in this folder. BRAIN_MAP3D=<a saved GET /api/map3d body> runs the same checks on a real brain.
import { expect, test } from 'bun:test';
import { conceptLinks, loadBrain } from '../brain-data.mjs';
import { layouts } from '../brain-layout.mjs';

const PAST = '6bca510';
const dir = new URL('..', import.meta.url).pathname;

function seeded(seed) {
  return () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
}

// 12 projects, one far larger than the rest (as timekeeper is), concepts drawn with a long tail
function syntheticBrain(n) {
  const r = seeded(11), sizes = [0.45, 0.12, 0.09, 0.07, 0.06, 0.05, 0.05, 0.04, 0.03, 0.02, 0.01, 0.01];
  return Array.from({ length: n }, () => {
    let u = r(), k = 0;
    while (k < sizes.length - 1 && u > sizes[k]) u -= sizes[k++];
    const concepts = Array.from({ length: 1 + Math.floor(r() * 4) }, () => `c${Math.floor(200 * r() ** 3)}`);
    return { project: `org/project-${k}`, concepts };
  });
}

async function brains() {
  const out = [['synthetic 3,000 files', syntheticBrain(3000)]];
  const file = process.env.BRAIN_MAP3D;
  if (file) {
    const { files } = await loadBrain(null, null, { data: async () => JSON.parse(await Bun.file(file).text()) });
    out.push([`${file} (${files.length.toLocaleString()} files)`, files]);
  }
  return out;
}

async function wasm() {
  const bytes = await Bun.file(`${dir}brain_layout.wasm`).arrayBuffer();
  return (await WebAssembly.instantiate(bytes, {})).instance.exports;
}

async function pastLayouts() {
  const git = Bun.spawnSync(['git', 'show', `${PAST}:brain-layout.mjs`], { cwd: dir });
  if (git.exitCode !== 0) return null;
  const path = `${process.env.TMPDIR ?? '/tmp/'}brain-layout-${PAST}.mjs`;
  await Bun.write(path, git.stdout);
  return (await import(path)).layouts;
}

// first index where the two Float32Arrays differ in any bit (so -0 against +0 counts), or -1
function firstDiff(a, b) {
  if (a.length !== b.length) return 0;
  const x = new Uint32Array(a.buffer, a.byteOffset, a.length), y = new Uint32Array(b.buffer, b.byteOffset, b.length);
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return i;
  return -1;
}

function expectSame(got, want) {
  expect(firstDiff(got.all, want.all)).toBe(-1);
  expect(firstDiff(got.rooms, want.rooms)).toBe(-1);
  expect(got.all.centre).toEqual(want.all.centre);
  expect(got.islands).toEqual(want.islands);
}

test('wasm layout = JS layout, byte for byte', async () => {
  const w = await wasm();
  for (const [, files] of await brains()) {
    const pairs = conceptLinks(files);
    expectSame(layouts(files, pairs, w), layouts(files, pairs, null));
  }
}, 120_000);

test(`wasm and JS layouts = the layout of ${PAST} (before WebAssembly), byte for byte`, async () => {
  const past = await pastLayouts();
  if (!past) { console.warn(`git show ${PAST} failed: skipped`); return; }
  const w = await wasm();
  for (const [, files] of await brains()) {
    const pairs = conceptLinks(files), then = past(files, pairs);
    expectSame(layouts(files, pairs, w), then);
    expectSame(layouts(files, pairs, null), then);
  }
}, 120_000);
