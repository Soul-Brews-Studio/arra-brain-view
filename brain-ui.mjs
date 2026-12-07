// brain-ui.mjs: the overlay. Markup and CSS are maw brain's lib/brain.html (nat-build-with-oracle/maw-atlas, MIT), the
// same colours and sizes, scoped under .bv and positioned in the scene's own box (ctx.el) instead of the window.
const I = (d) => `<svg class="i" viewBox="0 0 24 24">${d}</svg>`;
const BRAIN = '<path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z"/><path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z"/><path d="M12 5v13"/>';
const F = 'font-family:-apple-system,system-ui,sans-serif';
const CSS = `
.bv{container-type:inline-size;--bar-h:32px;--edge:24px;--col:max(24px,calc((100% - 1200px) / 2 + 24px));--fg:#e8e6df;--dim:#8a8a93;--panel:rgba(16,18,26,.88);--line:rgba(255,255,255,.08);--accent:#7cc4ff;position:absolute;inset:0;pointer-events:none;color:var(--fg);font:14px/1.5 -apple-system,system-ui,"Noto Sans Thai",sans-serif;overflow:hidden;z-index:1}
.bv *{box-sizing:border-box}.bv button,.bv input,.bv a,.bv .legend,.bv .panel,.bv .tm,.bv .search,.bv .empty{pointer-events:auto}
.bv .bar{position:absolute;top:16px;left:var(--col);right:var(--edge);display:flex;gap:10px;align-items:center;flex-wrap:nowrap}
.bv .brand{font-weight:650;letter-spacing:.02em;display:flex;gap:8px;align-items:center;flex:0 1 auto;min-width:0;white-space:nowrap}
.bv .brand small{color:var(--dim);font-weight:400;overflow:hidden;text-overflow:ellipsis;font-size:12px}
.bv .search{display:flex;align-items:center;gap:6px;flex:0 1 340px;min-width:140px;height:32px;background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:6px 10px;margin-left:auto;backdrop-filter:blur(8px)}
.bv .search input{background:none;border:0;outline:0;color:var(--fg);width:100%;min-width:0;font:inherit;text-overflow:ellipsis}
.bv .btn{flex:none;white-space:nowrap;height:32px;background:var(--panel);border:1px solid var(--line);color:var(--fg);border-radius:8px;padding:0 10px;cursor:pointer;display:flex;align-items:center;gap:6px;backdrop-filter:blur(8px);font:inherit;text-decoration:none}
.bv .btn:hover{border-color:rgba(255,255,255,.25)}.bv .btn.on{border-color:rgba(124,196,255,.55);color:var(--accent)}
.bv svg.i{width:16px;height:16px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.bv .seg{display:flex;flex:none;height:32px;background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:3px;gap:3px;backdrop-filter:blur(8px)}
.bv .seg button{background:none;border:0;color:var(--dim);border-radius:6px;padding:0 9px;cursor:pointer;font:inherit;display:flex;align-items:center;gap:6px;white-space:nowrap}
.bv .seg button:hover{color:var(--fg)}.bv .seg button.on{background:rgba(124,196,255,.14);color:var(--accent)}
.bv .legend{position:absolute;right:calc(var(--edge) + 144px);top:calc(32px + var(--bar-h) + 8px);overscroll-behavior:contain;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:10px 12px;max-height:calc(100% - var(--bar-h) - 72px);overflow:auto;backdrop-filter:blur(8px);width:240px}
.bv .legend h4{margin:0 0 6px;font-size:12px;color:var(--dim);font-weight:500;text-transform:uppercase;letter-spacing:.08em}
.bv .modes{display:flex;gap:4px;margin-bottom:8px}
.bv .modes button{flex:1;background:none;border:1px solid var(--line);color:var(--dim);border-radius:7px;padding:3px 0;cursor:pointer;font-size:12px;${F}}
.bv .modes button.on{color:var(--fg);border-color:rgba(255,255,255,.3)}
.bv .fam{display:flex;align-items:center;gap:8px;cursor:pointer;padding:2px 0;font-size:13px;user-select:none}
.bv .fam.off{opacity:.3}.bv .fam i{width:10px;height:10px;border-radius:50%;display:inline-block;flex:none}
.bv .fam.more{color:var(--accent);opacity:1}.bv .fam .t{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.bv .fam .n{margin-left:auto;color:var(--dim);font-variant-numeric:tabular-nums}
.bv .panel{overscroll-behavior:contain;position:absolute;right:calc(var(--edge) + 144px);top:calc(32px + var(--bar-h) + 8px);max-height:calc(100% - var(--bar-h) - 72px);width:min(440px,42%);z-index:2;background:rgba(14,16,22,.97);border:1px solid var(--line);border-radius:14px;padding:16px;overflow:hidden auto;backdrop-filter:blur(10px);transform:translateX(24px);opacity:0;visibility:hidden;transition:transform .25s ease,opacity .25s ease,visibility .25s}
.bv .panel.open{transform:none;opacity:1;visibility:visible}.bv .panel .x{position:absolute;top:10px;right:10px;width:26px;height:26px;display:flex;align-items:center;justify-content:center;background:none;border:1px solid transparent;border-radius:7px;color:var(--dim);font-size:18px;line-height:1;font-family:inherit;cursor:pointer}.bv .panel .x:hover{color:var(--fg);border-color:var(--line)}.bv .panel h3{padding-right:30px}.bv .panel.pinned{right:auto;width:min(380px,40%);max-height:min(calc(100% - 32px),560px);transform:scale(.97);transform-origin:left top}.bv .panel.pinned.open{transform:none}.bv.panel-open .legend{opacity:0;visibility:hidden;transition:opacity .2s,visibility .2s}.bv .panel h3{margin:0 0 4px;font-size:16px;word-break:break-word}.bv .panel .meta{color:var(--dim);font-size:12px;margin-bottom:10px}
.bv .panel .nav{display:flex;gap:6px;margin-bottom:10px;flex-wrap:wrap}.bv .panel .nav .btn{height:30px;font-size:13px}
.bv .msg{font-size:13.5px;line-height:1.6;margin:0 0 6px;white-space:pre-wrap;word-break:break-word;color:#c9c6bc}
.bv .hits{margin-top:14px;border-top:1px solid var(--line);padding-top:10px;font-size:12px;color:var(--dim)}
.bv .hits a{display:block;color:var(--fg);text-decoration:none;font-size:12.5px;padding:4px 0;cursor:pointer;border-bottom:1px solid rgba(255,255,255,.04)}
.bv .hits a:hover,.bv .hits a.cur{color:var(--accent)}.bv .hits a small{color:var(--dim);display:block}
.bv .tip{position:absolute;pointer-events:none;background:rgba(8,10,14,.92);border:1px solid var(--line);padding:9px 11px;border-radius:8px;font-size:12px;line-height:1.45;opacity:0;transition:opacity .12s ease;width:max-content;max-width:300px;z-index:3;box-shadow:0 6px 24px rgba(0,0,0,.5)}.bv .tip.on{opacity:1}
.bv .tip b{display:block;font-size:13px;color:#fff;overflow-wrap:anywhere}.bv .tip .tp-proj{display:flex;align-items:center;gap:6px;margin-top:3px;color:var(--fg)}.bv .tip .tp-proj i{width:8px;height:8px;border-radius:50%;flex:none}
.bv .tip .tp-meta{color:var(--dim);margin-top:1px;font-variant-numeric:tabular-nums}.bv .tip .tp-tags{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}.bv .tip .tp-tags span{padding:1px 6px;border:1px solid var(--line);border-radius:999px;color:var(--fg);font-size:11px}
.bv .tip .tp-hint{margin-top:6px;color:var(--dim);font-size:11px}
.bv .status{position:absolute;right:calc(var(--edge) + 144px);bottom:16px;color:var(--dim);font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap;text-align:right;transition:right .25s ease}
.bv .isl{position:absolute;left:0;top:0;font-size:12px;color:var(--fg);text-shadow:0 0 6px #000,0 0 2px #000;white-space:nowrap;transform:translate(-50%,-100%);opacity:0;transition:opacity .4s}
.bv .isl small{color:var(--dim)}.bv.sep .isl{opacity:.92}

.bv .tm{position:absolute;right:var(--edge);top:calc(32px + var(--bar-h) + 8px);bottom:16px;width:120px;display:flex;flex-direction:column;align-items:flex-end;gap:6px;transition:right .25s ease;user-select:none}
.bv .tm button{width:28px;height:24px;background:var(--panel);border:1px solid var(--line);color:var(--fg);border-radius:7px;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;transition:transform .1s,border-color .1s}
.bv .tm button:hover:not(:disabled){border-color:rgba(255,255,255,.3)}.bv .tm button.held{border-color:#ff4d4d;color:#ff6b6b;transform:scale(.94)}.bv .tm button:disabled{opacity:.35;cursor:default}
.bv .tm-track{position:relative;flex:1;width:100%;cursor:pointer;touch-action:none}
.bv .tm-track::before{content:"";position:absolute;right:-6px;top:-4px;bottom:-4px;width:46px;border-radius:10px;background:rgba(255,255,255,0);transition:background .2s}
.bv .tm-track:hover::before,.bv .tm-track.drag::before{background:rgba(255,255,255,.045)}
.bv .tm-sel{position:absolute;right:0;left:0;height:0;pointer-events:none;transition:opacity .4s;opacity:0}
.bv .tm-sel.on{opacity:1}.bv .tm-sel::after{content:"";position:absolute;right:0;width:34px;height:3px;border-radius:2px;background:#ff4d4d;transform:translateY(-50%);box-shadow:0 0 10px #ff4d4d}
.bv .tm-sel span{position:absolute;right:40px;transform:translateY(-50%);font:600 11.5px/1 -apple-system,system-ui,sans-serif;color:#ff6b6b;white-space:nowrap;background:rgba(0,0,0,.6);padding:3px 6px;border-radius:5px}
.bv .tm-track i{position:absolute;right:0;height:1px;background:rgba(255,255,255,.32);transform:translateY(-50%);transition:width .14s ease-out,background .14s}
.bv .tm-track i.past{background:rgba(255,255,255,.55)}.bv .tm-track i.hov{background:var(--accent);height:2px}.bv .tm-track i.sel{background:#ff4d4d;height:2px}
.bv .tm-track b{position:absolute;right:26px;font:500 10.5px/1 -apple-system,system-ui,sans-serif;color:var(--dim);transform:translateY(-50%);white-space:nowrap;pointer-events:none}
.bv .tm-track b.sel{color:#ff6b6b}.bv .tm-track b.hov{color:var(--accent);font-size:12px;background:rgba(0,0,0,.75);padding:3px 6px;border-radius:5px;z-index:2}
.bv .tm-now{font:600 11px/1 -apple-system,system-ui,sans-serif;color:#ff4d4d;cursor:pointer;padding:2px 0}.bv .tm-now.off{color:var(--dim)}
.bv .tm-cap{font-size:10.5px;color:var(--dim);text-align:right}
.bv .tm-play{display:flex;flex-direction:column;gap:6px;align-items:flex-end}
.bv .tm .tm-play button{width:auto;font:600 12px/1 -apple-system,system-ui,sans-serif;color:#fff;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.18);border-radius:8px;min-height:32px;padding:0 12px;white-space:nowrap;display:flex;align-items:center;gap:6px}
.bv .tm .tm-play button:hover{background:rgba(255,255,255,.16)}
.bv .tm .tm-play .rp{background:#ff4d4d;border-color:#ff4d4d}.bv .tm .tm-play .rp:hover{background:#ff6b6b}.bv .tm .tm-play .rp.on{background:rgba(255,77,77,.2);color:#ff8a8a}
.bv .tm-big{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%) scale(.97);text-align:center;opacity:0;transition:opacity .5s ease,transform .5s ease}
.bv .tm-big.on{opacity:1;transform:translate(-50%,-50%) scale(1)}
.bv .zap{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 50%,rgba(190,220,255,.32),rgba(120,160,255,.08) 45%,rgba(0,0,0,0) 75%);opacity:0;z-index:5}
.bv .tm-big b{display:block;font:200 68px/1.05 -apple-system,system-ui,sans-serif;letter-spacing:.03em;color:#fff;text-shadow:0 0 28px rgba(0,0,0,.95);font-variant-numeric:tabular-nums}
.bv .tm-big small{display:block;margin-top:8px;font-size:14px;color:#c9c6bc;text-shadow:0 0 10px #000;font-variant-numeric:tabular-nums}
.bv .empty{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;background:#000}
.bv .empty h2{margin:6px 0 0;font-size:22px;font-weight:600}.bv .empty p{margin:0;max-width:420px;color:var(--dim);font-size:14px}
.bv .status:empty{display:none}.bv.bv-ctl{position:static;inset:auto;overflow:visible;z-index:auto;container-type:normal;display:flex;align-items:center;pointer-events:auto}.bv-ctl .bar{position:static;gap:8px}.bv-ctl .search{flex:0 1 300px;min-width:160px}.bv.hosted{--bar-h:-24px}.bv{overscroll-behavior:none}.bv:not(.ready) :is(.legend,.tm){visibility:hidden}
.bv :is(button,input,a,.fam):focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.bv .msg{position:absolute;left:var(--stage-x,50%);top:var(--stage-y,50%);transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;pointer-events:auto}
.bv .msg[hidden]{display:none}.bv .msg b{font-weight:600;font-size:15px;color:var(--fg)}.bv .msg span{font-size:13px;color:var(--dim);max-width:360px}
.bv .msg i{width:8px;height:8px;border-radius:50%;background:var(--accent);animation:bvpulse 1.2s ease-in-out infinite}
@keyframes bvpulse{0%,100%{opacity:.25;transform:scale(.8)}50%{opacity:1;transform:scale(1.25)}}
@media (prefers-reduced-motion:reduce){.bv .msg i{animation:none}}
@container (max-width:900px){.bv{--bar-h:72px}.bv .bar{flex-wrap:wrap;row-gap:8px}.bv .search{order:9;flex:1 1 100%;margin-left:0}}
@container (max-width:640px){.bv .seg span,.bv [data-id=linksLabel],.bv .brand small,.bv .status,.bv .tm-cap,.bv .tm-track b,.bv .tm-play span{display:none}
.bv .legend{width:auto;left:var(--col);right:calc(var(--edge) + 64px);top:auto;bottom:16px;max-height:34%}.bv .tm{width:44px}.bv .tm .tm-play button{padding:0 8px}}
.bv .empty svg{width:220px;height:170px;stroke:rgba(255,255,255,.22);stroke-dasharray:6 6;fill:none;stroke-width:1.5}`;

