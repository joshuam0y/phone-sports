// The harmless things people throw while they wait: confetti, tomatoes and rubber ducks, in the scene of any sport.
// Only decoration: it knows nothing of the rules, casts no shadows and lands where the sport says there is room.
import * as THREE from '../vendor/three.module.js';
import { mergeColored, rng, smooth } from './scene-util.js';

const MOST = 12, BITS = 26, FLY = 0.75; // things of one kind at a time, pieces of paper for each throw, seconds in the air
const STAY = 2.6, PAPER = ['#ff5a36', '#ffd23f', '#2878e0', '#4fb553', '#8a44cf', '#ff7fae', '#fffdf3'];
const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 14, 10).scale(sx, sy, sz).translate(x, y, z);

const duck = () => mergeColored([[ball(0.3, 0, 0.24, 0, 1, 0.78, 1.2), '#ffd21f'], [ball(0.2, 0, 0.58, 0.2), '#ffd21f'], [new THREE.ConeGeometry(0.13, 0.2, 10).rotateX(-0.9).translate(0, 0.42, -0.36), '#ffd21f'],
  [ball(0.1, 0, 0.54, 0.41, 1.1, 0.45, 1), '#ff8a1f'], [ball(0.035, 0.1, 0.65, 0.35), '#1b1b22'], [ball(0.035, -0.1, 0.65, 0.35), '#1b1b22'], [ball(0.17, 0.25, 0.28, -0.03, 0.4, 0.7, 1.1), '#f5b800'], [ball(0.17, -0.25, 0.28, -0.03, 0.4, 0.7, 1.1), '#f5b800']], false);
const tomato = () => mergeColored([[ball(0.27, 0, 0.24, 0, 1, 0.86, 1), '#e8341f'], [new THREE.ConeGeometry(0.17, 0.06, 5).translate(0, 0.48, 0), '#3f9a3a'], [new THREE.CylinderGeometry(0.02, 0.03, 0.12, 6).translate(0, 0.54, 0), '#2f7a2c']], false);
function splat() {
  const s = new THREE.Shape(), n = 40;
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, q = 0.42 + 0.16 * Math.sin(a * 5) + 0.07 * Math.sin(a * 11 + 1); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
  return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2);
}

/** size: 1 for a tennis court. add({kind, from, to, seed}): from and to are [x, y, z]. wall: `to` is on a wall that looks along +z. landed(kind): for its sound. */
export function createThrows(scene, { size = 1, wall = false, landed = () => {} } = {}) {
  const group = new THREE.Group(), o = new THREE.Object3D(), color = new THREE.Color();
  const make = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; group.add(m); return m; };
  const mesh = {
    duck: make(duck(), new THREE.MeshLambertMaterial({ vertexColors: true }), MOST), tomato: make(tomato(), new THREE.MeshLambertMaterial({ vertexColors: true }), MOST),
    splat: make(splat(), new THREE.MeshBasicMaterial({ color: '#d92c18', transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }), MOST),
    paper: make(new THREE.PlaneGeometry(0.15, 0.1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), MOST * BITS),
  };
  for (let i = 0; i < MOST * BITS; i++) mesh.paper.setColorAt(i, color.set(PAPER[i % PAPER.length]));
  scene.add(group);
  let list = [];

  function put(m, x, y, z, scale, turn = [0, 0, 0], squash = 1) {
    if (m.count >= m.instanceMatrix.count) return;
    o.position.set(x, y, z); o.rotation.set(...turn); o.scale.set(scale / Math.sqrt(squash), scale * squash, scale / Math.sqrt(squash)); o.updateMatrix();
    m.setMatrixAt(m.count++, o.matrix);
  }
  function draw(a) {
    const u = Math.min(1, a.age / FLY), [x0, y0, z0] = a.from, [x1, y1, z1] = a.to, up = a.kind === 'confetti' ? 1.7 * size : 0;
    const x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u, y = y0 + (y1 + up - y0) * u + 4 * u * (1 - u) * 1.7 * size, rest = a.age - FLY;
    if (a.kind === 'confetti') {
      if (u < 1) return put(mesh.paper, x, y, z, size * 2.2, [a.age * 9, a.age * 7, 0]);
      for (const b of a.bits) { // pops, then sails down
        const k = (1 - Math.exp(-3.2 * rest)) / 3.2, ground = wall ? 0 : y1, h = Math.max(ground + 0.02, y1 + up + (b.vy * k - 0.55 * Math.max(0, rest - 0.25)) * size), low = h <= ground + 0.021;
        put(mesh.paper, x1 + (b.vx * k + (low ? 0 : Math.sin(rest * 3 + b.p) * 0.08)) * size, h, z1 + b.vz * k * size, size * b.s * smooth(STAY + 0.6, STAY, rest), low ? [Math.PI / 2, 0, b.p] : [rest * b.w + b.p, rest * 4 + b.p, b.p]);
      }
      return undefined;
    }
    const fade = smooth(STAY, STAY - 0.35, rest);
    if (a.kind === 'tomato') {
      if (u < 1) return put(mesh.tomato, x, y, z, size, [a.age * 8, 0, a.age * 5]);
      if (wall) return put(mesh.splat, x1, y1 - 0.12 * size * rest, z1, size * smooth(-0.05, 0.12, rest) * fade * 1.25, [Math.PI / 2, a.turn, 0]);
      return put(mesh.splat, x1, y1 + 0.025, z1, size * smooth(-0.05, 0.12, rest) * fade * 1.25, [0, a.turn, 0]);
    }
    if (u < 1) return put(mesh.duck, x, y, z, size, [a.age * -7, a.turn, 0]);
    if (wall) return put(mesh.duck, x1, y1 + (1.2 * rest - 4.5 * rest * rest) * size * 1.6, z1 + rest * 0.9 * size, size, [rest * 6, a.turn, 0]); // bounces off and falls
    const hop = Math.abs(Math.sin(rest * 7)) * 0.55 * Math.exp(-3.4 * rest) * size, squash = 1 - 0.35 * Math.exp(-7 * rest) * Math.cos(rest * 24);
    return put(mesh.duck, x1, y1 + hop, z1, size * fade, [0, a.turn + rest * 0.8, 0], squash);
  }

  return {
    add({ kind, from, to, seed = 1 }) {
      if (list.filter((a) => a.kind === kind).length >= MOST) list.splice(list.findIndex((a) => a.kind === kind), 1);
      const r = rng(Math.floor(seed * 1e6) + 7);
      list.push({ kind, from, to, age: 0, down: false, turn: r() * 6.3, bits: kind === 'confetti' ? Array.from({ length: BITS }, () => { const a = r() * 6.3, q = 0.6 + r() * 2.6; return { vx: Math.cos(a) * q, vz: Math.sin(a) * q, vy: 0.6 + r() * 3, p: r() * 6.3, w: 3 + r() * 6, s: 0.7 + r() * 0.6 }; }) : null });
    },
    update(dt) {
      if (!list.length && !mesh.duck.count && !mesh.splat.count && !mesh.paper.count && !mesh.tomato.count) return;
      for (const m of Object.values(mesh)) m.count = 0;
      for (const a of list) { a.age += dt; if (!a.down && a.age >= FLY) { a.down = true; landed(a.kind); } draw(a); }
      list = list.filter((a) => a.age < FLY + STAY + 0.6);
      for (const m of Object.values(mesh)) m.instanceMatrix.needsUpdate = true;
    },
    get count() { return list.length; },
    dispose() { for (const m of Object.values(mesh)) { m.geometry.dispose(); m.material.dispose(); m.dispose(); } group.removeFromParent(); },
  };
}
