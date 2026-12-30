// What lies round the park: a beach and the sea behind it, small hotels with neon, palms, and now and then a warm shower.
import * as THREE from '../vendor/three.module.js';
import { keep } from './look.js';
import { mergeColored, roundedBox } from './scene-util.js';

const PINK = '#ff5aa5', AQUA = '#39f0e2', PEACH = '#ffb46a', VIOLET = '#b98bff', CREAM = '#fff8f4';

/** One palm, a metre high: made taller by whoever plants it. */
export function palmGeometry() {
  const parts = [];
  for (let k = 0; k < 7; k++) parts.push([new THREE.CylinderGeometry(0.026 - k * 0.0015, 0.031 - k * 0.0015, 0.135, 7).translate(0.0022 * k * k, 0.065 + k * 0.123, 0), k % 2 ? '#f2a2b8' : '#e58ca6']);
  for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2, low = k % 2 ? 0.32 : 0.62; parts.push([new THREE.ConeGeometry(0.055, 0.42, 5, 3).scale(1, 1, 0.22).rotateZ(-Math.PI / 2 - low).translate(0.17, -0.1 * low, 0).rotateY(a).translate(0.08, 0.89, 0), k % 2 ? '#1fae9c' : '#38cbb0']); }
  return mergeColored(parts);
}

