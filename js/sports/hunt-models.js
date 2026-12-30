// Everything one can meet on the hunting ride, each a single mesh (wings apart), looking at the cart (+z) or to the right (+x) when it runs across.
import { THREE, at, box, cyl, mergeColored, roundedBox, rng } from './baseball-kit.js';

const ball = (q, sx = 1, sy = 1, sz = 1, n = 14) => new THREE.SphereGeometry(q, n, Math.round(n * 0.7)).scale(sx, sy, sz);
const cone = (q, h, n = 8) => new THREE.ConeGeometry(q, h, n);
const INK = '#1d1a2b', WHITE = '#ffffff', CREAM = '#fff3da', RED = '#e8483a', GOLD = '#ffc928', BROWN = '#8a5a3a', DARK = '#6b4329';
const put = (g, x, y, z) => g.translate(x, y, z);
const eyes = (out, x, y, z, q, gap) => { for (const s of [-1, 1]) out.push([put(ball(q), x + s * gap, y, z), WHITE], [put(ball(q * 0.62), x + s * gap * 0.94, y, z + q * 0.55), INK]); };
/** Seen from the side: one eye on each side of the head. */
const sideEyes = (out, x, y, z, q) => { for (const s of [-1, 1]) out.push([put(ball(q), x, y, s * z), WHITE], [put(ball(q * 0.62), x + q * 0.35, y, s * (z + q * 0.45)), INK]); };

