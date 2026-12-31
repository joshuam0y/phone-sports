// The table of what everybody did, at the end of a match.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { add, cleanStats, most, of, tallies } from '../js/tally.js';
import { rng } from '../js/scene-util.js';
import { CATALOG } from '../js/catalog.js';
import * as V from '../js/sports/volley-core.js';
import * as R from '../js/sports/rally-core.js';
import { createBowling } from '../js/sports/bowling-core.js';
import { createBaseball } from '../js/sports/baseball-core.js';
import { createBasketball } from '../js/sports/basketball-core.js';
import { createDarts } from '../js/sports/darts-core.js';
import { createKarate } from '../js/sports/karate-core.js';
import { createBoxing } from '../js/sports/boxing-core.js';
import { createSword } from '../js/sports/sword-core.js';
import { createArchery } from '../js/sports/archery-core.js';
import { createKarts } from '../js/sports/kart-core.js';
import { createTower } from '../js/sports/tower-core.js';
import { createSnow } from '../js/sports/snow-core.js';
import { createWake } from '../js/sports/wake-core.js';
import { createDash } from '../js/sports/dash-core.js';
import { createParty } from '../js/sports/party-core.js';
import { createRace } from '../js/sports/race-core.js';
import { createDonkey } from '../js/sports/donkey-core.js';
import { createOutdoors } from '../js/sports/outdoors-core.js';
import { createHunt } from '../js/sports/hunt-core.js';
import { createFrisbee } from '../js/sports/frisbee-core.js';
import { createAirHockey } from '../js/sports/airhockey-core.js';
import { createTrack } from '../js/sports/track-core.js';
import * as golf from '../js/rules.js';

const people = (n) => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i, color: '#ff5a36', connected: true, avatar: {} }));
const table = (s) => Object.fromEntries(s.rows.map((r) => [r.id, Object.fromEntries(s.labels.map((l, i) => [l, r.values[i]]))]));

test('stats: what nobody did is left out, and texts from another computer are cut', () => {
  const ps = people(2); add(ps[0], 'hits'); add(ps[0], 'hits', 2); most(ps[1], 'far', 7); most(ps[1], 'far', 3); add(undefined, 'hits');
  assert.deepEqual(tallies(ps, [['Hits', 'hits'], ['Far', 'far'], ['Never', 'never'], ['In', () => of(0, 0)]]), { labels: ['Hits', 'Far'], rows: [{ id: 'p0', values: ['3', '0'] }, { id: 'p1', values: ['0', '7'] }] });
  assert.equal(cleanStats(null, ['p0']), null); assert.equal(cleanStats({ labels: [], rows: [] }, ['p0']), null); assert.equal(cleanStats({ labels: ['a'], rows: [{ id: 'x', values: ['1'] }] }, ['p0']), null);
  const s = cleanStats({ labels: ['x'.repeat(99), 'b'], rows: [{ id: 'p0', values: ['y'.repeat(99)] }, null] }, ['p0']);
  assert.equal(s.labels[0].length, 18); assert.deepEqual(s.rows[0].values, ['y'.repeat(14), '']);
});

test('stats: every sport and mode gives a table that fits, at the start and later on', () => {
  const make = { baseball: createBaseball, bowling: createBowling, basketball: createBasketball, darts: createDarts, boxing: createBoxing, karate: createKarate, sword: createSword, archery: createArchery, karts: createKarts, donkey: createDonkey, fishing: createOutdoors, hunting: createHunt, track: createTrack, airhockey: createAirHockey, race: createRace, snow: createSnow, wake: createWake, tower: createTower, dash: createDash, party: createParty, board: createParty, frisbee: createFrisbee };
  const fits = (s, n, name) => {
    assert.ok(s.labels.length <= 10, name); assert.equal(s.rows.length, n, name);
    for (const l of s.labels) assert.ok(l.length <= 18, `${name}: ${l}`);
    for (const r of s.rows) for (const v of r.values) assert.ok(typeof v === 'string' && v.length <= 14 && !/undefined|NaN|Infinity|null|object/.test(v), `${name}: ${v}`);
  };
  for (const def of CATALOG) for (const mode of def.modes) for (const n of [1, 3]) {
    const name = `${def.id} ${mode.id} ${n}`;
    if (def.id === 'golf') { fits(golf.golfStats(golf.createGame(people(n)).players), n, name); continue; }
    if (def.file === 'volley') { const m = V.createMatch({ mode: mode.id, players: people(n), random: rng(3) }); for (let i = 0; i < 1500; i++) V.step(m, 1 / 30); fits(V.statsOf(m), n, name); continue; }
    if (def.file === 'rally') { const m = R.createMatch({ sportId: def.id, mode: mode.id, players: people(n), random: rng(3) }); for (let i = 0; i < 1500; i++) R.step(m, 1 / 30); fits(R.statsOf(m.players.filter((p) => p.human)), Math.min(4, n), name); continue; }
    assert.ok(make[def.id], `${def.id} has no stats`);
    const g = make[def.id]({ mode: mode.id, players: people(n), random: rng(4) });
    fits(g.stats(), n, name);
    for (let i = 0; i < 3000 && g.phase !== 'over'; i++) g.update(1 / 20);
    fits(g.stats(), n, name);
  }
});

