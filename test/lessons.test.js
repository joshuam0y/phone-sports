import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, HOLD } from '../js/catalog.js';
import { LESSONS, lessonKeys, lessonsFor, momentOf } from '../js/lessons.js';

test('every sport and mode has a lesson for everything the phone listens for', () => {
  for (const sport of CATALOG) for (const mode of sport.modes) {
    const kinds = lessonsFor(sport.id, mode.id);
    assert.ok(kinds.length, sport.id);
    for (const kind of kinds) { assert.ok(LESSONS[kind], kind); assert.ok(HOLD[kind], kind); }
    if (mode.id !== 'derby') for (const kind of sport.inputs) assert.ok(kinds.some((k) => k === kind || LESSONS[k].teaches === kind), `${sport.id} ${kind}`);
  }
  assert.deepEqual(lessonsFor('nonsense'), []);
});

test('the same motion in another sport is a new lesson', () => {
  assert.notDeepEqual(lessonKeys('tennis', 'easy'), lessonKeys('badminton', 'easy'));
  assert.deepEqual(lessonKeys('baseball', 'game'), ['baseball/bat', 'baseball/throw']);
});

test('lessons are short, in order, and within reach of the arm', () => {
  for (const [kind, { steps, frames }] of Object.entries(LESSONS)) {
    assert.equal(steps.length, 3, kind);
    for (const s of steps) assert.ok(s.length <= 72, `${kind}: ${s}`);
    assert.equal(frames[0].at, 0);
    assert.deepEqual([...new Set(frames.map((f) => f.step))], [0, 1, 2], kind);
    frames.forEach((f, i) => {
      if (i) assert.ok(f.at > frames[i - 1].at && f.step >= frames[i - 1].step, `${kind} ${i}`);
      const turn = f.turn ?? 0, x = -0.35 * Math.cos(turn), z = 0.35 * Math.sin(turn) + 0.53 * Math.sin(f.lean ?? 0);
      const reach = Math.hypot(f.h[0] - x, f.h[1] - (0.74 + 0.53 * Math.cos(f.lean ?? 0)), f.h[2] - z);
      assert.ok(reach < 0.79, `${kind} frame ${i} reaches ${reach.toFixed(2)}`);
      const cos = Math.abs(f.top.reduce((s, n, j) => s + n * f.scr[j], 0)) / (Math.hypot(...f.top) * Math.hypot(...f.scr));
      assert.ok(cos < 0.6, `${kind} frame ${i}: the screen cannot face where the top points`);
    });
  }
});

test('the loop runs smoothly from frame to frame', () => {
  for (const lesson of Object.values(LESSONS)) for (let t = 0; t < 20; t += 0.13) {
    const m = momentOf(lesson, t);
    assert.ok(m.k >= 0 && m.k <= 1 && m.a.at < m.b.at);
  }
});
