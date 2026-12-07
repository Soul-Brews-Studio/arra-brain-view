// brain-tip.mjs: the node card shown on hover (Nat 2026-12-08: "hover shows node info"). It was one line (title ·
// project · day); now it is the file's card: title, its project with the point's own colour, day, chunks, how many
// links it has in the current layout, its first concepts, and what a click does.
import { dayLabel, short } from './brain-data.mjs';
import { esc } from './brain-ui.mjs';

const degrees = new WeakMap();

/** Links of file i in a pair list [a, b, a, b, ...]; counted once per list and kept. */
export function degreeOf(pairs, n, i) {
  let d = degrees.get(pairs);
  if (!d) { d = new Uint32Array(n); for (const k of pairs) d[k]++; degrees.set(pairs, d); }
  return d[i] ?? 0;
}

const plural = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;

/** f: a file from brain-data (title, project, day, chunks, concepts); rgb: its point colour, 0..1 each. */
export function tipHTML(f, rgb, links) {
  const dot = `rgb(${rgb.map((v) => Math.round(Math.min(1, v * 1.6) * 255)).join(',')})`;
  const tags = f.concepts.slice(0, 4).map((c) => `<span>${esc(c)}</span>`).join('');
  return `<b>${esc(f.title)}</b>`
    + `<div class="tp-proj"><i style="background:${dot}"></i>${esc(short(f.project))}</div>`
    + `<div class="tp-meta">${dayLabel(f.day)} · ${plural(f.chunks, 'chunk')} · ${plural(links, 'link')}</div>`
    + (tags ? `<div class="tp-tags">${tags}</div>` : '')
    + '<div class="tp-hint">click to open</div>';
}
