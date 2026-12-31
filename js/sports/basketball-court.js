// Half a court with a hoop, balls that can be put anywhere, a crowd and a scoreboard, in one of several places.
// The places are a list (PLACES, in the order of the court option in js/catalog.js): each has its floor, light, sky and surroundings.
import { THREE, Stage, Crowd, sign, text, at, box, cyl, lerp, roundedBox, rng } from './baseball-kit.js';
import { ARC, BALL, BOARD, RIM } from './basketball-shot.js';
import { choicesOf } from '../catalog.js';
import { clockText } from '../clock.js';
import { painted, withMap } from './scenery.js';
import { FONT } from '../fonts.js';

export const CORAL = '#e8653f', TEAL = '#1f8c8f', CREAM = '#fff3da', NAVY = '#28305e', GOLD = '#ffd23f';
const W = 17, D = 13.4;

/** sky: colours from top to bottom. floor: outside, inside the arc, the key, lines. build(kit) adds what stands around. */
export const PLACES = {
  sunset: { sky: [[0, '#4657b8'], [0.22, '#b868b4'], [0.42, '#ff8f7a'], [0.56, '#ffc27a'], [0.7, '#ffe6a6'], [1, '#ffe6a6']], fog: ['#ffae84', 24, 120],
    light: { sky: '#ffd9c9', ground: '#8a6a8c', ambient: 2.05, sun: '#ffd9a8', power: 2.5, from: [-9, 14, 7] }, floor: [CORAL, TEAL, '#f08a4b', CREAM], ground: '#6d5a86', stand: ['#5f4180', '#7a4f8f'], build: city },
  gym: { sky: [[0, '#5a4636'], [1, '#8a6a4c']], fog: ['#8a6a4c', 40, 160],
    light: { sky: '#fff1dc', ground: '#b98a58', ambient: 2.3, sun: '#fff6e6', power: 1.9, from: [-4, 18, 9] }, floor: ['#d9a566', '#e2b277', '#a8372f', '#fffdf3'], wood: true, ground: '#8f6a45', stand: ['#a8372f', '#c24a3e'], build: gym },
  beach: { sky: [[0, '#5a4fc8'], [0.22, '#a765d6'], [0.4, '#ff7fb6'], [0.53, '#ffb19c'], [0.62, '#ffe0b8'], [1, '#ffe0b8']], fog: ['#ffb3ae', 60, 260],
    light: { sky: '#ffe3f4', ground: '#7fd0d6', ambient: 2.25, sun: '#ffe2c4', power: 2.5, from: [-8, 15, 8] }, floor: ['#ff8fb8', '#ffd3dd', '#2cc4c4', '#fffaf5'], ground: '#ffe6d6', stand: ['#fffaf5', '#7fe0dc'], hoop: ['#ff4f9a', '#fffaf5', '#2cc4c4', '#ff8fb8'], shirts: ['#ff6fa8', '#fffaf5', '#2cc4c4', '#ffb3c6', '#b98bff', '#ffd98a', '#8fd8ee'], build: beach },
  roof: { sky: [[0, '#070b22'], [0.35, '#141a45'], [0.55, '#2c2a6b'], [0.75, '#4b3a86'], [1, '#4b3a86']], fog: ['#1c1c4a', 30, 150],
    light: { sky: '#a9b4ff', ground: '#4a3a7a', ambient: 1.75, sun: '#dfe6ff', power: 2.4, from: [5, 16, 9] }, floor: ['#23264f', '#3b2f7d', '#16182f', '#37f0e0'], ground: '#2b2d4a', stand: ['#2c3060', '#3b4180'], build: roof },
  pool: { sky: [[0, '#38b6e0'], [0.3, '#7fdcee'], [0.5, '#c9f4f4'], [0.62, '#ffe6ee'], [1, '#ffe6ee']], fog: ['#dff4f6', 70, 280],
    light: { sky: '#f4fcff', ground: '#f3b9c8', ambient: 2.2, sun: '#fff6e2', power: 2.4, from: [-6, 17, 9] }, floor: ['#4fd0cc', '#8fe6de', '#ff7fb0', '#ffffff'], ground: '#ffe9ee', stand: ['#ffffff', '#ffb3cc'], hoop: ['#ff4f9a', '#fffaf5', '#ffffff', '#ff8fb8'], shirts: ['#ff6fa8', '#fffaf5', '#ffb37a', '#b98bff', '#ffe08a', '#3f8fe0'], build: pool },
};
const IDS = choicesOf('basketball', 'court').map((c) => c.id);

