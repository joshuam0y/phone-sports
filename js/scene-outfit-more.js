// More hair, faces, hats, glasses, tops and shoes: the second half of the wardrobe. Called by scene-outfit.js, which also has the older pieces.
// Each function gets add(geometry, colour) and works in the same space: the head box spans y 0..0.46, the front is +z.
import * as THREE from '../vendor/three.module.js';
import { at, ball, roundedBox, tint } from './scene-outfit.js';

const tube = (a, b, h, n = 18) => new THREE.CylinderGeometry(a, b, h, n), dome = (r, sy = 1) => new THREE.SphereGeometry(r, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, sy, 1);
const ring = (r, t, arc) => new THREE.TorusGeometry(r, t, 7, 18, arc), SIDES = [-1, 1], LIGHT = '#fff3e4', INK = '#1b1d24', MOUTH = '#7a1c28';
const curl = (r, x, y, z) => new THREE.IcosahedronGeometry(r, 1).scale(x, y, z);
const PLUM = '#5b3f8f', TEAL = '#3fb3ae', PEACH = '#ffb98a', SAND = '#e6cfa8';

/** hair -> pieces that need a free top of the head, and pieces that always fit under a hat. */
const HAIR = {
  waves(add, H, H2, { open }) {
    for (const s of SIDES) for (let i = 0; i < 4; i++) add(at(curl(0.108 - i * 0.008, 0.9, 1.1, 0.9), s * (0.27 + (i % 2) * 0.035), 0.26 - i * 0.13, -0.05 + (i % 2) * 0.03), i % 2 ? H2 : H);
    for (let i = 0; i < 4; i++) add(at(curl(0.128, 1.2, 0.95, 0.8), (i % 2 ? 0.07 : -0.07), 0.2 - i * 0.12, -0.25), i % 2 ? H2 : H);
    if (open) for (const [x, r] of [[-0.14, 0.1], [0.03, 0.095], [0.17, 0.085]]) add(at(ball(r, 1.15, 0.7, 0.8), x, 0.42, 0.18), H2);
  },
  'space buns'(add, H, H2, { open, color }) {
    for (const s of SIDES) { const y = open ? 0.56 : 0.2, x = open ? 0.21 : 0.33; add(at(ball(0.125), s * x, y, -0.04), H); add(at(ring(0.075, 0.024).rotateX(open ? Math.PI / 2 : 0).rotateY(open ? 0 : Math.PI / 2), s * (open ? x : x - 0.08), open ? y - 0.09 : y, -0.04), color); }
    if (open) for (const s of SIDES) add(at(roundedBox(0.22, 0.08, 0.09, 0.035), s * 0.12, 0.405, 0.205, 0, 0, s * -0.3), H2);
  },
  quiff(add, H, H2, { bare, open }) {
    if (open) add(at(roundedBox(0.4, 0.12, 0.14, 0.05), 0, 0.43, 0.19, 0.3), H2);
    if (bare) for (const [y, z, r] of [[0.53, 0.14, 0.13], [0.57, 0.02, 0.125], [0.54, -0.1, 0.11]]) add(at(ball(r, 1.45, 0.85, 1), 0.02, y, z), H);
  },
  fringe(add, H, H2, { open }) { // round like a bowl, straight above the eyes
    for (const s of SIDES) add(at(roundedBox(0.09, 0.24, 0.36, 0.04), s * 0.26, 0.27, -0.02), H);
    if (open) add(at(roundedBox(0.48, 0.13, 0.09, 0.04), 0, 0.375, 0.2), H2);
  },
  puffs(add, H, H2, { open, color }) { // two round clouds
    for (const s of SIDES) { const y = open ? 0.5 : 0.17, x = open ? 0.29 : 0.35; add(at(new THREE.IcosahedronGeometry(0.165, 2), s * x, y, -0.06), H); add(at(ball(0.05), s * (x - 0.12), y - 0.07, -0.02), color); }
  },
  'side braid'(add, H, H2, { open, color }) {
    for (let i = 0; i < 5; i++) add(at(ball(0.078 - i * 0.007, 1, 0.85, 1), 0.27 - i * 0.012, 0.1 - i * 0.09, 0.02 + i * 0.035), i % 2 ? H2 : H);
    add(at(ball(0.04), 0.215, -0.35, 0.19), color);
    if (open) { add(at(roundedBox(0.4, 0.1, 0.12, 0.045), -0.03, 0.415, 0.195, 0.15, 0, 0.24), H2); }
  },
  'flat top'(add, H, H2, { bare, open }) { if (bare) add(at(roundedBox(0.47, 0.2, 0.42, 0.05), 0, 0.53, -0.02), H); else if (open) add(at(roundedBox(0.4, 0.1, 0.3, 0.04), 0, 0.48, -0.04), H); },
};
/** Grandpa: only a soft ring round the back. It has no hair on top, so it is not built like the others. */
export function thinHair(add, H) { for (let i = 0; i < 7; i++) { const a = Math.PI * (0.03 + i / 6 * 0.94); add(at(ball(0.082, 1, 1.05, 0.9), Math.cos(a) * 0.25, 0.2, -0.04 - Math.sin(a) * 0.2), H); } }
export const moreHair = (name, add, H, H2, room) => HAIR[name]?.(add, H, H2, room);

