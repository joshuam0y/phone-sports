// Sand volleyball from the hand to the ball: made-up arms swing a phone, the real detector and the real rules answer.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as V from '../js/sports/volley-core.js';
import { eyeOf } from '../js/sports/volley-scene.js';
import { MotionDetector } from '../js/motion.js';
import { cleanInput } from '../js/arcade.js';
import { rng } from '../js/scene-util.js';
import { perform, random } from './arm-model.js';

const READY = { elev: 30, elbow: 95 }, DOWN = [450, READY], LOW = { elev: 18, elbow: 35, grip: 60 };
const one = (left) => [{ id: 'p0', name: 'A', connected: true, handed: left ? 'left' : 'right' }];
/** The same motion by another person: `pace` stretches the stroke itself. */
const person = (keys, hit, pace, r) => keys.map(([ms, to], j) => [ms * (hit.includes(j) ? pace : 1) * r.range(0.88, 1.18), Object.fromEntries(Object.entries(to).map(([k, v]) => [k, v * r.range(0.93, 1.07)]))]);
/** Plays the readings into the match from `start` (match time of phone time 5000). */
function feed(m, samples, start, left, stroke) {
  const d = new MotionDetector({ kind: 'racket', sport: 'volleyball', handed: left ? 'left' : 'right' });
  for (const s of samples) {
    const t = start + (s.t - 5000) / 1000; while (m.time < t) V.step(m, 1 / 240);
    d.expect(stroke(m)); const e = d.push(s), up = d.leapt();
    if (up) V.leap(m, 'p0', 0.005, 0, cleanInput({ t: 'leap', soft: up === 'soft' }, ['racket']).soft);
    if (e) { const msg = cleanInput({ ...e, ago: d.ago }, ['racket']); V.swing(m, 'p0', msg, 0.005 + msg.ago / 1000); }
  }
}
const SERVES = { // [keys, which is the hit, how many of ten must come out as jump serves]
  overhand: [[[350, { elev: 115, elbow: 110 }], [150, {}], [190, { elev: 50, elbow: 20 }], DOWN], 2],
  'overhand in one go': [[[300, { elev: 115, elbow: 115 }], [190, { elev: 50, elbow: 20 }], DOWN], 1],
  'overhand from far back': [[[500, { elev: 120, elbow: 135, plane: 50, trunk: -20 }], [100, {}], [200, { elev: 50, elbow: 20, plane: 10, trunk: 10 }], DOWN], 2],
  underhand: [[[450, { elev: -30, elbow: 15 }], [260, { elev: 65, elbow: 30 }], [500, READY]], 1],
  'jump serve': [[[160, { elev: 110, elbow: 95 }], [200, {}], [170, { elev: 55, elbow: 20 }], DOWN], 2, true],
};
for (const [name, [keys, hit, jumps]] of Object.entries(SERVES)) test(`volleyball: the ball leaves with the hand, not later: ${name}`, () => {
  let good = 0, jumped = 0, n = 0;
  for (const pace of [2, 1.2, 0.75]) for (const grip of [10, 50, 90]) for (let i = 0; i < 4; i++) {
    const left = i % 2 === 1, r = random(i * 31 + grip), p = perform({ ...READY, grip }, person(keys, [hit], pace, r), { left, seed: i + 1, roll: i * 90 });
    const m = V.createMatch({ players: one(left), random: rng(i + 1) }); while (m.time < 0.6) V.step(m, 1 / 120); const start = m.time; feed(m, p.samples, start, left, (q) => (q.phase === 'serve' ? 'serve' : null));
    while (m.phase === 'serve' && m.time < 20) V.step(m, 1 / 240);
    const e = m.events.find((x) => x.kind === 'serve'), late = (e.t - start) * 1000 - p.strokes[hit].at; n++;
    if (late > -60 && late < 75) good++; if (e.label === 'Jump serve!') jumped++;
  }
  assert.ok(good >= n - 2, `${good} of ${n} on time`); if (jumps) assert.equal(jumped, n);
});

test('volleyball: the arm going back is no serve by itself, and a jump alone is none either', () => {
  for (const keys of [[[350, { elev: 115, elbow: 110 }]], [[160, { elev: 110, elbow: 95 }]]]) for (let i = 0; i < 8; i++) {
    const m = V.createMatch({ players: one(i % 2 === 1), random: rng(i + 1) }); while (m.time < 0.6) V.step(m, 1 / 120);
    feed(m, perform({ ...READY, grip: 60 }, keys, { left: i % 2 === 1, seed: i + 1, after: 250 }).samples, m.time, i % 2 === 1, () => 'serve'); assert.equal(m.phase, 'serve');
  }
});

