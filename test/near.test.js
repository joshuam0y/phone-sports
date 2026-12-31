// People at a friend's computer: what their phone does shows on the screen beside them at once, and the host stays right (near.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createKarts } from '../js/sports/kart-core.js';
import { createKartNear } from '../js/sports/kart-near.js';
import { createArms } from '../js/sports/fight-near.js';
import { createBoxing, PUNCH } from '../js/sports/boxing-core.js';
import { createNearPhone, createNearScreen } from '../js/near.js';
import { delta, apply, trim } from '../js/frames.js';
import { blend } from '../js/sports/baseball-kit.js';
import { createSlowWatch, slowWords } from '../js/slow-sign.js';
import { rng } from '../js/scene-util.js';

const people = [0, 1].map((i) => ({ id: `p${i}`, name: `P${i}`, color: '#fff', avatar: {}, handed: 'right' }));
const copy = (v) => JSON.parse(JSON.stringify(v));

/** A race on the host, 105 ms away, watched by p1 who drives there. `near`: does the phone tell the screen beside it? */
export function farRace({ near = true, seconds = 25, way = 105, held = 60, seed = 4, mode = 'park', press = false, kind = 'race', short = 0 }) {
  const random = rng(seed), host = createKarts({ mode, players: people, random, way: kind }), here = createKarts({ mode, players: people, random: rng(9), way: kind }), late = (way * 2 + held) / 1000;
  host.players.forEach((p) => { p.ready = true; }); host.players[1].elsewhere = true; host.players[1].driftAuto = false;
  while (host.phase !== 'race') host.update(1 / 60);
  const mirror = createKartNear({ g: here, lead: (id) => (near && id === 'p1' ? late - short / 1000 : 0) }), sent = [], pics = [], up = [], truth = [], shown = [];
  let wheel = 0; const turns = [];
  for (let i = 0; i < seconds * 60; i++) {
    const now = i * 1000 / 60;
    if (i % 75 === 0) { wheel = Math.sin(i * 7.7) > 0 ? 0.55 : -0.55; turns.push({ now, wheel }); }
    if (i % 2 === 0) { const msg = { t: 'steer', x: wheel, p: 0 }; up.push({ at: now + way + random() * 20, msg }); if (near) mirror.tell('p1', msg, now - way - held + late * 1000); }
    if (press && i % 140 === 70) { const msg = { t: 'button', id: 'drift' }; up.push({ at: now + way + random() * 20, msg }); if (near) mirror.tell('p1', msg, now - way - held + late * 1000); }
    for (const u of up.filter((x) => x.at <= now)) { up.splice(up.indexOf(u), 1); host.input('p1', u.msg); }
    host.update(1 / 60); truth.push({ now, k: copy(host.frame().k), ph: host.phase });
    if (i % 2 === 0) sent.push({ at: now, there: now + way + random() * Math.min(25, way), s: copy(host.frame()) });
    for (const s of sent.filter((x) => x.there <= now)) { sent.splice(sent.indexOf(s), 1); if (!pics.length || s.at > pics.at(-1).at) pics.push(s); }
    const time = now - way - held; while (pics.length > 1 && pics[1].at <= time) pics.shift();
    if (!pics.length || pics[0].at > time) continue;
    const [a, b] = pics, f = b ? blend(a.s, b.s, (time - a.at) / (b.at - a.at), ['t', 'left', 'k', 'ghosts'], ['things'], true) : a.s;
    const out = mirror.show(f, pics, time, 1 / 60); shown.push({ now, k: out.k, f: out, for: time + mirror.ahead * 1000 });
  }
  return { truth, shown, turns, late };
}
const answer = ({ shown, turns }, from = 5000) => { const waits = turns.filter((t, i) => t.now > from && turns[i - 1]?.wheel !== t.wheel).map((t) => { const s = shown.find((x) => x.now >= t.now && x.k[1][5] * Math.sign(t.wheel) > 0.1); return s ? s.now - t.now : 999; }); return waits.reduce((a, b) => a + b, 0) / waits.length; };

