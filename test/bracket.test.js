import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBracket, createCup, nextMatch, nth, pairOf, placesOf } from '../js/bracket.js';
import { createWaiting } from '../js/waiting.js';

const random = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const people = (n) => Array.from({ length: n }, (_, i) => ({ name: `P${i}`, color: '#123456', connected: true }));
const upTo = (c, want, most = 60) => { let r = null; for (let t = 0; t < most && r !== want; t += 0.05) r = c.tick(0.05); assert.equal(r, want); };

for (let n = 2; n <= 8; n++) test(`bracket for ${n}: everybody plays, the winner is first and everybody gets a place`, () => {
  for (let seed = 1; seed < 40; seed++) {
    const r = random(seed), br = createBracket(n, r), games = Array(n).fill(0);
    assert.equal(br.matches.length, { 2: 1, 3: 3, 4: 4 }[n] ?? n - 1);
    for (let i; (i = nextMatch(br)) >= 0;) {
      const [a, b] = pairOf(br, i);
      assert.ok(a >= 0 && b >= 0 && a !== b, `match ${i}: ${a} ${b}`);
      games[a]++; games[b]++;
      br.matches[i].winner = r() < 0.5 ? a : b; br.matches[i].score = [3, 5];
    }
    assert.ok(Math.min(...games) >= 1);
    const list = placesOf(br), final = br.matches.at(-1);
    assert.equal(final.name, 'Final');
    assert.equal(list[0].slot, final.winner); assert.deepEqual(list.slice(0, 2).map((p) => p.place), [1, 2]);
    assert.ok(pairOf(br, br.matches.length - 1).includes(list[1].slot));
    assert.deepEqual(list.map((p) => p.slot).sort(), Array.from({ length: n }, (_, i) => i));
    if (n === 3) assert.deepEqual(list.map((p) => p.place), [1, 2, 3]);
    if (n === 4) { assert.deepEqual(list.map((p) => p.place), [1, 2, 3, 4]); assert.equal(list[2].slot, br.matches[2].winner); }
  }
});
test('out in the same round: right guesses decide, then the closer match, otherwise they share the place', () => {
  const br = createBracket(8, Math.random, [0, 1, 2, 3, 4, 5, 6, 7]);
  for (let i; (i = nextMatch(br)) >= 0;) { br.matches[i].winner = Math.min(...pairOf(br, i)); br.matches[i].score = [5, 3]; }
  // Lower numbers always win, but the score is written as 5:3 for side a, so make the losers' share equal everywhere.
  for (const [i, m] of br.matches.entries()) m.score = pairOf(br, i)[0] === m.winner ? [5, 3] : [3, 5];
  const place = (bonus) => Object.fromEntries(placesOf(br, bonus).map((p) => [p.slot, p.place]));
  assert.deepEqual(place([]), { 0: 1, 1: 2, 2: 3, 3: 3, 4: 5, 5: 5, 6: 5, 7: 5 });
  assert.deepEqual(place([0, 9, 0, 1, 0, 0, 2, 0]), { 0: 1, 1: 2, 3: 3, 2: 4, 6: 5, 4: 6, 5: 6, 7: 6 }); // guesses never beat a round
  const i = br.matches.findIndex((m, k) => pairOf(br, k).includes(7)); br.matches[i].score = [5, 4];
  assert.equal(place([])[7], 5); assert.equal(place([])[4], 6);
});
test('the flow: show, play, show, and a result with places at the end', () => {
  for (let n = 3; n <= 8; n++) {
    const c = createCup({ players: people(n), random: random(n) });
    let played = 0;
    while (c.phase !== 'done') { for (let i = 0; i < n; i++) assert.ok(c.words(i).prompt && c.words(i).status); upTo(c, 'start'); played++; c.finish(played % 2, [2, 5]); }
    const r = c.result();
    assert.equal(played, c.bracket.matches.length); assert.equal(r.rows.length, n); assert.equal(r.rows.filter((x) => x.winner).length, 1);
    assert.equal(r.groups.flat().length, n); assert.match(r.title, /wins the cup/); assert.match(r.rows[1].text, /^2nd/);
  }
});
test('somebody who leaves loses the match, somebody who comes back in time plays', () => {
  const c = createCup({ players: people(5), random: random(3) });
  let [a, b] = c.pair();
  c.setHere(a, false); c.tick(0.05); c.setHere(a, true); upTo(c, 'start');
  c.setHere(a, false); upTo(c, 'forfeit', 9); assert.equal(c.missing, a); assert.equal(c.ahead([5, 0]), 1);
  c.finish(c.ahead([5, 0]), [5, 0], true); assert.equal(c.bracket.matches[0].winner, b);
  [a, b] = c.pair(); c.setHere(b, false); upTo(c, 'walkover'); assert.equal(c.bracket.matches[1].winner, a);
  for (let i = 0; i < 5; i++) c.setHere(i, false); // everybody has gone: it still ends
  for (let t = 0; t < 120 && c.phase !== 'done'; t += 0.05) if (c.tick(0.05) === 'forfeit') c.finish(c.ahead(), [0, 0], true);
  assert.equal(c.phase, 'done'); assert.equal(c.result().rows.length, 5);
});
test('guesses: only people who wait, once, only before the match, one point each', () => {
  const c = createCup({ players: people(4), random: random(5) }), [a, b] = c.pair(), [x, y] = [0, 1, 2, 3].filter((s) => s !== a && s !== b);
  assert.deepEqual(c.buttons(x), [], 'a moment of calm first'); for (let i = 0; i < 20; i++) c.tick(0.05);
  assert.deepEqual(c.buttons(a), []); assert.equal(c.input(a, `guess:${b}`), false); assert.equal(c.input(a, 'duck'), false);
  assert.equal(c.buttons(x).length, 2); assert.equal(c.input(x, 'duck'), false); assert.equal(c.input(x, `guess:${y}`), false);
  assert.ok(c.input(x, `guess:${b}`)); assert.equal(c.input(x, `guess:${a}`), false); assert.ok(c.input(x, 'duck')); assert.equal(c.words(x).prompt, `Go P${b}!`);
  upTo(c, 'start'); assert.equal(c.input(y, `guess:${b}`), false); assert.ok(c.buttons(y).every((q) => q.group === 'fun'));
  c.finish(1, [1, 3]);
  assert.deepEqual(c.news, [[x, true]]); assert.equal(c.waiting.bonus[x], 1); assert.equal(c.waiting.bonus[y], 0);
});
test('nobody is told a place before it is certain', () => {
  for (const n of [5, 8]) {
    const c = createCup({ players: people(n), random: random(n) });
    while (c.phase !== 'done') {
      upTo(c, 'start'); const [a, b] = c.pair(), name = c.match().name; c.finish(0, [5, 1]);
      if (c.phase !== 'done') { assert.doesNotMatch(c.words(b).status, /You are/); assert.match(c.words(b).status, new RegExp(`Out in the ${name}`, 'i')); assert.doesNotMatch(c.words(a).status, /Out/); }
    }
  }
});
test('the bracket goes sooner when everybody has guessed', () => {
  const c = createCup({ players: people(4), random: random(2) }); let t = 0;
  for (; c.phase === 'show'; t += 0.05) { c.tick(0.05); if (t > 1) for (let s = 0; s < 4; s++) c.input(s, `guess:${c.pair()[0]}`); }
  assert.ok(t > 4.5 && t < 5.5, `${t}`);
});
test('throwing is rate limited for one person and for the whole room', () => {
  const w = createWaiting({ n: 8, random: random(1) });
  let one = 0, all = 0;
  for (let t = 0; t < 10; t += 0.05) { w.tick(0.05); if (w.act(0, 'tomato')) one++; }
  assert.ok(one >= 10 && one <= 13, `${one}`);
  for (let t = 0; t < 10; t += 0.05) { w.tick(0.05); for (let i = 0; i < 8; i++) if (w.act(i, 'duck')) all++; }
  assert.ok(all <= 42, `${all}`); assert.equal(w.act(0, 'brick'), false); assert.equal(w.act(9, 'duck'), false); assert.ok(w.acts.length <= 10);
});
test('a watching screen sees the same cup, and nonsense changes nothing', () => {
  const host = createCup({ players: people(6), random: random(8) }), tv = createCup({ players: people(6), random: random(99) });
  upTo(host, 'start'); host.input([0, 1, 2, 3, 4, 5].find((s) => !host.playing(s)), 'duck'); host.finish(0, [4, 2]);
  assert.ok(tv.apply(JSON.parse(JSON.stringify(host.frame())))); assert.deepEqual(tv.frame(), host.frame()); assert.deepEqual(tv.pair(), host.pair());
  const good = JSON.stringify(tv.frame());
  for (const bad of [null, {}, { ...host.frame(), o: [0, 0, 1, 2, 3, 4] }, { ...host.frame(), i: 77 }, { ...host.frame(), i: 4 }, { ...host.frame(), m: host.frame().m.map(() => [5, 1, 1, 0]) }]) assert.equal(tv.apply(bad), false);
  assert.equal(JSON.stringify(tv.frame()), good);
  assert.deepEqual([1, 2, 3, 4, 11, 12].map(nth), ['1st', '2nd', '3rd', '4th', '11th', '12th']);
});
