// Somebody new while a game is running: every sport that lets them in, from the first moment it does to the last score.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDarts } from '../js/sports/darts-core.js';
import { createArchery } from '../js/sports/archery-core.js';
import { createBowling } from '../js/sports/bowling-core.js';
import { createBaseball } from '../js/sports/baseball-core.js';
import { createDonkey } from '../js/sports/donkey-core.js';
import { createHunt } from '../js/sports/hunt-core.js';
import { createOutdoors } from '../js/sports/outdoors-core.js';
import { createFrisbee } from '../js/sports/frisbee-core.js';
import { createBasketball } from '../js/sports/basketball-core.js';
import { createSword } from '../js/sports/sword-core.js';
import { createShell } from '../js/sports/shell.js';

const P = (i) => ({ id: `p${i}`, name: ['Josh', 'Mom', 'Dad', 'Gran', 'Eve', 'Fay', 'Gus', 'Hal'][i], color: '#2878e0', handed: 'right' });
const some = (n) => Array.from({ length: n }, (_, i) => P(i));
function seeded(seed = 5) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
/** Runs until `stop`, or fails. dt is a tenth of a second at most, see tick. */
function run(g, stop, most = 6000) { let t = 0; while (!stop()) { g.update(0.05); if ((t += 0.05) > most) assert.fail(`still ${g.phase} after ${most} s`); } }
/** Asks again and again, as the big screen does. */
function letIn(g, p) { let r = false; run(g, () => (r = g.join(p)) !== false); return r; }

const turns = {
  'darts party': (n) => createDarts({ mode: 'party', players: some(n), random: seeded() }),
  'darts high': (n) => createDarts({ mode: 'high', players: some(n), random: seeded() }),
  'darts 301': (n) => createDarts({ mode: '301', players: some(n), random: seeded() }),
  'archery six': (n) => createArchery({ mode: 'six', players: some(n), random: seeded() }),
  'archery three': (n) => createArchery({ mode: 'three', players: some(n), random: seeded() }),
  'bowling full': (n) => createBowling({ mode: 'full', players: some(n), random: seeded(), pinfall: (had) => Math.min(had, 4) }),
  'bowling short': (n) => createBowling({ mode: 'short', players: some(n), random: seeded(), pinfall: (had) => Math.min(had, 4) }),
  'home run derby': (n) => createBaseball({ mode: 'derby', players: some(n), random: seeded() }),
};
const together = {
  donkey: (n) => createDonkey({ players: some(n), random: seeded() }),
  fishing: (n) => createOutdoors({ mode: 'fish', players: some(n), random: seeded() }),
  'hunting points': (n) => createHunt({ mode: 'points', players: some(n), random: seeded() }),
  'hunting team': (n) => createHunt({ mode: 'team', players: some(n), random: seeded() }),
  'frisbee rings': (n) => createFrisbee({ mode: 'rings', players: some(n), random: seeded() }),
  'disc golf': (n) => createFrisbee({ mode: 'course', players: some(n), random: seeded() }),
  'three point contest': (n) => createBasketball({ mode: 'racks', players: some(n), random: seeded() }),
  'slice it': (n) => createSword({ mode: 'slice', players: some(n), random: seeded() }),
};

for (const [name, make] of Object.entries({ ...turns, ...together })) {
  for (const n of [1, 2]) test(`${name}: somebody new comes in with ${n} playing, and it ends with everybody in the results`, () => {
    const g = make(n);
    run(g, () => g.clock > 8 || g.turn > 0 || g.eventId > (g.card ? 4 : 12));
    const before = g.frame();
    assert.equal(letIn(g, P(n)), true);
    assert.equal(g.players.length, n + 1);
    const f = g.frame();
    for (const [k, v] of Object.entries(before)) if (Array.isArray(v) && v.length === n && ['score', 'pts', 'rolls', 'on', 'kg', 'derby'].includes(k)) assert.equal(f[k].length, n + 1, k);
    run(g, () => g.phase === 'over');
    const r = g.result();
    assert.ok(r.rows.some((row) => row.name === P(n).name), JSON.stringify(r.rows));
    assert.ok(g.stats().rows.length === n + 1);
    assert.equal(g.join(P(n + 1)), null, 'nobody comes in when it is over');
  });
}

