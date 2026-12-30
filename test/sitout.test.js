
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as rules from '../js/rules.js';
import * as sit from '../js/sitout.js';

let createArcade, saved = {};
const elements = new Map();

function node() {
  const classes = new Set();
  const n = {
    style: { setProperty() {} }, dataset: {}, children: [], hidden: false, textContent: '',
    classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), toggle(c, on) { if (on) classes.add(c); else classes.delete(c); }, contains: (c) => classes.has(c) },
    append(...a) { this.children.push(...a); },
    replaceChildren(...a) { this.children = a; },
    setAttribute() {}, toggleAttribute() {}, removeAttribute() {}, hasAttribute() { return false; },
    addEventListener() {}, querySelectorAll() { return []; }, querySelector() { return null; },
    before() {}, after() {}, remove() {}, blur() {}, getContext() { return null; },
  };
  return n;
}

const stub = `
import { createKarts } from CORE_KARTS;
import { createTrack } from CORE_TRACK;
import { createDarts } from CORE_DARTS;
import * as rally from CORE_RALLY;

export function createSport(options) {
  const { sportId, mode, players } = options;
  let core = null, set = (id, on) => { const p = players.find((q) => q.id === id); if (p) p.connected = on; };
  if (sportId === 'karts') core = createKarts({ mode, players });
  else if (sportId === 'track') core = createTrack({ mode, players });
  else if (sportId === 'darts') core = createDarts({ mode, players });
  else if (sportId === 'tennis') core = rally.createMatch({ sportId, mode, players });
  if (core) set = (id, on) => sportId === 'tennis' ? rally.setConnected(core, id, on) : core.setConnected(id, on);
  const sport = {
    options, core, inputs: [], connections: [],
    setConnected(id, on) { this.connections.push([id, on]); set(id, on); },
    input(id, msg) { this.inputs.push([id, msg]); },
    phoneState() { return { yourTurn: true, detect: null, prompt: 'Go', status: '', buttons: [] }; },
    hud() { return { title: '', info: '', prompt: '', scores: [] }; },
    update() {}, result() { return null; }, snapshot() { return null; }, dispose() {}, resize() {},
  };
  globalThis.__sitoutSport = sport;
  return sport;
}
`;

before(async () => {
  const root = new URL('../js/sports/', import.meta.url);
  const source = stub
    .replace('CORE_KARTS', JSON.stringify(new URL('karts.js', root).href.replace('karts.js', 'kart-core.js')))
    .replace('CORE_TRACK', JSON.stringify(new URL('track-core.js', root).href))
    .replace('CORE_DARTS', JSON.stringify(new URL('darts-core.js', root).href))
    .replace('CORE_RALLY', JSON.stringify(new URL('rally-core.js', root).href));
  registerHooks({
    resolve(specifier, context, next) {
      const result = next(specifier, context);
      if (context.parentURL?.endsWith('/js/arcade.js') && /\/js\/sports\/[a-z]+\.js$/.test(result.url)) {
        return { url: 'data:text/javascript,' + encodeURIComponent(source), shortCircuit: true };
      }
      return result;
    },
  });
  for (const k of ['document', 'addEventListener', 'requestAnimationFrame']) saved[k] = globalThis[k];
  globalThis.document = {
    createElement: () => node(),
    addEventListener() {},
    getElementById(id) { if (!elements.has(id)) elements.set(id, node()); return elements.get(id); },
  };
  globalThis.addEventListener = () => {};
  globalThis.requestAnimationFrame = (fn) => { fn(); return 0; };
  ({ createArcade } = await import('../js/arcade.js'));
});

after(() => { for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete globalThis[k]; else globalThis[k] = v; } });

const tick = () => new Promise((r) => setTimeout(r, 10));

