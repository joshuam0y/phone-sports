// One small set piece per sport for the plaza. A sport without an entry here gets the trophy, so new sports always show up.
// Piece space: metres, +z points at the fountain, players stop at 0,0, props stand around z = -1.9 (js/plaza.js keeps people off them).
import * as THREE from '../vendor/three.module.js';
import { at, ball } from './scene-outfit.js';
import { roundedBox } from './scene-util.js';
import { PINS } from './plaza-drills.js';

const box = (w, h, d, x = 0, y = 0, z = 0, ry = 0) => at(new THREE.BoxGeometry(w, h, d), x, y, z, 0, ry);
const rod = (r, h, x, y, z, rx = 0, rz = 0) => at(new THREE.CylinderGeometry(r, r, h, 10), x, y, z, rx, 0, rz);
const disc = (r, h, x, y, z) => at(new THREE.CylinderGeometry(r, r, h, 26).rotateX(Math.PI / 2), x, y, z);
const WHITE = '#fffdf3', WOOD = '#b9793f';

function net(add, w, h, z, top = WHITE, cord = '#e9f1f5') {
  for (const s of [-1, 1]) add(rod(0.05, h + 0.08, s * w / 2, (h + 0.08) / 2, z), '#5b6577');
  add(box(w, 0.08, 0.04, 0, h - 0.02, z), top);
  for (let y = 0.12; y < h - 0.08; y += 0.13) add(box(w, 0.018, 0.018, 0, y, z), cord);
  for (let x = -w / 2 + 0.14; x < w / 2; x += 0.16) add(box(0.018, h - 0.06, 0.018, x, (h - 0.04) / 2, z), cord);
}
const rect = (c, x, z, w, d, color) => { c.fillStyle = color; c.fillRect(x - w / 2, z - d / 2, w, d); };
const lines = (c, w, d, color = WHITE) => { c.strokeStyle = color; c.lineWidth = 0.09; c.strokeRect(-w / 2, -d / 2, w, d); };
const line = (c, x1, z1, x2, z2, color = WHITE, width = 0.09) => { c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.moveTo(x1, z1); c.lineTo(x2, z2); c.stroke(); };
const circle = (c, x, z, r, color) => { c.fillStyle = color; c.beginPath(); c.arc(x, z, r, 0, 7); c.fill(); };

function pin(add, x, z, k = 1) {
  const prof = [[0.001, 0], [0.09, 0], [0.16, 0.25], [0.15, 0.4], [0.07, 0.6], [0.09, 0.78], [0.05, 0.9], [0.001, 0.92]].map(([a, b]) => new THREE.Vector2(a * k, b * k));
  add(new THREE.LatheGeometry(prof, 12).translate(x, 0, z), WHITE); add(at(new THREE.CylinderGeometry(0.083 * k, 0.083 * k, 0.05 * k, 12), x, 0.62 * k, z), '#ff5a36');
}

/** The bowling pins stand apart in the park, so practice can knock them down. */
export const buildBowlingPins = (add) => { for (const [x, z] of PINS) pin(add, x, z); };

