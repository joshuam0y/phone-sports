import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanInput, createLag, createSeen } from '../js/arcade.js';
import { usualMode, CATALOG, HOLD, cleanChoice, holdFor } from '../js/catalog.js';
import { TUNING } from '../js/motion-more.js';
import { RALLY_MODES, SPORT } from '../js/sports/rally-core.js';
import { MODES as BASEBALL } from '../js/sports/baseball-core.js';
import { MODES as BOWLING } from '../js/sports/bowling-core.js';
import { MODES as BASKETBALL } from '../js/sports/basketball-core.js';
import { MODES as DARTS } from '../js/sports/darts-core.js';
import { MODES as KARATE } from '../js/sports/karate-core.js';
import { MODES as BOXING } from '../js/sports/boxing-core.js';
import { MODES as SWORD } from '../js/sports/sword-core.js';
import { MODES as KARTS } from '../js/sports/kart-tracks.js';
import { MODES as ARCHERY } from '../js/sports/archery-core.js';
import { MODES as VOLLEYBALL } from '../js/sports/volley-core.js';
import { SPORTS as FISHING } from '../js/sports/outdoors.js';
import { MODES as HUNTING } from '../js/sports/hunt-core.js';
import { MODES as FRISBEE } from '../js/sports/frisbee-core.js';
import { MODES as TOWER } from '../js/sports/tower-core.js';
import { MODES as DASH } from '../js/sports/dash-core.js';
import { MODES as PARTY } from '../js/sports/party-core.js';
import { MODES as BOARD } from '../js/sports/board.js';
import { MODES as SNOW } from '../js/sports/snow-core.js';
import { MODES as RACE } from '../js/sports/race-core.js';
import { MODES as AIRHOCKEY } from '../js/sports/airhockey-core.js';

test('the menu matches the sport modules', () => {
  const plain = (list) => list.map(({ icon, ...m }) => m), modes = Object.fromEntries(CATALOG.map((s) => [s.id, plain(s.modes)])); // the drawings have their own test: mode-icons.test.js
  assert.equal(CATALOG.length, 27);
  assert.equal(modes.donkey, undefined, 'Pin the Tail was taken out');
  for (const id of Object.keys(SPORT)) {
    assert.deepEqual(modes[id], RALLY_MODES.map(({ id: m, name }) => ({ id: m, name })));
    assert.equal(CATALOG.find((s) => s.id === id).name, SPORT[id].name);
  }
  assert.deepEqual(modes.baseball, BASEBALL);
  assert.deepEqual(modes.bowling, BOWLING);
  for (const [id, list] of Object.entries({ basketball: BASKETBALL, darts: DARTS, boxing: BOXING, karate: KARATE, sword: SWORD, archery: ARCHERY, karts: KARTS, fishing: FISHING[0].modes, hunting: HUNTING, airhockey: AIRHOCKEY, race: RACE, snow: SNOW.filter((m) => m.id !== 'wake'), wake: SNOW.filter((m) => m.id === 'wake'), tower: TOWER, dash: DASH, party: PARTY, board: BOARD, frisbee: FRISBEE, volleyball: VOLLEYBALL })) assert.deepEqual(modes[id], plain(list));
  for (const s of CATALOG) {
    assert.ok(holdFor(s));
    for (const kind of s.inputs) { assert.ok(TUNING[kind]); assert.ok(HOLD[kind]); }
  }
});

test('a choice from a phone is always one that exists', () => {
  assert.deepEqual(cleanChoice('bowling', 'quick'), { sport: 'bowling', mode: 'quick' });
  assert.deepEqual(cleanChoice('bowling', 'nonsense'), { sport: 'bowling', mode: 'full' });
  assert.deepEqual(cleanChoice('golf', 'quick'), { sport: 'golf', mode: 'any' });
  for (const bad of ['chess', '__proto__', null, {}, 7]) assert.equal(cleanChoice(bad), null);
});

