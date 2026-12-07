// brain-layout.mjs: where each file sits. Combined: every project a cloud, placed so projects that share concepts
// touch, each file in the cluster of its first concept, then pulled along its links (that is what draws the
// filaments). Separate: every project its own island, laid out on a sunflower spiral, largest in the middle, with the
// same inner shape. Seeded, so a reload gives the same brain. Both are scaled like brain.html's robust(): 98% of the
// points inside radius 100, so its camera, fog and point sizes fit unchanged.
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = (r) => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());
const fib = (k, n) => {
  const y = 1 - (2 * (k + 0.5)) / n, rad = Math.sqrt(Math.max(0, 1 - y * y)), a = k * Math.PI * (3 - Math.sqrt(5));
  return [rad * Math.cos(a), y, rad * Math.sin(a)];
};
function robust(a, N) {
  // centre on the middle of the 2%..98% box, not the mean: one huge project (timekeeper, 5,733 of 10,322 files)
  // pulled the mean toward itself and pushed every other cloud off the stage's far edge (2026-12-07)
  const m = [0, 0, 0];
  for (let x = 0; x < 3; x++) {
    const v = Float32Array.from({ length: N }, (_, i) => a[i * 3 + x]).sort();
    m[x] = (v[Math.floor(N * 0.02)] + v[Math.floor(N * 0.98)]) / 2;
  }
  for (let i = 0; i < N; i++) for (let x = 0; x < 3; x++) a[i * 3 + x] -= m[x];
  a.centre = m;
  const r = new Float32Array(N);
  for (let i = 0; i < N; i++) r[i] = Math.hypot(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]);
  const p98 = Float32Array.from(r).sort()[Math.floor(N * 0.98)] || 100, f = 100 / p98;
  for (let i = 0; i < N * 3; i++) a[i] *= f;
  return f;
}

// copy positions and pairs into the module's memory, run relax + robust there, copy positions (and the centre robust()
// keeps) back. Same bytes as the JS passes below: tests/equiv.test.mjs
function wasmPasses(w, all, N, pairs) {
  const pos = w.alloc_f32(N * 3), lk = w.alloc_u32(pairs.length), mid = w.alloc_f64(3);
  new Float32Array(w.memory.buffer, pos, N * 3).set(all);
  new Uint32Array(w.memory.buffer, lk, pairs.length).set(pairs);
  w.relax(pos, N, lk, pairs.length / 2, 18, 2.5, 0.05);
  w.robust(pos, N, mid);
  all.set(new Float32Array(w.memory.buffer, pos, N * 3));
  all.centre = [...new Float64Array(w.memory.buffer, mid, 3)];
  w.free_f32(pos, N * 3); w.free_u32(lk, pairs.length); w.free_f64(mid, 3);
}

/** brain_layout.wasm through the host (ui[]); null when it is missing, so the JS passes run instead. */
export async function loadLayoutWasm(host) {
  try {
    if (!host?.ui) return null;
    const { instance } = await WebAssembly.instantiateStreaming(fetch(host.ui('brain_layout.wasm')), {});
    return instance.exports;
  } catch { return null; }
}

