// Courts and their surroundings: one distinct setting per sport. Everything is generated.
import { keep } from '../look.js';
import * as THREE from '../../vendor/three.module.js';
import { SPORT } from './rally-core.js';
import { PLACES } from './rally-places.js';
import { lerp, rng, roundedBox, mergeColored } from '../scene-util.js';

const box = (w, h, d, x, y, z, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); return g.translate(x, y, z); };
const soft = (w, h, d, x, y, z, r = 0.08, ry = 0) => { const g = roundedBox(w, h, d, r, 2); if (ry) g.rotateY(ry); return g.translate(x, y, z); };
const cyl = (a, b, h, x, y, z, n = 10) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z);
const slab = (w, d, x, y, z) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z);
const lambert = (o = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
const glow = (o = {}) => new THREE.MeshBasicMaterial({ vertexColors: true, ...o });
function mesh(parts, mat = lambert(), { cast = false, receive = true } = {}) {
  const m = new THREE.Mesh(mergeColored(parts, true), mat); m.castShadow = cast; m.receiveShadow = receive; return m;
}
function sky(top, mid, low, r = 220) {
  const g = new THREE.SphereGeometry(r, 24, 24), p = g.attributes.position, c = new THREE.Color(), out = [];
  const [a, b, d] = [top, mid, low].map((v) => new THREE.Color(v));
  for (let i = 0; i < p.count; i++) { const h = p.getY(i) / r; if (h > 0.25) c.lerpColors(b, a, Math.min(1, (h - 0.25) / 0.6)); else c.lerpColors(d, b, Math.max(0, h) / 0.25); out.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(out, 3));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
}
function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const textured = (geo, texture, o = {}) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: texture, ...o })); m.material.userData.textures = [texture]; return m; };

/** Rows of blocky spectators. spots: [x, y, z, facing]. */
class Crowd {
  constructor(spots, seed, dim = 1) {
    const r = rng(seed), shirts = ['#e8432e', '#2878e0', '#ffc928', '#8a44cf', '#1f9d55', '#f27ab0', '#f5f5ee', '#19b5b1', '#ff8a3c'], skins = ['#ffdfc4', '#f0c08d', '#d99e6a', '#b97a4b', '#8d5524', '#5c3a21'], hats = ['#2a1a14', '#4e2f1c', '#d9b45b', '#ffffff', '#e8432e', '#2878e0'];
    this.spots = spots.map((s) => ({ s, ph: r() * 6.3, sp: 5 + r() * 3, k: 0.88 + r() * 0.25 }));
    const mat = () => keep(new THREE.MeshLambertMaterial()), n = spots.length;
    this.parts = [
      [new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.23, 0.2, 3, 9).scale(1.05, 1, 0.8).translate(0, 0.4, 0), mat(), n), shirts],
      [new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 10, 8).translate(0, 0.94, 0), mat(), n), skins],
      [new THREE.InstancedMesh(new THREE.SphereGeometry(0.24, 10, 5, 0, Math.PI * 2, 0, 1.4).rotateX(-0.4).translate(0, 0.96, -0.01), mat(), n), hats],
      [new THREE.InstancedMesh(mergeColored([[box(0.05, 0.06, 0.02, -0.08, 0.96, 0.21), '#111'], [box(0.05, 0.06, 0.02, 0.08, 0.96, 0.21), '#111']], true), mat(), n), ['#14161d']],
    ];
    this.group = new THREE.Group(); this.o = new THREE.Object3D(); this.frame = 0;
    const c = new THREE.Color();
    for (const [m, colors] of this.parts) { for (let i = 0; i < n; i++) m.setColorAt(i, c.set(colors[Math.floor(r() * colors.length)]).multiplyScalar(dim)); m.frustumCulled = false; this.group.add(m); }
    this.update(0, 0);
  }
  update(time, joy) {
    if (joy < 0.05 && this.frame++ % 4) return;
    this.spots.forEach(({ s, ph, sp, k }, i) => {
      const o = this.o, hop = Math.abs(Math.sin(time * sp + ph)) * 0.38 * joy + Math.sin(time * 1.6 + ph) * 0.015;
      o.position.set(s[0], s[1] + hop, s[2]); o.rotation.set(0, s[3] + Math.sin(time * 0.7 + ph) * 0.12, Math.sin(time * sp * 0.5 + ph) * 0.12 * joy); o.scale.setScalar(k); o.updateMatrix();
      for (const [m] of this.parts) m.setMatrixAt(i, o.matrix);
    });
    for (const [m] of this.parts) m.instanceMatrix.needsUpdate = true;
  }
}