/** t: helpers of the older faces: eye(side, r, tall, y), brow(side, y, tilt, h). */
const FACES = {
  lashes(add, { eye, brow, blush, F }) {
    for (const s of SIDES) { eye(s, 0.045, 1.3); brow(s, 0.345, -0.08, 0.018); for (const [dx, r] of [[0.03, -0.5], [0.048, -0.95]]) add(at(roundedBox(0.011, 0.045, 0.012, 0.004), s * (0.095 + dx), 0.296 - dx * 0.35, F + 0.012, 0, 0, s * r), INK); add(at(ball(0.042, 1, 0.65, 0.3), s * 0.165, 0.155, F - 0.012), blush); }
    add(at(ring(0.055, 0.013, Math.PI).rotateZ(Math.PI), 0, 0.135, F + 0.004), '#a83a4c');
  },
  freckles(add, { eye, brow, F, skin }) {
    for (const s of SIDES) { eye(s, 0.044, 1.25); brow(s, 0.336, 0.05, 0.022); for (const [x, y] of [[0.12, 0.175], [0.155, 0.19], [0.145, 0.15]]) add(at(ball(0.0105, 1, 1, 0.5), s * x, y, F - 0.002), tint(skin, 0.66)); }
    add(at(ring(0.07, 0.013, Math.PI).rotateZ(Math.PI), 0, 0.14, F + 0.004), MOUTH); add(at(roundedBox(0.045, 0.034, 0.02, 0.006), 0, 0.085, F + 0.006), '#ffffff');
  },
  laughing(add, { brow, blush, F }) { // eyes shut from laughing
    for (const s of SIDES) { for (const k of SIDES) add(at(roundedBox(0.075, 0.018, 0.02, 0.007), s * 0.098, 0.245 + k * 0.016, F + 0.006, 0, 0, s * k * 0.42), INK); brow(s, 0.34, -0.12, 0.022); add(at(ball(0.044, 1, 0.65, 0.3), s * 0.17, 0.15, F - 0.012), blush); }
    add(at(new THREE.CylinderGeometry(0.105, 0.105, 0.026, 18, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), 0, 0.15, F), MOUTH); add(at(roundedBox(0.18, 0.028, 0.03, 0.008), 0, 0.137, F + 0.003), '#ffffff'); add(at(ball(0.045, 1.2, 0.6, 0.3), 0, 0.068, F + 0.008), '#ff7d8e');
  },
  shy(add, { eye, brow, blush, F }) {
    for (const s of SIDES) { eye(s, 0.05, 1.15, 0.235); brow(s, 0.342, -0.28, 0.018); add(at(ball(0.056, 1, 0.65, 0.3), s * 0.165, 0.15, F - 0.014), blush); }
    for (const s of SIDES) add(at(ring(0.022, 0.01, Math.PI).rotateZ(Math.PI), s * 0.021, 0.12, F + 0.004), MOUTH);
  },
  kiss(add, { eye, brow, blush, F }) {
    eye(-1, 0.045, 1.25); brow(-1, 0.342, -0.08, 0.02); brow(1, 0.322, 0.1, 0.02); add(at(ring(0.042, 0.012, Math.PI).rotateZ(Math.PI), 0.098, 0.25, F + 0.004), INK);
    for (const s of SIDES) add(at(ball(0.042, 1, 0.65, 0.3), s * 0.165, 0.15, F - 0.012), blush); for (const y of [0.125, 0.093]) add(at(ball(0.03, 0.95, 0.65, 0.7), 0.01, y, F + 0.006), '#d4485f');
  },
  proud(add, { brow, F }) {
    for (const s of SIDES) { add(at(ring(0.044, 0.013, Math.PI).rotateZ(Math.PI), s * 0.098, 0.255, F + 0.004), INK); brow(s, 0.345, 0.02, 0.028); }
    add(at(ring(0.08, 0.014, Math.PI).rotateZ(Math.PI), 0, 0.155, F + 0.004), MOUTH);
  },
};
/** True when it drew the face. */
export function moreFace(name, add, help) { const f = FACES[name]; f?.(add, help); return Boolean(f); }