/** id -> {paint(ctx): on the ground, build(add, colour): props} */
export const PIECES = {
  golf: {
    paint(c) { c.save(); c.scale(1.25, 1); circle(c, 0, -0.4, 2.15, '#58b947'); circle(c, 0, -0.4, 1.95, '#8be06a'); c.restore(); circle(c, 1.75, 0.95, 0.75, '#f2dc9b'); circle(c, 0, -1.9, 0.17, '#12321f'); circle(c, -0.9, 0.2, 0.09, '#ffffff'); },
    build(add) { add(rod(0.045, 2.9, 0, 1.45, -1.9), WHITE); add(at(new THREE.ConeGeometry(0.42, 1.05, 3).rotateZ(-Math.PI / 2).scale(1, 1, 0.08), 0.52, 2.5, -1.9), '#ff5a36'); add(ball(0.17, 1, 1, 1).translate(-1.2, 0.17, -1.5), '#ffffff'); },
  },
  tennis: {
    paint(c) { rect(c, 0, -0.3, 4.6, 5.2, '#2f7fb8'); c.save(); c.translate(0, -0.3); lines(c, 3.9, 4.5); line(c, -1.45, -2.25, -1.45, 2.25); line(c, 1.45, -2.25, 1.45, 2.25); line(c, 0, -1.6, 0, 1.2); line(c, -1.45, 1.2, 1.45, 1.2); c.restore(); },
    build(add) { net(add, 4, 0.85, -1.7); add(ball(0.42).translate(1.35, 0.42, -2.35), '#dff53a'); add(at(new THREE.TorusGeometry(0.36, 0.05, 8, 22), -1.2, 1.5, -2.3, -0.15), '#ff5a36'); add(rod(0.05, 0.95, -1.2, 0.68, -2.2, -0.15), WHITE); },
  },
  pickleball: {
    paint(c) { rect(c, 0, -0.3, 4.4, 5, '#3f9d5a'); c.save(); c.translate(0, -0.3); rect(c, 0, 0, 3.4, 4.3, '#2064bf'); lines(c, 3.4, 4.3); line(c, -1.7, 0.4, 1.7, 0.4); line(c, 0, 0.4, 0, 2.15); c.restore(); },
    build(add) { net(add, 3.5, 0.8, -1.7); add(at(roundedBox(0.75, 0.9, 0.1, 0.05), 1, 1.35, -2.3, -0.12), '#ff8a3d'); add(rod(0.07, 0.75, 1, 0.55, -2.22, -0.12), '#23262f'); add(ball(0.33).translate(-1, 0.33, -2.25), '#ffe81f'); },
  },
  badminton: {
    paint(c) { rect(c, 0, -0.3, 4.2, 5, '#7434b3'); c.save(); c.translate(0, -0.3); lines(c, 3.5, 4.4); line(c, 0, 0.5, 0, 2.2); line(c, -1.75, 0.5, 1.75, 0.5); c.restore(); },
    build(add) { for (const s of [-1, 1]) add(rod(0.045, 1.6, s * 1.7, 0.8, -1.7), '#5b6577'); add(box(3.4, 0.09, 0.04, 0, 1.55, -1.7), WHITE); for (let y = 0.95; y < 1.5; y += 0.14) add(box(3.4, 0.016, 0.016, 0, y, -1.7), '#e9f1f5'); for (let x = -1.6; x < 1.7; x += 0.2) add(box(0.016, 0.62, 0.016, x, 1.22, -1.7), '#e9f1f5');
      add(at(new THREE.CylinderGeometry(0.46, 0.17, 0.62, 12, 1), 1, 0.66, -2.4, 0, 0, 0.25), WHITE); add(ball(0.19).translate(1.09, 0.3, -2.4), '#ff5a36'); },
  },
  tabletennis: {
    paint(c) { rect(c, 0, -0.3, 4.2, 4.8, '#d9763f'); rect(c, 0, -0.3, 3.9, 4.5, '#e38a50'); },
    build(add) { add(box(1.7, 0.1, 2.5, 0, 0.86, -1.75, Math.PI / 2), '#0b7371'); for (const z of [-0.83, 0, 0.83]) add(box(2.5, 0.012, 0.05, 0, 0.915, -1.75 + z), WHITE); for (const s of [-1, 1]) { add(box(0.05, 0.012, 1.7, s * 1.23, 0.915, -1.75), WHITE); for (const z of [-0.65, 0.65]) add(box(0.09, 0.82, 0.09, s * 1, 0.41, -1.75 + z), '#23262f'); } add(box(0.03, 0.2, 1.9, 0, 1.0, -1.75), '#e9f1f5');
      add(at(disc(0.24, 0.05, 0, 0, 0), 0.65, 1.05, -1.5, -1.2), '#e8432e'); add(ball(0.1).translate(-0.6, 1.02, -1.7), WHITE); },
  },
  volleyball: {
    paint(c) { rect(c, 0, -0.3, 4.6, 5.2, '#f3d79c'); c.save(); c.translate(0, -0.3); lines(c, 3.8, 4.5, '#1f6fe0'); c.restore(); },
    build(add) { for (const s of [-1, 1]) add(rod(0.06, 2, s * 1.85, 1, -1.7), '#1f6fe0'); for (const y of [1.2, 1.95]) add(box(3.7, 0.08, 0.04, 0, y, -1.7), '#ffd23f'); for (let y = 1.32; y < 1.9; y += 0.14) add(box(3.7, 0.016, 0.016, 0, y, -1.7), '#5b6577'); for (let x = -1.75; x < 1.8; x += 0.2) add(box(0.016, 0.7, 0.016, x, 1.57, -1.7), '#5b6577');
      add(ball(0.4).translate(1.1, 0.4, -2.4), '#ffd23f'); add(at(new THREE.TorusGeometry(0.39, 0.035, 6, 24), 1.1, 0.4, -2.4, 0.3, 0.5), '#2878e0'); add(rod(0.04, 1.7, -1.1, 0.85, -2.5), WHITE); add(at(new THREE.ConeGeometry(0.85, 0.42, 8), -1.1, 1.8, -2.5), '#ff5a36'); },
  },
  baseball: {
    paint(c) { c.save(); c.translate(0, 0.6); c.rotate(Math.PI / 4); rect(c, -1.0, -1.0, 3.5, 3.5, '#c98a55'); rect(c, -1.0, -1.0, 2.3, 2.3, '#6cc24a'); for (const [x, z] of [[0.45, -2.45], [-2.45, 0.45], [-2.45, -2.45]]) rect(c, x, z, 0.42, 0.42, WHITE); c.restore(); circle(c, 0, -0.85, 0.42, '#c98a55'); c.fillStyle = WHITE; c.beginPath(); c.moveTo(-0.25, 0.8); c.lineTo(0.25, 0.8); c.lineTo(0.25, 1.05); c.lineTo(0, 1.3); c.lineTo(-0.25, 1.05); c.fill(); },
    build(add) { add(ball(0.42).translate(-0.8, 0.42, -2.2), WHITE); add(at(new THREE.TorusGeometry(0.4, 0.022, 6, 22), -0.78, 0.44, -2.15, 0.2, 0.7), '#e8432e'); add(at(new THREE.CylinderGeometry(0.17, 0.07, 1.9, 14), 0.75, 0.98, -2.15, -0.1, 0, -0.28), '#e2ad67'); add(ball(0.11).translate(0.5, 0.08, -2.05), '#a8672f');
      for (let i = -2; i <= 2; i++) add(rod(0.035, 1.3, i * 0.9, 0.65, -2.8), '#5b6577'); for (const y of [0.35, 0.8, 1.27]) add(box(3.65, 0.035, 0.035, 0, y, -2.8), '#5b6577'); },
  },
  bowling: {
    paint(c) { rect(c, 0, -0.5, 2.7, 5.2, '#3a2f7d'); rect(c, 0, -0.5, 1.9, 5.2, '#e9b877'); for (let i = -4; i <= 4; i++) line(c, i * 0.21, -3.1, i * 0.21, 2.1, '#c98f4b', 0.025); for (let i = -2; i <= 2; i++) { c.fillStyle = '#c2571f'; c.beginPath(); c.moveTo(i * 0.32 - 0.08, 0.3 + Math.abs(i) * 0.2); c.lineTo(i * 0.32 + 0.08, 0.3 + Math.abs(i) * 0.2); c.lineTo(i * 0.32, -0.05 + Math.abs(i) * 0.2); c.fill(); } },
    build(add, colour, separatePins = false) { if (!separatePins) for (const [x, z] of PINS) pin(add, x, z); add(ball(0.36).translate(1.5, 0.36, -0.9), '#8a44cf'); for (const [x, y] of [[1.4, 0.68], [1.55, 0.7], [1.48, 0.6]]) add(ball(0.05).translate(x, y, -0.72), '#23262f'); },
  },
  basketball: {
    paint(c) { rect(c, 0, -0.3, 4.4, 5, '#c8743a'); c.save(); c.translate(0, -0.3); lines(c, 4, 4.6); rect(c, 0, -1.3, 1.5, 2, '#a4502a'); c.strokeStyle = WHITE; c.beginPath(); c.arc(0, -0.3, 0.75, 0, 7); c.stroke(); c.beginPath(); c.arc(0, -2, 2.1, 0.25, Math.PI - 0.25); c.stroke(); c.restore(); },
    build(add) { add(rod(0.09, 2.5, 0, 1.25, -2.35), '#5b6577'); add(box(1.7, 1.1, 0.08, 0, 2.6, -2.15), WHITE); add(box(0.62, 0.45, 0.02, 0, 2.5, -2.09), '#ff5a36'); add(box(0.5, 0.35, 0.03, 0, 2.5, -2.088), WHITE); add(at(new THREE.TorusGeometry(0.3, 0.035, 8, 22).rotateX(Math.PI / 2), 0, 2.28, -1.75), '#ff5a36'); add(at(new THREE.CylinderGeometry(0.3, 0.2, 0.4, 12, 3, true), 0, 2.07, -1.75), '#f4f6fa'); add(ball(0.32).translate(1.3, 0.32, -1.7), '#e8742a'); },
  },
  darts: {
    paint(c) { circle(c, 0, -0.4, 2.2, '#7a2430'); circle(c, 0, -0.4, 2, '#93303d'); line(c, -0.9, 0.7, 0.9, 0.7, WHITE, 0.12); },
    build(add) { for (const s of [-1, 1]) add(rod(0.06, 2, s * 0.7, 1, -2.2, 0, s * -0.12), WOOD); [[0.95, '#23262f'], [0.8, '#2f9a4e'], [0.68, '#f2e2b8'], [0.45, '#e8432e'], [0.34, '#23262f'], [0.14, '#2f9a4e'], [0.07, '#e8432e']].forEach(([r, k], i) => add(disc(r, 0.12 + i * 0.015, 0, 1.75, -2.1), k)); add(rod(0.025, 0.5, 0.25, 1.95, -1.8, 1.4), '#ffd23f'); add(rod(0.025, 0.5, -0.12, 1.6, -1.8, 1.7), '#38b6e8'); },
  },
  boxing: {
    paint(c) { rect(c, 0, -0.4, 4.4, 4.8, '#22307a'); rect(c, 0, -0.4, 4, 4.4, '#e9eef6'); circle(c, 0, 0, 0.8, '#ffd23f'); circle(c, 0, 0, 0.65, '#e9eef6'); },
    build(add) { for (const s of [-1, 1]) { add(rod(0.09, 1.5, s * 1.9, 0.75, -2.4), s > 0 ? '#e8432e' : '#2878e0'); for (const [i, y] of [0.55, 0.92, 1.3].entries()) { add(box(0.05, 0.05, 1.6, s * 1.9, y, -1.6), ['#e8432e', WHITE, '#2878e0'][i]); } } for (const [i, y] of [0.55, 0.92, 1.3].entries()) add(box(3.8, 0.05, 0.05, 0, y, -2.4), ['#e8432e', WHITE, '#2878e0'][i]); for (const s of [-1, 1]) { add(ball(0.3, 1, 0.95, 1.1).translate(s * 0.42, 0.55, -1.9), '#e8432e'); add(at(new THREE.CylinderGeometry(0.2, 0.22, 0.24, 14), s * 0.42, 0.2, -1.9), WHITE); } },
  },
  karate: { // a gate, and boards over two blocks
    paint(c) { circle(c, 0, -0.4, 2.3, '#8a63d8'); circle(c, 0, -0.4, 2.1, '#d9c6f4'); c.strokeStyle = '#b79be6'; c.lineWidth = 0.06; for (const v of [-1.2, 0, 1.2]) { c.beginPath(); c.moveTo(v, -2.1); c.lineTo(v, 1.3); c.stroke(); c.beginPath(); c.moveTo(-1.7, v - 0.4); c.lineTo(1.7, v - 0.4); c.stroke(); } },
    build(add) { for (const s of [-1, 1]) { add(rod(0.1, 2.3, s * 1.2, 1.15, -2.3), '#ff5c9e'); add(roundedBox(0.2, 0.42, 0.5, 0.04, 2).translate(s * 0.4, 0.21, -1.5), '#22b8c4'); } add(box(2.9, 0.18, 0.22, 0, 1.95, -2.3), '#ff5c9e'); add(roundedBox(3.3, 0.2, 0.36, 0.06, 2).translate(0, 2.4, -2.3), '#4b2c78'); for (let i = 0; i < 5; i++) add(box(1.1, 0.06, 0.46, 0, 0.46 + i * 0.075, -1.5), i % 2 ? '#ffc79a' : '#ffa870'); },
  },
  sword: {
    paint(c) { circle(c, 0, -0.4, 2.3, '#2fa7c4'); circle(c, 0, -0.4, 2, '#f0d9ac'); circle(c, 0, -0.4, 1.1, '#1fb5a8'); circle(c, 0, -0.4, 0.85, '#fff3da'); },
    build(add) { add(ball(0.62, 1, 0.62, 0.9).translate(0, 0.22, -2.1), '#8d97a8'); // two swords stuck in a rock
      for (const s of [-1, 1]) { add(at(new THREE.BoxGeometry(0.2, 1.7, 0.07).translate(0, 1.35, 0), 0, 0.25, -2.1 + s * 0.09, 0, 0, s * 0.42), s > 0 ? '#ff6f59' : '#4d9fe6'); add(at(new THREE.BoxGeometry(0.62, 0.12, 0.16).translate(0, 2.2, 0), 0, 0.25, -2.1 + s * 0.09, 0, 0, s * 0.42), '#ffcf3f'); add(at(new THREE.CylinderGeometry(0.06, 0.06, 0.42, 10).translate(0, 2.46, 0), 0, 0.25, -2.1 + s * 0.09, 0, 0, s * 0.42), '#26233d'); } },
  },
  karts: {
    paint(c) { circle(c, 0, -0.4, 2.3, '#e9f1f5'); circle(c, 0, -0.4, 2.15, '#565e6b'); circle(c, 0, -0.4, 0.75, '#6cc24a'); for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) rect(c, 0.9 + i * 0.165, 0.1 + j * 0.165, 0.165, 0.165, (i + j) % 2 ? '#23262f' : WHITE); },
    build(add, colour) { add(roundedBox(1, 0.36, 1.7, 0.14).translate(-0.2, 0.42, -1.95), colour); add(roundedBox(0.66, 0.5, 0.2, 0.09).translate(-0.2, 0.8, -2.45), '#23262f'); add(at(new THREE.TorusGeometry(0.17, 0.035, 8, 18), -0.2, 0.8, -1.6, -0.6), '#23262f'); add(box(1.15, 0.12, 0.2, -0.2, 0.34, -1.08), '#ffd23f');
      for (const x of [-0.78, 0.38]) for (const z of [-2.45, -1.4]) { add(rod(0.29, 0.26, x, 0.29, z, 0, Math.PI / 2), '#23262f'); add(rod(0.13, 0.28, x, 0.29, z, 0, Math.PI / 2), WHITE); }
      add(rod(0.05, 2.6, 1.35, 1.3, -2.3), '#5b6577'); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) add(box(0.24, 0.24, 0.03, 1.52 + i * 0.24, 2.46 - j * 0.24, -2.3), (i + j) % 2 ? '#23262f' : WHITE);
      for (let i = 0; i < 3; i++) add(at(new THREE.TorusGeometry(0.24, 0.12, 8, 18).rotateX(Math.PI / 2), 1.4, 0.12 + i * 0.24, -1.4), i % 2 ? '#e8432e' : '#23262f'); },
  },
  track: {
    paint(c) { circle(c, 0, -0.4, 2.3, '#d8552a'); circle(c, 0, -0.4, 1.9, '#e8703f'); circle(c, 0, -0.4, 1.1, '#5cb548'); },
    build(add) { for (const s of [-1, 1]) add(rod(0.05, 1.1, s * 1.2, 0.55, -2.2), '#fffdf3'); add(box(2.6, 0.08, 0.08, 0, 1.0, -2.2), '#ffd23f'); add(box(1.6, 0.3, 1.2, 0, 0.15, -1.6), '#b3246b'); },
  },
  frisbee: {
    paint(c) { c.save(); c.scale(1.15, 1); circle(c, 0, -0.4, 2.15, '#8be06a'); c.restore(); circle(c, 0.3, -1.9, 1.15, '#a9ee84'); for (let i = 0; i < 7; i++) circle(c, -1.5 + i * 0.22, 1.1 - i * 0.36 - i * i * 0.012, 0.07, WHITE); },
    build(add) { add(rod(0.07, 2.5, 0.3, 1.25, -2.1), '#5d6b7a'); add(at(new THREE.CylinderGeometry(0.62, 0.46, 0.28, 22), 0.3, 0.95, -2.1), '#ff5a36'); add(at(new THREE.CylinderGeometry(0.56, 0.56, 0.22, 22), 0.3, 2.15, -2.1), '#ffc91f');
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; for (let j = 0; j < 3; j++) add(box(0.045, 0.32, 0.045, 0.3 + Math.cos(a) * (0.48 - j * 0.14), 1.9 - j * 0.33, -2.1 + Math.sin(a) * (0.48 - j * 0.14)), '#eef3f7'); }
      add(at(new THREE.CylinderGeometry(0.34, 0.4, 0.09, 24), -0.95, 1.5, -1.5, 0.25, 0, -0.35), '#2878e0'); },
  },
  airhockey: {
    paint(c) { rect(c, 0, -0.4, 4.4, 4.8, '#1d1450'); lines(c, 4, 4.4, '#ff4fa8'); for (const [x, z, k] of [[-1.5, 1.1, '#2fd4ff'], [1.4, 0.7, '#ffe14a'], [0, 1.4, '#ff4fa8']]) circle(c, x, z, 0.16, k); },
    build(add) { add(roundedBox(2.4, 0.3, 1.44, 0.08).translate(0, 0.72, -1.8), '#24309c'); for (const s of [-1, 1]) { add(box(1.02, 0.02, 1.16, s * 0.51, 0.885, -1.8), s < 0 ? '#aeeaff' : '#ffc0de'); add(box(2.36, 0.09, 0.09, 0, 0.92, -1.8 + s * 0.64), s < 0 ? '#2fd4ff' : '#ff4fa8'); add(box(0.09, 0.09, 0.4, s * 1.12, 0.92, -1.36), WHITE); add(box(0.09, 0.09, 0.4, s * 1.12, 0.92, -2.24), WHITE); for (const z of [-0.45, 0.45]) add(box(0.2, 0.6, 0.2, s * 0.9, 0.3, -1.8 + z), '#1a1248'); }
      add(box(0.05, 0.022, 1.16, 0, 0.887, -1.8), '#6a35c9'); for (const [x, z, k] of [[-0.65, -1.7, '#2878e0'], [0.68, -1.95, '#e8432e']]) { add(at(new THREE.CylinderGeometry(0.16, 0.17, 0.06, 20), x, 0.93, z), k); add(at(new THREE.CylinderGeometry(0.06, 0.07, 0.14, 14), x, 1.02, z), WHITE); } add(at(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 18), 0.1, 0.92, -1.6), '#ff5a1f'); },
  },
  race: { // up a step, over the gap, to the flag
    paint(c, color) { rect(c, 0, -0.3, 3.4, 4.2, color); rect(c, 0, -0.3, 3, 3.8, '#ffffff38'); for (let i = 0; i < 6; i++) rect(c, -1.25 + i * 0.5, 1.2, 0.25, 0.4, i % 2 ? WHITE : '#2b1b4d'); },
    build(add) { add(box(0.95, 0.45, 0.9, -1.1, 0.22, -2), '#ff9fc4'); add(box(0.95, 0.1, 0.9, -1.1, 0.5, -2), WHITE); add(box(0.95, 1, 0.9, 1.1, 0.5, -2), '#18aeb4'); add(box(0.95, 0.1, 0.9, 1.1, 1.05, -2), WHITE);
      add(rod(0.05, 1.7, 1.3, 1.95, -2.1), WHITE); add(box(0.75, 0.48, 0.05, 0.92, 2.5, -2.1), '#ff5c9e'); },
  },
  snow: { // a board and skis in the snow; the mountain itself stands behind (plaza-snow.js)
    paint(c) { circle(c, 0, -0.5, 2.4, '#dfe8ff'); circle(c, 0, -0.5, 2.1, '#ffffff'); c.strokeStyle = '#b9c8f2'; c.lineWidth = 0.07; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 0.2, 1.4); c.bezierCurveTo(s * 0.2 + 0.9, 0.6, s * 0.2 - 0.9, -0.6, s * 0.2, -1.9); c.stroke(); } },
    build(add) { add(at(new THREE.CapsuleGeometry(0.24, 1.35, 6, 14).scale(1, 1, 0.22), -0.75, 1, -2.2, -0.1, 0, 0.12), '#ff5c9e'); add(at(box(0.44, 0.12, 0.13), -0.72, 1.3, -2.16, -0.1), WHITE); add(at(box(0.44, 0.12, 0.13), -0.78, 0.75, -2.12, -0.1), WHITE);
      for (const s of [0.55, 0.85]) { add(at(roundedBox(0.17, 2, 0.06, 0.03, 2), s, 1, -2.2, -0.1), '#2fb4c4'); add(at(box(0.16, 0.34, 0.09), s, 0.85, -2.16, -0.1), WHITE); } for (const s of [0.3, 1.12]) { add(rod(0.025, 1.3, s, 0.65, -2.1, -0.1), '#5b6577'); add(ball(0.05).translate(s, 1.3, -2.16), '#ffd23f'); }
      for (const [x, z, k] of [[-1.5, -2.3, 0.42], [1.55, -2.4, 0.36], [0, -2.6, 0.5]]) add(ball(k).scale(1.5, 0.6, 1).translate(x, 0.08, z), WHITE); },
  },
  wake: { // a pool of its own with a board on the jetty, a ramp and a buoy; the sea is right behind
    paint(c) { circle(c, 0, -0.7, 2.75, '#fff3e8'); circle(c, 0, -0.7, 2.55, '#18aeb4'); circle(c, 0, -0.7, 2.2, '#3fd0d2'); c.strokeStyle = '#c9fbf6'; c.lineWidth = 0.11; for (const [z, w] of [[-1.5, 1.2], [-0.6, 1.7], [0.3, 1.4], [1, 0.8]]) { c.beginPath(); for (let x = -w; x <= w; x += 0.1) c.lineTo(x, z + Math.sin(x * 4.5) * 0.12); c.stroke(); } },
    build(add) { add(at(new THREE.CapsuleGeometry(0.27, 1.3, 6, 14).scale(1, 1, 0.2), -0.85, 1.05, -2.2, -0.1, 0, 0.1), '#ffd23f'); add(at(new THREE.CapsuleGeometry(0.15, 1.1, 6, 12).scale(1, 1, 0.24), -0.85, 1.05, -2.17, -0.1, 0, 0.1), '#ff5c9e'); for (const y of [0.78, 1.32]) add(at(box(0.5, 0.13, 0.15), -0.85 + (1.05 - y) * 0.1, y, -2.12, -0.1), WHITE); for (let i = 0; i < 4; i++) add(box(0.36, 0.1, 0.9, -1.4 + i * 0.4, 0.1, -2.2), i % 2 ? '#ffe3cf' : '#fff8f4');
      add(at(roundedBox(1.1, 0.12, 1.5, 0.05, 2), 0.85, 0.45, -1.9, 0.5), '#ff86b4'); add(box(0.95, 0.72, 0.2, 0.85, 0.36, -2.5), WHITE); add(at(box(0.2, 0.05, 1.45), 0.85, 0.52, -1.88, 0.5), WHITE); for (const [x, z] of [[-1.7, 0.2], [1.8, -0.4]]) { add(ball(0.2).translate(x, 0.14, z), '#ff7a5c'); add(rod(0.03, 0.4, x, 0.4, z), WHITE); } },
  },
  tower: { // a small pink hotel with floors sticking out, and the sea round its feet
    paint(c) { circle(c, 0, -0.6, 2.3, '#18aeb4'); circle(c, 0, -0.6, 1.9, '#6ff0e6'); circle(c, 0, -0.6, 1.4, '#c9a2ff'); },
    build(add) { add(roundedBox(1.3, 2.3, 0.8, 0.16, 2).translate(0, 1.15, -2.2), '#ff9fc4'); for (let i = 0; i < 3; i++) { add(box(1.05, 0.12, 0.7, i % 2 ? 0.5 : -0.5, 0.55 + i * 0.72, -1.75), i === 2 ? '#8f5ae0' : WHITE); add(box(0.3, 0.32, 0.04, i % 2 ? -0.35 : 0.35, 0.65 + i * 0.68, -1.79), '#fff1a8'); }
      add(at(new THREE.ConeGeometry(0.2, 0.5, 4), 0, 2.55, -2.2), '#ffd23f'); },
  },
  dash: { // blocks and a row of coins above them
    paint(c, color) { rect(c, 0, -0.3, 3.6, 3.8, '#f3dcae'); rect(c, 0, 0.9, 3.6, 1.4, color); },
    build(add) { add(box(1, 0.7, 0.9, -1.1, 0.35, -2), '#39c8c4'); add(box(1, 1.15, 0.9, 1.1, 0.57, -2), '#ff8fb8'); for (const [x, h] of [[-1.1, 0.7], [1.1, 1.15]]) add(box(1.06, 0.12, 0.96, x, h, -2), WHITE);
      for (let i = 0; i < 5; i++) add(disc(0.2, 0.07, -1.1 + i * 0.55, 1.5 + Math.sin(i / 4 * Math.PI) * 0.75 + i * 0.1, -2), '#ffd23f'); },
  },
  party: { // balloons over a present
    paint(c) { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) rect(c, -1.35 + i * 0.9, -1.75 + j * 0.9, 0.84, 0.84, ['#ff9fc4', '#6ff0e6', '#ffd9a0', '#c9a2ff'][(i + j * 3) % 4]); },
    build(add) { add(box(0.95, 0.75, 0.95, 0, 0.38, -2), '#8f5ae0'); add(box(0.2, 0.78, 0.98, 0, 0.39, -2), '#ffd23f'); add(box(0.98, 0.78, 0.2, 0, 0.39, -2), '#ffd23f');
      for (const [x, y, z, color] of [[-0.75, 1.35, -1.9, '#ff5c9e'], [0.75, 1.45, -2, '#39c8c4'], [0, 1.6, -2.2, '#ffd23f']]) { add(ball(0.42).scale(1, 1.18, 1).translate(x, y, z), color); add(rod(0.015, 0.5, x * 0.7, (y + 0.45) / 2, z, 0, x * 0.75), WHITE); } },
  },
  board: { // spaces in a ring, a die and a chest
    paint(c) { const list = [[-1.3, -1.6], [0, -1.6], [1.3, -1.6], [1.3, -0.3], [1.3, 1], [0, 1], [-1.3, 1], [-1.3, -0.3]]; list.forEach(([x, z], i) => { rect(c, x, z, 1.2, 1.2, WHITE); rect(c, x, z, 1.04, 1.04, ['#6ff0e6', '#ff9fc4', '#6ff0e6', '#ffd9a0', '#c9a2ff', '#6ff0e6', '#ffd9a0', '#ff9fc4'][i]); }); },
    build(add) { add(at(roundedBox(0.95, 0.95, 0.95, 0.2, 3), -0.75, 0.62, -2.1, 0, 0.35, 0), '#fffdf8'); for (const [x, y] of [[-0.2, 0.2], [0, 0], [0.2, -0.2]]) add(at(new THREE.SphereGeometry(0.09, 10, 8), -0.75 + 0.17 + x * 0.94, 0.62 + y, -2.1 + 0.44 - x * 0.34), '#ff3d8b');
      add(roundedBox(1.05, 0.55, 0.7, 0.07, 2).translate(0.75, 0.3, -2.1), '#8f5ae0'); add(at(new THREE.CylinderGeometry(0.35, 0.35, 1.05, 16, 1, false, 0, Math.PI), 0.75, 0.57, -2.1, 0, 0, Math.PI / 2), '#b48af5'); for (const x of [0.42, 1.08]) add(box(0.13, 0.95, 0.76, x, 0.47, -2.1), '#ffd23f'); add(box(0.2, 0.24, 0.08, 0.75, 0.52, -1.73), '#ffd23f'); },
  },
  donkey: { // the poster, with a place for the tail
    paint(c, color) { circle(c, 0, -0.4, 2.2, color); circle(c, 0, -0.4, 1.8, '#ffffff38'); circle(c, 0, 0, 0.5, '#ff5c9e'); },
    build(add) { for (const x of [-1, 1]) add(rod(0.06, 2.5, x * 0.95, 1.25, -2.1), WHITE); add(box(2.1, 1.7, 0.1, 0, 1.55, -2.1), '#8fe9e0');
      const gray = '#8b86a8', put = (w, h, x, y, color = gray, z = -2) => add(box(w, h, 0.12, x, y, z), color); put(0.95, 0.5, 0.05, 1.5); for (const x of [-0.32, -0.12, 0.28, 0.46]) put(0.12, 0.45, x, 1.1); put(0.2, 0.5, -0.42, 1.85); put(0.5, 0.28, -0.6, 2.05); put(0.08, 0.3, -0.45, 2.3); put(0.08, 0.3, -0.3, 2.28);
      add(disc(0.13, 0.05, 0.62, 1.68, -1.95), '#ff3d8b'); },
  },
  fishing: { // a pier with a rod over a pond
    paint(c) { c.save(); c.scale(1.2, 1); circle(c, 0, -0.9, 1.9, '#18aeb4'); circle(c, 0, -0.9, 1.6, '#59d5dc'); c.restore(); for (const r of [0.5, 0.85]) { c.strokeStyle = '#ffffff90'; c.lineWidth = 0.06; c.beginPath(); c.arc(0.9, -0.9, r, 0, 7); c.stroke(); } },
    build(add) { for (let i = 0; i < 5; i++) add(box(0.3, 0.1, 1.1, -0.65 + i * 0.33, 0.35, -2.1), i % 2 ? '#e7b08a' : '#f2c7a4'); for (const x of [-0.7, 0.75]) for (const z of [-2.5, -1.7]) add(rod(0.06, 0.6, x, 0.3, z), '#a86f56');
      add(rod(0.035, 2.4, 0.35, 1.35, -1.9, 0, -0.6), '#ff5c9e'); add(rod(0.01, 1.9, 1.02, 1.4, -1.9), WHITE); add(ball(0.12).translate(1.02, 0.42, -1.9), '#ff3d8b'); add(box(0.42, 0.34, 0.34, -0.45, 0.57, -2.1), '#39c8c4'); },
  },
  hunting: { // two clay pigeons over a hide
    paint(c, color) { circle(c, 0, -0.4, 2.2, color); circle(c, 0, -0.4, 1.9, '#5fb58a'); },
    build(add) { add(roundedBox(2, 0.9, 0.6, 0.2, 2).translate(0, 0.45, -2), '#3f9b7a'); for (const x of [-0.7, 0, 0.7]) add(at(new THREE.ConeGeometry(0.22, 0.7, 5), x, 1.1, -2.05), '#5fc59a');
      for (const [x, y, t] of [[-0.55, 2, 0.4], [0.6, 2.35, -0.3]]) add(at(new THREE.CylinderGeometry(0.3, 0.36, 0.12, 20), x, y, -2, 0.5, 0, t), '#ff8a4d'); },
  },
  archery: {
    paint(c) { c.save(); c.scale(1, 1.2); circle(c, 0, -0.3, 2.1, '#5cb548'); c.restore(); line(c, -1, 0.6, 1, 0.6, WHITE, 0.12); },
    build(add) { for (const s of [-1, 1]) add(rod(0.06, 2.3, s * 0.65, 1.1, -2.35, 0.15, s * -0.15), WOOD); add(rod(0.06, 2.1, 0, 1, -2.75, -0.3), WOOD); [[0.95, '#f2dc9b'], [0.88, WHITE], [0.7, '#23262f'], [0.53, '#38b6e8'], [0.35, '#e8432e'], [0.17, '#ffd23f']].forEach(([r, k], i) => add(disc(r, 0.2 + i * 0.015, 0, 1.45, -2.1), k)); add(rod(0.022, 0.8, 0.08, 1.52, -1.65, 1.5), WOOD); add(rod(0.022, 0.8, -0.28, 1.3, -1.65, 1.65), WOOD); },
  },
};
const TROPHY = {
  paint(c, color) { circle(c, 0, -0.4, 2.2, color); circle(c, 0, -0.4, 1.9, '#ffffff40'); },
  build(add, color) { add(box(1.1, 0.7, 1.1, 0, 0.35, -2), color); add(at(new THREE.CylinderGeometry(0.42, 0.16, 0.7, 18), 0, 1.35, -2), '#ffc928'); add(at(new THREE.CylinderGeometry(0.09, 0.3, 0.35, 14), 0, 0.86, -2), '#ffc928'); for (const s of [-1, 1]) add(at(new THREE.TorusGeometry(0.2, 0.045, 8, 16), s * 0.47, 1.42, -2), '#ffc928'); },
};
export const pieceFor = (id) => (Object.hasOwn(PIECES, id) ? PIECES[id] : TROPHY);
