// Three different people at the door of a running game: somebody new, somebody who dropped, somebody the host removed.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import * as rules from '../js/rules.js';
import * as sit from '../js/sitout.js';
import { createDoor, hostQuestion } from '../js/door.js';
import { joinWords, waitWords } from '../js/join-phone.js';

let createArcade; const saved = {}, elements = new Map();
function node() {
  const n = { style: { setProperty() {} }, dataset: {}, children: [], hidden: false, textContent: '', classList: { add() {}, remove() {}, toggle() {}, contains: () => false } };
  for (const f of ['append', 'before', 'after', 'remove', 'blur', 'setAttribute', 'toggleAttribute', 'removeAttribute', 'addEventListener', 'replaceChildren']) n[f] = () => {};
  return Object.assign(n, { querySelectorAll: () => [], querySelector: () => null, getContext: () => null });
}
// A sport with a score for each person; globalThis.__letIn says what its join answers.
const stub = `
let made = 0;
export function createSport({ players, started, game, watching, here }) {
  const g = game ?? { players: players.map((p) => ({ ...p, score: 0 })) };
  const sport = {
    game: g, here, started, number: ++made, connections: [], disposed: false, given: players,
    ...(globalThis.__letIn !== undefined && { join(p) { const r = globalThis.__letIn; if (r === true) g.players.push({ ...p, score: 0 }); return r; } }),
    setConnected(id, on) { this.connections.push([id, on]); }, input() {}, update() {}, resize() {}, dispose() { sport.disposed = true; },
    phoneState: () => ({ yourTurn: true, detect: null, prompt: 'Go', status: '', buttons: [] }), hud: () => ({ title: '', info: '', prompt: '', scores: [] }),
    result: () => null, snapshot: () => ({ n: g.players.length }), applySnapshot() {},
  };
  return (globalThis.__sport = sport);
}`;
before(async () => {
  registerHooks({ resolve(s, c, next) { const r = next(s, c); return c.parentURL?.endsWith('/js/arcade.js') && /\/js\/sports\/[a-z]+\.js$/.test(r.url) ? { url: 'data:text/javascript,' + encodeURIComponent(stub), shortCircuit: true } : r; } });
  for (const k of ['document', 'addEventListener', 'requestAnimationFrame']) saved[k] = globalThis[k];
  globalThis.document = { createElement: node, addEventListener() {}, getElementById(id) { if (!elements.has(id)) elements.set(id, node()); return elements.get(id); } };
  globalThis.addEventListener = () => {}; globalThis.requestAnimationFrame = (fn) => { fn(); return 0; };
  ({ createArcade } = await import('../js/arcade.js'));
});
after(() => { for (const [k, v] of Object.entries(saved)) if (v === undefined) delete globalThis[k]; else globalThis[k] = v; });

async function room({ n = 2, letIn, sport = 'darts', mode = 'party', running = false } = {}) {
  globalThis.__letIn = letIn; globalThis.__sport = null;
  const players = [], phones = new Map(), toasts = [], names = ['Josh', 'Mom', 'Dad', 'Gran', 'Eve', 'Fay', 'Gus', 'Hal', 'Ida'];
  const come = (i) => { players.push({ id: `u${i}`, name: names[i], color: rules.ALL_COLORS[i], connected: true }); phones.set(`u${i}`, { link: { send() {} } }); };
  for (let i = 0; i < n; i++) come(i);
  const base = { sound: {}, toast: (t) => toasts.push(t), changed() {}, canPick: () => true, onLeaveGolf() {}, onEnd() {}, onResult() {}, room: () => 'ABCD', party: () => ({ running, planning: false, view: () => null, stop() {}, score() {} }) };
  const arcade = createArcade({ ...base, watching: false, phones, players: () => players });
  arcade.play(sport, mode);
  for (let i = 0; i < 30 && !globalThis.__sport; i++) await new Promise((r) => setTimeout(r, 5));
  return { players, phones, toasts, arcade, come, base, drop(i) { phones.delete(`u${i}`); players[i].connected = false; arcade.sync(); }, back(i) { phones.set(`u${i}`, { link: { send() {} } }); players[i].connected = true; arcade.sync(); } };
}

