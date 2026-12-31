// What a character wears: every hat, haircut, shirt and costume as [geometry, colour] pairs, merged by scene-character.js.
import * as THREE from '../vendor/three.module.js';
import { softBox } from './scene-util.js';
import { MORE_COVERED, MORE_OPEN, moreFace, moreGlasses, moreHair, moreHat, moreShoes, moreSleeve, moreTop, thinHair } from './scene-outfit-more.js';

export const tint = (c, k) => new THREE.Color(c).multiplyScalar(k);
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);
export const at = (geo, x, y, z, rx = 0, ry = 0, rz = 0) => {
  if (rx) geo.rotateX(rx); if (ry) geo.rotateY(ry); if (rz) geo.rotateZ(rz);
  return geo.translate(x, y, z);
};
let lean = false;
/** Somebody who wears the heaviest of everything is built from fewer sides, so a slow computer keeps up. Switch it back off afterwards. */
export function leaner(on) { lean = on; }
/** A ball; small beads need few sides. */
export const ball = (r, sx = 1, sy = 1, sz = 1) => {
  const [n, m] = r < 0.04 ? (lean ? [5, 4] : [7, 5]) : r < 0.055 ? (lean ? [7, 5] : [9, 6]) : r < 0.09 || lean ? [11, 7] : [14, 10];
  return new THREE.SphereGeometry(r, n, m).scale(sx, sy, sz);
};
export const roundedBox = (w, h, d, r, step = 0.11) => lean && Math.min(w, h, d) < 0.05 ? new THREE.BoxGeometry(w, h, d) : softBox(w, h, d, r, lean ? Math.max(0.3, step) : step);
const tube = (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n);
const dome = (r, sy = 1) => new THREE.SphereGeometry(r, 20, 9, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, sy, 1);
const ring = (r, t, arc) => new THREE.TorusGeometry(r, t, 8, 22, arc);
/** A flat star or heart, facing +z. */
function flat(kind, r, depth) {
  const s = new THREE.Shape();
  if (kind === 'star') for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, q = i % 2 ? r * 0.48 : r; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * q, Math.cos(a) * q); }
  else { s.moveTo(0, -r); s.bezierCurveTo(-r * 1.7, r * 0.2, -r * 0.8, r * 1.3, 0, r * 0.45); s.bezierCurveTo(r * 0.8, r * 1.3, r * 1.7, r * 0.2, 0, -r); }
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -depth / 2);
}

const COVERED = ['cap', 'bucket', 'beanie', 'cowboy', 'helmet', 'chef', 'wizard', 'pirate', 'viking', 'straw', 'propeller', 'top hat', 'hood']; // nothing shows above the brim
const OPEN = ['none', 'visor', 'headband', 'cat ears', 'bunny ears', 'flowers', 'halo'];             // the hair does

