// Air hockey: the table keeps its pucks, teams take turns, computers are as good as they say, and every match ends.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createAirHockey, teamsFor, LEVELS, SHIFT, TABLE, WIN } from '../js/sports/airhockey-core.js';
import { cleanInput } from '../js/arcade.js';
import { rng } from '../js/scene-util.js';

const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: '#ff5a36', connected: true, avatar: {} }));
const { L, W, PUCK, PAD } = TABLE, DT = 1 / 60;
/** A person with a thumb: follows the puck and pushes through it. skill 0..1. */
function thumb(g, i, r, skill = 0.7) {
  const p = g.onTable(i); if (!p) return;
  const e = p.side ? 1 : -1, q = [...g.pucks].sort((a, b) => b.x * e - a.x * e)[0]; if (!q || g.phase !== 'play') return;
  const mine = q.x * e > 0.05, m = p.mind ??= { x: 0, y: 0, at: -1 };
  if (g.clock - m.at > 0.16) { m.at = g.clock; m.y = q.y + (r() - 0.5) * 0.3 * (1 - skill); m.x = mine && Math.hypot(q.vx, q.vy) < 1.5 ? q.x + (p.x * e > q.x * e + 0.05 ? -e * 0.15 : e * 0.25) : e * 0.95; }
  const lo = e < 0 ? -L + PAD : PAD * 0.9, hi = e < 0 ? -PAD * 0.9 : L - PAD;
  g.input(`p${i}`, { t: 'slide', on: true, x: (m.x - lo) / (hi - lo) * 2 - 1, y: m.y / (W - PAD) });
}
function run(mode, n, seed, act = (g, i, r) => thumb(g, i, r), check = () => {}) {
  const r = rng(seed), g = createAirHockey({ mode, players: people(n), random: r }); let t = 0;
  for (; g.phase !== 'over' && t < 600; t += DT) { for (let i = 0; i < n; i++) act(g, i, r); g.update(DT); check(g); }
  assert.equal(g.phase, 'over'); return { g, t };
}

test('air hockey: teams for one to eight people', () => {
  assert.deepEqual(teamsFor('versus', 2).sides, [[0], [1]]); assert.deepEqual(teamsFor('normal', 1).sides, [[0], [-1]]); assert.deepEqual(teamsFor('versus', 1).sides, [[0], [-1]]);
  assert.deepEqual(teamsFor('versus', 3).sides, [[0, 2], [1, -1]]); assert.deepEqual(teamsFor('versus', 8).sides, [[0, 2, 4, 6], [1, 3, 5, 7]]); assert.deepEqual(teamsFor('hard', 2).sides, [[0, 1], [-1, -1]]);
});
for (const mode of ['easy', 'normal', 'hard', 'versus']) for (const n of [1, 2, 3, 5, 8]) test(`air hockey ${mode} with ${n}: nothing leaves the table and it ends`, () => {
  const { g, t } = run(mode, n, n * 7 + mode.length, undefined, (m) => {
    for (const q of m.pucks) { assert.ok(Math.abs(q.y) <= W - PUCK + 1e-6 && Math.abs(q.x) <= L + PUCK + 0.02, `${q.x} ${q.y}`); assert.ok(Math.hypot(q.vx, q.vy) < 3.7); }
    for (const p of m.pads) assert.ok(p.x * (p.side ? 1 : -1) > 0 && Math.abs(p.x) < L && Math.abs(p.y) < W, 'a paddle stays in its half');
    assert.equal(m.pads.length, m.wide * 2);
  });
  console.log('air hockey', mode, n, Math.round(t), 's', g.score.join(':'));
  const res = g.result(); assert.equal(res.rows.length, 2); assert.ok(Math.max(...g.score) <= WIN); assert.ok(t > 20 && t < 330, `${t}`); assert.equal(res.places.flat().length, n);
});
test('air hockey: hard is harder than easy', () => {
  const lead = (mode) => { let s = 0; for (let k = 0; k < 8; k++) { const { g } = run(mode, 1, 30 + k); s += g.score[0] - g.score[1]; } return s / 8; };
  const [easy, normal, hard] = ['easy', 'normal', 'hard'].map(lead); console.log('lead of a fair player:', easy, normal, hard);
  assert.ok(easy > normal && normal > hard && easy > 1); assert.ok(LEVELS.easy.speed < LEVELS.hard.speed);
});
test('air hockey: eight people all get about the same time at the table', () => {
  const time = Array(8).fill(0), wait = Array(8).fill(0); let most = 0;
  run('versus', 8, 5, undefined, (g) => { for (let i = 0; i < 8; i++) { if (g.onTable(i)) { time[i] += DT; wait[i] = 0; } else most = Math.max(most, wait[i] += DT); } });
  assert.ok(Math.min(...time) > 0.5 * Math.max(...time), time.map(Math.round).join()); assert.ok(most < SHIFT * 3 + 12, `${most}`);
});
test('air hockey: a thumb that lifts leaves a paddle that guards, a lost phone a computer', () => {
  const g = createAirHockey({ mode: 'versus', players: people(2), random: rng(2) }); while (g.phase !== 'play') g.update(DT);
  g.input('p0', { t: 'slide', on: true, x: 1, y: 1 }); for (let i = 0; i < 20; i++) g.update(DT);
  assert.ok(g.pads[0].y > 0.4 && g.pads[0].x > -0.3); g.input('p0', { t: 'slide', on: false }); g.pucks[0].x = 0.6; g.pucks[0].vx = g.pucks[0].vy = 0;
  for (let i = 0; i < 90; i++) g.update(DT); assert.ok(g.pads[0].x < -0.7, 'back at the goal');
  g.setConnected('p1', false); for (let i = 0; i < 60 * 400 && g.phase !== 'over'; i++) g.update(DT); assert.equal(g.phase, 'over');
});
test('air hockey: a thumb is told to the big screen cleaned', () => {
  assert.deepEqual(cleanInput({ t: 'slide', on: true, x: 9, y: -0.5, z: 1 }, ['slide']), { t: 'slide', on: true, x: 1, y: -0.5 });
  assert.equal(cleanInput({ t: 'slide', on: true, x: 0, y: 0 }, ['steer']), null);
});
