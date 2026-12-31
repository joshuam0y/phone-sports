// Pin the Tail on the big screen: a silly animal on a board in a party room, blindfolds, and everyone's tails.
// In the dark the picture slides along the wall (frame.shift).
// The picture is a square in the middle; x and y -1..1 match the core.
import { THREE, Stage, at as put, box, cyl, rng, roundedBox, sign, text } from './baseball-kit.js';
import { createCast, painted, withMap } from './scenery.js';
import { ANIMALS } from './donkey-core.js';

const SIZE = 4.2; // metres across the picture
const at = (x, y) => [(x * SIZE) / 2, (y * SIZE) / 2];

const SKY = [['#ffd1e6', '#a9e8ee'], ['#c9f0f2', '#ffe3ef'], ['#d9ccff', '#ffd1e6'], ['#a9e8ee', '#e4d9ff'], ['#ffe0ee', '#c6d8ff'], ['#bfeef0', '#ffd6ec']];
// Every animal is a pile of ovals, back to front: [x, y, width, height, colour, turn]. Facing right; `flip` turns it round.
const LEG = (list, y, w, h, c) => list.map((x) => [x, y, w, h, c]);
const BODY = [
  { hoof: '#5d5670', eye: [0.47, 0.34], mouth: [0.6, 0.15], parts: [...LEG([-0.22, 0.2], -0.42, 0.06, 0.22, '#8f88ad'), ...LEG([-0.06, 0.34], -0.43, 0.06, 0.22, '#a7a0c4'), [0.05, -0.05, 0.5, 0.3, '#b3acd0'], [0.05, -0.17, 0.36, 0.15, '#cbc5e2'], [0.3, 0.2, 0.15, 0.24, '#b3acd0', -0.5], [0.22, 0.36, 0.06, 0.2, '#5d5670', 0.5], [0.35, 0.58, 0.055, 0.17, '#a7a0c4', 0.2], [0.49, 0.58, 0.055, 0.17, '#b3acd0', -0.15], [0.35, 0.58, 0.028, 0.11, '#ff9cc4', 0.2], [0.49, 0.58, 0.028, 0.11, '#ff9cc4', -0.15], [0.44, 0.31, 0.2, 0.17, '#b3acd0', -0.4], [0.6, 0.19, 0.14, 0.1, '#eae5f5'], [0.66, 0.22, 0.014, 0.02, '#5d5670'], [0.57, 0.23, 0.014, 0.02, '#5d5670']] },
  { eye: [0.47, 0.22], mouth: [0.53, 0.0], parts: [...LEG([-0.2, 0.2], -0.42, 0.065, 0.17, '#ec7fa6'), ...LEG([-0.02, 0.36], -0.43, 0.065, 0.17, '#f79abb'), [0.02, -0.06, 0.52, 0.34, '#ffadc9'], [0.02, -0.2, 0.36, 0.16, '#ffc6da'], [0.33, 0.38, 0.08, 0.12, '#ec7fa6', 0.4], [0.55, 0.38, 0.08, 0.12, '#ec7fa6', -0.4], [0.46, 0.16, 0.24, 0.22, '#ffb8d1'], [0.62, 0.1, 0.11, 0.085, '#f27fa9'], [0.59, 0.1, 0.018, 0.03, '#a8416f'], [0.655, 0.1, 0.018, 0.03, '#a8416f'], [0.36, 0.08, 0.05, 0.035, '#ff8fb8']] },
  { eye: [0.55, 0.54], mouth: [0.66, 0.4], parts: [[-0.12, 0.34, 0.12, 0.32, '#ffb14a', 0.5], [-0.24, 0.26, 0.09, 0.26, '#ff8f5c', 0.8], ...LEG([-0.18, 0.18], -0.42, 0.08, 0.17, '#17a39b'), ...LEG([0, 0.32], -0.43, 0.08, 0.17, '#22bdb1'), [-0.46, 0.08, 0.2, 0.1, '#2cc9bb', -0.5], [0.02, -0.08, 0.46, 0.31, '#2cc9bb'], [0.1, -0.16, 0.3, 0.2, '#ffe6a3'], [0.24, 0.42, 0.05, 0.07, '#ff8f5c', 0.4], [0.22, 0.24, 0.05, 0.07, '#ff8f5c', 0.7], [0.36, 0.28, 0.15, 0.28, '#2cc9bb', -0.25], [0.45, 0.7, 0.035, 0.1, '#ffe6a3', 0.25], [0.57, 0.7, 0.035, 0.1, '#ffe6a3', -0.15], [0.52, 0.5, 0.2, 0.15, '#2cc9bb'], [0.68, 0.45, 0.12, 0.09, '#4fdccf'], [0.72, 0.49, 0.014, 0.018, '#0d6b66']] },
  { flip: true, eye: [0.5, 0.26], mouth: [0.5, 0.05], parts: [...LEG([-0.28, 0.16], -0.42, 0.1, 0.22, '#7d9be0'), ...LEG([-0.08, 0.32], -0.43, 0.1, 0.22, '#93aff0'), [-0.02, 0, 0.54, 0.38, '#9fbaf6'], [-0.02, -0.16, 0.4, 0.18, '#b8cdfb'], [0.72, -0.02, 0.07, 0.26, '#93aff0', -0.12], [0.77, -0.26, 0.09, 0.06, '#93aff0', -0.3], [0.48, 0.2, 0.26, 0.26, '#9fbaf6'], [0.62, 0.02, 0.04, 0.12, '#fffdf5', -0.7], [0.27, 0.2, 0.17, 0.26, '#7d9be0', 0.15], [0.28, 0.2, 0.11, 0.18, '#ffb3d2', 0.15]] },
  { flip: true, eye: [0.17, 0.36], eye2: [-0.09, 0.36], mouth: [0.04, 0.22], parts: [[0, -0.28, 0.36, 0.36, '#ffb057'], [0.02, -0.26, 0.2, 0.26, '#fff0d6'], [-0.24, -0.44, 0.16, 0.18, '#ffa03d'], [-0.12, -0.6, 0.13, 0.06, '#fff0d6'], [0.14, -0.6, 0.13, 0.06, '#fff0d6'], [-0.2, 0.58, 0.09, 0.17, '#ffb057', 0.35], [0.28, 0.58, 0.09, 0.17, '#ffb057', -0.35], [-0.19, 0.57, 0.045, 0.1, '#ff8fb8', 0.35], [0.27, 0.57, 0.045, 0.1, '#ff8fb8', -0.35], [0.04, 0.32, 0.32, 0.27, '#ffb057'], [0.04, 0.54, 0.025, 0.06, '#e8812a'], [-0.05, 0.53, 0.02, 0.05, '#e8812a'], [0.13, 0.53, 0.02, 0.05, '#e8812a'], [0.04, 0.23, 0.14, 0.1, '#fff0d6'], [0.04, 0.28, 0.03, 0.022, '#ff6fa3']] },
  { flip: true, hoof: '#ff8fc4', eye: [0.47, 0.36], mouth: [0.6, 0.18], parts: [...LEG([-0.24, 0.18], -0.42, 0.055, 0.22, '#e3dcfa'), ...LEG([-0.08, 0.32], -0.43, 0.055, 0.22, '#f5f1ff'), [0.03, -0.05, 0.5, 0.28, '#fbf8ff'], [0.3, 0.2, 0.15, 0.26, '#fbf8ff', -0.45], [0.12, 0.2, 0.09, 0.14, '#7ad9e0', 0.5], [0.19, 0.34, 0.09, 0.14, '#b99cf5', 0.5], [0.28, 0.48, 0.1, 0.13, '#ff8fc4', 0.4], [0.54, 0.7, 0.035, 0.18, '#ffd23f', -0.3], [0.36, 0.52, 0.045, 0.11, '#fbf8ff', 0.1], [0.45, 0.34, 0.18, 0.16, '#fbf8ff', -0.4], [0.6, 0.22, 0.12, 0.09, '#ffdcec'], [0.65, 0.24, 0.012, 0.016, '#a8416f'], [0.4, 0.25, 0.045, 0.03, '#ffb3d2']] },
];
/** The picture as a sticker: a white rim, soft light from the top left. happy: laughing, for when the lights come on. */
function animalArt(kind, happy) {
  return painted(768, 768, (c, w) => {
    const b = BODY[kind], way = b.flip ? -1 : 1, P = (x, y) => [((x * way + 1) / 2) * w, ((1 - y) / 2) * w], u = w / 2;
    const oval = (x, y, rx, ry, turn = 0) => { const [a, d] = P(x, y); c.beginPath(); c.ellipse(a, d, rx * u, ry * u, -turn * way, 0, 7); };
    const [top, low] = SKY[kind], sky = c.createLinearGradient(0, 0, 0, w); sky.addColorStop(0, top); sky.addColorStop(1, low); c.fillStyle = sky; c.fillRect(0, 0, w, w);
    // Things to remember the place by: a sun, clouds, a hill and flowers.
    c.fillStyle = '#fff3b8'; oval(-0.68, 0.7, 0.15, 0.15); c.fill();
    c.fillStyle = '#ffffffcc'; for (const [x, y, k] of [[-0.1, 0.84, 0.8], [0.8, 0.8, 1], [-0.86, 0.34, 0.7]]) for (const [dx, dy, r] of [[-0.09, 0, 0.06], [0, 0.03, 0.085], [0.09, 0, 0.06]]) { oval(x + dx * k, y + dy * k, r * k, r * k * 0.8); c.fill(); }
    c.fillStyle = '#7fdcc4'; oval(-0.3, -1.12, 1.3, 0.56); c.fill(); c.fillStyle = '#97e6d1'; oval(0.7, -1.2, 1, 0.58); c.fill();
    for (const [x, y, col] of [[-0.84, -0.74, '#ff8fc4'], [-0.5, -0.86, '#ffffff'], [0.5, -0.82, '#ffd23f'], [0.86, -0.72, '#ff8fc4']]) { c.fillStyle = col; for (let i = 0; i < 5; i++) { oval(x + Math.sin(i * 1.257) * 0.034, y + Math.cos(i * 1.257) * 0.034, 0.024, 0.024); c.fill(); } c.fillStyle = '#fff3b8'; oval(x, y, 0.02, 0.02); c.fill(); }
    c.fillStyle = '#ffffff'; for (const [x, y, rx, ry, , t] of b.parts) { oval(x, y, rx + 0.028, ry + 0.028, t); c.fill(); }
    for (const [x, y, rx, ry, col, t] of b.parts) {
      oval(x, y, rx, ry, t); c.fillStyle = col; c.fill(); if (Math.min(rx, ry) < 0.05) continue;
      const [a, d] = P(x, y), g = c.createRadialGradient(a - rx * u * 0.35, d - ry * u * 0.5, 0, a, d, Math.max(rx, ry) * u * 1.15); g.addColorStop(0, '#ffffff55'); g.addColorStop(0.55, '#ffffff00'); g.addColorStop(1, '#3a206033'); c.fillStyle = g; c.fill();
    }
    if (b.hoof) for (const [x, y, rx, ry] of b.parts.slice(0, 4)) { c.save(); oval(x, y, rx, ry); c.clip(); c.fillStyle = b.hoof; const [a, d] = P(x, y - ry * 0.68); c.fillRect(a - rx * u, d, rx * 2 * u, ry * u); c.restore(); }
    c.lineCap = 'round'; c.strokeStyle = '#3a2f5d';
    for (const e of [b.eye, b.eye2]) if (e) {
      const [a, d] = P(...e);
      if (happy) { c.lineWidth = 0.022 * u; c.beginPath(); c.arc(a, d + 0.02 * u, 0.045 * u, Math.PI * 1.12, Math.PI * 1.88); c.stroke(); continue; }
      c.fillStyle = '#fff'; oval(e[0], e[1], 0.055, 0.066); c.fill(); c.fillStyle = '#3a2f5d'; oval(e[0] + 0.012, e[1], 0.034, 0.045); c.fill(); c.fillStyle = '#fff'; oval(e[0], e[1] + 0.02, 0.012, 0.014); c.fill();
    }
    const [mx, my] = P(...b.mouth); c.lineWidth = 0.016 * u; c.beginPath();
    if (happy) { c.fillStyle = '#a8416f'; c.arc(mx, my - 0.01 * u, 0.06 * u, 0, Math.PI); c.closePath(); c.fill(); } else { c.arc(mx, my - 0.03 * u, 0.045 * u, 0.25 * Math.PI, 0.75 * Math.PI); c.stroke(); }
  });
}