test('input is limited to its own fields and ranges', () => {
  assert.deepEqual(cleanInput({ t: 'racket', seq: 1, power: 9, side: 'fore', lift: -4, spin: NaN, evil: 1 }, ['racket']),
    { t: 'racket', power: 1.1, side: 'fore', lift: -1, spin: 0 });
  assert.deepEqual(cleanInput({ t: 'bowl', power: 0.5, spin: 0.2, angle: 3 }, ['bowl']), { t: 'bowl', power: 0.5, spin: 0.2, angle: 1 });
  assert.equal(cleanInput({ t: 'racket', power: 1, side: 'constructor' }, ['racket']), null);
  assert.equal(cleanInput({ t: 'racket', power: '1', side: 'fore' }, ['racket']), null);
  assert.equal(cleanInput({ t: 'bat', power: 1 }, ['racket']), null, 'the wrong kind for this sport');
  assert.deepEqual(cleanInput({ t: 'button', id: 'left' }, ['bowl'], [{ id: 'left' }]), { t: 'button', id: 'left' });
  assert.equal(cleanInput({ t: 'button', id: 'left' }, ['bowl'], []), null, 'not on that phone now');
});

test('aiming, guarding and the newer shots are cleaned too', () => {
  assert.deepEqual(cleanInput({ t: 'aim', on: 1, x: 5, y: NaN }, ['dart']), { t: 'aim', on: false, x: 1, y: 0, draw: 0, steady: 0 });
  assert.deepEqual(cleanInput({ t: 'aim', on: true, x: -0.5, y: 0.5, draw: 2, steady: 0.4, z: 1 }, ['bow']), { t: 'aim', on: true, x: -0.5, y: 0.5, draw: 1, steady: 0.4 });
  assert.equal(cleanInput({ t: 'aim', on: true }, ['racket']), null);
  assert.deepEqual(cleanInput({ t: 'guard', on: true, evil: 1 }, ['box']), { t: 'guard', on: true });
  assert.equal(cleanInput({ t: 'guard', on: true }, ['bow']), null);
  assert.deepEqual(cleanInput({ t: 'bow', x: 9, y: 0, draw: 0.5, steady: 'x' }, ['bow']), { t: 'bow', x: 1, y: 0, draw: 0.5, steady: 0 });
  assert.deepEqual(cleanInput({ t: 'steer', x: -7, y: 1 }, ['steer']), { t: 'steer', x: -1 });
  assert.equal(cleanInput({ t: 'steer', x: 1 }, ['box']), null);
  assert.equal(cleanInput({ t: 'bow', x: 0 }, ['dart']), null);
  assert.deepEqual(cleanInput({ t: 'dart', power: 4, x: -3, y: 0.1 }, ['dart']), { t: 'dart', power: 1.1, x: -1, y: 0.1 });
  assert.deepEqual(cleanInput({ t: 'shoot', power: 0.4, x: 1 }, ['shoot']), { t: 'shoot', power: 0.4, aim: 0 });
  assert.equal(cleanInput({ t: 'box', power: 1, punch: 'kick' }, ['box']), null);
  assert.deepEqual(cleanInput({ t: 'sword', power: 3, dir: 9, evil: 1 }, ['sword']), { t: 'sword', power: 1.1, dir: Math.PI });
  assert.equal(cleanInput({ t: 'sword', power: 1, dir: 'up' }, ['sword']), null);
  assert.deepEqual(cleanInput({ t: 'blade', on: 1, x: 5, y: NaN, f: 0.5 }, ['sword']), { t: 'blade', on: false, x: 1, y: 0, f: 0.5 });
  assert.equal(cleanInput({ t: 'blade', on: true }, ['box']), null);
});

test('a repeated message counts once', () => {
  const seen = createSeen(3);
  assert.deepEqual([5, 5, 6, 5, 7, 8, undefined].map(seen), [true, false, true, false, true, true, false]);
});

test('lag is half the median round trip, within limits', () => {
  const lag = createLag();
  assert.equal(lag.seconds, 0);
  for (const ms of [80, 90, 4000, NaN, -5, 100]) lag.add(ms);
  assert.equal(lag.seconds, 0.05);
  for (let i = 0; i < 7; i++) lag.add(3000);
  assert.equal(lag.seconds, 0.25);
});

