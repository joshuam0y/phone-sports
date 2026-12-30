import test from 'node:test';
import assert from 'node:assert/strict';
import * as V from '../js/sports/volley-core.js';
import { MotionDetector } from '../js/motion.js';
import { rng } from '../js/scene-util.js';
import { EVERYDAY, perform, random } from './arm-model.js';

const people = (n) => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i, connected: true }));
/** Plays a match; everybody hits at about the right moment. each(m) runs every frame. */
function play({ mode = 'normal', n = 1, seed = 1, skill = 0.12, each = () => {}, until = () => false, jump = true }) {
  const r = rng(seed), m = V.createMatch({ mode, players: people(n), random: r }), plan = new Map();
  while (m.phase !== 'over' && m.time < 900 && !until(m)) {
    V.step(m, 1 / 60); each(m);
    for (const p of m.players) if (p.human && !p.bot && skill !== null) {
      const k = m.contact;
      if (m.phase === 'serve' && m.server === p.seat && m.time - m.phaseAt > 1) V.swing(m, p.id, { power: 0.7 });
      if (m.phase !== 'rally' || k?.seat !== p.seat || !k.reach || k.hit) continue;
      if (!plan.has(m.ballId)) plan.set(m.ballId, { at: k.t + (r() + r() - 1) * skill, jump });
      const q = plan.get(m.ballId);
      if (q.jump && k.kind === 'spike' && m.time > k.t - 0.45) { V.leap(m, p.id); q.jump = false; }
      if (m.time >= q.at) V.swing(m, p.id, { power: 0.8 });
    }
  }
  return m;
}
const reach = (kind, seed = 1, o = {}) => { for (let s = seed; s < seed + 40; s++) { const m = play({ seed: s, until: (q) => q.phase === 'rally' && q.contact?.kind === kind && q.contact.reach && !q.contact.hit && q.players[q.contact.seat].human && q.contact.t - q.time > 0.6, ...o }); if (m.phase === 'rally') return m; } assert.fail('never ' + kind); };

test('volleyball: every mode with 1 to 8 people plays to an end, won by two', () => {
  for (const { id } of V.MODES) for (const n of [1, 2, 3, 4, 5, 8]) {
    const m = play({ mode: id, n, seed: n + 3 }); assert.equal(m.phase, 'over', `${id} ${n}`);
    const [a, b] = m.score; assert.ok(Math.max(a, b) >= V.RULES.target && (Math.abs(a - b) >= 2 || Math.max(a, b) === V.RULES.cap), m.score.join());
    assert.ok(m.players.every((p) => Number.isFinite(p.x + p.z)));
  }
});

test('volleyball: friends share a side, or are split over both', () => {
  const sides = (mode, n) => V.createMatch({ mode, players: people(n) }).players.filter((p) => p.human).map((p) => p.team);
  assert.deepEqual(sides('normal', 2), [0, 0]); assert.equal(new Set(sides('versus', 2)).size, 2); assert.equal(new Set(sides('normal', 6)).size, 2);
});

test('volleyball: too early never costs anything, and the next swing still counts', () => {
  for (const kind of ['bump', 'spike']) {
    const m = reach(kind), k = m.contact, id = m.players[k.seat].id;
    assert.equal(V.swing(m, id, { power: 0.8 }), 'early'); assert.ok(!k.hit);
    while (m.time < k.t) V.step(m, 1 / 120);
    assert.equal(V.swing(m, id, { power: 0.8 }), 'hit');
  }
});

test('volleyball: a lift is a bump or a set; before a spike it is a jump, and the spike after it is faster', () => {
  const b = reach('bump'), id = b.players[b.contact.seat].id; while (b.time < b.contact.t - 0.05) V.step(b, 1 / 120);
  assert.equal(V.leap(b, id), 'hit');
  const speed = (jump) => {
    const m = reach('spike'), k = m.contact, who = m.players[k.seat].id; while (m.time < k.t - 0.4) V.step(m, 1 / 120);
    if (jump) { assert.equal(V.leap(m, who), 'leap'); assert.equal(V.leap(m, who), null, 'once at a time'); }
    while (m.time < k.t) V.step(m, 1 / 120); V.swing(m, who, { power: 0.9 }); V.step(m, 1 / 60);
    return { v: Math.hypot(m.ball.vx, m.ball.vz), label: m.events.filter((e) => e.type === 'hit').at(-1).label };
  };
  const plain = speed(false), jumped = speed(true);
  assert.equal(plain.label, 'Over!'); assert.match(jumped.label, /spike/i); assert.ok(jumped.v > plain.v * 1.3, `${jumped.v} ${plain.v}`);
});