// ---------- The tails: one for each animal, hanging down from the pin at 0,0. ----------
const curve = (pts, r, end = r) => {
  const line = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2] ?? 0))), n = 26, m = 8, g = new THREE.TubeGeometry(line, n, 1, m, false), pos = g.attributes.position, q = new THREE.Vector3();
  for (let i = 0; i <= n; i++) { const mid = line.getPointAt(i / n), k = r + (end - r) * (i / n); for (let j = 0; j <= m; j++) { const at = i * (m + 1) + j; q.fromBufferAttribute(pos, at).sub(mid).multiplyScalar(k).add(mid); pos.setXYZ(at, q.x, q.y, q.z); } }
  return g;
};
const ball = (x, y, rx, ry, turn = 0) => put(new THREE.SphereGeometry(1, 14, 10).scale(rx, ry, rx), x, y, 0, 0, 0, turn);
/** [geometry, 1 for the lighter colour] */
const TAILS = [
  () => [[curve([[0, 0], [-0.05, -0.2], [0.04, -0.42], [0, -0.58]], 0.045, 0.03), 0], [ball(0, -0.68, 0.085, 0.16), 1]],
  () => [[curve([...Array(15)].map((_, i) => [Math.sin(i * 0.9) * 0.11, -0.03 - i * 0.034, Math.cos(i * 0.9) * 0.07]), 0.045, 0.03), 0]],
  () => [[curve([[0, 0], [-0.08, -0.22], [0.06, -0.45], [0.2, -0.6]], 0.1, 0.035), 0], ...[[-0.13, -0.16, 1.4], [-0.1, -0.34, 1.9], [0.02, -0.52, 2.4]].map(([x, y, t]) => [put(new THREE.ConeGeometry(0.055, 0.13, 8), x, y, 0, 0, 0, t), 1]), [put(new THREE.ConeGeometry(0.11, 0.2, 4), 0.27, -0.67, 0, 0, 0, -2.4), 1]],
  () => [[curve([[0, 0], [0.03, -0.2], [-0.03, -0.45]], 0.055, 0.028), 0], [ball(-0.035, -0.52, 0.05, 0.1), 1]],
  () => [[curve([[0, 0], [0.1, -0.2], [-0.08, -0.42], [0.06, -0.62], [0.2, -0.6]], 0.07, 0.06), 0], [ball(0.21, -0.59, 0.068, 0.1, 1.3), 1]],
  () => [[-0.07, 0], [0, 1], [0.07, 0]].map(([x, tint], i) => [curve([[0, 0], [x * 1.4 - 0.06, -0.22], [x * 1.6 + 0.07, -0.46], [x * 2 - 0.05, -0.7 - i * 0.02]], 0.062, 0.02), tint]),
];
const tails = new Map(); // kind -> [plain, light], shared by everybody
const tailShape = (kind) => { if (!tails.has(kind)) tails.set(kind, TAILS[kind]()); return tails.get(kind); };

