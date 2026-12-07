// brain-motion.mjs: how the brain moves. A port of maw brain's lib/brain.html (nat-build-with-oracle/maw-atlas, MIT),
// same constants and curves: two layers on one ease-in-out-expo curve, (1) each point's brightness kNow from colour
// mode, legend and focus, eased over PAINT_MS, and (2) the time cutoff tCut: the brain shows the files that started
// before it, and a time-travel click SWEEPS the cutoff so a long jump passes every day in between. Forward sweeps are
// paced by files, not days, and strike lightning along every link a new file makes; going back runs fast.
export const PAINT_MS = 1400, FRONT = 86400, FADE = 3 * 3600;
export const BOLTS = 320, SEG = 7, PER_FRAME = 24, BOLT_MS = 1100;
export const expo = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u < 0.5 ? Math.pow(2, 20 * u - 10) / 2 : (2 - Math.pow(2, -20 * u + 10)) / 2);
export const outExpo = (u) => (u >= 1 ? 1 : (1 - Math.pow(2, -10 * u)) / (1 - Math.pow(2, -10)));

/**
 * o: { THREE, scene, geo, base, col, links, sprite, tl (timeline()), isOn(i), focus() -> {set, strong} | null,
 *      replay() -> null|"back"|"play", reduced() -> bool, zap (element), onTime(done) (marker + big date) }
 */
