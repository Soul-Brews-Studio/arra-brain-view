// brain-view.mjs: everything the hand does to the brain. Interaction as maw brain's lib/brain.html (MIT): drag turns
// the brain around the point under the mouse, wheel zooms toward the cursor, it spins until touched; hover names a
// file, a click opens it (its project lit, earlier/later, its concepts, a story line from old = blue to new = red);
// Enter searches (arra full-text) and lights the hits; the legend switches colour mode and hides groups; Combined /
// Separate glide the points between the two layouts. State lives here, not in the URL (Studio owns the URL).
import { buildMode, dayLabel, short } from './brain-data.mjs';
import { esc } from './brain-ui.mjs';
import { expo } from './brain-motion.mjs';
import { degreeOf, tipHTML } from './brain-tip.mjs';
import { storyLine as makeStory } from './brain-story.mjs';
import { createFly, createHalo, pinPanel } from './brain-pin.mjs';

const GLIDE = 1600, PAUSE = '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>', PLAY = '<path d="M7 5v14l11-7z"/>';

/** o: { THREE, scene, camera, renderer, el, root, $, api, files, tl, geo, pts, links, base, layouts, pairsFor(name), motion, time } */
export function createView(o) {
  const { THREE, camera, renderer, $, files, geo } = o, N = files.length, xyz = geo.attributes.position.array, canvas = renderer.domElement;
  const off = [], on = (t, ev, fn, opt) => { t.addEventListener(ev, fn, opt); off.push(() => t.removeEventListener(ev, fn, opt)); };
  const S = { mode: 'project', layout: 'all', q: '', p: -1, story: null, hits: [] };
  let legendAll = false, modeKeys = null, hidden = new Set(), focus = null, spin = true, glide = null, storyLine = null, storyIds = null;
  const target = new THREE.Vector3(), flyer = createFly(THREE, camera, target), pin = pinPanel(THREE, { panel: $('panel'), el: o.el, camera, xyz });
  const halo = createHalo(THREE, { scene: o.scene, pts: o.pts, base: o.base, xyz });
  // The stage (Paper "L1 Brain · grid", 2026-12-07): the free rectangle between the legend (column + 240 + 24) and the
  // time column (120 + 24), under the bar (72) and above the bottom inset (16). The cloud is centred on the stage with
  // setViewOffset and the camera backs off until radius 100 (98% of the points, robust()) fits it. brain.html's fixed
  // (0, 25, 150) assumed a full window; in Studio's box it cut the cloud off, then sat it behind the overlays.
  function stage() {
    // measured from the overlays themselves, so it holds at every width (the bar wraps and the legend widens on
    // narrow scenes): right of the legend, left of the time column, under the bar
    const W = o.el.clientWidth || 1, H = o.el.clientHeight || 1, box = o.el.getBoundingClientRect();
    const rel = (sel) => { const e = o.root.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left - box.left, r: r.right - box.left, t: r.top - box.top, w: r.width }; };
    const bar = rel('.bar'), leg = rel('.legend'), tm = rel('.tm');
    // Horizontally the cloud uses the whole canvas, centred on it, and the legend and time column float over its
    // edge (Nat 2026-12-07: "the left side fills nicely, the right is just a black edge"). Vertically it sits
    // between the bar and the bottom inset; on narrow scenes the legend along the bottom also bounds it.
    let left = 0, right = W, bottom = H - 16;
    const barEl = o.root.querySelector('.bar');   // gone from the scene when it lives in the engine's title row
    const top = barEl ? bar.t + barEl.offsetHeight + 16 : 16;
    if (leg && leg.w > W * 0.4) bottom = leg.t - 16;
    const st = { W, H, w: Math.max(160, right - left), h: Math.max(160, bottom - top), cx: (left + right) / 2, cy: (top + bottom) / 2 };
    o.root.style.setProperty('--stage-x', `${st.cx}px`); o.root.style.setProperty('--stage-y', `${st.cy}px`);
    return st;
  }
  // Fit the cloud's real extent, not a sphere: the 2%..98% span of x and y of the current layout. The cloud is
  // wider than tall, so a sphere fit left wide screens with a black band each side (Nat 2026-12-07).
  const extents = {};
  const extent = (name) => extents[name] ??= [0, 1, 2].map((ax) => {
    const P = o.layouts[name], v = Float32Array.from({ length: N }, (_, i) => P[i * 3 + ax]).sort();
    return Math.max(20, v[Math.floor(N * 0.98)] - v[Math.floor(N * 0.02)]);
  });
  const fit = () => {
    const st = stage(), t = Math.tan((camera.fov * Math.PI) / 360), [ex, ey, ez] = extent(S.layout);
    camera.setViewOffset(st.W, st.H, st.W / 2 - st.cx, st.H / 2 - st.cy, st.W, st.H);
    // pixels per world unit at distance d is (H / 2) / (d * t). The front of the cloud is ez / 2 nearer the camera
    // and looks bigger; a quarter of the depth covers it without shrinking the cloud; keep 6% air in the stage
    return ez * 0.25 + Math.max((ex * st.H) / (2 * t * st.w * 0.94), (ey * st.H) / (2 * t * st.h * 0.88));
  };
  const ro = new ResizeObserver(() => fit()); ro.observe(o.el); off.push(() => ro.disconnect());   // keep the stage centre on resize
  const HOME = { all: () => new THREE.Vector3(0, fit() * 0.17, fit()), rooms: () => new THREE.Vector3(0, 0, fit()) };

  // ---- colour mode + legend
  const DIM = N > 20000 ? 0.42 : 0.7, projSize = new Map();
  for (const f of files) projSize.set(f.project, (projSize.get(f.project) || 0) + 1);
  function setMode(m) {
    const b = buildMode(THREE, m, files); S.mode = m; modeKeys = b.keys; hidden = new Set();
    const OTHER = b.entries.find((e) => e.key === -1)?.color ?? new THREE.Color(0x4a5470), cmap = new Map(b.entries.map((e) => [e.key, e.color]));
    // a very big project is thousands of additive points in one cloud: each one fainter, so it glows instead of going white
    for (let i = 0; i < N; i++) {
      const c = cmap.get(modeKeys[i]) || OTHER, d = DIM * Math.min(1, (300 / projSize.get(files[i].project)) ** 0.3);
      o.base[i * 3] = c.r * d; o.base[i * 3 + 1] = c.g * d; o.base[i * 3 + 2] = c.b * d;
    }
    $('legendTitle').textContent = b.title;
    const row = (e) => `<div class="fam" data-k="${e.key}"><i style="background:#${e.color.getHexString()}"></i><span class="t">${esc(e.label)}</span><span class="n">${e.n.toLocaleString()}</span></div>`;
    // the largest 8, then "show all": the full list covered the stage (grid rule 5)
    $('fams').innerHTML = b.entries.length > 9 && !legendAll
      ? b.entries.slice(0, 8).map(row).join('') + `<div class="fam more" data-more="1"><span class="t">show all ${b.entries.length} …</span></div>`
      : b.entries.map(row).join('');
    o.root.querySelectorAll('.modes button').forEach((x) => x.classList.toggle('on', x.dataset.m === m));
    o.engine?.syncOn(isOn); o.motion.paint();
  }
  const isOn = (i) => !hidden.has(modeKeys ? modeKeys[i] : -1);
  const visible = (i) => isOn(i) && files[i].t0 < o.motion.tCut;
  on(o.root.querySelector('.modes'), 'click', (e) => { const b = e.target.closest('button'); if (b && b.dataset.m !== S.mode) setMode(b.dataset.m); });
  on($('fams'), 'click', (e) => { const el = e.target.closest('.fam'); if (!el) return;
    if (el.dataset.more) { legendAll = true; setMode(S.mode); return; } const k = +el.dataset.k; hidden.has(k) ? hidden.delete(k) : hidden.add(k); el.classList.toggle('off'); o.engine?.syncOn(isOn); o.motion.paint(); });

  // ---- camera: own orbit (no addons in ctx): drag turns around the pivot, wheel zooms toward the cursor, spin
  const ray = new THREE.Raycaster(); ray.params.Points.threshold = N > 20000 ? 0.7 : 1.2;
  const mouse = new THREE.Vector2(), ndc = (e) => { const r = canvas.getBoundingClientRect(); return mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); };
  const hitAt = (e) => { ray.setFromCamera(ndc(e), camera); return o.engine ? o.engine.pick(ray, o.pts, o.motion.tCut) : ray.intersectObject(o.pts).find((h) => visible(h.index)); };
  const syncSpin = () => { const b = $('spin'); b.classList.toggle('on', spin); b.querySelector('svg').innerHTML = spin ? PAUSE : PLAY; };
  const home = () => { flyer.stop(); target.set(0, 0, 0); camera.position.copy(HOME[S.layout]()); camera.lookAt(target); };
  // A click flies the camera to the file, eased (Nat 2026-12-08: "morph, slide there, not jump"; brain-pin.mjs)
  const flyTo = (i) => { spin = false; syncSpin(); flyer.to(new THREE.Vector3(xyz[i * 3], xyz[i * 3 + 1], xyz[i * 3 + 2]), new THREE.Vector3(0, 10, 45), !!o.reduced?.()); };
  let drag = null, down = null, hover = -1, tipHide = 0;
  on(canvas, 'pointerdown', (e) => {
    down = [e.clientX, e.clientY]; if (e.button !== 0) return; flyer.stop();
    const h = hitAt(e), pivot = h ? new THREE.Vector3(xyz[h.index * 3], xyz[h.index * 3 + 1], xyz[h.index * 3 + 2]) : target.clone();
    drag = { x: e.clientX, y: e.clientY, pivot }; spin = false; syncSpin(); canvas.setPointerCapture(e.pointerId);
  });
  on(canvas, 'pointermove', (e) => {
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y, sp = (2 * Math.PI) / canvas.clientHeight; drag.x = e.clientX; drag.y = e.clientY;
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -dx * sp).multiply(new THREE.Quaternion().setFromAxisAngle(right, -dy * sp));
      camera.position.sub(drag.pivot).applyQuaternion(q).add(drag.pivot); target.sub(drag.pivot).applyQuaternion(q).add(drag.pivot); camera.quaternion.premultiply(q);
      return;
    }
    // The tooltip used to show/hide on every pointermove: over a spinning cloud the raycast hits and misses many
    // times a second, so it blinked (Nat 2026-12-07). Now a hit shows it at once and a miss hides it only after
    // 220 ms without any hit; it fades (opacity) instead of toggling display, and follows the mouse.
    const h = hitAt(e), t = $('tip'), r = o.el.getBoundingClientRect();
    if (h) {
      if (h.index !== hover) {
        const c = geo.attributes.color.array, i = h.index;
        t.innerHTML = tipHTML(files[i], [c[i * 3], c[i * 3 + 1], c[i * 3 + 2]], degreeOf(o.pairsFor(S.layout), N, i));
      }
      hover = h.index; halo.at(hover); clearTimeout(tipHide); tipHide = 0; canvas.style.cursor = 'pointer'; t.classList.add('on');
    } else if (hover >= 0 && !tipHide) {
      tipHide = setTimeout(() => { hover = -1; halo.at(S.p); tipHide = 0; t.classList.remove('on'); canvas.style.cursor = 'grab'; }, 220);
    }
    const x = e.clientX - r.left, y = e.clientY - r.top;
    t.style.left = `${x + 14 + t.offsetWidth > r.width ? x - 14 - t.offsetWidth : x + 14}px`;
    t.style.top = `${y + 14 + t.offsetHeight > r.height ? y - 14 - t.offsetHeight : y + 14}px`;
  });
  on(canvas, 'pointerleave', () => { clearTimeout(tipHide); tipHide = 0; $('tip').classList.remove('on'); hover = -1; halo.at(S.p); });
  on(canvas, 'pointerup', (e) => { drag = null; if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 4 && hover >= 0) open(hover); down = null; });
  on(canvas, 'wheel', (e) => {
    e.preventDefault(); flyer.stop(); ray.setFromCamera(ndc(e), camera);
    const toward = ray.ray.direction.clone(), step = Math.min(40, camera.position.distanceTo(target) * 0.12) * Math.sign(-e.deltaY);
    const next = camera.position.clone().addScaledVector(toward, step), d = next.distanceTo(target.clone().addScaledVector(toward, step * 0.6));
    if (d < 12 || d > fit() * 2.5) return;
    camera.position.copy(next); target.addScaledVector(toward, step * 0.6);
  }, { passive: false });
  on($('spin'), 'click', () => { spin = !spin; syncSpin(); });

  // ---- layout glide + island labels
  function setLayout(name) {
    if (name === S.layout && !glide) return;
    S.layout = name; const pairs = o.pairsFor(name); o.links.geometry.setIndex(pairs); o.motion.setPairs(pairs);
    o.root.classList.toggle('sep', name === 'rooms');
    o.root.querySelectorAll('[data-layout]').forEach((b) => b.classList.toggle('on', b.dataset.layout === name));
    glide = { from: Float32Array.from(xyz), to: o.layouts[name], t0: performance.now() }; status();
    if (S.p < 0) home();
  }
  on($('layoutSeg'), 'click', (e) => { const b = e.target.closest('button[data-layout]'); if (b) setLayout(b.dataset.layout); });
  const islEls = o.layouts.islands.slice(0, 12).map((isl) => {
    const el = document.createElement('div'); el.className = 'isl'; el.innerHTML = `${esc(short(isl.name))} <small>${isl.n.toLocaleString()}</small>`;
    $('isls').append(el); return { isl, el, v: new THREE.Vector3() };
  });
  function placeIslands() {
    if (S.layout !== 'rooms') return;
    const W = o.el.clientWidth, H = o.el.clientHeight;
    for (const it of islEls) {
      it.v.set(it.isl.c[0], it.isl.c[1] + it.isl.r * 0.9, it.isl.c[2]).project(camera);
      const vis = it.v.z < 1 && Math.abs(it.v.x) < 1.1 && Math.abs(it.v.y) < 1.1;
      it.el.style.display = vis ? 'block' : 'none';
      if (vis) it.el.style.transform = `translate(${((it.v.x + 1) / 2) * W}px, ${((1 - it.v.y) / 2) * H}px) translate(-50%,-100%)`;
    }
  }

  // ---- focus, story, panel, search
  function drawStory(ids) {
    storyIds = ids;
    if (storyLine) { o.scene.remove(storyLine); storyLine.geometry.dispose(); storyLine.material.dispose(); storyLine = null; }
    if (!ids || ids.length < 2) return;
    const cut = o.time.day === null ? Infinity : o.motion.tCut;   // a file the time machine has not reached is not drawn
    storyLine = makeStory(THREE, { xyz, ids, centre: S.p, exists: (i) => files[i].t0 <= cut });
    if (storyLine) o.scene.add(storyLine);
  }
  const byTime = (pred) => o.tl.ORDER.filter((i) => pred(files[i]));
  function render() {
    const p = S.p, f = p >= 0 ? files[p] : null, panel = $('panel');
    const ids = S.story ? byTime(S.story.kind === 'project' ? (x) => x.project === S.story.key : (x) => x.concepts.includes(S.story.key)) : null;
    drawStory(ids ? Array.from(ids) : null);
    if (ids) focus = { set: new Set(ids), strong: new Set(p >= 0 ? [p] : []) };
    else if (S.hits.length) focus = { set: new Set(S.hits), strong: new Set(p >= 0 ? [p] : S.hits.slice(0, 15)) };
    else if (f) focus = { set: new Set(byTime((x) => x.project === f.project)), strong: new Set([p]) };
    else focus = null;
    o.motion.paint();
    let html = '';
    if (f) {
      const seq = ids ? Array.from(ids) : Array.from(byTime((x) => x.project === f.project)), k = seq.indexOf(p);
      const prev = k > 0 ? seq[k - 1] : -1, next = k >= 0 && k + 1 < seq.length ? seq[k + 1] : -1;
      html += `<h3>${esc(f.title)}</h3><div class="meta">${esc(short(f.project))} · ${dayLabel(f.day)} · ${f.chunks} chunk${f.chunks > 1 ? 's' : ''}</div>
        <div class="nav"><button class="btn" data-go="${prev}" ${prev < 0 ? 'disabled' : ''}>‹ earlier</button><button class="btn" data-go="${next}" ${next < 0 ? 'disabled' : ''}>later ›</button>
        <a class="btn" href="/doc/${encodeURIComponent(f.id)}">open</a><button class="btn" data-story="project">story of ${esc(short(f.project))}</button></div>
        <p class="msg">${esc(f.file)}</p>${f.concepts.length ? `<div class="nav">${f.concepts.map((c) => `<button class="btn" data-story="concept:${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}`;
    }
    if (ids) html += `<div class="hits"><div class="meta">story · ${esc(S.story.key)} · ${ids.length} files · oldest first (blue = old, red = new)</div>${list(ids.slice(0, 300))}</div>`;
    else if (S.hits.length) html += `<div class="hits"><div class="meta">"${esc(S.q)}" · ${S.hits.length} files</div>${list(S.hits.slice(0, 60))}</div>`;
    if (html) html = '<button class="x" data-close title="Close (Esc)" aria-label="Close (Esc)">×</button>' + html;
    panel.innerHTML = html; panel.classList.toggle('open', !!html); o.root.classList.toggle('panel-open', !!html); pin.to(f ? p : -1); if (hover < 0) halo.at(p);
    if (f) flyTo(p); else if (ids?.length) flyTo(ids[ids.length - 1]); else if (S.hits.length) flyTo(S.hits[0]);
  }
  const list = (ids) => Array.from(ids).map((i) => `<a data-i="${i}" class="${i === S.p ? 'cur' : ''}">${esc(files[i].title)}<small>${esc(short(files[i].project))} · ${dayLabel(files[i].day)}</small></a>`).join('');
  function open(i) { S.p = i; clearTimeout(tipHide); tipHide = 0; hover = -1; $('tip').classList.remove('on'); render(); }
  // Esc or × closes the popup (Nat 2026-12-08): the file, its story and the search hits go; the camera stays put
  function close() { Object.assign(S, { p: -1, story: null, hits: [], q: '' }); render(); status(); }
  on(window, 'keydown', (e) => { if (e.key === 'Escape' && $('panel').classList.contains('open')) { e.preventDefault(); close(); } });
  on($('panel'), 'click', (e) => {
    if (e.target.closest('[data-close]')) { close(); return; }
    const g = e.target.closest('[data-go]'); if (g) { if (+g.dataset.go >= 0) open(+g.dataset.go); return; }
    const s = e.target.closest('[data-story]');
    if (s) { const v = s.dataset.story; S.story = v === 'project' ? { kind: 'project', key: files[S.p].project } : { kind: 'concept', key: v.slice(8) }; render(); return; }
    const a = e.target.closest('a[data-i]'); if (a) { e.preventDefault(); open(+a.dataset.i); }
  });
  const byFile = new Map(files.map((f, i) => [f.file, i]));
  on($('q'), 'keydown', async (e) => {
    const q = e.target.value.trim(); if (e.key !== 'Enter' || !q) return;
    $('status').textContent = 'searching…';
    try {
      const r = await fetch(o.api(`/api/v1/search?q=${encodeURIComponent(q)}&mode=fts&limit=300`)), body = await r.json();
      const rows = body.data?.results ?? body.results ?? [], seen = new Set();
      S.hits = rows.map((x) => byFile.get(x.source_file)).filter((i) => i !== undefined && !seen.has(i) && seen.add(i));
      S.q = q; S.p = -1; S.story = null; render(); status(`"${q}" · ${S.hits.length} files`);
    } catch (err) { status(`search failed: ${err.message}`); }
  });
  on($('reset'), 'click', () => { Object.assign(S, { q: '', p: -1, story: null, hits: [] }); $('q').value = ''; render(); home(); status(); if (o.time.day !== null) o.time.setDay(null); });
  on($('links'), 'click', () => { o.links.visible = !o.links.visible; $('linksLabel').textContent = o.links.visible ? 'links: on' : 'links: off'; });

  function status(text) {
    $('status').textContent = text || (o.time.day !== null
      ? `time machine · ${dayLabel(o.time.day)} · ${o.motion.existedBy(o.motion.tCut).toLocaleString()} of ${N.toLocaleString()} files · drag the column · hold ▲ ▼ · R replay · Esc = Now`
      : `${N.toLocaleString()} files · ${(o.pairsFor(S.layout).length / 2).toLocaleString()} links · ${S.layout === 'rooms' ? `${o.layouts.islands.length} projects, each its own island` : 'every project in one space'}`);
  }

  return {
    setMode, isOn, status, home, focus: () => focus, syncSpin,
    onDay() { status(); if (storyIds) drawStory(storyIds); },
    step(now) {
      if (glide) {
        const u = Math.min(1, (now - glide.t0) / GLIDE), e = expo(u);
        for (let k = 0; k < N * 3; k++) xyz[k] = glide.from[k] + (glide.to[k] - glide.from[k]) * e;
        geo.attributes.position.needsUpdate = true; if (storyIds) drawStory(storyIds);
        if (u >= 1) { glide = null; geo.computeBoundingSphere(); }
      }
      const d = camera.position.distanceTo(target), base = N > 20000 ? 0.75 : N > 5000 ? 1.2 : 1.8;
      o.pts.material.size = base * Math.max(1, d / 150);   // sub-pixel points flickered while spinning (2026-12-07)
      if (spin) { const a = 0.0012, v = camera.position.clone().sub(target); v.applyAxisAngle(new THREE.Vector3(0, 1, 0), a); camera.position.copy(target).add(v); camera.lookAt(target); }
      placeIslands(); flyer.step(now); halo.step(now); pin.step();
    },
    dispose() { for (const f of off) f(); drawStory(null); halo.dispose(); camera.clearViewOffset(); },
  };
}