for (const press of [false, true]) test(`karts: your own kart answers at once in another city, and is where the host will say${press ? ', drifting by hand' : ''}`, () => {
  const off = farRace({ near: false, press }), on = farRace({ press }), was = answer(off), is = answer(on);
  assert.ok(was > 250 && is < 110, `from the wheel to the picture ${Math.round(was)} ms before, ${Math.round(is)} now`);
  const wrong = [], steps = [];
  on.shown.forEach((s, i) => {
    if (s.now < 6000) return;
    const t = on.truth.find((x) => x.now >= s.for); if (t && t.ph === 'race') wrong.push(Math.hypot(t.k[1][0] - s.k[1][0], t.k[1][2] - s.k[1][2]));
    const p = on.shown[i - 1].k[1]; steps.push(Math.hypot(p[0] - s.k[1][0], p[2] - s.k[1][2]) * 60);
  });
  wrong.sort((a, b) => a - b); const mid = wrong[wrong.length >> 1], most = wrong[Math.floor(wrong.length * 0.95)];
  assert.ok(mid < 0.6 && most < 3, `off by ${mid.toFixed(2)} m, at worst ${most.toFixed(2)}`);
  const odd = steps.slice(1).filter((v, i) => Math.abs(v - steps[i]) > 6).length / steps.length;
  assert.ok(odd < 0.03, `${(odd * 100).toFixed(1)}% uneven steps`);
});

test('karts: two computers in one house: as even as before', () => {
  for (const short of [0, 6, 14, 22]) { // the host's idea of how late it is may be a little off
  const { shown, turns } = farRace({ way: 3, held: 32, short }), steps = []; shown.forEach((s, i) => { if (s.now > 6000) { const p = shown[i - 1].k[1]; steps.push(Math.hypot(p[0] - s.k[1][0], p[2] - s.k[1][2]) * 60); } });
  const odd = steps.slice(1).filter((v, i) => Math.abs(v - steps[i]) > 3).length / steps.length; assert.ok(odd < 0.01, `${short}: ${(odd * 100).toFixed(1)}% uneven steps`); assert.ok(answer({ shown, turns }) < 130); }
});

test('karts: without the phone nearby nothing at all is different, and same-house players cost nothing extra', () => {
  const { shown, late } = farRace({ near: false, seconds: 4 }); assert.ok(late > 0.2);
  assert.ok(shown.every((s) => Math.abs(s.for - (s.now - 165)) < 0.01));
  const g = createKarts({ mode: 'park', players: people, random: rng(1) }); g.players.forEach((p) => { p.ready = true; }); for (let i = 0; i < 600; i++) g.update(1 / 60);
  assert.equal(g.phase, 'race'); assert.deepEqual(g.frame().own, []);
});

test('boxing: a glove moves at once and lands when the host says so', () => {
  const lag = (k) => PUNCH[k].hit * 0.77, arms = createArms({ hit: (k) => PUNCH[k].hit, lag }), late = 0.27; let hostAt = null, first = null, landed = null, before = -1;
  for (let i = 0; i < 90; i++) {
    const t = i / 60; if (i === 10) arms.swing('p1', 'jab');
    const since = t - 10 / 60 - late; hostAt = since >= 0 && since + lag('jab') < PUNCH.jab.end ? { kind: 'jab', at: since + lag('jab') } : null;
    const a = arms.show('p1', hostAt, late, true, 1 / 60);
    if (a && first === null) first = i - 10; if (a && a.at >= PUNCH.jab.hit && landed === null) landed = t - 10 / 60;
    if (a && a.at < PUNCH.jab.hit) { assert.ok(a.at >= before - 0.02, 'never back before it lands'); before = a.at; }
  }
  assert.ok(first <= 1, `after ${first} pictures`); assert.ok(Math.abs(landed - (late + 0.03)) < 0.04, `lands after ${landed}`);
  arms.swing('p1', 'hook'); let shown = 0; for (let i = 0; i < 90; i++) if (arms.show('p1', null, late, true, 1 / 60)) shown++;
  assert.ok(shown > 10 && shown < 50, 'one the host never took is put down again'); assert.equal(arms.show('p1', null, late, true, 1 / 60), null);
});

test('boxing: somebody far away gets as long to guard as somebody here', () => {
  const tell = (far) => { const g = createBoxing({ mode: 'computer', players: [people[0]], random: rng(3) }); g.players[0].far = far; for (let i = 0; i < 1200; i++) { g.update(1 / 60); if (g.box[1].plan) return g.box[1].tell; } return null; };
  assert.ok(Math.abs(tell(0.25) - tell(0) - 0.25) < 0.001);
});

