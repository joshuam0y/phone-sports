// Kart racing on the big screen: toy karts, their drivers, items, chase cameras and the split screen. Draws the plain frames of kart-core.js.
// A kart with its driver is one mesh; steering and cheering are small moves stored with every point, so eight karts cost eight draws.
import { clockText } from '../clock.js';
import { THREE, Stage, createCharacter, at, box, cyl, clamp, lerp, smooth, damp, roundedBox, mergeColored, pose, rng, randomAvatar, FONT } from './baseball-kit.js';
import { painted } from './scenery.js';
import { trackOf } from './kart-tracks.js';
import { PAINTS, TEAMS, hazardOff } from './kart-core.js';
import { ART } from './kart-items.js';
import { itemShapes, headShapes, ghostKart, teamShapes, HEART } from './kart-fun.js';
import './kart-arena.js'; // the look of the battle
import { WORLDS, movingThings } from './kart-worlds.js';
import { buildWorld, strip } from './kart-scenery.js';

const TAU = Math.PI * 2, SIZE = 1.22, wrap = (a) => a - TAU * Math.round(a / TAU);
const NTH = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th', '11th', '12th'], PLACE = ['', '#ffd23f', '#e8eef7', '#ffab6b', '#fff6e3', '#fff6e3', '#fff6e3', '#fff6e3', '#fff6e3', '#fff6e3', '#fff6e3', '#fff6e3', '#fff6e3'];
const K = { x: 0, y: 1, z: 2, dir: 3, lean: 4, steer: 5, speed: 6, air: 7, drift: 8, boost: 9, spin: 10, size: 11, shield: 12, item: 13, lap: 14, place: 15, done: 16, ducks: 17, gum: 18, ride: 19, rod: 20, hearts: 21, pts: 22, team: 23 };

// ---- the karts: four bodies, front is +z. Wheels: [x, z, radius, width] front and back
const WHEELS = [[[0.72, 0.8, 0.31, 0.3], [0.78, -0.72, 0.38, 0.38]], [[0.7, 0.92, 0.29, 0.26], [0.82, -0.74, 0.42, 0.44]], [[0.78, 0.78, 0.38, 0.34], [0.8, -0.74, 0.4, 0.36]], [[0.76, 0.86, 0.33, 0.24], [0.76, -0.76, 0.36, 0.28]], [[0.74, 0.84, 0.32, 0.3], [0.78, -0.78, 0.38, 0.36]], [[0.74, 0.84, 0.34, 0.32], [0.8, -0.8, 0.4, 0.4]]];
const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1) => at(new THREE.SphereGeometry(r, 18, 12).scale(sx, sy, sz), x, y, z), rb = (w, h, d, q, x, y, z, rx = 0, ry = 0, rz = 0) => at(roundedBox(w, h, d, q, q > 0.09 ? 3 : 2), x, y, z, rx, ry, rz);
const pipe = (r, l, x, y, z, rx = Math.PI / 2, rz = 0) => at(new THREE.CylinderGeometry(r, r, l, 14), x, y, z, rx, 0, rz);
export function kartParts(kind, color, trim) {
  const D = '#2b2f3a', S = '#dfe6ee', C = '#fff6e3', p = [], c = new THREE.Color(color), deep = '#' + c.clone().multiplyScalar(0.62).getHexString();
  p.push([rb(1.12, 0.16, 2.1, 0.07, 0, 0.26, 0), D]); // floor
  if (kind === 0) p.push([rb(1.2, 0.5, 1.25, 0.22, 0, 0.5, -0.42), color], [ball(0.6, 0, 0.5, 0.62, 0.98, 0.52, 1.18), color], [rb(0.3, 0.04, 1.2, 0.02, 0, 0.815, 0.5, 0.05), trim], [ball(0.13, -0.33, 0.62, 1.12), '#fffbe0'], [ball(0.13, 0.33, 0.62, 1.12), '#fffbe0']);
  if (kind === 1) p.push([rb(1.08, 0.46, 1.2, 0.2, 0, 0.5, -0.44), color], [at(new THREE.CylinderGeometry(0.16, 0.5, 1.35, 20).rotateX(Math.PI / 2).scale(1, 0.62, 1), 0, 0.5, 0.72), color], [ball(0.2, 0, 0.5, 1.42), trim], [rb(0.34, 0.05, 1.1, 0.02, 0, 0.79, 0.45, 0.17), trim], [rb(1.5, 0.07, 0.34, 0.03, 0, 0.3, 1.18), trim], [rb(0.07, 0.26, 0.4, 0.03, -0.76, 0.38, 1.16), color], [rb(0.07, 0.26, 0.4, 0.03, 0.76, 0.38, 1.16), color]);
  if (kind === 2) p.push([rb(1.16, 0.42, 1.2, 0.12, 0, 0.5, -0.42), color], [rb(1.02, 0.4, 0.86, 0.14, 0, 0.52, 0.66), color], [rb(0.86, 0.06, 0.5, 0.03, 0, 0.74, 0.7), trim], [ball(0.16, -0.3, 0.8, 0.92), '#fffbe0'], [ball(0.16, 0.3, 0.8, 0.92), '#fffbe0'], ...[-0.46, 0.46].map((x) => [pipe(0.055, 1.0, x, 1.12, -0.86, 0.12), S]), [pipe(0.055, 0.98, 0, 1.62, -0.92, 0, Math.PI / 2), S]);
  if (kind === 3) p.push([rb(1.1, 0.48, 1.2, 0.22, 0, 0.52, -0.44), color], [at(new THREE.CapsuleGeometry(0.44, 0.9, 6, 20).rotateX(Math.PI / 2).scale(1.05, 0.76, 1), 0, 0.52, 0.55), color], [pipe(0.31, 0.08, 0, 0.52, 1.38), S], [pipe(0.25, 0.1, 0, 0.52, 1.39), D], ...[-1, 1].map((k) => [pipe(0.06, 1.15, k * 0.6, 0.42, -0.1), S]), [rb(0.22, 0.05, 1.15, 0.02, 0, 0.86, 0.5, 0.03), trim]);
  if (kind === 4) p.push([rb(1.2, 0.5, 1.9, 0.2, 0, 0.52, -0.1), color], [rb(1.0, 0.3, 0.7, 0.12, 0, 0.5, 0.95), color], [rb(1.22, 0.08, 1.0, 0.03, 0, 0.8, -0.5), trim], [ball(0.14, -0.36, 0.6, 1.3), '#fffbe0'], [ball(0.14, 0.36, 0.6, 1.3), '#fffbe0']); // wagon: long and tall
  if (kind === 5) p.push([rb(1.12, 0.46, 0.9, 0.16, 0, 0.52, 0.1), color], [rb(1.16, 0.34, 0.9, 0.06, 0, 0.42, -0.75), deep], [rb(1.0, 0.34, 0.7, 0.12, 0, 0.5, 0.85), color], [rb(0.2, 0.05, 0.9, 0.02, 0, 0.8, 0.3, 0.04), trim], [ball(0.14, -0.32, 0.62, 1.2), '#fffbe0'], [ball(0.14, 0.32, 0.62, 1.2), '#fffbe0']); // pickup: open back
  // what everybody has: bumpers, seat, number plate, engine, two exhausts, a wing and lamps behind
  p.push([rb(1.34, 0.17, 0.2, 0.085, 0, 0.3, kind === 1 ? 1.06 : 1.28), trim], [rb(1.42, 0.2, 0.22, 0.1, 0, 0.34, -1.2), trim]);
  for (const k of [-1, 1]) p.push([rb(0.24, 0.26, 0.86, 0.12, k * 0.66, 0.38, 0.03), deep], [rb(0.17, 0.13, 0.08, 0.04, k * 0.47, 0.64, -1.06), '#ff4636'], [pipe(0.1, 0.4, k * 0.34, 0.5, -1.2), S], [pipe(0.07, 0.42, k * 0.34, 0.5, -1.205), '#15171d'], [rb(0.07, 0.36, 0.2, 0.03, k * 0.44, 0.9, -0.98), D]);
  p.push([rb(0.62, 0.3, 0.3, 0.07, 0, 0.72, -0.9), D], [rb(0.5, 0.06, 0.06, 0.02, 0, 0.9, -0.9), S], [rb(1.3, 0.09, 0.36, 0.04, 0, 1.1, -1.02, -0.18), color], [rb(0.08, 0.26, 0.42, 0.035, -0.66, 1.12, -1.02), trim], [rb(0.08, 0.26, 0.42, 0.035, 0.66, 1.12, -1.02), trim]);
  p.push([rb(0.66, 0.56, 0.16, 0.08, 0, 0.88, -0.6, -0.12), trim === '#fff6e3' ? '#3a4152' : trim], [rb(0.64, 0.12, 0.5, 0.05, 0, 0.6, -0.33), '#3a4152']);
  p.push([at(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 20), 0, 0.74, -1.08, Math.PI / 2), C], [at(starShape(0.15), 0, 0.74, -1.115, 0, Math.PI, 0), color]);
  return p;
}
function starShape(q) { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, k = i % 2 ? q * 0.46 : q; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k); } return new THREE.ShapeGeometry(s); }

/** The driver in three poses (straight, wheel to the right, cheering), as one list of triangles. */
// Building a driver is the slow part of getting the karts ready, so each one is built once and kept.
const driverCache = new Map();
function driverShape(avatar, color) {
  const key = color + '|' + JSON.stringify(avatar ?? null);
  let d = driverCache.get(key);
  if (!d) { d = buildDriverShape(avatar, color); driverCache.set(key, d); if (driverCache.size > 48) driverCache.delete(driverCache.keys().next().value); }
  return d;
}
function buildDriverShape(avatar, color) {
  const ch = createCharacter(avatar, color), scale = 0.8, R = 0.21, wheelAt = [0, 1.08, 0.5]; ch.ring.visible = false;
  const seat = (a, cheer) => {
    const s = Math.sin(a) * R, c = Math.cos(a) * R, dz = 0.4; ch.animate('idle', 0, 0);
    pose(ch, { lean: cheer ? -0.06 : 0.02, turn: -a * 0.12, tip: a * 0.12, head: [0.02, -a * 0.42], drop: 0, legs: [[1.42, -0.1], [1.42, 0.1]],
      right: cheer ? [-0.56, 1.92, 0.12] : [-c, wheelAt[1] - s, wheelAt[2] - s * dz], left: cheer ? [0.56, 1.92, 0.12] : [c, wheelAt[1] + s, wheelAt[2] + s * dz] });
    ch.group.scale.setScalar(scale); ch.group.position.set(0, 0.66 - 0.74 * scale * ch.size, -0.36); ch.group.updateMatrixWorld(true);
    const pos = [], nor = [], col = [], v = new THREE.Vector3(), n = new THREE.Matrix3();
    for (const m of [ch.m.torso, ch.m.head, ...ch.m.legs, ...ch.arms.flatMap((q) => [q.up, q.low, q.hand])]) { const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color; n.getNormalMatrix(m.matrixWorld); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(n).normalize(); nor.push(v.x, v.y, v.z); col.push(C.getX(i), C.getY(i), C.getZ(i)); } }
    const wheel = mergeColored([[new THREE.TorusGeometry(R * 1.02, 0.045, 8, 22), '#22262e'], [box(R * 1.9, 0.06, 0.04), '#dfe6ee'], [box(0.06, R, 0.04, 0, -R / 2, 0), '#dfe6ee']], false), M = new THREE.Matrix4().makeRotationX(-Math.atan(dz)).multiply(new THREE.Matrix4().makeRotationZ(cheer ? 0 : a)); M.setPosition(wheelAt[0], wheelAt[1], wheelAt[2] + 0.02);
    wheel.applyMatrix4(M.premultiply(ch.body.matrixWorld)); pos.push(...wheel.attributes.position.array); nor.push(...wheel.attributes.normal.array); col.push(...wheel.attributes.color.array); wheel.dispose(); return { pos, nor, col };
  };
  const o = seat(0), q = seat(0.95), up = seat(0, true); ch.dispose();
  return { ...o, turn: q.pos.map((v, i) => v - o.pos[i]), up: up.pos.map((v, i) => v - o.pos[i]) };
}
export function kartGeometry(kind, color, trim, avatar) {
  const parts = kartParts(kind, color, trim), plate = parts.slice(-2).reduce((q, [x]) => q + (x.index?.count ?? x.attributes.position.count), 0), body = mergeColored(parts, false), d = driverShape(avatar, color), n = body.attributes.position.count, m = d.pos.length / 3, g = new THREE.BufferGeometry();
  const join = (name, a, b, size) => { const x = new Float32Array((n + m) * size); if (a) x.set(a); if (b) x.set(b, n * size); g.setAttribute(name, new THREE.BufferAttribute(x, size)); };
  join('position', body.attributes.position.array, d.pos, 3); join('normal', body.attributes.normal.array, d.nor, 3); join('color', body.attributes.color.array, d.col, 3); join('turn', null, d.turn, 3); join('up', null, d.up, 3); join('gloss', new Float32Array(n).fill(1), new Float32Array(m).fill(0.12), 1);
  body.dispose(); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 2.1); g.userData.whole = [n - plate, n]; return g;
}
/** The same kart for far away: points are pulled together on a grid and triangles that vanish are left out. */
function coarse(g, cell) {
  const A = ['position', 'normal', 'color', 'turn', 'up', 'gloss'].map((n) => [n, g.attributes[n]]), P = g.attributes.position, p = P.array, first = new Map(), rep = new Int32Array(P.count), keep = [];
  const [w0, w1] = g.userData.whole; // the plate with the star stays as it is
  for (let i = 0; i < P.count; i++) { if (i >= w0 && i < w1) { rep[i] = i; continue; } const j = i * 3, k = ((Math.round(p[j] / cell) + 200) * 400 + Math.round(p[j + 1] / cell) + 200) * 400 + Math.round(p[j + 2] / cell) + 200, a = first.get(k); if (a === undefined) first.set(k, rep[i] = i); else rep[i] = a; }
  for (let i = 0; i < P.count; i += 3) if (rep[i] !== rep[i + 1] && rep[i + 1] !== rep[i + 2] && rep[i] !== rep[i + 2]) keep.push(i, i + 1, i + 2);
  const out = new THREE.BufferGeometry(); for (const [n, a] of A) { const s = a.itemSize, x = new Float32Array(keep.length * s), from = n === 'position' || n === 'turn' || n === 'up' ? rep : null; keep.forEach((v, i) => { const q = from ? from[v] : v; for (let k = 0; k < s; k++) x[i * s + k] = a.array[q * s + k]; }); out.setAttribute(n, new THREE.BufferAttribute(x, s)); }
  out.boundingSphere = g.boundingSphere; return out;
}
/** Shiny toy paint: a highlight and a pale rim, only where gloss says so. */
export function kartPaint(rim) {
  const u = { steer: { value: 0 }, cheer: { value: 0 }, rim: { value: new THREE.Color(rim) }, hurt: { value: 0 } }, m = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0xffffff, shininess: 70 }); m.userData.u = u;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
    s.vertexShader = 'attribute vec3 turn, up; attribute float gloss; uniform float steer, cheer; varying float vGloss;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += turn * steer * (1.0 - cheer) + up * cheer; vGloss = gloss;');
    s.fragmentShader = 'uniform vec3 rim; uniform float hurt; varying float vGloss;\n' + s.fragmentShader.replace('#include <specularmap_fragment>', 'float specularStrength = vGloss * 0.55;')
      .replace('#include <opaque_fragment>', 'float edge = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0); outgoingLight += rim * edge * (0.12 + vGloss * 0.38); outgoingLight = mix(outgoingLight, vec3(1.0), hurt);\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'kart'; return m;
}