/** Windows, lamps and signs shine by themselves; the rest is lit. Everything of a place is two or three meshes. */
function skyline(kit, rows, light) {
  const { r, lit, set } = kit;
  for (const [z, n, color, tall, base = 0] of rows) for (let i = 0; i < n; i++) {
    const w = 3.4 + r() * 4, h = tall * (0.45 + r() * 0.75), x = (i - n / 2 + r() * 0.6) * (z > -30 ? 4.6 : 6);
    set.push([box(w, h, 4, x, base + h / 2 - 1, z), color]); if (r() < 0.4) set.push([box(w * 0.35, 1.6, 2, x, base + h - 0.4, z), color]);
    for (let a = 0.7; a < w - 0.6; a += 1.05) for (let b = 1.6; b < h - 1.6; b += 1.5) if (r() < 0.42) lit.push([box(0.5, 0.7, 0.06, x - w / 2 + a, base + b, z + 2.03), light[Math.floor(r() * light.length)]]);
  }
}
function fence(kit, color) {
  const { set, group } = kit; for (let x = -10; x <= 10; x += 2.5) set.push([cyl(0.06, 0.06, 3.6, x, 1.8, -4.6, 8), color]); for (const y of [0.15, 1.8, 3.55]) set.push([box(20, 0.07, 0.07, 0, y, -4.6), color]);
  const wire = painted(64, 64, (g) => { g.strokeStyle = `${color}b0`; g.lineWidth = 4; for (const s of [-64, 0, 64]) { g.beginPath(); g.moveTo(s, 0); g.lineTo(s + 64, 64); g.moveTo(s + 64, 0); g.lineTo(s, 64); g.stroke(); } });
  wire.wrapS = wire.wrapT = THREE.RepeatWrapping; wire.repeat.set(60, 10.5);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(20, 3.5), withMap(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), wire)); m.position.set(0, 1.8, -4.6); group.add(m);
}
function lamps(kit, color, glow) {
  const { set, lit, beams } = kit;
  for (const s of [-1, 1]) for (const z of [-3, 8.5]) { set.push([cyl(0.09, 0.12, 6.4, s * 8.7, 3.2, z, 10), color], [at(roundedBox(1.3, 0.35, 0.5, 0.1), s * 8.3, 6.4, z), color]); lit.push([box(1.1, 0.06, 0.4, s * 8.3, 6.2, z), glow]); beams.push([at(new THREE.ConeGeometry(2.3, 6.1, 20, 1, true), s * 7.7, 3.12, z), glow]); }
}
function disc(kit, x, y, z, size, stops) {
  const map = painted(256, 256, (g) => { const k = g.createRadialGradient(128, 128, 20, 128, 128, 128); stops.forEach(([a, c]) => k.addColorStop(a, c)); g.fillStyle = k; g.fillRect(0, 0, 256, 256); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), withMap(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false }), map)); m.position.set(x, y, z); m.renderOrder = -20; kit.group.add(m);
}
function tree(set, x, z, q, a, b) { set.push([cyl(0.14 * q, 0.2 * q, 1.9 * q, x, 0.95 * q, z, 8), '#6b4a3a'], [at(new THREE.IcosahedronGeometry(1.25 * q, 1), x, 2.7 * q, z), a], [at(new THREE.IcosahedronGeometry(0.85 * q, 1), x + 0.7 * q, 3.3 * q, z + 0.2), b]); }

