// Draws the playground in front of the park: js/playground.js has its sizes and rules.
import * as THREE from '../vendor/three.module.js';
import { ball as sphere } from './scene-outfit.js';
import { mergeColored, roundedBox } from './scene-util.js';
import { BALL, BLOCKS, FLOOR, GATE, PIANO, PITCH, SLIDE, SPLASH, START, TRAMPOLINES, YARD } from './playground.js';
import { FONT } from './fonts.js';

const COLORS = ['#ff5a36', '#ff9a2e', '#ffd23f', '#52c95a', '#35b6e8', '#7a6af0', '#ff6fb5'];
const MID = (PITCH.z0 + PITCH.z1) / 2;

/** On the painted ground. c: a 2D context in metres. */
export function paintYard(c) {
  const W = YARD.x1 - YARD.x0, D = YARD.z1 - YARD.z0;
  c.fillStyle = '#ff9dbb'; c.beginPath(); c.roundRect(YARD.x0 - 0.3, YARD.z0 - 0.3, W + 0.6, D + 0.6, 2.2); c.fill();
  c.fillStyle = '#ffdbe2'; c.beginPath(); c.roundRect(YARD.x0, YARD.z0, W, D, 2); c.fill();
  const pad = (x, z, w, d, color, r = 1.4) => { c.fillStyle = '#fffaf4'; c.beginPath(); c.roundRect(x - 0.22, z - 0.22, w + 0.44, d + 0.44, r + 0.2); c.fill(); c.fillStyle = color; c.beginPath(); c.roundRect(x, z, w, d, r); c.fill(); };
  c.fillStyle = '#fffaf4'; c.beginPath(); c.arc(SPLASH.x, SPLASH.z, 6.1, 0, 7); c.fill(); c.fillStyle = '#8edfe0'; c.beginPath(); c.arc(SPLASH.x, SPLASH.z, 5.85, 0, 7); c.fill();
  pad(PIANO.x0 - 0.7, PIANO.z0 - 0.7, PIANO.n * PIANO.w + 1.4, PIANO.d + 1.4, '#c9b2f2'); pad(FLOOR.x0 - 0.5, FLOOR.z0 - 0.5, FLOOR.n * FLOOR.s + 1, FLOOR.m * FLOOR.s + 1, '#6f5bb8', 0.8);
  c.fillStyle = '#fff3e8'; c.beginPath(); c.roundRect(-GATE.half + 0.2, 8, GATE.half * 2 - 0.4, 19, 1.4); c.fill();
  // the pitch, with a light walk all the way round
  c.fillStyle = '#e9b9a4'; c.beginPath(); c.roundRect(PITCH.x0 - 2.35, PITCH.z0 - 1.95, PITCH.x1 - PITCH.x0 + 4.7, PITCH.z1 - PITCH.z0 + 3.9, 3); c.fill(); c.fillStyle = '#fff3e8'; c.beginPath(); c.roundRect(PITCH.x0 - 2.2, PITCH.z0 - 1.8, PITCH.x1 - PITCH.x0 + 4.4, PITCH.z1 - PITCH.z0 + 3.6, 2.9); c.fill();
  const w = PITCH.x1 - PITCH.x0, d = PITCH.z1 - PITCH.z0;
  for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#1fb0bb' : '#1aa2ae'; c.fillRect(PITCH.x0 + w * i / 8, PITCH.z0, w / 8 + 0.02, d); }
  c.strokeStyle = '#fffdf3'; c.lineWidth = 0.13; c.strokeRect(PITCH.x0, PITCH.z0, w, d);
  c.beginPath(); c.moveTo(PITCH.x0 + w / 2, PITCH.z0); c.lineTo(PITCH.x0 + w / 2, PITCH.z1); c.stroke();
  c.beginPath(); c.arc(PITCH.x0 + w / 2, MID, 1.7, 0, 7); c.stroke();
  for (const [x, s] of [[PITCH.x0, 1], [PITCH.x1, -1]]) c.strokeRect(Math.min(x, x + s * 2.2), MID - 2.9, 2.2, 5.8);
  // soft sand under the climb
  pad(12.7, 13.6, 13.7, 13.3, '#ffc2a8', 1.6);
  c.fillStyle = '#ffb096'; for (let i = 0; i < 90; i++) { c.beginPath(); c.arc(13 + (i * 7.13) % 13, 14 + (i * 3.77) % 12.4, 0.05 + (i % 3) * 0.03, 0, 7); c.fill(); }
  const disc = (x, z, r, color, word, size) => {
    c.fillStyle = '#fffdf3'; c.beginPath(); c.arc(x, z, r + 0.16, 0, 7); c.fill(); c.fillStyle = color; c.beginPath(); c.arc(x, z, r, 0, 7); c.fill();
    c.save(); c.translate(x, z); c.scale(0.01, 0.01); c.fillStyle = '#fff'; c.font = `800 ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(word, 0, 4); c.restore();
  };
  disc(START.x, START.z, START.r, '#0f8f96', 'START', 48);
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
  // an arch for the bell, slim, so that it covers no sign behind it
  for (const k of [-1, 1]) add(post(tx + k * 0.8, tz - 0.4, 1.75, 0.07).translate(0, t.h, 0), '#ff6fb5');
  add(new THREE.TorusGeometry(0.8, 0.07, 8, 24, Math.PI).translate(tx, t.h + 1.75, tz - 0.4), '#ff6fb5');
  for (const [a, c] of [[-1, -1], [1, -1], [1, 1]]) add(post(tx + a * 1.38, tz + c * 1.38, 0.8, 0.05).translate(0, t.h, 0), '#39d6d0');
  // the slide
  const n = 14, curve = (x) => { const k = (x - SLIDE.x0) / (SLIDE.x1 - SLIDE.x0); return SLIDE.h * k * k * (1.6 - 0.6 * k); };
  for (let i = 0; i < n; i++) {
    const a = SLIDE.x0 + (SLIDE.x1 - SLIDE.x0) * i / n, b = SLIDE.x0 + (SLIDE.x1 - SLIDE.x0) * (i + 1) / n, ya = curve(a), yb = curve(b), len = Math.hypot(b - a, yb - ya) + 0.03, tilt = Math.atan2(yb - ya, b - a), z = (SLIDE.z0 + SLIDE.z1) / 2;
    add(new THREE.BoxGeometry(len, 0.1, SLIDE.z1 - SLIDE.z0).rotateZ(tilt).translate((a + b) / 2, (ya + yb) / 2 - 0.02, z), '#39d6d0');
    for (const s of [SLIDE.z0, SLIDE.z1]) add(new THREE.BoxGeometry(len, 0.3, 0.1).rotateZ(tilt).translate((a + b) / 2, (ya + yb) / 2 + 0.12, s), '#ff86b4');
  }
  { const x = SLIDE.x0 + (SLIDE.x1 - SLIDE.x0) * 0.64; add(post(x, 16.4, curve(x) - 0.1), '#8893a5'); }
  const climb = solid(parts.splice(0)), solidPaint = climb.material, ghost = solidPaint.clone(); ghost.transparent = true; let fade = 1;
  for (const q of TRAMPOLINES) {
    add(new THREE.TorusGeometry(q.r, 0.17, 8, 30).rotateX(Math.PI / 2).translate(q.x, q.h - 0.04, q.z), '#ff6fb5');
    for (let i = 0; i < 8; i++) add(post(q.x + Math.cos(i * 0.785) * q.r, q.z + Math.sin(i * 0.785) * q.r, q.h, 0.05), '#5b6577');
  }
  solid(parts);
  const mats = TRAMPOLINES.map((q) => { const m = new THREE.Mesh(new THREE.CircleGeometry(q.r - 0.1, 30).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#3a3f66' })); m.position.set(q.x, q.h - 0.02, q.z); m.receiveShadow = true; scene.add(m); m.userData.dip = 0; return m; });

  const bell = new THREE.Group(); bell.position.set(tx, t.h + 2.5, tz - 0.4);
  { const m = new THREE.Mesh(mergeColored([[new THREE.CylinderGeometry(0.12, 0.34, 0.5, 16).translate(0, -0.3, 0), '#ffc928'], [new THREE.CylinderGeometry(0.38, 0.4, 0.08, 16).translate(0, -0.56, 0), '#ffb000'], [sphere(0.09).translate(0, -0.64, 0), '#8a5a1c']], false), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x332200 })); m.castShadow = true; bell.add(m); scene.add(bell); }

  // the ball: white with dark patches
  const patches = [[sphere(BALL), '#ffffff']], ico = new THREE.IcosahedronGeometry(1, 0).attributes.position, seen = new Set();
  for (let i = 0; i < ico.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(ico, i), k = v.toArray().map((q) => q.toFixed(2)).join(); if (seen.has(k)) continue; seen.add(k); const g = new THREE.CircleGeometry(BALL * 0.36, 5); g.lookAt(v); patches.push([g.translate(v.x * BALL * 0.955, v.y * BALL * 0.955, v.z * BALL * 0.955), '#23262f']); }
  const ball = new THREE.Mesh(mergeColored(patches, false), new THREE.MeshLambertMaterial({ vertexColors: true })); ball.castShadow = true; scene.add(ball);


  // the score, on the grass: each half shows how many its side has
  const digits = [-1, 1].map((s) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.position.set((PITCH.x0 + PITCH.x1) / 2 + s * 4.3, 0.025, MID); m.renderOrder = 1; scene.add(m);
    let shown = null; return (n) => { if (n === shown) return; shown = n; const c = cv.getContext('2d'); c.clearRect(0, 0, 128, 128); c.fillStyle = '#fffdf3'; c.font = `900 ${n > 99 ? 62 : n > 9 ? 88 : 112}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), 64, 70); map.needsUpdate = true; };
  });
  // the floor to paint and the piano to walk on
  const o = new THREE.Object3D(), shade = new THREE.Color(), blank = new THREE.Color('#efe6ff'), white = new THREE.Color('#ffffff');
  const slabs = (n, geo, at) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ emissive: 0xffffff, emissiveIntensity: 0.06 }), n); m.receiveShadow = true; m.frustumCulled = false; for (let i = 0; i < n; i++) { o.position.set(...at(i)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, blank); } scene.add(m); return m; };
  const floor = slabs(FLOOR.n * FLOOR.m, roundedBox(FLOOR.s - 0.1, 0.06, FLOOR.s - 0.1, 0.03, 2), (i) => [FLOOR.x0 + (i % FLOOR.n + 0.5) * FLOOR.s, 0.02, FLOOR.z0 + (Math.floor(i / FLOOR.n) + 0.5) * FLOOR.s]);
  const keys = slabs(PIANO.n, roundedBox(PIANO.w - 0.08, 0.08, PIANO.d, 0.03, 2), (i) => [PIANO.x0 + (i + 0.5) * PIANO.w, 0.03, PIANO.z0 + PIANO.d / 2]);
  solid([1, 2, 4, 5, 6].map((i) => [roundedBox(0.56, 0.1, PIANO.d * 0.56, 0.04, 2).translate(PIANO.x0 + i * PIANO.w, 0.06, PIANO.z0 + PIANO.d * 0.28), '#3b2466']), false);

  const was = new THREE.Vector3((PITCH.x0 + PITCH.x1) / 2, BALL, MID), axis = new THREE.Vector3(); let ring = 0;
  return {
    ring() { ring = 2.2; },
    dip(x, z) { const m = mats.find((q) => Math.hypot(q.position.x - x, q.position.z - z) < 2); if (m) m.userData.dip = 1; },
    update(look, people, time, dt) {
      ring = Math.max(0, ring - dt); bell.rotation.z = Math.sin(time * 16) * 0.5 * Math.min(1, ring);
      for (const m of mats) { m.userData.dip *= Math.exp(-dt * 7); m.position.y = 0.28 - m.userData.dip * 0.2; }
      // Somebody in the corner of the park behind the tower: see through it. Nobody near the playground: it stays out of the way too.
      const hides = people.some((p) => p.z < YARD.z0 && p.z > -9 && p.x > 6), used = people.some((p) => p.z > YARD.z0 && p.x > 2), want = hides ? (used ? 0.4 : 0) : 1;
      fade += (want - fade) * (1 - Math.exp(-dt * 7)); const clear = fade > 0.98; climb.material = clear ? solidPaint : ghost; ghost.opacity = fade; climb.visible = fade > 0.02; climb.castShadow = clear || used; bell.visible = clear || used;
      if (!look) return;
      digits[0](look.score[1]); digits[1](look.score[0]);
      const colorOf = (id) => people.find((p) => p.id === id)?.color;
      for (let i = 0; i < floor.count; i++) { const c = look.tiles?.[i] && colorOf(look.tiles[i]); floor.setColorAt(i, c ? shade.set(c) : blank); }
      for (let i = 0; i < keys.count; i++) keys.setColorAt(i, look.keys?.includes(i) ? shade.set(COLORS[i % COLORS.length]) : white);
      floor.instanceColor.needsUpdate = keys.instanceColor.needsUpdate = true;
      const [x, y, z] = look.ball, dx = x - was.x, dz = z - was.z, d = Math.hypot(dx, dz);
      if (d > 1e-4 && d < 3) { axis.set(dz / d, 0, -dx / d); ball.rotateOnWorldAxis(axis, d / BALL); }
      was.set(x, y, z); ball.position.copy(was);
    },
  };
}