/** Stepped stands along one side. Returns spectator spots. */
function stands(parts, { x = 0, z = 0, len, rows, face, base, seat, r, fill = 0.8, step = 0.95, rise = 0.5, start = 0.35 }) {
  const spots = [], sx = Math.sin(face), sz = Math.cos(face); // looking direction
  for (let i = 0; i < rows; i++) {
    const h = start + i * rise, cx = x - sx * i * step, cz = z - sz * i * step, w = Math.abs(sz) > 0.5 ? len : step, d = Math.abs(sz) > 0.5 ? step : len;
    parts.push([box(w, h, d, cx, h / 2, cz), i % 2 ? base[1] : base[0]], [box(Math.abs(sz) > 0.5 ? len : 0.3, 0.1, Math.abs(sz) > 0.5 ? 0.3 : len, cx - sx * 0.2, h + 0.2, cz - sz * 0.2), seat]);
    for (let a = -len / 2 + 0.5; a < len / 2 - 0.3; a += 0.82) if (r() < fill) spots.push([cx + (Math.abs(sz) > 0.5 ? a : 0), h, cz + (Math.abs(sz) > 0.5 ? 0 : a), face]);
  }
  return spots;
}

function net(sport, width, { tape = '#ffffff', mesh: col = '#20303a', post = '#e8eef5' } = {}) {
  const c = SPORT[sport], g = new THREE.Group(), badm = sport === 'badminton', h = c.net, low = badm ? 0.76 : c.top ? 0 : 0.02, w = width;
  const tex = canvasTexture(64, 64, (x) => { x.clearRect(0, 0, 64, 64); x.strokeStyle = col; x.lineWidth = 5; x.strokeRect(0, 0, 64, 64); });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; const cell = c.top ? 0.045 : 0.13; tex.repeat.set(w / cell, (h - low) / cell);
  const n = textured(new THREE.PlaneGeometry(w, h - low).translate(0, c.top + low + (h - low) / 2, 0), tex, { transparent: true, side: THREE.DoubleSide, opacity: 0.85 });
  const t = c.top ? 0.014 : 0.075, ps = c.top ? 0.02 : 0.055;
  const parts = [[box(w, t, t * 0.6, 0, c.top + h - t / 2, 0), tape]];
  for (const s of [-1, 1]) parts.push([cyl(ps, ps, h + (c.top ? 0.03 : 0.06), s * (w / 2 + ps), c.top + h / 2, 0), post]);
  if (!badm && !c.top) parts.push([box(0.06, h, 0.03, 0, h / 2, 0), tape]);
  g.add(n, mesh(parts, lambert(), { cast: true }));
  return g;
}
function lines(parts, list, color = '#ffffff', y = 0.02) { for (const [x1, z1, x2, z2, w = 0.07] of list) parts.push([slab(Math.abs(x2 - x1) + w, Math.abs(z2 - z1) + w, (x1 + x2) / 2, y, (z1 + z2) / 2), color]); }
function rect(w, l) { return [[-w / 2, -l / 2, w / 2, -l / 2], [-w / 2, l / 2, w / 2, l / 2], [-w / 2, -l / 2, -w / 2, l / 2], [w / 2, -l / 2, w / 2, l / 2]]; }

