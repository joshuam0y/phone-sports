import test from 'node:test';
import assert from 'node:assert/strict';
import { GyroZero } from '../js/gyro-zero.js';
import { createStream } from '../js/stream.js';
import { createDetector } from '../js/motion-more.js';

const STEP = 1000 / 60;
/** A phone whose gyro is off by `off`; shake: how much the hand trembles; turn: a real turn round the upright axis. */
function hand({ off = [0, 0, 0], shake = 0, turn = 0, seconds, start = 0, tip = 0 }, each) {
  for (let i = 0; i < seconds * 60; i++) {
    const w = (k) => shake * Math.sin(i * (0.9 + k * 0.37) + k), a = 0.4 + tip * i / 60 * Math.PI / 180;
    each({ t: start + i * STEP, rx: off[0] + w(0) + tip, ry: off[1] + w(1), rz: off[2] + w(2) + turn, gx: w(3) * 0.004, gy: -9.81 * Math.sin(a), gz: -9.81 * Math.cos(a) });
  }
}
const far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

test('on a table the resting error is learned within two seconds', () => {
  const z = new GyroZero(); let last; hand({ off: [2, -3, 1.5], seconds: 2 }, (s) => { last = z.fix(s); });
  assert.ok(Math.hypot(last.rx, last.ry, last.rz) < 0.7, JSON.stringify(last));
});
test('in a steady hand it is learned too, more slowly', () => {
  const z = new GyroZero(); hand({ off: [1.5, -2, 1], shake: 3, seconds: 16 }, (s) => z.fix(s));
  assert.ok(far(z.zero, [1.5, -2, 1]) < 0.6, z.zero.join());
});
test('a good gyro stays as it is, and real movement teaches nothing', () => {
  const good = new GyroZero(); hand({ shake: 3, seconds: 20 }, (s) => good.fix(s)); assert.ok(Math.hypot(...good.zero) < 0.3, good.zero.join());
  const turning = new GyroZero(); hand({ turn: 25, shake: 2, seconds: 5 }, (s) => turning.fix(s)); assert.deepEqual(turning.zero, [0, 0, 0]);
  const tipping = new GyroZero(); hand({ tip: 4, seconds: 5 }, (s) => tipping.fix(s)); assert.deepEqual(tipping.zero, [0, 0, 0]);
});
test('missing readings pass through', () => { const z = new GyroZero(), s = { t: 1, rx: null, ry: 0, rz: 0 }; assert.equal(z.fix(s), s); });
test('the pointer of a phone with a bad gyro stops creeping', () => {
  const drift = (fix) => {
    const z = new GyroZero(), d = createDetector({ kind: 'point', sport: 'donkey', handed: 'right', strength: 1 }), from = [];
    hand({ off: [0, 2.5, 2.5], seconds: 3 }, (s) => d.push(fix ? z.fix(s) : s));
    d.expect('centre9'); hand({ off: [0, 2.5, 2.5], seconds: 6, start: 3000 }, (s) => { d.push(fix ? z.fix(s) : s); from.push(d.point.x); });
    return Math.abs(from.at(-1));
  };
  const before = drift(false), after = drift(true); console.log(`creep in 6 s: ${before.toFixed(2)} before, ${after.toFixed(2)} after`);
  assert.ok(before > 0.15 && after < before * 0.25, `${before} ${after}`);
});
test('a stream says the last value again, and only the last', () => {
  const sent = [], jobs = new Map(); let n = 0;
  const stream = createStream((m) => sent.push(m), { later: (fn) => { jobs.set(++n, fn); return n; }, stop: (id) => jobs.delete(id) });
  stream(1); stream(2); for (const fn of jobs.values()) fn();
  assert.deepEqual(sent, [1, 2, 2, 2]);
});