const line = () => { const on = {}, c = { open: false, serialization: 'json', sent: [], on: (t, f) => { (on[t] ??= []).push(f); }, emit: (t, v) => { for (const f of on[t] ?? []) f(v); }, send(m) { c.sent.push(m); }, close() { c.open = false; c.emit('close'); } }; return c; };
test('the phone tells the computer beside it, only what it needs, and gives up quietly', () => {
  let t = 0, made = [], c; const p = createNearPhone((id, o) => { made.push([id, o]); return (c = line()); }, { now: () => t });
  p.to('short', 'p1'); p.to('abcdefgh-1234', 'somebody'); assert.equal(made.length, 0);
  p.to('abcdefgh-1234', 'p1'); assert.equal(made[0][1].metadata.as, 'p1'); p.tell({ t: 'steer', x: 1 }); assert.equal(c.sent.length, 0);
  c.open = true; c.emit('open'); p.tell({ t: 'steer', x: 1 }); p.tell({ t: 'chat', text: 'hi' }); assert.deepEqual(c.sent, [{ t: 'steer', x: 1 }]);
  p.to('abcdefgh-1234', 'p1'); assert.equal(made.length, 1); c.close();
  for (let i = 0; i < 60; i++) { t += 1000; p.to('abcdefgh-1234', 'p1'); } assert.ok(made.length <= 6, `${made.length} tries`);
  p.to(null, 'p1'); p.tell({ t: 'steer', x: 1 }); assert.equal(p.open, false);
});
test('the computer takes only phones, one for each player, and a repeated swing once', () => {
  const heard = [], s = createNearScreen((as, msg) => heard.push([as, msg.t])), a = line(), b = line(), odd = line();
  odd.metadata = { role: 'watcher', as: 'p1' }; assert.equal(s.accept(odd), false); odd.metadata = { role: 'near', as: 'p99' }; assert.equal(s.accept(odd), false);
  a.metadata = b.metadata = { role: 'near', as: 'p1' }; a.open = b.open = true; assert.ok(s.accept(a)); assert.ok(s.has('p1'));
  a.emit('data', { t: 'box', seq: 5 }); a.emit('data', { t: 'box', seq: 5 }); a.emit('data', { t: 'end' }); a.emit('data', null); assert.deepEqual(heard, [['p1', 'box']]);
  assert.ok(s.accept(b)); assert.equal(a.open, false); assert.ok(s.has('p1')); b.close(); assert.equal(s.has('p1'), false);
});

test('small pictures: only the numbers in a list that changed, and what was new behind', () => {
  const r = rng(8), g = createKarts({ mode: 'park', players: people, random: r }); g.players.forEach((p) => { p.ready = true; }); for (let i = 0; i < 900; i++) g.update(1 / 60);
  let base = trim(g.frame()), short = 0, long = 0;
  for (let i = 0; i < 600; i++) { g.update(1 / 60); const now = trim(g.frame()), d = delta(base, now, true); assert.deepEqual(apply(copy(base), d && copy(d)), now); short += JSON.stringify(d).length; long += JSON.stringify(delta(base, now)).length; if (i % 25 === 0) base = now; }
  assert.ok(short < long * 0.8, `${short} of ${long}`);
  for (const [a, b] of [[[1, 2, 3], [2, 3, 4]], [[], [1]], [[1], []], [[1, [2, 3]], [1, [2, 4]]], [[{ a: 1 }], [{ b: 1 }]], [[1, 2], [3]], [[1, null], [null, 1]]]) assert.deepEqual(apply({ v: copy(a) }, delta({ v: a }, { v: b }, true)), { v: b });
});

test('the sign about a slow connection: only after a while, only when it is really bad, and gone when it is fine', () => {
  const s = createSlowWatch(), run = (sec, late, silent = false) => { let v; for (let i = 0; i < sec; i++) { t += 1000; if (!silent) heard = t; v = s.push(late, heard, t); } return v; }; let t = 0, heard = 0;
  assert.equal(run(30, 0.2), false, 'two cities on a good line'); assert.equal(run(3, 0.5), false); assert.equal(run(3, 0.5), true); assert.equal(run(20, 0.28), true); assert.equal(run(8, 0.15), false);
  assert.equal(run(9, 0.1, true), true, 'nothing heard at all'); assert.equal(createSlowWatch().push(0, null, 99999), false, 'an older page never says');
  assert.equal(slowWords(['Dad']), 'Dad’s connection is slow'); assert.equal(slowWords(['Dad', 'Mom']), 'Dad and Mom have a slow connection'); assert.equal(slowWords([]), 'A friend’s connection is slow');
});
