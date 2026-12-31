// More places for the net games: a neon rooftop, a palm pool and a moonlit pier. Each one fits every court (rally-venues.js has each game's own
// place). A new place is one function in PLACES and one line in `courts` of js/catalog.js.
import * as THREE from '../../vendor/three.module.js';
import { SPORT } from './rally-core.js';
import { COURT } from './volley-core.js';
import { lerp } from '../scene-util.js';
import { box, soft, cyl, slab, lambert, glow, mesh, sky, canvasTexture, textured, Crowd, stands, lines, rect, light, net } from './rally-venues.js';

const TAU = Math.PI * 2;
// x, z: how far from the middle the people sit; rows of them; far: where the ground ends; shade: half the size of the shadow map.
const ROOM = {
  tennis: { x: 10.6, z: 18, long: 22, wide: 17, rows: 4, far: 22, deep: 26, shade: 17 }, pickleball: { x: 8, z: 14.4, long: 17, wide: 13, rows: 4, far: 18, deep: 22, shade: 13 },
  badminton: { x: 8, z: 14.6, long: 17, wide: 13, rows: 4, far: 18, deep: 22, shade: 12 }, tabletennis: { x: 4.8, z: 7, long: 9, wide: 8, rows: 3, far: 11, deep: 12, shade: 7 },
  volleyball: { x: 8.8, z: 21, long: 15, wide: 12, rows: 3, far: 19, deep: 27, shade: 15 },
};

/** The posts, the mesh and the two bright tapes of sand volleyball. */
export function volleyNet(scene, all) {
  const { W, net: high } = COURT, w = W + 0.9, low = high - 1, cords = canvasTexture(64, 64, (c) => { c.clearRect(0, 0, 64, 64); c.strokeStyle = '#1c2b3a'; c.lineWidth = 6; c.strokeRect(0, 0, 64, 64); });
  cords.wrapS = cords.wrapT = THREE.RepeatWrapping; cords.repeat.set(w / 0.15, 1 / 0.15);
  scene.add(textured(new THREE.PlaneGeometry(w, 1).translate(0, low + 0.5, 0), cords, { transparent: true, side: THREE.DoubleSide, opacity: 0.6 }));
  all.push([box(w, 0.09, 0.03, 0, high - 0.045, 0), '#ffd23f'], [box(w, 0.07, 0.03, 0, low + 0.03, 0), '#ffd23f']);
  for (const s of [-1, 1]) { all.push([cyl(0.06, 0.06, high + 0.15, s * (w / 2 + 0.08), high / 2, 0), '#e8eef5'], [cyl(0.14, 0.14, 1.7, s * (w / 2 + 0.08), 0.85, 0), '#1f6fe0']); for (let i = 0; i < 5; i++) all.push([cyl(0.022, 0.022, 0.18, s * W / 2, high + 0.09 + i * 0.18 - 0.2, 0.02), i % 2 ? '#ffffff' : '#e8432e']); }
}