test('somebody new: in as soon as the sport says so, with 0, and everybody keeps their score', async () => {
  const r = await room({ letIn: false }), first = globalThis.__sport; first.game.players[0].score = 40;
  r.come(2); r.arcade.sync(); r.arcade.frame(0.05);
  let s = r.arcade.stateFor('u2').sport; assert.equal(s.playing, false); assert.equal(s.wait, 'soon'); assert.deepEqual(r.arcade.waiting(), [], 'no reason to start again');
  globalThis.__letIn = true; r.arcade.frame(0.05);
  const now = globalThis.__sport; s = r.arcade.stateFor('u2').sport;
  assert.notEqual(now, first); assert.ok(first.disposed); assert.equal(now.game, first.game); assert.equal(now.started, 2); assert.deepEqual(now.given.map((p) => p.name), ['Josh', 'Mom', 'Dad']);
  assert.equal(s.playing, true); assert.equal(s.wait, null); assert.deepEqual(now.game.players.map((p) => p.score), [40, 0, 0]);
  assert.equal(r.arcade.seatOf('u2'), 'p2'); assert.ok(r.toasts.includes('Dad is in! Playing from now on'));
  r.arcade.frame(0.05); assert.equal(globalThis.__sport, now, 'built once');
});

test('somebody new in a game that cannot take them: next game, the host is asked, one tap starts again with them', async () => {
  const r = await room({ sport: 'boxing', mode: 'versus' });
  r.come(2); r.arcade.frame(0.05); r.arcade.frame(0.05);
  assert.equal(r.arcade.stateFor('u2').sport.wait, 'next'); assert.deepEqual(r.arcade.waiting().map((p) => p.name), ['Dad']);
  assert.equal(r.toasts.filter((t) => t === 'Dad is in the next game').length, 1);
  const q = hostQuestion({ waiting: r.arcade.waiting().map((p) => p.name), canRestart: r.arcade.canRestart() }); assert.equal(q.words, 'Dad is waiting. Restart with them?'); assert.equal(q.yes, 'Restart');
  globalThis.__sport = null; assert.equal(r.arcade.input('u0', { t: 'restart' }, true), true);
  for (let i = 0; i < 30 && !globalThis.__sport; i++) await new Promise((f) => setTimeout(f, 5));
  assert.deepEqual(globalThis.__sport.given.map((p) => p.name), ['Josh', 'Mom', 'Dad']); assert.deepEqual(r.arcade.waiting(), []);
});

test('never a restart in the middle of a tournament', async () => {
  const r = await room({ sport: 'boxing', mode: 'versus', running: true }); r.come(2); r.arcade.frame(0.05);
  assert.equal(r.arcade.canRestart(), false); assert.equal(hostQuestion({ waiting: ['Dad'], canRestart: r.arcade.canRestart() }), null);
});

test('somebody who dropped keeps their seat and score, and is never asked to wait', async () => {
  const r = await room({ letIn: true }), sport = globalThis.__sport; sport.game.players[1].score = 25;
  r.drop(1); r.arcade.frame(0.05); r.back(1); r.arcade.frame(0.05);
  assert.equal(globalThis.__sport, sport); assert.deepEqual(sport.connections, [['p1', false], ['p1', true]]);
  assert.equal(r.arcade.seatOf('u1'), 'p1'); assert.equal(sport.game.players.length, 2); assert.equal(sport.game.players[1].score, 25); assert.equal(r.arcade.stateFor('u1').sport.playing, true);
});

test('somebody who dropped stays marked as away when a new one makes the picture grow', async () => {
  const r = await room({ letIn: false }); r.drop(1); r.come(2); globalThis.__letIn = true; r.arcade.frame(0.05);
  assert.deepEqual(globalThis.__sport.connections, [['p1', false]]);
});

test('sitting out is a choice: no question, and nobody is pulled in', async () => {
  const r = await room({ letIn: true, n: 3 }), sport = globalThis.__sport; r.players[2].sitOut = true; r.arcade.sitOut('u2'); r.arcade.frame(0.05);
  assert.deepEqual(r.arcade.waiting(), []); assert.equal(r.arcade.stateFor('u2').sport.wait, null);
  delete r.players[2].sitOut; r.arcade.frame(0.05); assert.equal(globalThis.__sport, sport); assert.equal(r.arcade.stateFor('u2').sport.wait, 'next'); assert.deepEqual(r.arcade.waiting().map((p) => p.name), ['Dad']);
});