test('volleyball: nobody at the phone: the game goes on, and somebody who leaves is played by the computer', () => {
  const idle = play({ skill: null }); assert.equal(idle.phase, 'over'); assert.equal(idle.winner, 1);
  const m = play({ n: 2, until: (q) => q.time > 5 }); V.setConnected(m, 'p1', false); const p = m.players.find((q) => q.id === 'p1'); assert.equal(p.bot, true);
  V.setConnected(m, 'p1', true); assert.equal(p.bot, false);
  assert.equal(V.swing(m, 'nobody', {}), null); assert.equal(V.leap(m, 'nobody'), null);
});

test('volleyball: a watching screen sees the same match', () => {
  const m = reach('spike'), copy = V.createMatch({ mode: 'normal', players: people(1) });
  const s = JSON.parse(JSON.stringify(V.pack(m))); copy.time = s.t; V.unpack(copy, s);
  const a = V.ballPos(m), b = V.ballPos(copy); assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 0.05);
  assert.deepEqual(copy.score, m.score); assert.equal(copy.contact.kind, 'spike'); assert.ok(JSON.stringify(s).length < 1500);
});

// ---------- what the phone feels ----------
const MOVES = {
  bump: ['under', { elev: 18, elbow: 35, grip: 60 }, [[220, { elev: 58, elbow: 22 }]]], 'soft bump': ['under', { elev: 18, elbow: 35, grip: 60 }, [[340, { elev: 50, elbow: 30 }]]],
  set: ['under', { elev: 55, elbow: 120, grip: 75 }, [[220, { elev: 125, elbow: 35 }]]], 'soft set': ['under', { elev: 55, elbow: 115, grip: 75 }, [[340, { elev: 110, elbow: 50 }]]],
  spike: ['over', { elev: 30, elbow: 95, grip: 75 }, [[160, { elev: 110, elbow: 95 }], [200, {}], [170, { elev: 55, elbow: 20 }]]],
};
for (const [name, [stroke, start, keys]] of Object.entries(MOVES)) test(`volleyball: the phone feels a ${name}`, () => {
  const r = random(5); let felt = 0;
  for (let i = 0; i < 60; i++) {
    const left = i % 2 === 1, d = new MotionDetector({ kind: 'racket', sport: 'volleyball', handed: left ? 'left' : 'right' }); d.expect(stroke);
    const by = keys.map(([ms, to]) => [ms * r.range(0.88, 1.18), Object.fromEntries(Object.entries(to).map(([k, v]) => [k, v * r.range(0.93, 1.07)]))]);
    let up = false, down = false;
    for (const s of perform(start, by, { left, seed: i + 1 }).samples) { const e = d.push(s); if (d.leapt()) up = true; else if (e && up) down = true; }
    if (up && (stroke === 'under' || down)) felt++;
  }
  assert.ok(felt >= 57, `${felt} of 60`);
});

test('volleyball: standing ready, or lifting the phone slowly to read it, is not a bump', () => {
  let wrong = 0;
  for (const [name, e] of Object.entries(EVERYDAY)) if (/swaying|to read/.test(name)) for (let i = 0; i < 10; i++) {
    const d = new MotionDetector({ kind: 'racket', sport: 'volleyball', handed: 'right' }); d.expect('under');
    for (const s of perform(e.start, [[e.ms, {}]], { seed: i + 1, waves: e.waves }).samples) { d.push(s); if (d.leapt()) wrong++; }
  }
  assert.equal(wrong, 0);
});