const GLASSES = {
  'cat eye'(add, y, z) { for (const s of SIDES) { add(at(ring(0.077, 0.015).scale(1.1, 0.82, 1), s * 0.1, y, z), PLUM); add(at(new THREE.ConeGeometry(0.026, 0.08, 8), s * 0.19, y + 0.058, z, 0, 0, s * -0.95), PLUM); } return PLUM; },
  'big round'(add, y, z) { for (const s of SIDES) { add(at(ring(0.1, 0.013), s * 0.112, y, z), '#c79a3a'); add(at(tube(0.094, 0.094, 0.008).rotateX(Math.PI / 2), s * 0.112, y, z - 0.004), '#7a5aa8'); add(at(roundedBox(0.06, 0.014, 0.006, 0.003), s * 0.112 - 0.025, y + 0.035, z + 0.006, 0, 0, 0.6), '#e9defa'); } return '#c79a3a'; },
  reading(add, y, z) { for (const s of SIDES) add(at(ring(0.062, 0.012).scale(1.15, 0.72, 1), s * 0.095, y - 0.05, z + 0.02), '#3d8f8c'); return null; },
  stripes(add, y, z) { for (const s of SIDES) for (let i = 0; i < 4; i++) add(at(roundedBox(0.18, 0.017, 0.026, 0.006), s * 0.103, y + 0.045 - i * 0.03, z), TEAL); for (const s of SIDES) for (const k of SIDES) add(at(roundedBox(0.018, 0.115, 0.03, 0.006), s * 0.103 + k * 0.085, y, z), TEAL); return TEAL; },
  snorkel(add, y, z) {
    add(at(roundedBox(0.42, 0.18, 0.07, 0.05), 0, y - 0.005, z - 0.012), TEAL); add(at(roundedBox(0.35, 0.12, 0.05, 0.035), 0, y, z + 0.012), '#bfeaf0'); add(at(roundedBox(0.515, 0.05, 0.46, 0.02), 0, y, 0), '#2b6f73');
    add(at(tube(0.024, 0.024, 0.42, 10), 0.32, y + 0.1, 0.06), PEACH); add(at(ball(0.035), 0.32, y + 0.31, 0.06), '#f2784b'); return null;
  },
};
/** Returns {temples: colour or null} when it drew the glasses. */
export function moreGlasses(name, add, y, z) { const f = GLASSES[name]; return f ? { temples: f(add, y, z) } : null; }

