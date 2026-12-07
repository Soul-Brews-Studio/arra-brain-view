// brain-data.mjs: arra's knowledge as a brain. One point per file (source_file) of GET /api/map3d, given a day, a
// place and a colour. The colours and the time maths are maw brain's lib/brain.html (nat-build-with-oracle/maw-atlas,
// MIT); the place is new: map3d's own x/y/z is a golden spiral by row, so it says nothing about meaning. Here a file
// sits with its project, in the cluster of its first concept, pulled along the links it shares with other files.
export const DAY = 86400;
export const dayLabel = (d) => new Date(d * 86400000).toISOString().slice(0, 10);
export const cutOf = (d) => (d + 1) * DAY - 7 * 3600;   // end of Bangkok day d, unix seconds
export const short = (p) => String(p || 'unknown').split('/').pop();
const bkkDay = (unixS) => Math.floor((unixS + 7 * 3600) / DAY);
const clean = (cs) => (Array.isArray(cs) ? cs.filter((c) => typeof c === 'string' && c.length > 2 && !c.includes('/')).slice(0, 6) : []);

export async function loadBrain(api, signal, host) {
  // the host sends the data in when it can (host.data, shared and cached across plugins); fetch is the fallback
  let body;
  if (host?.data) body = await host.data('map3d');
  else {
    const res = await fetch(api('/api/map3d'), { signal });
    if (!res.ok) throw new Error(`GET /api/map3d: HTTP ${res.status}`);
    body = await res.json();
  }
  const docs = Array.isArray(body?.documents) ? body.documents : [];
  return { total: Number(body?.total) || docs.length, chunks: docs.length, at: String(body?.pca_info?.computed_at ?? '').slice(0, 10), files: filesOf(docs) };
}

// A file's day: the date in its name (most vault files are dated), else when it was indexed (Bangkok day).
function filesOf(docs) {
  const by = new Map();
  for (const d of docs) {
    const key = d.source_file || d.id;
    let f = by.get(key);
    if (!f) {
      f = { file: key, id: d.id, title: d.title || key.split('/').pop(), project: d.project || 'unknown', concepts: clean(d.concepts), chunks: 0, created: Date.parse(d.created_at ?? '') || 0 };
      by.set(key, f);
    }
    f.chunks++;
  }
  const files = [...by.values()];
  let first = Infinity;
  for (const f of files) {
    const m = /(20\d\d-\d\d-\d\d)/.exec(f.file);
    f.day = m ? Math.floor(Date.parse(`${m[1]}T00:00:00Z`) / 86400000) : f.created ? bkkDay(f.created / 1000) : -1;
    if (f.day >= 0) first = Math.min(first, f.day);
  }
  for (const f of files) if (f.day < 0) f.day = Number.isFinite(first) ? first : 0;
  files.sort((a, b) => a.day - b.day || a.created - b.created || (a.file < b.file ? -1 : 1));
  // one day's files spread over its hours, so a sweep runs through a busy day instead of jumping it
  for (let i = 0; i < files.length;) {
    let j = i;
    while (j < files.length && files[j].day === files[i].day) j++;
    for (let k = i; k < j; k++) files[k].t0 = files[k].day * DAY - 7 * 3600 + Math.floor(((k - i + 0.5) / (j - i)) * (DAY - 60));
    i = j;
  }
  return files;
}

/** The time index brain.html builds from t0.u32: per-file start, Bangkok day, days with files, files per day. */
export function timeline(files) {
  const N = files.length, t0 = Float64Array.from(files, (f) => f.t0), dayIdx = Uint32Array.from(files, (f) => f.day);
  const dayCount = new Map();
  for (let i = 0; i < N; i++) dayCount.set(dayIdx[i], (dayCount.get(dayIdx[i]) || 0) + 1);
  const DAYS = [...dayCount.keys()].sort((a, b) => a - b);
  const sortedT0 = Float64Array.from(t0).sort();
  const ORDER = Uint32Array.from({ length: N }, (_, i) => i).sort((a, b) => t0[a] - t0[b]);
  return { t0, dayIdx, dayCount, DAYS, sortedT0, ORDER, T_END: cutOf(DAYS[DAYS.length - 1] ?? 0) };
}

/** Each file links to the newest earlier file sharing one of its first two concepts: one chain per concept. */
export function conceptLinks(files) {
  const last = new Map(), seen = new Set(), pairs = [];
  files.forEach((f, i) => {
    for (const c of f.concepts.slice(0, 2)) {
      const j = last.get(c);
      if (j !== undefined && !seen.has(j * files.length + i)) { seen.add(j * files.length + i); pairs.push(j, i); }
      last.set(c, i);
    }
  });
  return pairs;
}

// ---- colour modes, as brain.html: project (rooms there) and concept (topics there) by golden-ratio hue, the largest
// 18 coloured and the rest one quiet colour; month from blue (old) to red (new)
export function buildMode(THREE, mode, files) {
  const OTHER = new THREE.Color(0x4a5470), N = files.length, keys = new Int32Array(N).fill(-1);
  if (mode === 'month') {
    const months = [...new Set(files.map((f) => dayLabel(f.day).slice(0, 7)))].sort();
    const at = new Map(months.map((m, k) => [m, k])), n = months.map(() => 0);
    files.forEach((f, i) => { keys[i] = at.get(dayLabel(f.day).slice(0, 7)); n[keys[i]]++; });
    const hue = (k) => new THREE.Color().setHSL(0.66 - 0.66 * (k / Math.max(1, months.length - 1)), 0.7, 0.6);
    return { title: 'Month', keys, entries: months.map((m, k) => ({ key: k, label: m, n: n[k], color: hue(k) })).reverse() };
  }
  const name = mode === 'concept' ? (f) => f.concepts[0] ?? '' : (f) => f.project;
  const count = new Map();
  for (const f of files) { const k = name(f); if (k) count.set(k, (count.get(k) || 0) + 1); }
  const top = [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 18);
  const at = new Map(top.map(([k], h) => [k, h]));
  files.forEach((f, i) => { keys[i] = at.get(name(f)) ?? -1; });
  const [s, l] = mode === 'concept' ? [0.7, 0.6] : [0.65, 0.62];
  const entries = top.map(([k, n], h) => ({ key: h, label: mode === 'concept' ? k : short(k), n, color: new THREE.Color().setHSL((h * 0.618 + 0.08) % 1, s, l) }));
  const rest = N - entries.reduce((sum, e) => sum + e.n, 0), more = count.size - top.length;
  if (rest) entries.push({ key: -1, label: mode === 'concept' ? `other concepts (${more.toLocaleString()})` : `other projects (${more})`, n: rest, color: OTHER });
  const title = mode === 'concept' ? 'Concepts (largest 18) · first of each file' : count.size > 18 ? 'Projects (largest 18)' : 'Projects';
  return { title, keys, entries };
}
