// The group vote: questions, pointing, ties and what comes out of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, cleanOptions, modesFor, optionsFor, sidesOf, sportById, KINDS, kindOf } from '../js/catalog.js';
import { CARDS, HOLD_TIME, SETTLE, SURPRISE, VOTE_TIME, WON_TIME, cardAt, cardOf, cleanVote, columnsOf, createVote, hopPlan, modeCards, pickGames, questionOf, wordsOf } from '../js/vote.js';

function seeded(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; }
const DT = 1 / 30;
const run = (v, seconds, each = () => {}) => { for (let t = 0; t < seconds && !v.result; t += DT) { each(); v.tick(DT); } };
const until = (v, ok, limit = 60) => { for (let t = 0; t < limit && !ok(); t += DT) v.tick(DT); assert.ok(ok(), 'never got there'); };
const start = (ids, options = {}) => { const v = createVote({ random: seeded(7), ...options }); v.setVoters(ids); return v; };
const all = (v, ids, card) => { for (const id of ids) v.tap(id, v.ballot, card); };
const next = (v) => { const n = v.ballot; until(v, () => v.ballot !== n || v.result); };

test('the games on the cards fit, are all different, and played ones come last', () => {
  for (let n = 2; n <= 8; n++) for (const contest of [false, true]) {
    const list = pickGames(CARDS, { players: n, contest, random: seeded(n) });
    assert.equal(new Set(list).size, CARDS);
    for (const id of list) assert.ok(modesFor(sportById(id), n, contest).length);
  }
  const played = CATALOG.slice(0, CATALOG.length - 5).map((s) => s.id);
  assert.ok(pickGames(4, { players: 3, played, random: seeded(1) }).every((id) => !played.includes(id)));
  assert.equal(pickGames(4, { players: 3, played: CATALOG.map((s) => s.id), random: seeded(1) }).length, 4);
});

test('modes: four cards at most, known ones, nothing cooperative in a tournament', () => {
  for (const s of CATALOG) for (let n = 2; n <= 8; n++) for (const contest of [false, true]) {
    const cards = modeCards(s, { players: n, contest, random: seeded(n) }), fit = modesFor(s, n, contest).map((m) => m.id);
    assert.ok(cards.length >= 1 && cards.length <= CARDS, `${s.id} ${n}`);
    assert.equal(new Set(cards).size, cards.length);
    for (const c of cards) assert.ok(c === SURPRISE || fit.includes(c), `${s.id} ${c}`);
    assert.ok(cards[0] !== SURPRISE);
  }
  assert.ok(!modesFor(sportById('tennis'), 2, true).some((m) => ['easy', 'normal', 'hard'].includes(m.id)));
  assert.deepEqual(modesFor(sportById('tennis'), 6).map((m) => m.id), ['versus']);
  assert.ok(!modesFor(sportById('bowling'), 8).some((m) => m.id === 'full'));
  const four = ['a', 'b', 'c', 'd']; assert.deepEqual(modeCards({ id: 'four', modes: four.map((id) => ({ id, name: id })) }, { players: 3 }), four);
  const tracks = modeCards(sportById('karts'), { players: 3, random: seeded(4) }); assert.equal(tracks.length, CARDS); assert.equal(tracks.at(-1), SURPRISE); // eight tracks: three of them, or a surprise
  assert.equal(new Set(Array.from({ length: 40 }, (_, i) => modeCards(sportById('karts'), { players: 3, random: seeded(i + 1) }).slice(0, 3)).flat()).size, 8, 'every track has its turn');
  assert.equal(modeCards(sportById('golf'), { players: 3, random: seeded(3) }).at(-1), 'any');
  // a new mode of tomorrow is on the cards by itself
  assert.deepEqual(modeCards({ id: 'new', modes: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }] }, { players: 3 }), ['a', 'b', SURPRISE]);
});

