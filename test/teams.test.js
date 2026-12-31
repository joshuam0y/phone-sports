// Friends: one team or against each other, who is with whom, two times ready, a vote on the track, and screens that stay on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CATALOG, fitting, groupMode, groupVotes, modesFor, nameOf, sidesOf, sportById } from '../js/catalog.js';
import { hasTeams, inOrder, swapped, teamsOf } from '../js/teams.js';
import { createAwake } from '../js/awake.js';
import { WON_TIME, SETTLE, cardOf, cleanVote, createVote, questionOf } from '../js/vote.js';
import { createBasketball } from '../js/sports/basketball-core.js';
import { createMatch } from '../js/sports/rally-core.js';

const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: '#fff', connected: true }));
const ids = (list) => list.map((p) => p.id);

test('together or against each other: both are offered wherever there are teams, and against is the usual one', () => {
  for (const id of ['tennis', 'pickleball', 'badminton', 'tabletennis', 'volleyball', 'airhockey', 'basketball', 'hunting']) {
    const s = sportById(id), sides = sidesOf(s, 2);
    assert.ok(sides, id); assert.equal(sidesOf(s, 1), null);
    assert.ok(sides.against.includes(groupMode(id, 2)), id);
  }
  assert.equal(sidesOf(sportById('golf'), 2), null);
  assert.equal(sidesOf(sportById('tennis'), 4), null, 'four people fill the court');
});
test('with friends the computer is always normal; alone every level is there', () => {
  for (const s of CATALOG) for (let n = 2; n <= 8; n++) if (s.modes.some((m) => m.id === 'normal')) assert.ok(!modesFor(s, n).some((m) => ['easy', 'hard'].includes(m.id)), s.id);
  assert.ok(modesFor(sportById('tennis'), 1).some((m) => m.id === 'hard'));
  assert.equal(fitting('tennis', 'hard', 2), null); assert.equal(fitting('tennis', 'hard', 1), 'hard'); assert.equal(fitting('tennis', 'normal', 2), 'normal');
  assert.equal(nameOf(sportById('tennis').modes[1], 2), 'Together'); assert.equal(nameOf(sportById('tennis').modes[1], 1), 'Computer: normal');
});
test('2 on 2 together: the friends are one team, computers the other', () => {
  for (const n of [2, 3, 4]) {
    const g = createBasketball({ mode: 'mates', players: people(n), jump: true }); assert.equal(g.size, 2);
    assert.deepEqual(g.bodies.filter((b) => !b.cpu).map((b) => b.team), Array(n).fill(0)); assert.equal(g.bodies.filter((b) => b.cpu && b.team === 1).length, 2);
  }
});
test('teams: swapping two people swaps their places, and the seats of the sport follow', () => {
  const four = people(4); assert.deepEqual(teamsOf(four).map(ids), [['p0', 'p2'], ['p1', 'p3']]);
  const order = swapped(four, 'p0', 'p3'), now = inOrder(four, order);
  assert.deepEqual(teamsOf(now).map((t) => ids(t).sort()), [['p2', 'p3'], ['p0', 'p1']]);
  assert.equal(swapped(four, 'p0', 'p2'), null); assert.equal(swapped(four, 'p0', 'nobody'), null);
  assert.deepEqual(ids(inOrder([...four, { id: 'new' }], order)).at(-1), 'new'); assert.deepEqual(ids(inOrder(four, [])), ids(four));
  const m = createMatch({ sportId: 'tennis', mode: 'doubles', players: now });
  assert.equal(new Set(m.players.filter((p) => ['p2', 'p3'].includes(p.id)).map((p) => p.team)).size, 1);
  assert.ok(hasTeams({ sport: 'volleyball', mode: 'versus' }, 4)); assert.ok(!hasTeams({ sport: 'volleyball', mode: 'normal' }, 4)); assert.ok(!hasTeams({ sport: 'tennis', mode: 'versus' }, 4), 'that is a cup');
  assert.ok(hasTeams({ sport: 'karts', mode: 'park', options: { way: 'teams' } }, 4)); assert.ok(!hasTeams({ sport: 'karts', mode: 'park', options: { way: 'race' } }, 4)); assert.ok(!hasTeams({ sport: 'volleyball', mode: 'versus' }, 2));
});
const settle = (v, card) => { for (const id of ['a', 'b']) v.tap(id, v.ballot, card); for (let t = 0; t < SETTLE + WON_TIME + 0.3; t += 0.1) v.tick(0.1); };
test('the vote asks together or against each other', () => {
  const only = [sportById('tennis')], v = createVote({ catalog: only, random: () => 0.4 }); v.setVoters(['a', 'b']);
  settle(v, 0); assert.equal(v.frame().step, 'kind'); settle(v, v.frame().cards.length - 1); settle(v, 0); const f = v.frame();
  assert.equal(f.step, 'side'); assert.match(questionOf(f), /together or against/); assert.equal(cardOf(f, 0).name, 'Together'); assert.deepEqual(cleanVote(f).cards, ['together', 'against']);
  settle(v, 0); assert.equal(v.frame().step, 'option', 'no question about the level'); settle(v, 0); assert.equal(v.result.mode, 'normal');
});
test('the host picks karts, everybody votes on the track', () => {
  const v = createVote({ start: 'mode', sport: 'karts', options: { way: 'teams' }, random: () => 0.3 }); v.setVoters(['a', 'b']);
  const f = v.frame(); assert.equal(f.step, 'mode'); assert.equal(questionOf(f), 'Karts: which track?'); settle(v, 1);
  assert.deepEqual(v.result, { type: 'one', sport: 'karts', mode: f.cards[1], options: { way: 'teams' } });
});
test('the host picks a game, everybody votes on how to play it; the court is not asked as well', () => {
  const v = createVote({ start: 'mode', sport: 'basketball', options: {}, random: () => 0.3 }); v.setVoters(['a', 'b']);
  assert.equal(v.frame().step, 'side'); settle(v, 1); const f = v.frame(); assert.equal(f.step, 'mode'); assert.deepEqual(f.cards, ['racks', 'one', 'two', '?']);
  settle(v, 2); assert.equal(v.result.mode, 'two'); assert.equal(v.result.options, undefined);
  const h = createVote({ start: 'mode', sport: 'hunting', options: {}, random: () => 0.3 }); h.setVoters(['a', 'b']); assert.deepEqual(h.frame().cards, ['hunting', 'fishing'], 'one spot, two games'); settle(h, 0); settle(h, 0); assert.equal(h.result.mode, 'team');
  const g = createVote({ start: 'mode', sport: 'golf', options: {}, random: () => 0.3 }); g.setVoters(['a', 'b']); assert.deepEqual(g.frame().cards, ['golf', 'frisbee']); settle(g, 0); assert.equal(g.frame().step, 'mode');
  assert.ok(groupVotes(sportById('hunting'), 2)); assert.ok(!groupVotes(sportById('hunting'), 1)); assert.ok(!groupVotes(sportById('tower'), 4), 'one way only');
});
test('two times ready: the demo has no Skip, and the game waits for everybody to try', () => {
  const read = (f) => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
  assert.ok(!/>Skip</.test(read('try-sheet.js')));
  assert.match(read('phone-arcade.js'), /onDone: \(n\) => \{ send\(\{ t: 'tried', n \}\)/);
  assert.match(read('main.js'), /if \(brief && !mayStart\(\)\) return;/);
});
test('a screen stays on: asked again when the lock is lost, and a silent film when it is refused', async () => {
  const heard = {}, doc = { visibilityState: 'visible', addEventListener: (t, f) => { heard[t] = f; } }; let asked = 0, lock, want = true, refuse = false;
  const nav = { wakeLock: { request: async () => { asked++; if (refuse) throw new Error('low battery'); return (lock = { released: false, release: async () => { lock.released = true; } }); } } };
  const film = { paused: true, play: async () => { film.paused = false; }, pause: () => { film.paused = true; } }, a = createAwake({ wanted: () => want, nav, doc, film: () => film });
  await a.look(); assert.ok(a.held); await a.look(); assert.equal(asked, 1);
  lock.released = true; await heard.visibilitychange(); assert.equal(asked, 2); assert.ok(a.held);
  lock.released = true; refuse = true; await a.look(); assert.ok(!a.held); heard.click(); assert.ok(a.filming);
  want = false; await a.look(); assert.ok(!a.filming);
});
test('a spot with more than one game: friends vote on which one, somebody alone picks one', () => {
  const v = createVote({ start: 'mode', sport: 'tennis', options: { court: 'beach' }, random: () => 0.3 }); v.setVoters(['a', 'b']);
  assert.equal(v.frame().step, 'game'); assert.deepEqual(v.frame().cards, ['tennis', 'pickleball', 'badminton', 'tabletennis']);
  settle(v, 3); assert.equal(v.frame().sport, 'tabletennis'); assert.equal(v.frame().step, 'side'); settle(v, 0);
  while (!v.result) settle(v, 0);
  assert.equal(v.result.sport, 'tabletennis'); assert.equal(v.result.options, undefined, 'the court of another game does not come along');
  const one = createVote({ start: 'mode', sport: 'hunting', options: {}, alone: true, random: () => 0.3 }); one.setVoters(['a']);
  one.tap('a', one.ballot, 1); for (let i = 0; i < 400 && !one.result; i++) one.tick(1 / 30);
  assert.equal(one.result.sport, 'fishing'); assert.ok(one.result.mode);
  assert.ok(createVote({ start: 'mode', sport: 'basketball', options: {} }), 'a game with its own spot is asked as before');
});