const HATS = {
  'sun hat'(add, { color }) {
    const brim = tube(0.6, 0.6, 0.03, 26), q = brim.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i), r = Math.hypot(x, z); if (r > 0.2) q.setY(i, q.getY(i) - r * r * 0.2 + Math.sin(Math.atan2(z, x) * 5) * 0.025); } brim.computeVertexNormals();
    add(at(brim, 0, 0.43, -0.02), SAND); add(at(dome(0.3, 0.75), 0, 0.4, -0.02), '#f0dcb8'); add(at(tube(0.304, 0.309, 0.07), 0, 0.445, -0.02), color); for (const s of SIDES) add(at(ball(0.075, 1.1, 0.7, 0.5), 0.2 + s * 0.055, 0.45, 0.235, 0, 0.7, s * 0.4), color);
  },
  'backwards cap'(add, { color }) {
    add(at(new THREE.SphereGeometry(0.29, 20, 9, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.86, 0.97), 0, 0.325, -0.015), color); add(at(tube(0.293, 0.293, 0.05, 20), 0, 0.335, -0.015), tint(color, 0.72));
    add(at(roundedBox(0.4, 0.04, 0.3, 0.019), 0, 0.315, -0.36, -0.2), tint(color, 0.72)); add(at(ball(0.04, 1, 0.6, 1), 0, 0.592, -0.015), LIGHT); add(at(ring(0.075, 0.016, Math.PI), 0, 0.36, 0.268, -0.25), LIGHT);
  },
  beret(add, { color }) { add(at(tube(0.3, 0.285, 0.05, 20), 0, 0.41, -0.01), tint(color, 0.72)); add(at(ball(0.34, 1.05, 0.34, 1), 0.06, 0.49, -0.03, 0, 0, -0.16), color); add(at(tube(0.014, 0.018, 0.06, 7), 0.08, 0.62, -0.03), tint(color, 0.72)); },
  captain(add, { color }) {
    add(at(tube(0.3, 0.29, 0.11, 20), 0, 0.42, -0.01), '#2f2a5a'); add(at(tube(0.38, 0.31, 0.11, 22), 0, 0.525, -0.02, 0.06), LIGHT); add(at(ball(0.375, 1, 0.13, 1), 0, 0.578, -0.02), LIGHT);
    add(at(roundedBox(0.42, 0.03, 0.22, 0.014), 0, 0.37, 0.33, 0.3), '#22204a'); add(at(tube(0.304, 0.304, 0.025, 20), 0, 0.39, -0.01), '#ffc928'); add(at(ball(0.05, 1, 1, 0.5), 0, 0.455, 0.29), '#ffc928'); add(at(ball(0.026, 1, 1, 0.5), 0, 0.455, 0.315), color);
  },
  bandana(add, { color }) {
    add(at(roundedBox(0.53, 0.19, 0.49, 0.09), 0, 0.4, -0.005), color); add(at(roundedBox(0.548, 0.05, 0.508, 0.02), 0, 0.33, -0.005), tint(color, 0.75)); for (const [x, y, z] of [[0, 0.415, 0.245], [0.15, 0.405, 0.245], [-0.15, 0.405, 0.245], [0.08, 0.475, 0.2], [-0.08, 0.475, 0.2]]) add(at(ball(0.024, 1, 1, 0.6), x, y, z), LIGHT);
    for (const s of SIDES) add(at(roundedBox(0.075, 0.2, 0.03, 0.013), s * 0.05, 0.25, -0.34, 0.3, 0, s * 0.35), color); add(at(ball(0.045), 0, 0.35, -0.335), tint(color, 0.75));
  },
  bow(add, { color, top }) { for (const s of SIDES) add(at(new THREE.ConeGeometry(0.115, 0.2, 10).rotateZ(s * Math.PI / 2).scale(1, 1, 0.55), s * 0.105, top + 0.05, 0.06, -0.15), color); add(at(ball(0.052), 0, top + 0.05, 0.075), tint(color, 0.75)); },
  earmuffs(add, { color, top }) { add(at(ring(0.3, 0.024, Math.PI), 0, top - 0.28, -0.01), LIGHT); for (const s of SIDES) add(at(new THREE.IcosahedronGeometry(0.115, 2).scale(0.7, 1, 1), s * 0.3, 0.215, -0.01), color); },
  'swim cap'(add, { color }) { add(at(roundedBox(0.53, 0.2, 0.49, 0.095), 0, 0.392, -0.005), color); add(at(roundedBox(0.545, 0.03, 0.505, 0.014), 0, 0.31, -0.005), tint(color, 0.8)); for (const [x, y, z, c] of [[-0.19, 0.39, 0.245, LIGHT], [-0.11, 0.39, 0.25, '#ffd58a'], [-0.15, 0.45, 0.24, LIGHT]]) add(at(ball(0.045, 1, 1, 0.7), x, y, z), c); },
};
/** Hats that cover the hair, for scene-outfit.js. */
export const MORE_COVERED = ['sun hat', 'backwards cap', 'captain', 'bandana', 'swim cap', 'beret'], MORE_OPEN = ['bow', 'earmuffs'];
export const moreHat = (name, add, room) => HATS[name]?.(add, room);

