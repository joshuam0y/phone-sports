import test from 'node:test';
import assert from 'node:assert/strict';
import { createKarts } from '../js/sports/kart-core.js';
import { wrapAngle } from '../js/sports/kart-tracks.js';

const seeded = (s) => () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
const DRIVERS = { auto: { auto: true }, none: {}, good: { drift: true } };
/** A whole race by somebody who looks ahead, is a little late and wobbles. good: holds each drift for the big boost, then straightens. */
function race(mode, seed, d) {
  const random = seeded(seed), g = createKarts({ mode, players: [{ id: 'p0', name: 'P', color: '#123456', avatar: {} }], random }), k = g.karts[0], late = [];
  for (const id of [d.auto ? 'driftmode:auto' : 'driftmode:manual', 'done']) g.input('p0', { t: 'button', id });
  let bend = 0;
  for (let t = 0; !k.done && t < 260; t += 1 / 30) {
    if (g.phase === 'race') {
      const c = g.track.at(k.s + 16), b = g.track.at(k.s + 6).bend; let x = wrapAngle(Math.atan2(c.x - k.x, k.z - c.z) - k.dir) * 2 + (random() - 0.5) * 0.24;
      bend = Math.abs(b) > 0.012 ? bend + 1 : 0;
      if (d.drift && !k.drift && bend >= 5 && k.steer * Math.sign(b) > 0.24 && !k.air && k.boost <= 0.1) g.input('p0', { t: 'button', id: 'drift' });
      if (d.drift && k.drift) x = k.charge > 1.55 || (!bend && k.charge > 0.76) ? -0.05 * k.drift : k.drift * Math.max(0.23, x * k.drift);
      late.push(Math.max(-1, Math.min(1, x))); if (late.length > 4) g.input('p0', { t: 'steer', x: late.shift() });
      if (k.item && random() < 0.03) g.input('p0', { t: 'button', id: 'item' });
    }
    g.update(1 / 30);
  }
  return k.done;
}

test('drifting: good hands beat Automatic drift, and Automatic drift beats not drifting', () => {
  const sum = { auto: 0, none: 0, good: 0 };
  for (const mode of ['park', 'city', 'volcano', 'candy']) for (const who in DRIVERS) for (const seed of [977, 1954]) sum[who] += race(mode, seed, DRIVERS[who]) / 8;
  assert.ok(sum.good + 2 < sum.auto && sum.auto + 0.5 < sum.none, JSON.stringify(sum));
});
