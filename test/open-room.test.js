// A room its host opened to people nobody here knows: who comes in, what they may know, and what an old relay does (nothing).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createOpening, forStrangers, isOpenId, NAMES } from '../js/open-room.js';
import { relayHost, relayJoin } from '../js/relay.js';
import { joinWords } from '../js/join-phone.js';

const line = (extra = {}) => ({ said: [], send(m) { this.said.push(m); }, ...extra });
function room({ knows = true } = {}) {
  const said = []; let made = 0;
  const o = createOpening({ say: (t) => said.push(t), pass: () => `word${++made}` });
  o.linked(); if (knows) o.word('open!');
  return { o, said, opens: () => said.filter((t) => t.startsWith('open {')).map((t) => JSON.parse(t.slice(5))) };
}
const now = 1e6, people = { game: 'karts', people: 3, home: true, here: false };

test('an old relay never answers: nothing about open rooms is there, and nothing more is asked', () => {
  const { o, said } = room({ knows: false });
  assert.equal(o.known, false); assert.equal(o.set(true), false); assert.equal(o.on, false); o.look(); o.tick(people, now);
  assert.deepEqual(said, ['open?']);
});
test('private until the host opens it; the relay hears only the game and how many there are', () => {
  const r = room(); r.o.tick(people, now); assert.deepEqual(r.opens(), []);
  r.o.set(true); r.o.tick(people, now); assert.deepEqual(r.opens(), [{ on: true, game: 'karts', people: 3 }]);
  r.o.tick(people, now + 1000); assert.equal(r.opens().length, 1, 'not again and again');
  r.o.tick({ ...people, people: 4 }, now + 1500); assert.equal(r.opens().length, 1, 'not in a hurry'); r.o.tick({ ...people, people: 4 }, now + 4000); assert.equal(r.opens()[1].people, 4);
  r.o.tick({ ...people, people: 4 }, now + 70000); assert.equal(r.opens().length, 3, 'said again, or the list forgets it');
  r.o.set(false); r.o.tick(people, now + 70100); assert.equal(r.opens().at(-1).on, false, 'closed at once'); r.o.tick(people, now + 200000); assert.equal(r.opens().length, 4);
});
test('a computer: the host is asked, and it only comes back with the word it was given', () => {
  const { o } = room(), w = line({ screen: 'abc' });
  assert.equal(o.screen(w, now), 'closed', 'not open'); o.set(true);
  assert.equal(o.screen(w, now), 'asked'); const q = o.question(); assert.equal(q.kind, 'guest'); assert.equal(q.words, 'Somebody wants to play with you.');
  assert.equal(o.answer(q.n, true, now).pass, 'word1'); assert.equal(o.question(), null);
  assert.equal(o.screen(line({ screen: 'abc', pass: 'word1' }), now), 'in'); assert.equal(o.screen(line({ screen: 'abc', pass: 'guess' }), now), 'closed');
  o.set(false); assert.equal(o.screen(line({ screen: 'abc', pass: 'word1' }), now), 'in', 'who was let in finds back'); assert.equal(o.screen(line({ screen: 'xyz' }), now), 'closed');
});
test('not now is quiet for a minute, and only three can ask at the same time', () => {
  const { o } = room(); o.set(true); const w = line({ screen: 'abc' });
  o.screen(w, now); assert.equal(o.answer(o.question().n, false, now).link, w);
  assert.equal(o.screen(w, now + 59000), 'no'); assert.equal(o.screen(w, now + 60000), 'asked');
  o.screen(line({ screen: 'aaa' }), now + 60000); o.screen(line({ screen: 'bbb' }), now + 60000); assert.equal(o.screen(line({ screen: 'ccc' }), now + 60000), 'no');
  assert.equal(o.gone(w), true, 'hung up: no longer asked'); assert.equal(o.screen(line({ screen: 'ccc' }), now + 60000), 'asked');
});
test('phones: the first one with the word comes along, the next one is asked about, nobody without a computer that is in', () => {
  const { o } = room(); o.set(true);
  assert.equal(o.phone('one', line({ pass: 'word1' }), 'abc', now), 'closed');
  o.screen(line({ screen: 'abc' }), now); o.answer(o.question().n, true, now);
  assert.equal(o.phone('one', line({ pass: 'word1' }), 'abc', now), 'in'); assert.equal(o.phone('two', line({ pass: 'word1' }), 'abc', now), 'asked');
  assert.equal(o.question().words, 'One more person wants to play.'); assert.equal(o.phone('one', line({ pass: 'word1' }), 'abc', now), 'in', 'back after a lost line');
  o.out('one', 'abc'); assert.equal(o.phone('one', line({ pass: 'word1' }), 'abc', now), 'closed'); assert.equal(o.screen(line({ screen: 'abc', pass: 'word1' }), now), 'closed', 'removed is removed');
});
test('names: animals while it is open, everybody a different one; their own again when all strangers are gone', () => {
  const { o } = room(); o.set(true); o.own('u1', 'Josh'); o.own('u2', 'Mom');
  const names = ['u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u7', 'u8'].map((u) => o.nameFor(u)); assert.equal(new Set(names).size, 8); assert.ok(names.every((n) => NAMES.includes(n))); assert.equal(o.nameFor('u1'), names[0]);
  o.screen(line({ screen: 'abc' }), now); o.answer(o.question().n, true, now); o.set(false);
  o.tick({ ...people, here: true }, now); assert.ok(o.masked); assert.equal(o.over, false);
  o.tick(people, now + 1000); o.tick(people, now + 30000); assert.equal(o.over, false, 'they may only have lost the line'); o.tick(people, now + 62000); assert.equal(o.over, true);
  assert.deepEqual(o.unmask(), [['u1', 'Josh'], ['u2', 'Mom']]); assert.equal(o.masked, false);
});
test('strangers are not left alone in somebody’s room, and a refresh of the big screen keeps all of it', () => {
  const { o } = room(); o.set(true); o.own('u1', 'Josh'); o.screen(line({ screen: 'abc' }), now); o.answer(o.question().n, true, now);
  const alone = { ...people, home: false, here: true }; assert.equal(o.tick(alone, now), ''); assert.equal(o.tick(alone, now + 59000), ''); assert.equal(o.tick(alone, now + 61000), 'alone');
  const again = createOpening({ say() {} }); again.restore(JSON.parse(JSON.stringify(o.save())));
  assert.equal(again.on, true); assert.equal(again.screen(line({ screen: 'abc', pass: 'word1' }), now), 'in'); assert.deepEqual(again.unmask(), [['u1', 'Josh']]);
  createOpening({ say() {} }).restore(null);
});
test('the list: only rooms that make sense, and only the game and the number', () => {
  const { o, said } = room(); o.look(); assert.equal(said.at(-1), 'list'); const id = 'a1b2c3d4e5f6g7h8'; assert.ok(isOpenId(id)); assert.ok(!isOpenId('ABCDEF'));
  assert.equal(o.word(`rooms ${JSON.stringify([{ id, game: 'karts', people: 3 }, { id: 'x', game: 'karts', people: 1 }, { id, game: '<b>', people: 1 }, { id, game: 'golf', people: 99 }])}`), true);
  assert.deepEqual(o.rooms, [{ id, game: 'karts', people: 3 }]); assert.equal(o.word('rooms nonsense'), false);
});
test('a stranger’s picture has no records and no name on a ghost', () => {
  const snap = { t: 'snap', records: [{ name: 'Josh' }], arcade: { sport: 'karts', snap: { ghost: 'Josh', x: 1 } } }, plain = forStrangers(snap);
  assert.ok(!JSON.stringify(plain).includes('Josh')); assert.equal(plain.arcade.snap.x, 1); assert.equal(snap.arcade.snap.ghost, 'Josh', 'friends still see it');
});
test('the relay line: its own words go to one place, people to another; a stranger only ever asks for the open id', () => {
  const made = []; class Socket { constructor(url) { this.url = url; this.readyState = 1; this.sent = []; made.push(this); } send(t) { this.sent.push(t); } close() {} }
  const words = [], host = relayHost('ABCDEF', () => {}, { Socket, key: 'k'.repeat(32), onWord: (w) => words.push(w) });
  made[0].onopen(); made[0].onmessage({ data: 'open!' }); host.say('list'); assert.deepEqual(words, [null, 'open!']); assert.ok(made[0].sent.includes('list')); host.close();
  relayJoin('open/a1b2c3d4e5f6g7h8', { role: 'watcher', screen: 'abc' }, () => {}, { Socket }); assert.match(made[1].url, /\/open\/a1b2c3d4e5f6g7h8\?about=/);
});
test('the phone says it in plain words, without a code', () => {
  for (const why of ['', 'not-found', 'lost']) for (const tries of [0, 1, 5]) { const w = joinWords({ room: 'a1b2c3d4e5f6g7h8', open: true, why, tries }); assert.ok(!`${w.title}${w.text}`.includes('a1b2')); }
});
