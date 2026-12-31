// Trees and big scenery of the golf courses. Trees are 1 m tall and scaled by their height.
import * as THREE from '../vendor/three.module.js';
import { mergeColored, rng } from './scene-util.js';

const trunk = (r0, r1, h, color) => [new THREE.CylinderGeometry(r0, r1, h, 6).translate(0, h / 2 - 0.01, 0), color];
const cone = (r, h, y) => new THREE.ConeGeometry(r, h, 7).rotateY(y * 9).translate(0, y, 0);
const blob = (r, x, y, z) => new THREE.IcosahedronGeometry(r, 1).rotateY(x * 7 + y).translate(x, y, z);

export function pineGeometry() {
  return mergeColored([
    [new THREE.CylinderGeometry(0.03, 0.045, 0.26, 6).translate(0, 0.12, 0), 0x8a5a34],
    [cone(0.25, 0.38, 0.36), 0x2a8443], [cone(0.2, 0.34, 0.57), 0x33974c], [cone(0.14, 0.32, 0.84), 0x40ab58],
  ]);
}
export function roundGeometry() {
  return mergeColored([
    [new THREE.CylinderGeometry(0.035, 0.055, 0.45, 6).translate(0, 0.21, 0), 0x94623a],
    [blob(0.225, 0, 0.64, 0), 0x4fb445], [blob(0.16, 0.12, 0.52, 0.06), 0x45a63e],
    [blob(0.15, -0.12, 0.54, -0.07), 0x4aad42], [blob(0.17, 0.02, 0.83, 0.02), 0x62c652],
  ]);
}
function snowPine() {
  const parts = [trunk(0.03, 0.045, 0.26, 0x6d4a35)];
  for (const [r, h, y, c] of [[0.25, 0.38, 0.36, 0x2b7358], [0.2, 0.34, 0.57, 0x31805f], [0.14, 0.32, 0.84, 0x3a8f6a]]) parts.push([cone(r, h, y), c], [cone(r * 0.72, h * 0.66, y + h * 0.175), 0xf6faff]);
  return mergeColored(parts);
}
function cactus() {
  const c = 0x4f9a55, limb = (r, h, x, y, z) => new THREE.CapsuleGeometry(r, h, 2, 7).translate(x, y, z);
  const elbow = (x0, x1, y, r) => new THREE.CapsuleGeometry(r, Math.abs(x1 - x0), 2, 6).rotateZ(Math.PI / 2).translate((x0 + x1) / 2, y, 0);
  return mergeColored([
    [limb(0.075, 0.86, 0, 0.46, 0), c], [elbow(0, 0.17, 0.42, 0.045), 0x468c4c], [limb(0.048, 0.24, 0.18, 0.55, 0), 0x57a65d],
    [elbow(0, -0.16, 0.56, 0.042), 0x468c4c], [limb(0.044, 0.18, -0.17, 0.66, 0), 0x57a65d],
    [blob(0.03, 0.02, 0.98, 0.02), 0xff6f91], [blob(0.024, 0.18, 0.73, 0.01), 0xffd23f], [blob(0.022, -0.17, 0.81, 0), 0xff6f91],
  ], false);
}
function palm() {
  const parts = [];
  for (let i = 0; i < 6; i++) parts.push([new THREE.CylinderGeometry(0.027 - i * 0.0015, 0.034 - i * 0.0015, 0.15, 7).translate(Math.sin(i * 0.33) * 0.05, 0.07 + i * 0.135, 0), i % 2 ? 0xa87844 : 0x94683a]);
  for (let i = 0; i < 9; i++) {
    const g = new THREE.PlaneGeometry(0.34, 0.1, 3, 1).translate(0.17, 0, 0).rotateX(-Math.PI / 2), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), z = p.getZ(k); p.setZ(k, z * (1 - x * 2.4)); p.setY(k, x * 0.35 - x * x * 2.1 - Math.abs(z) * 0.5); }
    const back = g.clone(); back.index.array.reverse(); // seen from below as well
    const turn = i * 0.698 + (i % 2) * 0.2, c = i % 2 ? 0x4fae4a : 0x3f9742;
    for (const q of [g, back]) parts.push([q.rotateY(turn).translate(0.05, 0.86 + (i % 3) * 0.02, 0), c]);
  }
  parts.push([blob(0.03, 0.08, 0.82, 0.03), 0x8a5a2c], [blob(0.03, 0.03, 0.82, -0.04), 0x8a5a2c]);
  return mergeColored(parts);
}
function crystal() {
  const gem = (r, h, x, z, tilt, c) => [new THREE.CylinderGeometry(0, r, h * 0.35, 5).translate(0, h * 0.82, 0).rotateZ(tilt).translate(x, 0, z), c, new THREE.CylinderGeometry(r, r * 0.6, h * 0.65, 5).translate(0, h * 0.32, 0).rotateZ(tilt).translate(x, 0, z)];
  const parts = [];
  for (const [r, h, x, z, t, c, d] of [[0.13, 1, 0, 0, 0, 0x6ff4ff, 0x2fa9e0], [0.09, 0.62, 0.12, 0.05, -0.3, 0xff8df0, 0xc64fd6], [0.08, 0.55, -0.12, 0.02, 0.32, 0xb49cff, 0x6f5ae0], [0.06, 0.4, 0.02, 0.14, -0.1, 0xfff0a0, 0xe0a84a]]) { const [top, , body] = gem(r, h, x, z, t); parts.push([top, c], [body, d]); }
  return mergeColored(parts);
}
function lantern() {
  return mergeColored([trunk(0.02, 0.035, 0.6, 0x3a2f7a), [blob(0.2, 0, 0.7, 0), 0xff7ae6], [blob(0.13, 0.14, 0.56, 0.05), 0xff9ff0], [blob(0.12, -0.14, 0.58, -0.05), 0xc05ce6], [blob(0.13, 0.01, 0.88, 0), 0xffc4f6]]);
}
export const TREES = { pine: pineGeometry, round: roundGeometry, snowpine: snowPine, cactus, palm, crystal, lantern };