// ---- what is bolted on: wheels and extras. The garage on the phone (kart-preview.js) shows these same parts.
export const TRIM = ['#fff6e3', '#ffd23f', '#3a4152', '#7fe0ff', '#fff6e3', '#ff9ad5', '#3a4152', '#ffd23f'];
export const wheelShape = () => mergeColored([[new THREE.LatheGeometry([[0.5, -0.5], [0.86, -0.5], [1, -0.32], [1, 0.32], [0.86, 0.5], [0.5, 0.5]].map((p) => new THREE.Vector2(...p)), 16).rotateZ(Math.PI / 2), '#1d2028'], ...[-1, 1].flatMap((k) => [[at(new THREE.CylinderGeometry(0.62, 0.62, 0.06, 14), k * 0.49, 0, 0, 0, 0, Math.PI / 2), '#ffffff'], [at(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 7), k * 0.5, 0, 0, 0, 0, Math.PI / 2), '#2b2f3a'], ...[0, 1, 2].map((i) => [at(new THREE.BoxGeometry(0.07, 1.14, 0.17), k * 0.52, 0, 0, i * Math.PI / 3), '#8f97a6'])])], false);
export const wheelTint = (kind, color) => kind === 3 ? new THREE.Color('#f4f1e6') : new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.25);
/** Puts wheel j (0, 1 in front) of a body where it belongs. steer -1..1, roll: how far it has turned, lift: hanging in the air. */
export function placeWheel(o, body, kind, j, steer = 0, roll = 0, lift = 0) {
  const [wx, wz, rad, wide] = WHEELS[body][j >> 1], sx = j % 2 ? 1 : -1, ws = [1, 1.25, 0.76, 1][kind] ?? 1, ww = kind === 3 ? 1.5 : 1;
  o.position.set(sx * wx, rad + lift, wz); o.rotation.set(roll * 0.38 / rad, j < 2 ? -(steer * 0.42) : 0, 0, 'YXZ'); o.scale.set(wide * ws * ww, rad * ws, rad * ws); o.updateMatrix();
}
export function extraShape(kind) {
  const m = new THREE.Mesh(kind === 1 ? mergeColored([[box(0.05, 0.9, 0.05, 0.62, 1.25, -0.95), '#dfe6ee'], [box(0.02, 0.34, 0.5, 0.62, 1.5, -0.72), '#ff4f6a']], false)
    : kind === 2 ? mergeColored([[box(0.9, 0.06, 0.08, 0, 1.62, -0.3), '#3a4152'], [ball(0.1, -0.3, 1.7, -0.3), '#fff27a'], [ball(0.1, 0, 1.7, -0.3), '#fff27a'], [ball(0.1, 0.3, 1.7, -0.3), '#fff27a'], [box(0.05, 0.5, 0.05, -0.42, 1.36, -0.3), '#3a4152'], [box(0.05, 0.5, 0.05, 0.42, 1.36, -0.3), '#3a4152']], false)
    : kind === 3 ? mergeColored([[new THREE.TorusGeometry(0.3, 0.12, 8, 18), '#1d2028']], false)
    : mergeColored([[box(0.2, 0.03, 1.9, -0.2, 0.86, 0.05), '#fffdf3'], [box(0.2, 0.03, 1.9, 0.2, 0.86, 0.05), '#fffdf3']], false), new THREE.MeshLambertMaterial({ vertexColors: true }));
  if (kind === 3) { m.rotation.x = 0.25; m.position.set(0, 0.78, -1.36); }
  return m;
}