// ---- head ---------------------------------------------------------------
// The head box spans y 0..0.46; hats start at y 0.33.
export function headParts(av, color) {
  if (av.costume !== 'none') return costumeHead(av, color);
  return plainHead(av, color);
}
function plainHead(av, color) {
  const parts = [], add = (g, c) => parts.push([g, c]);
  const { skin, hat, face, glasses } = av;
  const blush = mix(skin, '#ff5d5d', 0.32), ink = '#1b1d24';
  add(at(roundedBox(0.48, 0.46, 0.44, 0.11, 4), 0, 0.23, 0), skin);
  for (const s of [-1, 1]) add(at(ball(0.065, 0.6, 1, 0.8), s * 0.25, 0.21, -0.01), tint(skin, 0.93));
  add(at(ball(0.036, 1, 0.9, 1), 0, 0.185, 0.23), tint(skin, 0.88));

  // face
  const F = 0.222;
  const eye = (s, r, sy, y = 0.245) => { add(at(ball(r, 0.8, sy, 0.45), s * 0.095, y, F), ink); add(at(ball(r * 0.33), s * 0.095 - 0.012, y + r * sy * 0.42, F + r * 0.4), '#ffffff'); };
  const brow = (s, y, tilt, h = 0.026) => add(at(roundedBox(0.12, h, 0.035, 0.01), s * 0.098, y, F + 0.008, 0, 0, s * tilt), av.hair === 'none' ? '#3a2a22' : tint(av.hairColor, 0.8));
  if (moreFace(face, add, { eye, brow, blush, F, skin })) { /* one of the newer faces */ } else if (face === 'smile') {
    for (const s of [-1, 1]) { eye(s, 0.044, 1.3); brow(s, 0.333, 0.06, 0.022); add(at(ball(0.04, 1, 0.65, 0.3), s * 0.16, 0.155, F - 0.012), blush); }
    add(at(new THREE.CylinderGeometry(0.09, 0.09, 0.024, 18, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), 0, 0.135, F + 0.002), '#8c1f2b');
    add(at(roundedBox(0.155, 0.026, 0.03, 0.008), 0, 0.123, F + 0.004), '#ffffff');
  } else if (face === 'cool') {
    for (const s of [-1, 1]) {
      eye(s, 0.042, 1);
      add(at(roundedBox(0.105, 0.045, 0.05, 0.012), s * 0.095, 0.272, F + 0.004), tint(skin, 0.9)); // heavy lids
    }
    brow(-1, 0.312, 0.04); brow(1, 0.338, 0.22);
    add(at(roundedBox(0.13, 0.026, 0.03, 0.012), 0.03, 0.105, F + 0.002, 0, 0, 0.28), '#7a2430');
  } else if (face === 'determined') {
    for (const s of [-1, 1]) { eye(s, 0.04, 1, 0.232); brow(s, 0.292, 0.42, 0.042); }
    add(at(roundedBox(0.17, 0.062, 0.028, 0.015), 0, 0.098, F), ink);
    for (let i = -1; i <= 1; i++) add(at(roundedBox(0.043, 0.038, 0.03, 0.006), i * 0.048, 0.098, F + 0.004), '#ffffff');
  } else if (face === 'wink') {
    eye(-1, 0.044, 1.3); brow(-1, 0.34, -0.1, 0.022); brow(1, 0.318, 0.12, 0.022);
    add(at(roundedBox(0.1, 0.024, 0.03, 0.01), 0.095, 0.25, F + 0.004, 0, 0, 0.12), ink);
    for (const s of [-1, 1]) add(at(ball(0.04, 1, 0.65, 0.3), s * 0.16, 0.155, F - 0.012), blush);
    add(at(roundedBox(0.13, 0.028, 0.03, 0.012), 0.02, 0.115, F + 0.002, 0, 0, 0.2), '#8c1f2b');
  } else if (face === 'grin') {
    for (const s of [-1, 1]) { add(at(ring(0.045, 0.014, Math.PI), s * 0.098, 0.236, F + 0.004), ink); brow(s, 0.335, 0.05, 0.022); }
    add(at(roundedBox(0.22, 0.09, 0.028, 0.03), 0, 0.105, F), '#7a1c28'); add(at(roundedBox(0.19, 0.045, 0.03, 0.012), 0, 0.12, F + 0.004), '#ffffff');
  } else if (face === 'tongue') {
    for (const s of [-1, 1]) { eye(s, 0.046, 1.25); brow(s, 0.342, -0.12, 0.022); }
    add(at(roundedBox(0.17, 0.05, 0.028, 0.02), 0, 0.125, F), '#7a1c28'); add(at(roundedBox(0.085, 0.09, 0.03, 0.03), 0.025, 0.088, F + 0.012), '#ff7d8e');
  } else if (face === 'sleepy') {
    for (const s of [-1, 1]) { add(at(ring(0.042, 0.012, Math.PI).rotateZ(Math.PI), s * 0.098, 0.25, F + 0.004), ink); brow(s, 0.325, -0.1, 0.02); }
    add(at(ball(0.026, 1.1, 0.8, 0.4), 0, 0.1, F), '#7a1c28');
  } else {
    for (const s of [-1, 1]) {
      add(at(ball(0.068, 1, 1.08, 0.4), s * 0.098, 0.24, F), '#ffffff');
      add(at(ball(0.032, 1, 1, 0.5), s * 0.098, 0.24, F + 0.02), ink);
      brow(s, 0.348, -0.22, 0.022);
    }
    add(at(ball(0.052, 0.85, 1.2, 0.4), 0, 0.083, F), '#7a1c28');
  }

  if (av.beard !== 'none') {
    const B = av.hair === 'none' ? '#4e2f1c' : tint(av.hairColor, 0.92), big = av.beard.includes('beard');
    for (const s of [-1, 1]) add(at(roundedBox(0.115, 0.04, 0.05, 0.018), s * 0.058, 0.158, F + 0.014, 0, 0, s * -0.22), B);
    if (av.beard === 'goatee') add(at(roundedBox(0.11, 0.08, 0.06, 0.028), 0, 0.03, F + 0.004), B);
    if (big) {
      add(at(roundedBox(0.43, 0.1, 0.12, 0.04), 0, 0.02, F - 0.03), B);
      for (const s of [-1, 1]) add(at(roundedBox(0.07, 0.2, 0.22, 0.03), s * 0.23, 0.09, 0.11), B);
      if (av.beard === 'long beard') { add(at(roundedBox(0.32, 0.2, 0.11, 0.05), 0, -0.09, F - 0.02), B); add(at(roundedBox(0.18, 0.16, 0.1, 0.05), 0, -0.21, F - 0.02), B); }
    }
  }

  if (glasses !== 'none') {
    const y = face === 'determined' ? 0.235 : 0.242, z = F + 0.045;
    const frame = { round: '#c8322b', square: '#22252e', star: '#ffc928', heart: '#ff4f8b', goggles: '#2b2f3a', sport: '#22252e' }[glasses] ?? '#14161d', dark = '#14161d';
    const temples = (c) => { for (const s of [-1, 1]) { add(at(roundedBox(0.09, 0.024, 0.024, 0.008), s * 0.218, y + 0.01, z), c); add(at(roundedBox(0.02, 0.026, 0.27, 0.008), s * 0.253, y + 0.01, z - 0.13), c); } };
    const more = moreGlasses(glasses, add, y, z);
    if (more) { if (more.temples) { temples(more.temples); add(at(roundedBox(0.05, 0.02, 0.022, 0.008), 0, y + 0.012, z), more.temples); } } else if (glasses === 'eye patch') {
      add(at(ball(0.075, 1, 1, 0.35), 0.1, y, z - 0.012), dark); add(at(roundedBox(0.5, 0.022, 0.46, 0.008), 0, y + 0.075, 0.012, 0, 0, 0.12), dark);
    } else if (glasses === 'monocle') {
      add(at(ring(0.08, 0.013), 0.1, y, z), '#e0ac2b'); add(at(roundedBox(0.012, 0.26, 0.012, 0.004), 0.185, y - 0.14, z - 0.01), '#e0ac2b');
    } else if (glasses === 'goggles' || glasses === 'sport') {
      const wide = glasses === 'goggles';
      add(at(roundedBox(0.44, wide ? 0.17 : 0.12, 0.07, 0.035), 0, y, z - 0.01), frame);
      add(at(roundedBox(0.385, wide ? 0.115 : 0.085, 0.05, 0.025), 0, y, z + 0.012), wide ? '#ff9d3b' : '#38b6e8');
      add(at(roundedBox(0.12, 0.018, 0.01, 0.004), -0.09, y + 0.025, z + 0.04, 0, 0, 0.35), '#ffffff');
      add(at(roundedBox(0.515, 0.055, 0.46, 0.02), 0, y, 0), wide ? color : frame);
    } else {
      for (const s of [-1, 1]) {
        if (glasses === 'round') add(at(ring(0.083, 0.014), s * 0.1, y, z), frame);
        else if (glasses === 'square') for (const [w, h2, dx, dy] of [[0.18, 0.02, 0, 0.06], [0.18, 0.02, 0, -0.06], [0.02, 0.14, 0.08, 0], [0.02, 0.14, -0.08, 0]]) add(at(roundedBox(w, h2, 0.028, 0.008), s * 0.105 + dx, y + dy, z), frame);
        else if (glasses === 'star' || glasses === 'heart') { add(at(flat(glasses, glasses === 'star' ? 0.125 : 0.085, 0.03), s * 0.108, y, z), frame); add(at(flat(glasses, glasses === 'star' ? 0.085 : 0.06, 0.036), s * 0.108, y, z + 0.002), '#2b1d33'); } else {
          add(at(roundedBox(0.185, 0.12, 0.035, 0.03), s * 0.1, y, z), dark); add(at(roundedBox(0.07, 0.016, 0.01, 0.004), s * 0.1 - 0.025, y + 0.028, z + 0.018, 0, 0, 0.5), '#9fc4ea');
        }
      }
      temples(frame); add(at(roundedBox(0.05, 0.02, 0.022, 0.008), 0, y + 0.012, z), frame);
    }
  }

  // hair: pieces above the hat line are only added when the hat leaves room for them
  const H = av.hairColor, H2 = tint(H, 0.86), closed = COVERED.includes(hat) || MORE_COVERED.includes(hat), open = OPEN.includes(hat) || MORE_OPEN.includes(hat), bare = open && hat !== 'visor' && hat !== 'headband';
  if (av.hair === 'thin') thinHair(add, H);
  else if (av.hair === 'buzz') {
    if (!closed) add(at(roundedBox(0.5, 0.14, 0.465, 0.1, 4), 0, 0.41, -0.008), H);
    add(at(roundedBox(0.495, 0.22, 0.1, 0.045), 0, 0.27, -0.185), H);
    for (const s of [-1, 1]) add(at(roundedBox(0.05, 0.14, 0.24, 0.02), s * 0.235, 0.32, -0.08), H);
  } else if (av.hair !== 'none') {
    if (!closed) add(at(av.hair === 'mohawk' ? roundedBox(0.495, 0.13, 0.46, 0.1, 4) : roundedBox(0.53, 0.2, 0.5, 0.095, 4), 0, 0.41, -0.012), H);
    const deep = av.hair === 'long', low = av.hair === 'bob' ? 0.12 : 0;
    add(at(roundedBox(0.52 + low * 0.5, deep ? 0.66 : 0.3 + low * 1.6, 0.15 + low * 0.6, 0.06), 0, deep ? 0.02 : 0.21 - low * 0.7, -0.2), H);
    for (const s of [-1, 1]) add(at(roundedBox(0.075 + low * 0.3, deep ? 0.52 : 0.2 + low * 1.9, deep ? 0.24 : 0.2 + low * 0.9, 0.034), s * (0.255 + low * 0.1), deep ? 0.09 : 0.27 - low * 0.8, deep ? -0.02 : -0.05), H);
    if (low && open) add(at(roundedBox(0.5, 0.1, 0.1, 0.04), 0, 0.395, 0.205), H2); // a straight fringe
    moreHair(av.hair, add, H, H2, { open, bare, color });
    if (av.hair === 'side' && open) {
      add(at(roundedBox(0.4, 0.13, 0.16, 0.055), 0.08, 0.43, 0.18, 0.3, 0, -0.22), H2); add(at(roundedBox(0.16, 0.09, 0.12, 0.04), -0.17, 0.42, 0.19, 0.2, 0, 0.5), H2);
      if (bare) add(at(roundedBox(0.46, 0.12, 0.42, 0.055), 0.04, 0.5, -0.02, 0.06, 0, -0.14), H);
    }
    if (av.hair === 'ponytail') {
      add(at(ring(0.06, 0.028), 0, open ? 0.42 : 0.2, -0.29), color);
      for (const [y, z, r] of [[0.4, -0.37, 0.105], [0.27, -0.42, 0.11], [0.12, -0.41, 0.095], [-0.01, -0.37, 0.07]]) add(at(ball(r, 1, 1.2, 0.9), 0, y - (open ? 0 : 0.2), z), H);
      if (open) add(at(roundedBox(0.36, 0.08, 0.1, 0.035), -0.05, 0.41, 0.2, 0, 0, 0.18), H2);
    }
    if (av.hair === 'pigtails' || av.hair === 'braids') for (const s of [-1, 1]) {
      const braid = av.hair === 'braids', x = s * 0.31, y = braid ? 0.12 : 0.3;
      add(at(ball(0.045), x - s * 0.02, y + 0.05, -0.08), color);
      if (braid) { for (let i = 0; i < 4; i++) add(at(ball(0.062 - i * 0.006, 1, 0.85, 1), x, y - 0.03 - i * 0.095, -0.05 + i * 0.03), i % 2 ? H2 : H); add(at(ball(0.035), x, y - 0.41, 0.05), color); } else { add(at(ball(0.11, 0.85, 1.15, 0.9), x + s * 0.05, y - 0.06, -0.08), H); add(at(ball(0.075, 0.8, 1.2, 0.85), x + s * 0.07, y - 0.2, -0.08), H); }
    }
    if ((av.hair === 'pigtails' || av.hair === 'braids') && open) for (const s of [-1, 1]) add(at(roundedBox(0.23, 0.08, 0.09, 0.035), s * 0.12, 0.405, 0.205, 0, 0, s * -0.3), H2);
    if (av.hair === 'curly') {
      const curls = open ? [[0, 0.5, 0.12, 0.12], [-0.17, 0.47, 0.1, 0.11], [0.17, 0.47, 0.1, 0.11], [-0.12, 0.53, -0.06, 0.13], [0.12, 0.53, -0.06, 0.13], [0, 0.5, -0.18, 0.13], [0.09, 0.44, 0.21, 0.085], [-0.09, 0.44, 0.21, 0.085], [-0.24, 0.38, 0, 0.1], [0.24, 0.38, 0, 0.1]] : [];
      for (const s of [-1, 1]) curls.push([s * 0.25, 0.23, -0.1, 0.095], [s * 0.2, 0.12, -0.22, 0.1], [s * 0.08, 0.1, -0.27, 0.1]);
      curls.forEach(([x, y, z, r], i) => add(at(new THREE.IcosahedronGeometry(r, 1), x, y, z), i % 3 ? H : H2));
    }
    if (av.hair === 'mohawk' && open) for (let i = 0; i < 6; i++) { const a = -0.75 + i * 0.36; add(at(roundedBox(0.09, 0.26, 0.15, 0.035).translate(0, 0.13, 0), 0, 0.3 + Math.cos(a) * 0.17, -Math.sin(a) * 0.2, -a * 0.8), i % 2 ? H2 : H); }
    if (av.hair === 'dreads') {
      for (let i = 0; i < 11; i++) { const a = -2.3 + i * 0.46, x = -Math.sin(a) * 0.27, z = -Math.cos(a) * 0.25; if (Math.abs(a) < 2.35) add(at(tube(0.036, 0.028, 0.42 + (i % 3) * 0.05, 7), x, 0.2 - (i % 3) * 0.025, z - 0.01), i % 2 ? H : H2); }
      if (open) for (let i = 0; i < 4; i++) add(at(tube(0.034, 0.03, 0.18, 7), -0.15 + i * 0.1, 0.42, 0.2, 0.5, 0, (i - 1.5) * 0.3), i % 2 ? H2 : H);
    }
    if (av.hair === 'short' && open) {
      add(at(roundedBox(0.34, 0.1, 0.14, 0.045), 0.06, 0.43, 0.19, 0.25, 0, -0.16), H2);
      if (bare) add(at(roundedBox(0.4, 0.09, 0.34, 0.044), 0.03, 0.51, 0.02, 0.1, 0, -0.08), H);
    }
    if (deep && open) for (const s of [-1, 1]) add(at(roundedBox(0.2, 0.09, 0.09, 0.04), s * 0.14, 0.395, 0.215, 0, 0, s * -0.45), H2);
    if (av.hair === 'spiky') {
      const spike = (x, y, z, rx, rz, l = 0.24, r = 0.085) => add(at(new THREE.ConeGeometry(r, l, 6).translate(0, l / 2, 0), x, y, z, rx, 0, rz), l > 0.2 ? H : H2);
      if (open) {
        for (const [x, z, h] of [[0, 0.1, 0.3], [-0.15, 0.06, 0.27], [0.15, 0.06, 0.27], [-0.09, -0.1, 0.29], [0.1, -0.1, 0.29], [0, -0.01, 0.34]]) spike(x, 0.45, z, z * 2.2, -x * 3, h, 0.1);
        for (const s of [-1, 1]) spike(s * 0.2, 0.4, -0.08, -0.2, s * -1.15, 0.24, 0.09);
      }
      for (const s of [-1, 1]) spike(s * 0.23, 0.22, -0.16, -0.6, s * -1.5, 0.19, 0.075);
      for (const x of [-0.13, 0, 0.13]) spike(x, 0.17, -0.22, -1.9, 0, 0.19, 0.08);
    }
    if (av.hair === 'bun') {
      const [y, z] = open ? [0.61, -0.08] : [0.17, -0.36];
      add(at(ball(0.145, 1, 0.92, 1), 0, y, z), H);
      add(at(new THREE.TorusGeometry(0.085, 0.028, 8, 16).rotateX(open ? Math.PI / 2 : 0), 0, open ? y - 0.105 : y, open ? z : z + 0.09), color);
    }
    if (av.hair === 'afro') {
      const puff = (r, x, y, z) => add(at(new THREE.IcosahedronGeometry(r, 2), x, y, z), H);
      if (bare) { puff(0.37, 0, 0.47, -0.09); for (const s of [-1, 1]) puff(0.2, s * 0.27, 0.32, -0.1); puff(0.24, 0, 0.2, -0.24); }
      else {
        for (const s of [-1, 1]) { puff(0.15, s * 0.29, 0.165, -0.08); puff(0.145, s * 0.2, 0.12, -0.24); }
        puff(0.17, 0, 0.14, -0.26);
        if (open) { puff(0.25, 0, 0.55, -0.04); for (const s of [-1, 1]) puff(0.17, s * 0.15, 0.51, -0.03); }
      }
    }
  }

  // hats, in the player's colour
  const dark = tint(color, 0.72), white = '#fffdf3', y0 = av.hair === 'none' || av.hair === 'thin' ? 0.44 : 0.5;
  moreHat(hat, add, { color, top: av.hair === 'afro' ? 0.82 : ['flat top', 'quiff'].includes(av.hair) ? 0.62 : y0 });
  if (hat === 'cap') {
    add(at(new THREE.SphereGeometry(0.335, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.78, 0.97), 0, 0.325, -0.015), color);
    add(at(new THREE.CylinderGeometry(0.338, 0.338, 0.05, 22).scale(1, 1, 0.97), 0, 0.335, -0.015), dark);
    add(at(roundedBox(0.42, 0.04, 0.32, 0.019), 0, 0.33, 0.4, 0.16), dark);
    add(at(ball(0.04, 1, 0.6, 1), 0, 0.592, -0.015), '#ffffff');
    add(at(roundedBox(0.15, 0.11, 0.03, 0.014), 0, 0.45, 0.283, -0.38), '#ffffff');
  } else if (hat === 'visor') {
    add(at(roundedBox(0.565, 0.1, 0.54, 0.048, 4), 0, 0.365, -0.012), color);
    add(at(roundedBox(0.5, 0.036, 0.3, 0.017), 0, 0.345, 0.38, 0.2), dark);
    add(at(roundedBox(0.2, 0.05, 0.02, 0.008), 0, 0.37, 0.263), '#ffffff');
  } else if (hat === 'bucket') {
    add(at(new THREE.CylinderGeometry(0.29, 0.345, 0.26, 22), 0, 0.485, -0.02), color);
    add(at(ball(0.29, 1, 0.16, 1), 0, 0.613, -0.02), color);
    add(at(new THREE.CylinderGeometry(0.352, 0.354, 0.055, 22), 0, 0.39, -0.02), '#fff6df');
    const brim = new THREE.CylinderGeometry(0.345, 0.47, 0.075, 24, 1, true);
    add(at(brim, 0, 0.345, -0.02), dark);
    const under = new THREE.CylinderGeometry(0.335, 0.46, 0.075, 24, 1, true); under.index.array.reverse(); under.computeVertexNormals();
    add(at(under, 0, 0.334, -0.02), tint(color, 0.5));
  } else if (hat === 'crown') {
    const gold = '#ffc928', y = av.hair === 'none' ? 0.44 : 0.49;
    add(at(new THREE.CylinderGeometry(0.275, 0.255, 0.13, 24), 0, y + 0.03, 0), gold);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + Math.PI / 6, sx = Math.sin(a), cz = Math.cos(a);
      add(at(new THREE.ConeGeometry(0.13, 0.2, 4).scale(1, 1, 0.45), sx * 0.24, y + 0.18, cz * 0.24, 0, a), gold);
      add(at(ball(0.04), sx * 0.242, y + 0.285, cz * 0.242), '#fff3b0');
      if (i !== 5 && i !== 0) add(at(ball(0.045, 1, 1, 0.6), sx * 0.265, y + 0.035, cz * 0.265, 0, 0), i % 2 ? '#ffffff' : color);
    }
    add(at(ball(0.06, 1, 1, 0.6), 0, y + 0.035, 0.268), color);
  } else if (hat === 'beanie') {
    add(at(dome(0.33, 0.86), 0, 0.35, -0.012), color); add(at(tube(0.342, 0.338, 0.1, 22), 0, 0.36, -0.012), dark);
    add(at(new THREE.IcosahedronGeometry(0.095, 1), 0, 0.68, -0.012), white);
  } else if (hat === 'cowboy') {
    add(at(tube(0.2, 0.27, 0.27), 0, 0.52, -0.01), '#a8672f'); for (const s of [-1, 1]) add(at(ball(0.12, 0.8, 0.55, 1.5), s * 0.09, 0.655, -0.01), '#a8672f');
    add(at(tube(0.276, 0.282, 0.05), 0, 0.42, -0.01), color); const brim = tube(0.52, 0.52, 0.035, 30), q = brim.attributes.position; // curled up at the sides
    for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i); if (Math.hypot(x, z) > 0.1) q.setY(i, q.getY(i) + x * x * 0.75 - z * z * 0.25); }
    brim.computeVertexNormals(); add(at(brim, 0, 0.385, -0.01), '#a8672f');
  } else if (hat === 'top hat') {
    add(at(tube(0.27, 0.245, 0.42, 24), 0, 0.62, -0.01), '#23262f'); add(at(tube(0.258, 0.255, 0.08, 24), 0, 0.46, -0.01), color); add(at(tube(0.4, 0.4, 0.035, 26), 0, 0.41, -0.01), '#23262f');
  } else if (hat === 'headband') {
    add(at(roundedBox(0.55, 0.085, 0.525, 0.04, 4), 0, 0.375, -0.012), color); add(at(roundedBox(0.555, 0.022, 0.53, 0.01, 4), 0, 0.375, -0.012), white);
  } else if (hat === 'helmet') {
    add(at(dome(0.345, 0.9), 0, 0.33, -0.015), color); add(at(tube(0.345, 0.345, 0.06, 22), 0, 0.33, -0.015), color); add(at(roundedBox(0.36, 0.035, 0.2, 0.016), 0, 0.315, 0.36, 0.14), dark);
    for (const s of [-1, 1]) add(at(ball(0.13, 0.35, 1.1, 1), s * 0.285, 0.2, -0.02), color);
    add(at(roundedBox(0.05, 0.03, 0.5, 0.012), 0, 0.63, -0.02), white);
  } else if (hat === 'party') {
    add(at(new THREE.ConeGeometry(0.17, 0.44, 18), 0.03, y0 + 0.2, 0, 0, 0, -0.08), color); for (let i = 0; i < 7; i++) { const a = i * 2.4, q = i / 7; add(at(ball(0.026), 0.03 + Math.sin(a) * 0.15 * (1 - q), y0 + 0.02 + q * 0.38, Math.cos(a) * 0.15 * (1 - q)), i % 2 ? '#ffd23f' : white); }
    add(at(new THREE.IcosahedronGeometry(0.07, 1), 0.05, y0 + 0.43, 0), '#ffd23f');
  } else if (hat === 'chef') {
    add(at(tube(0.29, 0.275, 0.17, 22), 0, 0.42, -0.01), white); for (let i = 0; i < 6; i++) add(at(ball(0.16), Math.sin(i * 1.047) * 0.17, 0.58, Math.cos(i * 1.047) * 0.17 - 0.01), '#ffffff'); add(at(ball(0.2), 0, 0.64, -0.01), '#ffffff');
  } else if (hat === 'wizard') {
    add(at(tube(0.47, 0.47, 0.035, 26), 0, 0.385, -0.01), '#4b3aa8'); add(at(tube(0.17, 0.29, 0.34), 0, 0.55, -0.01), '#5a46c4'); add(at(new THREE.ConeGeometry(0.17, 0.36, 18), 0.045, 0.88, -0.03, -0.1, 0, -0.26), '#5a46c4');
    add(at(tube(0.282, 0.294, 0.055), 0, 0.43, -0.01), color); for (const [x, y, z] of [[0.1, 0.56, 0.22], [-0.12, 0.65, 0.17], [0.02, 0.77, 0.12]]) add(at(flat('star', 0.06, 0.02), x, y, z, -0.35), '#ffd84a');
  } else if (hat === 'straw') {
    add(at(tube(0.5, 0.53, 0.03, 28), 0, 0.375, -0.01), '#e9c46a'); add(at(dome(0.3, 0.8), 0, 0.38, -0.01), '#f0cf7c'); add(at(tube(0.304, 0.308, 0.065, 24), 0, 0.42, -0.01), color);
  } else if (hat === 'propeller') {
    for (let i = 0; i < 6; i++) add(at(new THREE.SphereGeometry(0.335, 5, 9, i * Math.PI / 3, Math.PI / 3, 0, Math.PI / 2).scale(1, 0.78, 0.97), 0, 0.325, -0.015), ['#ff5a36', '#ffd23f', '#38b6e8'][i % 3]);
    add(at(roundedBox(0.4, 0.035, 0.24, 0.016), 0, 0.33, 0.37, 0.16), dark); add(at(tube(0.016, 0.016, 0.1, 8), 0, 0.63, -0.015), '#8d95a3'); add(at(roundedBox(0.4, 0.022, 0.07, 0.01), 0, 0.68, -0.015, 0, 0.5), '#ffd23f'); add(at(ball(0.03), 0, 0.7, -0.015), '#ff5a36');
  } else if (hat === 'pirate') {
    add(at(dome(0.31, 0.72), 0, 0.36, -0.03), '#23262f'); add(at(roundedBox(0.82, 0.24, 0.06, 0.028), 0, 0.46, 0.22, -0.28), '#23262f'); add(at(roundedBox(0.7, 0.2, 0.06, 0.028), 0, 0.44, -0.29, 0.3), '#23262f');
    add(at(roundedBox(0.82, 0.03, 0.07, 0.012), 0, 0.575, 0.187, -0.28), '#ffc928'); add(at(ball(0.062, 1, 0.95, 0.5), 0, 0.485, 0.25), white); add(at(roundedBox(0.075, 0.045, 0.03, 0.012), 0, 0.43, 0.268), white);
    for (const s of [-1, 1]) { add(at(ball(0.017), s * 0.024, 0.485, 0.28), '#23262f'); add(at(roundedBox(0.24, 0.024, 0.02, 0.008), 0, 0.425, 0.255, 0, 0, s * 0.45), white); }
  } else if (hat === 'viking') {
    add(at(dome(0.335, 0.86), 0, 0.34, -0.012), '#b9c2cf'); add(at(tube(0.345, 0.345, 0.075, 22), 0, 0.35, -0.012), '#c98a2b'); add(at(roundedBox(0.06, 0.3, 0.05, 0.02), 0, 0.52, 0.2, -0.75), '#c98a2b');
    for (const s of [-1, 1]) { add(at(tube(0.05, 0.075, 0.16, 10), s * 0.38, 0.44, -0.012, 0, 0, s * -1.1), white); add(at(new THREE.ConeGeometry(0.05, 0.22, 10), s * 0.475, 0.57, -0.012, 0, 0, s * -0.22), white); }
  } else if (hat === 'cat ears' || hat === 'bunny ears') {
    const top = av.hair === 'none' ? 0.44 : av.hair === 'afro' ? 0.72 : 0.5, cat = hat === 'cat ears', c = cat ? (av.hair === 'none' ? color : tint(av.hairColor, 0.8)) : white;
    for (const s of [-1, 1]) {
      if (cat) { add(at(new THREE.ConeGeometry(0.105, 0.2, 4).rotateY(Math.PI / 4).scale(1, 1, 0.55), s * 0.17, top + 0.07, 0.02, 0, 0, s * -0.22), c); add(at(new THREE.ConeGeometry(0.06, 0.13, 4).rotateY(Math.PI / 4).scale(1, 1, 0.5), s * 0.168, top + 0.055, 0.056, 0, 0, s * -0.22), '#ff9fbd'); } else { add(at(roundedBox(0.12, 0.44, 0.07, 0.034), s * 0.11, top + 0.2, 0, 0, 0, s * -0.16), c); add(at(roundedBox(0.06, 0.32, 0.03, 0.014), s * 0.11, top + 0.2, 0.034, 0, 0, s * -0.16), '#ff9fbd'); }
    }
    add(at(ring(0.275, 0.02, Math.PI), 0, top - 0.24, 0), color);
  } else if (hat === 'flowers') {
    for (let i = 0; i < 9; i++) { const a = i * 0.698, x = Math.sin(a) * 0.275, z = Math.cos(a) * 0.262 - 0.01, c = ['#ff7fae', '#ffffff', '#ffd84a'][i % 3]; for (let k = 0; k < 5; k++) add(at(ball(0.034, 1, 0.7, 1), x + Math.cos(k * 1.257) * 0.04, 0.42 + Math.sin(k * 1.257) * 0.04, z), c); add(at(ball(0.026), x * 1.1, 0.42, z * 1.1), i % 3 === 2 ? '#ff8a3c' : '#ffc21a'); }
    add(at(roundedBox(0.55, 0.05, 0.53, 0.02, 4), 0, 0.4, -0.012), '#3f8f35');
  } else if (hat === 'halo') add(at(ring(0.2, 0.03).rotateX(Math.PI / 2), 0, av.hair === 'afro' ? 0.98 : 0.76, 0), '#ffe169');
  if (av.extra === 'headphones') {
    const top = bare || hat === 'headband' ? (av.hair === 'afro' && bare ? 0.8 : 0.535) : 0.1; // over the hair, or round the neck when a hat is in the way
    if (top > 0.3) { add(at(ring(0.31, 0.03, Math.PI), 0, top - 0.31, -0.02), '#22252e'); for (const s of [-1, 1]) { add(at(tube(0.1, 0.1, 0.08, 16).rotateZ(Math.PI / 2), s * 0.3, 0.22, -0.02), '#22252e'); add(at(tube(0.075, 0.075, 0.03, 16).rotateZ(Math.PI / 2), s * 0.345, 0.22, -0.02), color); } } else {
      add(at(ring(0.25, 0.03, Math.PI).rotateX(-Math.PI / 2), 0, -0.02, 0), '#22252e'); for (const s of [-1, 1]) add(at(tube(0.085, 0.085, 0.07, 14), s * 0.22, -0.05, 0.12, 0.5), color);
    }
  }
  return parts;
}

