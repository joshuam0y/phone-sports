// Whole cups in the racket sports and boxing, played by simulated people.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/sports/rally-core.js';
import { createBoxing } from '../js/sports/boxing-core.js';
import { createCup } from '../js/bracket.js';
import { rng } from '../js/scene-util.js';

const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: '#f00', connected: true })), DT = 1 / 60;
/** One match between two people who swing with a timing error of about sigma seconds. */
function match(m, r, sigma = 0.08) {
  const g = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()), start = m.time;
  let key = null, todo = null;
  while (m.phase !== 'over' && m.time - start < 400) {
    R.step(m, DT);
    const k = m.contact;
    if (k && k !== key) { key = k; todo = { t: k.t + g() * sigma, id: m.players[k.seat].id, side: k.high ? 'over' : k.fore ? 'fore' : 'back' }; }
    if (m.phase === 'serve' && m.time - m.phaseAt > 1.6) R.swing(m, m.players[m.server].id, { power: 0.6, side: 'fore' }, 0);
    if (todo && m.time >= todo.t) { R.swing(m, todo.id, { power: 0.5 + r() * 0.4, side: todo.side, lift: g() * 0.2, spin: 0 }, 0); todo = null; }
  }
  return m.time - start;
}
for (const sportId of Object.keys(R.SPORT)) for (const n of [3, 8]) test(`${sportId}: a cup with ${n}`, () => {
  const r = rng(n * 3 + 1), all = people(n), cup = createCup({ players: all, random: r }), two = () => cup.pair().map((s) => all[s]), times = [];
  const m = R.createMatch({ sportId, mode: 'versus', players: two(), random: r, rules: R.cupRules(sportId, n) });
  while (cup.phase !== 'done') {
    while (cup.tick(DT) !== 'start') R.hold(m, DT);
    assert.equal(m.phase, 'serve'); times.push(Math.round(match(m, r))); assert.equal(m.phase, 'over'); assert.notEqual(m.total[0], m.total[1]);
    const id = m.players[m.winner].id; cup.finish(m.winner, m.total);
    assert.equal(all[cup.bracket.matches[times.length - 1].winner].id, id);
    if (cup.phase !== 'done') { R.restart(m, two()); assert.deepEqual([m.phase, m.score, m.winner, m.players.map((p) => p.id)], ['serve', [0, 0], null, two().map((p) => p.id)]); }
  }
  console.log(sportId, n, times.join(' '), 's');
  assert.ok(Math.max(...times) < 135, times.join()); assert.ok(times.reduce((a, b) => a + b) / times.length > 20);
});
/** n people; the base match may still hold fewer, so the rest is taken from the game itself. */
function boxing(n, bot) {
  const r = rng(n + 5), g = createBoxing({ mode: 'versus', players: people(n), random: r }); let t = 0;
  for (; t < 700 && g.phase !== 'over'; t += DT) { bot?.(g, r); g.update(DT); }
  assert.equal(g.phase, 'over'); assert.equal(g.cup.phase, 'done'); assert.equal(g.cup.result().rows.length, g.players.length); assert.notEqual(g.box[0].points, g.box[1].points);
  return [g, t];
}
const punch = (g, r) => { if (g.phase === 'fight') g.box.forEach((f) => { if (r() < 0.03) g.input(g.players[f.who].id, { t: 'box', punch: ['jab', 'hook', 'upper'][Math.floor(r() * 3)], power: r() }); }); };
for (const n of [3, 4, 5, 8]) test(`boxing: a cup with ${n}`, () => { const [g, t] = boxing(n, punch); console.log('boxing', g.players.length, Math.round(t), 's', g.cup.result().rows.map((x) => x.name).join(' ')); assert.ok(t < 480); });
test('boxing: nobody does anything, and there is still a winner', () => { boxing(4); });
test('boxing: people who leave', () => {
  let left = false;
  const [g] = boxing(4, (g, r) => { const s = g.cup.pair()[0]; if (!left && g.phase === 'fight' && g.left < 30) { left = g.players[s].id; g.cup.setHere(s, false); g.setConnected(left, false); } punch(g, r); });
  assert.ok(g.cup.bracket.matches[0].walk); assert.notEqual(g.players[g.cup.bracket.matches[0].winner].id, left);
  boxing(4, (g) => { for (const p of g.players) if (g.clock > 20) { g.cup.setHere(g.players.indexOf(p), false); g.setConnected(p.id, false); } });
});