function duck(gold) {
  const c = gold ? GOLD : '#3aa0dc', d = gold ? '#f0a810' : '#2a7fb8', h = gold ? '#ffdf6b' : '#1f8f5a', out = [];
  out.push([ball(0.5, 1.3, 0.82, 0.85), c], [put(ball(0.4, 1.2, 0.65, 0.8), 0.05, -0.14, 0), CREAM], [put(cyl(0.17, 0.24, 0.42, 0, 0, 0, 10).rotateZ(-0.7), 0.55, 0.28, 0), h], [put(ball(0.28), 0.78, 0.48, 0), h],
    [put(cone(0.13, 0.4).rotateZ(-Math.PI / 2).scale(1, 0.6, 1.2), 1.14, 0.42, 0), '#ff9d2e'], [put(cone(0.2, 0.55, 5).rotateZ(Math.PI / 2 - 0.35), -0.8, 0.18, 0), d]);
  sideEyes(out, 0.87, 0.56, 0.2, 0.085); if (gold) for (const k of [-0.14, 0, 0.14]) out.push([put(cone(0.06, 0.2, 5), 0.74 + k * 0.6, 0.83, k), '#fff6b0']);
  return out;
}
const wing = (c, d) => [[put(ball(0.4, 0.8, 0.14, 1.15), 0, 0, 0.42), c], [put(ball(0.3, 0.75, 0.13, 1.2), -0.1, -0.02, 0.75), d]];
function rabbit() {
  const out = [[ball(0.42, 1.2, 0.95, 0.85), '#c9a27c'], [put(ball(0.27), 0.45, 0.32, 0), '#d8b48f'], [put(ball(0.16), -0.52, 0.1, 0), WHITE], [put(ball(0.3, 1.1, 0.8, 0.8), 0.08, -0.12, 0), CREAM], [put(ball(0.07), 0.72, 0.3, 0), '#ff7a93']];
  for (const s of [-1, 1]) out.push([put(ball(0.11, 0.7, 2.7, 0.55).rotateZ(0.35), 0.28, 0.76, s * 0.12), '#c9a27c'], [put(ball(0.06, 0.7, 2.9, 0.5).rotateZ(0.35), 0.32, 0.76, s * 0.15), '#ffb3c0'], [put(ball(0.17, 1.7, 0.6, 0.8), -0.18, -0.36, s * 0.24), '#b98f68']);
  sideEyes(out, 0.55, 0.4, 0.2, 0.08); return out;
}
function deer() {
  const out = [[ball(0.62, 1.35, 0.78, 0.7, 16), '#c47f45'], [put(cyl(0.17, 0.27, 0.85, 0, 0, 0, 10).rotateZ(-0.5), 0.86, 0.5, 0), '#c47f45'], [put(ball(0.3, 1.35, 0.95, 0.85), 1.2, 0.92, 0), '#d08e52'], [put(ball(0.12), 1.58, 0.86, 0), INK], [put(ball(0.45, 1.2, 0.7, 0.72), 0.1, -0.18, 0), CREAM], [put(ball(0.14), -0.86, 0.2, 0), WHITE]];
  for (const s of [-1, 1]) { out.push([put(ball(0.12, 0.6, 1.5, 0.4).rotateX(s * 0.7), 1.02, 1.2, s * 0.3), '#c47f45']); for (const x of [-0.55, 0.5]) out.push([cyl(0.09, 0.07, 0.95, x, -0.72, s * 0.24, 7), '#a96a37'], [cyl(0.08, 0.09, 0.14, x, -1.16, s * 0.24, 7), INK]);
    for (const [x, y, l, r] of [[1.02, 1.45, 0.6, 0.25], [0.9, 1.72, 0.36, 0.95], [1.12, 1.78, 0.34, -0.5]]) out.push([put(cyl(0.035, 0.05, l, 0, 0, 0, 6).rotateZ(r).rotateX(s * 0.35), x, y, s * 0.26), '#f0dcb4']); }
  for (const [x, y] of [[-0.3, 0.3], [0, 0.38], [-0.5, 0.12], [0.25, 0.3]]) for (const s of [-1, 1]) out.push([put(ball(0.07), x, y, s * 0.38), CREAM]);
  sideEyes(out, 1.3, 1.02, 0.23, 0.085); return out;
}
function target() {
  const out = [[box(0.16, 4, 0.1, 0, -2.5, -0.12), DARK]];
  [[0.8, RED], [0.6, WHITE], [0.4, RED], [0.2, GOLD]].forEach(([q, c], i) => out.push([cyl(q, q, 0.1, 0, 0, 0, 26).rotateX(Math.PI / 2).translate(0, 0, i * 0.035), c])); return out;
}
function balloon() {
  const out = [[ball(0.72, 1, 1.15, 1, 18), '#b04be0'], [put(cone(0.13, 0.2), 0, -0.86, 0), '#8c30ba'], [cyl(0.015, 0.015, 0.7, 0, -1.25, 0, 5), WHITE], [put(roundedBox(0.52, 0.46, 0.46, 0.05, 2), 0, -1.8, 0), GOLD], [box(0.13, 0.48, 0.48, 0, -1.8, 0), RED], [put(ball(0.16, 0.7, 1.4, 0.3), -0.28, 0.32, 0.58), '#e3b0ff']];
  const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, q = i % 2 ? 0.15 : 0.34; star[i ? 'lineTo' : 'moveTo'](Math.sin(a) * q, Math.cos(a) * q); }
  out.push([new THREE.ExtrudeGeometry(star, { depth: 0.06, bevelEnabled: false }).toNonIndexed().translate(0, 0, 0.7), '#fff2a0']); return out;
}
/** A raccoon who stole the picnic. */
function bandit() {
  const F = '#8d939f', out = [[ball(0.5, 1, 1.05, 0.8), F], [put(ball(0.36, 0.95, 1, 0.6), 0, -0.05, 0.22), '#d8dbe2'], [put(ball(0.44, 1.15, 0.92, 0.9), 0, 0.72, 0.02), '#a4aab6'], [put(ball(0.39, 1.2, 0.36, 0.7), 0, 0.77, 0.16), '#2c2b3a'], [put(ball(0.18, 1, 0.8, 1), 0, 0.58, 0.36), WHITE], [put(ball(0.07), 0, 0.64, 0.53), INK]];
  for (const s of [-1, 1]) out.push([put(cone(0.15, 0.28, 6), s * 0.33, 1.14, 0), F], [put(ball(0.15, 0.8, 1.7, 0.8).rotateZ(s * 0.9), s * 0.5, 0.02, 0.2), F], [put(ball(0.19, 1, 0.7, 1.4), s * 0.22, -0.52, 0.1), '#2c2b3a']);
  eyes(out, 0, 0.79, 0.4, 0.095, 0.17); out.push([put(roundedBox(0.62, 0.36, 0.4, 0.05, 2), 0, -0.04, 0.55), '#c98d4b'], [put(ball(0.13), -0.14, 0.2, 0.55), RED], [put(ball(0.12), 0.12, 0.2, 0.5), '#6cc24a'], [box(0.66, 0.07, 0.44, 0, 0.06, 0.55), WHITE]);
  return out;
}
function pinecone() {
  const out = [[ball(0.42, 1, 1.3, 1), BROWN]]; for (let k = 0; k < 5; k++) for (let i = 0; i < 8; i++) { const a = (i + k * 0.5) * Math.PI / 4, q = [0.3, 0.44, 0.46, 0.4, 0.24][k]; out.push([put(cone(0.13, 0.2, 4), Math.sin(a) * q, 0.42 - k * 0.22, Math.cos(a) * q), k % 2 ? '#b57c4c' : '#a06a3e']); } return out;
}
const spot = () => [[new THREE.TorusGeometry(0.56, 0.13, 8, 26), '#ffe14d'], [new THREE.TorusGeometry(0.28, 0.1, 8, 20), '#ff5a36'], [ball(0.13), WHITE]];
const heart = () => { const s = new THREE.Shape(); s.moveTo(0, -0.34); s.bezierCurveTo(-0.62, 0.06, -0.36, 0.5, 0, 0.2); s.bezierCurveTo(0.36, 0.5, 0.62, 0.06, 0, -0.34); return [[new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false }).translate(0, 0, -0.06), '#ff5fa2']]; };