/** The floor of the game with its lines and its net. c: {around, wide, court, box}: colours from outside to inside. */
function court(scene, sport, doubles, flat, all, lit, col) {
  if (sport === 'volleyball') {
    const { W, L } = COURT;
    flat.push([slab(W + 6.6, L + 9, 0, 0.004, 0), '#f3d79c'], [slab(W + 3.4, L + 4.4, 0, 0.008, 0), '#f8e2b2']);
    for (const s of [-1, 1]) flat.push([slab(0.11, L + 0.11, s * W / 2, 0.02, 0), '#1f6fe0'], [slab(W + 0.11, 0.11, 0, 0.02, s * L / 2), '#1f6fe0']);
    for (const s of [-1, 1]) all.push([box(0.3, 0.16, L + 9.3, s * (W / 2 + 3.3), 0.08, 0), col.box], [box(W + 6.9, 0.16, 0.3, 0, 0.08, s * (L / 2 + 4.5)), col.box]);
    return volleyNet(scene, all);
  }
  const c = SPORT[sport], { L, W, W2 } = c;
  if (sport === 'tabletennis') {
    const top = c.top, ln = [], white = '#ffffff';
    flat.push([slab(5, 8.4, 0, 0.006, 0), col.wide], [slab(4.7, 8.1, 0, 0.01, 0), col.court]);
    all.push([box(W, 0.06, L, 0, top - 0.03, 0), '#1668d8'], [box(W * 0.9, 0.09, L * 0.92, 0, top - 0.1, 0), '#143a7a']);
    for (const x of [-1, 1]) for (const z of [-1, 1]) all.push([box(0.09, top - 0.1, 0.09, x * W * 0.38, (top - 0.1) / 2, z * L * 0.36), '#e9edf5']);
    lines(ln, [...rect(W - 0.04, L - 0.04).map((l) => [...l, 0.035]), [0, -L / 2, 0, L / 2, 0.012]], white, top + 0.004);
    lit.push(...ln); scene.add(net('tabletennis', W + 0.16, { mesh: '#0d1b3a' })); return;
  }
  flat.push([slab(W2 + (sport === 'tennis' ? 8 : 4.6), L + (sport === 'tennis' ? 12 : 6.6), 0, 0.002, 0), col.around], [slab(W2, L, 0, 0.008, 0), col.wide], [slab(W, L, 0, 0.012, 0), sport === 'badminton' && doubles ? col.wide : col.court]);
  if (sport === 'pickleball') flat.push([slab(W, c.kitchen * 2, 0, 0.014, 0), col.box]);
  const a = sport === 'tennis' ? c.service : sport === 'pickleball' ? c.kitchen : c.short, w = sport === 'badminton' ? W2 : W, back = sport === 'tennis' ? 0 : L / 2;
  const list = [...rect(W2, L), [-w / 2, -a, w / 2, -a], [-w / 2, a, w / 2, a]];
  if (W2 > W) list.push([-W / 2, -L / 2, -W / 2, L / 2], [W / 2, -L / 2, W / 2, L / 2]);
  if (back) list.push([0, -back, 0, -a], [0, a, 0, back]); else list.push([0, -a, 0, a], [0, -L / 2, 0, -L / 2 + 0.3], [0, L / 2, 0, L / 2 - 0.3]);
  if (sport === 'badminton') { const b = L / 2 - c.longDoubles; list.push([-W2 / 2, -b, W2 / 2, -b], [-W2 / 2, b, W2 / 2, b]); }
  lines(flat, list, '#ffffff', 0.024);
  scene.add(net(sport, sport === 'tennis' ? (doubles ? W2 : W) + 1.4 : sport === 'badminton' ? 6.1 : W + 0.6, { mesh: '#26224d' }));
}
function people(all, lit, sport, r, { base, seats, strip, fill = 0.75 }) {
  const m = ROOM[sport], spots = [];
  for (const s of [-1, 1]) {
    spots.push(...stands(all, { x: s * m.x, len: m.long, rows: m.rows, face: -s * Math.PI / 2, base, seat: seats[0], r, fill, start: 0.4 }));
    if (sport !== 'volleyball') spots.push(...stands(all, { z: s * m.z, len: m.wide, rows: m.rows - 1, face: s > 0 ? Math.PI : 0, base, seat: seats[1], r, fill, start: 0.6 }));
    all.push([box(0.16, 0.6, m.long, s * (m.x - 0.62), 0.3, 0), base[1]]);
    lit.push([box(0.18, 0.07, m.long, s * (m.x - 0.62), 0.63, 0), strip[0]]);
    if (sport !== 'volleyball') { all.push([box(m.wide, 0.7, 0.16, 0, 0.35, s * (m.z - 0.62)), base[1]]); lit.push([box(m.wide, 0.07, 0.18, 0, 0.73, s * (m.z - 0.62)), strip[1]]); }
  }
  return spots;
}
function palm(all, r, x, z, h, trunk = ['#8a7aa8', '#9a8ab8'], leaf = ['#1f9d8a', '#2fbf9f']) {
  const lean = (r() - 0.5) * 0.3;
  for (let j = 0; j < 5; j++) all.push([new THREE.CylinderGeometry(0.17, 0.22, h / 5 + 0.05, 7).translate(x + lean * j * j * 0.25, h * (j + 0.5) / 5, z), trunk[j % 2]]);
  for (let j = 0; j < 8; j++) all.push([new THREE.ConeGeometry(0.42, 2.7, 4).scale(1, 1, 0.25).translate(0, 1.3, 0).rotateX(1.95).rotateY(j * Math.PI / 4 + r()).translate(x + lean * 4, h + 0.1, z), leaf[j % 2]]);
}
/** Bulbs on a wire between two poles. */
function bulbs(lit, [x1, z1], [x2, z2], high, n, colors) { for (let i = 0; i <= n; i++) { const t = i / n; lit.push([new THREE.IcosahedronGeometry(0.12, 1).translate(lerp(x1, x2, t), high - Math.sin(t * Math.PI) * 0.8, lerp(z1, z2, t)), colors[i % colors.length]]); } }
function stars(r, n = 260) {
  const p = []; for (let i = 0; i < n; i++) { const a = r() * TAU, h = 0.12 + r() * 0.8, d = 205; p.push(Math.sin(a) * Math.sqrt(1 - h * h) * d, h * d, Math.cos(a) * Math.sqrt(1 - h * h) * d); }
  return new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), new THREE.PointsMaterial({ color: 0xfff2dc, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8 }));
}
const moon = (x, y, z, size, color) => { const m = new THREE.Mesh(new THREE.CircleGeometry(size, 40), new THREE.MeshBasicMaterial({ color, fog: false })); m.position.set(x, y, z); m.lookAt(0, 0, 0); return m; };
export function night(scene, r) { scene.add(stars(r), moon(-34, 40, -170, 12, 0xfff0d2), moon(34, 40, 170, 12, 0xfff0d2)); }