// ---- soft dots: dust, sparks, fizz, confetti. One draw for all of them.
const MAX = 900;
class Dots {
  constructor(scene) {
    const g = this.g = new THREE.BufferGeometry(), a = (n, s) => { const b = new THREE.BufferAttribute(new Float32Array(MAX * s), s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b.array; };
    this.pos = a('position', 3); this.col = a('tint', 4); this.look = a('look', 2); g.setDrawRange(0, 0); this.list = []; this.scale = { value: 500 }; this.cap = { value: 60 }; this.c = new THREE.Color();
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { scale: this.scale, cap: this.cap }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec4 tint; attribute vec2 look; uniform float scale, cap; varying vec4 vT; varying float vK; void main(){ vT = tint; vK = look.y; vec4 p = modelViewMatrix * vec4(position, 1.0); vT.a *= smoothstep(2.0, 6.0, -p.z); gl_Position = projectionMatrix * p; gl_PointSize = min(look.x * scale / max(0.4, -p.z), cap); }',
      // look 0: a soft toon puff, 1: a glowing dot, 2: a square of paper
      fragmentShader: `varying vec4 vT; varying float vK; void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float d = length(q), a; vec3 c = vT.rgb;
        if (vK < 0.5) { a = smoothstep(1.0, 0.72, d) * vT.a; c *= 0.86 + 0.2 * smoothstep(0.5, -0.6, q.y); } else if (vK < 1.5) { a = pow(max(0.0, 1.0 - d), 1.4) * vT.a; c = mix(c, vec3(1.0), smoothstep(0.55, 0.0, d) * 0.7); } else a = step(max(abs(q.x), abs(q.y)), 0.75) * vT.a;
        if (a < 0.004) discard; gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
        gl_FragColor.rgb *= a; gl_FragColor.a = vK > 0.5 && vK < 1.5 ? a * 0.25 : a; }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; scene.add(this.mesh);
  }
  add(x, y, z, o) { if (this.list.length >= MAX) return; const c = this.c.set(o.color); this.list.push({ x, y, z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, g: o.g ?? 0, drag: o.drag ?? 1, size: o.size, grow: o.grow || 0, life: o.life, t: 0, k: o.look || 0, a: o.alpha ?? 0.8, r: c.r, gg: c.g, b: c.b, floor: o.floor ?? -99 }); }
  burst(n, p, o) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = o.speed * (0.35 + Math.random() * 0.65); this.add(p.x, p.y, p.z, { ...o, color: o.colors[Math.floor(Math.random() * o.colors.length)], vx: Math.cos(a) * s + (o.wx || 0), vz: Math.sin(a) * s + (o.wz || 0), vy: o.rise * (0.3 + Math.random() * 0.8), size: o.size * (0.6 + Math.random() * 0.8), life: o.life * (0.6 + Math.random() * 0.6) }); } }
  update(dt) {
    let k = 0; for (const p of this.list) { p.t += dt; if (p.t >= p.life) continue; const d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.floor) { p.y = p.floor; p.vy *= -0.4; } const u = p.t / p.life;
      this.pos[k * 3] = p.x; this.pos[k * 3 + 1] = p.y; this.pos[k * 3 + 2] = p.z; const q = k * 4; this.col[q] = p.r; this.col[q + 1] = p.gg; this.col[q + 2] = p.b; this.col[q + 3] = p.a * (1 - u * u); this.look[k * 2] = p.size * (1 + p.grow * u); this.look[k * 2 + 1] = p.k; this.list[k++] = p; }
    this.list.length = k; this.g.setDrawRange(0, k); this.mesh.visible = k > 0; if (k) for (const n of ['position', 'tint', 'look']) { const a = this.g.attributes[n]; a.clearUpdateRanges(); a.addUpdateRange(0, k * a.itemSize); a.needsUpdate = true; }
  }
}
/** Dark marks that drifting tyres leave on the road. */
class Marks {
  constructor(scene, color) { const N = this.n = 420, g = this.g = new THREE.BufferGeometry(); this.p = new Float32Array(N * 12); this.i = 0; g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); const x = []; for (let i = 0; i < N; i++) x.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); g.setIndex(x); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); m.frustumCulled = false; m.renderOrder = 1; scene.add(m); }
  add(a, b, rx, rz) { const q = this.i++ % this.n * 12, w = 0.13, p = this.p; [[a, -w], [a, w], [b, -w], [b, w]].forEach(([v, s], k) => { p[q + k * 3] = v.x + rx * s; p[q + k * 3 + 1] = v.y + 0.035; p[q + k * 3 + 2] = v.z + rz * s; }); this.dirty = true; }
  update() { if (this.dirty) { this.g.attributes.position.needsUpdate = true; this.dirty = false; } }
}

const CSS = `.kart-ui{position:absolute;inset:0;pointer-events:none;overflow:hidden;font-family:${FONT.replaceAll('"', "'")};font-weight:800;color:#fff;--e:#1c1530;--u:1px}
.kart-ui .pane{position:absolute;overflow:hidden;--u:1px} .kart-ui.many .pane::after{content:'';position:absolute;inset:0;border:5px solid var(--me);box-shadow:inset 0 0 0 2px #14112b}
.kart-ui .t{paint-order:stroke fill;-webkit-text-stroke:calc(var(--u)*8) var(--e);line-height:1;white-space:nowrap}
.kart-ui .place{position:absolute;left:calc(var(--u)*26);bottom:calc(var(--u)*18);font-size:max(58px,calc(var(--u)*92));transform-origin:20% 80%} .kart-ui .place small{font-size:.48em;margin-left:.04em}
.kart-ui .lap{position:absolute;left:calc(var(--u)*26);top:calc(var(--u)*20);font-size:max(21px,calc(var(--u)*34))} .kart-ui .who{font-size:max(21px,calc(var(--u)*26));margin-top:6px;width:fit-content;padding:.12em .55em .16em;border-radius:1em;line-height:1;white-space:nowrap;background:linear-gradient(#0003,#0003),var(--me);text-shadow:0 1px 3px #000a}
.kart-ui .r .place{left:auto;right:calc(var(--u)*26);transform-origin:80% 80%} .kart-ui .r .lap{left:auto;right:calc(var(--u)*26);text-align:right} .kart-ui .r .who{margin-left:auto} .kart-ui .low .place{bottom:82px}
.kart-ui .item{--s:max(56px,calc(var(--u)*92));position:absolute;left:50%;top:calc(var(--u)*18);width:var(--s);height:var(--s);margin-left:calc(var(--s)/-2);border-radius:50%;background:#1c1530a8;border:calc(var(--u)*5) solid #fff6e3;box-sizing:border-box;padding:calc(var(--u)*7)} .kart-ui .item:not(.on){opacity:.35;border-style:dashed} .kart-ui .item svg{width:100%;height:100%;display:block}
.kart-ui .item.on{animation:kart-pop .35s} @keyframes kart-pop{0%{transform:scale(.3) rotate(-25deg)}65%{transform:scale(1.22) rotate(6deg)}}
.kart-ui .big{position:absolute;left:0;right:0;top:25%;text-align:center;font-size:max(38px,calc(var(--u)*78));color:#ffd23f;opacity:0} .kart-ui .big.go{animation:kart-big 1.7s both} @keyframes kart-big{0%{opacity:0;transform:scale(2)}14%{opacity:1;transform:scale(1)}75%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(1.1)}}
.kart-ui .rush{position:absolute;inset:-12%;opacity:0;background-size:100% 100%} .kart-ui .map{position:absolute} .kart-ui .count{position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);font-size:min(26vh,24vw)} .kart-ui .count.t{-webkit-text-stroke-width:22px}
.kart-ui .late{position:absolute;left:50%;bottom:3%;transform:translateX(-50%);font-size:clamp(22px,4vh,42px);-webkit-text-stroke-width:9px!important}
.kart-ui .hearts{display:inline-flex;gap:.12em;vertical-align:-.12em;margin-right:.35em} .kart-ui .hearts svg{height:1em;width:1.07em;display:block} .kart-ui .hearts .off{opacity:.25;filter:grayscale(1)} .kart-ui .rank .hearts{margin:0 0 0 auto}
.kart-ui .team{bottom:9%;display:flex;gap:10px;-webkit-text-stroke-width:0!important;font-size:clamp(18px,3.4vh,34px)} .kart-ui .team span{padding:.25em .7em .3em;border-radius:1em;box-shadow:0 0 0 3px #fff;text-shadow:0 1px 3px #0008}
.kart-ui .rank{position:absolute;margin:0;padding:0;list-style:none;display:grid;gap:5px;font-size:20px} .kart-ui .rank li{display:flex;gap:10px;align-items:center;background:#1c1530a8;border-radius:11px;padding:4px 14px 4px 9px}.kart-ui .rank.many{gap:3px;font-size:16px}.kart-ui .rank.many li{padding:1px 12px 1px 8px;border-radius:9px}.kart-ui .rank.many i{width:11px;height:11px} .kart-ui .rank i{width:14px;height:14px;border-radius:50%;box-shadow:0 0 0 2px #fff} .kart-ui .rank li.real{background:color-mix(in srgb, var(--c, #fff6e3) 55%, #fff6e3);color:#1c1530;box-shadow:inset 6px 0 0 var(--c, #fff6e3);font-weight:900} .kart-ui .rank li.cpu{opacity:.62;background:#1c1530a8} .kart-ui .rank li em{font-style:normal;font-size:.62em;padding:1px 6px;border-radius:6px;background:#ffffff33;margin-left:auto} .kart-ui .rank .me{background:#fff6e3;color:#1c1530}
body:has(.kart-ui) #arcadeHud:not([data-replay]) :is(.ac-title,.ac-scores,.ac-prompt){display:none} body:has(.kart-ui) #arcadeHud .ac-corner{opacity:.9;padding:7px 10px}`;

export function createKartScene(canvas, { players = [], mode = 'park', racers = [], way = 'race', note = '', next = '' } = {}) {
  const track = trackOf(mode), st = new Stage(canvas, { fov: 60, far: 1300, sky: 0x88bbee }), { scene, renderer, camera } = st, world = buildWorld(st, track), own = WORLDS[track.id] ?? null, night = mode === 'city' || Boolean(own?.dark), L = world.L;
  st.renderer.shadowMap.needsUpdate = true; let baked = 2;
  const dots = new Dots(scene), marks = new Marks(scene, night ? 0x05040f : mode === 'candy' ? 0xa8407a : own?.marks ?? 0x2a2118), r = rng(77), o = new THREE.Object3D(), v = new THREE.Vector3(), v2 = new THREE.Vector3(), q0 = new THREE.Quaternion(), col = new THREE.Color();
  const total = track.length, wake = [];

  const FAR = 0.095; // how coarse a far kart is, in metres

  // ---- racers
  const cast = racers.map((a, i) => { const color = a.color || '#ff5a36', avatar = a.avatar || (a.who >= 0 && players[a.who]?.avatar) || randomAvatar(r, { full: true }), paint = kartPaint(own?.paint ?? (night ? 0xb9a4ff : mode === 'candy' ? 0xffd9f4 : 0xe8f6ff)), trim = TRIM[i % 8];
    const m = new THREE.Mesh(new THREE.BufferGeometry(), paint), g = new THREE.Group(); const far = new THREE.Mesh(new THREE.BufferGeometry(), paint); m.visible = far.visible = false; g.add(m, far); scene.add(g);
    return { i, kind: i % 4, builtKind: i % 4, pending: true, color, trim, avatar, builtCol: color, look: JSON.stringify(avatar), src: a, g, m, far, u: paint.userData.u, hint: null, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, slide: 0, squash: 0, vy: 0, wheel: 0, steer: 0, cheer: 0, hurt: 0, was: null, old: [null, null], fx: 0, size: 1, on: { s: 0, off: 0 }, tag: null }; });
  cast.forEach((c) => { c.extraMesh = null; c.wheelKind = 0; c.lookKey = ''; });
  // names over the heads of the people playing
  cast.forEach((c) => { const human = c.src.who >= 0; if (!human) return; const t = painted(384, 96, (g) => { g.font = `800 52px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 13; g.lineJoin = 'round'; g.strokeStyle = '#1c1530'; const w = String(c.src.name || '').slice(0, 14); g.strokeText(w, 192, 44, 360); g.fillStyle = c.color; g.fillText(w, 192, 44, 360); g.fillStyle = '#fff'; g.globalAlpha = 0.35; g.fillText(w, 192, 44, 360); }), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.material.userData.textures = [t]; s.scale.set(3.2, 0.8, 1); s.renderOrder = 9; scene.add(s); c.tag = s; });
  const chase = (() => { const t = painted(96, 96, (g) => { g.lineJoin = 'round'; g.lineWidth = 14; g.strokeStyle = '#1c1530'; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(14, 22); g.lineTo(82, 22); g.lineTo(48, 78); g.closePath(); g.stroke(); g.fill(); }), m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, fog: false })); m.material.userData.textures = [t]; m.renderOrder = 10; scene.add(m); return m; })();
  // all wheels in one draw, tinted by racer
  const tyre = wheelShape();
  const wheels = new THREE.InstancedMesh(tyre, new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x444444, shininess: 40 }), Math.max(1, cast.length * 4)); wheels.frustumCulled = false; scene.add(wheels); cast.forEach((c) => { for (let k = 0; k < 4; k++) wheels.setColorAt(c.i * 4 + k, col.set(c.color).lerp(new THREE.Color('#ffffff'), 0.25)); });
  const shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, uniforms: { a: { value: L.blob } }, vertexShader: 'varying vec2 q; void main(){ q = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 q; uniform float a; void main(){ vec2 d = max(abs(q) - vec2(0.42, 0.55), 0.0) / vec2(0.58, 0.45); gl_FragColor = vec4(0.04, 0.03, 0.1, a * smoothstep(1.0, 0.0, length(d))); }' }), Math.max(1, cast.length)); shade.frustumCulled = false; shade.renderOrder = 2; scene.add(shade);
  const flame = new THREE.InstancedMesh(mergeColored([[new THREE.ConeGeometry(0.2, 1, 12, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.5), '#ff8a1c'], [new THREE.ConeGeometry(0.12, 0.62, 10, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.31), '#fff2b0']], false), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), 24); flame.frustumCulled = false; flame.count = 0; flame.renderOrder = 6; scene.add(flame);
  const bubble = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 22, 14), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: world.time }, vertexShader: 'varying vec3 n, e; varying float h; void main(){ vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.0); n = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal); e = normalize(-p.xyz); h = position.y; gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec3 n, e; varying float h; uniform float t; void main(){ float f = pow(1.0 - abs(dot(normalize(n), normalize(e))), 2.0), s = pow(max(dot(normalize(n), normalize(vec3(-0.5, 0.7, 0.6))), 0.0), 40.0); vec3 c = 0.6 + 0.4 * cos(6.28 * (h * 0.6 + t * 0.35 + vec3(0.0, 0.33, 0.67))); gl_FragColor = vec4(mix(c, vec3(1.0), s), 0.1 + f * 0.7 + s * 0.8); }' }), 12); bubble.frustumCulled = false; bubble.count = 0; bubble.renderOrder = 7; scene.add(bubble);
  if (night) { const glow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 q; varying vec3 c; void main(){ q = uv * 2.0 - 1.0; c = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 q; varying vec3 c; void main(){ gl_FragColor = vec4(c * pow(max(0.0, 1.0 - length(q)), 1.6) * 0.9, 1.0); }' }), Math.max(1, cast.length)); cast.forEach((c) => glow.setColorAt(c.i, col.set(c.color).lerp(new THREE.Color('#ffffff'), 0.2))); glow.frustumCulled = false; glow.renderOrder = 3; scene.add(glow); wake.push(glow); }

  // ---- shortcuts and moving hazards
  if (track.cut) { const c = track.cut, inner = c.side * (track.at(c.s0).w - 0.3), outer = c.side * (track.at(c.s0).w + c.extra - 0.4);
    const paint = { park: '#d9c27a', city: '#3b3470', volcano: '#e8c98a', candy: '#fff0fa' }[mode] ?? own.lane[0];
    const m = new THREE.Mesh(strip(track, c.s0, c.s1, Math.min(inner, outer), Math.max(inner, outer), own ? 0.09 : 0.025, 4), new THREE.MeshLambertMaterial({ color: paint })); m.receiveShadow = true; scene.add(m);
    const line = new THREE.Mesh(strip(track, c.s0 + 6, c.s1 - 6, outer - c.side * 0.35, outer + c.side * 0.35, own ? 0.12 : 0.05, 1), new THREE.MeshBasicMaterial({ color: { park: '#ff5a36', city: '#29e6ff', volcano: '#ff7a2f', candy: '#ff4f8b' }[mode] ?? own.lane[1] })); scene.add(line);
    // a few signs and bits of scenery at the entrance, so the shortcut is easy to spot
    for (const s of [c.s0 + 4, c.s1 - 4]) { const p = track.spot(s, c.side * (track.at(s).w + track.verge + track.cutRoom(track.mod(s), c.side * 99) + 0.9)); const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 3, 8), new THREE.MeshLambertMaterial({ color: '#f4f1e6' })); post.position.set(p.x, p.y + 1.5, p.z); post.castShadow = true; scene.add(post);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 0.18), new THREE.MeshLambertMaterial({ color: { park: '#ffd23f', city: '#ff3fb4', volcano: '#ffd23f', candy: '#7af0ff' }[mode] ?? own.lane[1] })); sign.position.set(p.x, p.y + 2.8, p.z); sign.rotation.y = -track.at(s).dir; scene.add(sign); }
    const flagCol = { park: ['#ff5a36', '#ffd23f'], city: ['#29e6ff', '#ff3fb4'], volcano: ['#ff7a2f', '#fff1c9'], candy: ['#ff4f8b', '#7af0ff'] }[mode] ?? own.lane;
    if (own) { // a board over the way in, with an arrow down into it
      const s = c.s0 + 11, t = track.at(s), p = track.spot(s, c.side * (t.w + c.extra * 0.5 + 0.6)), art = painted(512, 160, (g) => { g.fillStyle = '#1c1530'; g.fillRect(0, 0, 512, 160); g.fillStyle = '#ffd23f'; g.fillRect(8, 8, 496, 144); g.fillStyle = '#1c1530'; g.font = `800 66px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SHORTCUT', 256, 52, 470); for (const x of [156, 256, 356]) { g.beginPath(); g.moveTo(x - 26, 96); g.lineTo(x + 26, 96); g.lineTo(x, 138); g.fill(); } }), ink = new THREE.MeshBasicMaterial({ map: art, side: THREE.DoubleSide }); ink.userData.textures = [art];
      const board = new THREE.Mesh(new THREE.PlaneGeometry(8, 2.5), ink); board.position.set(p.x, p.y + 6, p.z); board.rotation.y = -t.dir; scene.add(board); const legs = new THREE.Mesh(mergeColored([-1, 1].map((k) => [cyl(0.14, 0.18, 7, k * 4.1, -2.6, -0.1, 7), '#fffaf0']), false), st.paint); legs.position.copy(board.position); legs.rotation.copy(board.rotation); scene.add(legs); }
    if (!track.split) for (let i = 1; i < 6; i++) { const s = c.s0 + c.len * i / 6, p = track.spot(s, c.side * (track.at(s).w + track.verge + c.extra + 0.8)), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.4, 6), new THREE.MeshLambertMaterial({ color: '#f4f1e6' })); pole.position.set(p.x, p.y + 1.7, p.z); scene.add(pole); const flag = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.06), new THREE.MeshLambertMaterial({ color: flagCol[i % 2], side: THREE.DoubleSide })); flag.position.set(p.x, p.y + 3.0, p.z); flag.rotation.y = -track.at(s).dir + Math.PI / 2; scene.add(flag); } }
  const hazardLook = { ball: ['#ff4f6a', 1.5], barrier: ['#29e6ff', 1.2], rock: ['#ff7a2f', 1.4], candy: ['#ffe45e', 1.4] };
  const extra = own ? movingThings(scene, track, st.paint, { splash: (p) => { dots.burst(22, p, { colors: ['#ff8a1c', '#ffd84a', '#5a4048', '#ff5a14'], look: 1, speed: 8, rise: 7, g: 11, size: 0.7, life: 0.8, alpha: 1 }); dots.burst(8, p, { colors: L.dust, speed: 5, rise: 2, size: 1.6, grow: 1.5, life: 0.9, alpha: 0.7 }); } }) : { move() {} };
  const hazards = track.hazards.filter((h) => hazardLook[h.kind] && !own).map((h) => { const [col, size] = hazardLook[h.kind] ?? hazardLook.ball;
    const geo = h.kind === 'barrier' ? new THREE.BoxGeometry(3.2, 1.3, 0.7) : h.kind === 'candy' ? new THREE.TorusGeometry(1.1, 0.45, 8, 18) : new THREE.SphereGeometry(size, 16, 12);
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: col, emissive: h.kind === 'barrier' || h.kind === 'rock' ? col : '#000000', emissiveIntensity: 0.35 })); m.castShadow = true; scene.add(m); return { h, m, size }; });
  const moveHazards = (time) => { for (const { h, m, size } of hazards) { const off = hazardOff(track, h, time), p = track.spot(h.s, off); const hop = h.kind === 'rock' ? Math.abs(Math.sin(time * 2.2 + h.phase)) * 0.5 : h.kind === 'ball' ? Math.abs(Math.sin(time * 3 + h.phase)) * 0.5 : 0; m.position.set(p.x, p.y + size * 0.8 + hop, p.z); m.rotation.y = -track.at(h.s).dir; m.rotation.x += h.kind === 'ball' ? 0.05 : 0; if (h.kind === 'candy') m.rotation.z = time * 1.5; } extra.move(time); };
  moveHazards(0);

  // ---- on the road: boost pads, ramps, presents, thrown things
  const arrows = painted(128, 256, (g) => { const k = g.createLinearGradient(0, 0, 128, 0); k.addColorStop(0, '#ff8a1c'); k.addColorStop(0.5, '#ffb52e'); k.addColorStop(1, '#ff8a1c'); g.fillStyle = k; g.fillRect(0, 0, 128, 256); g.strokeStyle = '#fffbe0'; g.lineWidth = 24; for (const y of [64, 192]) { g.beginPath(); g.moveTo(10, y + 34); g.lineTo(64, y - 22); g.lineTo(118, y + 34); g.stroke(); } }); arrows.wrapT = THREE.RepeatWrapping;
  const padPaint = new THREE.MeshBasicMaterial({ map: arrows, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); padPaint.userData.textures = [arrows];
  for (const p of track.pads) { const w = p.w ?? 1.7, m = new THREE.Mesh(strip(track, p.s, p.s + p.len, p.off - w, p.off + w, 0.05, 2), padPaint); m.geometry.attributes.uv.array.forEach((x, i, a) => { if (i % 2) a[i] = x * p.len / 3.4; }); m.renderOrder = 1; scene.add(m); for (const k of [-1, 1]) { const e = new THREE.Mesh(strip(track, p.s, p.s + p.len, p.off + k * w - 0.12, p.off + k * w + 0.12, 0.09, 1), new THREE.MeshBasicMaterial({ color: '#fff6c8' })); scene.add(e); } }
  const rampArt = painted(256, 256, (g) => { const c = { park: ['#5b8def', '#ffffff'], city: ['#2b2566', '#5dff9b'], volcano: ['#b8703a', '#ffe0a8'], candy: ['#e0a25e', '#fff3fb'] }[mode] ?? own.ramp; g.fillStyle = c[0]; g.fillRect(0, 0, 256, 256); g.fillStyle = c[1]; g.fillRect(0, 0, 14, 256); g.fillRect(242, 0, 14, 256); g.fillRect(0, 0, 256, 14); g.strokeStyle = c[1]; g.lineWidth = 26; for (const y of [70, 150, 230]) { g.beginPath(); g.moveTo(60, y + 26); g.lineTo(128, y - 24); g.lineTo(196, y + 26); g.stroke(); } });
  for (const p of track.ramps) { const m = new THREE.Mesh(strip(track, p.s, p.s + p.len, -p.w, p.w, 0.03, 4), new THREE.MeshLambertMaterial({ map: rampArt })); m.material.userData.textures = [rampArt]; m.receiveShadow = true; scene.add(m);
    const pos = [], a = (s, off, up) => { const c = track.at(s), y = c.y - Math.sin(c.bank) * off; pos.push(c.x + Math.cos(c.dir) * off, y + up, c.z + Math.sin(c.dir) * off); }, n = 10; for (const k of [-1, 1]) for (let i = 0; i < n; i++) { const s = p.s + p.len * i / n, t = p.s + p.len * (i + 1) / n, h = p.h * i / n + 0.03, g = p.h * (i + 1) / n + 0.03, w = k * p.w; a(s, w, -0.1); a(t, w, -0.1); a(t, w, g); a(s, w, -0.1); a(t, w, g); a(s, w, h); } for (const [x, y] of [[-1, 1]]) { const e = p.s + p.len; a(e, x * p.w, -0.1); a(e, y * p.w, -0.1); a(e, y * p.w, p.h + 0.03); a(e, x * p.w, -0.1); a(e, y * p.w, p.h + 0.03); a(e, x * p.w, p.h + 0.03); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const w = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: { park: '#3f62b8', city: '#5dff9b', volcano: '#7a4a2a', candy: '#ff6fb5' }[mode] ?? own.ramp[1], side: THREE.DoubleSide })); w.castShadow = true; scene.add(w); }
  const boxAt = track.boxes.flatMap((b) => b.offs.map((off) => track.spot(b.s, off))), gift = new THREE.InstancedMesh(mergeColored([[roundedBox(1.15, 0.95, 1.15, 0.12, 2), '#ffffff'], [at(roundedBox(1.27, 0.3, 1.27, 0.09, 2), 0, 0.42, 0), '#ffffff'], [box(0.26, 1.2, 1.31, 0, 0.06, 0), '#fff06a'], [box(1.31, 1.2, 0.26, 0, 0.06, 0), '#fff06a'], ...[-1, 1].map((k) => [at(new THREE.TorusGeometry(0.2, 0.075, 5, 10).scale(1.25, 0.8, 1), k * 0.24, 0.76, 0, 0, 0, k * 0.45), '#fff06a'])], false), new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x777777, shininess: 60, emissive: night ? 0x3a2a5a : 0x1a1420 }), Math.max(1, boxAt.length)), GIFT = ['#ff4f6a', '#39b6ff', '#9d6bff', '#35c98a'], back = boxAt.map(() => 1); gift.frustumCulled = false; scene.add(gift); boxAt.forEach((_, i) => gift.setColorAt(i, col.set(GIFT[i % 4])));
  const kit = (geo, material, n) => { const m = new THREE.InstancedMesh(geo, material, n); m.count = 0; m.frustumCulled = false; scene.add(m); return m; }, wedge = (i, c) => [new THREE.SphereGeometry(1, 6, 18, i * TAU / 6, TAU / 6), c];
  const jelly = kit(new THREE.SphereGeometry(1, 24, 14, 0, TAU, 0, Math.PI / 2).scale(1, 0.42, 1), new THREE.MeshPhongMaterial({ color: 0x62e04a, emissive: 0x1d6a18, specular: 0xffffff, shininess: 110, transparent: true, opacity: 0.84 }), 30);
  const beach = kit(mergeColored([wedge(0, '#ff5a5a'), wedge(1, '#fff6e3'), wedge(2, '#ffd23f'), wedge(3, '#fff6e3'), wedge(4, '#39b6ff'), wedge(5, '#fff6e3')], false), new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x999999, shininess: 60 }), 30);
  const storm = kit(mergeColored([ball(0.62, 0, 0, 0), ball(0.48, 0.6, -0.08, 0.1), ball(0.46, -0.6, -0.06, 0), ball(0.42, 0.24, 0.3, -0.12), ball(0.38, -0.3, 0.26, 0.14)].map((g, i) => [g, i > 2 ? '#b4bde6' : '#8691c4']), false), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x20203a, transparent: true }), 16);
  const bolt = kit(mergeColored([[box(0.13, 0.62, 0.05).rotateZ(-0.5).translate(0.04, -0.75, 0), '#ffe14d'], [box(0.4, 0.12, 0.05, 0, -1.0, 0), '#ffe14d'], [box(0.12, 0.62, 0.05).rotateZ(-0.5).translate(0, -1.3, 0), '#ffe14d']], false), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), 16);
  const snack = kit(mergeColored([[at(new THREE.SphereGeometry(1, 20, 10, 0, TAU, 0, Math.PI / 2).scale(1, 0.8, 1), 0, 0.2, 0), '#f0a54a'], [cyl(1.06, 1.06, 0.18, 0, 0.12, 0), '#6fdc5a'], [cyl(1, 1, 0.26, 0, -0.1, 0), '#a5532e'], [cyl(1, 0.9, 0.36, 0, -0.4, 0), '#f0a54a']], false), st.paint, 12);
  const trial = way === 'trial', ghost = trial ? ghostKart(scene, SIZE) : null; // the best lap of this visit, a different place in every pane
  const teams = way === 'teams', flags = teams ? teamShapes(scene, TEAMS) : null; // a balloon in the colour of the team over every kart
  const battle = way === 'battle', heads = battle ? headShapes(scene) : null; // hearts over the karts
  const fun = itemShapes(scene); // the newer items
  const burning = [], floating = [], gone = new Set(), seen = new Map(); // things by id: how they move and since when

  // ---- overlay
  const ui = document.createElement('div'); ui.className = 'kart-ui'; const css = document.createElement('style'); css.textContent = CSS; ui.append(css); const el = (cls, parent = ui, tag = 'div') => { const e = document.createElement(tag); e.className = cls; parent.append(e); return e; }; canvas.after(ui);
  const mapBox = el('map', ui, 'canvas'), rank = el('rank', ui, 'ul'), count = el('count t'), late = el('late t'), streaks = (() => { const c = document.createElement('canvas'); c.width = 640; c.height = 400; const g = c.getContext('2d'), q = rng(5); g.translate(320, 200); for (let i = 0; i < 110; i++) { const a = q() * TAU, r0 = 0.62 + q() * 0.3, w = 0.004 + q() * 0.012; g.fillStyle = `rgba(255,255,255,${0.25 + q() * 0.5})`; g.beginPath(); g.moveTo(Math.cos(a) * r0 * 320, Math.sin(a) * r0 * 200); g.lineTo(Math.cos(a - w) * 480, Math.sin(a - w) * 330); g.lineTo(Math.cos(a + w) * 480, Math.sin(a + w) * 330); g.fill(); } return c.toDataURL(); })();
  const score = el('late t team'); score.style.display = 'none'; let scoreText = '';
  const shop = el('late t'); shop.style.display = 'none'; shop.style.bottom = '11%'; let shopText = '';
  let panes = [], shownView = '', W = 1, H = 1, mapArt = null, lastCount = -1, lastLeft = null, rankKey = '';
  const set = (e, k, val) => { if (e[k] !== val) { e[k] = val; e.node[k] = val; } };
  let fewRows = 99;
  function layout(view) {
    const before = panes.length; panes.forEach((p) => p.el.remove()); const n = view.length, old = new Map(panes.map((p) => [p.k, p.cam]));
    const [cols, rows] = n <= 1 ? [1, 1] : n === 2 ? (W > H * 1.1 ? [2, 1] : [1, 2]) : n <= 4 ? [2, 2] : n <= 6 ? [3, 2] : [4, 2];
    panes = view.map((k, i) => { const w = W / cols, h = H / rows, x = (i % cols) * w, y = Math.floor(i / cols) * h, e = el(cols > 1 && i % cols >= cols / 2 ? 'pane r' : 'pane'), u = clamp(Math.min(h / 760, w / 900), 0.42, 1.25); if (y + h > H - 4 && x + w > W - 480) e.classList.add('low'); e.style.cssText = `--me:${racers[k]?.color ?? '#fff'};left:${x}px;top:${y}px;width:${w}px;height:${h}px;--u:${u}px`;
      const rush = el('rush', e); rush.style.backgroundImage = `url(${streaks})`; const node = (cls, parent = e) => ({ node: el(cls, parent) }), top = el('lap', e), p = { k, x, y, w, h, el: e, rush, lap: node('t', top), who: node('who', top), place: node('place t'), item: node('item'), big: node('big t'), cam: old.get(k) || null, held: -1, spot: 0 };
      p.who.node.textContent = n > 1 ? String(racers[k]?.name ?? '').slice(0, 14) : ''; p.who.node.style.display = n > 1 ? '' : 'none'; return p; });
    ui.classList.toggle('many', n > 1); ui.append(mapBox, rank, count, late);
    // The map sits in a corner, between the panes, or in the empty fourth place.
    const free = n === 3 || n === 5 || n === 7, aspect = mapShape(), room = free ? Math.min(W / cols * 0.62, H / rows * 0.86) : n === 1 ? Math.min(W, H) * 0.27 : n === 2 ? Math.min(W, H) * 0.25 : Math.min(W, H) * 0.23, mw = room * Math.min(1, aspect), mh = room * Math.min(1, 1 / aspect), cx = free ? W - W / cols * 0.62 : cols === 3 ? W * 2 / 3 : W / 2, cy = free ? H - H / rows / 2 : n === 2 && cols === 2 ? H - mh / 2 - 14 : H / 2;
    mapArt = drawMap(mw, mh); mapBox.width = mapArt.width; mapBox.height = mapArt.height; mapBox.style.cssText = `position:absolute;inset:auto;width:${mw}px;height:${mh}px;` + (n === 1 ? `right:24px;top:24px` : `left:${cx - mw / 2}px;top:${cy - mh / 2}px`);
    const over = n === 2 && cols === 2 ? mh + 26 : 0; late.style.bottom = over ? `${over}px` : ''; score.style.bottom = over ? `${over + 58}px` : ''; if (battle) late.style.fontSize = 'clamp(34px,6.4vh,64px)'; // two side by side: the map is in the middle at the bottom, the words go over it
    ui.style.background = 'none'; rank.style.display = n === 1 || free ? '' : 'none'; rank.classList.toggle('many', n === 1); rank.style.cssText += n === 1 ? `;right:24px;left:auto;top:${mh + 44}px` : `;right:22px;left:auto;top:${H - H / rows + (H / rows - 12 * 31) / 2}px`; // As big as the window allows, and never under the room's code: a short window only shows the leader and the karts round your own.
    const list = racers.length || 12, space = n === 1 ? H - mh - 44 - 92 : H / rows - 24, one = n === 1 ? 29 : 34; fewRows = space / (list * one) < 0.62 ? Math.max(3, Math.floor(space / one / 0.8)) : list;
    rank.style.zoom = clamp(space / (Math.min(list, fewRows) * one), 0.6, clamp(H / 760, 1, 1.5)); if (n === 1) { rank.style.top = `${(mh + 44) / rank.style.zoom}px`; rank.style.right = `${24 / rank.style.zoom}px`; }
    rankKey = ''; shownView = view.join() + `/${W}x${H}`; if ((before > 3) !== (n > 3) || (before > 4) !== (n > 4)) resize();
  }
  let bounds = null; const PAD = 14;
  function mapShape() { if (!bounds) { bounds = [1e9, -1e9, 1e9, -1e9]; for (const p of track.points) { bounds[0] = Math.min(bounds[0], p.x); bounds[1] = Math.max(bounds[1], p.x); bounds[2] = Math.min(bounds[2], p.z); bounds[3] = Math.max(bounds[3], p.z); } bounds = [bounds[0] - PAD, bounds[1] + PAD, bounds[2] - PAD, bounds[3] + PAD]; } return (bounds[1] - bounds[0]) / (bounds[3] - bounds[2]); }
  const onMap = (x, z, c) => [(x - bounds[0]) / (bounds[1] - bounds[0]) * c.width, (z - bounds[2]) / (bounds[3] - bounds[2]) * c.height];
  function drawMap(w, h) { const c = document.createElement('canvas'), d = 2; c.width = Math.round(w * d); c.height = Math.round(h * d); const g = c.getContext('2d'), k = c.width / (bounds[1] - bounds[0]); g.lineJoin = g.lineCap = 'round'; for (const [color, wide] of [['#1c1530', 24], ['#fff6e3', 16], [track.decor.edge[1], 5]]) { g.strokeStyle = color; g.globalAlpha = wide === 5 ? 0.35 : 0.92; g.lineWidth = Math.max(wide === 24 ? 14 : wide === 16 ? 8 : 2, wide * k); g.beginPath(); for (let i = 0; i < track.points.length; i += 3) g.lineTo(...onMap(track.points[i].x, track.points[i].z, c)); g.closePath(); g.stroke(); } g.globalAlpha = 1; const a = track.at(0), p = onMap(a.x, a.z, c); g.save(); g.translate(...p); g.rotate(a.dir); g.fillStyle = '#ff4636'; g.fillRect(-13 * k, -2.5, 26 * k, 5); g.restore(); return c; }

  // ---- one kart per frame
  const F = new THREE.Vector3(), R = new THREE.Vector3(), N = new THREE.Vector3(), M = new THREE.Matrix4();
  function drive(c, k, dt, f, focus) {
    const x = k[K.x], z = k[K.z], jumped = !c.was || Math.hypot(x - c.x, z - c.z) > 25; if (jumped) { c.hint = null; c.old = [null, null]; }
    const n = track.near(x, z, c.hint); c.hint = n.s; c.on = n; const floor = track.ground(n.s, n.off), dir = k[K.dir], air = k[K.air] > 0, sp = k[K.speed], size = lerp(c.size, k[K.size] || 1, jumped ? 1 : damp(9, dt)); c.size = size;
    const vy = jumped ? 0 : (k[K.y] - c.y) / Math.max(dt, 0.004); c.vy = lerp(c.vy, clamp(vy, -20, 20), 0.3); if (c.wasAir && !air) { c.squash = 1; dust(c, 9, 2.4); } c.wasAir = air; c.x = x; c.y = k[K.y]; c.z = z; c.was = k; c.sp = sp; c.dir = dir;
    // Lie on the slope of the road; in the air the nose follows the flight.
    const t = track.at(n.s), ahead = track.ground(n.s + 1.1, n.off), behind = track.ground(n.s - 1.1, n.off), slope = clamp((ahead - behind) / 2.2, -0.5, 0.5), turnOff = wrap(dir - t.dir), up = Math.atan(slope) * Math.cos(turnOff) + t.bank * Math.sin(turnOff), tilt = t.bank * Math.cos(turnOff);
    c.pitch = lerp(c.pitch, air ? clamp(c.vy * 0.035, -0.4, 0.45) : up, jumped ? 1 : damp(air ? 5 : 14, dt)); c.steer = lerp(c.steer, k[K.steer], damp(14, dt)); c.slide = lerp(c.slide, k[K.drift] ? k[K.drift] * 0.42 : c.steer * 0.1 * Math.min(1, sp), damp(8, dt)); c.roll = lerp(c.roll, (air ? 0 : tilt) - (k[K.lean] || 0) * 0.16 - k[K.drift] * 0.05, damp(9, dt));
    c.squash = Math.max(0, c.squash - dt * 3.4); c.hurt = Math.max(0, c.hurt - dt * 4); c.yaw = dir + c.slide + (k[K.spin] || 0) + (f.ph === 'garage' ? st.time * 0.8 : 0); c.cheer = lerp(c.cheer, f.ph === 'over' || k[K.done] ? 1 : 0, damp(6, dt));
    const bump = Math.sin(st.time * 38 + c.i) * 0.008 * Math.min(1, sp) * (air ? 0 : 1), b = Math.sin(c.squash * Math.PI * 1.5) * c.squash * 0.24, s = SIZE * size;
    c.lift = lerp(c.lift ?? 0, k[K.ride] ? 1.15 : k[K.gum] ? 0.75 + Math.sin(st.time * 5) * 0.12 : 0, damp(7, dt)); // carried by a flamingo or by gum
    c.g.position.set(x, k[K.y] + bump + c.lift, z); if (c.flip > 0) c.flip = Math.max(0, c.flip - dt / 0.62); if (c.twist > 0) c.twist = Math.max(0, c.twist - dt / 0.55); const spinFlip = c.flip > 0 ? (1 - c.flip) * Math.PI * 2 : 0;
    c.g.rotation.set(-c.pitch + spinFlip, Math.PI - c.yaw + (c.twist > 0 ? smooth(0, 1, c.twist) * TAU : 0), c.roll, 'YXZ'); c.g.scale.set(s * (1 + b * 0.6), s * (1 - b), s * (1 + b * 0.4)); c.g.updateMatrixWorld(true);
    c.u.steer.value = clamp(c.steer + k[K.drift] * 0.25, -1.2, 1.2); c.u.cheer.value = c.cheer * (0.84 + Math.sin(st.time * 9 + c.i) * 0.16); c.u.hurt.value = c.hurt * 0.7;
    // wheels turn and steer
    c.wheel += sp * 26 * dt / 0.38 * 0.8; const wh = WHEELS[c.kind];
    for (let j = 0; j < 4; j++) { placeWheel(o, c.kind, c.wheelKind, j, c.steer, c.wheel, air ? -0.07 : 0); wheels.setMatrixAt(c.i * 4 + j, M.multiplyMatrices(c.g.matrixWorld, o.matrix)); }
    // the shadow stays on the road: it shows where a jump will land
    const lift = Math.max(0, k[K.y] - floor), sh = (1 + lift * 0.1) * s; F.set(Math.sin(t.dir), slope, -Math.cos(t.dir)); R.set(Math.cos(t.dir), -Math.sin(t.bank), Math.sin(t.dir)); N.crossVectors(R, F).normalize(); q0.setFromUnitVectors(UP, N); o.position.set(x, floor + 0.05, z); o.quaternion.setFromAxisAngle(UP, -c.yaw).premultiply(q0); if (track.gapAt(n.s)) o.scale.setScalar(0); else o.scale.set(2.35 * sh, 1, 3.3 * sh); o.updateMatrix(); shade.setMatrixAt(c.i, o.matrix); if (wake[0]) { o.position.y += 0.02; o.scale.set(4.6 * sh, 1, 5.6 * sh); o.updateMatrix(); wake[0].setMatrixAt(c.i, o.matrix); }
    // ---- dust, marks, sparks, fire
    const fx = Math.sin(c.yaw), fz = -Math.cos(c.yaw), rx = Math.cos(c.yaw), rz = Math.sin(c.yaw), vx = Math.sin(dir) * sp * 26, vz = -Math.cos(dir) * sp * 26, rough = Math.abs(n.off) > t.w + 0.2; c.fx += dt * (panes.length > 4 ? 0.45 : focus ? 1 : 0.45);
    const wheelAt = (j) => { const w = wh[1]; return v.set(x - fx * 0.74 * s + rx * j * w[0] * s, k[K.y] + 0.08, z - fz * 0.74 * s + rz * j * w[0] * s); };
    if (!air && sp > 0.15 && (rough || k[K.drift]) && dt > 0) { for (const [i, j] of [-1, 1].entries()) { wheelAt(j); if (k[K.drift] && !rough) { const e = c.old[i]; if (e && e.distanceToSquared(v) > 0.2) { if (e.distanceToSquared(v) < 9) marks.add(e, v, rx, rz); c.old[i] = v.clone(); } else if (!e) c.old[i] = v.clone(); } } } else c.old = [null, null];
    while (c.fx > 0.03) { c.fx -= 0.03; if (sp < 0.12) continue;
      if (!air && (rough || k[K.drift] || (sp < 0.55 && f.ph === 'race' && r() < 0.6))) { wheelAt(r() < 0.5 ? -1 : 1); dots.add(v.x, v.y + 0.12, v.z, { color: L.dust[(r() * 3) | 0], vx: vx * 0.25 + (r() - 0.5) * 2, vy: 0.9 + r() * 1.4, vz: vz * 0.25 + (r() - 0.5) * 2, drag: 2.4, size: rough ? 0.75 : 0.5, grow: 2.2, life: 0.55 + r() * 0.3, alpha: 0.62 }); }
      if (!air && k[K.drift]) { const hot = k[K.boost] > 0.05 ? '#ff8a2e' : st.time - (c.since || 0) > 1.5 ? '#ff5ad0' : st.time - (c.since || 0) > 0.75 ? '#ffb52e' : '#5fe3ff'; for (let i = 0; i < 2; i++) { wheelAt(k[K.drift]); dots.add(v.x, v.y, v.z, { color: hot, look: 1, vx: vx * 0.35 + rx * k[K.drift] * (2 + r() * 3), vy: 2.4 + r() * 3.4, vz: vz * 0.35 + rz * k[K.drift] * (2 + r() * 3), g: 13, drag: 0.6, size: 0.34, life: 0.34 + r() * 0.2, alpha: 1 }); } }
      if (k[K.boost] > 0.05) { const j = r() < 0.5 ? -0.34 : 0.34; dots.add(x - fx * 1.7 * s + rx * j * s, k[K.y] + 0.8 * s, z - fz * 1.7 * s + rz * j * s, { color: ['#fff6c8', '#ffb52e', '#ff7a3c', '#ffffff'][(r() * 4) | 0], look: r() < 0.6 ? 1 : 0, vx: vx * 0.3 + (r() - 0.5) * 2, vy: 0.4 + r() * 1.2, vz: vz * 0.3 + (r() - 0.5) * 2, drag: 1.6, size: 0.36, grow: 0.8, life: 0.35 + r() * 0.2, alpha: 0.9 }); }
      if (Math.abs(k[K.spin] || 0) > 0.05 && r() < 0.5) dots.add(x + (r() - 0.5) * 1.6, k[K.y] + 2.1 * s, z + (r() - 0.5) * 1.6, { color: '#ffe14d', look: 1, vx: vx * 0.8, vz: vz * 0.8, vy: 1, size: 0.5, life: 0.4, alpha: 1 }); }
    if (k[K.drift] && !c.drifting) c.since = st.time; c.drifting = !!k[K.drift];
    if (c.tag) { c.tag.position.set(x, k[K.y] + 2.95 * s, z); }
  }
  const UP = new THREE.Vector3(0, 1, 0);
  function dust(c, n, speed) { dots.burst(n, { x: c.x, y: c.y + 0.2, z: c.z }, { colors: L.dust, speed, rise: 1.4, size: 0.8, grow: 1.6, life: 0.6, drag: 2.2, alpha: 0.65, wx: Math.sin(c.dir || 0) * (c.sp || 0) * 12, wz: -Math.cos(c.dir || 0) * (c.sp || 0) * 12 }); }

  function things(f, dt) {
    const n = { jelly: 0, beach: 0, storm: 0, bolt: 0, snack: 0 }, put = (m, key, x, y, z, s, sy = s, ry = 0, rx = 0) => { if (n[key] >= m.instanceMatrix.count) return; o.position.set(x, y, z); o.rotation.set(rx, ry, 0, 'YXZ'); o.scale.set(s, sy, s); o.updateMatrix(); m.setMatrixAt(n[key]++, o.matrix); }, live = new Set();
    for (const [id, kind, x, y, z, rad = 1] of f.things || []) { live.add(id); let a = seen.get(id); if (!a) { seen.set(id, a = { t: 0, x, z, roll: 0, dir: 0 }); dots.burst(7, { x, y: y + 0.5, z }, { colors: ['#ffffff', '#fff6c8'], speed: 2.4, rise: 2, size: 0.5, life: 0.4 }); } a.t += dt; const mx = x - a.x, mz = z - a.z, d = Math.hypot(mx, mz); if (d > 0.02) a.dir = Math.atan2(mx, mz); a.roll += d / Math.max(0.3, rad); a.x = x; a.z = z; const grow = smooth(0, 0.3, a.t), w = Math.sin(st.time * 6 + id) * 0.06;
      if (kind === 1) put(jelly, 'jelly', x, y + 0.03, z, rad * grow * (1 + w), rad * grow * (1.05 - w * 2));
      else if (kind === 2) put(beach, 'beach', x, y, z, rad * grow, rad * grow, a.dir, a.roll);
      else if (kind === 4) fun.blob(x, y, z, rad * grow, w);
      else if (kind === 3) { const h = 0.72 * grow; put(storm, 'storm', x, y, z, h * (1 + w * 0.6), h * (1 - w)); if (Math.sin(st.time * 11 + id * 2) > 0.25) put(bolt, 'bolt', x, y, z, h, h, st.time * 3); if (r() < dt * 40) dots.add(x + (r() - 0.5) * h * 1.6, y - 0.5, z + (r() - 0.5) * h * 1.6, { color: '#9fd8ff', vy: -9, size: 0.16, life: 0.3, alpha: 0.9 }); }
      else put(snack, 'snack', x, y + Math.sin(st.time * 3) * 0.12, z, rad * grow, rad * grow, st.time * 1.6); }
    for (const id of seen.keys()) if (!live.has(id)) { const a = seen.get(id); dots.burst(10, { x: a.x, y: 1 + (track.near(a.x, a.z).d < 40 ? track.ground(track.near(a.x, a.z).s, 0) : 0), z: a.z }, { colors: ['#ffffff', '#bfe9ff', '#fff6c8'], speed: 3, rise: 2.6, size: 0.5, life: 0.45 }); seen.delete(id); }
    for (const [m, key] of [[jelly, 'jelly'], [beach, 'beach'], [storm, 'storm'], [bolt, 'bolt'], [snack, 'snack']]) { m.count = n[key]; m.visible = n[key] > 0; if (n[key]) m.instanceMatrix.needsUpdate = true; }
    const open = String(f.boxes ?? ''); boxAt.forEach((p, i) => { back[i] = clamp(back[i] + (open[i] === '0' ? -dt * 9 : dt * 3), 0, 1); const s = back[i] * (1 + 0.25 * Math.sin(back[i] * Math.PI)); o.position.set(p.x, p.y + 1.05 + Math.sin(st.time * 2.4 + i) * 0.13, p.z); o.rotation.set(0.12, st.time * 1.3 + i * 0.7, 0.1); o.scale.setScalar(Math.max(0.001, s)); o.updateMatrix(); gift.setMatrixAt(i, o.matrix); }); gift.instanceMatrix.needsUpdate = true;
    let a = 0, b = 0; for (const c of cast) { const k = c.was; if (!k) continue; if (k[K.boost] > 0.03 && a < 23) burning[a >> 1] = c.i; if (k[K.boost] > 0.03 && a < 23) for (const j of [-0.34, 0.34]) { o.position.set(j, 0.5, -1.4); o.rotation.set(0, 0, 0); const q = Math.min(1, k[K.boost] + 0.35) * (0.85 + Math.sin(st.time * 60 + c.i + j * 9) * 0.2); o.scale.set(0.8 + q * 0.3, 0.8 + q * 0.3, 1.05 * q); o.updateMatrix(); flame.setMatrixAt(a++, M.multiplyMatrices(c.g.matrixWorld, o.matrix)); }
      if (k[K.shield] && b < 12) { floating[b] = c.i; o.position.set(c.x, c.y + 1.15 * SIZE * c.size, c.z); o.rotation.set(0, st.time, 0); o.scale.setScalar(2.15 * c.size * (1 + Math.sin(st.time * 5 + c.i) * 0.02)); o.updateMatrix(); bubble.setMatrixAt(b++, o.matrix); } }
    fun.show(cast, K, st.time, SIZE);
    flame.count = a; flame.visible = a > 0; flame.instanceMatrix.needsUpdate = true; bubble.count = b; bubble.visible = b > 0; bubble.instanceMatrix.needsUpdate = true;
  }

  /** Parts of all karts share one mesh each; in a pane where a kart is hidden its parts shrink to nothing. */
  const shared = [[wheels, (i) => i >> 2], [shade, (i) => i], [flame, (i) => burning[i >> 1]], [bubble, (i) => floating[i]], ...wake.map((m) => [m, (i) => i])].map(([m, owner]) => ({ m, owner, base: new Float32Array(m.instanceMatrix.array.length) }));
  let veiled = false;
  const saveShared = () => { veiled = false; for (const q of shared) q.base.set(q.m.instanceMatrix.array); };
  function veil(gone) { if (!gone.size && !veiled) return; veiled = gone.size > 0; for (const { m, owner, base } of shared) { const a = m.instanceMatrix.array, n = m.count * 16; a.set(base); for (let i = 0; i * 16 < n; i++) if (gone.has(owner(i))) a.fill(0, i * 16, i * 16 + 16); m.instanceMatrix.needsUpdate = true; } }

  // ---- cameras
  function follow(p, f, dt) {
    const c = cast[p.k], k = c?.was; if (!k) return; const first = !p.cam, m = p.cam ||= { yaw: k[K.dir], x: 0, y: 0, z: 0, up: 0, fov: 60, roll: 0, back: 5, rush: 0, orbit: 0, shake: 0, lx: 0, ly: 0, lz: 0 }, narrow = p.w / p.h;
    m.shake = Math.max(0, m.shake - dt * 1.8); m.rush = lerp(m.rush, k[K.boost] > 0.03 ? 1 : 0, damp(k[K.boost] > 0.03 ? 9 : 3, dt)); m.yaw += wrap(k[K.dir] + c.slide * 0.35 - m.yaw) * (first ? 1 : damp(6.5, dt)); m.roll = lerp(m.roll, -c.steer * 0.025 - (k[K.drift] || 0) * 0.02, damp(5, dt));
    const show = f.ph === 'over' || k[K.done], big = c.size, dist = (narrow > 2.2 ? 5 : 5.7) * (0.75 + big * 0.25) + m.rush * 0.9 + Math.min(1, k[K.speed]) * 0.7, high = (3.0 + (big - 1) * 1.6) * (narrow > 2.2 ? 0.92 : 1), n = track.at(c.on.s), a = clamp((track.ground(c.on.s + 5, c.on.off * 0.7) - track.ground(c.on.s - 3, c.on.off * 0.7)) / 8, -0.4, 0.4) * Math.cos(wrap(m.yaw - n.dir)); m.up = lerp(m.up, a, first ? 1 : damp(4, dt)); m.back = lerp(m.back, dist, first ? 1 : damp(5, dt));
    let ex = c.x - Math.sin(m.yaw) * m.back, ez = c.z + Math.cos(m.yaw) * m.back, base = first ? c.y : lerp(m.base, c.y, damp(k[K.air] ? 5 : 13, dt)), ey, lx = c.x + Math.sin(m.yaw) * 4, lz = c.z - Math.cos(m.yaw) * 4, ly; m.base = base; ey = base + high - m.up * m.back; ly = base + 1.35 + m.up * 4; let fov = 62 + Math.min(1.2, k[K.speed]) * 6 + m.rush * 13;
    if (show) { m.orbit += dt; const q = smooth(0, 1.4, m.orbit), an = m.yaw + Math.PI * 0.86 * q + Math.max(0, m.orbit - 1.4) * 0.22; ex = c.x - Math.sin(an) * lerp(m.back, 5.4, q); ez = c.z + Math.cos(an) * lerp(m.back, 5.4, q); ey = base + lerp(high, 1.9, q); lx = lerp(lx, c.x, q); lz = lerp(lz, c.z, q); ly = lerp(ly, base + 1.15, q); fov = lerp(fov, 52, q); } else m.orbit = 0;
    if (f.ph === 'garage') { let cx = 0, cy = 0, cz = 0, n = 0; for (const q of cast) if (q.g.visible) { cx += q.x; cy += q.y; cz += q.z; n++; } cx /= n || 1; cy /= n || 1; cz /= n || 1; let far = 6; for (const q of cast) if (q.g.visible) far = Math.max(far, Math.hypot(q.x - cx, q.z - cz));
      const an = cast[p.k]?.dir ?? 0, back = far * 1.5 + 7; camera.position.set(cx - Math.sin(an) * back, cy + far * 0.9 + 5, cz + Math.cos(an) * back); camera.up.set(0, 1, 0); camera.lookAt(cx, cy + 0.8, cz); camera.aspect = narrow; camera.fov = 55; camera.updateProjectionMatrix(); world.aim(camera); return; }
    if (f.ph === 'grid') { const e = smooth(0.5, 3.1, f.t || 0), an = m.yaw + Math.PI * (1 - e) * 1.08, d = lerp(6.4, m.back, e); ex = c.x - Math.sin(an) * d; ez = c.z + Math.cos(an) * d; ey = base + lerp(1.7, high, e); lx = lerp(c.x, lx, e); lz = lerp(c.z, lz, e); ly = lerp(base + 1.2, ly, e); }
    const s = m.shake * m.shake * 0.35, t = st.time * 43; ex += Math.sin(t) * s; ey += Math.sin(t * 1.3 + 1) * s; const near = track.near(ex, ez, c.on.s); if (near.d < n.w + track.verge + 1) ey = Math.max(ey, track.ground(near.s, near.off) + 1.0); else ey = Math.max(ey, world.land(ex, ez) + 1);
    camera.position.set(ex, ey, ez); camera.up.set(0, 1, 0); camera.lookAt(lx, ly, lz); camera.rotateZ(show ? 0 : m.roll); m.fov = lerp(m.fov, fov, first ? 1 : damp(7, dt)); camera.aspect = narrow; camera.fov = narrow >= 1.35 ? m.fov * (narrow > 2.2 ? 0.86 : 1) : clamp(2 * Math.atan(Math.tan(m.fov * Math.PI / 360) * Math.min(1.35, 1.35 / narrow * 0.86)) * 180 / Math.PI, 40, 92); camera.updateProjectionMatrix(); world.aim(camera);
    const ru = m.rush > 0.02 ? (m.rush * 0.62).toFixed(2) : '0'; if (p.ru !== ru) { p.ru = ru; p.rush.style.opacity = ru; } if (m.rush > 0.02) p.rush.style.transform = `scale(${1 + Math.sin(st.time * 47) * 0.03}) rotate(${Math.sin(st.time * 31) * 1.2}deg)`;
  }
  function words(p, f) {
    const k = f.k[p.k]; if (!k) return;
    if (battle) { const key = `${k[K.hearts]}/${k[K.pts]}/${f.ph}`; if (p.life !== key) { p.life = key; p.lap.node.innerHTML = f.ph === 'garage' ? '' : `<span class="hearts">${[1, 2, 3].map((i) => `<svg viewBox="0 0 32 30"${i > k[K.hearts] ? ' class="off"' : ''}>${HEART}</svg>`).join('')}</span><span>${k[K.pts]} ${k[K.pts] === 1 ? 'point' : 'points'}</span>`; } } // our own drawing and whole numbers
    const laps = track.laps, place = clamp(k[K.place] || 1, 1, 12);
    if (trial) { const best = `${f.ph === 'race' && !k[K.done] ? `Lap ${clamp(k[K.lap] || 1, 1, laps)}/${laps}` : `${laps} laps`}${f.ghost ? ` · best: ${f.ghost}` : ''}`; set(p.lap, 'textContent', best); }
    else if (!battle) set(p.lap, 'textContent', f.ph === 'race' && !k[K.done] ? `Lap ${clamp(k[K.lap] || 1, 1, laps)}/${laps}` : k[K.done] ? 'Finished' : `${laps} laps`);
    if (p.at !== place || p.shown !== f.ph) { if (p.at && p.at !== place && f.ph === 'race') p.place.node.animate?.([{ transform: 'scale(1.45)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' }); p.at = place; p.shown = f.ph; p.place.node.innerHTML = `${NTH[place].slice(0, -2)}<small>${NTH[place].slice(-2)}</small>`; p.place.node.style.color = PLACE[place]; p.place.node.style.visibility = trial || f.ph === 'grid' || f.ph === 'garage' ? 'hidden' : ''; }
    const it = k[K.item] || 0, idle = f.ph !== 'race' || !!k[K.done]; if (p.idle !== idle) { p.idle = idle; p.item.node.style.visibility = idle || trial ? 'hidden' : ''; }
    if (p.held !== it) { p.held = it; const n = p.item.node; n.className = it ? 'item on' : 'item'; n.innerHTML = it ? `<svg viewBox="0 0 64 64">${ART[it] ?? ART[1]}</svg>` : ''; }
  }
  function drawOverlay(f) {
    const left = f.left >= 0 && f.ph === 'race' ? (battle ? `${Math.floor(Math.ceil(f.left) / 60)}:${String(Math.ceil(f.left) % 60).padStart(2, '0')}` : `Finish in ${clockText(f.left)}`) : ''; if (left !== lastLeft) { lastLeft = left; late.textContent = left; late.style.display = left ? '' : 'none'; late.style.color = f.left < 6 ? '#ff7a6a' : '#ffe14d'; }
    if (teams) { const now = f.ph === 'race' || f.ph === 'over' ? (f.sums ?? []).join() : ''; if (now !== scoreText) { scoreText = now; score.style.display = now ? '' : 'none'; score.replaceChildren(...[1, 2].map((t) => { const b = document.createElement('span'); b.textContent = `${TEAMS[t].name} ${Math.round(f.sums?.[t - 1] ?? 0)}`; b.style.background = TEAMS[t].color; return b; })); } }
    const g = mapBox.getContext('2d'), order = cast.slice().sort((a, b) => (f.k[b.i]?.[K.place] ?? 9) - (f.k[a.i]?.[K.place] ?? 9)), own = new Set(f.view); g.clearRect(0, 0, mapBox.width, mapBox.height); g.drawImage(mapArt, 0, 0);
    for (const c of order) { const k = f.k[c.i]; if (!k) continue; const [x, y] = onMap(k[0], k[2], mapBox), me = own.has(c.i) && racers[c.i].who >= 0, q = me ? 13 : 8; g.beginPath(); g.arc(x, y, q + 3, 0, 7); g.fillStyle = me ? '#ffffff' : '#1c1530'; g.fill(); g.beginPath(); g.arc(x, y, q, 0, 7); g.fillStyle = c.color; g.fill(); }
    if (rank.style.display !== 'none') { const list = order.slice().reverse(), key = list.map((c) => c.i + (battle ? `:${f.k[c.i]?.[K.hearts]}` : '')).join() + f.ph; if (key !== rankKey) { rankKey = key; const mineAt = Math.max(0, list.findIndex((c) => own.has(c.i))), from = clamp(mineAt - (fewRows >> 1), 1, Math.max(1, list.length - fewRows + 1)), inList = (i) => fewRows >= list.length || i === 0 || (i >= from && i < from + fewRows - 1); rank.replaceChildren(...list.map((c, i) => { if (!inList(i)) return null;  const li = document.createElement('li'), dot = document.createElement('i'); const human = racers[c.i]?.who >= 0; li.className = human ? (own.has(c.i) ? 'me real' : 'real') : 'cpu'; if (human) li.style.setProperty('--c', racers[c.i].color || c.color); dot.style.background = teams ? TEAMS[f.k[c.i]?.[K.team]]?.color ?? c.color : c.color; li.append(`${i + 1}`, dot, String(c.src.name ?? '').slice(0, 12)); if (battle) { const h = document.createElement('span'); h.className = 'hearts'; h.innerHTML = `<svg viewBox="0 0 32 30">${HEART}</svg>`.repeat(clamp(Math.floor(f.k[c.i]?.[K.hearts] || 0), 0, 3)); li.append(h); } else if (!human) { const tag = document.createElement('em'); tag.textContent = 'CPU'; li.append(tag); } return li; }).filter(Boolean)); } rank.style.visibility = f.ph === 'grid' || trial ? 'hidden' : ''; }
    const n = f.ph === 'grid' ? f.count : -1; if (n !== lastCount) { const go = lastCount > 0 && f.ph === 'race'; lastCount = n; world.lights(f.ph === 'grid' ? n || 4 : 0); if (n > 0 || go) { count.textContent = go ? 'GO!' : n; count.style.color = go ? '#57f06a' : ['', '#ff5a4a', '#ffb52e', '#ffe14d'][n] ?? '#fff'; count.animate?.(go ? [{ opacity: 1, transform: 'translate(-50%,-50%) scale(.7)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1.15)', offset: 0.3 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(1.5)' }] : [{ opacity: 0, transform: 'translate(-50%,-50%) scale(1.9)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: 0.2 }, { opacity: 1, transform: 'translate(-50%,-50%) scale(.95)', offset: 0.75 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(.6)' }], { duration: go ? 900 : 980, fill: 'forwards' }); } }
  }

  let raceTime = 0, shut = false; const buf = new THREE.Vector2();
  function render(f, dt) {
    if (shut || !f?.k) return; dt = clamp(dt || 0, 0, 0.1); st.time += dt; const view = (f.view?.length ? f.view : [0]).filter((k) => cast[k]).slice(0, 8), key = view.join() + `/${W}x${H}`; if (key !== shownView) layout(view); const focus = new Set(view);
    cast.forEach((c, i) => { const k = f.k[i]; c.g.visible = !!k;
      const lk = f.looks?.[i]; if (lk) { const key = lk.slice(0, 4).join(); if (key !== c.lookKey) { c.lookKey = key; const [body, colour, wk, ex] = lk; c.kind = body; c.wheelKind = wk;
        const col = PAINTS[colour] ?? c.color; c.shown = col;
        // The body shape only depends on the body, its colour and the driver: wheels and extras are separate, so leave the body alone when only those changed.
        if (c.pending) { c.builtKind = c.kind; c.builtCol = col; } else if (c.kind !== c.builtKind || col !== c.builtCol) { c.builtKind = c.kind; c.builtCol = col; c.m.geometry.dispose(); c.far.geometry.dispose(); c.m.geometry = kartGeometry(c.kind, col, c.trim, c.avatar || {}); c.far.geometry = coarse(c.m.geometry, FAR); }
        for (let j = 0; j < 4; j++) wheels.setColorAt(c.i * 4 + j, wheelTint(wk, col)); wheels.instanceColor.needsUpdate = true;
        if (c.extraMesh) { c.g.remove(c.extraMesh); c.extraMesh.geometry.dispose(); c.extraMesh = null; }
        if (ex > 0) { c.extraMesh = extraShape(ex); c.g.add(c.extraMesh); } } }
      if (k) drive(c, k, dt, f, focus.has(i)); if (c.src.avatar && (st.frames + i * 7) % 60 === 0) { const l = JSON.stringify(c.src.avatar); if (l !== c.look) { c.look = l; c.avatar = c.src.avatar; c.builtKind = -1; c.lookKey = ''; if (!c.pending) { c.m.geometry.dispose(); c.far.geometry.dispose(); c.m.geometry = kartGeometry(c.kind, c.shown ?? c.color, c.trim, c.src.avatar); c.far.geometry = coarse(c.m.geometry, FAR); } } } });
    // Names over heads: when karts bunch up, lift the ones behind so no name covers another.
    { const tags = cast.filter((c) => c.tag && c.g.visible).sort((a, b) => a.i - b.i); for (let pass = 0; pass < 3; pass++) for (let a = 0; a < tags.length; a++) for (let b = a + 1; b < tags.length; b++) { const p = tags[a].tag.position, q = tags[b].tag.position; if (Math.hypot(p.x - q.x, p.z - q.z) < 3.2 && Math.abs(p.y - q.y) < 0.75) { if (p.y <= q.y) q.y = p.y + 0.75; else p.y = q.y + 0.75; } } }
    wheels.instanceMatrix.needsUpdate = shade.instanceMatrix.needsUpdate = true; if (wake[0]) wake[0].instanceMatrix.needsUpdate = true; things(f, dt); arrows.offset.y -= dt * 1.5; world.update(dt); if (f.ph === 'race') raceTime = f.t; else if (f.ph === 'grid' || f.ph === 'garage') raceTime = 0; moveHazards(raceTime); // after the finish they stay where the rules left them
    dots.update(dt); marks.update(); saveShared(); st.fx.update(dt, AIR);
    // Slower computers get fewer pixels.
    if (st.tune()) resize(); if (st.frames++ === 1 || baked-- > 0) renderer.shadowMap.needsUpdate = true;
    const many = panes.length > 1; renderer.setScissorTest(many); renderer.getSize(buf); const free = panes.length % 2 && many; world.detail(camera, panes.length > 4 ? 0 : panes.length > 2 ? 1 : 2); if (free && st.frames % 30 === 1) { renderer.setViewport(0, 0, buf.x, buf.y); renderer.setScissor(0, 0, buf.x, buf.y); renderer.setClearColor(night ? 0x14112b : 0x26305c, 1); renderer.clear(); }
    for (const p of panes) { follow(p, f, dt); const x = p.x, y = H - p.y - p.h; renderer.setViewport(x, y, p.w, p.h); if (many) renderer.setScissor(x, y, p.w, p.h); dots.cap.value = p.h * renderer.getPixelRatio() * 0.065; dots.scale.value = p.h * renderer.getPixelRatio() * 0.5 / Math.tan(camera.fov * Math.PI / 360);
      const own = cast[p.k], mine = own.was?.[K.place] || 1, lod = panes.length > 4 ? 0 : panes.length > 2 ? 9 : panes.length > 1 ? 14 : 22; chase.visible = false; gone.clear(); const ended = f.ph === 'over' || !!own.was?.[K.done], ax = own.x - camera.position.x, az = own.z - camera.position.z, al = Math.hypot(ax, az) || 1; storm.material.opacity = (f.things || []).some((q) => q[1] === 3 && Math.hypot(q[2] - own.x, q[4] - own.z) < 1.5) ? 0.35 : 1;
      for (const c of cast) { const d = Math.hypot(c.x - camera.position.x, c.z - camera.position.z), far = Math.max(1, d / 24), top = c.y + 2.95 * SIZE * c.size; const bx = c.x - camera.position.x, bz = c.z - camera.position.z, along = (bx * ax + bz * az) / al, inWay = c !== own && (d < (ended ? 4.8 : 3.8) || (along > 0 && along < al - (ended ? 0 : 0.9) && Math.abs(bx * az - bz * ax) / al < (ended ? 2.3 : 1.25) * c.size)); if (inWay) gone.add(c.i); c.m.visible = !inWay && (c === own || d < lod); c.far.visible = !inWay && !c.m.visible; if (c.tag) { c.tag.visible = c !== own && c.g.visible && d > 5 && d < (panes.length > 4 ? 60 : 130); c.tag.scale.set(3.2 * far, 0.8 * far, 1); c.tag.position.y = top + far * 0.2; }
        if (f.ph === 'race' && !own.was?.[K.done] && c.g.visible && c.was[K.place] === mine - 1 && d > 7) { const q = Math.max(0.9, d / 19); chase.visible = true; chase.position.set(c.x, top + (c.tag ? far * 0.9 : 0.1) + q * (0.4 + Math.abs(Math.sin(st.time * 4)) * 0.25), c.z); chase.scale.setScalar(q); chase.material.color.set(c.color).lerp(col.set('#ffffff'), 0.25); } }
      ghost?.show(f.ghosts?.[p.k], st.time);
      flags?.show(cast, K, gone, st.time, SIZE);
      heads?.show(cast, K, gone, camera, st.time, SIZE);
      veil(gone); renderer.render(scene, camera); words(p, f); }
    const want = f.ph === 'grid' ? note : f.ph === 'garage' ? `Make your kart on your phone · ${clockText(f.left25)}` : '';
    if (want !== shopText) { shopText = want; shop.textContent = want; shop.style.display = want ? '' : 'none'; }
    drawOverlay(f);
  }
  const AIR = { x: 0, y: 0 }, say = (slot, text, color = '#ffd23f') => { for (const p of panes) if (slot == null || slot < 0 || p.k === slot) { const n = p.big.node; n.textContent = text; n.style.color = color; n.classList.remove('go'); void n.offsetWidth; n.classList.add('go'); } }, shake = (slot, a) => { for (const p of panes) if (p.k === slot && p.cam) p.cam.shake = Math.max(p.cam.shake, a); };
  /** slot = the racer it is about. */
  function event(kind, text, slot) {
    const c = cast[slot], p = c && { x: c.x, y: c.y + 1, z: c.z }, wind = c ? { wx: Math.sin(c.dir || 0) * (c.sp || 0) * 18, wz: -Math.cos(c.dir || 0) * (c.sp || 0) * 18 } : {};
    if (kind === 'go') { cast.forEach((q) => dust(q, 8, 2.6)); world.cheer.value = 1; }
    if (!c && kind !== 'over') return;
    if (kind === 'box') dots.burst(22, p, { colors: ['#ff4f6a', '#39b6ff', '#fff06a', '#9d6bff', '#ffffff'], look: 2, speed: 5, rise: 5, g: 9, size: 0.3, life: 0.8, alpha: 1, ...wind });
    if (kind === 'boost') { dots.burst(9, { ...p, y: p.y - 0.4 }, { colors: ['#fff6c8', '#ffb52e', '#ffffff'], look: 1, speed: 4, rise: 2.4, size: 0.5, life: 0.4, alpha: 1, ...wind }); shake(slot, 0.4); }
    if (kind === 'use') dots.burst(10, { ...p, y: p.y + 0.6 }, { colors: ['#ffffff', '#fff06a'], look: 1, speed: 3, rise: 3, size: 0.6, life: 0.4, alpha: 1, ...wind });
    if (kind === 'hit') { c.hurt = 1; dots.burst(26, p, { colors: ['#ffe14d', '#ffffff', '#ff7a3c'], look: 1, speed: 6, rise: 5, g: 8, size: 0.7, life: 0.6, alpha: 1 }); shake(slot, 1.1); }
    if (kind === 'bump') { dots.burst(8, p, { colors: ['#fff6c8', '#ffffff'], look: 1, speed: 4, rise: 2.4, g: 8, size: 0.45, life: 0.35, alpha: 1, ...wind }); shake(slot, 0.55); }
    if (kind === 'double') { dots.burst(26, p, { colors: ['#ff6fa8', '#39e0d8', '#fff06a', '#ffffff'], look: 2, speed: 6, rise: 5, g: 6, size: 0.5, life: 0.8, alpha: 1, ...wind }); say(slot, 'Double trick!', '#ff9ad0'); }
    if (kind === 'flip' || kind === 'twist') { c[kind] = 1; dots.burst(14, p, { colors: ['#fff06a', '#ffffff', '#ff8ad8', '#5fe3ff'], look: 1, speed: 4, rise: 3, size: 0.45, life: 0.5, alpha: 1, ...wind }); }
    if (kind === 'launch') { dots.burst(20, { ...p, y: p.y - 0.6 }, { colors: ['#ffffff', '#ffd23f', '#ff8a2e'], look: 1, speed: 5, rise: 3, size: 0.6, life: 0.5, alpha: 1, ...wind }); say(slot, 'Big jump!'); }
    if (kind === 'land') { c.squash = 1; dust(c, 12, 3); shake(slot, 0.5); }
    if (kind === 'shield') dots.burst(16, p, { colors: ['#bfe9ff', '#ffffff', '#ffc4f6'], look: 1, speed: 4, rise: 3, size: 0.5, life: 0.5, alpha: 1, ...wind });
    if (kind === 'ride') { say(slot, 'Flamingo ride!', '#ff8ac6'); dots.burst(24, p, { colors: ['#ff8ac6', '#ffd3ea', '#ffffff'], look: 2, speed: 5, rise: 5, g: 5, size: 0.35, life: 0.9, alpha: 1, ...wind }); }
    if (kind === 'gum') { say(slot, 'Bubble gum!', '#ff8ac6'); dots.burst(16, p, { colors: ['#ff8ac6', '#ffd3ea'], look: 1, speed: 4, rise: 3, size: 0.6, life: 0.5, alpha: 1 }); }
    if (kind === 'best') { say(slot, 'Best lap!', '#7fe9e4'); paper(p); }
    if (kind === 'out') { say(slot, 'You are tiny now! Keep throwing!', '#7fe9e4'); dots.burst(30, p, { colors: ['#ff6fa8', '#ffd3ea', '#ffffff'], look: 2, speed: 6, rise: 7, g: 7, size: 0.4, life: 1.1, alpha: 1 }); }
    if (kind === 'quack') dots.burst(16, p, { colors: ['#ffd84a', '#ffffff', '#ff8f5a'], look: 2, speed: 5, rise: 5, g: 8, size: 0.3, life: 0.7, alpha: 1, ...wind });
    if (kind === 'last lap') say(slot, 'Last lap!'); if (kind === 'lap' && !/last/i.test(text || '')) world.cheer.value = Math.max(world.cheer.value, 0.6);
    if (kind === 'finish' || kind === 'over') { world.cheer.value = 1.4; if (kind === 'finish') { if (!trial) say(slot, `${NTH[clamp(c.was?.[K.place] || 1, 1, 12)]} place!`); paper(p); } else cast.filter((q) => q.was?.[K.place] <= 3).forEach((q) => paper({ x: q.x, y: q.y + 2, z: q.z })); }
  }
  const paper = (p) => dots.burst(70, { ...p, y: p.y + 2 }, { colors: ['#ff4f6a', '#39b6ff', '#fff06a', '#9d6bff', '#ffffff', '#57f06a'], look: 2, speed: 6, rise: 8, g: 6, drag: 1.3, size: 0.32, life: 2.4, alpha: 1 });
  function resize() { st.resize(); if (panes.length > 3) { renderer.setPixelRatio(renderer.getPixelRatio() * (panes.length > 4 ? 0.8 : 0.88)); } W = canvas.clientWidth || canvas.width || 1280; H = canvas.clientHeight || canvas.height || 720; ui.style.cssText = `left:${canvas.offsetLeft}px;top:${canvas.offsetTop}px;right:auto;bottom:auto;width:${W}px;height:${H}px`; if (getComputedStyle(canvas).position === 'fixed') ui.style.position = 'fixed'; const z = getComputedStyle(canvas).zIndex; if (z !== 'auto') ui.style.zIndex = z; }
  resize(); chase.visible = false; renderer.compile(scene, camera);
  // The drivers are the slow part, so they are made a few at a time on the next frames, with the loading screen still up and its bar moving.
  const cover = document.createElement('div'); cover.className = 'ac-loading'; cover.style.cssText = 'position:fixed;inset:0;z-index:6;display:grid;place-items:center;text-align:center;align-content:center;gap:18px;color:#fffdf3;background:#14112b';
  cover.innerHTML = '<b>Getting the karts ready</b><span class="ac-load-bar"></span><small>Next: make your kart on your phone</small>'; if (next) cover.querySelector('small').textContent = next; document.body.append(cover);
  let warming = false;
  const buildOne = (c) => { c.pending = false; c.m.geometry.dispose(); c.far.geometry.dispose(); c.m.geometry = kartGeometry(c.builtKind, c.builtCol, c.trim, c.avatar || {}); c.far.geometry = coarse(c.m.geometry, FAR); c.m.visible = c.far.visible = true; };
  const step = () => {
    if (shut) { cover.remove(); return; }
    const t0 = performance.now();
    for (const c of cast) { if (!c.pending) continue; buildOne(c); if (performance.now() - t0 > 24) break; }
    if (cast.some((c) => c.pending)) { requestAnimationFrame(step); return; }
    if (!warming) { warming = true; renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); requestAnimationFrame(() => { cover.remove(); }); return; }
  };
  requestAnimationFrame(step);
  // Draw once now, while the loading screen is still up, so the shaders and the shadow picture are ready before the karts first show.
  renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera);
  return { render, event, stage: st, track, resize, dispose() { if (shut) return; shut = true; cover.remove(); ui.remove(); world.dispose(); st.dispose(); } };
}