/** A match in which p0 is about to play a ball of this kind that comes from a computer. */
function due(kind, seed, left = false) {
  for (let s = seed * 50; s < seed * 50 + 50; s++) {
    const m = V.createMatch({ players: one(left), random: rng(s) });
    while (m.phase !== 'over' && m.time < 60) {
      V.step(m, 1 / 120); const k = m.contact;
      if (m.phase === 'rally' && k?.seat === 0 && k.reach && !k.dive && k.kind === kind && k.t - m.time > 1.1) return m;
      if (m.phase === 'serve' && m.server === 0 && m.time - m.phaseAt > 1) V.swing(m, 'p0', { power: 0.6 });
      if (k?.seat === 0 && k.reach && m.time >= k.t) V.swing(m, 'p0', { power: 0.7 });
    }
  }
  return assert.fail('no such ball');
}
const HITS = { // [ball, start, keys, the hit, words that are right]
  'a gentle and a quick jump spike': ['spike', { ...READY, grip: 75 }, [[150, { elev: 115, elbow: 105 }], [60, {}], [170, { elev: 55, elbow: 20 }], DOWN], 2, [0, 2], /spike!/i],
  'a scoop after a dip': ['bump', { ...READY, grip: 75 }, [[260, { elev: 12, elbow: 30, grip: 55 }], [230, { elev: 60, elbow: 22 }], DOWN], 1, [1], /Perfect!|A bit/],
  'a set after getting under the ball': ['set', { ...READY, grip: 75 }, [[240, { elev: 55, elbow: 125 }], [240, { elev: 120, elbow: 40 }], DOWN], 1, [1], /Perfect!|A bit/],
};
for (const [name, [kind, start, keys, hit, slow, words]] of Object.entries(HITS)) test(`volleyball: ${name} is what counts, at its own moment`, () => {
  let right = 0, near = 0, n = 0;
  for (const pace of [1.5, 1, 0.75]) for (let i = 0; i < 8; i++) {
    const left = i % 2 === 1, m = due(kind, i + 1, left), k = m.contact, p = perform(start, person(keys, slow, pace, random(i + 5)), { left, seed: i + 1 }), h = p.strokes[hit], from = m.eventId, begin = k.t - (kind === 'spike' ? h.at : h.handAt) / 1000;
    const stroke = () => (kind === 'spike' ? 'over' : 'under'); let last = null; const step = p.samples.filter((s) => begin + (s.t - 5000) / 1000 >= m.time);
    feed(m, step.filter((s) => begin + (s.t - 5000) / 1000 < k.t + 0.12), begin, left, stroke); last = k.hit; while (m.time < k.t + 0.5) V.step(m, 1 / 120);
    const e = m.events.find((x) => x.id > from && x.seat === 0 && x.type === 'hit'); n++; if (e && words.test(e.label)) right++; if (last && Math.abs(last.e) * V.windowOf(m) < 0.17) near++;
  }
  assert.ok(right >= n - 2, `${right} of ${n} right`); assert.ok(near >= n - 4, `${near} of ${n} at the right moment`);
});

test('volleyball: a ball from a computer waits for a late hand, like every other ball, also for a dive', () => {
  let dives = 0;
  for (let s = 1; s <= 25; s++) {
    const m = V.createMatch({ players: one(false), random: rng(s) }); let seen = -1;
    while (m.time < 40 && m.phase !== 'over') {
      V.step(m, 1 / 120); const k = m.contact; if (m.phase === 'serve' && m.server === 0 && m.time - m.phaseAt > 1) V.swing(m, 'p0', { power: 0.6 });
      if (m.phase !== 'rally' || k?.seat !== 0 || !k.reach || m.time < k.t + V.windowOf(m) * 0.6 || seen === m.ballId) continue;
      seen = m.ballId; if (k.dive) dives++; assert.equal(V.swing(m, 'p0', { power: 0.6 }), 'hit', k.kind);
    }
  }
  assert.ok(dives > 0);
});

test('volleyball: the server\'s ball is never behind the body, for the camera of either side, full and split screen, with either hand', () => {
  for (const seat of [0, 1]) for (const left of [false, true]) for (const aspect of [16 / 9, 8 / 9, 4 / 3]) for (const up of [0, 0.3, 0.6, 1]) {
    const m = V.createMatch({ mode: 'versus', players: [...one(left), { id: 'p1', name: 'B', connected: true, handed: left ? 'left' : 'right' }] }), p = m.players.find((q) => q.human && q.team === seat), s = V.sideOf(seat);
    m.server = p.seat; for (let i = 0; i < 300; i++) V.step(m, 1 / 120);
    const b = V.serveHold(m, up), { z, up: high } = eyeOf(aspect), eye = { x: 0, y: high, z: s * z };
    // Where the line from the camera to the ball passes the body, and how high.
    const k = (p.z - eye.z) / (b.z - eye.z), x = eye.x + (b.x - eye.x) * k, y = eye.y + (b.y - eye.y) * k;
    assert.ok(Math.abs(x - p.x) > 0.4 + V.COURT.r || y > 1.95 + V.COURT.r, `side ${seat} left ${left} up ${up}: ${(x - p.x).toFixed(2)} ${y.toFixed(2)}`);
  }
});

test('volleyball: the ball goes up with the arm or the jump, and a friend\'s screen hears of it', () => {
  const m = V.createMatch({ players: one(false), random: rng(2) }); while (m.time < 0.6) V.step(m, 1 / 60);
  assert.equal(V.tossing(m, { x: 0, y: 0.8, f: 0.5 }), false); assert.equal(V.tossing(m, { x: 0, y: 0.7, f: -0.6 }), true); V.leap(m, 'p0'); V.step(m, 0.1); assert.equal(V.tossing(m), true);
  m.tossed = true; const copy = V.createMatch({ players: one(false) }); V.unpack(copy, JSON.parse(JSON.stringify(V.pack(m)))); assert.equal(copy.tossed, true);
});
