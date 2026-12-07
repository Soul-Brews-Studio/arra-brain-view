// brain-time.mjs: the time machine column on the right and the big date in the middle. A port of maw brain's
// lib/brain.html (nat-build-with-oracle/maw-atlas, MIT): one tick per day with files, placed by date (gaps show as
// space), length by how many files that day (log scale), month labels beside the ticks, a dock-style magnifier under
// the mouse, a red marker that rides the moving cutoff, ▲ ▼ (hold to keep stepping), Now, ⏮ start and ▶ replay
// (back to the first day fast, then forward to now paced by files). Keys: ↑ ↓ Esc, R. State is in memory, not the URL.
import { cutOf, dayLabel } from './brain-data.mjs';
import { REPLAY } from './brain-ui.mjs';

/** o: { $, tl, motion, files: total, onDay(day|null) } — onDay runs after the day changes (the panel, the camera). */
export function createTime(o) {
  const { $, tl } = o, DAYS = tl.DAYS, track = $('tmTrack'), ticks = $('tmTicks'), selEl = $('tmSel');
  let tDay = null, tmHover = null, tmMouse = null, scrub = false, replay = null, bigTimer = null;
  const off = [];
  const on = (el, ev, fn, opt) => { el.addEventListener(ev, fn, opt); off.push(() => el.removeEventListener(ev, fn, opt)); };

  function setDay(day) {
    tDay = day;
    o.motion.travelTo(day === null ? tl.T_END : cutOf(day), day === null ? 0 : 1);
    draw(); o.onDay(day);
  }
  const tmY = (d, H) => { const a = DAYS[0], b = DAYS[DAYS.length - 1]; return b === a ? H / 2 : 8 + ((d - a) / (b - a)) * (H - 16); };
  function draw() {
    const H = track.clientHeight; if (!H || !DAYS.length) return;
    const mx = Math.log(1 + Math.max(...tl.dayCount.values()));
    let html = '', lastLabelY = -99, prevMonth = '';
    for (const d of DAYS) {
      const y = tmY(d, H), lab = dayLabel(d);
      const mag = tmMouse === null ? 1 : 1 + 1.4 * Math.exp(-(((y - tmMouse) / 26) ** 2));
      const w = (6 + (16 * Math.log(1 + tl.dayCount.get(d))) / mx) * mag;
      const cls = d === tDay ? 'sel' : d === tmHover ? 'hov' : tDay !== null && d < tDay ? 'past' : '';
      html += `<i class="${cls}" style="top:${y}px;width:${w}px${mag > 1.05 ? `;height:${mag > 2 ? 2 : 1}px` : ''}"></i>`;
      if (y - lastLabelY > 16 && lab.slice(0, 7) !== prevMonth && Math.abs(y - (tmMouse ?? -99)) > 14) { html += `<b style="top:${y}px">${lab.slice(0, 7)}</b>`; lastLabelY = y; }
      prevMonth = lab.slice(0, 7);
    }
    if (tmHover !== null && tmHover !== tDay) html += `<b class="hov" style="top:${tmY(tmHover, H)}px">${dayLabel(tmHover)} · ${tl.dayCount.get(tmHover)}</b>`;
    ticks.innerHTML = html;
    placeMarker();
    const k = tDay === null ? DAYS.length : DAYS.indexOf(tDay);
    $('tmUp').disabled = k <= 0; $('tmDown').disabled = tDay === null;
    $('tmNow').classList.toggle('off', tDay !== null);
  }
  function placeMarker() {
    const H = track.clientHeight; if (!H || !DAYS.length) return;
    const dayF = Math.min(DAYS[DAYS.length - 1], Math.max(DAYS[0], (o.motion.tCut + 7 * 3600) / 86400 - 1));
    selEl.classList.toggle('on', o.motion.tw > 0.02);
    selEl.style.top = `${tmY(dayF, H)}px`; selEl.firstChild.textContent = dayLabel(Math.round(dayF));
  }
  /** motion calls this as the cutoff moves: the marker and the big date ride it frame by frame. */
  function onTime(done, start) {
    if (start) { clearTimeout(bigTimer); $('tmBig').classList.add('on'); }
    const now_ = o.motion.tw < 0.02 && o.motion.tCut >= tl.T_END;
    $('tmBigDay').textContent = now_ ? 'Now' : dayLabel(Math.floor((o.motion.tCut - 1 + 7 * 3600) / 86400));
    $('tmBigN').textContent = `${o.motion.existedBy(o.motion.tCut).toLocaleString()} of ${o.files.toLocaleString()} files`;
    if (done) { clearTimeout(bigTimer); bigTimer = setTimeout(() => $('tmBig').classList.remove('on'), 900); }
    placeMarker();
  }

  // ---- the column: press = travel to the nearest day, drag = scrub
  const nearestDay = (y) => { const H = track.clientHeight; let best = DAYS[0], bd = 1e9; for (const d of DAYS) { const e = Math.abs(tmY(d, H) - y); if (e < bd) { bd = e; best = d; } } return best; };
  const yIn = (e) => e.clientY - track.getBoundingClientRect().top;
  on(track, 'pointerdown', (e) => { scrub = true; track.classList.add('drag'); track.setPointerCapture(e.pointerId); const d = nearestDay(yIn(e)); if (d !== tDay) setDay(d); });
  on(track, 'pointermove', (e) => {
    tmMouse = yIn(e); const d = nearestDay(tmMouse);
    if (scrub && d !== tDay) setDay(d);
    tmHover = d; draw();
  });
  const endScrub = () => { scrub = false; track.classList.remove('drag'); };
  on(track, 'pointerup', endScrub); on(track, 'pointercancel', endScrub);
  on(track, 'pointerleave', () => { if (!scrub) { tmHover = tmMouse = null; draw(); } });

  // ---- ▲ ▼: a click steps one day; held, it keeps stepping (after 350 ms: a day every 420 ms forward, 150 ms back)
  const stepDay = (dir) => {
    const k = tDay === null ? DAYS.length : DAYS.indexOf(tDay), j = k + dir;
    if (j < 0 || (dir > 0 && tDay === null)) return false;
    setDay(j < DAYS.length ? DAYS[j] : null); return j < DAYS.length;
  };
  for (const [id, dir] of [['tmUp', -1], ['tmDown', 1]]) {
    const b = $(id); let timer = null;
    const stop = () => { clearTimeout(timer); clearInterval(timer); timer = null; b.classList.remove('held'); };
    on(b, 'pointerdown', (e) => {
      if (b.disabled) return; e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('held');
      stepDay(dir);
      timer = setTimeout(() => { timer = setInterval(() => { if (!stepDay(dir)) stop(); }, dir > 0 ? 420 : 150); }, 350);
    });
    on(b, 'pointerup', stop); on(b, 'pointercancel', stop);
    on(b, 'click', (e) => { if (e.detail === 0) stepDay(dir); });   // keyboard Enter/Space on the button
    off.push(stop);
  }
  on($('tmNow'), 'click', () => { if (tDay !== null) setDay(null); });

  // ---- ⏮ start / ▶ replay: back to the first day (fast), then forward to now in one sweep; press again to stop
  const setReplayBtn = () => { const b = $('tmReplay'); b.classList.toggle('on', !!replay); b.innerHTML = replay ? REPLAY.stop : REPLAY.play; };
  const stopReplay = () => { replay = null; setReplayBtn(); };
  setReplayBtn();
  on($('tmStart'), 'click', () => { stopReplay(); setDay(DAYS[0]); });
  function startReplay() {
    if (!DAYS.length) return;
    if (replay) {   // stop: stay on the day the sweep has reached
      stopReplay();
      const d = Math.floor((o.motion.tCut - 1 + 7 * 3600) / 86400), k = DAYS.findLastIndex((x) => x <= d);
      setDay(k >= 0 && k < DAYS.length - 1 ? DAYS[k] : null);
      return;
    }
    replay = 'back'; setReplayBtn();
    if (tDay === DAYS[0] && !o.motion.moving) { replay = 'play'; setDay(null); return; }
    setDay(DAYS[0]);
  }
  on($('tmReplay'), 'click', startReplay);
  for (const id of ['tmUp', 'tmDown', 'tmTrack', 'tmNow']) on($(id), 'pointerdown', () => { if (replay) stopReplay(); });
  on(window, 'keydown', (e) => {
    if (!track.isConnected || e.metaKey || e.ctrlKey || e.target.closest?.('input,textarea,[contenteditable]')) return;
    if ($('panel')?.matches(':hover, :focus-within')) return;   // ↑ ↓ over the open panel scroll it, not the days
    if (e.key === 'r' || e.key === 'R') startReplay();
    else if (e.key === 'ArrowUp') { e.preventDefault(); stepDay(-1); }
    else if (e.key === 'ArrowDown' && tDay !== null) { e.preventDefault(); stepDay(1); }
    else if (e.key === 'Escape' && tDay !== null && !$('panel')?.classList.contains('open')) setDay(null);   // an open popup takes Esc first
  });
  const ro = new ResizeObserver(draw); ro.observe(track); off.push(() => ro.disconnect());

  return {
    setDay, draw, onTime,
    get day() { return tDay; }, get replay() { return replay; },
    /** every frame: when the way back ends, play forward to now; when that ends, done */
    step() { if (!replay || o.motion.moving) return; if (replay === 'back') { replay = 'play'; setDay(null); } else stopReplay(); },
    dispose() { clearTimeout(bigTimer); for (const f of off) f(); },
  };
}