// ---- full costumes: the face stays the player's own ----------------------
function costumeHead(av, color) {
  const kind = av.costume, face = { ...av, hat: 'hood', hair: 'none', extra: 'none', glasses: kind === 'robot' || kind === 'ninja' ? 'none' : av.glasses, beard: kind === 'robot' || kind === 'ninja' ? 'none' : av.beard };
  const parts = plainHead(face, color), add = (g, c) => parts.push([g, c]);
  const hood = (c) => { add(at(roundedBox(0.61, 0.2, 0.58, 0.095, 4), 0, 0.47, -0.02), c); add(at(roundedBox(0.61, 0.62, 0.2, 0.09, 4), 0, 0.24, -0.2), c); for (const s of [-1, 1]) add(at(roundedBox(0.12, 0.56, 0.46, 0.055), s * 0.27, 0.23, -0.02), c); add(at(roundedBox(0.56, 0.1, 0.4, 0.045), 0, -0.01, 0.0), c); };
  if (kind === 'astronaut') {
    hood('#f4f6fa'); add(at(ring(0.315, 0.045), 0, 0.23, 0.2), '#aeb8c6'); add(at(roundedBox(0.4, 0.05, 0.1, 0.02), 0, 0.565, 0.14), '#6cc7f2');
    for (const s of [-1, 1]) add(at(tube(0.085, 0.085, 0.08, 14).rotateZ(Math.PI / 2), s * 0.35, 0.24, -0.02), color); add(at(tube(0.012, 0.012, 0.2, 6), 0.35, 0.42, -0.02), '#aeb8c6'); add(at(ball(0.035), 0.35, 0.53, -0.02), '#ff5a36');
  } else if (kind === 'dino') {
    const g = '#4fb553'; hood(g); add(at(roundedBox(0.52, 0.16, 0.34, 0.07), 0, 0.5, 0.26), g);
    for (const s of [-1, 1]) { add(at(ball(0.075), s * 0.17, 0.6, 0.18), '#ffffff'); add(at(ball(0.038), s * 0.175, 0.615, 0.235), '#1b1d24'); add(at(ball(0.018), s * 0.08, 0.56, 0.425), '#2f7a35'); }
    for (let i = 0; i < 5; i++) add(at(new THREE.ConeGeometry(0.032, 0.07, 5).rotateX(Math.PI), -0.18 + i * 0.09, 0.405, 0.4), '#ffffff');
    for (let i = 0; i < 4; i++) add(at(new THREE.ConeGeometry(0.075, 0.17, 4), 0, 0.62 - i * i * 0.045, -0.08 - i * 0.085, -0.35 - i * 0.4), '#ff9d3b');
  } else if (kind === 'robot') {
    parts.length = 0; add(at(roundedBox(0.56, 0.5, 0.5, 0.06, 3), 0, 0.25, 0), '#b9c4d2'); add(at(roundedBox(0.46, 0.34, 0.04, 0.03), 0, 0.25, 0.245), '#152033');
    for (const s of [-1, 1]) { add(at(roundedBox(0.09, 0.11, 0.03, 0.02), s * 0.105, 0.3, 0.262), '#5ff2e2'); add(at(tube(0.08, 0.08, 0.07, 14).rotateZ(Math.PI / 2), s * 0.31, 0.25, 0), color); }
    for (let i = -2; i <= 2; i++) add(at(roundedBox(0.04, i % 2 ? 0.05 : 0.03, 0.02, 0.006), i * 0.05, 0.165, 0.263), '#5ff2e2');
    add(at(tube(0.014, 0.014, 0.16, 6), 0, 0.57, 0), '#8d95a3'); add(at(ball(0.055), 0, 0.68, 0), '#ff5a36');
  } else if (kind === 'panda') {
    hood('#fbfaf4'); for (const s of [-1, 1]) { add(at(ball(0.12, 1, 1, 0.6), s * 0.23, 0.58, -0.02), '#23262f'); add(at(ball(0.062, 1, 1, 0.5), s * 0.23, 0.58, 0.05), '#5b606c'); }
  } else if (kind === 'hero') {
    hood(color); for (const s of [-1, 1]) add(at(new THREE.ConeGeometry(0.06, 0.2, 4), s * 0.25, 0.63, -0.02, 0, 0, s * -0.12), color);
    add(at(roundedBox(0.49, 0.1, 0.05, 0.03), 0, 0.335, 0.215), '#23262f'); add(at(flat('star', 0.075, 0.03), 0, 0.49, 0.285), '#ffd23f');
  } else if (kind === 'ninja') {
    hood('#262a36'); add(at(roundedBox(0.52, 0.2, 0.1, 0.045), 0, 0.09, 0.2), '#262a36'); add(at(roundedBox(0.52, 0.09, 0.1, 0.035), 0, 0.375, 0.21), '#262a36');
    add(at(roundedBox(0.63, 0.075, 0.62, 0.035, 4), 0, 0.43, -0.01), color); for (const s of [-1, 1]) add(at(roundedBox(0.075, 0.32, 0.03, 0.012), s * 0.07, 0.29, -0.35, 0.35, 0, s * 0.25), color);
  } else if (kind === 'bee') {
    hood('#ffce2e'); add(at(roundedBox(0.62, 0.075, 0.6, 0.035, 4), 0, 0.51, -0.02), '#23262f');
    for (const s of [-1, 1]) { add(at(tube(0.014, 0.014, 0.24, 6), s * 0.13, 0.68, 0.06, 0.2, 0, s * -0.3), '#23262f'); add(at(ball(0.05), s * 0.17, 0.8, 0.085), '#23262f'); }
  } else { // knight
    hood('#b9c2cf'); add(at(roundedBox(0.6, 0.12, 0.14, 0.04), 0, 0.44, 0.24, -0.35), '#dfe5ee'); for (let i = -2; i <= 2; i++) add(at(roundedBox(0.05, 0.02, 0.03, 0.006), i * 0.1, 0.45, 0.31, -0.35), '#4a5262');
    add(at(roundedBox(0.05, 0.12, 0.5, 0.02), 0, 0.6, -0.04), '#ffc928'); for (let i = 0; i < 4; i++) add(at(ball(0.1 - i * 0.012, 0.6, 1, 1), 0, 0.72 - i * i * 0.03, 0.02 - i * 0.12), color);
  }
  return parts;
}

