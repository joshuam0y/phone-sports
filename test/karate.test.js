// Martial Arts: the right move at the right moment, everybody at once, boards, and the last one standing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createKarate, BELTS, MODES, MOVES, HEARTS, BOARDS } from '../js/sports/karate-core.js';
import { rng } from '../js/scene-util.js';

const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: '#ff5a36', avatar: {}, connected: true }));
const PUNCH = { 1: 'jab', 2: 'hook', 3: 'upper' }, DT = 1 / 60;
/** Somebody who does everything `late` seconds after the moment; their phone needs `lag` more. */
function student(g, id, { late = 0.06, lag = 0, wrong = false, blocks = true, power = 0.8 } = {}) {
  const did = new Set(), post = []; let on = false;
  return () => {
    for (const n of g.notes) if (n.kind < 4 && !did.has(n.id) && g.clock >= n.at + late) { did.add(n.id); post.push([g.clock + lag, { t: 'box', punch: PUNCH[wrong ? n.kind % 3 + 1 : n.kind], power }]); }
    const hold = blocks && g.notes.some((n) => n.kind === 4 && g.clock > n.at - 0.3 && g.clock < n.at + 0.4); if (hold !== on) { on = hold; post.push([g.clock + lag, { t: 'guard', on }]); }
    if (g.phase === 'smash' && !did.has(`s${g.belt}`)) { did.add(`s${g.belt}`); post.push([g.clock + 0.3, { t: 'box', punch: 'hook', power }]); }
    while (post.length && post[0][0] <= g.clock) g.input(id, post.shift()[1], lag);
  };
}
function run(g, list, most = 200) { while (g.phase !== 'over' && g.clock < most) { for (const s of list) s(); g.update(DT); } return g; }

test('a belt test: everything right is every move, all boards and the win; about a minute and a half', () => {
  const g = createKarate({ mode: 'belts', players: people(2), random: rng(4) }); run(g, [student(g, 'p0', { power: 1 }), student(g, 'p1', { late: 0.3 })]);
  const [a, b] = g.people, all = BELTS.reduce((n, q) => n + q.n, 0); assert.equal(g.phase, 'over'); assert.ok(g.clock > 60 && g.clock < 125, `${g.clock}`);
  assert.equal(g.players[0].tally.clean, all); assert.ok(g.players[0].tally.great >= all - 1); assert.equal(g.players[0].tally.boards, 3 * BOARDS); assert.equal(g.players[1].tally.missed ?? 0, 0); assert.ok(a.points > b.points && b.points > 1000); assert.equal(g.result().rows[0].name, 'P0');
});
test('another move in time still counts a little; doing nothing counts nothing, and the game goes on to the end', () => {
  const g = createKarate({ mode: 'belts', players: people(2), random: rng(2) }); run(g, [student(g, 'p0', { wrong: true, blocks: false })]); assert.equal(g.phase, 'over'); assert.equal(g.people[1].points, 0); assert.ok(g.people[0].points > 300 && g.people[0].points < 2500, `${g.people[0].points}`);
});
test('somebody far away is judged by when they moved', () => {
  const g = createKarate({ mode: 'belts', players: people(2), random: rng(7) }); g.players[1].far = 0.35; run(g, [student(g, 'p0'), student(g, 'p1', { lag: 0.35 })]); assert.equal(g.players[1].tally.missed ?? 0, 0); assert.ok(g.players[1].tally.great >= g.players[0].tally.great - 2, `${g.players[1].tally.great} ${g.players[0].tally.great}`);
});
test('last one standing: three misses and you are out, it gets faster, and it ends', () => {
  const g = createKarate({ mode: 'last', players: people(3), random: rng(5) }); assert.equal(g.people[2].hearts, HEARTS); run(g, [student(g, 'p0'), student(g, 'p1', { wrong: true, blocks: false })]); assert.equal(g.phase, 'over'); assert.equal(g.people[2].hearts, 0); assert.equal(g.standing()[0].name, 'P0'); assert.ok(g.people[1].fell > g.people[2].fell);
  const alone = createKarate({ mode: 'last', players: people(1), random: rng(5) }); run(alone, []); assert.equal(alone.phase, 'over'); assert.ok(alone.clock < 25, `${alone.clock}`);
});
test('a move is never asked for more than twice in a row, and a phone that is gone gets a stand-in', () => {
  for (const { id } of MODES) for (let s = 1; s < 6; s++) { const g = createKarate({ mode: id, players: people(1), random: rng(s) }), seen = []; g.setConnected('p0', false); run({ get phase() { return g.phase; }, get clock() { return g.clock; }, update(dt) { g.update(dt); for (const n of g.notes) if (seen.at(-1)?.id !== n.id && !seen.some((q) => q.id === n.id)) seen.push(n); } }, []); for (let i = 2; i < seen.length; i++) assert.ok(!(seen[i].kind === seen[i - 1].kind && seen[i].kind === seen[i - 2].kind) , `${id} ${s} ${seen.slice(i - 2, i + 1).map((n) => MOVES[n.kind])}`); assert.equal(g.phase, 'over'); assert.ok(g.people[0].points > 0); }
});

test('the result says why somebody with fewer points won, and a tie is never called a win', () => {
  const g = createKarate({ mode: 'last', players: people(3), random: rng(5) }); run(g, [student(g, 'p0')]);
  const { rows } = g.result(); assert.match(rows[0].text, /^(Still standing|Out after \d+ s), \d+ points$/); assert.ok(rows.slice(1).every((r) => /^Out after \d+ s/.test(r.text)));
  const t = createKarate({ mode: 'belts', players: people(2), random: rng(2) }), said = []; run(t, [student(t, 'p0'), student(t, 'p1'), () => { for (const e of t.events) if (e[1] === 'over') said.push(e[2]); }]);
  for (const e of t.events) if (e[1] === 'over') said.push(e[2]); assert.equal(t.result().title, 'It’s a tie!'); assert.equal(said.at(-1), 'It’s a tie!');
});