/** Towers with lit windows, all round. */
function city(scene, r, { from, low, colors }) {
  const tex = canvasTexture(128, 256, (x, w, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) for (let j = 0; j < 16; j++) { const v = r(); if (v < 0.32) { x.fillStyle = v < 0.18 ? '#ffd98a' : v < 0.25 ? '#8fe3ff' : '#ff9fc6'; x.fillRect(i * 16 + 4, j * 16 + 4, 8, 9); } } });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const mats = colors.map((color) => { const m = new THREE.MeshLambertMaterial({ color, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.8 }); m.userData.textures = [tex]; return m; });
  for (let i = 0; i < 38; i++) {
    const a = i / 38 * TAU + r() * 0.08, d = from + r() * 60, h = 12 + r() * 20 + (r() < 0.2 ? 11 : 0), w = 7 + r() * 6, g = new THREE.BoxGeometry(w, h, w), uv = g.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) * Math.round(w / 5), uv.getY(j) * Math.round(h / 12));
    const m = new THREE.Mesh(g, mats[i % mats.length]); m.position.set(Math.sin(a) * d, h / 2 - low, Math.cos(a) * d); m.rotation.y = a; scene.add(m);
  }
}
const finish = (scene, flat, all, lit, spots, seed, dim, sun, clear) => { scene.add(mesh(flat), mesh(all, lambert(), { cast: true }), mesh(lit, glow({ fog: false }), { receive: false })); return { crowd: new Crowd(spots, seed, dim), sun, clear }; };