function room(out = [], n = 4) {
  const players = Array.from({ length: n }, (_, i) => ({ id: 'u' + i, name: 'Player' + i, color: rules.COLORS[i], connected: true, ...(out.includes(i) ? { sitOut: true } : {}) }));
  const phones = new Map(players.map((p) => [p.id, { messages: [], link: { send(msg) { phones.get(p.id).messages.push(msg); } } }]));
  const toasts = [];
  globalThis.__sitoutSport = null;
  const arcade = createArcade({
    watching: false, phones, players: () => players, room: () => 'ABCD', sound: {},
    toast: (t) => toasts.push(t), changed() {}, canPick: () => true, onLeaveGolf() {}, onEnd() {}, onResult() {},
    party: () => ({ running: false, planning: false, action: () => ({ label: 'Play', ready: true }), view: () => null, stop() {}, score() {} }),
  });
  async function start(sport, mode) {
    assert.equal(arcade.play(sport, mode), true);
    if (sport === 'karts') arcade.input('u' + 0, { t: 'start' }, true);
    for (let i = 0; i < 20 && !globalThis.__sitoutSport; i++) await tick();
    return globalThis.__sitoutSport;
  }
  const leave = (i) => { players[i].sitOut = true; arcade.sitOut(players[i].id); };
  return { players, phones, toasts, arcade, start, leave };
}
const names = (s) => s.options.players.map((p) => p.name);

test('every sport starts without players who are sitting out', async () => {
  const { CATALOG } = await import('../js/catalog.js');
  for (const sport of CATALOG.filter((s) => s.file)) {
    const r = room([1, 3]);
    const s = await r.start(sport.id, sport.modes[0].id);
    assert.ok(s, sport.id);
    assert.deepEqual(names(s), ['Player0', 'Player2'], sport.id);
    assert.equal(r.arcade.stateFor('u1').sport.playing, false);
    assert.equal(r.arcade.stateFor('u2').sport.playing, true);
    assert.equal(r.phones.size, 4);
    r.arcade.end();
  }
});

test('kart grids, relay legs, teams and turns leave out sitting-out players', async () => {
  let r = room([0, 2, 4], 5);
  let s = await r.start('karts', 'park');
  assert.deepEqual(names(s), ['Player1', 'Player3']);
  assert.deepEqual(s.core.karts.filter((k) => k.who >= 0).map((k) => s.core.players[k.who].name).sort(), ['Player1', 'Player3']);
  r.arcade.end();

  r = room([0, 3], 5);
  s = await r.start('track', 'relay');
  assert.deepEqual(names(s), ['Player1', 'Player2', 'Player4']);
  const relayNames = new Set(s.core.cast.filter((c) => c.person >= 0).map((c) => c.name));
  assert.deepEqual([...relayNames].sort(), ['Player1', 'Player2', 'Player4']);
  r.arcade.end();

  r = room([1, 2]);
  s = await r.start('tennis', 'normal');
  assert.equal(s.options.mode, 'versus');
  assert.deepEqual(s.core.players.filter((p) => p.human).map((p) => p.name).sort(), ['Player0', 'Player3']);
  r.arcade.end();

  r = room([0, 1]);
  s = await r.start('darts', 'party');
  assert.deepEqual(s.core.players.filter((p) => !p.cpu && !p.bot).map((p) => p.name), ['Player2', 'Player3']);
  r.arcade.end();
});

test('one player can play when everyone else sits out, and a game cannot start when all sit out', async () => {
  let r = room([0, 1, 2]);
  const s = await r.start('tennis', 'normal');
  assert.deepEqual(names(s), ['Player3']);
  assert.equal(s.core.players.filter((p) => p.human).length, 1);
  assert.equal(sit.nobodyPlaying(r.players), false);
  r.arcade.end();

  r = room([0, 1, 2, 3]);
  assert.equal(r.arcade.play('darts', 'party'), false);
  assert.equal(r.arcade.active, false);
  assert.ok(r.toasts.includes(sit.NOBODY_PLAYING));
  assert.equal(sit.nobodyPlaying(r.players), true);
});

test('sitting out mid-game disconnects that player from the sport only, until the next game', async () => {
  const r = room([], 3);
  const s = await r.start('karts', 'park');
  r.leave(0);
  assert.deepEqual(s.connections, [['p0', false]]);
  assert.equal(s.core.players[0].connected, false);
  assert.equal(s.core.players[1].connected, true);
  assert.equal(r.phones.size, 3);
  assert.equal(r.players[0].connected, true);
  assert.equal(r.arcade.satOut('u0'), true);
  assert.equal(r.arcade.stateFor('u0').sport.playing, false);

  r.arcade.input('u0', { t: 'steer', x: 1 }, true);
  assert.equal(s.inputs.length, 0);

  delete r.players[0].sitOut; // join next game
  r.arcade.sync();
  assert.equal(s.core.players[0].connected, false);
  assert.equal(r.arcade.stateFor('u0').sport.playing, false);

  r.arcade.end();
  globalThis.__sitoutSport = null;
  const again = await r.start('karts', 'park');
  assert.deepEqual(names(again), ['Player0', 'Player1', 'Player2']);
  r.arcade.end();
});