// ---- scenery beyond the green ------------------------------------------
const box = (w, h, d, x, y, z, turn = 0) => new THREE.BoxGeometry(w, h, d).rotateY(turn).translate(x, y, z);
const roof = (w, h, d, x, y, z) => new THREE.CylinderGeometry(0, Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).scale(w, h, d).translate(x, y + h / 2, z);

function club(add) {
  add(box(26, 7, 11, 0, 3.5, 0), 0xfff6e2); add(box(9, 10, 12, -7, 5, 0.6), 0xfffaf0); add(roof(30, 5.5, 15, 0, 7, 0), 0xd8503a); add(roof(12, 6, 15, -7, 10, 0.6), 0xe25f45);
  add(box(27, 0.5, 5, 0, 3.6, 7.6), 0xd8503a); for (let i = -3; i <= 3; i++) add(box(0.4, 3.6, 0.4, i * 4.2, 1.8, 9.6), 0xffffff);
  for (let i = -2; i <= 2; i++) { add(box(2.4, 2, 0.2, i * 4.6 + 1, 5.4, 5.6), 0x7fc4e8); add(box(2.4, 2.4, 0.2, i * 4.6 + 1, 1.6, 5.6), 0x7fc4e8); }
  add(box(0.3, 8, 0.3, -7, 19, 0.6), 0xffffff); add(box(3, 1.8, 0.1, -5.4, 22, 0.6), 0xffc83d);
}
function arch(add) {
  const bands = [0xb04e30, 0xd9764a, 0xc05c38, 0xe89a64, 0xb8553a], r = rng(8);
  const column = (x, z, w, h) => { for (let i = 0; i < 7; i++) { const k = i / 7, q = w * (1.25 - k * 0.45) * (0.94 + r() * 0.14); add(new THREE.CylinderGeometry(q * 0.95, q, h / 7 + 0.2, 8).rotateY(r() * 3).translate(x + r() * 0.8, h * (k + 1 / 14), z), bands[i % 5]); } };
  column(-13, 0, 6, 26); column(13, 0, 7, 25);
  for (let i = 0; i < 11; i++) { const a = Math.PI * i / 10; add(new THREE.IcosahedronGeometry(6.2 - Math.sin(a) * 1.8, 1).scale(1.05, 0.8, 0.9).rotateY(i).translate(-Math.cos(a) * 13, 25 + Math.sin(a) * 8, 0), bands[i % 5]); }
  column(58, -24, 11, 46); column(-64, -34, 14, 38); column(-88, -10, 8, 54); column(92, -4, 9, 30);
}
function chalets(add) {
  const home = (x, z, s, turn) => {
    const m = new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z), put = (g, c) => add(g.scale(s, s, s).applyMatrix4(m), c);
    const gable = (w, h, d, y) => { const g = new THREE.CylinderGeometry(1, 1, 1, 3).rotateX(Math.PI / 2).rotateZ(Math.PI).scale(w / 1.732, h / 1.5, d); g.computeBoundingBox(); return g.translate(0, y - g.boundingBox.min.y, 0); };
    put(box(12, 6, 10, 0, 3, 0), 0x9a5f38); put(box(12.3, 0.5, 10.3, 0, 3.1, 0), 0x7a4628); put(gable(17, 7, 12.5, 5.6), 0x6d3f26); put(gable(17.6, 7.4, 11.4, 6.3), 0xf8fbff);
    for (const k of [-3.4, 0, 3.4]) { put(box(1.8, 1.7, 0.3, k, 4.4, 5.05), 0xffd76a); if (k) put(box(1.8, 1.7, 0.3, k, 1.6, 5.05), 0xffd76a); }
    put(box(1.9, 2.8, 0.3, 0, 1.4, 5.05), 0x4c2c1b); put(box(1.5, 5, 1.5, 3.6, 10.5, -2), 0x8a8fa0); put(box(1.9, 0.6, 1.9, 3.6, 13.1, -2), 0xffffff);
  };
  home(-4, 0, 1.25, 0.12); home(27, -12, 1, -0.35); home(-34, -9, 1.05, 0.4); home(52, -30, 0.9, -0.5);
}
/** A ring of towers with lit windows; the big wheel is added by scene-world.js because it turns. */
function city(add) {
  const r = rng(12), glow = [0x5cf5ff, 0xff7ae6, 0xffe96b, 0xb9a4ff];
  for (let i = 0; i < 34; i++) {
    const x = (i - 16.5) * 17 + r() * 8, z = -34 - r() * 70 + Math.abs(i - 16.5) * 4, w = 11 + r() * 9, h = 24 + r() * 62 * (1 - Math.abs(i - 16.5) / 28), c = glow[i % 4];
    add(box(w, h, w, x, h / 2, z), [0x1c1650, 0x241b60, 0x171246][i % 3]); add(box(w + 0.6, 0.9, w + 0.6, x, h, z), c);
    for (let y = 5; y < h - 5; y += 5) for (let k = -1; k <= 1; k++) if (r() < 0.55) add(new THREE.PlaneGeometry(w * 0.2, 2).translate(x + k * w * 0.3, y, z + w / 2 + 0.15), r() < 0.7 ? 0xffd98a : c);
  }
}
/** Beach houses on legs in the shallow water, on both sides of a pink and white lighthouse on its own little island. */
function stilts(add) {
  add(new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(24, 3.4, 17), 0xffcbd9);
  for (let i = 0; i < 6; i++) add(new THREE.CylinderGeometry(4.3 - (i + 1) * 0.32, 4.3 - i * 0.32, 5, 28).translate(0, 5 + i * 5, 0), i % 2 ? 0xffffff : 0xff6fa8);
  add(new THREE.CylinderGeometry(3.7, 3.7, 0.7, 28).translate(0, 32.6, 0), 0xffffff); add(new THREE.CylinderGeometry(1.9, 1.9, 3.4, 20).translate(0, 34.4, 0), 0xfff0a6);
  add(new THREE.SphereGeometry(2.5, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 36, 0), 0x23b8b8); add(new THREE.SphereGeometry(0.5, 12, 8).translate(0, 38.8, 0), 0xffffff);
  const home = (x, z, s, wall, top) => {
    const put = (g, c) => add(g.scale(s, s, s).translate(x, 0, z), c);
    for (const a of [-4.4, 4.4]) for (const b of [-3, 3]) put(new THREE.CylinderGeometry(0.35, 0.35, 5, 10).translate(a, 2.4, b), 0xffffff);
    put(box(13, 0.6, 10, 0, 4.9, 0.6), 0xffffff); put(box(9.6, 5, 7, 0, 7.6, 0), wall);
    put(new THREE.CylinderGeometry(3.9, 3.9, 11, 24, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).rotateX(Math.PI / 2).scale(1, 0.75, 1.05).translate(0, 10, 0), top);
    for (const k of [-2.9, 2.9]) put(box(1.9, 1.9, 0.2, k, 7.9, 3.55), 0xc9f7ff); put(box(1.8, 3.4, 0.2, 0, 6.9, 3.55), 0xffffff);
  };
  home(-46, 4, 1.25, 0x7fe3da, 0xffffff); home(-78, -12, 1.35, 0xffd3a8, 0xff8fb8); home(48, 2, 1.25, 0xffa9c8, 0xffffff); home(82, -14, 1.4, 0xc9b4ff, 0xffffff); home(-112, -26, 1.4, 0xff9fc0, 0x2fc4bf); home(118, -28, 1.4, 0x8fe6d2, 0xff8fb8);
}
/** A row of rounded pastel hotels with a stripe of light along every floor. */
function hotels(add) {
  const r = rng(21), walls = [0xffb0cc, 0xfff3ea, 0x9fe8de, 0xffcfae, 0xd6c0ff, 0xffffff], lights = [0xff3f9a, 0x20d8e0, 0xffd45e, 0xa06bff], drum = (R, h, x, y, z) => new THREE.CylinderGeometry(R, R, h, 24).translate(x, y, z);
  for (let i = 0; i < 15; i++) {
    const x = (i - 7) * 25 + r() * 3, z = -8 - Math.abs(i - 7) * 1.5 - r() * 8, w = 15 + r() * 4, h = 17 + Math.floor(r() * 4) * 4.6 + (i % 4 === 1 ? 10 : 0), wall = walls[i % 6], c = lights[i % 4], q = 4.5;
    add(box(w - q, h, 12, x, h / 2, z), wall); for (const k of [-1, 1]) add(drum(q, h, x + k * (w / 2 - q / 2), h / 2, z + 6 - q), wall);
    for (let y = 5; y < h - 2; y += 4.6) { add(box(w - q, 0.4, 0.3, x, y + 2.7, z + 6.15), c); for (const k of [-1, 1]) add(drum(q + 0.12, 0.4, x + k * (w / 2 - q / 2), y + 2.7, z + 6 - q), c); for (let k = -1; k <= 1; k++) add(box(2.1, 2.2, 0.2, x + k * (w - q) * 0.31, y + 0.9, z + 6.05), r() < 0.7 ? 0xfff0b4 : 0x8fdcf0); }
    add(box(w * 0.34, 7, 3, x, h + 1.5, z + 5), 0xffffff); add(new THREE.CylinderGeometry(w * 0.17, w * 0.17, 3, 20, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).translate(x, h + 5, z + 5), 0xffffff); add(box(0.7, 7.5, 0.3, x, h + 2.4, z + 6.7), c);
    add(box(w + 1, 0.7, 3.4, x, 3.6, z + 7.6), 0xffffff);
  }
}
export const PROPS = { club, arch, chalets, city, stilts, hotels };

export function wheelGeometry() {
  const parts = [], c = [0x5cf5ff, 0xff7ae6, 0xffe96b, 0xb9a4ff];
  parts.push([new THREE.TorusGeometry(22, 0.5, 6, 48), 0x5cf5ff], [new THREE.TorusGeometry(18, 0.3, 6, 48), 0xff7ae6], [new THREE.CylinderGeometry(2, 2, 2, 16).rotateX(Math.PI / 2), 0xffe96b]);
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; parts.push([new THREE.BoxGeometry(0.3, 22, 0.3).translate(0, 11, 0).rotateZ(a), 0x7a6ae0], [new THREE.IcosahedronGeometry(1.7, 1).translate(Math.sin(a) * 22, Math.cos(a) * 22, 0), c[i % 4]]); }
  return mergeColored(parts);
}