/** Sea, sand, hotels, boats. lights(k): 0 day, 1 night. */
export function buildShore(scene, r) {
  const set = [], neon = [];
  const slab = (w, d, x, y, z, c) => set.push([new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z), c]);
  slab(520, 22, 0, -0.02, -60, '#ffe4d8'); slab(520, 2.2, 0, 0.005, -71.6, '#fff6f4');
  const hotel = (x, z, h, w, wall, tube) => {
    set.push([roundedBox(w, h, 9, 1.6).translate(x, h / 2 - 0.5, z), wall], [roundedBox(w * 0.6, 2.2, 6, 0.8).translate(x, h + 0.3, z), CREAM], [roundedBox(0.9, h * 0.6, 1.6, 0.35).translate(x, h * 0.86, z + 4.6), CREAM]);
    for (let y = 3; y < h - 1.5; y += 3.1) { set.push([roundedBox(w + 0.5, 0.3, 9.4, 0.14).translate(x, y - 1.25, z), CREAM]); for (let a = -w / 2 + 2; a <= w / 2 - 1.9; a += 2.7) neon.push([new THREE.BoxGeometry(1.4, 1.3, 0.1).translate(x + a, y, z + 4.52), r() < 0.6 ? '#ffe2a0' : '#8fd8ee', 0.55]); }
    neon.push([new THREE.BoxGeometry(0.22, h * 0.54, 0.1).translate(x, h * 0.86, z + 5.45), tube, 0.25], [new THREE.BoxGeometry(w * 0.84, 0.2, 0.1).translate(x, h - 1.2, z + 4.6), tube, 0.25]);
  };
  const walls = ['#ffc2d4', '#bdeee9', '#ffe3cf', '#d9c8f7'], tubes = [PINK, AQUA, PEACH, VIOLET];
  [[-108, 21, 16], [-88, 15, 14], [-69, 24, 13], [-52, 14, 12], [-37, 19, 11], [-24, 12, 11], [38, 13, 12], [53, 17, 13], [70, 25, 13], [89, 14, 14], [109, 22, 16]].forEach(([x, h, w], i) => hotel(x, -60 + Math.abs(x) * 0.16 - 8, h, w, walls[i % 4], tubes[(i + 1) % 4]));
  // The one swan boat, and two sails far out.
  const swan = [[roundedBox(4.6, 0.7, 2.6, 0.3).translate(0, 0.35, 0), '#fff8f4'], [roundedBox(4.2, 0.2, 2.2, 0.1).translate(0, 0.75, 0), PINK], [new THREE.SphereGeometry(1.15, 16, 11).scale(1.15, 0.9, 0.8).translate(-1.7, 1.35, 0), '#ffffff']];
  for (let k = 0; k < 9; k++) { const a = k / 8; swan.push([new THREE.SphereGeometry(0.3 - a * 0.07, 10, 8).translate(-2.55 - Math.sin(a * 3.1) * 0.55, 1.7 + a * 1.9, 0), '#ffffff']); }
  swan.push([new THREE.SphereGeometry(0.36, 12, 9).scale(1.25, 1, 1).translate(-2.7, 3.7, 0), '#ffffff'], [new THREE.ConeGeometry(0.13, 0.5, 8).rotateZ(Math.PI / 2).translate(-3.3, 3.62, 0), '#ff9a3d']); for (const s of [-1, 1]) swan.push([new THREE.SphereGeometry(0.055, 6, 5).translate(-2.95, 3.8, s * 0.27), '#2b1b4d']);
  for (let k = 0; k < 3; k++) swan.push([roundedBox(0.4, 0.55, 2, 0.12).translate(-0.2 + k * 0.95, 1.05, 0), k % 2 ? '#9ff0e8' : '#ffc2d9']);
  const paint = new THREE.MeshLambertMaterial({ vertexColors: true }), clean = keep(new THREE.MeshLambertMaterial({ vertexColors: true }));
  const boat = new THREE.Mesh(mergeColored(swan), clean); boat.position.set(-14, 0, -82); boat.scale.setScalar(1.7); scene.add(boat);
  for (const [x, z, c] of [[30, -150, PINK], [-46, -175, '#39c8c4']]) set.push([new THREE.ConeGeometry(5, 14, 4, 1).scale(1, 1, 0.12).translate(x, 8.5, z), '#fff8f4'], [roundedBox(9, 1.6, 2.6, 0.6).translate(x, 0.6, z), c]);
  const still = new THREE.Mesh(mergeColored(set), clean); still.receiveShadow = true; scene.add(still);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 360).rotateX(-Math.PI / 2).translate(0, -0.03, -252), new THREE.MeshPhongMaterial({ color: '#25b4c4', specular: '#ffd0e4', shininess: 40 })); scene.add(sea);
  // Neon: pale by day, bright at night. The third value says how much it shows by day.
  const tubesMesh = new THREE.Mesh(mergeColored(neon.map(([g, c]) => [g, c])), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); scene.add(tubesMesh);
  let time = 0;
  return {
    paint,
    lights(k) { tubesMesh.material.color.setScalar(0.72 + k * 0.5); sea.material.color.set('#25b4c4').lerp(new THREE.Color('#2a2f86'), k * 0.8); },
    update(dt) { time += dt; boat.position.x = -14 + Math.sin(time * 0.035) * 22; boat.rotation.y = Math.cos(time * 0.035) > 0 ? Math.PI : 0; boat.position.y = Math.sin(time * 1.1) * 0.12; boat.rotation.z = Math.sin(time * 0.9) * 0.02; },
  };
}

/** A warm shower: thin bright lines. wet: 0..1. */
export function buildRain(scene, r) {
  const N = 420, m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.025, 1, 0.025), new THREE.MeshBasicMaterial({ color: '#ffe3f2', transparent: true, opacity: 0.5, depthWrite: false }), N), o = new THREE.Object3D(); m.frustumCulled = false; m.visible = false; scene.add(m);
  const drops = Array.from({ length: N }, () => [(r() - 0.5) * 80, r(), (r() - 0.5) * 60, 0.8 + r() * 0.5]);
  return (time, wet, x, z) => {
    m.visible = wet > 0.02; if (!m.visible) return; m.count = Math.round(N * Math.min(1, wet));
    for (let i = 0; i < m.count; i++) { const d = drops[i]; o.position.set(x + d[0], 18 - ((time * 1.25 * d[3] + d[1]) % 1) * 18, z + d[2]); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
    m.instanceMatrix.needsUpdate = true;
  };
}
/** When it rains: about one visit in five, for a minute and a half, a while after the start. */
export const rainAt = (seconds, luck) => { if (luck > 0.2) return 0; const t = seconds - 25 - luck * 200; return t < 0 || t > 90 ? 0 : Math.min(1, t / 6, (90 - t) / 10); };