test('one game: the question, a game, a mode', () => {
  const ids = ['a', 'b', 'c'], v = start(ids);
  assert.deepEqual(v.frame().cards, ['one', 'tour']);
  assert.equal(questionOf(v.frame()), 'One game or tournament?');
  all(v, ids, 0); next(v);
  assert.equal(v.frame().step, 'kind'); assert.deepEqual(v.frame().cards, ['together', 'teams', 'solo', SURPRISE]); assert.deepEqual(cleanVote(v.frame()).cards, v.frame().cards);
  all(v, ids, 3); next(v); // whatever: any game
  assert.equal(v.frame().step, 'game');
  assert.equal(v.frame().cards.length, 4);
  const game = v.frame().cards[2];
  all(v, ids, 2); next(v);
  if (!v.result) { assert.equal(v.frame().step, sidesOf(sportById(game), 3) ? 'side' : sportById(game).modes.length > 1 ? 'mode' : 'option'); assert.equal(v.frame().sport, game); }
  for (let i = 0; i < 4 && !v.result; i++) { all(v, ids, 0); next(v); }
  assert.equal(v.result.type, 'one'); assert.equal(v.result.sport, game);
  assert.ok(sportById(game).modes.some((m) => m.id === v.result.mode));
});

test('a tournament: how many games; and a round ends in a game and a mode for a contest', () => {
  const v = start(['a', 'b']);
  all(v, ['a', 'b'], 1); next(v);
  assert.deepEqual(v.frame().cards, ['3', '4', '5']);
  all(v, ['a', 'b'], 1); next(v);
  assert.deepEqual(v.result, { type: 'tour', total: 4 });
  for (let s = 1; s < 40; s++) {
    const r = start(['a', 'b', 'c'], { start: 'game', played: ['golf'], round: 2, total: 4, first: 9, random: seeded(s) });
    assert.equal(r.ballot, 10);
    assert.match(questionOf(r.frame()), /^Game 2 of 4/);
    assert.ok(!r.frame().cards.includes('golf'));
    run(r, 200); // nobody votes at all
    assert.equal(r.result.type, 'round');
    assert.ok(modesFor(sportById(r.result.sport), 3, true).some((m) => m.id === r.result.mode), `${r.result.sport} ${r.result.mode}`);
  }
});

test('it ends early once everybody has voted, with a moment to change your mind', () => {
  const v = start(['a', 'b']);
  v.tap('a', 1, 0); run(v, 3);
  assert.equal(v.frame().phase, 'vote');
  v.tap('b', 1, 1); run(v, SETTLE * 0.7);
  assert.equal(v.tap('b', 1, 0), true);
  run(v, SETTLE * 0.7);
  assert.equal(v.frame().phase, 'vote');
  run(v, SETTLE * 0.5);
  assert.equal(v.frame().phase, 'won'); assert.equal(v.frame().lit, 0);
  assert.equal(v.tap('b', 1, 1), false, 'too late');
});

test('somebody who does not vote holds it up for VOTE_TIME and no longer', () => {
  const v = start(['a', 'b']);
  v.tap('a', 1, 1); run(v, VOTE_TIME - 0.5);
  assert.equal(v.frame().phase, 'vote');
  run(v, 0.7);
  assert.equal(v.frame().phase, 'won'); assert.equal(v.frame().lit, 1);
});

test('who leaves is not waited for and their vote is gone; strangers and late taps count nothing', () => {
  const v = start(['a', 'b', 'c']);
  v.tap('a', 1, 0); v.tap('b', 1, 0); v.tap('c', 1, 1);
  assert.equal(v.tap('zz', 1, 1), false); assert.equal(v.tap('a', 0, 1), false); assert.equal(v.tap('a', 1, 7), false); assert.equal(v.tap('a', 1, 0.5), false);
  v.setVoters(['c']);
  assert.deepEqual(v.frame().votes, [['c', 1]]);
  run(v, SETTLE + 0.1);
  assert.equal(v.frame().lit, 1);
});