/** The Goose King: grumpy, enormous, with a crown. Looks at the cart. */
function king() {
  const W = '#f7f4ee', out = [[ball(1.7, 1.05, 0.95, 1.1, 24), W], [put(ball(1.25, 1, 0.9, 0.75, 24), 0, -0.25, 1.12), '#fffdf8'], [put(cyl(0.42, 0.62, 1.7, 0, 0, 0, 14).rotateX(0.28), 0, 1.75, 0.75), W], [put(ball(0.68, 1, 0.95, 1.05, 20), 0, 2.75, 1), W],
    [put(cone(0.42, 1.1, 12).rotateX(Math.PI / 2).scale(1.1, 0.55, 1), 0, 2.6, 1.95), '#ff9d2e'], [put(cone(0.36, 0.8, 12).rotateX(Math.PI / 2).scale(1, 0.4, 1), 0, 2.36, 1.8), '#e27d14'], [cyl(0.5, 0.44, 0.36, 0, 3.42, 0.95, 20), GOLD]];
  for (let i = 0; i < 7; i++) { const a = i * Math.PI * 2 / 7; out.push([put(cone(0.13, 0.42, 5), Math.sin(a) * 0.43, 3.76, 0.95 + Math.cos(a) * 0.43), GOLD], [put(ball(0.08), Math.sin(a) * 0.43, 3.99, 0.95 + Math.cos(a) * 0.43), i % 2 ? RED : '#4aa3ff']); }
  for (const s of [-1, 1]) out.push([put(ball(0.19), s * 0.33, 2.92, 1.55), WHITE], [put(ball(0.11), s * 0.31, 2.9, 1.7), INK], [put(box(0.46, 0.1, 0.14).rotateZ(s * -0.45), s * 0.34, 3.14, 1.62), INK], [put(ball(0.45, 0.9, 0.4, 1.3), s * 0.6, -1.65, 0.6), '#ff9d2e']);
  out.push([put(new THREE.CylinderGeometry(1.25, 2, 2.6, 16, 1, true, Math.PI * 0.62, Math.PI * 0.76), 0, 0.3, -0.35), '#b3243a']); return out;
}
const kingWing = () => { const out = []; for (let i = 0; i < 5; i++) out.push([put(ball(0.62, 1.9 - i * 0.18, 0.2, 0.6), 1.2 + i * 0.12, -i * 0.12, -0.5 + i * 0.36), i % 2 ? '#e9e4d8' : '#fffdf8']); return out; };
/** The friendly horse that pulls the cart, from behind. */
function horse() {
  const C = '#b06f3f', out = [[ball(0.72, 0.9, 0.92, 1.35, 18), C], [put(cyl(0.24, 0.36, 1, 0, 0, 0, 12).rotateX(-0.7), 0, 0.72, -1.05), C], [put(ball(0.3, 0.85, 1, 1.5), 0, 1.2, -1.6), C]];
  for (const s of [-1, 1]) out.push([put(cone(0.1, 0.32, 6), s * 0.16, 1.58, -1.42), C], [put(box(0.05, 0.05, 2.2), s * 0.72, -0.05, 0.6), DARK]);
  for (let i = 0; i < 7; i++) out.push([put(ball(0.17, 0.6, 1, 1), 0, 1.5 - i * 0.14, -1.35 + i * 0.13), '#f4e2b8']);
  out.push([put(ball(0.2, 0.7, 2.1, 0.7), 0, -0.05, 0.98), '#f4e2b8'], [new THREE.TorusGeometry(0.7, 0.06, 6, 24).scale(0.94, 0.96, 1).translate(0, 0, -0.35), RED]); return out;
}
/** The front of the cart: a rail with two lamps, low enough to look over. */
function cart() {
  const out = [];
  for (let i = 0; i < 9; i++) out.push([put(roundedBox(0.42, 0.46, 0.09, 0.03, 2), -1.84 + i * 0.46, 1.06, -1.9), i % 2 ? '#c98a4f' : '#bb7c43']);
  out.push([put(roundedBox(4.4, 0.13, 0.22, 0.05, 2), 0, 1.33, -1.9), RED]);
  for (const s of [-1, 1]) out.push([cyl(0.05, 0.06, 0.7, s * 2.05, 1.5, -1.95, 8), DARK], [put(ball(0.15), s * 2.05, 1.95, -1.95), '#fff0a8'], [cyl(0.05, 0.19, 0.12, s * 2.05, 2.1, -1.95, 10), DARK]);
  return out;
}

