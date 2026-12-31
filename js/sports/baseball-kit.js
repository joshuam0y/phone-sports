// Drawing helpers shared by the baseball and bowling screens: renderer, crowd, signs, trails and character poses.
import * as THREE from '../../vendor/three.module.js';
import { createCharacter } from '../scene-character.js';
import { createSportQuality } from '../quality.js';
import { clamp, lerp, smooth, damp, roundedBox, mergeColored, disposeTree, rng, warmUp } from '../scene-util.js';
import { Particles } from '../scene-fx.js';
import { randomAvatar } from '../avatar.js';
import { playout } from '../playout.js';
import { keep } from '../look.js';
export { THREE, createCharacter, clamp, lerp, smooth, damp, roundedBox, mergeColored, rng, randomAvatar };

export const at = (geo, x, y, z, rx = 0, ry = 0, rz = 0) => {
  if (rx) geo.rotateX(rx); if (ry) geo.rotateY(ry); if (rz) geo.rotateZ(rz);
  return geo.translate(x, y, z);
};
export const box = (w, h, d, x = 0, y = 0, z = 0, ry = 0) => at(new THREE.BoxGeometry(w, h, d), x, y, z, 0, ry);
export const cyl = (a, b, h, x = 0, y = 0, z = 0, n = 20) => at(new THREE.CylinderGeometry(a, b, h, n), x, y, z);

const MAX_PIXELS = 1600 * 1000;
export class Stage {
  constructor(canvas, { fov = 45, far = 700, sky = 0xffd0de, exposure = 1 } = {}) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap; this.renderer.shadowMap.autoUpdate = false;
    this.renderer.toneMappingExposure = exposure;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(sky);
    this.camera = new THREE.PerspectiveCamera(fov, 1, 0.2, far); this.fov = fov;
    this.eye = new THREE.Vector3(0, 2, 5); this.look = new THREE.Vector3(0, 1, -5); this.shake = 0; this.time = 0;
    this.quality = 1; this.tuner = createSportQuality(); this.frames = 0;
    this.fx = new Particles(this.scene);
    this.paint = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.resize();
    warmUp(this.renderer, this.scene, this.camera); // once the game has put everything in
  }
  /** Merge [geometry, colour] pairs into one mesh. */
  solid(parts, { cast = true, receive = true, flat = false, material = this.paint, parent = this.scene } = {}) {
    const m = new THREE.Mesh(mergeColored(parts, flat), material); m.castShadow = cast; m.receiveShadow = receive; parent.add(m); return m;
  }
  /** Flat paint on the ground, drawn in order so that layers never flicker. */
  decal(geo, color, order, parent = this.scene) {
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -order, polygonOffsetUnits: -order * 4 }));
    m.renderOrder = order - 50; m.receiveShadow = true; m.position.y = 0.004 * order; parent.add(m); return m;
  }
  light({ sky = 0xffffff, ground = 0x9fb58a, ambient = 1.7, sun = 0xfff1d6, power = 2.2, from = [-20, 40, 20], area = 26, map = 2048 }) {
    this.scene.add(this.hemi = new THREE.HemisphereLight(sky, ground, ambient));
    const s = this.sun = new THREE.DirectionalLight(sun, power); s.position.set(...from); this.sunFrom = new THREE.Vector3(...from);
    s.castShadow = true; s.shadow.mapSize.set(map, map); s.shadow.bias = -0.0006; s.shadow.normalBias = 0.03;
    Object.assign(s.shadow.camera, { left: -area, right: area, top: area, bottom: -area, near: 1, far: 160 });
    this.scene.add(s, s.target); return s;
  }
  shadowAt(x, z) { this.sun.target.position.set(x, 0, z); this.sun.position.copy(this.sunFrom).add(this.sun.target.position); }
  /** Glide the camera; rate 0 cuts. */
  shot(eye, look, rate, dt, fov = this.fov) {
    const k = rate ? damp(rate, dt) : 1;
    this.eye.lerp(TMP.set(...eye), k); this.look.lerp(TMP.set(...look), k);
    this.zoom = lerp(this.zoom ?? fov, fov, k);
  }
  render(dt) {
    this.time += dt; this.fx.update(dt, WIND);
    this.shake = Math.max(0, this.shake - dt * 1.6);
    const s = this.shake * this.shake * 0.12, t = this.time * 40;
    this.camera.position.copy(this.eye).add(TMP.set(Math.sin(t) * s, Math.sin(t * 1.3 + 1) * s, 0));
    this.camera.lookAt(this.look);
    const fov = (this.zoom ?? this.fov) * (this.camera.aspect < 1.2 ? 1.25 : 1);
    if (Math.abs(this.camera.fov - fov) > 0.01) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
    if (this.tune()) this.resize();
    if (this.frames++ % 2 === 0) this.renderer.shadowMap.needsUpdate = true; // every second frame is enough
    this.renderer.render(this.scene, this.camera);
  }
  /** Shared with scenes that draw several panes themselves. */
  tune() {
    if (!this.tuner.tick()) return false;
    this.quality = this.tuner.value;
    return true;
  }
  resize() {
    const w = this.canvas.clientWidth || this.canvas.width || 1280, h = this.canvas.clientHeight || this.canvas.height || 720;
    // Never more than MAX_PIXELS, and fewer when the computer cannot keep up.
    this.renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (w * h))) * this.quality);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  dispose() {
    if (this.dead) return; this.dead = true;
    this.sun?.shadow.dispose?.(); this.sun?.dispose?.();
    disposeTree(this.scene); this.renderer.dispose();
  }
}
const soft = roundedBox;
const TMP = new THREE.Vector3(), WIND = { x: 0, y: 0 };

