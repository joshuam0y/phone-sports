// The shapes of the newer kart items, and what hangs over a kart in the other games: a flamingo, three ducks, bubble gum and a fishing line. One draw each, and only while somebody has one.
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

/** A heart for the words on the screen, in a box of 32 by 30. */
export const HEART = '<path d="M16 28C6 21 2 15 2 9.5A7.5 7.5 0 0 1 16 6a7.5 7.5 0 0 1 14 3.5C30 15 26 21 16 28z" fill="#ff5f9e" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>';
const heart = () => { const s = new THREE.Shape(); s.moveTo(0, -0.95); s.bezierCurveTo(-0.7, -0.45, -1.05, 0, -1.05, 0.4); s.bezierCurveTo(-1.05, 1.02, -0.2, 1.1, 0, 0.5); s.bezierCurveTo(0.2, 1.1, 1.05, 1.02, 1.05, 0.4); s.bezierCurveTo(1.05, 0, 0.7, -0.45, 0, -0.95); return new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelSize: 0.14, bevelThickness: 0.16, bevelSegments: 3, curveSegments: 8 }).translate(0, 0, -0.11); };

/** Hearts over every kart, turned to the camera of the pane that is drawn now. gone: karts that are hidden there. */
export function headShapes(scene) {
  const m = new THREE.InstancedMesh(heart(), new THREE.MeshPhongMaterial({ color: 0xff5f9e, emissive: 0x7a1f48, specular: 0xffffff, shininess: 70 }), 36), o = new THREE.Object3D(); m.frustumCulled = false; m.count = 0; scene.add(m);
  return { show(cast, K, gone, camera, time, size) {
    m.count = 0;
    for (const c of cast) {
      const k = c.was, n = k ? Math.min(3, k[K.hearts] || 0) : 0; if (!n || gone.has(c.i) || !c.g.visible) continue;
      const far = Math.min(3, Math.max(1, Math.hypot(c.x - camera.position.x, c.z - camera.position.z) / 18)), yaw = Math.atan2(camera.position.x - c.x, camera.position.z - c.z), wide = 0.5 * far;
      for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * wide; o.position.set(c.x + Math.cos(yaw) * x, c.y + 2.5 * size * c.size + far * 0.2 + Math.sin(time * 3 + i) * 0.05, c.z - Math.sin(yaw) * x); o.rotation.set(0, yaw, 0); o.scale.setScalar(0.19 * far); o.updateMatrix(); m.setMatrixAt(m.count++, o.matrix); }
    }
    m.visible = m.count > 0; if (m.count) m.instanceMatrix.needsUpdate = true;
  } };
}

/** The ghost of a time trial: a see-through kart with a round friend in it. Every pane shows its own. */
export function ghostKart(scene, size) {
  const parts = [[ball(0.62, 0, 0.5, -0.3, 1.05, 0.6, 1.3), '#a8f4ee'], [ball(0.55, 0, 0.45, 0.65, 1, 0.55, 1.3), '#a8f4ee'], [ball(0.44, 0, 1.0, -0.3, 1, 1.1, 1), '#ffffff'], [ball(0.4, 0, 1.55, -0.28), '#ffffff'], [ball(0.07, -0.15, 1.62, 0.07), '#7a5cd0'], [ball(0.07, 0.15, 1.62, 0.07), '#7a5cd0'],
    ...[-1, 1].flatMap((k) => [0.75, -0.75].map((z) => [at(new THREE.TorusGeometry(0.26, 0.13, 8, 16).rotateY(Math.PI / 2), k * 0.78, 0.36, z), '#d9ccff']))];
  const m = new THREE.Mesh(mergeColored(parts, false), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x3f6f78, transparent: true, opacity: 0.62 })); m.visible = false; m.renderOrder = 5; m.scale.setScalar(size); scene.add(m);
  return { show(row, time) { m.visible = Boolean(row?.[4]); if (m.visible) { m.position.set(row[0], row[1] + 0.12 + Math.sin(time * 4) * 0.06, row[2]); m.rotation.y = Math.PI - row[3]; } } };
}

/** A balloon in the colour of the team over every kart. */
export function teamShapes(scene, teams) {
  const shape = mergeColored([[ball(1, 0, 0, 0, 0.86, 1, 0.86, 16, 12), '#ffffff'], [cone(0.18, 0.24, 0, -1.06, 0), '#ffffff'], [at(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 5), 0, -1.9, 0), '#ffffff']], false);
  const m = new THREE.InstancedMesh(shape, new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0xffffff, shininess: 80, emissive: 0x222222 }), 12), o = new THREE.Object3D(), colors = teams.map((t) => new THREE.Color(t?.color ?? '#ffffff')); m.frustumCulled = false; m.count = 0; scene.add(m);
  return { show(cast, K, gone, time, size) {
    m.count = 0;
    for (const c of cast) {
      const t = c.was?.[K.team]; if (!t || !colors[t] || gone.has(c.i) || !c.g.visible || m.count > 11) continue; const s = size * c.size;
      o.position.set(c.x - Math.cos(c.yaw) * 0.62 * s, c.y + (c.lift ?? 0) + 2.55 * s + Math.sin(time * 3 + c.i) * 0.06, c.z - Math.sin(c.yaw) * 0.62 * s); o.rotation.set(0, 0, Math.sin(time * 2.4 + c.i) * 0.1); o.scale.setScalar(0.42); o.updateMatrix(); m.setMatrixAt(m.count, o.matrix); m.setColorAt(m.count++, colors[t]);
    }
    m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  } };
}