export const REPLAY = { play: `${I('<path d="M7 5v14l11-7z"/>')}<span>replay</span>`, stop: `${I('<rect x="6" y="6" width="12" height="12" rx="1"/>')}<span>stop</span>` };

const HTML = `
<div class="bar">
  <span class="brand">${I(BRAIN)}brain <small data-id="count"></small></span>
  <label class="search">${I('<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>')}<input data-id="q" placeholder="ค้นหา… แล้วกด Enter"></label>
  <div class="seg" data-id="layoutSeg" title="Combined: every project in one space · Separate: each project its own island"><button data-layout="all" class="on">${I('<circle cx="9" cy="12" r="5"/><circle cx="15" cy="12" r="5"/>')}<span>Combined</span></button><button data-layout="rooms">${I('<circle cx="5" cy="12" r="3"/><circle cx="12" cy="12" r="3"/><circle cx="19" cy="12" r="3"/>')}<span>Separate</span></button></div>
  <button class="btn" data-id="links" title="links on / off">${I('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98"/>')}<span data-id="linksLabel">links: on</span></button>
  <button class="btn on" data-id="spin" title="auto-rotate">${I('<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>')}</button>
  <button class="btn" data-id="reset" title="clear search, story and the open point">${I('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>')}</button>
</div>
<div class="legend"><div class="modes"><button data-m="project" class="on">project</button><button data-m="concept">concept</button><button data-m="month">month</button></div><h4 data-id="legendTitle"></h4><div data-id="fams"></div></div>
<aside class="panel" data-id="panel"></aside>
<div class="tm" data-id="tm" title="Time machine: click a day to see the brain as it was that day"><div class="tm-cap">time machine</div><div class="tm-play"><button data-id="tmStart" title="jump to the first day">${I('<path d="M6 5v14"/><path d="m18 6-8 6 8 6V6z"/>')}<span>start</span></button><button class="rp" data-id="tmReplay" title="replay: back to the first day, then forward to now (R)">${REPLAY.play}</button></div><button data-id="tmUp" title="earlier day (hold to keep going back)">${I('<path d="m18 15-6-6-6 6"/>')}</button><div class="tm-track" data-id="tmTrack"><div data-id="tmTicks"></div><div class="tm-sel" data-id="tmSel"><span></span></div></div><button data-id="tmDown" title="later day (hold to replay forward)">${I('<path d="m6 9 6 6 6-6"/>')}</button><div class="tm-now" data-id="tmNow" title="back to now">Now</div></div>
<div class="tip" data-id="tip"></div>
<div class="zap" data-id="zap"></div>
<div class="tm-big" data-id="tmBig"><b data-id="tmBigDay"></b><small data-id="tmBigN"></small></div>
<div data-id="isls"></div>
<div class="status" data-id="status"></div>
<div class="msg" data-id="msg"><i></i><b>Loading the brain</b><span>every file this Oracle learned, from /api/map3d</span></div>`;