// ---- body ----------------------------------------------------------------
// Torso space: hips at y 0, neck at 0.65, +z is the front. `w` is the width of the build. `seg` is the length of half an arm.
const COSTUME = { // [body, trousers, shoes, sleeves, hands or null for skin]
  astronaut: ['#f4f6fa', '#f4f6fa', '#aeb8c6', '#f4f6fa', '#6b7587'], dino: ['#4fb553', '#4fb553', '#3c9440', '#4fb553', '#4fb553'], robot: ['#b9c4d2', '#8d99ab', '#5b6577', '#8d99ab', '#5b6577'],
  panda: ['#fbfaf4', '#23262f', '#23262f', '#23262f', '#23262f'], hero: [null, null, '#23262f', null, '#ffd23f'], ninja: ['#262a36', '#262a36', '#15181f', '#262a36', '#15181f'],
  bee: ['#ffce2e', '#23262f', '#23262f', '#23262f', '#23262f'], knight: ['#b9c2cf', '#8792a3', '#dfe5ee', '#dfe5ee', '#8792a3'],
};
function wings(add, colors) {
  for (const s of [-1, 1]) for (const [y, r, l, c] of [[0.56, 0.5, 0.3, 0], [0.36, -0.35, 0.22, 1]]) add(at(ball(l, 1, 0.55, 0.12), s * (0.12 + l * 0.8), y, -0.24, 0, s * 0.35, s * r), colors[c]);
}
function cape(add, w, color) {
  add(at(roundedBox(0.5 * w, 0.1, 0.12, 0.04), 0, 0.6, -0.16 * w), color); add(at(roundedBox(0.6 * w, 0.55, 0.045, 0.02), 0, 0.36, -0.2 * w - 0.02, 0.06), color); add(at(roundedBox(0.72 * w, 0.5, 0.045, 0.02), 0, -0.1, -0.2 * w - 0.07, 0.14), tint(color, 0.9));
}

