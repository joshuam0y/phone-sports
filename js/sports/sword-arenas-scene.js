// The arenas of the fight, besides the platform over the water: a castle roof, a volcano and a city rooftop at night. Same measures everywhere:
// the ring is at height 0 and reaches 5.2 m to both sides, losers land 2.4 m lower, about 7 m from the middle. The camera looks to -z.
import { THREE, Crowd, at, box, cyl, roundedBox, rng } from './baseball-kit.js';
import { painted, paintSky, withMap } from './scenery.js';

const LOW = -2.3, TAU = Math.PI * 2, SHIRTS = ['#ff6f59', '#ffcf3f', '#1fb5a8', '#5b8def', '#ff8fb8', '#ffffff', '#8a63e8'];
const ground = (st, geo, map) => { const m = new THREE.Mesh(geo, withMap(new THREE.MeshLambertMaterial(), map)); m.receiveShadow = true; st.scene.add(m); return m; };
const rowOf = (n, from, to, y, z, a = 0) => Array.from({ length: n }, (_, i) => [from + (to - from) * i / (n - 1), y, z, a]);
const still = (st) => st.shadowAt(0, 0);

/** Late afternoon on top of the castle; hay carts stand on the lower roofs. */
export function castleRoof(st, { clouds }) {
  const undo = paintSky(st, [[0, '#4a78cf'], [0.38, '#9fb8e8'], [0.52, '#ffd9a0'], [0.6, '#ffe7bf'], [1, '#ffe7bf']]); st.scene.fog = new THREE.Fog('#ffe2b8', 40, 190);
  st.light({ sky: 0xfff0dd, ground: 0xc79a72, ambient: 1.7, sun: 0xffd9a0, power: 2.5, from: [-8, 13, 8], area: 7.5, map: 1024 });
  const sky = clouds(st, 22, 8), r = rng(14), parts = [], STONE = ['#e6cb9c', '#efd6a8', '#dcbf8e'], RED = '#c9403f', BLUE = '#4d7fd6', GOLD = '#ffcf3f', CREAM = '#fff3da';
  ground(st, new THREE.PlaneGeometry(10.6, 10.6).rotateX(-Math.PI / 2), painted(1024, 1024, (g, w) => {
    g.fillStyle = '#c4a67c'; g.fillRect(0, 0, w, w); const n = 14, q = w / n;
    for (let y = 0; y < n; y++) for (let x = -1; x < n; x++) { g.fillStyle = ['#ecd6ae', '#e2c99a', '#f2dfbb', '#dcc293'][Math.floor(r() * 4)]; g.beginPath(); g.roundRect((x + (y % 2) / 2) * q + 3, y * q + 3, q - 6, q - 6, 8); g.fill(); }
    const c = w / 2; g.lineWidth = 16; for (const [s, col] of [[400, RED], [372, GOLD]]) { g.strokeStyle = col; g.beginPath(); g.arc(c, c, s, 0, 7); g.stroke(); }
    g.fillStyle = RED; g.beginPath(); g.moveTo(c - 110, c - 130); g.lineTo(c + 110, c - 130); g.quadraticCurveTo(c + 110, c + 90, c, c + 150); g.quadraticCurveTo(c - 110, c + 90, c - 110, c - 130); g.fill(); g.strokeStyle = GOLD; g.lineWidth = 18; g.stroke();
    g.fillStyle = GOLD; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, e = i % 2 ? 34 : 76; g.lineTo(c + Math.sin(a) * e, c - 12 - Math.cos(a) * e); } g.fill();
  }));
  parts.push([box(10.6, 7, 10.6, 0, -3.52, 0), '#cfa977'], [box(10.9, 0.24, 10.9, 0, -0.16, 0), '#f6e3bf']);
  // the wall behind, with people on it, and two towers
  parts.push([box(15, 3.4, 1.6, 0, -0.6, -6.5), STONE[0]], [box(15, 0.16, 2, 0, 1.12, -6.5), '#f9e9ca']); for (let i = -5; i <= 5; i++) parts.push([box(0.8, 0.55, 0.3, i * 1.36, 1.45, -5.7), STONE[(i + 6) % 3]]);
  for (const s of [-1, 1]) {
    const x = s * 6.9; parts.push([cyl(1.5, 1.7, 9, x, 1, -7, 16), STONE[1]], [cyl(1.85, 1.5, 0.7, x, 5.6, -7, 16), '#f6e3bf'], [at(new THREE.ConeGeometry(2.1, 3.4, 16), x, 7.6, -7), s > 0 ? RED : BLUE], [cyl(0.05, 0.05, 1.4, x, 9.8, -7, 6), CREAM], [box(0.9, 0.5, 0.05, x + 0.5, 10.2, -7), GOLD], [box(0.5, 1, 0.2, x, 3, -5.45), '#5a4766']);
    for (const bx of [2.3, 4.5]) parts.push([box(0.95, 1.7, 0.06, s * bx, 0.2, -5.66), bx > 3 ? BLUE : RED], [box(0.95, 0.16, 0.08, s * bx, -0.55, -5.66), GOLD], [at(new THREE.OctahedronGeometry(0.24).scale(1, 1.3, 0.2), s * bx, 0.35, -5.64), CREAM]);
    parts.push([box(6.6, 5, 11, s * 8.7, LOW - 2.62, -0.6), '#c99f6c'], [box(0.4, 0.6, 11, s * 11.9, LOW + 0.1, -0.6), STONE[0]]); for (let i = 0; i < 5; i++) parts.push([box(0.45, 0.5, 1, s * 11.9, LOW + 0.6, -5 + i * 2.1), STONE[1]]);
    // the hay cart
    parts.push([box(3.6, 0.5, 2.8, s * 7.3, LOW - 0.05, 0), '#8f5832'], [at(new THREE.SphereGeometry(1, 18, 9).scale(1.75, 0.85, 1.35), s * 7.3, LOW + 0.1, 0), '#f2cf63']); for (let i = 0; i < 26; i++) { const a = r() * TAU, e = 0.4 + r() * 1.05; parts.push([at(box(0.06, 0.06, 0.7), 0, 0, 0, r() * 2, r() * 6).translate(s * 7.3 + Math.cos(a) * e * 1.2, LOW + 0.75 - e * e * 0.38, Math.sin(a) * e), i % 2 ? '#ffe08a' : '#dcb347']); }
    for (const z of [-1.5, 1.5]) parts.push([at(new THREE.TorusGeometry(0.5, 0.1, 8, 18), s * 7.3, LOW - 0.05, z), '#6b3f22']);
  }
  // the land far below
  parts.push([box(400, 1, 400, 0, -20, -90), '#8fc46a']); for (const [x, z, q, h, c] of [[-46, -90, 30, 17, '#7fb562'], [40, -96, 36, 22, '#8cbf77'], [2, -130, 46, 26, '#9fc79a'], [88, -70, 30, 15, '#86ba6e'], [-92, -66, 34, 18, '#93c283']]) parts.push([at(new THREE.SphereGeometry(1, 22, 10).scale(q, h, q * 0.6), x, -20, z), c]);
  for (let i = 0; i < 40; i++) { const x = (r() - 0.5) * 130, z = -32 - r() * 50, h = 2 + r() * 2; parts.push([at(new THREE.ConeGeometry(h * 0.6, h * 2, 7), x, -19 + h * 0.6, z), i % 2 ? '#5f9f48' : '#4c8a42']); }
  st.solid(parts, { cast: false }); const crowd = new Crowd(st, rowOf(15, -5.4, 5.4, 1.2, -6.6), 5);
  return { crowd, undo, update(dt) { sky.rotation.y += dt * 0.004; still(st); crowd.update(dt); } };
}

