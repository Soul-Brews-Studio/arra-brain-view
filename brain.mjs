// brain.mjs: the brain-view page module (/map?view=brain). Mounted by Studio's PluginScene with
// { scene, camera, renderer, THREE, el, api, options }. Draws arra's knowledge as maw brain does (lib/brain.html,
// nat-build-with-oracle/maw-atlas, MIT): one glowing point per file, links between files that share a concept, and a
// time machine that replays how the brain grew, with lightning on every new link. Visualization only: it reads
// GET /api/map3d and GET /api/v1/search and serves nothing.
import { conceptLinks, loadBrain, timeline } from './brain-data.mjs';
import { layouts, loadLayoutWasm } from './brain-layout.mjs';
import { buildUI, showEmpty } from './brain-ui.mjs';
import { createMotion } from './brain-motion.mjs';
import { createTime } from './brain-time.mjs';
import { createView } from './brain-view.mjs';
import { softenNear } from './brain-story.mjs';

const MAXLEN = 9;
const fnv = (a) => { let h = 0x811c9dc5; for (const w of new Uint32Array(a.buffer, a.byteOffset, a.length)) h = Math.imul(h ^ w, 16777619); return (h >>> 0).toString(16); };   // a link longer than this (map units) is near in meaning but far on the map: hidden, as brain.html

/** The brain on any engine: getEngine() gives brain-wasm's WebAssembly engine (links, layout, paint, pick), or null for
 *  brain-view's own JavaScript (layout passes in brain_layout.wasm when it loads). Nat 2026-12-08: "brain-wasm". */