test('eight in the game: the ninth waits', async () => { const r = await room({ letIn: true, n: 8 }); r.come(8); r.arcade.frame(0.05); assert.equal(r.arcade.stateFor('u8').sport.wait, 'next'); });

test('a friend\'s computer grows along, keeps the lengths of the start and says the same about who waits', async () => {
  const r = await room({ letIn: false }); r.come(2); r.arcade.frame(0.05);
  const far = createArcade({ ...r.base, watching: true, phones: new Map(), players: () => r.players }), send = () => far.applySnapshot(JSON.parse(JSON.stringify(r.arcade.snapshot())));
  const host = globalThis.__sport; send(); for (let i = 0; i < 30 && globalThis.__sport === host; i++) await new Promise((f) => setTimeout(f, 5));
  const before = globalThis.__sport; send(); assert.deepEqual(r.arcade.snapshot().arcade.waits, [['Dad', 'soon']]);
  globalThis.__letIn = true; r.arcade.frame(0.05); send();
  const now = globalThis.__sport; assert.notEqual(now, before); assert.ok(before.disposed); assert.deepEqual(now.given.map((p) => p.name), ['Josh', 'Mom', 'Dad']); assert.equal(now.started, 2);
  assert.equal(now.game.players.length, 3, 'its own old match has no place for the new one');
});

test('each screen shows its own players; a screen without a player shows the whole game, never an empty picture', async () => {
  const r = await room({ letIn: false }), seen = async (ids) => {
    const far = createArcade({ ...r.base, watching: true, phones: new Map(), players: () => r.players, playersHere: () => ids && new Set(ids) }), before = globalThis.__sport;
    far.applySnapshot(JSON.parse(JSON.stringify(r.arcade.snapshot()))); for (let i = 0; i < 30 && globalThis.__sport === before; i++) await new Promise((f) => setTimeout(f, 5));
    assert.notEqual(globalThis.__sport, before); return globalThis.__sport.here();
  };
  assert.deepEqual([...await seen(['u1'])], [1]); assert.equal(await seen([]), null); assert.equal(await seen(null), null);
});

test('somebody who comes while the kart track is being picked is in that race', async () => {
  const r = await room({ sport: 'karts', mode: 'park' }); r.come(2); assert.equal(r.arcade.stateFor('u2').sport.wait, null);
  globalThis.__sport = null; r.arcade.input('u0', { t: 'start' }, true); for (let i = 0; i < 30 && !globalThis.__sport; i++) await new Promise((f) => setTimeout(f, 5));
  assert.deepEqual(globalThis.__sport.given.map((p) => p.name), ['Josh', 'Mom', 'Dad']);
});

test('golf: somebody new pays the most strokes for each hole they missed; somebody who dropped keeps their card', () => {
  const g = rules.createGame([{ id: 'a', name: 'Josh', color: '#fff' }, { id: 'b', name: 'Mom', color: '#000' }]);
  sit.startGolfRound(g, 'lake');
  for (let hole = 0; hole < 2; hole++) { for (const p of g.players) { p.strokes = 3; p.done = true; p.scores[hole] = 3; } g.phase = 'holeOver'; sit.golfAdvance(g); }
  assert.equal(g.holeIndex, 2);
  sit.golfConnect(g, 'b', false); sit.golfAdd(g, { id: 'b', name: 'Mom' }); assert.deepEqual(g.players[1].scores, [3, 3]);
  sit.golfAdd(g, { id: 'c', name: 'Dad', color: '#123' });
  const c = g.players[2]; assert.deepEqual(c.scores, [0, 1].map((i) => rules.courseOf(g)[i].par + 5)); assert.equal(c.done, false);
});