const FLOOR = -2.6;
/** A birthday party: striped wallpaper, a cake, presents, balloons and fairy lights. */
function buildRoom(st) {
  const r = rng(4), parts = [], plain = [];
  const paper = painted(512, 512, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#7a62b4' : '#6d55a6'; g.fillRect(i * w / 8, 0, w / 8, h); } for (let i = 0; i < 40; i++) { const x = (i % 8 + 0.5) * w / 8, y = (Math.floor(i / 8) + (i % 2 ? 0.25 : 0.75)) * h / 5; g.fillStyle = ['#ffd23f', '#ff8fb0', '#8fd8f0'][i % 3]; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5, q = k % 2 ? 5 : 12; g.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } g.fill(); } });
  paper.wrapS = paper.wrapT = THREE.RepeatWrapping; paper.repeat.set(5, 3);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(26, 14), withMap(new THREE.MeshLambertMaterial(), paper)); wall.position.set(0, 2.4, -0.45); wall.receiveShadow = true; st.scene.add(wall);
  const planks = painted(512, 512, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = ['#8a6cc0', '#7f61b6', '#9477c8'][i * 5 % 3]; g.fillRect(i * w / 8, 0, w / 8 - 2, h); g.fillStyle = '#6a4fa0'; g.fillRect(i * w / 8, (i * 211) % h, w / 8, 3); } });
  planks.wrapS = planks.wrapT = THREE.RepeatWrapping; planks.repeat.set(5, 2);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 10).rotateX(-Math.PI / 2), withMap(new THREE.MeshLambertMaterial(), planks)); floor.position.set(0, FLOOR, 4); floor.receiveShadow = true; st.scene.add(floor);
  parts.push([box(26, 0.34, 0.1, 0, FLOOR + 0.17, -0.38), '#fff6e0'], [box(26, 0.08, 0.14, 0, FLOOR + 0.36, -0.38), '#e8dcc0']);
  // A wooden frame round the picture.
  const edge = [], e = SIZE / 2 + 0.11; for (const s of [-1, 1]) edge.push([box(0.24, SIZE + 0.46, 0.2, s * e, 0, -0.06), '#ff8fc4'], [box(SIZE + 0.46, 0.24, 0.2, 0, s * e, -0.06), '#ff8fc4']);
  for (const a of [-1, 1]) for (const b of [-1, 1]) edge.push([put(new THREE.SphereGeometry(0.1, 10, 8), a * e, b * e, 0.08), '#ffd23f']);
  // Presents and a table with the cake
  const gift = (x, z, q, c, ribbon) => parts.push([box(q, q * 0.8, q, x, FLOOR + q * 0.4, z), c], [box(q * 1.02, q * 0.82, q * 0.18, x, FLOOR + q * 0.41, z), ribbon], [box(q * 0.18, q * 0.82, q * 1.02, x, FLOOR + q * 0.41, z), ribbon], ...[-1, 1].map((s) => [put(new THREE.TorusGeometry(q * 0.14, q * 0.05, 6, 12), x + s * q * 0.13, FLOOR + q * 0.9, z, 0, 0, s * 0.5), ribbon]));
  gift(-6.1, 0.4, 0.95, '#3bb7e0', '#fff6e0'); gift(-5.3, 1.1, 0.6, '#ff7ac8', '#ffd23f'); gift(-6.6, 1.4, 0.7, '#8be06a', '#ff5a36');
  parts.push([cyl(1.15, 1.2, 0.1, 6.1, FLOOR + 1.05, 0.7, 26), '#fff6e0'], [cyl(1.16, 1.3, 0.75, 6.1, FLOOR + 0.66, 0.7, 26), '#ff8fb0'], [cyl(0.5, 0.5, 0.34, 6, FLOOR + 1.27, 0.7, 22), '#ffd6e6'], [cyl(0.36, 0.36, 0.28, 6, FLOOR + 1.57, 0.7, 22), '#fffaf0'], [cyl(0.52, 0.52, 0.07, 6, FLOOR + 1.43, 0.7, 22), '#fffaf0']);
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, x = 6 + Math.cos(a) * 0.25, z = 0.7 + Math.sin(a) * 0.25; parts.push([cyl(0.022, 0.022, 0.2, x, FLOOR + 1.8, z, 6), ['#3bb7e0', '#ff5a36', '#8be06a'][i % 3]]); plain.push([put(new THREE.SphereGeometry(0.04, 6, 6).scale(1, 1.7, 1), x, FLOOR + 1.95, z), '#ffd98a']); }
  st.solid(parts, { flat: false });
  for (let i = 0; i < 26; i++) plain.push([put(new THREE.SphereGeometry(0.055, 8, 6), -6 + i * 0.48, 2.62 - Math.sin((i % 13) / 13 * Math.PI) * 0.22, -0.12), ['#ffe9a8', '#ffb0b0', '#b0e8ff', '#c8ffb8'][i % 4]]);
  st.solid(plain, { cast: false, receive: false, material: new THREE.MeshBasicMaterial({ vertexColors: true }) });
  // Balloons on strings
  const colors = ['#ff5a36', '#ffd23f', '#3bb7e0', '#8be06a', '#ff7ac8'], balloons = [];
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const g = new THREE.Group(); g.position.set(s * (3.5 + (i % 3) * 0.62 + r() * 0.2), 0.75 + (i >> 1) * 0.55 + r() * 0.3, -0.05 + (i % 2) * 0.25); st.solid([[new THREE.SphereGeometry(0.33, 18, 14).scale(1, 1.18, 1), colors[(i + (s > 0 ? 2 : 0)) % 5]], [put(new THREE.ConeGeometry(0.06, 0.09, 8), 0, -0.42, 0), colors[(i + (s > 0 ? 2 : 0)) % 5]], [cyl(0.008, 0.008, 1.5, 0, -1.2, 0, 4), '#fff6e0'], [put(new THREE.SphereGeometry(0.07, 8, 6).scale(1, 1.5, 0.4), -0.13, 0.17, 0.27), '#ffffff']], { parent: g, flat: false, receive: false }); st.scene.add(g); balloons.push([g, g.position.y, r() * 6]); }
  return { frame: st.solid(edge, { flat: false }), update(t) { for (const [g, y, k] of balloons) { g.position.y = y + Math.sin(t * 1.1 + k) * 0.06; g.rotation.z = Math.sin(t * 0.8 + k) * 0.06; } } };
}