export const PLACES = {
  /** High above the city at night. */
  roof(scene, r, sport, doubles) {
    const m = ROOM[sport], flat = [], all = [], lit = [], { far: X, deep: Z } = m;
    scene.add(sky('#1d1650', '#7a3fa8', '#ff86ba')); scene.fog = new THREE.Fog('#7a3f98', 60, 210); night(scene, r);
    const sun = light(scene, { sun: 0xffe6d2, sunPos: [-9, 24, 10], sky: 0xdcd0ff, ground: 0x6b4a9a, hemi: 1.6, power: 2 }, m.shade);
    const T = 2; for (let x = -X; x < X; x += T) for (let z = -Z; z < Z; z += T) flat.push([slab(T, T, x + 1, 0, z + 1), ((x + z) / T) & 1 ? '#3b2c78' : '#433486']);
    court(scene, sport, doubles, flat, all, lit, { around: '#2b2160', wide: '#157f92', court: '#1d9aa8', box: '#ff9b7a' });
    const spots = people(all, lit, sport, r, { base: ['#54429c', '#46378a'], seats: ['#19b5b1', '#ff9b7a'], strip: ['#5ff2e6', '#ff8fc4'] });
    for (const s of [-1, 1]) {
      all.push([box(0.4, 1, 2 * Z, s * X, 0.5, 0), '#2b2160'], [box(2 * X, 1, 0.4, 0, 0.5, s * Z), '#2b2160']);
      lit.push([box(0.44, 0.1, 2 * Z, s * X, 1.05, 0), '#ff6fb0'], [box(2 * X, 0.1, 0.44, 0, 1.05, s * Z), '#5ff2e6']);
      for (const z of [-1, 1]) { all.push([soft(1.6, 0.9, 1.6, s * (X - 1.4), 0.45, z * (Z - 1.4), 0.12), '#19b5b1']); palm(all, r, s * (X - 1.4), z * (Z - 1.4), sport === 'tabletennis' ? 2.6 : 4.4); }
      // A water tank and a neon sun on a frame, seen over the far stands.
      const z = s * (Z + 5), k = sport === 'tabletennis' ? 0.6 : 1; all.push([box(0.2, 9 * k, 0.2, -3 * k, 3 * k, z), '#2b2160'], [box(0.2, 9 * k, 0.2, 3 * k, 3 * k, z), '#2b2160']);
      for (let i = 0; i < 6; i++) { const h = (i - 2.5) * 0.95 * k, w = 2 * Math.sqrt(Math.max(0.2, 9 - (h / k) ** 2)) * k; lit.push([box(w, 0.42 * k, 0.14, 0, 7.6 * k + h, z), ['#ff5fa8', '#ff7aa0', '#ff9590', '#ffb082', '#ffc97a', '#ffe07a'][i]]); }
    }
    const q = [[-X + 1, -Z + 1], [X - 1, -Z + 1], [X - 1, Z - 1], [-X + 1, Z - 1]], h = sport === 'tabletennis' ? 4.6 : 7;
    for (const [x, z] of q) all.push([cyl(0.09, 0.12, h, x, h / 2, z), '#cfc4f2']);
    q.forEach((p, i) => bulbs(lit, p, q[(i + 1) % 4], h, 26, ['#ffd45e', '#ff7ab8', '#63e0ff', '#9dffd0']));
    city(scene, r, { from: X + 26, low: 14, colors: ['#4a2f8d', '#5b3599', '#3c2a82'] });
    return finish(scene, flat, all, lit, spots, 23, 0.92, sun, 0x7a3fa8);
  },
  /** Between the pools of a pastel hotel. */
  pool(scene, r, sport, doubles) {
    const m = ROOM[sport], flat = [], all = [], lit = [], { far: X, deep: Z } = m;
    scene.add(sky('#2fb4d6', '#9fe3ea', '#ffd9e4')); scene.fog = new THREE.Fog('#d4ecf0', 80, 240);
    const sun = light(scene, { sun: 0xfff2d6, sunPos: [-13, 24, 9], sky: 0xe6f8ff, ground: 0xe9bfc4, hemi: 1.5, power: 2.2 }, m.shade);
    flat.push([slab(300, 300, 0, -0.08, 0), '#f0d3dc'], [slab(2 * X, 2 * Z, 0, 0, 0), '#f6dfe2']);
    court(scene, sport, doubles, flat, all, lit, { around: '#7d6fc2', wide: '#1f97a6', court: '#27aab6', box: '#ff9b86' });
    const spots = people(all, lit, sport, r, { base: ['#fff6f2', '#ffd3d6'], seats: ['#ff8f7a', '#2fb3ad'], strip: ['#ffffff', '#ffffff'] });
    const pool = (x, z, w, l) => {
      flat.push([slab(w + 1, l + 1, x, 0.004, z), '#ffffff'], [slab(w, l, x, 0.012, z), '#2fc4dc']); for (let i = 1; i < 5; i++) flat.push([slab(w * 0.7, 0.14, x + (i % 2 ? 0.6 : -0.6), 0.018, z - l / 2 + l * i / 5), '#8fe9f2']);
      for (let i = 0; i < 3; i++) all.push([new THREE.TorusGeometry(0.75, 0.27, 8, 20).rotateX(Math.PI / 2).translate(x + (r() - 0.5) * w * 0.7, 0.18, z + (i - 1) * l * 0.3), ['#ff7fae', '#ffd45e', '#ffffff'][i]]);
    };
    const side = X + 5; for (const s of [-1, 1]) {
      pool(s * side, 0, 8, Z * 1.3); pool(0, s * (Z + 6), X * 1.3, 8);
      for (let i = 0; i < 6; i++) { // sun beds with parasols
        const z = -Z * 0.75 + i * Z * 0.3, x = s * (side + 6.6); all.push([soft(2.1, 0.22, 0.8, x, 0.4, z, 0.06), i % 2 ? '#ffffff' : '#ff9b86'], [cyl(0.05, 0.05, 2.6, x, 1.3, z + 0.9), '#ffffff']);
        for (let j = 0; j < 8; j++) all.push([new THREE.ConeGeometry(1.4, 0.6, 3, 1, true, j * TAU / 8, TAU / 8).translate(x, 2.7, z + 0.9), j % 2 ? '#ffffff' : ['#2fb3ad', '#ff7fae'][i % 2]]);
      }
      for (let i = 0; i < 7; i++) palm(all, r, s * (side + 10 + r() * 3), -Z + i * Z / 3 + r() * 2, 5 + r() * 3);
      for (let i = 0; i < 6; i++) palm(all, r, -X + i * X * 0.4 + r(), s * (Z + 13 + r() * 2), 5 + r() * 3);
    }
    // Round-cornered hotels in pastel, with bands of windows.
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * TAU + 0.2, d = Math.max(X, Z) + 36 + r() * 8, x = Math.sin(a) * d, z = Math.cos(a) * d, w = 15, floors = 3 + Math.floor(r() * 4), h = floors * 3, col = ['#ffc9d2', '#bfeee6', '#ffe2c6', '#d9ccf5'][i % 4];
      all.push([soft(w, h, 9, x, h / 2, z, 1.6, a), col], [box(2, h + 3, 1.2, x - Math.sin(a) * 4.6, (h + 3) / 2, z - Math.cos(a) * 4.6, a), '#ffffff']);
      for (let f = 0; f < floors; f++) all.push([box(w - 3, 1.1, 0.3, x - Math.sin(a) * 4.5, 1.8 + f * 3, z - Math.cos(a) * 4.5, a), '#5fb6cf'], [box(w - 1.6, 0.18, 1.1, x - Math.sin(a) * 4.7, 1 + f * 3, z - Math.cos(a) * 4.7, a), '#ffffff']);
    }
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + r(), d = 135 + r() * 25, y = 42 + r() * 22; for (let j = 0; j < 4; j++) all.push([soft(14 - j * 2, 5, 7, Math.sin(a) * d + (j - 1.5) * 7, y + (j % 2) * 2.2, Math.cos(a) * d, 2.2), '#ffffff']); }
    return finish(scene, flat, all, lit, spots, 41, 1, sun, 0x9fe3ea);
  },
  /** On planks above a quiet sea at night. */
  pier(scene, r, sport, doubles) {
    const m = ROOM[sport], flat = [], all = [], lit = [], { far: X, deep: Z } = m;
    scene.add(sky('#16154a', '#3f3f9a', '#e58fc0')); scene.fog = new THREE.Fog('#4a4296', 60, 220); night(scene, r);
    const sun = light(scene, { sun: 0xe9e6ff, sunPos: [-7, 18, 8], sky: 0xcfd6ff, ground: 0x4a4a92, hemi: 1.6, power: 1.9 }, m.shade);
    flat.push([slab(400, 400, 0, -1.2, 0), '#1f3f8c']); for (let i = 0; i < 40; i++) { const s = i % 2 ? 1 : -1; flat.push([slab(2 + r() * 9, 0.3, (r() - 0.5) * 22, -1.18, s * (Z + 3 + i * 1.6)), '#ffd9c2']); }
    for (let z = -Z; z < Z; z += 0.8) flat.push([slab(2 * X, 0.76, 0, 0, z + 0.4), Math.round(z / 0.8) % 2 ? '#8f7cc0' : '#9a87ca']);
    court(scene, sport, doubles, flat, all, lit, { around: '#4a3f94', wide: '#1b8f9c', court: '#22a3ad', box: '#ff9b86' });
    const spots = people(all, lit, sport, r, { base: ['#6f60b0', '#5f519e'], seats: ['#ff9b86', '#2fb3ad'], strip: ['#ffd98a', '#ffd98a'] });
    const q = [[-X + 0.6, -Z + 0.6], [X - 0.6, -Z + 0.6], [X - 0.6, Z - 0.6], [-X + 0.6, Z - 0.6]], h = 4.4;
    for (const s of [-1, 1]) for (let z = -Z; z <= Z; z += 2) all.push([cyl(0.12, 0.12, 2.4, s * X, 0, z), '#e9e2ff'], [box(0.08, 0.1, 2, s * X, 1, z + 1), '#e9e2ff']);
    for (const [x, z] of q) all.push([cyl(0.09, 0.11, h, x, h / 2, z), '#e9e2ff']);
    q.forEach((p, i) => bulbs(lit, p, q[(i + 1) % 4], h, 20, ['#ffe2a8', '#ffd0a0']));
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + r() * 0.3, d = 45 + r() * 50, x = Math.sin(a) * d, z = Math.cos(a) * d; all.push([box(4.5, 0.8, 1.5, x, -0.8, z), '#f4eeff'], [new THREE.ConeGeometry(2, 6, 3).scale(1, 1, 0.12).translate(x, 2.8, z), ['#ff9b86', '#ffd98a', '#9fe3ea'][i % 3]]); lit.push([box(0.3, 0.3, 0.3, x, 0, z), '#ffe2a8']); }
    return finish(scene, flat, all, lit, spots, 57, 0.92, sun, 0x3f3f9a);
  },
};