/** A hunting rifle that lies on the rail and points at +z: wooden stock, dark barrel, a little sight on top. */
function rifle() {
  return [[put(roundedBox(0.075, 0.13, 0.5, 0.03, 2), 0, -0.03, -0.1), '#8a4f28'], [put(roundedBox(0.07, 0.085, 0.42, 0.03, 2), 0, -0.02, 0.3), '#a5642f'], [put(cyl(0.022, 0.026, 0.95, 0, 0, 0, 10).rotateX(Math.PI / 2), 0, 0.045, 0.62), '#2b3038'], [put(roundedBox(0.06, 0.07, 0.26, 0.02, 2), 0, 0.045, 0.06), '#3a4049'],
    [put(cyl(0.028, 0.028, 0.34, 0, 0, 0, 12).rotateX(Math.PI / 2), 0, 0.13, 0.08), '#22262d'], [put(cyl(0.04, 0.032, 0.08, 0, 0, 0, 12).rotateX(Math.PI / 2), 0, 0.13, 0.27), '#22262d'], [box(0.02, 0.05, 0.03, 0, 0.09, 1.06), '#22262d'], [put(ball(0.03), 0.06, 0.05, -0.04), '#c9ced6']];
}

export function buildModels() {
  const g = (parts, flat = false) => mergeColored(parts, flat);
  return {
    kinds: [g(duck(false)), g(rabbit()), g(deer()), g(duck(true)), g(target()), g(balloon()), g(bandit()), g(pinecone(), true), g(spot())],
    wings: [g(wing('#2f86bd', '#1f6b9c')), g(wing('#ffd23f', '#f0a810'))], heart: g(heart()), king: g(king()), kingWing: g(kingWing()), horse: g(horse()), cart: g(cart()), rifle: g(rifle()), band: g([[put(cyl(0.05, 0.05, 0.1, 0, 0, 0, 12).rotateX(Math.PI / 2), 0, 0.02, 0.46), WHITE]]), flash: g([[put(cone(0.12, 0.4, 7).rotateX(Math.PI / 2), 0, 0.045, 1.3), '#fff2a0'], [put(ball(0.11), 0, 0.045, 1.14), WHITE]]),
    paint: g([[ball(0.13, 1, 1, 1, 8), '#ffffff']]),
  };
}

