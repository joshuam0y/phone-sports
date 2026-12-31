// A flick with a real hand: the hand moves along and shakes what gravity says. However the phone is held, the flick must count, and steering must never be one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SteerDetector } from '../js/motion-kart.js';

const RAD = Math.PI / 180, ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }, noise = () => rnd() + rnd() + rnd() - 1.5;

/** path(ms) says [turned like a wheel, leaned back]; arm: metres from the wrist to the phone. */
function hits(path, ms, { arm = 0.09, any = true } = {}) {
  const d = new SteerDetector(), at = (t, i) => path(Math.max(0, t))[i]; let n = 0;
  for (let t = -1500; t < ms; t += 1000 / 60) {
    const a = at(t, 0) * RAD, b = at(t, 1) * RAD, level = -9.8 * Math.cos(b), back = (at(t + 4, 1) - at(t - 4, 1)) / 0.008, roll = (at(t + 4, 0) - at(t - 4, 0)) / 0.008, push = (at(t + 12, 1) - 2 * at(t, 1) + at(t - 12, 1)) * RAD / 0.012 ** 2;
    d.push({ t: t + 2000, rx: -Math.sin(a) * back + noise() * 6, ry: Math.cos(a) * back + noise() * 6, rz: -roll * Math.cos(b) + noise() * 6, gx: level * Math.cos(a) + noise() * 0.25, gy: level * Math.sin(a) + noise() * 0.25, gz: -9.8 * Math.sin(b) - arm * push + noise() * 0.25 });
    if (any ? d.flickedAnyhow() : d.flicked()) n++;
  }
  return n;
}
const flick = (tilt, back, size, ms) => (t) => [tilt, back + size * (t < 280 + ms ? ease((t - 200) / ms) : 1 - ease((t - 280 - ms) / 250))];

test('a flick counts once, however the phone is held and whichever way the hand moves', () => {
  for (const arm of [0.09, -0.09]) for (const tilt of [0, 30, 55, -55]) for (const back of [15, 40, 65]) for (const ms of [110, 170, 230]) {
    assert.equal(hits(flick(tilt, back, 30, ms), 1300, { arm }), 1, `toward you: held ${tilt}/${back}, ${ms} ms, arm ${arm}`);
    assert.equal(hits(flick(tilt, back, -30, ms), 1300, { arm }), 1, `away: held ${tilt}/${back}, ${ms} ms, arm ${arm}`);
    assert.equal(hits(flick(tilt, back, 30, ms), 1300, { arm, any: false }), 1, `kart: held ${tilt}/${back}, ${ms} ms, arm ${arm}`);
  }
});

test('steering hard, or leaning back slowly, is not a flick', () => {
  for (let k = 0; k < 40; k++) {
    const back = 20 + rnd() * 50, pace = 0.6 + rnd() * 1.4, far = 30 + rnd() * 35, sway = rnd() * 8;
    assert.equal(hits((t) => [far * Math.sin(t / 1000 * pace * 2 * Math.PI), back + sway * Math.sin(t / 1000 * pace * 2 * Math.PI + 1)], 8000), 0, `steering ${k}`);
  }
  for (const back of [30, 45, 60]) assert.equal(hits((t) => [0, back + 25 * ease(t / 900)], 2500), 0, `leaning ${back}`);
});