test('racket sports start on normal, and the leader can still choose easy or another mode', async () => {
  const { cleanChoice, usualMode } = await import('../js/catalog.js');
  for (const id of ['tennis', 'pickleball', 'badminton', 'tabletennis']) {
    for (const n of [1, 2, 3, 4]) assert.equal(usualMode(id, n), 'normal');
    assert.deepEqual(cleanChoice(id), { sport: id, mode: 'normal' });
    assert.deepEqual(cleanChoice(id, 'nonsense'), { sport: id, mode: 'normal' });
    for (const mode of ['easy', 'normal', 'hard', 'versus', 'doubles']) assert.deepEqual(cleanChoice(id, mode), { sport: id, mode });
    assert.equal(usualMode(id, 5), 'versus');
  }
  assert.equal(usualMode('golf', 1), 'any');
});

test('boxing and swordplay put people against each other by default, and the leader can change it', async () => {
  const { cleanChoice, usualMode } = await import('../js/catalog.js');
  assert.equal(usualMode('boxing', 0), 'computer');
  assert.equal(usualMode('boxing', 1), 'computer');
  for (let n = 2; n <= 8; n++) assert.equal(usualMode('boxing', n), 'versus');
  for (const mode of ['computer', 'versus']) assert.deepEqual(cleanChoice('boxing', mode), { sport: 'boxing', mode });
  assert.equal(usualMode('sword', 1), 'duel');
  assert.equal(usualMode('sword', 2), 'fight');
  for (let n = 3; n <= 8; n++) assert.equal(usualMode('sword', n), 'melee');
  for (const mode of ['duel', 'fight', 'crowd', 'slice', 'melee']) assert.deepEqual(cleanChoice('sword', mode), { sport: 'sword', mode });
});

test('a jump gets through to racket sports only', () => {
  assert.deepEqual(cleanInput({ t: 'leap', seq: 3, evil: 1 }, ['racket']), { t: 'leap' });
  assert.equal(cleanInput({ t: 'leap' }, ['bowl']), null);
});

test('the phone is told when it may jump: playOf passes on every word it needs', async () => {
  const { readFileSync } = await import('node:fs');
  const source = readFileSync(new URL('../js/arcade.js', import.meta.url), 'utf8'), playOf = source.slice(source.indexOf('const playOf = '), source.indexOf('/** True when the message was for the menu'));
  assert.match(playOf, /pad, leap \} = match\.sport\.phoneState/); assert.match(playOf, /leap && !replay && \{ leap \}/);
});

test('difficulty: always easy, normal, hard, and normal is what you get without choosing', () => {
  let seen = 0;
  for (const s of CATALOG) {
    const ids = s.modes.map((m) => m.id).filter((id) => ['easy', 'normal', 'hard'].includes(id)); if (!ids.length) continue;
    seen++; assert.deepEqual(ids, ['easy', 'normal', 'hard'], s.id);
    assert.equal(usualMode(s.id, 1), 'normal', s.id); assert.equal(cleanChoice(s.id, null).mode, 'normal', s.id); assert.equal(cleanChoice(s.id, 'nonsense').mode, 'normal', s.id);
  }
  assert.ok(seen >= 5);
});

test('what the group chose from the lists of a sport reaches the game itself', async () => {
  const { readFileSync } = await import('node:fs');
  // Every game is started with the choices by name...
  assert.match(readFileSync(new URL('../js/arcade.js', import.meta.url), 'utf8'), /createSport\(\{\s*\.\.\.mine\.options,/);
  // ...and every sport that has lists asks for them by that name.
  for (const sport of CATALOG) for (const list of sport.options ?? []) {
    const head = readFileSync(new URL(`../js/sports/${sport.file}.js`, import.meta.url), 'utf8').match(/export function createSport\(\{(.*)\}\) \{/)[1];
    assert.match(head, new RegExp(`\\b${list.id}\\b`), `${sport.id} never reads ${list.id}`);
  }
});
