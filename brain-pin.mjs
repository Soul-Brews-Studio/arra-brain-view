// brain-pin.mjs: what follows one point around the screen (Nat 2026-12-08).
// - the hover halo: "when I hover a point it should light up". A soft glow in the point's own colour and a white core,
//   breathing a little, eased in and out; drawn over everything, added as light.
// - the pinned panel: "where the mouse clicks, the box pops up to the right of it, close by". The panel sits beside
//   the open file's point and goes with it while the camera flies there and while the brain turns.
// - the camera fly: a click eases the aim and the camera's offset to the file, pulling back a little on long hops.

const FLY = 1200;

export function createHalo(THREE, { scene, pts, base, xyz }) {
  const layers = [{ scale: 7, mix: 0.15, alpha: 0.75 }, { scale: 2.6, mix: 0.75, alpha: 0.95 }].map((l) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
    const mat = new THREE.PointsMaterial({ size: 1, map: pts.material.map, transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending });
    const obj = new THREE.Points(geo, mat);
    obj.frustumCulled = false; obj.renderOrder = 3; obj.visible = false; scene.add(obj);
    return { ...l, geo, mat, obj };
  });
  const white = new THREE.Color(1, 1, 1);
  let at = -1, shown = 0;
  return {
    /** Light point i, or -1 to let the glow fade out. */
    at(i) {
      if (i === at) return;
      at = i;
      if (i < 0) return;
      for (const l of layers) {
        l.mat.color.setRGB(base[i * 3], base[i * 3 + 1], base[i * 3 + 2]).multiplyScalar(2.2).lerp(white, l.mix);
        l.geo.attributes.position.array.set([xyz[i * 3], xyz[i * 3 + 1], xyz[i * 3 + 2]]);
        l.geo.attributes.position.needsUpdate = true;
      }
    },
    step(now) {
      shown += ((at >= 0 ? 1 : 0) - shown) * 0.22;
      const breathe = 1 + 0.08 * Math.sin(now / 170);
      for (const l of layers) {
        l.obj.visible = shown > 0.01;
        l.mat.opacity = l.alpha * shown;
        l.mat.size = pts.material.size * l.scale * breathe;
        if (at >= 0) { l.geo.attributes.position.array.set([xyz[at * 3], xyz[at * 3 + 1], xyz[at * 3 + 2]]); l.geo.attributes.position.needsUpdate = true; }
      }
    },
    dispose() { for (const l of layers) { scene.remove(l.obj); l.geo.dispose(); l.mat.dispose(); } },
  };
}

/** The panel beside point i: right of it when there is room left of the time column, else left of it. */
export function pinPanel(THREE, { panel, el, camera, xyz }) {
  const v = new THREE.Vector3();
  let at = -1;
  return {
    to(i) {
      at = i;
      panel.classList.toggle('pinned', i >= 0);
      if (i < 0) { panel.style.left = ''; panel.style.top = ''; }
      else this.step();
    },
    step() {
      if (at < 0) return;
      camera.updateMatrixWorld();
      v.set(xyz[at * 3], xyz[at * 3 + 1], xyz[at * 3 + 2]).project(camera);
      if (v.z > 1) return;   // behind the camera: stay where it was
      const W = el.clientWidth, H = el.clientHeight, x = ((v.x + 1) / 2) * W, y = ((1 - v.y) / 2) * H;
      const w = panel.offsetWidth, h = panel.offsetHeight, room = W - 168;   // 168: the time column and its gap
      const left = x + 22 + w <= room ? x + 22 : Math.max(16, x - 22 - w);
      const top = Math.min(Math.max(16, y - 28), Math.max(16, H - 16 - h));
      panel.style.left = `${Math.round(left)}px`; panel.style.top = `${Math.round(top)}px`;
    },
  };
}

/** The camera's flight to a point; any drag or wheel calls stop(). */
export function createFly(THREE, camera, target) {
  let fly = null;
  return {
    to(b, ob, jump) {
      if (jump) { fly = null; target.copy(b); camera.position.copy(b).add(ob); camera.lookAt(target); return; }
      fly = { t0: performance.now(), a: target.clone(), b, oa: camera.position.clone().sub(target), ob, lift: Math.min(0.6, target.distanceTo(b) / 250) };
    },
    stop() { fly = null; },
    step(now) {
      if (!fly) return;
      const u = Math.min(1, (now - fly.t0) / FLY), e = u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
      target.lerpVectors(fly.a, fly.b, e);
      camera.position.lerpVectors(fly.oa, fly.ob, e).multiplyScalar(1 + fly.lift * Math.sin(Math.PI * e)).add(target);
      camera.lookAt(target);
      if (u >= 1) fly = null;
    },
  };
}
