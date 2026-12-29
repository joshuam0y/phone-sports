// Draws the playground in front of the park: js/playground.js has its sizes and rules.
import * as THREE from '../vendor/three.module.js';
import { ball as sphere } from './scene-outfit.js';
import { mergeColored, roundedBox } from './scene-util.js';
import { BALL, BLOCKS, COINS, GATE, PADS, PITCH, SLIDE, START, TRAMPOLINES, YARD } from './playground.js';

const FONT = '"Arial Rounded MT Bold","Nunito","Trebuchet MS",system-ui,sans-serif';
const COLORS = ['#ff5a36', '#ff9a2e', '#ffd23f', '#52c95a', '#35b6e8', '#7a6af0', '#ff6fb5'];
const PAD_LOOK = { tag: ['#e8432e', 'TAG'], coins: ['#f0a81c', 'COINS'] };
const MID = (PITCH.z0 + PITCH.z1) / 2;

/** On the painted ground. c: a 2D context in metres. */
export function paintYard(c) {
  const W = YARD.x1 - YARD.x0, D = YARD.z1 - YARD.z0;
  c.fillStyle = '#c9ab7c'; c.beginPath(); c.roundRect(YARD.x0 - 0.3, YARD.z0 - 0.3, W + 0.6, D + 0.6, 2.2); c.fill();
  c.fillStyle = '#83d463'; c.beginPath(); c.roundRect(YARD.x0, YARD.z0, W, D, 2); c.fill();
  c.fillStyle = '#f0dcb4'; c.beginPath(); c.roundRect(-GATE.half + 0.2, 8, GATE.half * 2 - 0.4, 19, 1.4); c.fill();
  // the pitch
  const w = PITCH.x1 - PITCH.x0, d = PITCH.z1 - PITCH.z0;
  for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#4fb350' : '#46a748'; c.fillRect(PITCH.x0 + w * i / 8, PITCH.z0, w / 8 + 0.02, d); }
  c.strokeStyle = '#fffdf3'; c.lineWidth = 0.13; c.strokeRect(PITCH.x0, PITCH.z0, w, d);
  c.beginPath(); c.moveTo(PITCH.x0 + w / 2, PITCH.z0); c.lineTo(PITCH.x0 + w / 2, PITCH.z1); c.stroke();
  c.beginPath(); c.arc(PITCH.x0 + w / 2, MID, 1.7, 0, 7); c.stroke();
  for (const [x, s] of [[PITCH.x0, 1], [PITCH.x1, -1]]) c.strokeRect(Math.min(x, x + s * 2.2), MID - 3.4, 2.2, 6.8);
  // soft sand under the climb
  c.fillStyle = '#f3dfa6'; c.beginPath(); c.roundRect(3, 14, 15.3, 12.4, 1.6); c.fill();
  c.fillStyle = '#e8ce8a'; for (let i = 0; i < 90; i++) { c.beginPath(); c.arc(3.6 + (i * 7.13) % 14, 14.6 + (i * 3.77) % 11.2, 0.05 + (i % 3) * 0.03, 0, 7); c.fill(); }
  const disc = (x, z, r, color, word, size) => {
    c.fillStyle = '#fffdf3'; c.beginPath(); c.arc(x, z, r + 0.16, 0, 7); c.fill(); c.fillStyle = color; c.beginPath(); c.arc(x, z, r, 0, 7); c.fill();
    c.save(); c.translate(x, z); c.scale(0.01, 0.01); c.fillStyle = '#fff'; c.font = `800 ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(word, 0, 4); c.restore();
  };
  for (const p of PADS) disc(p.x, p.z, p.r, ...PAD_LOOK[p.id], 56);
  disc(START.x, START.z, START.r, '#2f9a4e', 'START', 48);
}

export function buildYard(scene, solid) {
  const parts = [], add = (g, c) => parts.push([g, c]), post = (x, z, h, r = 0.07) => new THREE.CylinderGeometry(r, r, h, 8).translate(x, h / 2, z);
  // a low fence, open at the gate
  const rail = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 2)), turn = Math.atan2(-(z1 - z0), x1 - x0);
    for (const y of [0.36, 0.66]) add(new THREE.BoxGeometry(len, 0.09, 0.07).rotateY(turn).translate((x0 + x1) / 2, y, (z0 + z1) / 2), '#fffdf3');
    for (let i = 0; i <= n; i++) add(roundedBox(0.16, 0.86, 0.16, 0.04, 2).translate(x0 + (x1 - x0) * i / n, 0.43, z0 + (z1 - z0) * i / n), '#fffdf3');
  };
  const { x0, x1, z0, z1 } = YARD;
  rail(x0, z0, x0, z1); rail(x1, z0, x1, z1); rail(x0, z0, -GATE.half - 0.2, z0); rail(GATE.half + 0.2, z0, x1, z0);
  // goals
  for (const [x, s, color] of [[PITCH.x0, -1, '#e8432e'], [PITCH.x1, 1, '#2878e0']]) {
    const g = PITCH.goal, back = x + s * PITCH.depth;
    for (const k of [-1, 1]) { add(post(x, MID + k * g, 2, 0.09), color); add(post(back, MID + k * g, 1.2, 0.05), '#dfe7ee'); }
    add(new THREE.CylinderGeometry(0.09, 0.09, g * 2, 8).rotateX(Math.PI / 2).translate(x, 2, MID), color);
    for (let i = 0; i <= 8; i++) add(new THREE.BoxGeometry(0.025, 1.2, 0.025).translate(back, 0.6, MID - g + i * g / 4), '#eef4f8');
    for (let i = 1; i <= 4; i++) add(new THREE.BoxGeometry(0.025, 0.025, g * 2).translate(back, i * 0.3, MID), '#eef4f8');
    for (let i = 0; i <= 8; i++) add(new THREE.BoxGeometry(1.36, 0.025, 0.025).rotateZ(-s * 0.63).translate((x + back) / 2, 1.6, MID - g + i * g / 4), '#eef4f8');
  }
  // the climb: blocks with a bright top, and the tower. A mesh of its own, so that it can fade when it stands in front of somebody.
  const ground = parts.splice(0); solid(ground);
  BLOCKS.forEach((b, i) => {
    const w = b.x1 - b.x0, d = b.z1 - b.z0, x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2, last = i === BLOCKS.length - 1;
    if (last || i === 3) for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) add(new THREE.BoxGeometry(0.24, b.h, 0.24).translate(x + a * (w / 2 - 0.16), b.h / 2, z + c * (d / 2 - 0.16)), '#a86a38');
    else add(roundedBox(w - 0.14, b.h - 0.1, d - 0.14, 0.12, 2).translate(x, (b.h - 0.1) / 2, z), '#fff1d0');
    add(roundedBox(w, 0.3, d, 0.12, 2).translate(x, b.h - 0.15, z), COLORS[i]);
  });
  const t = BLOCKS.at(-1), tx = (t.x0 + t.x1) / 2, tz = (t.z0 + t.z1) / 2;
  for (const k of [-1, 1]) add(post(tx + k * 1.3, t.z0 + 0.2, 2.1, 0.08).translate(0, t.h, 0), '#a86a38');
  add(new THREE.ConeGeometry(2.3, 0.9, 4).rotateY(Math.PI / 4).translate(tx, t.h + 2.5, tz - 0.4), '#e8432e');
  for (const [a, c] of [[-1, 1], [1, 1]]) add(post(tx + a * 1.3, t.z1 - 0.9, 2.1, 0.06).translate(0, t.h, 0), '#a86a38');
  // the slide
  const n = 14, curve = (x) => { const k = (x - SLIDE.x0) / (SLIDE.x1 - SLIDE.x0); return SLIDE.h * k * k * (1.6 - 0.6 * k); };
  for (let i = 0; i < n; i++) {
    const a = SLIDE.x0 + (SLIDE.x1 - SLIDE.x0) * i / n, b = SLIDE.x0 + (SLIDE.x1 - SLIDE.x0) * (i + 1) / n, ya = curve(a), yb = curve(b), len = Math.hypot(b - a, yb - ya) + 0.03, tilt = Math.atan2(yb - ya, b - a), z = (SLIDE.z0 + SLIDE.z1) / 2;
    add(new THREE.BoxGeometry(len, 0.1, SLIDE.z1 - SLIDE.z0).rotateZ(tilt).translate((a + b) / 2, (ya + yb) / 2 - 0.02, z), '#35b6e8');
    for (const s of [SLIDE.z0, SLIDE.z1]) add(new THREE.BoxGeometry(len, 0.3, 0.1).rotateZ(tilt).translate((a + b) / 2, (ya + yb) / 2 + 0.12, s), '#ffd23f');
  }
  add(post(6.2, 16.4, curve(6.2) - 0.1), '#8893a5');
  const climb = solid(parts.splice(0)), solidPaint = climb.material, ghost = solidPaint.clone(); ghost.transparent = true; let fade = 1;
  for (const q of TRAMPOLINES) {
    add(new THREE.TorusGeometry(q.r, 0.17, 8, 30).rotateX(Math.PI / 2).translate(q.x, q.h - 0.04, q.z), '#ff6fb5');
    for (let i = 0; i < 8; i++) add(post(q.x + Math.cos(i * 0.785) * q.r, q.z + Math.sin(i * 0.785) * q.r, q.h, 0.05), '#5b6577');
  }
  solid(parts);
  const mats = TRAMPOLINES.map((q) => { const m = new THREE.Mesh(new THREE.CircleGeometry(q.r - 0.1, 30).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#3a3f66' })); m.position.set(q.x, q.h - 0.02, q.z); m.receiveShadow = true; scene.add(m); m.userData.dip = 0; return m; });

  const bell = new THREE.Group(); bell.position.set(tx, t.h + 1.98, tz - 0.4);
  { const m = new THREE.Mesh(mergeColored([[new THREE.CylinderGeometry(0.12, 0.34, 0.5, 16).translate(0, -0.3, 0), '#ffc928'], [new THREE.CylinderGeometry(0.38, 0.4, 0.08, 16).translate(0, -0.56, 0), '#ffb000'], [sphere(0.09).translate(0, -0.64, 0), '#8a5a1c']], false), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x332200 })); m.castShadow = true; bell.add(m); scene.add(bell); }

  // the ball: white with dark patches
  const patches = [[sphere(BALL), '#ffffff']], ico = new THREE.IcosahedronGeometry(1, 0).attributes.position, seen = new Set();
  for (let i = 0; i < ico.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(ico, i), k = v.toArray().map((q) => q.toFixed(2)).join(); if (seen.has(k)) continue; seen.add(k); const g = new THREE.CircleGeometry(BALL * 0.36, 5); g.lookAt(v); patches.push([g.translate(v.x * BALL * 0.955, v.y * BALL * 0.955, v.z * BALL * 0.955), '#23262f']); }
  const ball = new THREE.Mesh(mergeColored(patches, false), new THREE.MeshLambertMaterial({ vertexColors: true })); ball.castShadow = true; scene.add(ball);

  const coins = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.34, 0.34, 0.09, 20).rotateX(Math.PI / 2), new THREE.MeshPhongMaterial({ color: '#ffc928', emissive: 0x7a4a00, specular: 0xffffff, shininess: 60 }), COINS);
  coins.count = 0; coins.frustumCulled = false; coins.castShadow = true; scene.add(coins);
  const itMark = new THREE.Group(); itMark.visible = false; scene.add(itMark);
  { const m = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.6, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ff2d1a' })); m.name = 'tip'; itMark.add(m, new THREE.Mesh(new THREE.RingGeometry(0.62, 0.86, 30).rotateX(-Math.PI / 2).translate(0, 0.06, 0), new THREE.MeshBasicMaterial({ color: '#ff2d1a', transparent: true, opacity: 0.85, depthWrite: false }))); }

  const o = new THREE.Object3D(), was = new THREE.Vector3(-11, BALL, MID), axis = new THREE.Vector3(); let ring = 0;
  return {
    ring() { ring = 2.2; },
    dip(x, z) { const m = mats.find((q) => Math.hypot(q.position.x - x, q.position.z - z) < 2); if (m) m.userData.dip = 1; },
    update(look, people, time, dt) {
      ring = Math.max(0, ring - dt); bell.rotation.z = Math.sin(time * 16) * 0.5 * Math.min(1, ring);
      for (const m of mats) { m.userData.dip *= Math.exp(-dt * 7); m.position.y = 0.28 - m.userData.dip * 0.2; }
      // Somebody in the corner of the park behind the tower: see through it. Nobody near the playground: it stays out of the way too.
      const hides = people.some((p) => p.z < YARD.z0 && p.z > -5 && p.x > 1), used = people.some((p) => p.z > YARD.z0 && p.x > 2), want = hides ? (used ? 0.4 : 0.14) : 1;
      fade += (want - fade) * (1 - Math.exp(-dt * 7)); const clear = fade > 0.98; climb.material = clear ? solidPaint : ghost; ghost.opacity = fade; climb.castShadow = clear || used; bell.visible = clear || used;
      if (!look) return;
      const [x, y, z] = look.ball, dx = x - was.x, dz = z - was.z, d = Math.hypot(dx, dz);
      if (d > 1e-4 && d < 3) { axis.set(dz / d, 0, -dx / d); ball.rotateOnWorldAxis(axis, d / BALL); }
      was.set(x, y, z); ball.position.copy(was);
      const list = look.round?.coins ?? []; coins.count = Math.min(COINS, list.length);
      for (let i = 0; i < coins.count; i++) { o.position.set(list[i][0], list[i][1] + Math.sin(time * 3 + i) * 0.08, list[i][2]); o.rotation.y = time * 2.6 + i; o.updateMatrix(); coins.setMatrixAt(i, o.matrix); }
      if (coins.count) coins.instanceMatrix.needsUpdate = true;
      const it = look.round?.it && people.find((p) => p.id === look.round.it); itMark.visible = Boolean(it);
      if (it) { itMark.position.set(it.x, it.h, it.z); const tip = itMark.getObjectByName('tip'); tip.position.y = 3.1 + Math.abs(Math.sin(time * 5)) * 0.25; tip.rotation.y = time * 3; }
    },
  };
}