export function mountBrain(ctx, getEngine = null) {
  const { THREE, scene, camera, renderer } = ctx, el = ctx.el, abort = new AbortController();
  const { root, ctl, $ } = buildUI(el, ctx.host);
  const prev = { bg: scene.background, fog: scene.fog, fov: camera.fov, clear: renderer.getClearColor(new THREE.Color()).getHex() };
  scene.background = new THREE.Color(0x000000); scene.fog = new THREE.FogExp2(0x07080c, 0.0032);
  camera.fov = 55; camera.near = 0.1; camera.far = 4000; camera.position.set(0, 25, 150); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();
  const hidden = scene.children.slice(); for (const c of hidden) c.visible = false;   // PluginScene's own lights and helpers
  let parts = null, disposed = false, frame = 0;

  const sprite = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
  })();

  const msg = $('msg');
  const load = () => Promise.all([loadBrain(ctx.api, abort.signal, ctx.host), getEngine ? getEngine() : loadLayoutWasm(ctx.host)]).then(([{ files, at, chunks }, wasm]) => {
    if (disposed) return;
    msg.hidden = true; root.classList.add('ready');
    if (!files.length) { showEmpty(root); return; }
    const engine = getEngine ? wasm : null, N = files.length, tl = timeline(files), t = performance.now();
    const raw = engine ? engine.links(files) : conceptLinks(files), L = engine ? engine.layouts(files, raw) : layouts(files, raw, wasm);
    const ms = performance.now() - t;   // links + the whole layout, the same span for every engine
    const B = engine ? engine.buffers(N, tl.t0) : null;   // frame buffers in the engine's memory, three.js reads them
    const xyz = B ? (B.xyz.set(L.all), B.xyz) : Float32Array.from(L.all), base = B ? B.base : new Float32Array(N * 3), col = B ? B.col : new Float32Array(N * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(xyz, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: N > 20000 ? 0.75 : N > 5000 ? 1.2 : 1.8, map: sprite, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    scene.add(pts);
    // each layout keeps its own short links; Separate also drops links between two projects (they would cross a gap)
    const linkSets = {};
    const pairsFor = (name) => linkSets[name] ??= (() => {
      const P = L[name], out = [];
      for (let k = 0; k < raw.length; k += 2) {
        const a = raw[k], b = raw[k + 1];
        if (name === 'rooms' && files[a].project !== files[b].project) continue;
        const dx = P[a * 3] - P[b * 3], dy = P[a * 3 + 1] - P[b * 3 + 1], dz = P[a * 3 + 2] - P[b * 3 + 2];
        if (dx * dx + dy * dy + dz * dz <= MAXLEN * MAXLEN) out.push(a, b);
      }
      return out;
    })();
    const linkGeo = new THREE.BufferGeometry();
    linkGeo.setAttribute('position', geo.attributes.position); linkGeo.setAttribute('color', geo.attributes.color); linkGeo.setIndex(pairsFor('all'));
    const links = new THREE.LineSegments(linkGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.09, depthWrite: false, blending: THREE.AdditiveBlending }));
    softenNear(links.material); scene.add(links);

    let view = null, time = null;
    const reduced = () => ctx.options?.motion === false;
    const motion = createMotion({ THREE, scene, geo, base, col, links, sprite, tl, reduced, zap: $('zap'), engine, bufs: B,
      isOn: (i) => view?.isOn(i) ?? true, focus: () => view?.focus() ?? null, replay: () => time?.replay ?? null,
      onTime: (done, start) => time?.onTime(done, start) });
    motion.setPairs(pairsFor('all'));
    time = createTime({ $, tl, motion, files: N, onDay: () => view?.onDay() });
    view = createView({ THREE, scene, camera, renderer, el, root, $, api: ctx.api, files, tl, geo, pts, links, base,
      layouts: { all: L.all, rooms: L.rooms, islands: L.islands }, pairsFor, motion, time, reduced, engine });
    const meta = `${N.toLocaleString()} files · ${chunks.toLocaleString()} chunks${at ? ` · ${at}` : ''}`;
    root.dataset.layoutEngine = `${L.timing.engine} ${ms.toFixed(1)} ms`;   // for measuring; the title stays as it was
    root.dataset.layoutHash = fnv(xyz);   // FNV-1a of the positions' bytes: the JS, Rust and Zig brains compare equal
    const title = engine ? `brain · ${engine.name}` : 'brain';
    if (ctx.host && ctl) ctx.host.title({ title, meta, icon: ctl.dataset.icon }); else $('count').textContent = meta;
    view.setMode(ctx.options?.mode || 'project'); view.syncSpin(); view.home(); time.setDay(null); time.draw(); view.status();
    parts = { pts, links, linkGeo, geo, motion, time, view };
  }).catch((err) => {
    if (disposed || err?.name === 'AbortError') return;
    // the error sits where the brain would be, says what failed, and offers the retry (it was a status line)
    msg.hidden = false;
    msg.innerHTML = `<b>Could not load the brain</b><span>${String(err?.message ?? err).replace(/[<>&]/g, '')}</span><button class="btn" data-id="retry">Try again</button>`;
    msg.querySelector('[data-id=retry]').onclick = () => { msg.innerHTML = '<i></i><b>Loading the brain</b><span>every file this Oracle learned, from /api/map3d</span>'; load(); };
  });
  load();


  return {
    tick() {
      if (!parts) return;
      const now = performance.now();
      parts.view.step(now); parts.motion.step(now); parts.time.step();
      if (++frame === 2) parts.time.draw();   // the column has its height only after the first layout
    },
    dispose() {
      disposed = true; abort.abort();
      if (parts) {
        parts.view.dispose(); parts.time.dispose(); parts.motion.dispose();
        for (const m of [parts.pts, parts.links]) { scene.remove(m); m.material.dispose(); }
        parts.geo.dispose(); parts.linkGeo.dispose();
      }
      sprite.dispose(); root.remove(); ctl?.remove();
      for (const c of hidden) c.visible = true;
      scene.background = prev.bg; scene.fog = prev.fog; camera.fov = prev.fov; camera.updateProjectionMatrix();
    },
  };
}

export default { name: 'brain-view', mount: (ctx) => mountBrain(ctx, null) };
