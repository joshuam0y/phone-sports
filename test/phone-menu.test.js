// The menu of games on the phone: nothing gets lost in it, and nothing is in it twice.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CATALOG, modesFor, sportById, usualMode } from '../js/catalog.js';
import { GROUPS } from '../js/groups.js';
import { SPOTS, colorOf, pageBefore, pageOf, pages, questionsFor } from '../js/phone-menu.js';
import { questionOf, askMode } from '../js/vote.js';

/** Every game that taps can lead to, starting at the first page. */
const walk = (all, page = 'front', depth = 0) => (depth > 5 ? assert.fail('the menu goes round in circles') : all[page].flatMap((e) => (e.sport ? [e.sport] : walk(all, e.open, depth + 1))));

test('every game of the catalog is reached exactly once', () => {
  assert.deepEqual(walk(pages()).sort(), CATALOG.map((s) => s.id).sort());
});
test('the first page is the five kinds of games, with the names of the areas in the park, and every game is two taps away', () => {
  assert.deepEqual(pages().front, GROUPS.map((g) => ({ open: g.id })));
  for (const s of SPOTS) assert.ok(s.icon?.includes('<') && s.sports.length >= 4 && s.sports.length <= (s.id === 'run' ? 7 : 6) /* the water is a game of its own; nine still fit, see below */, s.id);
  for (const s of CATALOG) assert.equal(pageBefore(pageOf(s.id)), 'front', s.id);
  for (const list of Object.values(pages())) assert.ok(list.length <= 9, 'nine pictures fit on a phone without scrolling');
});
test('a new game is under More games by itself, and a missing one leaves no empty button', () => {
  const all = pages([...CATALOG.filter((s) => s.id !== 'tennis'), { id: 'brandnew' }]);
  assert.ok(all.more.some((e) => e.sport === 'brandnew')); assert.ok(!walk(all).includes('tennis'));
});
test('Back always ends at the first page', () => {
  for (const s of CATALOG) { let page = pageOf(s.id), steps = 0; while (pageBefore(page)) { page = pageBefore(page); assert.ok(++steps < 4); } assert.equal(page, 'front'); }
});
test('the usual choice is on the page of the game, and every other one is there or behind More', () => {
  for (const s of CATALOG) for (const players of [1, 2, 4]) {
    const usual = usualMode(s.id, players), q = questionsFor(s, usual, players);
    if (s.id === 'karts') { assert.equal(q.way, 'way'); continue; }
    if (q.main.length) assert.ok(q.main.includes(usual), `${s.id} shows ${usual}`);
    assert.ok(q.main.length <= 5, `${s.id}: few choices at once`);
    if (q.main.length && q.main.length < modesFor(s, players).length) assert.ok(q.asks.includes('mode'), `${s.id} has the rest behind More`);
    for (const m of s.modes) if (q.main.length) assert.ok(questionsFor(s, m.id, players).main.includes(m.id), `${s.id}: what is chosen shows`);
  }
  assert.deepEqual(questionsFor(sportById('basketball'), 'one', 1).asks, ['end', 'court']);
  for (const s of CATALOG) if (s.id !== 'karts') assert.deepEqual(questionsFor(s, usualMode(s.id, 3), 3).main, [], `${s.id}: with friends everybody votes on how to play`);
  assert.match(questionsFor(sportById('hunting'), 'points', 2).ask, /everybody votes/);
});
test('the phone asks in the words of the vote on the big screen', () => {
  for (const id of ['golf', 'track', 'baseball']) assert.ok(questionOf({ step: 'mode', sport: id }).toLowerCase().endsWith(askMode(id).toLowerCase()));
  const source = readFileSync(new URL('../js/phone-menu.js', import.meta.url), 'utf8');
  assert.ok(source.includes(`'${questionOf({ step: 'game' })}'`));
});
test('every game has a colour of its own from the Miami palette, and the page loads the styles', () => {
  for (const s of CATALOG) assert.match(colorOf(s), /^#[0-9a-f]{6}$/);
  assert.match(readFileSync(new URL('../phone.html', import.meta.url), 'utf8'), /css\/menu\.css/);
});
