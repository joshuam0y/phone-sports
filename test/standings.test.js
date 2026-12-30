// The standings of a tournament belong to one room and the people in it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createParty } from '../js/party.js';

test('a new room starts without the old standings, and a tournament that everybody has left ends', () => {
  const all = ['Josh', 'Dad'].map((name, i) => ({ id: 'ab'[i], name, color: '#fff', avatar: {} })), room = { here: all };
  const p = createParty({ watching: false, players: () => room.here, aliasOf: (id) => id, canPlan: () => true, liked: () => null, play: () => true, changed() {}, toast() {}, sound: { event() {} }, onTrophy() {} });
  const begin = () => { p.plan(); for (const id of ['golf', 'boxing', 'karts']) p.toggle(id); p.go(); p.score([['a'], ['b']]); assert.equal(p.view().stage, 'standings'); };
  begin();
  room.here = []; for (let i = 0; i < 30; i++) p.tick(1);
  room.here = all; p.tick(1); assert.ok(p.view(), 'back within a minute: it goes on');
  room.here = []; for (let i = 0; i < 62; i++) p.tick(1); assert.equal(p.view(), null);
  room.here = all; begin(); p.forget(); assert.equal(p.view(), null);
});