function light(scene, { sun, sunPos, sky: s, ground, hemi, power }, size) {
  const h = new THREE.HemisphereLight(s, ground, hemi), d = new THREE.DirectionalLight(sun, power);
  d.position.set(...sunPos); d.castShadow = true; d.shadow.mapSize.set(2048, 2048); d.shadow.bias = -0.0005; d.shadow.normalBias = 0.03;
  Object.assign(d.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 80 });
  scene.add(h, d, d.target); return d;
}

// ---- tennis: a stadium by the sea ------------------------------------------
function tennis(scene, r, doubles) {
  const c = SPORT.tennis, L = c.L, all = [], flat = [];
  scene.add(sky('#3fb8d8', '#a4e4ea', '#ffd0de')); scene.fog = new THREE.Fog('#ffd8e2', 70, 230);
  const sun = light(scene, { sun: 0xfff0cf, sunPos: [-14, 24, 9], sky: 0xdff3ff, ground: 0xe2b48c, hemi: 1.5, power: 2.3 }, 17);
  flat.push([slab(400, 400, 0, -0.06, 0), '#f1dba4'], [slab(400, 150, 0, -0.05, -120), '#1fa6c9'], [slab(400, 150, 0, -0.05, 120), '#1fa6c9'], [slab(400, 5, 0, -0.045, -45), '#c9f4f2'], [slab(400, 5, 0, -0.045, 45), '#c9f4f2']);
  flat.push([slab(20, L + 12.5, 0, 0, 0), '#4a3f8c'], [slab(c.W2, L, 0, 0.008, 0), '#1f97a6'], [slab(c.W, L, 0, 0.012, 0), '#27aab6']);
  lines(flat, [...rect(c.W2, L), [-c.W / 2, -L / 2, -c.W / 2, L / 2], [c.W / 2, -L / 2, c.W / 2, L / 2], [-c.W / 2, -c.service, c.W / 2, -c.service], [-c.W / 2, c.service, c.W / 2, c.service], [0, -c.service, 0, c.service], [0, -L / 2, 0, -L / 2 + 0.3], [0, L / 2, 0, L / 2 - 0.3]]);
  const spots = [], base = ['#fff3e0', '#ffe2c2'];
  for (const s of [-1, 1]) {
    spots.push(...stands(all, { x: s * 10.6, len: 22, rows: 5, face: -s * Math.PI / 2, base, seat: '#2a9d94', r }));
    spots.push(...stands(all, { z: s * (L / 2 + 8.6), len: 17, rows: 4, face: s > 0 ? Math.PI : 0, base, seat: '#ff7a59', r, start: 0.9 }));
    all.push([box(0.2, 0.9, 22, s * 10, 0.45, 0), '#3a2f6e'], [box(18, 0.95, 0.2, 0, 0.47, s * (L / 2 + 7.9)), '#3a2f6e']);
    // Striped awning over the side stands.
    for (let i = 0; i < 11; i++) all.push([new THREE.BoxGeometry(5.6, 0.1, 2).rotateZ(s * 0.16).translate(s * 13.4, 4.9, -10 + i * 2), i % 2 ? '#ffffff' : '#ff7a59']);
    for (const z of [-10.5, 0, 10.5]) all.push([cyl(0.1, 0.1, 5, s * 15.6, 2.5, z), '#ffffff']);
    // Umpire chair, only one side.
    if (s > 0) all.push([box(0.7, 0.1, 0.7, 6.4, 1.7, 0), '#ffffff'], [box(0.1, 0.8, 0.7, 6.7, 2.1, 0), '#ffffff'], ...[-1, 1].flatMap((a) => [-1, 1].map((b) => [box(0.07, 1.7, 0.07, 6.4 + a * 0.3, 0.85, b * 0.3), '#d9e4ea'])));
    if (s > 0) spots.push([6.4, 1.75, 0, -Math.PI / 2]);
  }
  for (let i = 0; i < 26; i++) { // palms along the beach
    const s = i % 2 ? 1 : -1, x = lerp(-42, 42, (i >> 1) / 12) + r() * 3, z = s * (27 + r() * 10), h = 5 + r() * 3.5, lean = (r() - 0.5) * 0.3;
    for (let j = 0; j < 5; j++) all.push([new THREE.CylinderGeometry(0.17, 0.22, h / 5 + 0.05, 7).translate(x + lean * j * j * 0.25, h * (j + 0.5) / 5, z), j % 2 ? '#8a7aa8' : '#9a8ab8']);
    for (let j = 0; j < 8; j++) all.push([new THREE.ConeGeometry(0.42, 2.7, 4).scale(1, 1, 0.25).translate(0, 1.3, 0).rotateX(1.95).rotateY(j * Math.PI / 4 + r()).translate(x + lean * 4, h + 0.1, z), j % 2 ? '#2f9e4b' : '#48bd5c']);
  }
  for (let i = 0; i < 7; i++) { const x = -70 + i * 23 + r() * 8, z = (i % 2 ? 1 : -1) * (80 + r() * 30); all.push([box(4.5, 0.7, 1.4, x, 0.3, z), '#ffffff'], [new THREE.ConeGeometry(2.1, 6.5, 3).scale(1, 1, 0.12).translate(x, 4.2, z), ['#ff7a59', '#ffd23f', '#ffffff'][i % 3]]); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28 + r(), d = 130 + r() * 30, y = 38 + r() * 26; for (let j = 0; j < 4; j++) all.push([soft(14 - j * 2, 5, 7, Math.sin(a) * d + (j - 1.5) * 7, y + (j % 2) * 2.2, Math.cos(a) * d, 2.2), '#ffffff']); }
  scene.add(mesh(flat), mesh(all, lambert(), { cast: true }), net('tennis', (doubles ? c.W2 : c.W) + 1.4));
  return { crowd: new Crowd(spots, 5), sun, clear: 0x8fd4fb };
}