/** A sign with text drawn on a canvas; draw(ctx, w, h) runs only when the key changes. */
export function sign(stage, w, h, px, draw, { emissive = true } = {}) {
  const canvas = document.createElement('canvas'); canvas.width = px; canvas.height = Math.round(px * h / w);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8;
  const material = emissive ? new THREE.MeshBasicMaterial({ map: texture }) : new THREE.MeshLambertMaterial({ map: texture });
  material.userData.textures = [texture];
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  let last = null;
  mesh.userData.set = (key) => {
    if (key === last) return; last = key;
    const c = canvas.getContext('2d'); c.save(); c.clearRect(0, 0, canvas.width, canvas.height); draw(c, canvas.width, canvas.height); c.restore(); texture.needsUpdate = true;
  };
  stage.scene.add(mesh); return mesh;
}
export { FONT } from '../fonts.js';
import { FONT } from '../fonts.js';
export function text(c, value, x, y, size, color, align = 'center', max) {
  c.font = `800 ${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = color; c.fillText(value, x, y, max);
}

/** Toy spectators on given seats [x, y, z, facing]. Eight groups hop at different moments, so it costs little. */
export class Crowd {
  constructor(stage, seats, seed = 1, shirts = ['#ff7a59', '#ffd23f', '#4cc9b0', '#5b8def', '#f58fc0', '#fff6e3', '#9b6ae0', '#ff9f43']) {
    const full = seats.length > 250, // a full stadium sits far away: rounder heads would cost a lot and nobody would see them
      ball = (r, y, z = 0, a = 10, b = 8) => new THREE.SphereGeometry(r, a, b).translate(0, y, z), arm = (s, y, lean, long) => new THREE.CapsuleGeometry(0.075, long, full ? 1 : 2, full ? 4 : 7).rotateZ(-s * lean).translate(s * 0.34, y, 0.04);
    const r = rng(seed), G = 8, skins = ['#ffdfc4', '#f0c08d', '#d99e6a', '#b97a4b', '#8d5524', '#5c3a21'], hairs = ['#1d1a1a', '#4e2f1c', '#8a5a2b', '#d9b45b', '#b3402a', '#e8432e', '#2878e0', '#fff6e3'];
    const skin = keep(new THREE.MeshLambertMaterial({ vertexColors: true })); this.groups = []; this.level = 0; this.time = 0;
    const lists = Array.from({ length: G }, () => []); seats.forEach((s) => lists[Math.floor(r() * G)].push(s));
    const body = mergeColored([[new THREE.CapsuleGeometry(0.25, 0.22, full ? 2 : 4, full ? 7 : 10).scale(1.05, 1, 0.82).translate(0, 0.5, 0), '#fff'], [arm(-1, 0.6, 0.22, 0.26), '#fff'], [arm(1, 0.6, 0.22, 0.26), '#fff']], false);
    const up = mergeColored([[new THREE.CapsuleGeometry(0.25, 0.22, full ? 2 : 4, full ? 7 : 10).scale(1.05, 1, 0.82).translate(0, 0.5, 0), '#fff'], [arm(-1, 0.98, -0.35, 0.34), '#fff'], [arm(1, 0.98, -0.35, 0.34), '#fff']], false);
    const head = mergeColored([[ball(0.25, 1.08, 0, full ? 8 : 12, full ? 6 : 9), '#fff'], ...[-0.085, 0.085].map((x) => [new THREE.SphereGeometry(0.034, full ? 4 : 6, full ? 2 : 5).scale(1, 1.4, 0.5).translate(x, 1.1, 0.238), '#222'])], false);
    const hair = mergeColored([[new THREE.SphereGeometry(0.275, full ? 8 : 12, full ? 4 : 6, 0, Math.PI * 2, 0, 1.45).rotateX(-0.42).translate(0, 1.1, -0.012), '#fff']], false);
    const o = new THREE.Object3D(), c = new THREE.Color(), pick = (a) => a[Math.floor(r() * a.length)];
    lists.forEach((list, g) => {
      if (!list.length) return;
      const group = new THREE.Group(), part = (geo, colors) => { const m = new THREE.InstancedMesh(geo, skin, list.length); list.forEach((_, i) => m.setColorAt(i, c.set(pick(colors)))); m.frustumCulled = false; group.add(m); return m; };
      const meshes = [part(body, shirts), part(up, shirts), part(head, skins), part(hair, hairs)];
      meshes[1].instanceColor.array.set(meshes[0].instanceColor.array);
      list.forEach(([x, y, z, a], i) => { o.position.set(x, y, z); o.rotation.y = a + (r() - 0.5) * 0.4; o.scale.setScalar(0.92 + r() * 0.2); o.updateMatrix(); for (const m of meshes) m.setMatrixAt(i, o.matrix); });
      stage.scene.add(group); this.groups.push({ group, down: meshes[0], up: meshes[1], phase: g * 0.8 });
    });
  }
  cheer(v = 1) { this.level = Math.max(this.level, v); }
  update(dt) {
    this.time += dt; this.level = Math.max(0, this.level - dt * 0.33);
    for (const g of this.groups) {
      const hop = Math.abs(Math.sin(this.time * 7 + g.phase)) * Math.min(1, this.level * 1.5) * 0.36;
      g.group.position.y = hop + Math.sin(this.time * 1.5 + g.phase) * 0.012;
      const hands = this.level > 0.25 && (g.phase * 10 % 3 < 2 || this.level > 0.7); g.up.visible = hands; g.down.visible = !hands;
    }
  }
}

/** Fading ribbon behind a ball. */
export class Trail {
  constructor(stage, color = '#fff6c8', n = 26) {
    this.n = n; this.stage = stage; this.pts = [];
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('alpha', new THREE.BufferAttribute(new Float32Array(n * 2), 1));
    const idx = []; for (let i = 0; i < n - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(color) } },
      vertexShader: 'attribute float alpha; varying float a; void main(){ a=alpha; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; varying float a; void main(){ gl_FragColor=vec4(c,a); }' }));
    this.mesh.frustumCulled = false; stage.scene.add(this.mesh);
  }
  clear() { this.pts.length = 0; this.mesh.visible = false; }
  push(p, width) {
    const last = this.pts[0]; if (last && last.distanceToSquared(p) > 60) this.pts.length = 0;
    this.pts.unshift(p.clone()); if (this.pts.length > this.n) this.pts.pop();
    const pos = this.mesh.geometry.attributes.position, al = this.mesh.geometry.attributes.alpha, side = new THREE.Vector3(), view = new THREE.Vector3();
    for (let i = 0; i < this.n; i++) {
      const a = this.pts[Math.min(i, this.pts.length - 1)], b = this.pts[Math.min(i + 1, this.pts.length - 1)];
      side.subVectors(a, b).cross(view.subVectors(a, this.stage.eye)); if (side.lengthSq() < 1e-9) side.set(1, 0, 0);
      side.normalize().multiplyScalar(width * (1 - i / this.n));
      pos.setXYZ(i * 2, a.x + side.x, a.y + side.y, a.z + side.z); pos.setXYZ(i * 2 + 1, a.x - side.x, a.y - side.y, a.z - side.z);
      al.setX(i * 2, 0.6 * (1 - i / this.n) ** 1.5); al.setX(i * 2 + 1, 0.6 * (1 - i / this.n) ** 1.5);
    }
    pos.needsUpdate = al.needsUpdate = true; this.mesh.visible = this.pts.length > 2;
  }
}

const HIP = 0.74;
/**
 * Pose a character. Local axes: +z is forward; the right hand is on the -x side.
 * right, left = hand positions; lean (forward), turn, tip = upper body; legs = [[forward, out], [forward, out]] for right and left; lift = jump height.
 */
export function pose(ch, { right = [-0.42, 0.62, 0.1], left = [0.42, 0.62, 0.1], lean = 0, turn = 0, tip = 0, legs = [[0, -0.03], [0, 0.03]], head = [0, 0], lift = 0, drop = null }) {
  if (!ch.arms?.[1]?.pos || !ch.limb || !ch.m?.legs) return; // unknown character build: keep its own pose
  if (ch.club) ch.club.visible = false;
  const low = Math.max(...legs.map(([a, b]) => Math.cos(a) * Math.cos(b)));
  ch.body.position.y = lift - (drop ?? HIP * (1 - low)) * (ch.size || 1);
  ch.upper.position.set(0, HIP, 0); ch.upper.rotation.set(lean, turn, tip); ch.head.rotation.set(head[0], head[1], 0);
  ch.m.legs.forEach((l, i) => l.rotation.set(-legs[i][0], 0, legs[i][1]));
  ch.arms.forEach((a) => { a.pos.set(...(a.s < 0 ? right : left)); ch.limb(a, a.s * 0.8, -0.6, -0.5); });
}
/** The same pose for somebody who uses the other hand. */
export function flip({ right, left, turn = 0, tip = 0, legs, head, ...rest }) {
  const x = (p) => p && [-p[0], p[1], p[2]];
  return { ...rest, ...(left && { right: x(left) }), ...(right && { left: x(right) }), turn: -turn, tip: -tip,
    ...(legs && { legs: [[legs[1][0], -legs[1][1]], [legs[0][0], -legs[0][1]]] }), ...(head && { head: [head[0], -head[1]] }) };
}
export function runPose(ch, t, speed = 1) {
  const s = Math.sin(t * 13 * speed), c = Math.abs(Math.cos(t * 13 * speed));
  pose(ch, { lean: 0.2, turn: s * 0.18, legs: [[s * 0.85, -0.02], [-s * 0.85, 0.02]], lift: c * 0.09, drop: 0,
    right: [-0.38, 0.95 + s * 0.12, -s * 0.36 + 0.12], left: [0.38, 0.95 - s * 0.12, s * 0.36 + 0.12], head: [-0.15, 0] });
}
export const teamAvatar = (seed, color) => ({ ...randomAvatar(rng(seed * 7919 + 13)), shirt: color, hat: 'cap', pants: '#f5f5ee' });

/** Interpolates two snapshots for a watching screen. `lists` are keys with rows matched by their first number. */
export function blend(a, b, u, plain, lists, whole = false) {
  if (!a || a.ph !== b.ph) return b;
  const mix = (x, y) => (typeof x === 'number' && typeof y === 'number' ? (whole && Number.isInteger(x) && Number.isInteger(y) ? y : x + (y - x) * u) : Array.isArray(x) && Array.isArray(y) && x.length === y.length ? y.map((v, i) => mix(x[i], v)) : y);
  const out = { ...b };
  for (const k of plain) if (b[k] != null && a[k] != null) out[k] = mix(a[k], b[k]);
  for (const k of lists) if (b[k] && a[k]) out[k] = b[k].map((row) => { const o = a[k].find((q) => q[0] === row[0]); return o ? [row[0], ...mix(o.slice(1), row.slice(1))] : row; });
  return out;
}
/** Shared watcher clock: shows every snapshot at its own moment, a little late (js/playout.js). An older host does not say when
 * it made them; then the last two are played as they come. */
const ROLL = 250; // ms
/** `b`, a little later: the first numbers of every row go on as they did from `a` to `b`. most: what they can change between two pictures; more is a jump. */
function rollOn(a, b, u, { key, most }) {
  return { ...b, [key]: b[key].map((row, n) => {
    const o = a[key]?.[n]; if (!o) return row;
    return row.map((v, i) => { const m = most[i], d = v - o[i]; return m && Math.abs(d) < m ? v + d * u : v; });
  }) };
}
export class Mirror {
  /** whole: places, laps and other counts jump from one to the next instead of being 3.5 for a moment. */
  constructor(plain, lists, whole, roll = null) { this.roll = roll; this.keys = [plain, lists, whole]; this.a = this.b = null; this.at = 0; this.gap = 0.05; this.list = []; this.was = null; }
  push(s) {
    const at = playout.stamp;
    if (at !== null) {
      if (this.list.length && at <= this.list.at(-1).at) return;
      this.list.push({ at, s }); if (this.list.length > 40) this.list.shift();
      return;
    }
    this.a = this.now() || s; this.b = s; if (this.at) this.gap = clamp(lerp(this.gap, this.at, 0.2), 0.03, 0.2); this.at = 0;
  }
  tick(dt) { this.at += dt; }
  now() {
    const list = this.list, t = playout.time ?? -Infinity;
    if (list.length) {
      while (list.length > 1 && list[1].at <= t) this.was = list.shift();
      const [a, b] = list, w = this.was;
      // Nothing came for a moment (Wi-Fi): karts roll on the way they went instead of standing still.
      if (!b && this.roll && w && t > a.at && a.at - w.at < 200 && w.s.ph === a.s.ph) return rollOn(w.s, a.s, Math.min(t - a.at, ROLL) / (a.at - w.at), this.roll);
      return !b || t <= a.at || b.at - a.at > 500 ? a.s : blend(a.s, b.s, (t - a.at) / (b.at - a.at), ...this.keys);
    }
    return this.b && blend(this.a, this.b, clamp(this.at / (this.gap * 1.1), 0, 1), ...this.keys);
  }
}
