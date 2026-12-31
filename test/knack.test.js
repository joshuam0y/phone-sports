import test from 'node:test';
import assert from 'node:assert/strict';
import { missed, hit, helpOf, fire, withRow } from '../js/sports/knack.js';
import * as V from '../js/sports/volley-core.js';
import * as R from '../js/sports/rally-core.js';

const people = [{ id: 'a', name: 'Ann', color: '#f00' }];
const random = () => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

test('help comes after two misses in a row, fades with hits, and hard mode has none', () => {
  const p = {}; missed(p); assert.equal(helpOf(p), 0); missed(p); assert.equal(helpOf(p), 0.5); missed(p); assert.equal(helpOf(p), 1);
  hit(p, 'good'); assert.ok(helpOf(p) > 0 && helpOf(p) < 1); hit(p, 'perfect'); hit(p, 'perfect'); assert.equal(helpOf(p), 0);
  const h = {}; for (let i = 0; i < 5; i++) missed(h, true); assert.equal(helpOf(h), 0);
});
test('perfect hits in a row make a fire that good ones keep and a miss puts out', () => {
  const p = {}; hit(p, 'perfect'); assert.equal(fire(p), 0); hit(p, 'perfect'); hit(p, 'good'); assert.equal(p.row, 2); assert.ok(fire(p) > 0);
  assert.equal(withRow('Perfect!', p.row), 'Perfect x2!'); assert.equal(withRow('Perfect!', 1), 'Perfect!'); missed(p); assert.equal(fire(p), 0);
});

/** Plays volleyball with a person who swings `err` seconds from the right moment, or never. */
function volley(mode, err, seconds) {
  const m = V.createMatch({ mode, players: people, random: random() }), p = m.players.find((q) => q.human), rows = []; let done = null, most = 0;
  for (let t = 0; t < seconds; t += 1 / 60) {
    V.step(m, 1 / 60); most = Math.max(most, helpOf(p));
    if (m.phase === 'serve' && m.server === p.seat && m.time - m.phaseAt > 1) V.swing(m, 'a', { power: 0.6, go: 'low' });
    const k = m.contact;
    if (err !== null && k?.seat === p.seat && k !== done && k.kind === 'spike' && k.t - m.time < 0.4) V.leap(m, 'a');
    if (err !== null && k?.seat === p.seat && k !== done && m.time >= k.t + err - 0.001) { done = k; V.swing(m, 'a', { power: 0.6 }); }
    for (const e of m.events) if (e.type === 'hit' && e.row && e.id > (rows.at(-1) ?? 0)) rows.push(e.id);
  }
  return { m, p, rows, most };
}
test('volleyball: somebody who never swings gets a longer moment, also on a friend’s screen; not in hard mode', () => {
  const { m, most } = volley('normal', null, 90); assert.ok(most > 0);
  assert.equal(volley('hard', null, 90).most, 0);
  m.contact = { seat: 0, t: 1, x: 0, y: 1, z: 1, kind: 'bump', reach: true, help: 1 };
  const w = V.createMatch({ mode: 'normal', players: people, random: random() }); V.unpack(w, JSON.parse(JSON.stringify(V.pack(m))));
  assert.equal(V.windowOf(w), V.windowOf(m)); assert.ok(V.windowOf(w) > 0.36);
});
test('volleyball: perfect timing in a row is told on every screen and counted', () => {
  const { m, rows } = volley('normal', 0, 60); assert.ok(rows.length > 2);
  const s = V.statsOf(m); assert.ok(Number(s.rows[0].values[s.labels.indexOf('Perfect hits')]) > 3); assert.ok(s.labels.includes('Best streak'));
});
/** Badminton with a person who hits at the right moment, or never. */
function rally(sportId, mode, hits, seconds) {
  const m = R.createMatch({ sportId, mode, players: people, random: random() }), p = m.players[0]; let done = null, most = 0, rows = 0, seen = 0;
  for (let t = 0; t < seconds; t += 1 / 60) {
    R.step(m, 1 / 60); most = Math.max(most, helpOf(p)); const k = m.contact;
    if (m.phase === 'serve' && m.server === 0 && m.time - m.phaseAt > 1) R.swing(m, 'a', { power: 0.6, side: 'fore' });
    if (hits && m.phase === 'rally' && k?.seat === 0 && k !== done && m.time >= k.t) { done = k; R.swing(m, 'a', { power: 0.7, side: k.high ? 'over' : k.fore ? 'fore' : 'back' }); }
    for (const e of m.events) if (e.id > seen) { seen = e.id; if (e.type === 'hit' && e.row) rows++; }
  }
  return { m, most, rows };
}
test('badminton: help for misses and rows for perfect hits; the other racket games stay as they were', () => {
  assert.ok(rally('badminton', 'normal', false, 60).most > 0); assert.equal(rally('badminton', 'hard', false, 60).most, 0); assert.equal(rally('tennis', 'normal', false, 60).most, 0);
  const good = rally('badminton', 'normal', true, 60); assert.ok(good.rows > 1); assert.equal(rally('tennis', 'normal', true, 60).rows, 0);
  good.m.contact = { seat: 0, t: 1, x: 0, y: 1, z: 1, side: 1, fore: true, high: false, help: 0.5 };
  const w = R.createMatch({ sportId: 'badminton', mode: 'normal', players: people }); R.unpack(w, JSON.parse(JSON.stringify(R.pack(good.m)))); assert.equal(w.contact.help, 0.5);
});
