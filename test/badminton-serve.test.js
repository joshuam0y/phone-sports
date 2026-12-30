import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/sports/rally-core.js';
import { rng } from '../js/scene-util.js';

/** Where a serve lands, seen by the server: across to the right, and how far past the net. */
function serve(power, aim, { left = false, seed = 1, mode = 'normal' } = {}) {
  const m = R.createMatch({ sportId: 'badminton', mode, players: [{ id: 'h', name: 'H', handed: left ? 'left' : 'right', connected: true }], random: rng(seed) });
  for (let i = 0; i < 60 && m.time - m.phaseAt < 0.6; i++) R.step(m, 1 / 60);
  m.server = 0; m.phase = 'serve';
  assert.equal(R.swing(m, 'h', { power, side: 'fore', aim }), 'serve');
  const id = m.shot.id; let last = null;
  for (let t = 0; t < 4 && m.shot?.id === id && m.phase === 'rally'; t += 1 / 120) { last = R.ballPos(m); m.contact = null; R.step(m, 1 / 120); }
  return { x: last.x, deep: -last.z, over: last.z < 0 };
}
const mean = (f) => { let a = 0; for (let s = 1; s <= 20; s++) a += f(s); return a / 20; };

test('badminton serve: a soft swing is short, a full one deep, and in between it is in between', () => {
  const [soft, half, full] = [0.2, 0.55, 0.95].map((p) => mean((seed) => serve(p, 0, { seed }).deep));
  assert.ok(soft + 0.8 < half && half + 0.8 < full, `${soft} ${half} ${full}`);
});

test('badminton serve: it goes where the player is turned to, for both hands, and always over the net', () => {
  for (const left of [false, true]) {
    const [a, b] = [-0.7, 0.7].map((aim) => mean((seed) => { const s = serve(0.6, aim, { seed, left }); assert.ok(s.over); return s.x; }));
    assert.ok(b - a > 0.8, `left ${left}: ${a} ${b}`);
  }
});