const digit = (add, z, x, n, c) => { const on = { 1: 'bc', 7: 'abc' }[n]; for (const [k, dx, dy, w, h] of [['a', 0, 0.09, 0.085, 0.026], ['g', 0, 0, 0.085, 0.026], ['d', 0, -0.09, 0.085, 0.026], ['b', 0.032, 0.045, 0.028, 0.11], ['c', 0.032, -0.045, 0.028, 0.11], ['e', -0.032, -0.045, 0.028, 0.11]]) if (on.includes(k)) add(at(roundedBox(w, h, 0.02, 0.008), x + dx, 0.36 + dy, z), c); };
/** o: {w, front, shirt, color, skin, collar(c)}. The plain body in the shirt's colour is there already. */
const TOPS = {
  basketball(add, { w, front, color, skin }) {
    for (const s of SIDES) { add(at(roundedBox(0.12, 0.09, 0.35 * w, 0.03), s * 0.245 * w, 0.62, 0), skin); add(at(roundedBox(0.035, 0.5, 0.2 * w, 0.014), s * 0.295 * w, 0.3, 0), LIGHT); } add(at(roundedBox(0.2, 0.1, 0.03, 0.012), 0, 0.605, front - 0.008), skin);
    digit(add, front + 0.002, -0.06, 1, LIGHT); digit(add, front + 0.002, 0.06, 7, LIGHT); add(at(roundedBox(0.607 * w, 0.035, 0.348 * w, 0.015), 0, 0.1, 0), color);
  },
  soccer(add, { w, front, color, collar }) { collar(LIGHT); for (const x of [-0.18, 0, 0.18]) add(at(roundedBox(0.075, 0.5, 0.348 * w, 0.03), x * w, 0.34, 0), LIGHT); add(at(ball(0.038, 1, 1, 0.5), -0.13 * w, 0.52, front + 0.004), color); },
  baseball(add, { w, front, color, collar, shirt }) {
    collar(color); for (const x of [-0.21, -0.11, 0.11, 0.21]) add(at(roundedBox(0.012, 0.5, 0.349 * w, 0.005), x * w, 0.34, 0), tint(shirt, 0.72)); add(at(roundedBox(0.03, 0.54, 0.02, 0.008), 0, 0.35, front + 0.001), color); for (const y of [0.2, 0.33, 0.46]) add(at(ball(0.018, 1, 1, 0.5), 0, y, front + 0.012), LIGHT);
  },
  sash(add, { w, front, color, collar }) { collar(LIGHT); for (const z of [front, -front]) add(at(roundedBox(0.13, 0.66, 0.022, 0.009), 0, 0.36, z, 0, 0, 0.72), LIGHT); for (const z of [front + 0.004, -front - 0.004]) add(at(roundedBox(0.05, 0.64, 0.022, 0.009), 0, 0.36, z, 0, 0, 0.72), color); },
  holiday(add, { w, front, collar, shirt }) { // flowers all over
    collar(tint(shirt, 0.8)); add(at(roundedBox(0.02, 0.52, 0.02, 0.008), 0, 0.33, front), tint(shirt, 0.75));
    for (const [x, y, c] of [[-0.16, 0.5, LIGHT], [0.15, 0.42, PEACH], [-0.13, 0.27, PEACH], [0.17, 0.19, LIGHT]]) for (const s of SIDES) { for (let k = 0; k < 5; k++) add(at(new THREE.SphereGeometry(0.03, 7, 5).scale(1, 1, 0.4), x * w + Math.cos(k * 1.257) * 0.036, y + Math.sin(k * 1.257) * 0.036, s * front), c); add(at(new THREE.SphereGeometry(0.021, 7, 5).scale(1, 1, 0.6), x * w, y, s * (front + 0.012)), '#ffd23f'); }
  },
  sweater(add, { w, collar, shirt }) {
    collar(tint(shirt, 0.82)); add(at(roundedBox(0.615 * w, 0.09, 0.355 * w, 0.035), 0, 0.09, 0), tint(shirt, 0.82));
    for (const s of SIDES) for (let i = 0; i < 6; i++) add(at(roundedBox(0.115, 0.034, 0.022, 0.009), (i - 2.5) * 0.09 * w, 0.38, s * 0.169 * w, 0, 0, i % 2 ? 0.75 : -0.75), LIGHT);
  },
  dress(add, { w, color, shirt }) { add(at(tube(0.29 * w, 0.44 * w, 0.4, 16).scale(1, 1, 0.8), 0, -0.1, 0), shirt); add(at(tube(0.435 * w, 0.45 * w, 0.045, 16).scale(1, 1, 0.8), 0, -0.29, 0), LIGHT); add(at(roundedBox(0.605 * w, 0.08, 0.345 * w, 0.03), 0, 0.12, 0), color); add(at(roundedBox(0.34, 0.06, 0.31, 0.025), 0, 0.64, 0.01), LIGHT); },
};
export const moreTop = (name, add, o) => TOPS[name]?.(add, o);
/** [colour of the upper sleeve or null for skin, colour of the edge or null] */
export function moreSleeve(top, { shirt, color }) { return { basketball: [null, null], soccer: [LIGHT, color], baseball: [shirt, color], sash: [shirt, LIGHT], holiday: [shirt, tint(shirt, 0.8)], sweater: [shirt, null, 'long'], dress: [shirt, LIGHT] }[top]; }