function city(kit) {
  const { set, lit } = kit; skyline(kit, [[-62, 26, '#c07fae', 19], [-42, 22, '#9a68a8', 11.5], [-26, 17, '#6d5596', 6]], ['#ffd98a', '#ffd98a', '#ffb06b']);
  disc(kit, -15, 17, -84, 74, [[0, '#fffbe0'], [0.2, '#ffeeb0'], [0.23, '#ffd98aa0'], [1, '#ffb06a00']]); fence(kit, '#3a3f70'); lamps(kit, NAVY, '#ffe9b8');
  for (const s of [-1, 1]) for (const [x, z, q] of [[7.6, -6.4, 1], [10.4, -7.2, 1.3], [4.4, -7.4, 0.9]]) tree(set, s * x, z, q, '#3e8f6c', '#4fa77a');
  for (let i = 0; i < 16; i++) { const y = (u) => 5.2 - Math.sin(u * Math.PI) * 1.1, u = i / 16, u2 = (i + 1) / 16, x = lerp(-8.3, 8.3, u), x2 = lerp(-8.3, 8.3, u2); set.push([at(new THREE.BoxGeometry(Math.hypot(x2 - x, y(u2) - y(u)) + 0.02, 0.02, 0.02).rotateZ(Math.atan2(y(u2) - y(u), x2 - x)), (x + x2) / 2, (y(u) + y(u2)) / 2, -4), NAVY]); if (i % 2) lit.push([at(new THREE.SphereGeometry(0.13, 10, 8), x, y(u) - 0.17, -4), [GOLD, '#ff8fb0', '#7fe3d4'][i % 3]]); }
}
function gym(kit) {
  const { set, lit, r } = kit;
  set.push([box(44, 13, 0.4, 0, 6.2, -9), '#b9794e'], [box(44, 3, 0.5, 0, 1.4, -8.85), '#7d2a24'], [box(44, 0.2, 0.55, 0, 2.95, -8.8), CREAM]); for (const s of [-1, 1]) set.push([box(0.4, 13, 34, s * 17, 6.2, 6), '#a96c44'], [box(0.5, 3, 34, s * 16.9, 1.4, 6), '#7d2a24']);
  for (let i = -4; i <= 4; i++) set.push([box(0.35, 0.8, 34, i * 4, 11.6, 6), '#6b4a34']); for (let z = -6; z < 20; z += 5) set.push([box(36, 0.35, 0.35, 0, 11.2, z), '#5a3d2b']);
  for (let i = 0; i < 6; i++) { const x = -15 + i * 6; lit.push([box(3.6, 2.4, 0.1, x, 8.6, -8.75), '#fff3cf']); for (const k of [-0.9, 0, 0.9]) set.push([box(0.1, 2.5, 0.14, x + k, 8.6, -8.68), '#5a3d2b']); set.push([box(3.8, 0.12, 0.14, x, 8.6, -8.68), '#5a3d2b']); }
  for (let i = 0; i < 7; i++) { const x = -13.5 + i * 4.5; set.push([box(1.5, 2.1, 0.06, x, 5.2, -8.7), ['#28305e', '#a8372f', '#1f7a5a', '#d08a1e'][i % 4]], [box(1.1, 0.14, 0.08, x, 5.7, -8.68), CREAM], [box(0.8, 0.14, 0.08, x, 5.35, -8.68), CREAM]); }
  for (const z of [0, 6, 12]) for (const x of [-9, 0, 9]) { set.push([cyl(0.03, 0.03, 1.4, x, 10.5, z, 6), '#3a2a20'], [cyl(0.25, 0.75, 0.5, x, 9.7, z, 14), '#2f3a36']); lit.push([cyl(0.7, 0.7, 0.04, x, 9.44, z, 14), '#fffbe6']); }
  for (let i = 0; i < 3; i++) set.push([at(new THREE.SphereGeometry(BALL, 12, 8), 6.6 + i * 0.3, 0.12, -3 - r() * 0.8), '#ee7a2e']);
}
/** A summer evening by the sea: no brown and no grey anywhere, only pink, turquoise, cream and violet. */
function beach(kit) {
  const { set, lit } = kit;
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(420, 170).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#25a9c0' })); sea.position.set(0, -0.35, -104); kit.group.add(sea);
  // The sun goes down in stripes, and its light lies on the water.
  const map = painted(512, 512, (g) => { const k = g.createLinearGradient(0, 40, 0, 470); [[0, '#fff3a6'], [0.5, '#ffb45e'], [1, '#ff5f9e']].forEach((a) => k.addColorStop(...a)); g.fillStyle = k; g.beginPath(); g.arc(256, 256, 214, 0, 7); g.fill(); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 6; i++) g.fillRect(0, 262 + i * 34, 512, 5 + i * 3.4); });
  const sun = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), withMap(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false }), map)); sun.position.set(-31, 17, -150); sun.renderOrder = -20; kit.group.add(sun);
  for (let i = 0; i < 9; i++) lit.push([box(17 - i * 1.3 + (i % 3) * 2, 0.04, 0.35 + (9 - i) * 0.1, -14 - (9 - i) * 1.4 + (i % 2), -0.2, -28 - (8 - i) * 6), i % 2 ? '#ffd0b8' : '#ffb0c4']);
  for (let i = 0; i < 2; i++) lit.push([box(260, 0.05, 0.5 + i * 0.25, i * 6, -0.24 + i * 0.01, -20.5 - i * 5.5), '#fff2f2']);
  const palm = (x, z, q, lean) => { for (let k = 0; k < 14; k++) { const u = k / 14 * 5.6; set.push([at(new THREE.CylinderGeometry((0.155 - k * 0.004) * q, (0.18 - k * 0.004) * q, 0.5 * q, 9).rotateZ(-lean * u * 0.1), x + lean * u * u * 0.05, (0.2 + u) * q, z), k % 2 ? '#ffb3c6' : '#f58fae']); } const tx = x + lean * 1.5, ty = 6 * q; for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, leaf = new THREE.ConeGeometry(0.34 * q, 2.6 * q, 4).scale(1, 1, 0.25).rotateZ(-Math.PI / 2 - 0.42).translate(1.15 * q, -0.35 * q, 0).rotateY(a); set.push([leaf.translate(tx, ty, z), k % 2 ? '#12a39a' : '#2cc4a8']); } for (const k of [-0.2, 0.15]) set.push([at(new THREE.SphereGeometry(0.17 * q, 8, 6), tx + k, ty - 0.25, z + 0.2), '#6b4326']); };
  for (const [x, z, q, l] of [[-8.6, -6, 1.05, 1], [-13, -9, 1.25, -1], [8.4, -6.2, 1.1, 1], [-11.8, 9, 1.1, 1], [11.8, 9.6, 1.1, -1]]) palm(x, z, q, l);
  // Little hotels along the beach: round corners, a band under each row of windows, a fin with a neon line.
  [[9.5, 7.4, '#ffc2d4', '#ff4f9a'], [15.4, 9.6, '#bdeee9', '#2ff0e4'], [21.6, 7, '#fff0dc', '#ffb14a'], [27.4, 10.4, '#d9c8f7', '#b98bff'], [-24.5, 8, '#bdeee9', '#ff4f9a'], [-30.5, 10, '#ffc2d4', '#2ff0e4']].forEach(([x, h, wall, neon], n) => {
    const z = -15 - (n % 2) * 1.2, w = 5; set.push([at(roundedBox(w, h, 4, 0.9), x, h / 2 - 0.4, z), wall], [at(roundedBox(w * 0.6, 1.2, 3, 0.4), x, h, z), '#fffaf5']);
    for (let y = 1.7; y < h - 1; y += 1.75) { set.push([at(roundedBox(w + 0.25, 0.16, 4.2, 0.07), x, y - 0.65, z), '#fffaf5']); for (const k of [-1.5, 0, 1.5]) if (k || y > 2) lit.push([box(0.85, 0.75, 0.06, x + k, y, z + 2.02), (k + n + Math.round(y)) % 2 ? '#fff0b8' : '#8fd8ee']); }
    set.push([at(roundedBox(0.5, h * 0.62, 0.9, 0.2), x, h * 0.86, z + 2), '#fffaf5']); lit.push([box(0.12, h * 0.55, 0.06, x, h * 0.87, z + 2.48), neon], [box(w * 0.8, 0.1, 0.06, x, h - 0.75, z + 2.05), neon]);
  });
  for (const [x, z, a] of [[-5.4, -8, '#ff6fa8'], [3.4, -9.2, '#2cc4c4']]) { set.push([cyl(0.05, 0.05, 2.3, x, 1.15, z, 8), '#fffaf5']); for (let k = 0; k < 12; k++) set.push([new THREE.ConeGeometry(1.5, 0.7, 2, 1, false, k * Math.PI / 6, Math.PI / 6).translate(x, 2.4, z), k % 2 ? a : '#fffaf5']); }
  for (const [x, z] of [[-46, -95], [2, -85]]) set.push([at(new THREE.ConeGeometry(4, 11, 3), x, 6, z), '#fffaf5'], [box(7, 1.2, 2, x, 0.2, z), '#ff6fa8']);
  lamps(kit, '#fffaf5', '#fff0d0'); kit.beams.length = 0;
}
function roof(kit) {
  const { set, lit, r } = kit; skyline(kit, [[-70, 26, '#232658', 40, -14], [-48, 22, '#1d1f4a', 27, -14], [-30, 17, '#171839', 17, -14]], ['#ffd98a', '#7fd6ff', '#ff8fd0', '#ffe9b8']);
  disc(kit, 24, 34, -100, 26, [[0, '#ffffff'], [0.42, '#eef1ff'], [0.46, '#aab4ff50'], [1, '#aab4ff00']]); for (let i = 0; i < 90; i++) lit.push([box(0.3, 0.3, 0.1, (r() - 0.5) * 220, 24 + r() * 60, -118), '#ffffff']);
  set.push([box(26, 1.1, 0.4, 0, 0.55, -5.6), '#3a3d68'], [box(26.2, 0.12, 0.6, 0, 1.14, -5.6), '#565aa0']); for (const s of [-1, 1]) set.push([box(0.4, 1.1, 22, s * 12.8, 0.55, 5), '#3a3d68']); fence(kit, '#6a70c0');
  // Neon tubes along the edge, a water tower and boxes that hum.
  for (const [y, c] of [[1.28, '#ff4fd8'], [3.7, '#37f0e0']]) lit.push([box(20, 0.09, 0.09, 0, y, -4.55), c]); for (const s of [-1, 1]) lit.push([box(0.09, 0.09, 18, s * 10.9, 1.3, 4), s < 0 ? '#37f0e0' : '#ff4fd8']);
  for (const k of [-0.9, 0.9]) for (const j of [-0.9, 0.9]) set.push([cyl(0.08, 0.08, 4, -10.8 + k, 2, -8.6 + j, 6), '#5a4a6a']); set.push([cyl(1.6, 1.6, 2.6, -10.8, 5, -8.6, 18), '#7a4f5f'], [at(new THREE.ConeGeometry(1.8, 1.1, 18), -10.8, 6.85, -8.6), '#4b3148']); set.push([box(2.6, 1.6, 1.6, 10.2, 0.8, -7.6), '#4a4d7a'], [box(1.8, 1.1, 1.4, 7, 0.55, -7.4), '#54588c']);
  lamps(kit, '#4a4f90', '#cfe0ff');
}