export function torsoParts(av, color, w) {
  const parts = [], add = (g, c) => parts.push([g, c]), front = 0.168 * w, { shirt, pants, skin, top, extra, costume } = av;
  const trunk = (c, belt, buckle = '#ffd23c') => { add(at(roundedBox(0.6 * w, 0.6, 0.34 * w, 0.075), 0, 0.35, 0), c); add(at(roundedBox(0.575 * w, 0.1, 0.325 * w, 0.03), 0, 0.03, 0), belt); if (buckle) add(at(roundedBox(0.09, 0.075, 0.03, 0.01), 0, 0.03, 0.165 * w), buckle); };
  const neck = () => add(at(roundedBox(0.2, 0.12, 0.2, 0.05), 0, 0.68, 0), tint(skin, 0.9));
  const collar = (c) => add(at(roundedBox(0.3, 0.075, 0.29, 0.03), 0, 0.655, 0.01), c);
  const button = (y, c, r = 0.022) => add(at(ball(r, 1, 1, 0.5), 0, y, front + 0.004), c);

  if (costume !== 'none') {
    const [body, legs] = COSTUME[costume], c = body ?? color;
    trunk(c, tint(legs ?? color, costume === 'panda' || costume === 'dino' ? 1 : 0.8), costume === 'dino' || costume === 'panda' || costume === 'bee' ? null : '#ffd23c'); collar(costume === 'robot' ? '#5b6577' : c);
    if (costume === 'astronaut') { add(at(roundedBox(0.3, 0.2, 0.06, 0.02), 0, 0.36, front), '#8d99ab'); [['#ff5a36', -0.08], ['#ffd23f', 0], ['#4cc46a', 0.08]].forEach(([k, x]) => add(at(ball(0.025), x, 0.4, front + 0.03), k)); add(at(roundedBox(0.44, 0.5, 0.2, 0.05), 0, 0.36, -0.26 * w), '#dfe5ee'); add(at(roundedBox(0.12, 0.08, 0.02, 0.01), -0.19 * w, 0.55, front), color); }
    if (costume === 'dino') { add(at(roundedBox(0.36 * w, 0.48, 0.04, 0.018), 0, 0.32, front - 0.005), '#d8f0a2'); for (const y of [0.18, 0.3, 0.42]) add(at(roundedBox(0.34 * w, 0.014, 0.045, 0.005), 0, y, front - 0.003), '#a9cf74'); [[0.05, -0.26, 0.15], [0.0, -0.42, 0.115], [0.0, -0.56, 0.08], [0.04, -0.67, 0.05]].forEach(([y, z, r]) => add(at(ball(r, 1, 1, 1.3), 0, y, z), '#4fb553')); for (let i = 0; i < 4; i++) add(at(new THREE.ConeGeometry(0.07, 0.15, 4), 0, 0.5 - i * 0.15, -0.2 * w - i * 0.03, -1.2), '#ff9d3b'); }
    if (costume === 'robot') { add(at(roundedBox(0.34, 0.24, 0.04, 0.02), 0, 0.4, front), '#152033'); add(at(flat('heart', 0.055, 0.02), 0, 0.41, front + 0.024), '#ff5a7d'); for (let i = -1; i <= 1; i++) add(at(ball(0.024), i * 0.09, 0.2, front), ['#ffd23f', '#5ff2e2', '#ff5a36'][i + 1]); }
    if (costume === 'panda') { add(at(roundedBox(0.615 * w, 0.2, 0.355 * w, 0.08), 0, 0.56, 0), '#23262f'); add(at(ball(0.09), 0, 0.08, -0.2 * w), '#23262f'); }
    if (costume === 'hero') { cape(add, w, '#ffd23f'); add(at(flat('star', 0.12, 0.03), 0, 0.42, front), '#ffd23f'); }
    if (costume === 'ninja') { add(at(roundedBox(0.6 * w, 0.09, 0.35 * w, 0.03), 0, 0.12, 0), color); for (const s of [-1, 1]) add(at(roundedBox(0.09, 0.56, 0.03, 0.012), s * 0.05, 0.42, front, 0, 0, s * 0.35), '#3b4152'); add(at(roundedBox(0.05, 0.72, 0.05, 0.015), 0.04, 0.42, -0.21 * w, 0, 0, 0.7), '#6b7587'); add(at(roundedBox(0.065, 0.22, 0.065, 0.02), -0.26, 0.72, -0.21 * w, 0, 0, 0.7), color); }
    if (costume === 'bee') { for (const y of [0.17, 0.38]) add(at(roundedBox(0.612 * w, 0.1, 0.352 * w, 0.05), 0, y, 0), '#23262f'); wings(add, ['#e3f6ff', '#c9ebfb']); add(at(new THREE.ConeGeometry(0.05, 0.16, 8), 0, 0.06, -0.24 * w, -1.7), '#23262f'); }
    if (costume === 'knight') { add(at(roundedBox(0.4 * w, 0.42, 0.04, 0.018), 0, 0.36, front), color); add(at(flat('star', 0.13, 0.03), 0, 0.38, front + 0.02), '#ffd84a'); for (const s of [-1, 1]) add(at(ball(0.15, 1, 0.7, 1), s * 0.33 * w, 0.62, 0), '#dfe5ee'); }
    return parts;
  }

  trunk(top === 'jacket' || top === 'tuxedo' || top === 'vest' ? (top === 'vest' ? '#fffaf0' : '#ffffff') : shirt, tint(pants, 0.6)); neck();
  const halves = (c, gap, back = true) => { for (const s of [-1, 1]) add(at(roundedBox(0.3 * w - gap / 2 + 0.02, 0.59, 0.37 * w, 0.06), s * (0.15 * w + gap / 4 + 0.005), 0.352, 0), c); if (back) add(at(roundedBox(0.4 * w, 0.58, 0.1, 0.03), 0, 0.352, -0.145 * w), c); };
  moreTop(top, add, { w, front, shirt, color, skin, collar });
  if (top === 'tee') { collar(color); add(at(roundedBox(0.1, 0.2, 0.02, 0.009), 0, 0.55, front), color); }
  if (top === 'stripes') { collar('#fffdf3'); for (const y of [0.16, 0.3, 0.44]) add(at(roundedBox(0.608 * w, 0.065, 0.348 * w, 0.03), 0, y, 0), '#fffdf3'); }
  if (top === 'jersey') {
    collar(color); for (const s of [-1, 1]) add(at(roundedBox(0.05, 0.54, 0.24 * w, 0.02), s * 0.29 * w, 0.34, 0), '#fffdf3');
    for (const z of [front, -front]) { add(at(roundedBox(0.055, 0.24, 0.02, 0.009), 0.055, 0.37, z), '#fffdf3'); for (const [x, y, l] of [[-0.06, 0.48, 0.12], [-0.06, 0.26, 0.12]]) add(at(roundedBox(l, 0.05, 0.02, 0.009), x, y, z), '#fffdf3'); add(at(roundedBox(0.05, 0.24, 0.02, 0.009), -0.06, 0.37, z), '#fffdf3'); }
  }
  if (top === 'polo') { for (const s of [-1, 1]) add(at(roundedBox(0.17, 0.06, 0.12, 0.02), s * 0.08, 0.645, 0.1, 0.3, 0, s * 0.3), '#fffdf3'); add(at(roundedBox(0.28, 0.07, 0.2, 0.03), 0, 0.655, -0.05), '#fffdf3'); add(at(roundedBox(0.07, 0.2, 0.02, 0.009), 0, 0.54, front), tint(shirt, 0.8)); button(0.58, '#fffdf3', 0.015); button(0.5, '#fffdf3', 0.015); add(at(roundedBox(0.08, 0.06, 0.02, 0.008), 0.16 * w, 0.48, front), color); }
  if (top === 'hoodie') { add(at(roundedBox(0.46, 0.2, 0.2, 0.08), 0, 0.62, -0.15 * w), tint(shirt, 0.85)); for (const s of [-1, 1]) { add(at(roundedBox(0.15, 0.09, 0.26, 0.04), s * 0.15, 0.65, 0.02, 0.15), tint(shirt, 0.85)); add(at(roundedBox(0.022, 0.18, 0.02, 0.008), s * 0.06, 0.52, front + 0.002), '#fffdf3'); } add(at(roundedBox(0.34 * w, 0.17, 0.04, 0.02), 0, 0.17, front), tint(shirt, 0.85)); add(at(roundedBox(0.607 * w, 0.075, 0.35 * w, 0.03), 0, 0.075, 0), tint(shirt, 0.8)); }
  if (top === 'tank') { for (const s of [-1, 1]) add(at(roundedBox(0.13, 0.09, 0.35 * w, 0.03), s * 0.24 * w, 0.62, 0), skin); add(at(roundedBox(0.2, 0.12, 0.03, 0.012), 0, 0.6, front - 0.008), skin); add(at(roundedBox(0.607 * w, 0.05, 0.348 * w, 0.02), 0, 0.12, 0), color); }
  if (top === 'jacket') { halves(shirt, 0.14); for (const s of [-1, 1]) { add(at(roundedBox(0.09, 0.3, 0.03, 0.012), s * 0.1, 0.5, front + 0.018, 0, 0, s * 0.28), color); } add(at(roundedBox(0.34, 0.1, 0.3, 0.035), 0, 0.66, -0.03), color); }
  if (top === 'vest') { halves(shirt, 0.12); for (const y of [0.24, 0.4]) add(at(roundedBox(0.63 * w, 0.02, 0.375 * w, 0.008), 0, y, 0), tint(shirt, 0.72)); collar(color); }
  if (top === 'overalls') { const d = pants; add(at(roundedBox(0.36 * w, 0.34, 0.03, 0.012), 0, 0.3, front + 0.004), d); add(at(roundedBox(0.62 * w, 0.2, 0.36 * w, 0.05), 0, 0.09, 0), d); for (const s of [-1, 1]) { add(at(roundedBox(0.065, 0.3, 0.36 * w, 0.02), s * 0.15 * w, 0.52, 0), d); add(at(ball(0.026, 1, 1, 0.5), s * 0.14 * w, 0.44, front + 0.024), '#ffd23c'); } add(at(roundedBox(0.16, 0.1, 0.02, 0.008), 0, 0.33, front + 0.02), tint(d, 0.75)); collar(shirt); }
  if (top === 'tuxedo') { halves('#23262f', 0.2); for (const s of [-1, 1]) add(at(roundedBox(0.085, 0.32, 0.03, 0.012), s * 0.12, 0.48, front + 0.018, 0, 0, s * 0.32), '#3b4152'); for (const y of [0.4, 0.3, 0.2]) button(y, '#23262f', 0.017); collar('#ffffff'); if (extra !== 'bow tie' && extra !== 'scarf') bow(shirt); }
  function bow(c) { for (const s of [-1, 1]) add(at(new THREE.ConeGeometry(0.06, 0.12, 4).rotateZ(s * Math.PI / 2).scale(1, 1, 0.6), s * 0.065, 0.61, front + 0.03), c); add(at(ball(0.03), 0, 0.61, front + 0.03), tint(c, 0.8)); }

  if (av.bottom === 'skirt') { add(at(tube(0.29 * w, 0.42 * w, 0.32, 14).scale(1, 1, 0.8), 0, -0.1, 0), pants); add(at(tube(0.415 * w, 0.43 * w, 0.04, 14).scale(1, 1, 0.8), 0, -0.25, 0), tint(pants, 0.75)); }
  if (extra === 'scarf') { add(at(roundedBox(0.42, 0.13, 0.4, 0.06), 0, 0.665, 0.01), color); add(at(roundedBox(0.12, 0.36, 0.05, 0.022), 0.12, 0.47, front + 0.035, 0, 0, 0.08), color); add(at(roundedBox(0.124, 0.05, 0.054, 0.02), 0.128, 0.35, front + 0.036, 0, 0, 0.08), '#fffdf3'); }
  if (extra === 'bow tie') bow(color);
  if (extra === 'medal') { for (const s of [-1, 1]) add(at(roundedBox(0.045, 0.34, 0.02, 0.008), s * 0.075, 0.5, front + 0.012, 0, 0, s * 0.42), color); add(at(tube(0.085, 0.085, 0.03, 20).rotateX(Math.PI / 2), 0, 0.3, front + 0.025), '#ffc928'); add(at(flat('star', 0.05, 0.02), 0, 0.3, front + 0.045), '#fff3b0'); }
  if (extra === 'backpack') { add(at(roundedBox(0.44, 0.48, 0.22, 0.08), 0, 0.36, -0.17 * w - 0.11), color); add(at(roundedBox(0.32, 0.2, 0.08, 0.035), 0, 0.24, -0.17 * w - 0.23), tint(color, 0.8)); for (const s of [-1, 1]) add(at(roundedBox(0.06, 0.44, 0.37 * w, 0.025), s * 0.18 * w, 0.44, 0.005), tint(color, 0.72)); }
  if (extra === 'cape') cape(add, w, color);
  if (extra === 'wings') wings(add, ['#ffffff', '#e6f0ff']);
  if (extra === 'guitar') { // slung across the back
    const g = [], wood = '#c9702b'; g.push([ball(0.19, 1, 0.95, 0.32), wood], [at(ball(0.145, 1, 0.95, 0.4), 0, 0.2, 0), wood], [at(tube(0.05, 0.05, 0.13, 14).rotateX(Math.PI / 2), 0, 0.08, 0), '#2b1a10'], [at(roundedBox(0.055, 0.5, 0.035, 0.012), 0, 0.52, -0.02), '#5b3216'], [at(roundedBox(0.095, 0.13, 0.04, 0.015), 0, 0.82, -0.02), '#2b1a10']);
    for (const [q, c] of g) add(at(q, 0.1, 0.12, -0.17 * w - 0.09, 0, 0, 0.6), c); add(at(roundedBox(0.055, 0.72, 0.37 * w, 0.02), 0, 0.38, 0.004, 0, 0, 0.72), '#22252e');
  }
  return parts;
}
function white() { return '#fffdf3'; }

