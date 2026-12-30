import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/sports/rally-core.js';
import { MotionDetector } from '../js/motion.js';
import { rng } from '../js/scene-util.js';
import { EVERYDAY, STROKES, act, perform, random } from './arm-model.js';

const detector = (left, sport = 'badminton') => new MotionDetector({ kind: 'racket', sport, handed: left ? 'left' : 'right' });
const leaps = (samples, left, sport) => { const d = detector(left, sport); let n = 0; for (const s of samples) { d.push(s); if (d.leapt()) n++; } return n; };
const ready = { elev: 30, elbow: 95, grip: 75 };
const UP = { 'raising the arm': [170, { elev: 95, elbow: 80 }], 'flicking the forearm up': [150, { elev: 55, elbow: 125 }] };

for (const [name, [ms, to]] of Object.entries(UP)) test(`jump: ${name} quickly is felt, once`, () => {
  const r = random(3); let felt = 0, twice = 0;
  for (let i = 0; i < 60; i++) {
    const left = i % 2 === 1, key = Object.fromEntries(Object.entries(to).map(([k, v]) => [k, v * r.range(0.92, 1.08)]));
    const n = leaps(perform(ready, [[ms * r.range(0.85, 1.25), key]], { left, seed: i + 1 }).samples, left);
    if (n) felt++; if (n > 1) twice++;
  }
  assert.ok(felt >= 55, `felt ${felt} of 60`); assert.equal(twice, 0);
});

test('jump: not while walking or slowly lifting the phone, rarely in a flat stroke, and never in other sports', () => {
  for (const name of ['standing in guard, swaying', 'walking, arm hanging', 'walking, reading the phone']) {
    const e = EVERYDAY[name];
    for (let i = 0; i < 20; i++) assert.equal(leaps(perform(e.start, [[e.ms, {}]], { seed: i + 1, waves: e.waves }).samples, false), 0, name);
  }
  let slow = 0, flat = 0, tennis = 0; const r = random(8);
  for (let i = 0; i < 60; i++) {
    const left = i % 2 === 1;
    slow += leaps(perform(ready, [[600, { elev: 95, elbow: 80 }]], { left, seed: i + 1 }).samples, left);
    flat += leaps(act(STROKES.badminton.drive, r, { left }).samples, left);
    tennis += leaps(act(STROKES.tennis['serve with racket drop'], r, { left }).samples, left, 'tennis');
  }
  assert.equal(slow, 0); assert.ok(flat <= 6, `${flat} in 60 drives`); assert.equal(tennis, 0);
});

/** The same high shuttle, hit with and without a jump. */
function high(jump, early = false) {
  for (let seed = 1; seed < 60; seed++) {
    const m = R.createMatch({ sportId: 'badminton', mode: 'normal', players: [{ id: 'h', name: 'H', connected: true }], random: rng(seed) }), p = m.players[0];
    for (let i = 0; i < 60 * 60 && m.phase !== 'over'; i++) {
      R.step(m, 1 / 60);
      if (m.phase === 'serve' && m.server === 0 && m.time - m.phaseAt > 0.6) R.swing(m, 'h', { power: 0.9, side: 'fore' }, 0);
      const k = m.contact; if (!k || k.seat !== 0 || !k.high || k.y < 1.75 || k.t - m.time < 0.6) continue;
      while (m.time < k.t - 0.4) R.step(m, 1 / 120);
      if (jump) assert.equal(R.leap(m, 'h'), true);
      const first = early ? R.swing(m, 'h', { power: 0.7, side: 'over', lift: 0.8 }, 0) : null;
      while (m.time < k.t) R.step(m, 1 / 120);
      const air = R.leapHeight(p, m.time), id = m.shot.id;
      R.swing(m, 'h', { power: 0.9, side: 'over', lift: -0.2 }, 0);
      for (let j = 0; j < 60 && m.shot.id === id; j++) R.step(m, 1 / 120);
      return { m, first, air, shot: m.shot, label: m.events.filter((e) => e.type === 'hit').at(-1).label, land: m.shot.events[0].u };
    }
  }
  assert.fail('no high shuttle');
}

test('jump smash: a jump and then a swing down is faster than a smash from the floor', () => {
  const plain = high(false), jumped = high(true);
  assert.equal(plain.shot.kind, 'smash'); assert.ok(!plain.shot.leap); assert.equal(plain.air, 0);
  assert.equal(jumped.shot.kind, 'smash'); assert.equal(jumped.shot.leap, true); assert.equal(jumped.label, 'Jump smash!');
  assert.ok(jumped.air > 0.3, `in the air at the hit: ${jumped.air}`);
  assert.ok(jumped.land < plain.land * 0.92, `${jumped.land} against ${plain.land} s`);
});

test('jump smash: the flick up itself is not taken for a swing that came too early', () => {
  const r = high(true, true);
  assert.equal(r.first, 'setup'); assert.equal(r.label, 'Jump smash!');
  assert.equal(high(false, true).first, 'early');
});

test('jump: only in a badminton rally, once at a time, and watching screens see it', () => {
  const { m } = high(true), p = m.players[0];
  assert.equal(R.leap(m, 'h'), false, 'still in the air');
  assert.equal(R.leap(m, 'nobody'), false);
  const copy = R.createMatch({ sportId: 'badminton', mode: 'normal', players: [{ id: 'h', name: 'H' }] });
  R.unpack(copy, JSON.parse(JSON.stringify(R.pack(m)))); assert.ok(Math.abs(copy.players[0].leapAt - p.leapAt) < 0.01);
  const tennis = R.createMatch({ sportId: 'tennis', mode: 'normal', players: [{ id: 'h', name: 'H' }] }); tennis.phase = 'rally';
  assert.equal(R.leap(tennis, 'h'), false);
});