/** Beside the pool of a hotel at noon: floats on the water, parasols, and the hotel with its balconies behind. */
function pool(kit) {
  const { set, lit } = kit, slab = (x, z, w, d, y, c) => set.push([at(roundedBox(w, 0.2, d, 0.09), x, y, z), c]);
  slab(0, -11, 31, 9.4, 0, '#ffffff'); lit.push([box(29.4, 0.1, 7.8, 0, 0.08, -11), '#3fd3e6']); for (let i = 0; i < 26; i++) lit.push([box(1 + i % 3 * 0.7, 0.02, 0.09, -13.6 + (i * 7.3) % 27, 0.14, -14.4 + (i * 2.9) % 6.9), '#c4f8ff']);
  for (const [x, z, a, b] of [[-6.2, -10.4, '#ff6fa8', '#ffffff'], [-1.4, -12.6, '#ffd45e', '#ffffff'], [9.6, -9.6, '#ff8fb8', '#ffe9ee']]) for (let k = 0; k < 10; k++) set.push([new THREE.TorusGeometry(0.85, 0.3, 10, 5, Math.PI / 5).rotateZ(k * Math.PI / 5).rotateX(-Math.PI / 2).translate(x, 0.26, z), k % 2 ? a : b]);
  // A big flamingo to float on.
  { const x = 5.2, z = -11.4, c = '#ff7fb0'; set.push([at(new THREE.SphereGeometry(1, 20, 14).scale(1.7, 0.62, 1.15), x, 0.5, z), c], [at(new THREE.TorusGeometry(0.62, 0.2, 10, 18, Math.PI * 1.05).rotateZ(-Math.PI / 2), x + 1.4, 2.2, z), c], [at(new THREE.CylinderGeometry(0.22, 0.32, 1.1, 12), x + 1.35, 1.1, z), c], [at(new THREE.SphereGeometry(0.34, 14, 10), x + 1.5, 2.85, z), c], [at(new THREE.ConeGeometry(0.16, 0.6, 10).rotateZ(-Math.PI / 2 - 0.5), x + 2, 2.72, z), '#3a3350'], [at(new THREE.SphereGeometry(0.5, 12, 8).scale(1.1, 0.8, 0.7).rotateZ(0.6), x - 1.55, 0.95, z), '#ffb3cc']); }
  // The hotel: a wide front with round ends, a balcony on every floor and a stripe of colour.
  for (const [x, w, h, wall, trim] of [[-1, 24, 13.5, '#fff6f0', '#ff6fa8'], [-24, 15, 10, '#ffc4d6', '#2cc4c4'], [21, 14, 11.5, '#bdf0ea', '#ff8f7a']]) {
    const z = -22 - (x ? 1.5 : 0); set.push([box(w - 4, h, 5, x, h / 2, z), wall]); for (const k of [-1, 1]) set.push([cyl(2.5, 2.5, h, x + k * (w / 2 - 2), h / 2, z, 24), wall]);
    for (let y = 2.2; y < h - 1; y += 2.3) { set.push([box(w - 4, 0.22, 6, x, y - 0.75, z), '#ffffff'], [box(w - 4, 0.12, 0.1, x, y + 0.02, z + 3), trim]); for (const k of [-1, 1]) set.push([cyl(2.75, 2.75, 0.22, x + k * (w / 2 - 2), y - 0.75, z, 24), '#ffffff']); for (let k = -(w / 2 - 3.2); k <= w / 2 - 3; k += 2.1) set.push([box(1.25, 1.35, 0.08, x + k, y + 0.12, z + 2.53), '#7fd3ea']); }
    set.push([box(w - 4, 0.5, 5.6, x, h, z), trim], [at(roundedBox(1.1, h * 0.5, 1.4, 0.4), x, h + 0.6, z + 2.6), '#ffffff'], [box(0.3, h * 0.42, 0.1, x, h + 0.7, z + 3.34), trim]);
  }
  for (const [x, z, a] of [[-11.8, -5.8, '#ff6fa8'], [-8, -5.9, '#2cc4c4'], [8.2, -5.9, '#ffb37a'], [12, -5.8, '#ff6fa8']]) {
    set.push([cyl(0.05, 0.05, 2.4, x, 1.2, z, 8), '#ffffff']); for (let k = 0; k < 12; k++) set.push([new THREE.ConeGeometry(1.5, 0.7, 2, 1, false, k * Math.PI / 6, Math.PI / 6).translate(x, 2.5, z), k % 2 ? a : '#fffaf5']);
    set.push([at(roundedBox(0.7, 0.18, 1.9, 0.08), x + 1.2, 0.42, z), '#ffffff'], [at(roundedBox(0.7, 0.16, 0.9, 0.07).rotateX(0.8), x + 1.2, 0.72, z - 0.95), a]);
  }
  for (const [x, z, q] of [[-15.4, -7, 1.15], [15.6, -7, 1.2], [-11.8, 9, 1.1], [11.8, 9.6, 1.1]]) { // palms with a pink stem, as on the beach
    for (let k = 0; k < 12; k++) set.push([cyl((0.15 - k * 0.004) * q, (0.18 - k * 0.004) * q, 0.52 * q, x, (0.24 + k * 0.46) * q, z, 9), k % 2 ? '#ffd9c8' : '#f5b3b8']);
    for (let k = 0; k < 8; k++) set.push([new THREE.ConeGeometry(0.34 * q, 2.6 * q, 4).scale(1, 1, 0.25).rotateZ(-Math.PI / 2 - 0.42).translate(1.15 * q, -0.35 * q, 0).rotateY(k / 8 * Math.PI * 2).translate(x, 5.8 * q, z), k % 2 ? '#12a39a' : '#1fbba9']);
  }
}