/** A volleyball match in which the person hits everything, or only some of it. */
function volley(seed, miss = 0) {
  const r = rng(seed), m = V.createMatch({ mode: 'normal', players: people(1), random: r }), plan = new Map(), told = { bump: 0, set: 0, serve: 0, whiff: 0, spike: 0 }; let seen = 0;
  while (m.phase !== 'over' && m.time < 900) {
    V.step(m, 1 / 60);
    for (const e of m.events) if (e.id > seen) { seen = e.id; if (e.seat === 0 && e.type === 'whiff') told.whiff++; if (e.seat === 0 && e.type === 'hit') told[e.kind]++; }
    const k = m.contact; if (m.phase === 'serve' && m.server === 0 && m.time - m.phaseAt > 1) V.swing(m, 'p0', { power: 0.9 });
    if (m.phase !== 'rally' || k?.seat !== 0 || !k.reach || k.hit) continue;
    if (!plan.has(m.ballId)) plan.set(m.ballId, { skip: r() < miss, jump: true });
    const q = plan.get(m.ballId); if (q.skip) continue;
    if (q.jump && k.kind === 'spike' && m.time > k.t - 0.45) { V.leap(m, 'p0'); q.jump = false; }
    if (m.time >= k.t) V.swing(m, 'p0', { power: 0.9 });
  }
  return { m, told, t: table(V.statsOf(m)).p0 };
}
test('stats: volleyball says what somebody won, and shares as percentages', () => {
  const { t, told, m } = volley(1), kills = m.players[0].tally.kills ?? 0, share = (v) => Number(/^(\d+)%$/.exec(v)[1]);
  assert.ok(kills > 0); assert.equal(share(t['Spikes scored']), Math.round(100 * kills / told.spike));
  assert.ok(Number(t['Points won']) >= kills && Number(t['Points won']) <= m.score[0], JSON.stringify(t));
  assert.equal(share(t['Balls saved']), 100); assert.equal(Number(t.Sets), told.set); assert.equal(t['Good serves'], undefined);
  assert.ok(share(t['Serves in']) >= 0 && share(t['Serves in']) <= 100); assert.equal(m.players[0].tally.serves, told.serve);
  const bad = volley(6, 0.5), did = bad.m.players[0].tally; assert.equal((did.bumpsMissed ?? 0) + (did.missed ?? 0), bad.told.whiff); assert.ok(bad.told.whiff > 0);
  assert.ok(share(bad.t['Balls saved']) < 100);
});

test('stats: rackets count serves, returns, winners and the longest rally, also over a whole cup', () => {
  const ps = people(2).map((p) => ({ ...p, tally: {} })), m = R.createMatch({ sportId: 'badminton', mode: 'versus', players: ps, random: rng(8) });
  const run = () => { while (m.phase !== 'over' && m.time < 900) { R.step(m, 1 / 60); const k = m.contact; if (m.phase === 'serve' && m.time - m.phaseAt > 1) R.swing(m, m.players[m.server].id, { power: 0.7, side: 'fore' }); else if (m.phase === 'rally' && k && m.time >= k.t) R.swing(m, m.players[k.seat].id, { power: 0.8, side: k.high ? 'over' : k.fore ? 'fore' : 'back', lift: 0 }); } };
  run(); const one = table(R.statsOf(ps)); assert.ok(Number(one.p0['Balls hit back']) > 0 && Number(one.p0['Longest rally']) > 1, JSON.stringify(one)); assert.match(one.p0['Serves in'], /^\d+%$/);
  R.restart(m, ps); run(); const both = table(R.statsOf(ps)); assert.ok(Number(both.p0['Balls hit back']) > Number(one.p0['Balls hit back']));
});

test('stats: golf counts putts and starts again with a new round', () => {
  const g = golf.createGame(people(1), { random: rng(2) }); golf.startGame(g); const p = g.players[0];
  golf.setClub(g, 'p0', 'putter'); golf.applySwing(g, 'p0', { power: 0.5, faceDeg: 0 }); golf.finishShot(g, { mode: 'rest', x: p.pos.x, z: p.pos.z - 5 });
  assert.equal(table(golf.golfStats(g.players)).p0.Putts, '1'); golf.endGame(g); golf.startGame(g); assert.deepEqual(golf.golfStats(g.players).labels, []);
});

test('stats: the big screen, watching screens and the phone all have their place for it', () => {
  const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  assert.match(read('js/arcade.js'), /stats: statsNow\(\)/); assert.match(read('js/arcade.js'), /stats: seat \? mine/); assert.match(read('js/phone-arcade.js'), /id="acStats"/); assert.match(read('index.html'), /id="cardStats"/);
});