test('a player who sits out while a sport is loading is skipped when it opens', async () => {
  const r = room([], 3);
  r.arcade.play('darts', 'party');
  r.leave(1);
  for (let i = 0; i < 20 && !globalThis.__sitoutSport; i++) await tick();
  await tick();
  const s = globalThis.__sitoutSport;
  assert.equal(s.core.players.find((p) => p.name === 'Player1').connected, false);
  assert.equal(s.core.players.find((p) => p.name === 'Player2').connected, true);
  r.arcade.end();
});

test('the leader can still pick the kart track while sitting out, and the grid changes before the race', async () => {
  const r = room([3]);
  r.arcade.play('karts', 'park');
  r.leave(1);
  delete r.players[1].sitOut;
  r.leave(2);
  assert.equal(r.arcade.input('u0', { t: 'pick', sport: 'karts', mode: 'city' }, true), true);
  r.leave(0);
  r.arcade.input('u0', { t: 'start' }, true);
  for (let i = 0; i < 20 && !globalThis.__sitoutSport; i++) await tick();
  const s = globalThis.__sitoutSport;
  assert.deepEqual(names(s), ['Player1']);
  r.arcade.end();
});

const golf = (out = []) => {
  const g = rules.createGame([0, 1, 2].map((i) => ({ id: 'u' + i, name: 'Player' + i, color: rules.COLORS[i] })));
  for (const i of out) g.players[i].sitOut = true;
  return g;
};

test('golf skips players sitting out and keeps them in the room', () => {
  const g = golf([0]);
  sit.startGolfRound(g, 'one');
  assert.equal(rules.currentPlayer(g).id, 'u1');
  for (const id of ['u1', 'u2']) {
    assert.equal(rules.currentPlayer(g).id, id);
    const swing = rules.applySwing(g, id, { power: .5, faceDeg: 0 });
    assert.ok(swing);
    sit.golfStep(g, () => rules.finishShot(g, { mode: 'holed' }));
    if (g.phase === 'result') sit.golfAdvance(g);
  }
  assert.equal(g.phase, 'holeOver');
  assert.equal(g.players[0].scores[0], null);
  sit.endGolfRound(g);
  assert.equal(g.players.length, 3);
  assert.ok(g.players.every((p) => p.connected && !p.golfOut));
});

test('sitting out during golf passes the turn on, and reconnecting does not put that player back', () => {
  const g = golf();
  sit.startGolfRound(g, 'lake');
  assert.equal(rules.currentPlayer(g).id, 'u0');
  g.players[0].sitOut = true;
  sit.golfSitOut(g, 'u0');
  assert.equal(rules.currentPlayer(g).id, 'u1');
  assert.equal(g.players[0].connected, true);
  sit.golfConnect(g, 'u0', false);
  sit.golfConnect(g, 'u0', true);
  assert.equal(g.players[0].golfOut, 'mid');
  assert.equal(rules.currentPlayer(g).id, 'u1');

  delete g.players[0].sitOut;
  assert.equal(g.players[0].golfOut, 'mid');
  g.phase = 'gameOver';
  sit.golfAdvance(g);
  assert.equal(g.phase, 'ready');
  assert.equal(g.players[0].golfOut, undefined);
  assert.equal(rules.currentPlayer(g).id, 'u0');
});

test('golf does not start when everybody sits out', () => {
  const g = golf([0, 1, 2]);
  sit.startGolfRound(g, 'lake');
  assert.equal(g.phase, 'lobby');
});