// ---- pickleball: a park in the evening --------------------------------------------
function pickleball(scene, r) {
  const c = SPORT.pickleball, L = c.L, all = [], flat = [], spots = [];
  scene.add(sky('#5a4fc8', '#ff86ba', '#ffe0b8')); scene.fog = new THREE.Fog('#ffc4bc', 60, 190);
  const sun = light(scene, { sun: 0xfff2d0, sunPos: [12, 22, 10], sky: 0xe8f7ff, ground: 0x93c26c, hemi: 1.6, power: 2.2 }, 13);
  flat.push([slab(400, 400, 0, -0.05, 0), '#6fbf4f']);
  for (let i = -9; i <= 9; i++) if (i % 2) flat.push([slab(4, 80, i * 4, -0.04, 0), '#7bcb58']);
  flat.push([slab(4, 90, 12, -0.03, 0), '#ead9ae'], [slab(90, 4, 0, -0.028, -17), '#ead9ae'], [slab(90, 4, 0, -0.028, 17), '#ead9ae']);
  flat.push([slab(12.5, L + 7.6, 0, 0, 0), '#4b3f9e'], [slab(c.W, L, 0, 0.008, 0), '#23a7d8'], [slab(c.W, c.kitchen * 2, 0, 0.012, 0), '#ffc83d']);
  lines(flat, [...rect(c.W, L), [-c.W / 2, -c.kitchen, c.W / 2, -c.kitchen], [-c.W / 2, c.kitchen, c.W / 2, c.kitchen], [0, -L / 2, 0, -c.kitchen], [0, c.kitchen, 0, L / 2]]);
  for (const s of [-1, 1]) { // low fence, benches and fans
    for (let z = -11; z <= 11; z += 1.1) all.push([box(0.14, 0.95, 0.08, s * 6.7, 0.47, z), '#ffffff']);
    for (const y of [0.35, 0.75]) all.push([box(0.06, 0.1, 22.2, s * 6.7, y, 0), '#ffffff']);
    for (const z of [-7, -2.4, 2.4, 7]) {
      all.push([soft(0.6, 0.1, 3, s * 8, 0.5, z, 0.04), '#7f68c4'], [soft(0.1, 0.5, 3, s * 8.4, 0.85, z, 0.04), '#6a55ae'], [box(0.5, 0.5, 0.12, s * 8, 0.25, z - 1.2), '#4a4f57'], [box(0.5, 0.5, 0.12, s * 8, 0.25, z + 1.2), '#4a4f57']);
      for (let i = -1; i <= 1; i++) if (r() < 0.9) spots.push([s * 8, 0.42, z + i * 0.9, -s * Math.PI / 2]);
    }
    for (let i = 0; i < 12; i++) spots.push([s * (9.8 + r() * 1.6), 0.15, -10 + i * 1.8 + r(), -s * Math.PI / 2]);
    for (let i = 0; i < 9; i++) spots.push([-7 + i * 1.75 + r(), 0.12, s * (13.6 + r()), s > 0 ? Math.PI : 0]);
  }
  const leaf = ['#2fa79b', '#49bfae', '#7a5fc0', '#9a7fd6', '#f2a7b8', '#3a8fa8'];
  for (let i = 0; i < 74; i++) {
    const a = i / 74 * 6.283 + r() * 0.1, d = 25 + r() * 32, x = Math.sin(a) * d, z = Math.cos(a) * d * 1.05, h = 2.6 + r() * 2.2, col = leaf[Math.floor(r() * leaf.length)], w = 2.4 + r() * 1.6;
    all.push([box(0.5, h, 0.5, x, h / 2, z), '#5a4a80'], [soft(w, w * 0.8, w, x, h + w * 0.3, z, 0.4, r()), col], [soft(w * 0.68, w * 0.6, w * 0.68, x + 0.2, h + w * 0.85, z, 0.3, r()), new THREE.Color(col).multiplyScalar(1.12)]);
  }
  for (let i = 0; i < 9; i++) { // little houses behind the trees
    const a = i / 9 * 6.283 + 0.3, x = Math.sin(a) * 68, z = Math.cos(a) * 68, w = 9, col = ['#f7e3c4', '#f3b8a8', '#bcdcf2', '#f8efe2'][i % 4];
    all.push([box(w, 6, 7, x, 3, z, a), col], [new THREE.ConeGeometry(7.4, 4, 4).rotateY(Math.PI / 4 + a).translate(x, 8, z), '#6a4fa8']);
  }
  // Lemonade cart by the path.
  for (const [x, z, col] of [[-10.5, -14.6, '#ff6f61'], [11, 14.6, '#19b5b1']]) {
    all.push([soft(3, 1.2, 1.5, x, 1, z, 0.12), col], [box(3, 0.12, 1.7, x, 1.66, z), '#fff6df'], ...[-1, 1].map((s) => [cyl(0.05, 0.05, 1.5, x + s * 1.35, 2.4, z), '#ffffff']));
    for (let i = 0; i < 6; i++) all.push([box(0.56, 0.16, 2, x - 1.4 + i * 0.56, 3.15, z), i % 2 ? '#ffffff' : col]);
    all.push([soft(0.4, 0.5, 0.4, x - 0.7, 1.95, z, 0.1), '#ffe14d'], [soft(0.4, 0.5, 0.4, x + 0.1, 1.95, z, 0.1), '#ffb3c7']);
  }
  scene.add(mesh(flat), mesh(all, lambert(), { cast: true }), net('pickleball', c.W + 0.6, { mesh: '#26224d' }));
  return { crowd: new Crowd(spots, 9), sun, clear: 0xa9e0ff };
}