test('somebody the host removed asks, and only the host lets them in', () => {
  const d = createDoor(), link = {}; assert.equal(d.knock('x', 'Dad', link, 0), null, 'nobody to keep out');
  d.remove('x', 'Dad'); assert.equal(d.has('x'), true); assert.equal(hostQuestion({ removed: d.list() }), null, 'quiet until they ask');
  assert.equal(d.knock('x', 'Dad', link, 1000), 'asked'); assert.equal(d.has('x'), true, 'asking is not coming in');
  const q = hostQuestion({ removed: d.list(), waiting: ['Mom'], canRestart: true }); assert.equal(q.words, 'Dad wants to come back in.'); assert.equal(q.yes, 'Let back in');
  assert.equal(d.notNow(q.n, 2000).link, link); assert.equal(d.knock('x', 'Dad', link, 3000), 'no'); assert.equal(hostQuestion({ removed: d.list() }), null);
  assert.equal(d.knock('x', 'Dad', link, 63000), 'asked'); assert.equal(d.gone('x', {}), false); assert.equal(d.gone('x', link), true, 'they hung up');
  const again = createDoor(); again.restore(JSON.parse(JSON.stringify(d.save()))); assert.equal(again.list()[0].name, 'Dad'); again.restore(['old-id', 7]); assert.equal(again.has('old-id'), true);
  assert.equal(d.letIn(99), null); assert.equal(d.letIn(q.n).id, 'x'); assert.equal(d.has('x'), false);
  assert.ok(!JSON.stringify(createDoor().list()).includes('id'));
});

test('plain words: one line and at most one button, also when it fails', () => {
  assert.equal(joinWords({ room: 'ABCD' }).title, 'Connecting…'); assert.equal(joinWords({ room: 'ABCD' }).button, null);
  assert.equal(joinWords({ room: 'ABCD', tries: 1, why: 'not-found' }).button, 'code'); assert.equal(joinWords({ tries: 1, why: 'timeout' }).button, 'retry');
  assert.match(joinWords({ tries: 4, why: 'timeout' }).text, /mobile data/); assert.equal(joinWords({ online: false }).title, 'No internet'); assert.equal(joinWords({ asked: true }).button, 'back');
  assert.equal(waitWords('next')[0], 'You’re in the next game'); assert.equal(waitWords('soon')[0], 'You’re in!');
  assert.equal(hostQuestion({ waiting: ['Dad', 'Mom'], canRestart: true }).words, 'Dad and Mom are waiting. Restart with them?');
});

test('pause: one person against computers can stop the clock, two people cannot, and a new friend starts it again', async () => {
  const r = await room({ n: 1, letIn: false, sport: 'boxing', mode: 'versus' }), sport = globalThis.__sport, given = []; sport.update = (dt) => given.push(dt);
  const frame = () => { r.arcade.frame(0.05); return given.at(-1); }, said = () => r.arcade.stateFor('u0').sport;
  assert.equal(frame(), 0.05); assert.equal(said().canPause, true);
  r.arcade.input('u0', { t: 'pause', on: true }, true); assert.equal(frame(), 0); assert.equal(said().paused, true); assert.equal(r.arcade.snapshot().arcade.paused, true);
  r.arcade.input('u0', { t: 'pause', on: false }, true); assert.equal(frame(), 0.05); assert.equal(said().paused, false);
  const two = await room({ n: 2, sport: 'boxing', mode: 'versus' }); two.arcade.input('u0', { t: 'pause', on: true }, true);
  assert.equal(two.arcade.stateFor('u0').sport.canPause, false); assert.equal(two.arcade.stateFor('u0').sport.paused, false);
});

test('a friend\'s computer waits for the track and then shows the one that is raced, never another', async () => {
  const r = await room({ sport: 'karts', mode: 'park' }), far = createArcade({ ...r.base, watching: true, phones: new Map(), players: () => r.players }), send = () => far.applySnapshot(JSON.parse(JSON.stringify(r.arcade.snapshot()))), rest = () => new Promise((f) => setTimeout(f, 40));
  globalThis.__sport = null; send(); await rest(); assert.equal(globalThis.__sport, null, 'nothing is built while the host picks'); assert.equal(far.choosing(), true);
  r.arcade.input('u0', { t: 'pick', sport: 'karts', mode: 'castle' }, true); send(); assert.equal(far.snapshot().arcade.mode, 'castle');
  r.arcade.input('u0', { t: 'start' }, true); await rest(); const host = globalThis.__sport; assert.ok(host);
  send(); await rest(); assert.notEqual(globalThis.__sport, host); assert.equal(far.choosing(), false); assert.equal(far.snapshot().arcade.mode, 'castle'); assert.equal(far.snapshot().arcade.mode, r.arcade.snapshot().arcade.mode);
});