/** A round rock in the crater; glowing sparks rise all around. */
export function volcano(st, { sea }) {
  const undo = paintSky(st, [[0, '#2b1238'], [0.35, '#7a2440'], [0.52, '#f0672e'], [0.6, '#ff9b45'], [1, '#ff9b45']]); st.scene.fog = new THREE.Fog('#d9582e', 30, 150);
  st.light({ sky: 0xffd9c0, ground: 0xff7a3a, ambient: 1.75, sun: 0xffc48a, power: 2.2, from: [-7, 14, 9], area: 7.5, map: 1024 });
  const lava = sea(st, { deep: '#d3300c', shallow: '#ff9c1f', haze: '#d9582e' }), r = rng(23), parts = [], glow = [], ROCK = ['#5b4350', '#4c3745', '#6b4f59', '#3f2f3d'];
  ground(st, new THREE.CircleGeometry(5.25, 60).rotateX(-Math.PI / 2), painted(1024, 1024, (g, w) => {
    const c = w / 2; g.fillStyle = '#6a505a'; g.fillRect(0, 0, w, w); for (let i = 0; i < 260; i++) { const x = r() * w, y = r() * w, q = 20 + r() * 50; g.fillStyle = ['#745963', '#634a55', '#7d616a', '#5a434e'][i % 4]; g.beginPath(); for (let k = 0; k < 6; k++) g.lineTo(x + Math.cos(k * 1.05) * q * (0.7 + r() * 0.4), y + Math.sin(k * 1.05) * q * (0.7 + r() * 0.4)); g.fill(); }
    g.lineCap = 'round'; for (let i = 0; i < 11; i++) { const pts = []; let a = i / 11 * TAU, e = 500; while (e > 330) { pts.push([c + Math.cos(a) * e, c + Math.sin(a) * e]); e -= 26; a += (r() - 0.5) * 0.18; } for (const [lw, col] of [[16, '#c5330f'], [8, '#ff8a1f'], [3, '#ffe08a']]) { g.lineWidth = lw; g.strokeStyle = col; g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.stroke(); } }
    for (const [q, lw, col] of [[320, 14, '#ffb52e'], [292, 5, '#ffe9b0']]) { g.lineWidth = lw; g.strokeStyle = col; g.beginPath(); g.arc(c, c, q, 0, 7); g.stroke(); }
    g.fillStyle = '#ffb52e'; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.beginPath(); g.moveTo(c + Math.cos(a) * 170, c + Math.sin(a) * 170); g.quadraticCurveTo(c + Math.cos(a + 0.5) * 130, c + Math.sin(a + 0.5) * 130, c + Math.cos(a + 0.35) * 70, c + Math.sin(a + 0.35) * 70); g.quadraticCurveTo(c + Math.cos(a - 0.2) * 100, c + Math.sin(a - 0.2) * 100, c + Math.cos(a) * 170, c + Math.sin(a) * 170); g.fill(); }
  }));
  parts.push([at(new THREE.CylinderGeometry(5.25, 4.1, 3.4, 22), 0, -1.71, 0), ROCK[1]]); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; parts.push([at(new THREE.DodecahedronGeometry(0.42 + r() * 0.3, 0), Math.cos(a) * 5.1, -0.42, Math.sin(a) * 5.1), ROCK[i % 4]]); }
  // the mountain, its streams and the ledges with people
  for (const [x, z, q, h] of [[0, -78, 46, 46], [-58, -70, 30, 24], [60, -74, 32, 27]]) { parts.push([at(new THREE.CylinderGeometry(q * 0.16, q, h, 11, 1), x, h / 2 - 5, z), ROCK[x ? 3 : 1]]); glow.push([at(new THREE.CylinderGeometry(q * 0.15, q * 0.165, 1.2, 11), x, h - 5, z), '#ffd257']); if (x) for (const [a, len] of [[-0.35, 0.8], [0.12, 0.55], [0.5, 0.7]]) for (let k = 0; k < 9 * len; k++) { const u = k / 9, e = q * (0.165 + 0.84 * u), b = a + Math.sin(k * 1.3 + x) * 0.05; glow.push([at(new THREE.SphereGeometry(1, 7, 5).scale((0.5 + u * 0.9) * q / 34, h * 0.13, 0.7), x + Math.sin(b) * e, h - 5 - u * h, z + Math.cos(b) * e), k % 2 ? '#ff7a1c' : '#ffa52e']); } }
  const seats = []; for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.36, d = 12 + (i % 2) * 2.4, x = Math.sin(a) * d, z = -Math.cos(a) * d, y = LOW + 1.1 + (i % 3) * 0.5; parts.push([at(new THREE.CylinderGeometry(1.9, 2.5, 3, 9), x, y - 1.5, z), ROCK[i % 4]]); for (const k of [-1.05, -0.35, 0.35, 1.05]) seats.push([x + Math.cos(a) * k, y, z + Math.sin(a) * k, -a]); }
  for (let i = 0; i < 22; i++) { const s = i % 2 ? 1 : -1, x = s * (9.5 + r() * 26), z = 4 - r() * 44, q = 1 + r() * 2.4; if (Math.abs(x) < 13 && z > -4) continue; parts.push([at(new THREE.ConeGeometry(q, q * 3.2, 6), x, LOW + q * 1.1, z, 0, r() * 6, (r() - 0.5) * 0.2), ROCK[i % 4]]); }
  st.solid(parts, { cast: false }); st.solid(glow, { cast: false, receive: false, material: new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }) });
  const crowd = new Crowd(st, seats, 9), spot = { x: 0, y: LOW, z: 0 }, sparks = { colors: ['#ffd257', '#ff8a1f', '#ff5a24'], speed: 0.6, up: 3.4, size: 0.07, life: 2.6, gravity: 0.2, drag: 0.4 }; let next = 0;
  return { crowd, undo, update(dt) { lava(dt * 0.55); still(st); crowd.update(dt); if ((next -= dt) < 0) { next = 0.12; spot.x = (Math.random() < 0.5 ? -1 : 1) * (5.6 + Math.random() * 5); spot.z = 2 - Math.random() * 12; st.fx.emit(1, spot, sparks); } } };
}