/** place: a number in the list; it may change between two frames (a watching screen hears it late). */
export function createCourt(canvas, { board = [], place = 0 } = {}) {
  const st = new Stage(canvas, { fov: 40, far: 260 }), { scene } = st;
  st.light({ area: 10, map: 2048 });
  const shine = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), haze = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.09, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2).translate(0, 0, D / 2 - 2), new THREE.MeshLambertMaterial()); floor.receiveShadow = true; scene.add(floor);
  const seats = [];
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) for (let i = 0; i < 9; i++) if ((i * 5 + k * 3 + s) % 7) seats.push([s * (9.6 + k), 0.44 + k * 0.42, -1.6 + i, -s * Math.PI / 2 - s * 0.25]);
  const some = rng(5); for (let i = 0; i < 15; i++) { const x = -8.4 + i * 1.2; if (Math.abs(x) > 2.6) seats.push([x + (some() - 0.5) * 0.3, 0, -3.5 - (i % 2) * 0.35, 0]); } // and along the back
  const crowd = new Crowd(st, seats, 5, PLACES[IDS[Math.max(0, Math.min(IDS.length - 1, Math.round(place) || 0))]].shirts);
  let now = -1, group = null, old = [];
  /** Puts up another place and takes the last one down. */
  function dress(n) {
    n = Math.max(0, Math.min(IDS.length - 1, Math.round(n) || 0)); if (n === now) return; now = n;
    const q = PLACES[IDS[n]], [outside, inside, key, line] = q.floor;
    for (const x of old) x.dispose(); old = []; if (group) { group.traverse((m) => { m.geometry?.dispose(); if (m.material && ![st.paint, shine, haze].includes(m.material)) { m.material.map?.dispose(); m.material.dispose(); } }); group.removeFromParent(); }
    group = new THREE.Group(); scene.add(group);
    const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g2 = c.getContext('2d'), k2 = g2.createLinearGradient(0, 0, 0, 256); q.sky.forEach(([a, col]) => k2.addColorStop(a, col)); g2.fillStyle = k2; g2.fillRect(0, 0, 4, 256);
    const sky = new THREE.CanvasTexture(c); sky.colorSpace = THREE.SRGBColorSpace; scene.background = sky; old.push(sky); scene.fog = new THREE.Fog(...q.fog);
    st.hemi.color.set(q.light.sky); st.hemi.groundColor.set(q.light.ground); st.hemi.intensity = q.light.ambient; st.sun.color.set(q.light.sun); st.sun.intensity = q.light.power; st.sunFrom.set(...q.light.from);
    const map = painted(1600, Math.round(1600 * D / W), (g, w, h) => {
      const k = w / W, X = (x) => (x + W / 2) * k, Z = (z) => (z + 2) * k, r = rng(4), arc = (fill) => { g.beginPath(); g.arc(X(0), Z(0), ARC * k, 0, 7); if (fill) { g.fillStyle = fill; g.fill(); } else g.stroke(); };
      g.fillStyle = outside; g.fillRect(0, 0, w, h); arc(inside);
      if (q.wood) for (let x = 0; x < w; x += 0.21 * k) for (let y = -r() * 300; y < h; y += 240 + r() * 200) { g.fillStyle = r() < 0.5 ? '#ffffff14' : '#7a3f0a18'; g.fillRect(x, y, 0.2 * k, 230); g.fillStyle = '#6b3a1026'; g.fillRect(x, y, 0.2 * k, 2); g.fillRect(x, y, 1.5, 440); }
      else for (let i = 0; i < 2600; i++) { g.fillStyle = r() < 0.5 ? '#ffffff0c' : '#0000000d'; g.fillRect(r() * w, r() * h, 3 + r() * 5, 3 + r() * 5); }
      g.fillStyle = key; g.fillRect(X(-2.45), 0, 4.9 * k, Z(4.2)); g.beginPath(); g.arc(X(0), Z(4.2), 1.8 * k, 0, 7); g.fill();
      g.strokeStyle = line; g.lineWidth = 0.09 * k; arc(); g.strokeRect(X(-2.45), -10, 4.9 * k, Z(4.2) + 10); g.beginPath(); g.arc(X(0), Z(4.2), 1.8 * k, 0, 7); g.stroke();
      g.beginPath(); g.arc(X(0), Z(0), 1.25 * k, 0, Math.PI); g.stroke(); g.strokeRect(0.2 * k, Z(-1.55), w - 0.4 * k, h - Z(-1.55) - 0.2 * k);
      g.save(); g.globalAlpha = 0.9; text(g, choicesOf('basketball', 'court')[n].name.toUpperCase(), X(0), Z(9.7), 0.95 * k, line, 'center', w * 0.8); g.restore();
    }); old.push(map); floor.material.map = map; floor.material.needsUpdate = true;
    st.solid([[box(90, 0.2, 60, 0, -0.12, 14), q.ground], [box(W + 0.7, 0.1, D + 0.7, 0, -0.06, D / 2 - 2), q.hoop ? q.hoop[1] : NAVY]], { cast: false, parent: group });
    const [frame, pole, foot, pad] = q.hoop ?? [CORAL, NAVY, TEAL, GOLD], bz = BOARD.z;
    st.solid([[box(BOARD.w * 2 + 0.12, BOARD.high - BOARD.low + 0.12, 0.06, 0, (BOARD.low + BOARD.high) / 2, bz - 0.06), frame], [cyl(0.13, 0.17, 3.7, 0, 1.85, -1.9, 14), pole], [box(0.13, 0.13, 1.35, 0, 3.5, -1.2), pole], [at(roundedBox(1.5, 0.35, 1.1, 0.12), 0, 0.18, -1.95), foot], [at(roundedBox(0.44, 1.7, 0.44, 0.12), 0, 1.15, -1.9), pad],
      ...[-2.7, 2.7].map((x) => [cyl(0.07, 0.07, 5.6, x, 2.8, -3.9, 8), pole])], { parent: group, flat: false });
    const kit = { group, set: [], lit: [], beams: [], r: rng(11) }; q.build(kit);
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) kit.set.push([box(0.9, 0.42 + k * 0.42, 9, s * (9.6 + k), (0.42 + k * 0.42) / 2, 2.4), q.stand[k]]);
    st.solid(kit.set, { parent: group, cast: false }); if (kit.lit.length) st.solid(kit.lit, { cast: false, receive: false, material: shine, parent: group }); if (kit.beams.length) st.solid(kit.beams, { cast: false, receive: false, flat: false, material: haze, parent: group });
  }
  dress(place);

  // ---- the hoop
  const hoop = new THREE.Group(); scene.add(hoop);
  const z0 = BOARD.z, mid = (BOARD.low + BOARD.high) / 2, tall = BOARD.high - BOARD.low;
  // The board itself glows a little, so that it stands out against the evening.
  st.solid([
    [at(roundedBox(BOARD.w * 2, tall, 0.07, 0.03), 0, mid, z0 - 0.035), '#fff6e2'], ...[[0.62, 0.05, 0, 3.24], [0.62, 0.05, 0, 3.7]].map(([w, h, x, y]) => [box(w, h, 0.02, x, y, z0 + 0.01), CORAL]), ...[-0.29, 0.29].map((x) => [box(0.05, 0.5, 0.02, x, 3.47, z0 + 0.01), CORAL]),
    [box(0.16, 0.07, 0.24, 0, RIM.y - 0.03, z0 + 0.1), '#ff5a36'],
  ], { parent: hoop, cast: false, material: shine });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(RIM.r, 0.024, 10, 36).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#ff5a36', emissive: '#7a1f08' })); rim.position.y = RIM.y; rim.castShadow = true; hoop.add(rim);
  const strings = [], N = 12, ring = (k, j) => { const a = (j + (k % 2) / 2) / N * Math.PI * 2, q = [RIM.r, 0.225, 0.185, 0.165][k]; return new THREE.Vector3(Math.cos(a) * q, -k * 0.15, Math.sin(a) * q); };
  for (let k = 0; k < 3; k++) for (let j = 0; j < N; j++) for (const d of k % 2 ? [0, 1] : [0, -1]) { const a = ring(k, j), b = ring(k + 1, (j + d + N) % N), dir = b.clone().sub(a), g = new THREE.CylinderGeometry(0.008, 0.008, dir.length(), 4); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())); strings.push([g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), '#fffdf3']); }
  const basket = st.solid(strings, { receive: false, parent: hoop }); basket.position.y = RIM.y;
  let swing = 0, bend = 0;

  // ---- balls
  const skin = (a, b, seam) => painted(256, 128, (g) => { g.fillStyle = a; g.fillRect(0, 0, 256, 128); if (b) { g.fillStyle = b; for (let i = 0; i < 4; i += 2) g.fillRect(i * 64, 0, 64, 128); } g.strokeStyle = seam; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 64); g.lineTo(256, 64); for (const x of [0, 64, 128, 192, 256]) { g.moveTo(x, 0); g.lineTo(x, 128); } g.stroke(); });
  const sphere = new THREE.SphereGeometry(BALL, 22, 16), looks = [withMap(new THREE.MeshLambertMaterial(), skin('#ee7a2e', null, '#4a2010')), withMap(new THREE.MeshLambertMaterial({ emissive: '#4a3000' }), skin(GOLD, '#4b62d8', '#fffdf3')), withMap(new THREE.MeshLambertMaterial({ emissive: '#0d3a22' }), skin('#35c46a', '#fffdf3', '#0f4a28'))];
  const balls = Array.from({ length: 36 }, () => { const m = new THREE.Mesh(sphere, looks[0]); m.castShadow = true; m.visible = false; scene.add(m); return m; });
  // ---- the scoreboard over the hoop: two or more numbers, and the time in between
  const panel = sign(st, 6.4, 1.9, 1024, (g, w, h) => {
    const { time, late, rows, small } = shown; g.fillStyle = '#1a1040'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffffff30'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
    const two = rows.length === 2, n = rows.length;
    text(g, time, w / 2, two ? h * 0.4 : h * 0.3, two ? 130 : 112, late ? '#ff6a55' : '#7ff5ec', 'center', w * 0.32); if (small) text(g, small, w / 2, h * (two ? 0.78 : 0.58), 40, '#fffdf3', 'center', w * 0.3);
    if (two) rows.forEach(([name, score, color], i) => { const x = w * (i ? 0.84 : 0.16); text(g, String(score), x, h * 0.42, 170, '#fffdf3', 'center', w * 0.28); g.fillStyle = color; g.beginPath(); g.roundRect(x - w * 0.14, h * 0.71, w * 0.28, 56, 16); g.fill(); text(g, name, x, h * 0.71 + 30, 40, '#ffffff', 'center', w * 0.26); });
    else { const cell = (w - 40) / Math.max(4, n); rows.forEach(([name, score, color], i) => { const x = w / 2 + (i - (n - 1) / 2) * cell; g.fillStyle = color; g.beginPath(); g.roundRect(x - cell * 0.45, h * 0.62, cell * 0.9, h * 0.32, 14); g.fill(); text(g, String(score), x, h * 0.735, 66, '#ffffff', 'center', cell * 0.8); text(g, name, x, h * 0.88, 26, '#ffffff', 'center', cell * 0.82); }); }
  });
  let shown = { time: '', late: false, rows: board, small: '' };
  panel.position.set(0, 6.55, -3.7); const plate = new THREE.Group(); scene.add(plate); st.solid([[box(6.7, 2.2, 0.16, 0, 6.55, -3.82), NAVY]], { cast: false, parent: plate }); const top = new THREE.Vector3();
  /** What the board says; painted only when it changes. */
  function score(seconds, rows, small = '', on = true) {
    const time = on ? clockText(seconds) : '', late = on && seconds < 10; const key = `${time}|${late}|${small}|${rows.map((q) => q[1]).join()}`;
    shown = { time, late, rows, small }; panel.userData.set(key);
    panel.visible = plate.visible = top.set(0, 7.5, -3.7).project(st.camera).y < 1.02; // a board without its numbers helps nobody; the score is in the corner as well
  }
  let used = 0;
  return {
    st, crowd, dress,
    /** A ball at a place. look: 0 plain, 1 money ball, 2 from far out. */
    put(x, y, z, look = 0, turn = 0, side = 0.6) { const m = balls[used++]; if (!m) return; m.visible = true; m.material = looks[look] ?? looks[0]; m.position.set(x, y, z); m.rotation.set(turn, side, 0); },
    begin(dt) { used = 0; swing = Math.max(0, swing - dt * 1.8); basket.scale.set(1 + Math.sin(swing * 14) * swing * 0.12, 1 + Math.sin(swing * 20) * swing * 0.3, 1 + Math.sin(swing * 14) * swing * 0.12); bend = Math.max(0, bend - dt * 1.5); rim.rotation.x = Math.sin(bend * 22) * bend * 0.18; },
    end() { for (let i = used; i < balls.length; i++) balls[i].visible = false; },
    /** The net moves; hard: the rim shakes too. */
    net(hard = false) { swing = 1; if (hard) bend = 1; },
    score,
    party() { crowd.cheer(1.8); for (const s of [-3, 0, 3]) st.fx.emit(50, { x: s, y: 2.4, z: 4 }, { colors: [CORAL, GOLD, '#7fe3d4', '#ffffff', '#ff8fb0'], speed: 2.4, up: 4, size: 0.1, life: 2.6, gravity: 3, drag: 1.4, flat: 0.25, delay: 0.8 }); },
    dispose() { for (const x of old) x.dispose(); shine.dispose(); haze.dispose(); looks.forEach((m) => { m.map.dispose(); m.dispose(); }); st.dispose(); },
  };
}

