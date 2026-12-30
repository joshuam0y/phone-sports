// The shapes of the newer kart items: a flamingo, three ducks, bubble gum and a fishing line. One draw each, and only while somebody has one.
import { THREE, at, mergeColored } from './baseball-kit.js';

const TAU = Math.PI * 2, ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, a = 14, b = 10) => at(new THREE.SphereGeometry(r, a, b).scale(sx, sy, sz), x, y, z);
const tube = (points, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 14, r, 7);
const cone = (r, h, x, y, z, rx = 0) => at(new THREE.ConeGeometry(r, h, 10), x, y, z, rx, 0, 0);

/** Looks along +z, like the karts. Its feet hold the seat of the kart. */
const flamingo = () => mergeColored([
  [ball(0.62, 0, 0.55, -0.1, 0.8, 0.72, 1.25), '#ff7fb2'], [cone(0.3, 0.8, 0, 0.72, -1.02, -1.9), '#ffb3d1'],
  [tube([[0, 0.7, 0.5], [0, 1.0, 1.0], [0, 1.45, 0.75], [0, 1.85, 0.95]], 0.12), '#ff7fb2'], [ball(0.24, 0, 1.9, 1.02), '#ff7fb2'], [cone(0.11, 0.42, 0, 1.82, 1.34, 1.9), '#ffffff'],
  ...[-1, 1].flatMap((k) => [[ball(0.62, k * 0.98, 0.78, -0.12, 1.15, 0.16, 0.72).rotateZ(k * 0.12), '#ffb3d1'], [ball(0.05, k * 0.19, 1.97, 1.14), '#2b2f3a'], [tube([[k * 0.2, 0.2, -0.1], [k * 0.34, -0.25, -0.05], [k * 0.34, -0.7, -0.15]], 0.05), '#e8568f']]),
], false);
const duck = () => mergeColored([[ball(0.3, 0, 0.16, 0, 0.9, 0.7, 1.15), '#ffd84a'], [ball(0.2, 0, 0.46, 0.2), '#ffd84a'], [ball(0.1, 0, 0.44, 0.42, 1.1, 0.5, 1.2), '#ff8f5a'], [cone(0.13, 0.25, 0, 0.3, -0.34, -0.9), '#ffd84a'], [ball(0.035, -0.12, 0.53, 0.35), '#2b2f3a'], [ball(0.035, 0.12, 0.53, 0.35), '#2b2f3a']], false);
const puddle = () => mergeColored([[ball(1, 0, 0.04, 0, 1, 0.12, 1, 20, 8), '#e0489a'], [ball(0.42, 0.1, 0.18, 0, 1, 0.8, 1), '#ff8ac6'], [ball(0.26, -0.46, 0.12, 0.3, 1, 0.8, 1), '#ff8ac6'], [ball(0.2, 0.52, 0.1, -0.42, 1, 0.8, 1), '#ffd3ea']], false);

export function itemShapes(scene) {
  const o = new THREE.Object3D(), a = new THREE.Vector3(), b = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  const kit = (geo, material, n) => { const m = new THREE.InstancedMesh(geo, material, n); m.count = 0; m.visible = m.frustumCulled = false; scene.add(m); return m; };
  const toy = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x777777, shininess: 50, emissive: 0x2a1622 });
  const birds = kit(flamingo(), toy, 12), ducks = kit(duck(), toy, 36), blobs = kit(puddle(), toy, 24);
  const bubbles = kit(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshPhongMaterial({ color: 0xff8ac6, emissive: 0x5a1f42, specular: 0xffffff, shininess: 120, transparent: true, opacity: 0.5, depthWrite: false }), 12); bubbles.renderOrder = 7;
  const lines = kit(new THREE.CylinderGeometry(1, 1, 1, 6).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff }), 12);
  const put = (m) => { if (m.count >= m.instanceMatrix.count) return; o.updateMatrix(); m.setMatrixAt(m.count++, o.matrix); };
  let gum = 0;
  return {
    /** Gum on the road; asked for before show(), every frame. */
    blob(x, y, z, r, w) { if (!gum++) blobs.count = 0; o.position.set(x, y + 0.03, z); o.rotation.set(0, x, 0); o.scale.set(r * (1 + w), r, r * (1 - w)); put(blobs); },
    show(cast, K, time, size) {
      if (!gum) blobs.count = 0; gum = 0;
      for (const m of [birds, ducks, bubbles, lines]) m.count = 0;
      for (const c of cast) {
        const k = c.was; if (!k) continue; const s = size * c.size;
        if (k[K.ride]) { o.position.set(c.x, c.y + (c.lift ?? 0) + 2.05 * s + Math.sin(time * 9) * 0.1, c.z); o.rotation.set(-c.pitch, Math.PI - c.yaw, Math.sin(time * 9) * 0.07, 'YXZ'); o.scale.set(1.15, 1 + Math.sin(time * 18) * 0.06, 1.15); put(birds); }
        for (let i = 0; i < (k[K.ducks] || 0); i++) { const q = time * 2.6 + i * TAU / 3 + c.i; o.position.set(c.x + Math.cos(q) * 2 * s, c.y + 0.35 + Math.abs(Math.sin(time * 6 + i)) * 0.16, c.z + Math.sin(q) * 2 * s); o.rotation.set(0, -q, 0); o.scale.setScalar(1.1); put(ducks); }
        if (k[K.gum]) { const w = Math.sin(time * 7 + c.i) * 0.05; o.position.set(c.x, c.y + (c.lift ?? 0) + 1.05 * s, c.z); o.rotation.set(0, 0, 0); o.scale.set(1.95 * s * (1 + w), 1.95 * s * (1 - w), 1.95 * s * (1 + w)); put(bubbles); }
        const q = k[K.rod] ? cast[k[K.rod] - 1] : null;
        if (q) { a.set(c.x, c.y + 1.3 * s, c.z); b.set(q.x, q.y + 0.9, q.z); const d = a.distanceTo(b); o.position.copy(a).add(b).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(Z, b.sub(a).normalize()); o.scale.set(0.05, 0.05, Math.max(0.1, d)); put(lines); }
      }
      for (const m of [birds, ducks, blobs, bubbles, lines]) { m.visible = m.count > 0; if (m.count) m.instanceMatrix.needsUpdate = true; }
    },
  };
}