export function createMotion(o) {
  const { THREE, geo, base, col, links, tl } = o, N = tl.t0.length, t0 = tl.t0, sortedT0 = tl.sortedT0;
  const REST = N > 20000 ? 1 : N > 5000 ? 1.25 : 1.6, REST_LINKS = N > 20000 ? 0.035 : N > 5000 ? 0.09 : 0.2;
  // with brain-wasm's engine these live in its memory (o.bufs) and the two per-frame loops below run there
  const kNow = o.bufs?.kNow ?? new Float32Array(N), kFrom = o.bufs?.kFrom ?? new Float32Array(N), kTo = o.bufs?.kTo ?? new Float32Array(N);
  const existedBy = (c) => { let lo = 0, hi = N; while (lo < hi) { const m = (lo + hi) >> 1; if (sortedT0[m] < c) lo = m + 1; else hi = m; } return lo; };
  let kAnim = null, painted = false, tCut = tl.T_END, tw = 0, tAnim = null, firstTravel = true;

  function applyK() {
    const f = o.focus();
    if (o.engine) { o.engine.paint(tCut, tw, !!f, REST); geo.attributes.color.needsUpdate = true; return; }
    for (let i = 0; i < N; i++) {
      const age = tCut - t0[i], vis = age >= 0 ? 1 : age > -FADE ? 1 + age / FADE : 0;
      const style = f ? 1 : 1 + tw * ((age >= 0 && age < FRONT ? 2.6 / REST : 0.55) - 1);
      const k = kNow[i] * vis * style;
      col[i * 3] = base[i * 3] * k; col[i * 3 + 1] = base[i * 3 + 1] * k; col[i * 3 + 2] = base[i * 3 + 2] * k;
    }
    geo.attributes.color.needsUpdate = true;
  }
  // the rest of the brain stays in sight while a file or a story is open, at about half (Nat 2026-12-08: "don't grey
  // the other groups out, I can't see them at all; show them, seeing the connections is better"); was 0.025
  const OTHERS = REST * 0.55;
  function paint() {
    const f = o.focus();
    for (let i = 0; i < N; i++) kTo[i] = !o.isOn(i) ? 0.03 : f ? (f.strong?.has(i) ? 2.4 : f.set.has(i) ? 1.6 : OTHERS) : REST;
    const lo = f ? 0.22 : REST_LINKS;   // focused links softer: 0.35 read as hard lines up close (Nat 2026-12-08)
    if (!painted || o.reduced()) { kNow.set(kTo); applyK(); links.material.opacity = lo; painted = true; kAnim = null; return; }
    kFrom.set(kNow); kAnim = { t0: performance.now(), lf: links.material.opacity, lt: lo };
  }
  /** day: a Bangkok day index, or null for now. */
  function travelTo(cut, twTo) {
    if (firstTravel || o.reduced()) { firstTravel = false; tCut = cut; tw = twTo; tAnim = null; applyK(); o.onTime(true); return; }
    if (cut === tCut && twTo === tw && !tAnim) return;
    const dist = Math.abs(cut - tCut) / 86400, cont = !!tAnim, fwd = cut > tCut;
    const n0 = existedBy(tCut), n1 = existedBy(cut), files = Math.abs(n1 - n0);
    tAnim = { from: tCut, to: cut, twFrom: tw, twTo, t0: performance.now(), cont, fwd, n0, n1,
      dur: fwd ? (cont ? Math.min(2400, 900 + 80 * dist) : Math.min(o.replay() === "play" ? 14000 : 9000, Math.max(2200, 1800 + 4 * files)))
               : (cont ? Math.min(900, 350 + 25 * dist) : Math.min(1600, 700 + 35 * dist)) };
    o.onTime(false, true);
  }
  function stepPaint(now) {
    let dirty = false;
    if (kAnim) {
      const u = Math.min(1, (now - kAnim.t0) / PAINT_MS), e = expo(u);
      if (o.engine) o.engine.ease(e); else for (let i = 0; i < N; i++) { const a = kFrom[i]; kNow[i] = a + (kTo[i] - a) * e; }
      links.material.opacity = kAnim.lf + (kAnim.lt - kAnim.lf) * e;
      if (u >= 1) kAnim = null;
      dirty = true;
    }
    if (tAnim) {
      const A = tAnim, u = Math.min(1, (now - A.t0) / A.dur), e = A.cont ? outExpo(u) : expo(u), prevCut = tCut;
      if (A.fwd && !A.cont && A.n1 - A.n0 > 1) {
        // through file ranks: rank r(e) between the two cutoffs, then the time of that rank (between its neighbours)
        const r = A.n0 + (A.n1 - A.n0) * e, k = Math.min(A.n1 - 1, Math.floor(r)), f = r - k;
        const a = k <= A.n0 ? A.from : sortedT0[k - 1], b = k >= A.n1 - 1 ? A.to : sortedT0[k];
        tCut = u >= 1 ? A.to : Math.max(tCut, a + (b - a) * f);
      } else tCut = A.from + (A.to - A.from) * e;
      tw = A.twFrom + (A.twTo - A.twFrom) * e;
      if (tCut > prevCut) sparkBetween(prevCut, tCut, now);
      const done = u >= 1; if (done) tAnim = null;
      o.onTime(done);
      dirty = true;
    }
    if (dirty) applyK();
  }

  // ---- lightning: every file that comes into existence and links to one that already existed strikes a bolt along
  // that link: a jagged line re-drawn every frame (white core, blue halo), both ends flash, a burst flashes the screen
  let pairs = [], nb = null;
  const neighbours = () => {
    if (nb) return nb;
    nb = Array.from({ length: N }, () => []);
    for (let k = 0; k < pairs.length; k += 2) { nb[pairs[k]].push(pairs[k + 1]); nb[pairs[k + 1]].push(pairs[k]); }
    return nb;
  };
  const boltPos = new Float32Array(BOLTS * 2 * SEG * 2 * 3), boltCol = new Float32Array(BOLTS * 2 * SEG * 2 * 3);
  const boltGeo = new THREE.BufferGeometry();
  boltGeo.setAttribute('position', new THREE.BufferAttribute(boltPos, 3));
  boltGeo.setAttribute('color', new THREE.BufferAttribute(boltCol, 3));
  const boltLines = new THREE.LineSegments(boltGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
  boltLines.frustumCulled = false; o.scene.add(boltLines);
  const flashPos = new Float32Array(BOLTS * 2 * 3), flashCol = new Float32Array(BOLTS * 2 * 3);
  const flashGeo = new THREE.BufferGeometry();
  flashGeo.setAttribute('position', new THREE.BufferAttribute(flashPos, 3));
  flashGeo.setAttribute('color', new THREE.BufferAttribute(flashCol, 3));
  const flashes = new THREE.Points(flashGeo, new THREE.PointsMaterial({ size: N > 5000 ? 7 : 10, map: o.sprite, vertexColors: true, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
  flashes.frustumCulled = false; o.scene.add(flashes);
  const bolts = [];
  let zapUntil = 0;
  function sparkBetween(c0, c1, now) {
    if (o.reduced() || o.focus()) return;
    const lo = existedBy(c0), hi = existedBy(c1);
    if (hi <= lo) return;
    const NB = neighbours(), fresh = [];
    for (let r = lo; r < hi; r++) {
      const i = tl.ORDER[r]; if (!o.isOn(i)) continue;
      for (const j of NB[i]) if (t0[j] < t0[i] && o.isOn(j)) fresh.push([i, j]);
    }
    if (!fresh.length) return;
    const struck = Math.min(PER_FRAME, fresh.length);
    for (let n = 0; n < struck; n++) {   // a long sweep makes thousands of links in one frame: strike a sample
      const [a, b] = fresh.splice(Math.floor(Math.random() * fresh.length), 1)[0];
      if (bolts.length >= BOLTS) bolts.shift();
      bolts.push({ a, b, t0: now });
    }
    if (struck >= 6 && now > zapUntil && o.zap) {
      const z = o.zap; z.style.transition = 'none'; z.style.opacity = '1';
      requestAnimationFrame(() => { z.style.transition = 'opacity .7s ease-out'; z.style.opacity = '0'; });
      zapUntil = now + 260;
    }
  }
  function stepBolts(now) {
    const xyz = geo.attributes.position.array;
    let lv = 0, fv = 0;
    for (let k = bolts.length - 1; k >= 0; k--) if (now - bolts[k].t0 > BOLT_MS) bolts.splice(k, 1);
    for (const B of bolts) {
      const u = (now - B.t0) / BOLT_MS, flick = 0.55 + 0.45 * Math.random();
      const I = Math.pow(1 - u, 1.6) * flick * (u < 0.08 ? 1.6 : 1);   // a hard first hit, then it dies away
      const ax = xyz[B.a * 3], ay = xyz[B.a * 3 + 1], az = xyz[B.a * 3 + 2];
      const bx = xyz[B.b * 3], by = xyz[B.b * 3 + 1], bz = xyz[B.b * 3 + 2];
      const dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.hypot(dx, dy, dz) || 1;
      let px = -dy, py = dx; const pz = 0, pl = Math.hypot(px, py) || 1; px /= pl; py /= pl;
      const qx = (dy * pz - dz * py) / len, qy = (dz * px - dx * pz) / len, qz = (dx * py - dy * px) / len;
      for (const [amp, r, g, bl] of [[0.10, 1.0, 1.0, 1.0], [0.22, 0.35, 0.6, 1.0]]) {   // core, halo
        let x0 = ax, y0 = ay, z0 = az;
        for (let s = 1; s <= SEG; s++) {
          const f = s / SEG, j = s === SEG ? 0 : (Math.random() - 0.5) * 2 * amp * len, j2 = s === SEG ? 0 : (Math.random() - 0.5) * 2 * amp * len;
          const x1 = ax + dx * f + px * j + qx * j2, y1 = ay + dy * f + py * j + qy * j2, z1 = az + dz * f + pz * j + qz * j2;
          const w = lv * 6;
          boltPos[w] = x0; boltPos[w + 1] = y0; boltPos[w + 2] = z0; boltPos[w + 3] = x1; boltPos[w + 4] = y1; boltPos[w + 5] = z1;
          for (let c = 0; c < 2; c++) { boltCol[w + c * 3] = r * I; boltCol[w + c * 3 + 1] = g * I; boltCol[w + c * 3 + 2] = bl * I; }
          lv++; x0 = x1; y0 = y1; z0 = z1;
        }
      }
      for (const [x, y, z] of [[ax, ay, az], [bx, by, bz]]) {
        const w = fv * 3; flashPos[w] = x; flashPos[w + 1] = y; flashPos[w + 2] = z;
        flashCol[w] = 0.7 * I; flashCol[w + 1] = 0.85 * I; flashCol[w + 2] = 1.0 * I; fv++;
      }
    }
    boltGeo.setDrawRange(0, lv * 2); flashGeo.setDrawRange(0, fv);
    if (lv) { boltGeo.attributes.position.needsUpdate = true; boltGeo.attributes.color.needsUpdate = true; }
    if (fv) { flashGeo.attributes.position.needsUpdate = true; flashGeo.attributes.color.needsUpdate = true; }
  }

  return {
    paint, applyK, travelTo, existedBy, REST,
    step(now) { stepPaint(now); stepBolts(now); },
    setPairs(p) { pairs = p; nb = null; },
    get tCut() { return tCut; }, get tw() { return tw; }, get moving() { return !!tAnim; },
    dispose() {
      for (const m of [boltLines, flashes]) { o.scene.remove(m); m.geometry.dispose(); m.material.dispose(); }
    },
  };
}
