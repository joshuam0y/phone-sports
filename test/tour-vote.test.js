// A tournament by vote: every game is chosen before the first one starts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createParty } from '../js/party.js';
import { modesFor, sportById } from '../js/catalog.js';

const people = [{ id: 'a', name: 'Josh' }, { id: 'b', name: 'Dad' }, { id: 'c', name: 'Mom' }, { id: 'd', name: 'Gran' }, { id: 'e', name: 'Dennis' }].map((p) => ({ ...p, color: '#fff', avatar: {} }));
function party(here = people.slice(0, 2)) {
  const played = [], room = { here };
  const p = createParty({ watching: false, players: () => room.here, aliasOf: (id) => id, canPlan: () => true, liked: () => null, play: (...a) => { played.push(a); return true; }, changed() {}, toast() {}, sound: { event() {} }, onTrophy() {} });
  return { p, played, room };
}

test('it asks until every game is chosen, and then never again between the games', () => {
  const { p, played } = party(); p.voted(3);
  for (const [sport, mode] of [['golf', 'pin'], ['karts', 'park'], ['boxing', 'versus']]) { assert.equal(p.needsVote, true); assert.equal(played.length, 0); p.chosen(sport, mode, null); }
  assert.equal(p.needsVote, false); assert.equal(p.programme, 'Golf, then Karts, then Boxing');
  for (let i = 0; i < 3; i++) { assert.ok(p.go()); assert.equal(p.needsVote, false); p.score([['a'], ['b']]); assert.equal(p.needsVote, false); }
  assert.deepEqual(played.map((a) => a.slice(0, 2)), [['golf', 'pin'], ['karts', 'park'], ['boxing', 'versus']]);
  assert.equal(p.view().stage, 'trophy');
});

test('a way to play that no longer suits the number of people is replaced when its turn comes', () => {
  const { p, played, room } = party(); p.voted(3);
  p.chosen('golf', 'pin'); p.chosen('bowling', 'full'); p.chosen('karts', 'park');
  p.go(); p.score([['a'], ['b']]); room.here = people; p.go();
  assert.equal(played[1][0], 'bowling'); assert.notEqual(played[1][1], 'full'); assert.equal(played[1][2], false);
});

test('no game against the computer or with everybody on one side in a tournament', () => {
  const ids = (sport, n) => modesFor(sportById(sport), n, true).map((m) => m.id);
  for (const n of [2, 3, 8]) { assert.deepEqual(ids('boxing', n), ['versus']); assert.equal(ids('hunting', n).includes('team'), false); }
  assert.ok(modesFor(sportById('boxing'), 2).some((m) => m.id === 'computer'), 'a single game may still be against the computer');
});

test('a new room starts without the old standings, and a tournament that everybody has left ends', () => {
  const { p, room } = party(); p.voted(3);
  p.chosen('golf', 'pin'); p.chosen('boxing', 'versus'); p.chosen('karts', 'park'); p.go(); p.score([['a'], ['b']]);
  assert.equal(p.view().stage, 'standings');
  const all = room.here; room.here = []; for (let i = 0; i < 30; i++) p.tick(1);
  room.here = all; p.tick(1); assert.ok(p.view(), 'back within a minute: it goes on');
  room.here = []; for (let i = 0; i < 62; i++) p.tick(1); assert.equal(p.view(), null);
  room.here = all; p.voted(3); assert.ok(p.view()); p.forget(); assert.equal(p.view(), null);
});