/** One 24 m piece of the ride. area: 0 sunny woods, 1 mushroom valley, 2 firefly forest. */
export const PIECE = 24;
const LAND = [
  { grass: '#7ccf5a', path: '#e6c98c', leaf: ['#3f9b45', '#56b24e', '#79c653'], dots: ['#ffffff', '#ff7fb0', GOLD] },
  { grass: '#5fbf8a', path: '#d9b6d6', leaf: ['#2f8f7a', '#3fa98a', '#66c29a'], dots: ['#ffe27a', '#ff8fc8', '#b9a0ff'] },
  { grass: '#2f6f63', path: '#7f7aa8', leaf: ['#1f5a5c', '#2a6d68', '#3b8074'], dots: ['#8ff5d0', '#ffe27a', '#8fc8ff'] },
];
export function buildPiece(area, seed) {
  const r = rng(seed), c = LAND[area], out = [];
  const strip = (w, y, color, x = 0) => out.push([new THREE.PlaneGeometry(w, PIECE + 0.05, 1, 12).rotateX(-Math.PI / 2).translate(x, y, -PIECE / 2), color]);
  strip(110, 0, c.grass); strip(5.4, 0.02, c.path); for (const s of [-1, 1]) strip(0.35, 0.035, area === 2 ? '#5d5988' : '#c9a76a', s * 1.15);
  const z = () => -r() * PIECE;
  for (let i = 0; i < 15; i++) {
    const s = i % 2 ? 1 : -1, x = s * (8.2 + r() * 5 + (i > 7 ? 8 + r() * 8 : 0)), q = 1.1 + r() * 0.9, d = z();
    if (area === 1 && r() < 0.6) { const h = 2 + r() * 3.4, w = 1.2 + r() * 1.3, cap = ['#f0524a', '#8b5be0', '#ff9a3c'][Math.floor(r() * 3)]; out.push([cyl(0.28 * w, 0.42 * w, h, x, h / 2, d, 9), CREAM], [new THREE.SphereGeometry(w, 14, 7, 0, 7, 0, Math.PI / 2).scale(1.15, 0.85, 1.15).translate(x, h - 0.1, d), cap], [cyl(w * 1.13, w * 0.5, 0.16, x, h - 0.12, d, 14), '#ffe7cf']); for (let k = 0; k < 6; k++) { const a = k * 1.05, u = 0.62; out.push([ball(0.16 * w, 1, 0.5, 1, 7).translate(x + Math.sin(a) * w * 1.15 * u, h - 0.1 + w * 0.85 * 0.8, d + Math.cos(a) * w * 1.15 * u), WHITE]); } }
    else if (r() < 0.45) { out.push([cyl(0.2 * q, 0.3 * q, 1.6 * q, x, 0.8 * q, d, 7), BROWN]); for (let k = 0; k < 3; k++) out.push([cone((1.5 - k * 0.35) * q, 2 * q, 8).translate(x, (2.1 + k * 1.1) * q, d), c.leaf[k]]); }
    else { out.push([cyl(0.22 * q, 0.34 * q, 2.4 * q, x, 1.2 * q, d, 7), BROWN]); for (const [a, b, e, u] of [[0, 3.3, 0, 1.45], [0.95, 2.8, 0.3, 1], [-0.9, 2.9, -0.2, 1.05], [0.1, 4.3, 0, 1]]) out.push([new THREE.IcosahedronGeometry(u * q, 1).translate(x + a * q, b * q, d + e * q), c.leaf[(b > 3.5 ? 2 : u > 1.4 ? 1 : 0)]]); }
  }
  for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, x = s * (4.6 + r() * 5), d = z(), q = 0.35 + r() * 0.5; out.push(i % 3 ? [new THREE.IcosahedronGeometry(q, 1).scale(1.3, 0.85, 1.1).translate(x, q * 0.5, d), c.leaf[i % 3]] : [new THREE.IcosahedronGeometry(q * 0.7, 0).translate(x, q * 0.2, d), '#a5a9b4']); }
  for (let i = 0; i < 44; i++) { const s = i % 2 ? 1 : -1, x = s * (3 + r() * 6), d = z(); out.push([cone(0.05, 0.36, 3).translate(x, 0.18, d), c.leaf[2]]); if (i % 2) out.push([new THREE.OctahedronGeometry(0.1).translate(x + 0.1, 0.36, d), c.dots[i % 3]]); }
  if (seed % 2) { const s = seed % 4 === 1 ? 1 : -1; out.push([cyl(0.09, 0.09, 1.7, s * 3.6, 0.85, -12, 7), DARK], [roundedBox(1.7, 0.55, 0.12, 0.04, 2).translate(s * 3.6, 1.6, -11.9), '#c98a4f'], [cone(0.32, 0.5, 3).rotateZ(-Math.PI / 2).translate(s * 3.6 + 0.35, 1.6, -11.8), WHITE], [box(0.7, 0.14, 0.1, s * 3.6 - 0.2, 1.6, -11.8), WHITE]); }
  return mergeColored(out, false);
}
export const SKIES = [['#3f9fe6', '#cdeffa', '#fff3c4'], ['#7a6fe0', '#ffd0e4', '#fff0f7'], ['#141a48', '#4f5aa0', '#c9d6ff'], ['#3a1c55', '#e0705a', '#ffd9a0']]; // top, horizon, sun; the last one is the boss's