test('a tie: the light hops between the tied cards only, slower and slower, and lands on one', () => {
  for (const [tied, winner] of [[[0, 1], 0], [[0, 1], 1], [[0, 2, 3], 2], [[0, 1, 2, 3], 3]]) {
    const plan = hopPlan(tied, winner), gaps = plan.map(([, t], i) => t - (plan[i - 1]?.[1] ?? 0));
    assert.equal(plan.at(-1)[0], winner);
    for (let i = 1; i < plan.length; i++) { assert.notEqual(plan[i][0], plan[i - 1][0]); assert.ok(gaps[i] > gaps[i - 1]); }
    assert.ok(plan.at(-1)[1] > 2 && plan.at(-1)[1] < 5, String(plan.at(-1)[1]));
  }
  const won = new Set();
  for (let s = 1; s < 30; s++) {
    const v = start(['a', 'b'], { random: seeded(s * 7919) });
    v.tap('a', 1, 0); v.tap('b', 1, 1); run(v, SETTLE + 0.1);
    assert.equal(v.frame().phase, 'tie'); assert.match(wordsOf(v.frame()), /tie/);
    until(v, () => v.frame().phase === 'won'); won.add(v.frame().lit);
  }
  assert.deepEqual([...won].sort(), [0, 1], 'luck is fair');
});

test('pointing: come to a card and hold still; a phone at rest never votes', () => {
  assert.deepEqual([2, 3, 4].map(columnsOf), [2, 3, 2]);
  assert.deepEqual([[-0.5, 0], [0.5, 0]].map(([x, y]) => cardAt(x, y, 2)), [0, 1]);
  assert.deepEqual([[-0.5, 0.5], [0.5, 0.5], [-0.5, -0.5], [1, -0.5]].map(([x, y]) => cardAt(x, y, 4)), [0, 1, 2, 3]);
  assert.equal(cardAt(0, 0, 3), 1); assert.equal(cardAt(0, -1, 4), -1); assert.equal(cardAt(NaN, 0, 4), -1);
  const v = start(['a', 'b']);
  run(v, 10, () => v.point('a', 0.02, 0.01));
  assert.equal(v.voteOf('a'), -1);
  const w = start(['a', 'b']);
  w.point('a', 0, 0); run(w, HOLD_TIME * 0.3, () => w.point('a', 0.6, 0)); assert.ok(HOLD_TIME >= 3, 'time to look before it counts');
  assert.equal(w.voteOf('a'), -1);
  assert.ok(w.frame().dots[0][3] > 0.1 && w.frame().dots[0][3] < 0.6);
  run(w, HOLD_TIME, () => w.point('a', 0.62, 0.05));
  assert.equal(w.voteOf('a'), 1);
  run(w, HOLD_TIME + 0.2, () => w.point('a', -0.5, 0)); // another card, held as long
  assert.equal(w.voteOf('a'), 0);
  w.tap('a', 1, 1); run(w, 2, () => w.point('a', -0.5, 0)); // a tap is final for the dot
  assert.equal(w.voteOf('a'), 1);
  const x = start(['a', 'b']); let k = 0;
  x.point('a', 0, 0); run(x, 5, () => x.point('a', 0.5 + 0.35 * Math.sin(k++ / 3), 0)); // waving about
  assert.equal(x.voteOf('a'), -1);
  x.point('a', 0.5, 0); run(x, 1); assert.deepEqual(x.frame().dots, [], 'a phone that went quiet has no dot');
});

test('every card has a name and a colour, and frames survive the trip to another computer', () => {
  const v = start(['p0', 'p1'], { start: 'game', round: 1, total: 3 });
  v.point('p0', 0, 0); v.point('p0', 0.5, 0.5); v.tap('p1', 1, 3); v.tick(DT);
  const f = v.frame();
  assert.deepEqual(cleanVote(JSON.parse(JSON.stringify(f))), f);
  assert.ok(JSON.stringify(f).length < 700);
  for (const s of CATALOG) for (let i = 0, c = modeCards(s, { players: 2 }); i < c.length; i++) assert.ok(cardOf({ step: 'mode', sport: s.id, cards: c }, i).name);
  for (const bad of [null, 4, {}, { step: 'game', cards: ['<b>'] }, { step: 'mode', cards: ['any'], sport: 'chess' }, { step: 'what', cards: [] }, { ...f, cards: [{}] }]) assert.equal(cleanVote(bad), null);
  const odd = cleanVote({ ...f, lit: 99, left: 1e9, votes: [['p0', 9], ['x', 1], 5], dots: [['p1', 1e9, NaN, -4]] });
  assert.deepEqual([odd.lit, odd.left, odd.votes, odd.dots], [-1, VOTE_TIME, [], [['p1', 1, 0, 0]]]);
  assert.ok(WON_TIME > 1);
});

