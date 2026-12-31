// Small shared helpers for the scene modules.
import * as THREE from '../vendor/three.module.js';
import './look.js';

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
export const wrapAngle = (a) => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; };

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(x, y) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Value noise 0..1; `period` makes it tile. */
export function noise2(x, y, period = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const w = (n) => (period ? ((n % period) + period) % period : n);
  const x0 = w(xi), x1 = w(xi + 1), y0 = w(yi), y1 = w(yi + 1);
  return lerp(lerp(hash2(x0, y0), hash2(x1, y0), u), lerp(hash2(x0, y1), hash2(x1, y1), u), v);
}

/** Box with rounded edges: gives the toy-like look without extra assets. */
export function roundedBox(w, h, d, r = 0.04, seg = 3) {
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  const g = new THREE.BoxGeometry(w, h, d, seg * 2, seg * 2, seg * 2);
  const p = g.attributes.position, n = g.attributes.normal;
  const v = new THREE.Vector3(), c = new THREE.Vector3();
  const lim = [w / 2 - r, h / 2 - r, d / 2 - r];
  const half = [w / 2, h / 2, d / 2];
  // Spend all subdivision on the rounded edge.
  const remap = (val, i) => {
    const k = Math.round((val / half[i]) * seg);
    return k === 0 ? 0 : Math.sign(k) * (lim[i] + r * (Math.abs(k) - 1) / (seg - 1));
  };
  for (let i = 0; i < p.count; i++) {
    v.set(remap(p.getX(i), 0), remap(p.getY(i), 1), remap(p.getZ(i), 2));
    c.set(clamp(v.x, -lim[0], lim[0]), clamp(v.y, -lim[1], lim[1]), clamp(v.z, -lim[2], lim[2]));
    v.sub(c);
    if (v.lengthSq() < 1e-12) v.set(n.getX(i), n.getY(i), n.getZ(i));
    v.normalize();
    n.setXYZ(i, v.x, v.y, v.z);
    p.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r);
  }
  return g;
}

/**
 * Merge [geometry, color] pairs into one vertex-coloured geometry and dispose the inputs.
 * `flat` recomputes hard-edged normals (low-poly look), otherwise normals are kept.
 */
/** A box with soft edges and even squares on its sides, so it can be bent: small ones cost little, large ones stay smooth. */
export function softBox(w, h, d, r = 0.04, step = 0.11) {
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  const size = [w, h, d], lim = size.map((s) => s / 2 - r), cuts = lim.map((l) => Math.max(1, Math.round(l * 2 / step)));
  const g = new THREE.BoxGeometry(w, h, d, cuts[0] + 2, cuts[1] + 2, cuts[2] + 2), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), c = new THREE.Vector3();
  const move = (val, i) => { const k = Math.round((val / size[i] + 0.5) * (cuts[i] + 2)); return k === 0 ? -size[i] / 2 : k === cuts[i] + 2 ? size[i] / 2 : lim[i] * (2 * (k - 1) / cuts[i] - 1); };
  for (let i = 0; i < p.count; i++) {
    v.set(move(p.getX(i), 0), move(p.getY(i), 1), move(p.getZ(i), 2)); c.set(clamp(v.x, -lim[0], lim[0]), clamp(v.y, -lim[1], lim[1]), clamp(v.z, -lim[2], lim[2]));
    v.sub(c).normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r).add(c); p.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

export function mergeColored(parts, flat = false) {
  const pos = [], col = [], nor = [];
  const c = new THREE.Color();
  for (const [geo, color] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const a = g.attributes.position.array; if (!g.attributes.normal) g.computeVertexNormals();
    c.set(color);
    for (let i = 0; i < a.length; i++) pos.push(a[i]);
    for (let i = 0; i < a.length; i += 3) col.push(c.r, c.g, c.b);
    if (!flat) for (const v of g.attributes.normal.array) nor.push(v);
    if (g !== geo) g.dispose();
    geo.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  if (flat) out.computeVertexNormals(); else out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return out;
}

/** Dispose of every geometry, material and texture below `root`. */
export function disposeTree(root) {
  const seen = new Set();
  const drop = (o) => { if (o && !seen.has(o)) { seen.add(o); o.dispose(); } };
  root.traverse((o) => {
    if (o.isInstancedMesh) o.dispose();
    drop(o.geometry);
    for (const m of [].concat(o.material || [])) {
      for (const t of m.userData.textures || []) drop(t);
      drop(m);
    }
  });
  root.removeFromParent();
}

/**
 * Lets the graphics card get everything in the scene ready in the background, right after a game is built. Without it that happens
 * at the first picture that is drawn, and the screen stands still for a second exactly when play begins.
 * `warm.until` settles when the last one is ready (or after 2.5 seconds: a slow computer must never wait for ever).
 */
export const warm = { until: Promise.resolve() };
export function warmUp(renderer, scene, camera) {
  if (typeof renderer.compileAsync !== 'function') return; // tests without a graphics card
  warm.until = new Promise((ready) => {
    setTimeout(ready, 2500);
    setTimeout(() => { try { if (renderer.getContext().isContextLost()) ready(); else renderer.compileAsync(scene, camera).then(ready, ready); } catch (err) { console.error(err); ready(); } }, 0);
  });
}
