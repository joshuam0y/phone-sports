// A small round person in the middle of a move, as the inside of an <svg viewBox="0 0 100 100">. Uses the same poses as the big screen. Pure.
import { MOVE_GROUPS, POSES } from './moves.js';

const { sin, cos, sqrt, max, hypot } = Math, SEG = 0.36;
const EXTRA = { // these two are drawn by the character itself, see scene-character.js
  wave: (t) => ({ up: [0, 0, 0.04], head: [0, 0, 0.08], legs: [[0, -0.04], [0, 0.04]], hands: [[-0.42, 0.62, 0.08], [0.66 + sin(t * 8) * 0.1, 1.7, 0.12]], bend: [1, -0.6, -0.4] }),
  cheer: (t) => ({ y: Math.abs(sin(t * 6.5)) * 0.24, up: [0, 0, 0], head: [-0.1, 0, 0], legs: [[0, -0.12], [0, 0.12]], hands: [-1, 1].map((s) => [s * (0.52 + sin(t * 13 + s) * 0.08), 1.86, 0.1]) }),
};
const n = (v) => v.toFixed(1);

/** face: which way the person looks: 0 at us, half a turn away from us. */
function figure(q, { at = 50, size = 41, face = 0, shirt = 'var(--me,#5fd3cf)' }) {
  const { x = 0, y = 0, turn = 0, up = [0, 0, 0], head = [0, 0, 0], legs, hands, bend = [1, 0, -0.4] } = q, c = cos(face + turn), s = sin(face + turn);
  const P = (px, py, pz = 0) => [at + ((px * c + pz * s) + x * cos(face)) * size, 97 - (py + y) * size];
  const lean = (px, h) => P(px * cos(up[2]) - h * sin(up[2]), 0.74 + (h * cos(up[2]) + px * sin(up[2])) * cos(up[0]), h * sin(up[0]));
  const line = (points, w, color) => `<path d="M${points.map((p) => p.map(n).join(' ')).join('L')}" stroke="${color}" stroke-width="${n(w * size)}"/>`;
  const limbs = legs.map(([f, z], i) => { const hip = i ? 0.15 : -0.15, foot = P(hip + 0.66 * sin(z), 0.74 - 0.66 * cos(z) * cos(f), -0.66 * sin(f)), toe = P(hip + 0.66 * sin(z), 0.72 - 0.66 * cos(z) * cos(f), -0.66 * sin(f) + 0.13); return line([P(hip, 0.72), foot], 0.24, '#7a63b8') + line([foot, toe], 0.2, '#fff3e4'); });
  const arms = hands.map((h, i) => {
    const k = i ? 1 : -1, a = [k * 0.32 - 0.5 * sin(up[2]), 0.74 + (0.5 * cos(up[2]) + k * 0.32 * sin(up[2])) * cos(up[0]), 0.5 * sin(up[0])], d = h.map((v, j) => v - a[j]), len = hypot(...d) || 1, out = sqrt(max(0, SEG * SEG - len * len / 4));
    let b = [k * bend[0], bend[1], bend[2]]; const along = b.reduce((t, v, j) => t + v * d[j] / len, 0); b = b.map((v, j) => v - along * d[j] / len); const bl = hypot(...b) || 1;
    const elbow = a.map((v, j) => v + d[j] / 2 + b[j] / bl * out), hand = P(...h);
    return line([P(...a), P(...elbow)], 0.2, shirt) + line([P(...elbow), hand], 0.17, '#ffd3b0') + `<circle cx="${n(hand[0])}" cy="${n(hand[1])}" r="${n(0.12 * size)}" fill="#ffd3b0"/>`;
  });
  const [hx, hy] = lean(-head[2] * 0.2, 0.93), look = sin(face + turn + head[1]), seen = cos(face + turn + head[1]) > -0.25, r = 0.31 * size, ex = hx + look * r * 0.62, ey = hy + sin(head[0]) * r * 0.5;
  const eyes = seen ? (Math.abs(look) > 0.93 ? [0] : [-1, 1]).map((k) => `<circle cx="${n(ex + k * r * 0.34 * max(0.3, cos(face + turn + head[1])))}" cy="${n(ey - r * 0.06)}" r="${n(r * 0.13)}" fill="#2b1b4d"/>`).join('') + `<path d="M${n(ex - r * 0.24)} ${n(ey + r * 0.3)}q${n(r * 0.24)} ${n(r * 0.26)} ${n(r * 0.48)} 0" stroke="#2b1b4d" stroke-width="${n(r * 0.12)}"/>` : '';
  return limbs.join('') + (seen ? '' : arms.join('')) + line([lean(0, 0.12), lean(0, 0.48)], 0.56, shirt) + `<circle cx="${n(hx)}" cy="${n(hy)}" r="${n(r)}" fill="#ffd3b0"/>${eyes}` + (seen ? arms.join('') : '');
}

const MOVES = Object.fromEntries(MOVE_GROUPS.flatMap((g) => g.moves).map((m) => [m.id, m]));
/** The picture of a move at t seconds. */
export function movePicture(id, t) {
  const m = Object.hasOwn(MOVES, id) && MOVES[id]; if (!m) return '';
  const wrap = (s) => `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${s}</g>`;
  if (m.pair) { const u = t % (m.pair + 0.6), size = 38; return wrap([['a', -1], ['b', 1]].map(([k, s]) => figure(POSES[`${id}-${k}`](u), { at: 50 + s * m.gap / 2 * size, size, face: -s * Math.PI / 2, shirt: s < 0 ? 'var(--me,#5fd3cf)' : '#ffb98a' })).join('')); }
  const long = Number.isFinite(m.seconds) ? m.seconds + 0.4 : 60;
  return wrap(figure((POSES[id] ?? EXTRA[id])(t % long), {}));
}