export function legParts(av, color, w) {
  const parts = [], add = (g, c) => parts.push([g, c]), { pants, skin, bottom } = av, suit = av.costume !== 'none' && COSTUME[av.costume];
  const shoe = (c, sole) => { add(at(roundedBox(0.27 * w, 0.1, 0.41, 0.045), 0, -0.665, 0.05), c); add(at(roundedBox(0.275 * w, 0.045, 0.42, 0.02), 0, -0.716, 0.05), sole); };
  const leg = (c) => add(at(roundedBox(0.26 * w, 0.7, 0.29 * w, 0.06), 0, -0.33, 0), c), band = (h, y, c, k = 1.04) => add(at(roundedBox(0.26 * w * k, h, 0.29 * w * k, 0.04), 0, y, 0), c);
  if (suit) {
    leg(suit[1] ?? color); shoe(suit[2], tint(suit[2], 0.75));
    if (av.costume === 'astronaut') { band(0.06, -0.3, '#aeb8c6'); band(0.09, -0.56, color); }
    if (av.costume === 'robot') for (const y of [-0.25, -0.38, -0.51]) band(0.035, y, '#b9c4d2', 1.08);
    if (av.costume === 'hero') { band(0.2, -0.52, '#23262f', 1.06); band(0.12, -0.02, '#23262f', 1.06); }
    if (av.costume === 'dino') for (const s of [-1, 0, 1]) add(at(new THREE.ConeGeometry(0.03, 0.08, 6).rotateX(1.4), s * 0.075, -0.69, 0.27), '#ffffff');
    if (av.costume === 'knight') add(at(ball(0.11, 1, 0.8, 0.7), 0, -0.34, 0.11 * w), '#dfe5ee');
    return parts;
  }
  if (bottom === 'shorts' || bottom === 'skirt') { leg(skin); if (bottom === 'shorts') band(0.36, -0.14, pants, 1.12); band(0.1, -0.57, '#fffdf3'); } else leg(pants);
  if (bottom === 'track') { for (const s of [-1, 1]) add(at(roundedBox(0.02, 0.62, 0.06, 0.006), s * 0.13 * w, -0.31, 0), '#fffdf3'); band(0.06, -0.58, tint(pants, 0.75)); }
  if (bottom === 'cargo') { for (const s of [-1, 1]) { add(at(roundedBox(0.06, 0.17, 0.17, 0.02), s * 0.13 * w, -0.3, 0), tint(pants, 0.85)); add(at(roundedBox(0.066, 0.045, 0.176, 0.015), s * 0.13 * w, -0.23, 0), tint(pants, 0.72)); } band(0.05, -0.59, tint(pants, 0.8), 1.08); }
  if (!moreShoes(av.shoes, { add, shoe, band, color, skin, w })) switch (av.shoes) {
    case 'white': shoe('#fbfaf4', '#d5d9e0'); add(at(roundedBox(0.28 * w, 0.03, 0.12, 0.01), 0, -0.66, 0.03), color); break;
    case 'black': shoe('#23262f', '#fffdf3'); break;
    case 'gold': shoe('#ffc928', '#fff3b0'); break;
    case 'high tops': shoe(color, '#ffffff'); band(0.2, -0.56, color, 1.1); band(0.03, -0.47, '#fffdf3', 1.12); add(at(tube(0.05, 0.05, 0.02, 14).rotateZ(Math.PI / 2), 0.15 * w, -0.57, 0), '#fffdf3'); break;
    case 'boots': shoe('#8a5a2b', '#4a2d14'); band(0.27, -0.54, '#8a5a2b', 1.12); band(0.05, -0.42, '#a8733a', 1.18); break;
    case 'sandals': add(at(roundedBox(0.255 * w, 0.09, 0.39, 0.04), 0, -0.665, 0.05), skin); add(at(roundedBox(0.28 * w, 0.04, 0.43, 0.018), 0, -0.716, 0.05), '#7a4a22'); for (const z of [0.0, 0.13]) add(at(roundedBox(0.275 * w, 0.095, 0.05, 0.02), 0, -0.655, z), color); break;
    case 'bunny': shoe('#fbfaf4', '#ffd9e6'); add(at(ball(0.13, 1, 0.75, 1), 0, -0.63, 0.17), '#ffffff'); for (const s of [-1, 1]) { add(at(roundedBox(0.05, 0.17, 0.03, 0.014), s * 0.05, -0.5, 0.13, -0.4, 0, s * -0.15), '#ffb3cf'); add(at(ball(0.016), s * 0.045, -0.61, 0.295), '#23262f'); } add(at(ball(0.018), 0, -0.64, 0.305), '#ff7fae'); break;
    default: shoe(color, '#ffffff');
  }
  return parts;
}