export function layouts(files, pairs, wasm = null) {
  const N = files.length, rand = rng(7);
  const groups = new Map();
  files.forEach((f, i) => { if (!groups.has(f.project)) groups.set(f.project, []); groups.get(f.project).push(i); });
  const projects = [...groups.entries()].map(([name, idx]) => ({ name, idx, r: 5 + 3.2 * Math.cbrt(idx.length) }))
    .sort((a, b) => b.idx.length - a.idx.length);
  const P = projects.length, pOf = new Map(projects.map((p, k) => [p.name, k]));
  // ---- project centres: links between two projects pull them to touching distance, overlaps push apart
  const C = projects.map((_, k) => fib(k, Math.max(P, 2)).map((v) => v * 60));
  const w = new Map();
  for (let k = 0; k < pairs.length; k += 2) {
    const a = pOf.get(files[pairs[k]].project), b = pOf.get(files[pairs[k + 1]].project);
    if (a !== b) { const key = Math.min(a, b) * P + Math.max(a, b); w.set(key, (w.get(key) || 0) + 1); }
  }
  for (let it = 0; it < 260; it++) {
    const F = C.map(() => [0, 0, 0]);
    for (let a = 0; a < P; a++) for (let b = a + 1; b < P; b++) {
      const d = [C[b][0] - C[a][0], C[b][1] - C[a][1], C[b][2] - C[a][2]], L = Math.hypot(d[0], d[1], d[2]) || 0.01;
      const min = (projects[a].r + projects[b].r) * 0.8, links = w.get(a * P + b) || 0;
      const f = (links ? Math.log1p(links) * 0.03 * (L - min) : 0) - (L < min ? (min - L) * 0.4 : 0);
      for (let x = 0; x < 3; x++) { F[a][x] += (d[x] / L) * f; F[b][x] -= (d[x] / L) * f; }
    }
    for (let a = 0; a < P; a++) for (let x = 0; x < 3; x++) C[a][x] += F[a][x] * 0.5 - C[a][x] * 0.006;
  }
  // ---- inside a project: one cluster per first concept, the largest in the middle
  const local = new Float32Array(N * 3);
  for (const p of projects) {
    const byC = new Map();
    for (const i of p.idx) { const c = files[i].concepts[0] ?? ''; if (!byC.has(c)) byC.set(c, []); byC.get(c).push(i); }
    const subs = [...byC.values()].sort((a, b) => b.length - a.length);
    subs.forEach((members, s) => {
      const dir = fib(s, Math.max(subs.length, 2)), off = s === 0 ? 0 : p.r * (0.3 + 0.5 * rand());
      const sig = 0.9 + 0.9 * Math.cbrt(members.length);
      for (const i of members) for (let x = 0; x < 3; x++) local[i * 3 + x] = dir[x] * off + gauss(rand) * sig;
    });
  }
  const all = new Float32Array(N * 3);
  projects.forEach((p, k) => { for (const i of p.idx) for (let x = 0; x < 3; x++) all[i * 3 + x] = C[k][x] + local[i * 3 + x]; });
  // ---- the links pull (18 soft passes toward a rest length), then centre and scale: in WebAssembly when the
  // plugin's brain_layout.wasm loaded (wasm/src/lib.rs, the same maths), otherwise here
  const t0 = performance.now();
  if (wasm) wasmPasses(wasm, all, N, pairs);
  else {
  // ---- the links pull: a few soft passes, each link shortened a little toward a rest length
    for (let it = 0; it < 18; it++) {
      for (let k = 0; k < pairs.length; k += 2) {
        const a = pairs[k] * 3, b = pairs[k + 1] * 3;
        const dx = all[b] - all[a], dy = all[b + 1] - all[a + 1], dz = all[b + 2] - all[a + 2], L = Math.hypot(dx, dy, dz);
        if (L < 2.5) continue;
        const m = (0.05 * (L - 2.5)) / L;
        all[a] += dx * m; all[a + 1] += dy * m; all[a + 2] += dz * m;
        all[b] -= dx * m; all[b + 1] -= dy * m; all[b + 2] -= dz * m;
      }
    }
    robust(all, N);
  }
  const ms = performance.now() - t0;
  // ---- Separate: islands on a sunflower spiral, largest first, none overlapping
  const rooms = new Float32Array(N * 3), islands = [];
  projects.forEach((p, k) => {
    const rr = 3 + 1.7 * Math.cbrt(p.idx.length);
    let c = [0, 0, 0];
    if (k) for (let t = k; ; t++) {
      const a = t * 2.39996, R = 6 * Math.sqrt(t);
      c = [R * Math.cos(a), R * Math.sin(a), 0];
      if (islands.every((q) => Math.hypot(q.c[0] - c[0], q.c[1] - c[1]) > q.r + rr + 2.5)) break;
    }
    const scale = rr / p.r;
    for (const i of p.idx) for (let x = 0; x < 3; x++) rooms[i * 3 + x] = c[x] + local[i * 3 + x] * scale;
    islands.push({ name: p.name, n: p.idx.length, c, r: rr });
  });
  const f = robust(rooms, N);
  for (const isl of islands) { isl.c = isl.c.map((v, x) => (v - rooms.centre[x]) * f); isl.r *= f; }
  return { all, rooms, islands, projects: P, timing: { ms, engine: wasm ? 'wasm' : 'js' } };
}