test('the host keeps the leader in control and refuses to start when everyone sits out', () => {
  const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  const part = (a, b) => {
    const i = main.indexOf(a), j = main.indexOf(b, i + a.length);
    assert.ok(i >= 0 && j > i, a);
    return main.slice(i, j);
  };
  let started = 0;
  const toasts = [];
  const g = golf([0]);
  const phones = new Map(g.players.map((p) => [p.id, {}]));
  const ctx = {
    game: g, phones, leader: 'u0', leaderGoneAt: 0, LEADER_WAIT: 30000, Date,
    ...sit, arcade: { active: false, sitOut() {} }, votes: { on: false },
    party: { view: () => null, go: () => false },
    comingUp: () => ({ sport: 'golf', mode: 'lake' }), keysFor: () => [],
    endPractice() {}, range: null, brief: null, briefs: 0,
    changed() {}, toast: (t) => toasts.push(t),
    students: () => g.players.filter((p) => phones.has(p.id) && !p.sitOut),
    restingChoices: new Set(),
  };
  vm.createContext(ctx);
  ctx.arcade = {
    active: false,
    sitOut(id) { this.last = id; },
    start() { started++; this.active = true; return true; },
    end() { this.active = false; },
  };
  vm.runInContext(
    part('function checkLeader()', 'setInterval(() => { if (!watching && checkLeader())')
    + part('function sitOut(', 'function handleInput(')
    + part('function cannotStart()', 'function startGolf()')
    + part('function end()', 'function next()'),
    ctx);

  assert.equal(ctx.checkLeader(), false);
  assert.equal(ctx.leader, 'u0');
  ctx.start();
  assert.equal(started, 1, 'the sitting-out leader can start');
  ctx.sitOut('u1', true);
  assert.equal(ctx.arcade.last, 'u1');
  assert.equal(phones.size, 3);
  ctx.end();
  assert.equal(ctx.arcade.active, false);

  ctx.sitOut('u2', true);
  ctx.start();
  assert.equal(started, 1, 'no game starts when everybody sits out');
  assert.equal(toasts.at(-1), sit.NOBODY_PLAYING);
  assert.equal(ctx.checkLeader(), false);
  assert.equal(ctx.leader, 'u0');
  assert.equal(g.players.length, 3);

  ctx.sitOut('u2', false);
  ctx.start();
  assert.equal(started, 2);
});

test('somebody who sat out from the start still watches after asking to join the next game', async () => {
  const r = room([0], 3);
  await r.start('tennis');
  const id = 'u0', me = r.players.find((p) => p.id === id);
  assert.equal(r.arcade.stateFor(id).sport.playing, false);
  delete me.sitOut; // join next game
  r.arcade.sync();
  assert.equal(r.arcade.satOut(id), true);
  assert.equal(r.arcade.satOut('u1'), false);
  r.arcade.end();
  assert.equal(r.arcade.satOut(id), false);
});

test('friends can pick the relay, hunting and a golf course; without a choice, and in other sports, it is the standard mode', async () => {
  const play = async (sport, mode, n = 3) => {
    const r = room([], n);
    r.arcade.pick(sport); if (mode) r.arcade.pick(sport, mode);
    r.arcade.sync(); // somebody comes or goes: the choice stays
    const shown = r.arcade.menu.mode;
    r.arcade.start();
    for (let i = 0; i < 20 && !globalThis.__sitoutSport; i++) await tick();
    const s = globalThis.__sitoutSport; r.arcade.end();
    return [shown, s?.options.mode];
  };
  assert.deepEqual(await play('track', 'relay'), ['relay', 'relay']);
  assert.deepEqual(await play('hunting', 'hearts'), ['hearts', 'hearts']);
  assert.deepEqual(await play('hunting'), ['points', 'points']);
  assert.equal((await play('golf', 'snow'))[0], 'snow');
  assert.deepEqual(await play('tennis', 'easy', 2), ['versus', 'versus']);
});

test('restart: the same sport and mode from the start, only by the leader, and the kart track is kept', async () => {
  const r = room([], 2); await r.start('darts', '301'); const first = globalThis.__sitoutSport; globalThis.__sitoutSport = null;
  r.arcade.input('u1', { t: 'restart' }, false); await tick(); assert.equal(globalThis.__sitoutSport, null);
  r.arcade.input('u0', { t: 'restart' }, true); for (let i = 0; i < 20 && !globalThis.__sitoutSport; i++) await tick();
  assert.ok(globalThis.__sitoutSport && globalThis.__sitoutSport !== first); assert.equal(globalThis.__sitoutSport.options.mode, first.options.mode); assert.deepEqual(names(globalThis.__sitoutSport), names(first));
  const k = room([], 2); await k.start('karts'); const race = globalThis.__sitoutSport; globalThis.__sitoutSport = null;
  k.arcade.restart(); for (let i = 0; i < 20 && !globalThis.__sitoutSport; i++) await tick();
  assert.equal(globalThis.__sitoutSport?.options.mode, race.options.mode);
});