// ---- badminton: a big evening hall -----------------------------------------
function badminton(scene, r, doubles) {
  const c = SPORT.badminton, L = c.L, all = [], flat = [], lit = [], spots = [];
  scene.background = new THREE.Color('#101a3c'); scene.fog = new THREE.Fog('#101a3c', 30, 75);
  const sun = light(scene, { sun: 0xffffff, sunPos: [3, 24, 6], sky: 0xb9ccff, ground: 0x4a3f7a, hemi: 1.15, power: 2.3 }, 12);
  for (let i = -12; i <= 12; i++) flat.push([slab(1.6, 46, i * 1.6, -0.02, 0), i % 2 ? '#6f5f9c' : '#7a6aa8']);
  flat.push([slab(9.6, L + 5, 0, 0, 0), '#4a3a8c'], [slab(c.W2, L, 0, 0.008, 0), '#1b8f9c'], [slab(c.W, L, 0, 0.012, 0), doubles ? '#1b8f9c' : '#22a3ad']);
  const lx = c.W / 2, b = L / 2 - c.longDoubles;
  lines(flat, [...rect(c.W2, L), [-lx, -L / 2, -lx, L / 2], [lx, -L / 2, lx, L / 2], [-3.05, -c.short, 3.05, -c.short], [-3.05, c.short, 3.05, c.short], [-3.05, -b, 3.05, -b], [-3.05, b, 3.05, b], [0, -L / 2, 0, -c.short], [0, c.short, 0, L / 2]], '#ffffff');
  const base = ['#27346b', '#212c5d'];
  for (const s of [-1, 1]) {
    spots.push(...stands(all, { x: s * 9, len: 22, rows: 7, face: -s * Math.PI / 2, base, seat: '#ffb52e', r, fill: 0.72, rise: 0.62, start: 0.7 }));
    spots.push(...stands(all, { z: s * (L / 2 + 8.2), len: 18, rows: 6, face: s > 0 ? Math.PI : 0, base, seat: '#ff5a7a', r, fill: 0.72, rise: 0.62, start: 0.9 }));
    // Glowing boards around the floor.
    for (let i = 0; i < 11; i++) lit.push([box(0.12, 0.62, 1.9, s * 8.35, 0.34, -10 + i * 2), ['#ff4f79', '#2ec4ff', '#ffc52e'][i % 3]]);
    for (let i = 0; i < 8; i++) lit.push([box(1.9, 0.72, 0.12, -7 + i * 2, 0.38, s * (L / 2 + 7.5)), ['#2ec4ff', '#ffc52e', '#ff4f79'][i % 3]]);
    all.push([box(0.6, 14, 50, s * 18, 7, 0), '#1a2550'], [box(40, 14, 0.6, 0, 7, s * 24), '#1a2550']);
    for (let i = 0; i < 7; i++) { // hanging banners and lamps
      const z = -12 + i * 4, col = ['#ff4f79', '#ffc52e', '#2ec4ff', '#7bdc5a'][i % 4];
      all.push([box(0.1, 3.4, 1.5, s * 17.3, 8.6, z), col], [new THREE.ConeGeometry(0.53, 0.9, 4).rotateX(Math.PI).rotateY(Math.PI / 4).scale(0.15, 1, 2).translate(s * 17.3, 6.5, z), col]);
    }
    for (let i = 0; i < 6; i++) { const x = -10 + i * 4; all.push([box(1.5, 3.4, 0.1, x, 9, s * 23.4), ['#2ec4ff', '#ff4f79', '#ffc52e'][i % 3]]); }
    all.push([box(0.3, 0.3, 40, s * 4.6, 11.4, 0), '#3b4a86']);
    for (let i = 0; i < 5; i++) { all.push([box(1.5, 0.3, 0.8, s * 4.6, 11.05, -12 + i * 6), '#2a3566']); lit.push([box(1.3, 0.06, 0.62, s * 4.6, 10.88, -12 + i * 6), '#fffbe8']); }
  }
  for (let i = 0; i < 8; i++) all.push([box(34, 0.35, 0.35, 0, 11.9, -17.5 + i * 5), '#33417a']);
  all.push([box(40, 0.4, 50, 0, 14, 0), '#141d44']);
  scene.add(mesh(flat), mesh(all, lambert()), mesh(lit, glow({ fog: false }), { receive: false }), net('badminton', 6.1, { mesh: '#1c1740' }));
  // Soft cones of light from the rig.
  const beam = new THREE.Mesh(new THREE.ConeGeometry(3.6, 11, 20, 1, true).translate(0, 5.4, 0), new THREE.MeshBasicMaterial({ color: 0xcfe0ff, transparent: true, opacity: 0.035, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  for (const s of [-1, 1]) for (const z of [-6, 6]) { const m = beam.clone(); m.position.set(s * 4.6, 0, z); scene.add(m); }
  beam.material.needsUpdate = true;
  return { crowd: new Crowd(spots, 13, 0.72), sun, clear: 0x101a3c };
}

// ---- table tennis: a rooftop party at dusk ---------------------------------
function tabletennis(scene, r) {
  const c = SPORT.tabletennis, all = [], flat = [], lit = [], spots = [], L = c.L, W = c.W;
  scene.add(sky('#2a1b66', '#b0459b', '#ff9b5e')); scene.fog = new THREE.Fog('#8b3d8c', 45, 190);
  const sun = light(scene, { sun: 0xffe2c4, sunPos: [-5, 13, 6], sky: 0xe9c9ff, ground: 0x6b4a8a, hemi: 1.55, power: 2 }, 7);
  for (let x = -6; x < 6; x++) for (let z = -6; z < 6; z++) flat.push([slab(1.5, 1.5, x * 1.5 + 0.75, 0, z * 1.5 + 0.75), (x + z) & 1 ? '#5a3f94' : '#654aa3']);
  flat.push([slab(5, 8.4, 0, 0.006, 0), '#e8518d'], [slab(4.7, 8.1, 0, 0.01, 0), '#f56a9f']);
  // Table
  const top = c.top;
  all.push([box(W, 0.06, L, 0, top - 0.03, 0), '#1668d8'], [box(W * 0.9, 0.09, L * 0.92, 0, top - 0.1, 0), '#143a7a']);
  for (const x of [-1, 1]) for (const z of [-1, 1]) all.push([box(0.09, top - 0.1, 0.09, x * W * 0.38, (top - 0.1) / 2, z * L * 0.36), '#e9edf5']);
  const ln = []; lines(ln, [[-W / 2 + 0.02, -L / 2 + 0.02, W / 2 - 0.02, -L / 2 + 0.02, 0.035], [-W / 2 + 0.02, L / 2 - 0.02, W / 2 - 0.02, L / 2 - 0.02, 0.035], [-W / 2 + 0.02, -L / 2 + 0.02, -W / 2 + 0.02, L / 2 - 0.02, 0.035], [W / 2 - 0.02, -L / 2 + 0.02, W / 2 - 0.02, L / 2 - 0.02, 0.035], [0, -L / 2, 0, L / 2, 0.012]], '#ffffff', top + 0.004);
  for (const s of [-1, 1]) { // parapet, planters, guests
    all.push([box(0.4, 0.9, 18.4, s * 9.2, 0.45, 0), '#3d2a72'], [box(18.8, 0.9, 0.4, 0, 0.45, s * 9.2), '#3d2a72'], [box(0.55, 0.1, 18.7, s * 9.2, 0.94, 0), '#f7c98b'], [box(18.9, 0.1, 0.55, 0, 0.94, s * 9.2), '#f7c98b']);
    for (const z of [-7.6, 7.6]) { const x = s * 7.6; all.push([soft(1.3, 0.8, 1.3, x, 0.4, z, 0.1), '#ff9f43']); for (let i = 0; i < 7; i++) all.push([new THREE.ConeGeometry(0.22, 1.7, 4).translate(0, 0.8, 0).rotateX(0.5).rotateY(i * 0.9).translate(x, 0.8, z), i % 2 ? '#2fae63' : '#3fcf78']); }
    for (let i = 0; i < 8; i++) spots.push([s * (4.2 + r() * 0.5), 0.12, -4 + i * 1.12 + r() * 0.3, -s * Math.PI / 2]);
    for (let i = 0; i < 8; i++) spots.push([s * (5.7 + r() * 0.7), 0.35, -4.4 + i * 1.2 + r() * 0.3, -s * Math.PI / 2]);
    for (let i = 0; i < 8; i++) spots.push([-4.4 + i * 1.25 + r() * 0.3, 0.12, s * (7.2 + r() * 0.8), s > 0 ? Math.PI : 0]);
    all.push([box(2.6, 0.24, 11, s * 6.4, 0.12, 0), '#4a3585']);
  }
  // String lights on poles.
  const bulbs = ['#ffd45e', '#ff7ab8', '#63e0ff', '#9dff8a'], pole = [[-8.6, -8.6], [8.6, -8.6], [8.6, 8.6], [-8.6, 8.6]];
  for (const [x, z] of pole) all.push([cyl(0.09, 0.11, 5, x, 2.5, z), '#f7c98b']);
  const cable = (a, b2, n) => { for (let i = 0; i <= n; i++) { const t = i / n, y = 4.9 - Math.sin(t * Math.PI) * 0.8; lit.push([new THREE.IcosahedronGeometry(0.13, 1).translate(lerp(a[0], b2[0], t), y, lerp(a[1], b2[1], t)), bulbs[i % 4]]); if (i < n) { const t2 = (i + 1) / n, y2 = 4.9 - Math.sin(t2 * Math.PI) * 0.8, dx = lerp(a[0], b2[0], t2) - lerp(a[0], b2[0], t), dz = lerp(a[1], b2[1], t2) - lerp(a[1], b2[1], t), l = Math.hypot(dx, y2 - y, dz); all.push([new THREE.CylinderGeometry(0.018, 0.018, l, 4).rotateX(Math.PI / 2).lookAt(new THREE.Vector3(dx, y2 - y, dz)).translate(lerp(a[0], b2[0], (t + t2) / 2), (y + y2) / 2, lerp(a[1], b2[1], (t + t2) / 2)), '#2a1b4d']); } } };
  for (let i = 0; i < 4; i++) cable(pole[i], pole[(i + 1) % 4], 16);
  // City skyline with lit windows.
  const tex = canvasTexture(128, 256, (x, w, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) for (let j = 0; j < 16; j++) { const v = r(); if (v < 0.3) { x.fillStyle = v < 0.2 ? '#ffd98a' : v < 0.25 ? '#8fe3ff' : '#ff9fc6'; x.fillRect(i * 16 + 4, j * 16 + 4, 8, 9); } } });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const mats = ['#4a2f7d', '#5b3589', '#3c2a72'].map((col) => { const m = new THREE.MeshLambertMaterial({ color: col, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.8 }); m.userData.textures = [tex]; return m; });
  for (let i = 0; i < 36; i++) {
    const a = i / 36 * 6.283 + r() * 0.08, d = 42 + r() * 60, h = 9 + r() * 17 + (r() < 0.2 ? 9 : 0), w = 6 + r() * 6;
    const g = new THREE.BoxGeometry(w, h, w), uv = g.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) * Math.round(w / 5), uv.getY(j) * Math.round(h / 12));
    const m = new THREE.Mesh(g, mats[i % 3]); m.position.set(Math.sin(a) * d, h / 2 - 13, Math.cos(a) * d); m.rotation.y = a; scene.add(m);
  }
  scene.add(mesh(flat), mesh(all, lambert(), { cast: true }), mesh(ln, glow(), { receive: false }), mesh(lit, glow({ fog: false }), { receive: false }), net('tabletennis', W + 0.16, { mesh: '#0d1b3a' }));
  return { crowd: new Crowd(spots, 21, 0.95), sun, clear: 0xb0459b };
}

export function buildVenue(sportId, scene, { doubles = false, court = 'home' } = {}) {
  const v = PLACES[court]?.(scene, rng(77), sportId, doubles) ?? { tennis, pickleball, badminton, tabletennis }[sportId](scene, rng(77), doubles);
  scene.add(v.crowd.group);
  return v;
}

// for other courts (volley-scene.js)
export { glow, net, box, soft, cyl, slab, lambert, mesh, sky, canvasTexture, textured, Crowd, stands, lines, rect, light };