/** Names over heads, in everybody's own colour, readable from far away. set(i, x, y, z) puts one there; hide(i). */
export function createTags(st, people) {
  const list = people.map((p) => {
    const map = painted(384, 88, (g) => { g.font = `800 52px ${FONT}`; const name = String(p.name).slice(0, 14), w = Math.min(370, g.measureText(name).width + 52); g.fillStyle = p.color; g.strokeStyle = '#fffdf3'; g.lineWidth = 6; g.beginPath(); g.roundRect(192 - w / 2, 8, w, 72, 30); g.fill(); g.stroke(); g.strokeStyle = '#00000060'; g.lineWidth = 7; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeText(name, 192, 46, 330); g.fillStyle = '#ffffff'; g.fillText(name, 192, 46, 330); });
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, transparent: true, fog: false })); m.material.userData.textures = [map]; m.renderOrder = 58; m.visible = false; st.scene.add(m); return m;
  });
  return {
    set(i, x, y, z, size = 1) { const m = list[i]; if (!m) return; m.visible = true; m.position.set(x, y, z); const k = size * st.camera.position.distanceTo(m.position) * 0.021; m.scale.set(k * 384 / 88, k, 1); },
    hide(i) { if (list[i]) list[i].visible = false; },
    dispose() { for (const m of list) { m.material.map.dispose(); m.material.dispose(); } },
  };
}