test('courts, maps and how it ends: every list of a sport is one more question, one choice is none', () => {
  const sport = { id: 'hoops', name: 'Hoops', color: '#123456', icon: '', modes: [{ id: 'solo', name: 'Alone' }, { id: 'one', name: '1 on 1' }],
    options: [{ id: 'court', name: 'court', ask: 'Which court?', choices: ['street', 'beach', 'roof', 'moon', 'snow'].map((id) => ({ id, name: id })) }, { id: 'ball', name: 'ball', choices: [{ id: 'orange', name: 'Orange' }] },
      { id: 'end', name: 'end', ask: 'How does it end?', modes: ['one'], choices: [{ id: '7', name: 'First to 7' }, { id: '11', name: 'First to 11' }] }] };
  const find = (id) => (id === 'hoops' ? sport : undefined), ids = ['a', 'b'], asked = [];
  const v = start(ids, { start: 'game', catalog: [sport] });
  assert.deepEqual(v.frame().cards, ['hoops']);
  while (!v.result) {
    const f = v.frame(), c = cleanVote(JSON.parse(JSON.stringify(f)), find);
    if (f.step !== 'game') { assert.deepEqual({ ...c, votes: [] }, { ...f, votes: [] }); assert.ok(cardOf(f, 0, find).name); asked.push(questionOf(f, find)); }
    all(v, ids, f.step === 'mode' ? f.cards.indexOf('one') : f.cards.length - 1); next(v);
  }
  assert.deepEqual(asked, ['Hoops: which one?', 'Hoops: which court?', 'Hoops: how does it end?']);
  assert.equal(v.result.mode, 'one'); assert.equal(v.result.options.ball, 'orange');
  assert.ok(['street', 'beach', 'roof', 'moon', 'snow'].includes(v.result.options.court)); assert.ok(['7', '11'].includes(v.result.options.end));
  assert.deepEqual(cleanOptions(sport, 'solo', { court: 'moon', end: '7', evil: 1 }), { court: 'moon', ball: 'orange' });
  assert.equal(cleanOptions(sportById('archery'), 'easy', { a: 1 }), null);
});

test('courts, arenas and how a game ends are on the ballot; without a choice the place is a different one each game', () => {
  const hoops = sportById('basketball'), sword = sportById('sword');
  assert.deepEqual(optionsFor(hoops, 'one').map((o) => o.id), ['end', 'court']); assert.deepEqual(optionsFor(hoops, 'racks').map((o) => o.id), ['court']);
  assert.deepEqual(optionsFor(sword, 'fight').map((o) => o.id), ['arena']); assert.deepEqual(optionsFor(sword, 'melee'), []);
  assert.deepEqual(cleanOptions(hoops, 'one', null), { end: '21' }); assert.deepEqual(cleanOptions(hoops, 'one', { end: '11', court: 'beach' }), { end: '11', court: 'beach' });
  assert.deepEqual(cleanOptions(sword, 'fight', { arena: 'castle' }), { arena: 'castle' }); assert.deepEqual(cleanOptions(sword, 'fight', { arena: 'the moon' }), {});
});