/** shoe(c, sole), band(h, y, c, wide): as in scene-outfit.js. */
const SHOES = {
  stripes({ add, shoe, color, w }) { shoe(LIGHT, '#c9b6dc'); for (const z of [-0.01, 0.06, 0.13]) add(at(roundedBox(0.278 * w, 0.085, 0.026, 0.01), 0, -0.66, z, 0.3), color); },
  'rain boots'({ add, shoe, band }) { shoe('#ffc94a', '#8a6a2a'); band(0.26, -0.53, '#ffc94a', 1.14); band(0.045, -0.41, '#e0a52c', 1.2); void add; },
  slippers({ add, w, color, skin }) { add(at(roundedBox(0.28 * w, 0.05, 0.42, 0.022), 0, -0.712, 0.05), '#d9c3e6'); add(at(roundedBox(0.25 * w, 0.08, 0.2, 0.035), 0, -0.665, -0.05), skin); add(at(ball(0.145, 1, 0.62, 1), 0, -0.665, 0.13), color); add(at(new THREE.IcosahedronGeometry(0.05, 1), 0, -0.6, 0.16), LIGHT); },
  'roller skates'({ add, shoe, band, color, w }) { shoe(color, LIGHT); band(0.17, -0.55, color, 1.1); band(0.03, -0.47, LIGHT, 1.13); for (const s of SIDES) for (const z of [-0.07, 0.17]) add(at(tube(0.048, 0.048, 0.05, 12).rotateZ(Math.PI / 2), s * 0.08 * w, -0.735, z), '#ffb347'); add(at(ball(0.035), 0, -0.71, 0.27), '#f2784b'); },
  ballet({ add, w, color, skin, band }) { add(at(roundedBox(0.25 * w, 0.075, 0.38, 0.034), 0, -0.68, 0.045), color); add(at(roundedBox(0.2 * w, 0.03, 0.2, 0.012), 0, -0.64, 0.02), skin); for (const [y, r] of [[-0.55, 0.4], [-0.5, -0.4]]) { band(0.02, y, color, 1.06); void r; } },
};
export function moreShoes(name, o) { const f = SHOES[name]; f?.(o); return Boolean(f); }