export function createDonkeyScene(canvas, { players }) {
  const st = new Stage(canvas, { fov: 42, sky: 0x3a2f5d });
  st.light({ sky: 0xfff1dc, ground: 0x6a5a8a, ambient: 1.8, sun: 0xfff0d0, power: 1.6, from: [-4, 8, 8], area: 8 });
  const party = buildRoom(st), cast = createCast(st, players), folds = cast.list.map((c, i) => {
    const m = new THREE.Mesh(roundedBox(0.515, 0.15, 0.475, 0.05, 3), new THREE.MeshLambertMaterial({ color: players[i].color })); m.position.set(0, 0.27, 0); m.visible = false; c.head.add(m); return m;
  });
  const flags = []; for (let i = 0; i < 14; i++) flags.push([new THREE.ConeGeometry(0.16, 0.36, 3).rotateZ(Math.PI).translate(-4.5 + i * 0.7, 2.75 - Math.sin((i / 13) * Math.PI) * 0.25, -0.2), ['#ff5a36', '#ffd23f', '#3bb7e0', '#8be06a'][i % 4]]);
  st.solid(flags, { cast: false });

  // The picture, its frame and the tails already on it move together.
  const board = new THREE.Group(), card = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), new THREE.MeshBasicMaterial()), arts = new Map();
  st.scene.add(board); board.add(card, party.frame);
  const art = (kind, happy) => { const key = `${kind}/${happy ? 1 : 0}`; if (!arts.has(key)) arts.set(key, animalArt(kind, happy)); return arts.get(key); };
  let shownArt = '';
  const wear = (kind, happy) => { const key = `${kind}/${happy ? 1 : 0}`; if (key === shownArt) return; shownArt = key; card.material.map = art(kind, happy); card.material.needsUpdate = true; for (const [k, t] of arts) if (Number(k[0]) !== kind) { t.dispose(); arts.delete(k); } };
  const flat = (color, more) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, ...more });
  const ring = new THREE.Group(); ring.position.z = 0.03; board.add(ring);
  for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.245, 6, 1, i * Math.PI / 5, 0.4), new THREE.MeshBasicMaterial({ color: '#e0246f' })); ring.add(m); }
  const dark = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), flat('#0b0820')); dark.position.z = 0.3; board.add(dark);
  // In the dark a bright line shows where the picture is now.
  const glow = flat('#4fe3dc'), line = SIZE / 2 + 0.02; for (const k of [-1, 1]) for (const up of [0, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(up ? 0.05 : SIZE + 0.09, up ? SIZE + 0.09 : 0.05), glow); m.position.set(up ? k * line : 0, up ? 0 : k * line, 0.32); board.add(m); }

  const paint = players.map((p) => [0, 0.45].map((k) => { const c = new THREE.Color(p.color).lerp(new THREE.Color('#ffffff'), k), m = new THREE.MeshLambertMaterial({ color: c }); m.emissive.copy(c).multiplyScalar(0.45); return m; }));
  const pinHead = new THREE.SphereGeometry(0.075, 14, 10), white = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#777777' });
  /** A tail with its pin, in the colour of player i. The pin is the point that counts. */
  const tailFor = (i) => { const grp = new THREE.Group(), hang = new THREE.Group(), head = new THREE.Mesh(pinHead, white); head.position.z = 0.09; grp.add(hang, head); Object.assign(grp.userData, { i, hang, kind: -1, sway: 0, push: 0 }); return grp; };
  const shape = (m, kind) => { const u = m.userData; if (u.kind === kind) return; u.kind = kind; u.hang.clear(); for (const [geo, light] of tailShape(kind)) u.hang.add(new THREE.Mesh(geo, paint[u.i][light])); };
  const swing = (m, move, dt) => { const u = m.userData; u.push += (-u.sway * 60 - u.push * 5) * dt - move * 1.6; u.sway = Math.max(-1.1, Math.min(1.1, u.sway + u.push * dt)); u.hang.rotation.z = u.sway; };
  const make = (home) => players.map((p, i) => { const m = tailFor(i); m.visible = false; home.add(m); return m; });
  const held = make(st.scene), placed = make(board);
  const labels = players.map((p) => { const s = sign(st, 0.84, 0.21, 256, (c, w, h) => { c.fillStyle = p.color; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 20); c.fill(); text(c, p.name, w / 2, h / 2, 40, '#fff', 'center', w - 24); }); s.userData.set(p.name); s.material.transparent = true; s.visible = false; return s; });

  let spin = 0, gloom = 0, hop = 0, peek = 0, round = 0, kind = 0;
  const slid = [0, 0];
  function render(f, dt) {
    kind = f.animal ?? 0;
    const blind = f.ph === 'spin' || f.ph === 'blind', reveal = f.ph === 'reveal' || f.ph === 'over', order = f.order ?? [];
    const shown = f.ph === 'over' ? order : f.ph === 'reveal' ? order.slice(0, f.shown) : [];
    wear(kind, reveal && shown.length > 0);
    // The picture slides while the lights go out, and hops when a tail turns up on it.
    if (f.round !== round) { round = f.round; hop = 0; }
    slid.forEach((v, i) => { slid[i] += ((f.shift?.[i] ?? 0) - v) * (1 - Math.exp(-dt * 2.6)); });
    spin = f.ph === 'spin' ? spin + dt * 5 : 0; hop = Math.max(0, hop - dt * 1.5);
    const settled = f.ph === 'blind' || reveal; if (settled) { slid[0] = f.shift?.[0] ?? 0; slid[1] = f.shift?.[1] ?? 0; }
    const [bx, by] = at(slid[0], slid[1]); board.position.set(bx, by + Math.abs(Math.sin(hop * 9)) * hop * 0.16, 0);
    board.rotation.z = f.ph === 'spin' ? Math.sin(spin) * 0.16 * Math.max(0, 1 - f.t / 2.2) : Math.sin(hop * 14) * hop * 0.05;
    const [sx, sy] = at(...ANIMALS[kind].spot); ring.position.x = sx; ring.position.y = sy; ring.rotation.z = st.time * 0.5; ring.scale.setScalar(1 + Math.sin(st.time * 5) * 0.08); ring.visible = !blind && f.ph !== 'over';

    // The players stand on both sides, blindfolded while they search.
    gloom += ((blind ? 1 : 0) - gloom) * Math.min(1, dt * 6); peek += ((f.peek ? 1 : 0) - peek) * Math.min(1, dt * 14);
    dark.material.opacity = gloom * (1 - peek * 0.55); glow.opacity = gloom * 0.9;
    st.hemi.intensity = 1.8 - gloom * 0.95; st.sun.intensity = 1.6 - gloom * 0.8; party.update(st.time, gloom);
    const best = f.ph === 'over' ? Math.max(...(f.score ?? [0])) : null;
    cast.list.forEach((c, i) => {
      cast.keep(i); const s = i % 2 ? 1 : -1, k = i >> 1, row = k % 2;
      c.group.position.set(s * (2.95 + k * 0.62), FLOOR, 1.1 - row * 0.8); c.group.rotation.y = blind ? -s * 2.1 + Math.sin(st.time * 2 + i * 2) * (f.ph === 'spin' ? 2.4 : 0.15) : -s * 0.55;
      const won = f.ph === 'reveal' && f.shown >= order.length && i === order.at(-1);
      c.animate((best !== null && f.score?.[i] === best) || won ? 'cheer' : f.ph === 'reveal' && i % 3 === 0 ? 'laugh' : blind && i % 2 ? 'wave' : 'idle', st.time, dt); folds[i].visible = blind;
    });

    // Your tail is always where your phone points, in the dark too. When the lights come on they turn up on the picture one by one.
    const aiming = blind || f.ph === 'look' || f.ph === 'intro';
    held.forEach((m, i) => {
      const q = f.pins?.[i], u = m.userData; m.visible = aiming && Boolean(q) && f.on?.[i] !== false; if (!m.visible) { u.seen = false; return; }
      shape(m, kind); const [x, y] = at(q[0], q[1]), k = u.seen ? 1 - Math.exp(-dt * 22) : 1, before = m.position.x;
      m.position.x += (x - before) * k; m.position.y += (y - m.position.y) * k; m.position.z = q[2] ? 0.36 : 0.5; m.scale.setScalar(q[2] ? 0.8 : 1);
      swing(m, u.seen ? m.position.x - before : 0, dt); u.seen = true;
    });
    placed.forEach((m, i) => {
      const u = m.userData, q = shown.includes(i) ? (f.stuck ?? []).find((r) => r[0] === i && r[1] === f.round) : null; m.visible = Boolean(q); if (!q) { u.seen = false; return; }
      shape(m, kind); if (!u.seen) { u.seen = true; u.sway = 0.9; u.push = 0; u.grow = 0; }
      u.grow = Math.min(1, u.grow + dt * 5); const [x, y] = at(q[2], q[3]); m.position.set(x, y, 0.1 + shown.indexOf(i) * 0.02); m.scale.setScalar(0.4 + 0.6 * u.grow + Math.sin(u.grow * Math.PI) * 0.35); swing(m, 0, dt);
    });
    labels.forEach((s, i) => {
      if (aiming) { s.visible = held[i].visible && players.length > 1; if (s.visible) s.position.set(held[i].position.x, held[i].position.y + 0.2, 0.6); return; }
      s.visible = placed[i].visible; if (s.visible) s.position.set(board.position.x + placed[i].position.x, board.position.y + placed[i].position.y + 0.2, 0.4 + shown.indexOf(i) * 0.02);
    });

    if (f.ph === 'reveal') st.shot([(bx + sx) * 0.3, by * 0.8, 6.6], [(bx + sx) * 0.3, by * 0.8, 0], 2, dt, 42); else st.shot([0, 0.1, 7.4], [0, -0.1, 0], 3, dt, 42);
    st.render(dt);
  }
  function event(kind, words, who, f) {
    if (kind === 'show') hop = Math.max(hop, 0.55); if (kind === 'close') hop = 1;
    const q = kind === 'close' ? (f?.stuck ?? []).find((r) => r[1] === f.round && players[r[0]]?.id === who) : null;
    if (q) st.fx.emit(30, { x: board.position.x + (q[2] * SIZE) / 2, y: board.position.y + (q[3] * SIZE) / 2, z: 0.5 }, { colors: ['#ffd23f', '#ff5a36', '#ffffff'], speed: 1.6, up: 1.6, size: 0.08, life: 1.2, gravity: 2 });
    if (kind === 'over') for (const x of [-1.5, 0, 1.5]) st.fx.emit(40, { x, y: 2, z: 0.6 }, { colors: ['#ffd23f', '#ff5a36', '#3bb7e0', '#8be06a'], speed: 1.8, up: 2.2, size: 0.08, life: 2.4, gravity: 2 });
  }
  return { render, event, stage: st, resize: () => st.resize(), dispose() { for (const t of arts.values()) t.dispose(); arts.clear(); cast.dispose(); st.dispose(); } };
}