/** High above the lights of a city; the roofs next door have a pool. */
export function city(st) {
  const undo = paintSky(st, [[0, '#0b1030'], [0.36, '#1f2560'], [0.54, '#5a3f8a'], [0.6, '#8a4f94'], [1, '#8a4f94']]); st.scene.fog = new THREE.Fog('#4a3a80', 45, 200);
  st.light({ sky: 0xc9d0ff, ground: 0x7a5fa8, ambient: 1.8, sun: 0xfff0d8, power: 2.1, from: [-6, 14, 9], area: 7.5, map: 1024 });
  const r = rng(41), parts = [], lit = [], PINK = '#ff5fa2', AQUA = '#4fe0ff', GOLD = '#ffd257';
  ground(st, new THREE.PlaneGeometry(10.6, 9.6).rotateX(-Math.PI / 2), painted(1024, 928, (g, w, h) => {
    g.fillStyle = '#5d6288'; g.fillRect(0, 0, w, h); g.strokeStyle = '#50557a'; g.lineWidth = 5; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(i * w / 6, 0); g.lineTo(i * w / 6, h); g.moveTo(0, i * h / 6); g.lineTo(w, i * h / 6); g.stroke(); }
    for (let i = 0; i < 1400; i++) { g.fillStyle = r() < 0.5 ? '#ffffff12' : '#1a1c3014'; g.fillRect(r() * w, r() * h, 4, 4); }
    const x = w / 2, y = h / 2; for (const [q, lw, col] of [[390, 26, GOLD], [340, 8, '#fff3da'], [150, 12, PINK]]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.arc(x, y, q, 0, 7); g.stroke(); }
    g.fillStyle = PINK; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, e = i % 2 ? 46 : 112; g.lineTo(x + Math.sin(a) * e, y - Math.cos(a) * e); } g.fill();
  }));
  parts.push([box(10.6, 30, 9.6, 0, -15.02, 0), '#4b4f78'], [box(10.9, 0.3, 9.9, 0, -0.2, 0), '#7a80ac']); for (let i = 0; i < 9; i++) for (const z of [-4.98, 4.98]) lit.push([box(0.7, 0.12, 0.08, -4.6 + i * 1.15, -0.2, z), i % 2 ? PINK : AQUA]);
  // next door: a pool on each side
  for (const s of [-1, 1]) {
    parts.push([box(7, 28, 9, s * 9, LOW - 14.1, 0), '#54588a'], [box(5.2, 0.16, 0.4, s * 8, LOW - 0.02, 3.2), '#fff3da'], [box(5.2, 0.16, 0.4, s * 8, LOW - 0.02, -3.2), '#fff3da'], [box(0.4, 0.16, 6.8, s * 10.7, LOW - 0.02, 0), '#fff3da'], [box(0.3, 0.16, 6.8, s * 5.6, LOW - 0.02, 0), '#fff3da']); lit.push([box(5, 0.06, 6.2, s * 8.1, LOW - 0.05, 0), '#35c4ea']); for (let i = 0; i < 5; i++) lit.push([box(3.6 - (i % 2), 0.02, 0.07, s * 8 + (r() - 0.5), LOW - 0.01, -2.4 + i * 1.2), '#a9f0ff']);
    parts.push([box(1.1, 0.25, 0.7, s * 11.6, LOW + 0.2, -1.6), '#ff8fb8'], [cyl(0.05, 0.05, 2.2, s * 11.6, LOW + 1, 1.6, 7), '#fff3da'], [at(new THREE.ConeGeometry(1.2, 0.5, 10), s * 11.6, LOW + 2.2, 1.6), PINK]);
  }
  // the roof behind with people, a water tower and lamps on a line
  parts.push([box(17, 24, 5, 0, -11.6, -9.6), '#454a78'], [box(17.2, 0.3, 0.3, 0, 0.5, -7.1), '#7a80ac'], [cyl(1.3, 1.3, 2.2, -6.4, 3.4, -10.4, 14), '#8f5832'], [at(new THREE.ConeGeometry(1.5, 0.9, 14), -6.4, 4.95, -10.4), '#5b3a2a']); for (const q of [-0.8, 0.8]) for (const e of [-0.8, 0.8]) parts.push([box(0.14, 2.2, 0.14, -6.4 + q, 1.4, -10.4 + e), '#3a3a55']);
  for (const x of [-5.1, 5.1]) parts.push([cyl(0.07, 0.09, 4, x, 2, -4.6, 8), '#3a3a55']); for (let i = 0; i <= 16; i++) { const u = i / 16; lit.push([at(new THREE.SphereGeometry(0.1, 8, 6), -5.1 + 10.2 * u, 3.9 - Math.sin(u * Math.PI) * 0.7, -4.6), [GOLD, PINK, AQUA][i % 3]]); }
  lit.push([at(new THREE.SphereGeometry(5, 22, 14), 38, 40, -120), '#fff3cf']); for (let i = 0; i < 90; i++) { const a = (r() - 0.5) * 2.6, d = 170; lit.push([box(0.5, 0.5, 0.5, Math.sin(a) * d, 26 + r() * 90, -Math.cos(a) * d), '#ffffff']); }
  st.solid(parts, { cast: false }); st.solid(lit, { cast: false, receive: false, material: new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }) });
  // the skyline: one box, many times
  const face = painted(128, 256, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); for (let y = 0; y < 16; y++) for (let x = 0; x < 6; x++) { g.fillStyle = r() < 0.45 ? '#2b2f5c' : ['#ffe39a', '#fff3cf', '#ffc46b'][Math.floor(r() * 3)]; g.fillRect(x * 21 + 5, y * 16 + 4, 12, 9); } }), N = 64;
  const towers = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), withMap(new THREE.MeshBasicMaterial(), face), N), o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < N; i++) { const near = i % 4 === 0, a = ((i * 0.618) % 1 - 0.5) * 2.7, d = near ? 27 + r() * 10 : 48 + r() * 70, w = 5 + r() * 6; o.position.set(Math.sin(a) * d, -34, -Math.cos(a) * d); o.rotation.y = -a * 0.6; o.scale.set(w, 34 + (near ? -7 + r() * 9 : r() * 34), w); o.updateMatrix(); towers.setMatrixAt(i, o.matrix); towers.setColorAt(i, c.set(['#6a6fb0', '#7a62a8', '#5a78b8', '#8a5f98'][i % 4])); }
  towers.frustumCulled = false; st.scene.add(towers);
  const crowd = new Crowd(st, [...rowOf(13, -4.6, 7.4, 0.42, -7.9), ...rowOf(11, -3.8, 6.8, 0.75, -9.2)], 12, SHIRTS);
  return { crowd, undo, update(dt) { still(st); crowd.update(dt); } };
}
