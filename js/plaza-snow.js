// The snow mountain of the park: made of snow in the middle of summer, right behind the spot of Ski & Snowboard, with somebody going down it.
import * as THREE from '../vendor/three.module.js';
import { mergeColored } from './scene-util.js';

export const HILL = { far: 13, r: 10.5, h: 10 }; // metres from the spot to its middle, how wide and how high
/** Where it stands for this park, or null. */
export const hillOf = (spots) => { const s = spots.find((q) => q.id === 'snow'); if (!s) return null; const L = Math.hypot(s.x, s.z); return { x: s.x + s.x / L * HILL.far, z: s.z + s.z / L * HILL.far, turn: Math.atan2(-s.x, -s.z) }; }; // straight behind it, seen from the middle of the park
const high = (q) => HILL.h * Math.max(0, 1 - q) ** 1.15 + (q < 1 ? 0.25 : 0);

export function buildHill(scene, spots) {
  const at = hillOf(spots); if (!at) return { update() {} };
  const g = new THREE.Group(); g.position.set(at.x, 0, at.z); g.rotation.y = at.turn; scene.add(g); // its slope looks at the fountain
  const parts = [], RINGS = 12, AROUND = 40, pos = [], col = [], idx = [], c = new THREE.Color();
  const bump = (a, q) => (Math.sin(a * 5 + 1) * 0.5 + Math.sin(a * 3) * 0.6) * q * (1 - q) * 2.4 * (1 - Math.max(0, Math.cos(a)) ** 6); // smooth where people ride: +z
  for (let i = 0; i <= RINGS; i++) for (let k = 0; k < AROUND; k++) { const q = i / RINGS, a = k / AROUND * Math.PI * 2, y = high(q) + bump(a, q); pos.push(Math.sin(a) * q * HILL.r, i === RINGS ? -0.1 : y, Math.cos(a) * q * HILL.r); const ride = Math.cos(a) > 0.86; c.set(ride ? '#ffffff' : (k + i) % 5 ? '#eaf0ff' : '#d9e2fb'); col.push(c.r, c.g, c.b); }
  for (let i = 0; i < RINGS; i++) for (let k = 0; k < AROUND; k++) { const n = (k + 1) % AROUND, a = i * AROUND + k, b = i * AROUND + n; idx.push(a, a + AROUND, b, b, a + AROUND, b + AROUND); }
  const snow = new THREE.BufferGeometry(); snow.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); snow.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); snow.setIndex(idx); snow.computeVertexNormals();
  const paint = new THREE.MeshLambertMaterial({ vertexColors: true }), hill = new THREE.Mesh(snow, paint); hill.castShadow = hill.receiveShadow = true; g.add(hill);
  const y = (x, z) => high(Math.min(1, Math.hypot(x, z) / HILL.r));
  const pine = (x, z, k) => { const h = y(x, z); parts.push([new THREE.CylinderGeometry(0.14 * k, 0.18 * k, 0.9 * k, 6).translate(x, h + 0.3 * k, z), '#7a4a3a']); for (let i = 0; i < 3; i++) parts.push([new THREE.ConeGeometry((1.05 - i * 0.27) * k, 1.15 * k, 8).translate(x, h + (1 + i * 0.7) * k, z), i % 2 ? '#2aa79c' : '#1f8f8a'], [new THREE.ConeGeometry((0.62 - i * 0.16) * k, 0.55 * k, 8).translate(x, h + (1.34 + i * 0.7) * k, z), '#ffffff']); };
  for (const [x, z, k] of [[-5.2, 2.4, 1.1], [5.4, 2, 1.2], [-6.6, -1.5, 1.3], [6.8, -1.8, 1], [-3.8, 4.8, 0.8], [4.2, 5, 0.85]]) pine(x, z, k);
  for (const [x, z, color] of [[-1.1, 3.1, '#ff5c9e'], [1.2, 5.2, '#2fb4c4'], [-0.9, 7.4, '#ff5c9e']]) for (const s of [-1, 1]) { const h = y(x + s * 0.75, z); parts.push([new THREE.CylinderGeometry(0.05, 0.05, 1.3, 6).translate(x + s * 0.75, h + 0.6, z), '#ffffff'], [new THREE.SphereGeometry(0.13, 10, 8).translate(x + s * 0.75, h + 1.3, z), color]); }
  parts.push([new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8).translate(0, high(0) + 1.1, 0), '#ffffff'], [new THREE.BoxGeometry(1.3, 0.75, 0.05).translate(0.68, high(0) + 2, 0), '#ff5c9e']);
  const more = new THREE.Mesh(mergeColored(parts), paint); more.castShadow = true; g.add(more);
  // one small rider, down and down again
  const ball = (r, h, color) => [new THREE.SphereGeometry(r, 12, 9).translate(0, h, 0), color], rider = new THREE.Mesh(mergeColored([[new THREE.BoxGeometry(0.3, 0.06, 1.3).translate(0, 0.04, 0), '#ffd23f'], [new THREE.CapsuleGeometry(0.23, 0.4, 4, 10).translate(0, 0.55, 0), '#ff5c9e'], ball(0.23, 1.12, '#f0c08d'), ball(0.24, 1.2, '#5b3fb0')]), paint); g.add(rider);
  return { update(t) { const u = (t % 7) / 6; rider.visible = u < 1; const q = Math.min(1, u) ** 1.6, z = 0.6 + q * (HILL.r - 0.9), x = Math.sin(q * 11) * 1.15 * Math.min(1, u * 4), h = y(x, z); rider.position.set(x, h, z); rider.rotation.set(Math.atan2(y(x, z) - y(x, z + 0.4), 0.4), Math.cos(q * 11) * 0.7, -Math.cos(q * 11) * 0.25, 'YXZ'); } };
}