test('in turns: the new one gets a turn in the round that is going, and the length does not change', () => {
  const d = turns['darts party'](2), rounds = d.rounds;
  run(d, () => d.round === 2 && d.phase === 'intro'); assert.equal(d.join(P(2)), true);
  run(d, () => d.round === 3 || d.phase === 'over'); assert.equal(d.players[2].turns, 1); assert.equal(d.rounds, rounds);
  const a = turns['archery six'](2);
  run(a, () => a.current.shot === 2 && a.phase === 'intro'); a.join(P(2)); assert.equal(a.players[2].score, 0);
  run(a, () => a.phase === 'over'); assert.deepEqual(a.players.map((p) => p.shot), [6, 6, 6]); assert.equal(a.players[2].tally.arrows, 4);
  const b = turns['bowling full'](1);
  run(b, () => b.card(b.players[0]).index === 3 && b.phase === 'intro' && b.fresh); b.join(P(1));
  assert.equal(b.card(b.players[1]).index, 3); assert.equal(b.card(b.players[1]).total, 0); assert.ok(!b.players[1].tally, 'frames before do not count as missed balls');
  run(b, () => b.phase === 'over'); assert.equal(b.card(b.players[1]).total, 7 * 8);
  const h = turns['home run derby'](2);
  run(h, () => h.players[1].pitches === 5 && h.phase === 'change'); h.join(P(2)); assert.equal(h.players[2].pitches, 5);
  run(h, () => h.phase === 'over'); assert.ok(h.players.every((p) => p.pitches === h.each));
});

test('nobody is let in while somebody aims or a ball rolls', () => {
  const d = turns['darts party'](2); run(d, () => d.phase === 'ready'); d.input('p0', { t: 'aim', on: true, x: 0, y: 0 }); assert.equal(d.join(P(2)), false);
  const b = turns['bowling full'](2); run(b, () => b.phase === 'ready'); assert.equal(b.join(P(2)), false); assert.equal(b.players.length, 2);
});

test('disc golf: each missed hole costs the most that one can cost', () => {
  const g = together['disc golf'](2); run(g, () => g.stage === 2 && g.phase === 'intro'); g.join(P(2));
  assert.equal(g.players[2].score, 12); assert.deepEqual(g.players[2].card, [6, 6, 0]);
});

test('the three point contest gives a group and a full clock to somebody new', () => {
  const g = together['three point contest'](2); run(g, () => g.phase === 'play'); assert.equal(g.heats, 1);
  g.join(P(2)); assert.equal(g.heats, 2); assert.equal(g.players[2].heat, 1); assert.equal(g.active(2), false);
  g.join(P(3)); assert.equal(g.heats, 2, 'they shoot together');
  run(g, () => g.heat === 1 && g.phase === 'play'); assert.ok(g.left > 69); assert.ok(g.active(2) && g.active(3) && !g.active(0));
});

test('Beat the crowd: from the next stage on, next to the others', () => {
  const g = createSword({ mode: 'crowd', players: some(1), random: seeded() });
  run(g, () => g.phase === 'fight'); assert.equal(g.join(P(1)), false, 'not in the middle of a fight');
  run(g, () => { for (const m of g.men) if (m.kind) m.gone = 2; else { m.hp = 1; m.down = 0; } return g.onward; });
  assert.equal(g.join(P(1)), true);
  const people = g.men.filter((m) => m.who >= 0); assert.deepEqual(people.map((m) => m.who), [0, 1]); assert.ok(Math.abs(people[1].z + g.dist) < 0.1);
  run(g, () => g.phase === 'fight'); assert.equal(g.wave, 2); assert.equal(g.slotOf('p1'), 1);
  run(g, () => g.phase === 'over'); assert.equal(g.result().rows.length, 2);
});

test('one against one, teams, hearts and the last seconds: they wait for the next game', () => {
  for (const mode of ['duel', 'fight', 'melee']) assert.equal(createSword({ mode, players: some(2), random: seeded() }).join?.(P(2)) ?? null, null, mode);
  for (const mode of ['sides', 'hearts']) assert.equal(createHunt({ mode, players: some(2), random: seeded() }).join(P(2)), null, mode);
  assert.equal(createBaseball({ mode: 'inning', players: some(2), random: seeded() }).join(P(2)), null);
  const f = together.fishing(1); run(f, () => f.phase === 'play' && f.left() < 5); assert.equal(f.join(P(1)), null);
  const q = createHunt({ mode: 'draw', players: some(2), random: seeded() }); run(q, () => q.duel?.id >= 0 && !q.duel.over); assert.equal(q.join(P(2)), false, 'not in the middle of a round'); assert.equal(letIn(q, P(2)), true);
});

test('the screen is built again with everybody, and says nothing twice', () => {
  const said = [], view = { event() {}, render() {}, resize() {}, dispose() {} };
  const shell = (g) => createShell({ id: 'darts', g, view, send() {}, toast: (t) => said.push(t), react() {}, hud: () => ({ info: '' }), phoneState: () => ({}) });
  const g = turns['darts party'](2), first = shell(g); first.update(0.05); assert.equal(said.length, 1);
  assert.equal(first.join(P(2)), true); const again = shell(first.game); again.update(0.05); assert.equal(said.length, 1);
  assert.equal(again.snapshot().score.length, 3); assert.ok(again.phoneState('p2').status !== undefined);
});