/** [upper arm, forearm, hand] for the side s (-1 or 1). */
export function armParts(av, color, s, seg) {
  const { shirt, skin, top, costume } = av, suit = costume !== 'none' && COSTUME[costume];
  const up = (c, r = 0.185) => [roundedBox(r, seg + 0.13, r, 0.06), c], low = (c, r = 0.145) => [roundedBox(r, seg + 0.08, r, 0.055), c], hand = (c) => [roundedBox(0.18, 0.18, 0.18, 0.07), c];
  const cuff = (y, c, r) => [at(roundedBox(r, 0.05, r, 0.02), 0, y, 0), c];
  if (suit) {
    const c = suit[3] ?? color; const a = [[up(c)], [low(c, 0.165)], [hand(suit[4] ?? skin)]];
    if (costume === 'astronaut') { a[0].push(cuff(0.05, color, 0.2)); a[1].push(cuff(0.14, '#aeb8c6', 0.185)); }
    if (costume === 'robot') for (const y of [-0.1, 0, 0.1]) a[1].push(cuff(y, '#b9c4d2', 0.18));
    if (costume === 'hero') a[1].push([at(roundedBox(0.18, 0.2, 0.18, 0.04), 0, 0.1, 0), '#ffd23f']);
    if (costume === 'ninja') a[1].push(cuff(0.04, color, 0.178), cuff(0.13, color, 0.178));
    return a;
  }
  const more = moreSleeve(top, av.shirt ? { shirt, color } : {});
  if (more) return [[up(more[0] ?? skin), ...(more[1] ? [cuff(0.19, more[1], 0.194)] : [])], [low(more[2] ? shirt : skin, more[2] ? 0.165 : 0.145), ...(more[2] ? [cuff(0.17, tint(shirt, 0.8), 0.178)] : [])], [hand(s > 0 ? color : skin)]];
  const parts = [[up(top === 'tank' ? skin : top === 'vest' ? '#fffaf0' : top === 'tuxedo' ? '#23262f' : shirt)], [low(skin)], [hand(s > 0 ? color : skin)]];
  if (top === 'hoodie' || top === 'jacket' || top === 'tuxedo' || top === 'vest') { const c = top === 'tuxedo' ? '#23262f' : top === 'vest' ? '#fffaf0' : shirt; parts[1] = [low(c, 0.165), cuff(0.17, top === 'tuxedo' ? '#ffffff' : top === 'jacket' ? color : tint(c, 0.8), 0.178)]; }
  if (top === 'stripes') parts[0].push(cuff(-0.03, '#fffdf3', 0.192), cuff(0.1, '#fffdf3', 0.192));
  if (top === 'jersey' || top === 'polo') parts[0].push(cuff(0.19, top === 'jersey' ? color : '#fffdf3', 0.194));
  return parts;
}
