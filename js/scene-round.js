// Soft, round people: every body part, with all it wears, is bent from a box toward a ball or a capsule, so hats, hair and costumes stay where they belong.
import * as THREE from '../vendor/three.module.js';

const lim = (v) => Math.max(-1, Math.min(1, v));
const root = (a, b) => Math.sqrt(1 - a * a / 2 - b * b / 2 + a * a * b * b / 3); // the usual map from a cube to a ball
/** What lies on the box (centre c, half sizes h) lands on the ball inside it; k: how far. What sticks out keeps its distance. */
function ball(p, c, h, k) {
  const x = lim((p.x - c[0]) / h[0]), y = lim((p.y - c[1]) / h[1]), z = lim((p.z - c[2]) / h[2]), q = 1 - k;
  p.set(c[0] + (p.x - c[0]) * (q + k * root(y, z)), c[1] + (p.y - c[1]) * (q + k * root(x, z)), c[2] + (p.z - c[2]) * (q + k * root(x, y)));
}
/** Round like a sausage along y: r is the half width, l the half length. */
function sausage(p, r, l, k, fat = 1) {
  const x = lim(p.x / r), z = lim(p.z / r), e = Math.max(0, Math.min(1, (Math.abs(p.y) - (l - r)) / r)), q = 1 - k, x0 = p.x, z0 = p.z;
  p.x = x0 * (q + k * root(e, z)) * fat; p.z = z0 * (q + k * root(x, e)) * fat;
  if (e) p.y = Math.sign(p.y) * (l - r + (Math.abs(p.y) - (l - r)) * (q + k * root(x, z)));
}
export const SHAPES = {
  head(p) { ball(p, [0, 0.23, 0], [0.24, 0.235, 0.225], 0.82); p.x *= 1.36; p.z *= 1.3; p.y = (p.y - 0.23) * 1.24 + 0.285; },
  torso(p, w) {
    const y = lim((p.y - 0.33) / 0.36), x = lim(p.x / (0.3 * w)), z = lim(p.z / (0.17 * w)), q = 0.12, k = 0.88, e = y * 0.8, x0 = p.x;
    p.x = x0 * (q + k * root(e, z)); p.z *= q + k * root(x, e);
    const pear = 1.16 - 0.24 * (y + 1) / 2; p.x *= pear * 1.04; p.z = p.z * pear + z * 0.075 * w * root(x, e); // wide below, narrow at the shoulders, and a little belly
  },
  leg(p, w) {
    if (p.y < -0.585) { ball(p, [0, -0.67, 0.05], [0.138 * w, 0.075, 0.21], 0.6); p.x *= 1.12; return; }
    const x = lim(p.x / (0.13 * w)), z = lim(p.z / (0.145 * w)), x0 = p.x; const slim = 1.2 - 0.34 * Math.max(0, Math.min(1, -p.y / 0.58)); p.x = x0 * (0.1 + 0.9 * root(0, z)) * slim; p.z *= (0.1 + 0.9 * root(x, 0)) * slim; // full at the hip, slim at the ankle
  },
  up(p, w, l) { sausage(p, 0.0925, l + 0.065, 0.95, 1.2); },
  low(p, w, l) { sausage(p, 0.0725, l + 0.04, 0.95, 1.3); },
  hand(p) { ball(p, [0, 0, 0], [0.09, 0.09, 0.09], 0.95); p.multiplyScalar(1.24); },
};

const A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3(), T = new THREE.Vector3(), U = new THREE.Vector3(), Q = new THREE.Vector3();
/** Cuts long edges in half until a bend looks like a curve. Works on loose triangles: 9 numbers each. */
function fine(pos, nor, edge) {
  const out = [[], []], stack = [], long = (i, j) => (pos[i] - pos[j]) ** 2 + (pos[i + 1] - pos[j + 1]) ** 2 + (pos[i + 2] - pos[j + 2]) ** 2, most = edge * edge;
  for (let i = 0; i < pos.length; i += 9) {
    if (long(i, i + 3) <= most && long(i + 3, i + 6) <= most && long(i + 6, i) <= most) for (let k = i; k < i + 9; k++) { out[0].push(pos[k]); out[1].push(nor[k]); } // nearly always
    else stack.push([Array.from(pos.slice(i, i + 9)), Array.from(nor.slice(i, i + 9)), 0]);
  }
  while (stack.length) {
    const [p, n, deep] = stack.pop(), d = [0, 3, 6].map((i) => { const j = (i + 3) % 9; return Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1], p[i + 2] - p[j + 2]); }), m = Math.max(...d);
    if (m <= edge || deep > 7) { out[0].push(...p); out[1].push(...n); continue; }
    const i = d.indexOf(m) * 3, j = (i + 3) % 9, o = (i + 6) % 9, get = (a, k) => [a[k], a[k + 1], a[k + 2]], half = (a) => [0, 1, 2].map((q) => (a[i + q] + a[j + q]) / 2), hp = half(p), hn = half(n);
    stack.push([[...get(p, i), ...hp, ...get(p, o)], [...get(n, i), ...hn, ...get(n, o)], deep + 1], [[...hp, ...get(p, j), ...get(p, o)], [...hn, ...get(n, j), ...get(n, o)], deep + 1]);
  }
  return out;
}
/** Bends [geometry, colour] pairs. shape: a name in SHAPES; w: how wide this body is; l: half the length of an arm bone; edge: the longest side a triangle may have. */
export function soften(parts, shape, w = 1, l = 0, edge = 0.17) {
  const bend = SHAPES[shape];
  return parts.map(([geo, color]) => {
    const g = geo.index ? geo.toNonIndexed() : geo, [pos, nor] = fine(g.attributes.position.array, g.attributes.normal.array, edge);
    for (let i = 0; i < pos.length; i += 3) {
      A.fromArray(pos, i); N.fromArray(nor, i).normalize(); T.set(Math.abs(N.x) < 0.7 ? 1 : 0, Math.abs(N.x) < 0.7 ? 0 : 1, 0).cross(N).normalize(); U.crossVectors(N, T);
      const e = 0.002; B.copy(A); bend(B, w, l); T.multiplyScalar(e).add(A); bend(T, w, l); T.sub(B); U.multiplyScalar(e).add(A); bend(U, w, l); U.sub(B); Q.crossVectors(T, U).normalize(); if (Q.lengthSq() < 0.5) Q.copy(N);
      B.toArray(pos, i); Q.toArray(nor, i);
    }
    const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    if (g !== geo) g.dispose(); geo.dispose(); return [out, color];
  });
}
/** A soft edge of light round everything, like felt in the sun. */
export function plush(material) {
  material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float rim = 1. - abs(dot(normalize(normal), normalize(vViewPosition))); outgoingLight += (diffuseColor.rgb * .5 + .12) * rim * rim * rim * .75;\n#include <opaque_fragment>'); };
  material.customProgramCacheKey = () => 'plush'; return material;
}
