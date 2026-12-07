// brain-story.mjs: the story line, a project's or a concept's files from old to new (blue to red). It drew every file
// of the story as one hard polyline: 5,733 points for timekeeper-oracle, a hairball over the whole cloud, drawn even
// while the time machine had hidden the points (Nat 2026-12-08: "the lines look stiff, make them smooth and soft").
// Now: only files that exist at the time machine's day, only the stretch around the open file (WINDOW each side), a
// centripetal Catmull-Rom curve through them, fading out with distance from the open file, added as light.
const WINDOW = 40, SAMPLES = 10;

/** o: { xyz, ids (story order, old first), centre (open file or -1), exists(i) }. A THREE.Line, or null. */
export function storyLine(THREE, { xyz, ids, centre, exists }) {
  const live = ids.filter(exists);
  if (live.length < 2) return null;
  let c = live.indexOf(centre);
  if (c < 0) c = live.length - 1;
  const lo = Math.max(0, c - WINDOW), part = live.slice(lo, Math.min(live.length, c + WINDOW + 1));
  if (part.length < 2) return null;
  const curve = new THREE.CatmullRomCurve3(part.map((i) => new THREE.Vector3(xyz[i * 3], xyz[i * 3 + 1], xyz[i * 3 + 2])), false, 'centripetal');
  const pts = curve.getPoints((part.length - 1) * SAMPLES), n = pts.length;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 4), hue = new THREE.Color();
  for (let k = 0; k < n; k++) {
    const s = lo + k / SAMPLES, far = Math.abs(s - c) / WINDOW;   // story position, and how far from the open file
    hue.setHSL(0.62 - 0.62 * (s / (live.length - 1)), 0.85, 0.62);
    pos.set([pts[k].x, pts[k].y, pts[k].z], k * 3);
    col.set([hue.r, hue.g, hue.b, 0.9 * Math.max(0, 1 - far) ** 1.6], k * 4);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 4));   // RGBA: three reads the alpha per vertex
  return new THREE.Line(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
}

/** Links fade out as they come near the camera: zoomed in on a file, the lines that crossed the lens were the hard ones. */
export function softenNear(material) {
  material.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vDepth;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n\tvDepth = -mvPosition.z;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vDepth;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n\tdiffuseColor.a *= smoothstep(6.0, 60.0, vDepth);');
  };
  material.needsUpdate = true;
  return material;
}