test('the clock waits while a phone is being lined up, but not for ever', () => {
  const v = start(['a', 'b'], { start: 'game', round: 1, total: 3 }), run = (s) => { for (let i = 0; i < s / DT; i++) v.tick(DT); };
  v.setLining(['a']); run(5);
  assert.equal(v.frame().left, VOTE_TIME); assert.equal(v.frame().lining, true); assert.match(wordsOf(v.frame()), /line up/i);
  v.tap('b', 1, 0); assert.equal(v.voteOf('b'), 0, 'who is ready may already tap');
  v.setLining([]); run(2); assert.ok(v.frame().left < VOTE_TIME); assert.equal(v.frame().lining, false);
  v.setLining(['somebody who sits out']); run(1); assert.equal(v.frame().lining, false);
  const w = start(['a', 'b'], { start: 'game', round: 1, total: 3 });
  for (let i = 0; i < 40 / DT && w.frame().phase === 'vote'; i++) { w.setLining(['a']); w.tick(DT); }
  assert.notEqual(w.frame().phase, 'vote', 'a phone that never gets there does not stop the party');
});

test('somebody alone is asked for the map or the level, never for a way that needs a friend', () => {
  const ask = (sport, more = {}) => start(['a'], { start: 'mode', sport, options: {}, alone: true, settled: true, ...more });
  const v = ask('snow', { options: { gear: 'board', level: 'hard' } }), f = v.frame(); assert.equal(f.step, 'mode'); assert.deepEqual(f.cards.slice(0, 2), ['pine', 'neon']); assert.ok(!f.cards.includes('wake'), 'the water has its own spot');
  assert.equal(cleanVote(f).alone, true); all(v, ['a'], 1); next(v); assert.deepEqual([v.frame().step, v.frame().option, v.frame().cards], ['option', 'gear', ['board', 'ski', SURPRISE]]); all(v, ['a'], 1); run(v, 20); assert.deepEqual([v.result.type, v.result.sport, v.result.mode, v.result.options], ['one', 'snow', 'neon', { level: 'hard', gear: 'ski' }]);
  const t = ask('tennis').frame(); assert.equal(t.step, 'mode'); assert.ok(!t.cards.includes('versus')); assert.equal(cardOf(t, t.cards.indexOf('normal')).name, 'Computer: normal');
  assert.notEqual(cardOf(f, 2).icon, cardOf(f, 0).icon, 'the bay is not a mountain');
  const spot = ask('tennis', { settled: false }); assert.equal(spot.frame().step, 'game'); all(spot, ['a'], 0); next(spot); assert.equal(spot.frame().step, 'mode');
});

test('what the group feels like: only such games, and nobody is asked twice whether it is together or against', () => {
  for (const people of [2, 3, 4, 6]) for (const kind of KINDS) for (let seed = 1; seed <= 6; seed++) {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f'].slice(0, people), v = createVote({ random: seeded(seed) }); v.setVoters(ids);
    all(v, ids, 0); next(v); all(v, ids, v.frame().cards.indexOf(kind)); next(v);
    const { cards, step } = v.frame(); assert.equal(step, 'game'); assert.ok(cards.length); assert.equal(new Set(cards).size, cards.length);
    for (const c of cards) assert.ok(kindOf(sportById(c), kind, people), `${people} ${kind} ${c}`);
    const steps = []; all(v, ids, seed % cards.length); next(v);
    for (let i = 0; i < 6 && !v.result; i++) { steps.push(v.frame().step); all(v, ids, 0); next(v); }
    assert.ok(!steps.includes('side'), 'that was the first question'); const { sport, mode, options } = v.result, want = kindOf(sportById(sport), kind, people);
    assert.ok(want.modes.includes(mode), `${kind} ${sport} ${mode}`); if (sport === 'karts' && kind === 'teams') assert.equal(options.way, 'teams');
  }
  assert.equal(questionOf({ step: 'kind' }), 'What do you feel like?'); for (let i = 0; i < 4; i++) assert.ok(cardOf({ step: 'kind', cards: [...KINDS, SURPRISE] }, i).name);
  for (const s of CATALOG) for (const people of [2, 4, 8]) assert.ok(KINDS.some((k) => kindOf(s, k, people)), `${s.id} can be found with ${people}`);
});