export function buildUI(el, host) {
  const root = document.createElement('div');
  root.className = 'bv';
  root.innerHTML = `<style>${CSS}</style>${HTML}`;
  el.appendChild(root);
  // With Studio's engine slots (ctx.host, 2026-12-07) the title goes to the engine's title row and the controls to
  // its right-hand slot, so every plugin's title sits in the same place; without them the bar stays in the scene.
  let ctl = null;
  if (host?.controls) {
    ctl = document.createElement('div');
    ctl.className = 'bv bv-ctl';
    const bar = root.querySelector('.bar');
    bar.querySelector('.brand')?.remove();
    ctl.appendChild(bar);
    host.controls.appendChild(ctl);
    root.classList.add('hosted');
    ctl.dataset.icon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${BRAIN}</svg>`;
    host.title({ title: 'brain', icon: ctl.dataset.icon });
  }
  const $ = (id) => root.querySelector(`[data-id="${id}"]`) ?? ctl?.querySelector(`[data-id="${id}"]`);
  return { root, ctl, $ };
}

/** The no-data state (Paper 12a): a dashed brain, what it will show, and where to add the first learning. */
export function showEmpty(root) {
  const box = document.createElement('div');
  box.className = 'empty';
  box.innerHTML = `<svg viewBox="0 0 24 24">${BRAIN}</svg><h2>No brain yet</h2><p>The brain draws one point for every file this Oracle has learned, joined to the files that share its concepts, and replays how it grew. Nothing is indexed yet.</p><a class="btn" href="/learn">Add a learning</a>`;
  root.appendChild(box);
}


export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
