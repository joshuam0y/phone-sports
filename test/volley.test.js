import test from 'node:test';
import assert from 'node:assert/strict';
import * as V from '../js/sports/volley-core.js';
import { MotionDetector } from '../js/motion.js';
import { rng } from '../js/scene-util.js';
import { ArmTracker } from '../js/arm-live.js';
import { EVERYDAY, perform, random } from './arm-model.js';

const people = (n) => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i, connected: true }));
/** Plays a match; everybody hits at about the right moment. each(m) runs every frame. */
function play({ mode = 'normal', n = 1, seed = 1, skill = 0.12, each = () => {}, until = () => false, jump = true }) {
  const r = rng(seed), m = V.createMatch({ mode, players: people(n), random: r }), plan = new Map();
  while (m.phase !== 'over' && m.time < 900 && !until(m)) {
    V.step(m, 1 / 60); each(m);
    for (const p of m.players) if (p.human && !p.bot && skill !== null) {
      const k = m.contact;
      if (m.phase === 'serve' && m.server === p.seat && m.time - m.phaseAt > 1) V.swing(m, p.id, { power: 0.7 });
      if (m.phase !== 'rally' || k?.seat !== p.seat || !k.reach || k.hit) continue;
      if (!plan.has(m.ballId)) plan.set(m.ballId, { at: k.t + (r() + r() - 1) * skill, jump });
      const q = plan.get(m.ballId);
      if (q.jump && k.kind === 'spike' && m.time > k.t - 0.45) { V.leap(m, p.id); q.jump = false; }
      if (m.time >= q.at) V.swing(m, p.id, { power: 0.8 });
    }
  }
  return m;
}
const reach = (kind, seed = 1, o = {}) => { for (let s = seed; s < seed + 40; s++) { const m = play({ seed: s, until: (q) => q.phase === 'rally' && q.contact?.kind === kind && q.contact.reach && !q.contact.hit && q.players[q.contact.seat].human && q.contact.t - q.time > 0.6, ...o }); if (m.phase === 'rally') return m; } assert.fail('never ' + kind); };

test('volleyball: every mode with 1 to 8 people plays to an end, won by two', () => {
  for (const { id } of V.MODES) for (const n of [1, 2, 3, 4, 5, 8]) {
    const m = play({ mode: id, n, seed: n + 3 }); assert.equal(m.phase, 'over', `${id} ${n}`);
    const [a, b] = m.score; assert.ok(Math.max(a, b) >= V.RULES.target && (Math.abs(a - b) >= 2 || Math.max(a, b) === V.RULES.cap), m.score.join());
    assert.ok(m.players.every((p) => Number.isFinite(p.x + p.z)));
  }
});

test('volleyball: friends share a side, or are split over both', () => {
  const sides = (mode, n) => V.createMatch({ mode, players: people(n) }).players.filter((p) => p.human).map((p) => p.team);
  assert.deepEqual(sides('normal', 2), [0, 0]); assert.equal(new Set(sides('versus', 2)).size, 2); assert.equal(new Set(sides('normal', 6)).size, 2);
});

test('volleyball: too early never costs anything, and the next swing still counts', () => {
  for (const kind of ['bump', 'spike']) {
    const m = reach(kind), k = m.contact, id = m.players[k.seat].id;
    assert.equal(V.swing(m, id, { power: 0.8 }), 'early'); assert.ok(!k.hit);
    while (m.time < k.t) V.step(m, 1 / 120);
    assert.equal(V.swing(m, id, { power: 0.8 }), 'hit');
  }
});

test('volleyball: a lift is a bump or a set; before a spike it is a jump, and the spike after it is faster', () => {
  const b = reach('bump'), id = b.players[b.contact.seat].id; while (b.time < b.contact.t - 0.05) V.step(b, 1 / 120);
  assert.equal(V.leap(b, id), 'hit');
  const speed = (jump) => {
    const m = reach('spike'), k = m.contact, who = m.players[k.seat].id; while (m.time < k.t - 0.4) V.step(m, 1 / 120);
    if (jump) { assert.equal(V.leap(m, who), 'leap'); assert.equal(V.leap(m, who), null, 'once at a time'); }
    while (m.time < k.t) V.step(m, 1 / 120); V.swing(m, who, { power: 0.9 }); V.step(m, 1 / 60);
    return { v: Math.hypot(m.ball.vx, m.ball.vz), label: m.events.filter((e) => e.type === 'hit').at(-1).label };
  };
  const plain = speed(false), jumped = speed(true);
  assert.equal(plain.label, 'Over!'); assert.match(jumped.label, /spike/i); assert.ok(jumped.v > plain.v * 1.3, `${jumped.v} ${plain.v}`);
});

test('volleyball: nobody at the phone: the game goes on, and somebody who leaves is played by the computer', () => {
  const idle = play({ skill: null }); assert.equal(idle.phase, 'over'); assert.equal(idle.winner, 1);
  const m = play({ n: 2, until: (q) => q.time > 5 }); V.setConnected(m, 'p1', false); const p = m.players.find((q) => q.id === 'p1'); assert.equal(p.bot, true);
  V.setConnected(m, 'p1', true); assert.equal(p.bot, false);
  assert.equal(V.swing(m, 'nobody', {}), null); assert.equal(V.leap(m, 'nobody'), null);
});

test('volleyball: a watching screen sees the same match', () => {
  const m = reach('spike'), copy = V.createMatch({ mode: 'normal', players: people(1) });
  const s = JSON.parse(JSON.stringify(V.pack(m))); copy.time = s.t; V.unpack(copy, s);
  const a = V.ballPos(m), b = V.ballPos(copy); assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 0.05);
  assert.deepEqual(copy.score, m.score); assert.equal(copy.contact.kind, 'spike'); assert.ok(JSON.stringify(s).length < 1500);
});

// ---------- what the phone feels ----------
const MOVES = {
  bump: ['under', { elev: 18, elbow: 35, grip: 60 }, [[220, { elev: 58, elbow: 22 }]]], 'soft bump': ['under', { elev: 18, elbow: 35, grip: 60 }, [[340, { elev: 50, elbow: 30 }]]],
  set: ['under', { elev: 55, elbow: 120, grip: 75 }, [[220, { elev: 125, elbow: 35 }]]], 'soft set': ['under', { elev: 55, elbow: 115, grip: 75 }, [[340, { elev: 110, elbow: 50 }]]],
  spike: ['over', { elev: 30, elbow: 95, grip: 75 }, [[160, { elev: 110, elbow: 95 }], [200, {}], [170, { elev: 55, elbow: 20 }]]],
};
for (const [name, [stroke, start, keys]] of Object.entries(MOVES)) test(`volleyball: the phone feels a ${name}`, () => {
  const r = random(5); let felt = 0;
  for (let i = 0; i < 60; i++) {
    const left = i % 2 === 1, d = new MotionDetector({ kind: 'racket', sport: 'volleyball', handed: left ? 'left' : 'right' }); d.expect(stroke);
    const by = keys.map(([ms, to]) => [ms * r.range(0.88, 1.18), Object.fromEntries(Object.entries(to).map(([k, v]) => [k, v * r.range(0.93, 1.07)]))]);
    let up = false, down = false;
    for (const s of perform(start, by, { left, seed: i + 1 }).samples) { const e = d.push(s); if (d.leapt()) up = true; else if (e && up) down = true; }
    if (up && (stroke === 'under' || down)) felt++;
  }
  assert.ok(felt >= 57, `${felt} of 60`);
});

test('volleyball: standing ready, or lifting the phone slowly to read it, is not a bump', () => {
  let wrong = 0;
  for (const [name, e] of Object.entries(EVERYDAY)) if (/swaying|to read/.test(name)) for (let i = 0; i < 10; i++) {
    const d = new MotionDetector({ kind: 'racket', sport: 'volleyball', handed: 'right' }); d.expect('under');
    for (const s of perform(e.start, [[e.ms, {}]], { seed: i + 1, waves: e.waves }).samples) { d.push(s); if (d.leapt()) wrong++; }
  }
  assert.equal(wrong, 0);
});

/** Where a jump spike by p0 lands, to the right as the hitter sees it. turn: how far the hitter is turned, in radians. */
function spikeTo(turn, seed, team = 0) {
  const m = reach('spike', seed * 50, team ? { mode: 'versus', n: 2, until: (q) => q.phase === 'rally' && q.contact?.kind === 'spike' && q.contact.reach && !q.contact.hit && q.players[q.contact.seat].id === 'p1' && q.contact.t - q.time > 0.6 } : {});
  const k = m.contact, who = m.players[k.seat].id; m.blocker = -1; while (m.time < k.t - 0.4) V.step(m, 1 / 120);
  V.leap(m, who, 0, turn); while (m.time < k.t) V.step(m, 1 / 120); V.swing(m, who, { power: 0.9 }); V.step(m, 1 / 60);
  const b = m.ball; return { x: (b.x + b.vx * b.end) * V.sideOf(m.players[k.seat].team), z: b.z + b.vz * b.end };
}
test('volleyball: a spike goes where the hitter is turned to, from either side of the net, and stays in', () => {
  for (const team of [0, 1]) for (let s = 1; s <= 8; s++) {
    const left = spikeTo(-0.9, s, team), right = spikeTo(0.9, s, team);
    assert.ok(left.x < -1.2 && right.x > 1.2, `team ${team}: ${left.x} ${right.x}`);
    for (const b of [left, right]) assert.ok(Math.abs(b.x) <= V.COURT.W / 2 && Math.abs(b.z) <= V.COURT.L / 2);
  }
  assert.equal(V.aimOf(0.2), 0); assert.equal(V.aimOf(undefined), 0); assert.ok(V.aimOf(-0.5) < -0.4);
});

test('volleyball: a block works best turned the way the spike goes, and never the other way', () => {
  const blocks = (spike, turn) => { let n = 0; for (let s = 1; s <= 25; s++) {
    // p0 spikes straight at p1, who is at the net
    const m = reach('spike', s * 40, { mode: 'versus', n: 2, until: (q) => q.phase === 'rally' && q.contact?.kind === 'spike' && q.contact.reach && !q.contact.hit && q.players[q.contact.seat].id === 'p0' && q.contact.t - q.time > 0.6 });
    const k = m.contact, p = m.players.find((q) => q.id === 'p1'); m.blocker = p.seat; m.blockX = k.x;
    while (m.time < k.t - 0.4) V.step(m, 1 / 120); V.leap(m, 'p0', 0, spike); while (m.time < k.t - 0.15) V.step(m, 1 / 120); V.leap(m, 'p1', 0, turn);
    while (m.time < k.t) V.step(m, 1 / 120); V.swing(m, 'p0', { power: 0.9 }); for (let i = 0; i < 40; i++) V.step(m, 1 / 60);
    if (m.events.some((e) => e.kind === 'block' && e.t > k.t - 0.01)) n++;
  } return n; };
  // The hitter's right is the blocker's left.
  const same = blocks(0.9, -0.9), wrong = blocks(0.9, 0.9), ahead = blocks(0.9, 0), plain = blocks(0, 0);
  assert.equal(wrong, 0); assert.ok(same > ahead && same >= 12, `${same} ${ahead}`); assert.ok(plain >= 12, `${plain}`);
});

test('volleyball: a jump while facing ahead is not taken for a turn, and a turned one is, with either hand', () => {
  for (const left of [false, true]) for (const turn of [0, 50, -50]) for (let i = 0; i < 15; i++) {
    const arm = new ArmTracker(), d = new MotionDetector({ kind: 'racket', sport: 'volleyball', handed: left ? 'left' : 'right' }); d.expect('over');
    const keys = [...(turn ? [[300, { trunk: turn }]] : []), [180, { elev: 105, elbow: 105, plane: 40, trunk: turn + (left ? 15 : -15) }], [180, {}]];
    let at = null; for (const s of perform({ elev: 30, elbow: 95, grip: 75 }, keys, { left: false, seed: i + 1 }).samples) { arm.push(s); d.push(s); if (d.leapt()) at ??= arm.arm.turn; }
    assert.ok(at !== null); assert.equal(Math.sign(V.aimOf(at)), Math.sign(-turn) + 0, `${turn}: ${at}`);
  }
});

test('volleyball: the flick up of a jump is never taken for the spike itself', () => {
  for (const first of ['swing', 'leap']) {
    const m = reach('spike'), k = m.contact, who = m.players[k.seat].id; while (m.time < k.t - 0.3) V.step(m, 1 / 120);
    if (first === 'leap') assert.equal(V.leap(m, who), 'leap');
    V.swing(m, who, { power: 0.5 }); V.step(m, 0.03);
    if (first === 'swing') assert.equal(V.leap(m, who), 'leap');
    assert.ok(!k.hit, first);
    while (m.time < k.t) V.step(m, 1 / 120); assert.equal(V.swing(m, who, { power: 0.9 }), 'hit'); V.step(m, 1 / 60);
    assert.match(m.events.filter((e) => e.type === 'hit').at(-1).label, /spike/i, first);
  }
});

test('volleyball: a ball just out of reach becomes a dive, one far away still lands', () => {
  const dive = (mode, n) => { let dives = 0, digs = 0, lost = 0; for (let s = 1; s <= 12; s++) { let last = -1; const m = play({ mode, n, seed: s, skill: 0.05, each: (q) => { const k = q.contact; if (k?.kind !== 'bump' || q.ballId === last) return; last = q.ballId; if (k.dive) dives++; else if (!k.reach) lost++; } }); digs += m.players.reduce((a, p) => a + (p.tally?.digs ?? 0), 0); } return { dives, digs, lost }; };
  const a = dive('hard', 1), b = dive('versus', 2);
  assert.ok(a.dives > 3 && a.digs > 0, JSON.stringify(a)); assert.ok(b.dives > 3 && b.lost > b.dives / 4, JSON.stringify(b));
});

// ---------- how hard: soft, normal, hard ----------
/** Power of the real stroke (not the wind-up) for many people; k: how much longer than a brisk one it takes. */
function powers(stroke, start, keys, hit, k, n = 60) {
  const r = random(5), out = [];
  for (let i = 0; i < n; i++) {
    const left = i % 2 === 1, d = new MotionDetector({ kind: 'racket', sport: 'volleyball', handed: left ? 'left' : 'right' }); d.expect(stroke);
    const by = keys.map(([ms, to], j) => [ms * (j === hit ? k : 1) * r.range(0.88, 1.18), Object.fromEntries(Object.entries(to).map(([a, v]) => [a, v * r.range(0.93, 1.07)]))]);
    const p = perform(start, by, { left, seed: i + 1 }), from = 5020 + p.strokes[hit].from; let got = null;
    for (const s of p.samples) { const e = d.push(s); if (e && s.t >= from) got ??= e.power; if (e && s.t < from) assert.ok(e.lift < -0.15, 'going back is told by its direction'); }
    out.push(got);
  }
  return out;
}
const SWINGS = {
  spike: ['over', { elev: 30, elbow: 95, grip: 75 }, [[160, { elev: 110, elbow: 95 }], [200, {}], [170, { elev: 55, elbow: 20 }]], 2],
  'serve from above': ['serve', { elev: 30, elbow: 95, grip: 75 }, [[350, { elev: 115, elbow: 110 }], [150, {}], [190, { elev: 50, elbow: 20 }]], 2],
  'serve from below': ['serve', { elev: 15, elbow: 25, grip: 60 }, [[320, { elev: -25, elbow: 15 }], [240, { elev: 65, elbow: 30 }], [500, { elev: 15, elbow: 40 }]], 1],
};
for (const [name, [stroke, start, keys, hit]] of Object.entries(SWINGS)) test(`volleyball: soft, normal and hard are told apart: ${name}`, () => {
  for (const [step, k] of [['soft', 2], ['normal', 1.2], ['hard', 0.75]]) {
    const all = powers(stroke, start, keys, hit, k), right = all.filter((p) => p !== null && V.stepOf(p) === step).length;
    assert.ok(all.every((p) => p !== null), `${step}: every swing is felt`); assert.ok(right >= 50, `${step}: ${right} of 60`);
  }
});

/** A jump spike of p0 with this power, hit at the right moment. */
function spiked(power, seed = 1) {
  const m = reach('spike', seed), k = m.contact, who = m.players[k.seat].id; while (m.time < k.t - 0.4) V.step(m, 1 / 120);
  V.leap(m, who); while (m.time < k.t) V.step(m, 1 / 120); V.swing(m, who, { power }); V.step(m, 1 / 120); return m;
}
test('volleyball: a harder swing is a faster spike, a soft one drops short, and the phone says the same words as the screen', () => {
  const [soft, normal, hard] = [0.35, 0.65, 1].map((p) => spiked(p)), speed = (m) => Math.hypot(m.ball.vx, m.ball.vz), land = (m) => Math.abs(m.ball.z + m.ball.vz * m.ball.end);
  assert.ok(speed(normal) > speed(soft) * 1.25 && speed(hard) > speed(normal) * 1.2, [soft, normal, hard].map(speed).join()); assert.ok(land(soft) < 3.4 && land(hard) > 3.4);
  for (const [m, words] of [[soft, 'Soft spike!'], [normal, 'Perfect spike!'], [hard, 'Power spike!']]) { assert.equal(m.events.filter((e) => e.type === 'hit').at(-1).label, words); assert.equal(m.events.filter((e) => e.type === 'feel').at(-1).say, words); }
});

test('volleyball: taking the arm back is not the serve, and a flick up first makes it a jump serve', () => {
  const ready = () => { const m = V.createMatch({ mode: 'normal', players: people(1), random: rng(4) }); while (m.time < 1) V.step(m, 1 / 60); return m; }, last = (m) => m.events.filter((e) => e.kind === 'serve').at(-1);
  const plain = ready(); assert.equal(V.swing(plain, 'p0', { power: 0.4, lift: -0.9 }), 'setup'); V.step(plain, 0.1); assert.equal(plain.phase, 'serve');
  assert.equal(V.swing(plain, 'p0', { power: 0.9, lift: 0.8 }), 'serve'); assert.equal(last(plain).label, 'Power serve!');
  const only = ready(); V.swing(only, 'p0', { power: 0.4, lift: -0.9 }); for (let i = 0; i < 60; i++) V.step(only, 1 / 60); assert.equal(only.phase, 'rally', 'nothing followed: it was the serve');
  const jump = ready(); assert.equal(V.leap(jump, 'p0'), 'leap'); assert.equal(V.swing(jump, 'p0', { power: 0.6 }), 'setup'); for (let i = 0; i < 20; i++) V.step(jump, 1 / 60);
  assert.equal(V.swing(jump, 'p0', { power: 0.9, lift: 0.8 }), 'serve'); assert.equal(last(jump).label, 'Jump serve!'); assert.ok(Math.hypot(jump.ball.vx, jump.ball.vz) > Math.hypot(plain.ball.vx, plain.ball.vz) * 1.1);
});

test('volleyball: time never slows down in play, and only a few winning spikes of a person are worth a replay', () => {
  let points = 0, shown = 0, most = 0;
  for (let s = 1; s <= 12; s++) {
    let was = null, here = 0, seen = 0;
    play({ seed: s, each: (m) => {
      if (was !== null) assert.ok(Math.abs(m.time - was - 1 / 60) < 1e-6, `${m.time - was}`);
      was = m.time;
      for (const e of m.events) if (e.id > seen) {
        seen = e.id; if (e.type === 'point') points++;
        if (!V.worthReplay(m, e)) continue;
        here++; assert.equal(e.reason, 'Winning spike!'); assert.ok(m.players.some((p) => p.human && p.team === e.team));
      }
    } });
    shown += here; most = Math.max(most, here);
  }
  assert.ok(shown >= 3 && shown < points / 3, `${shown} of ${points}`); assert.ok(most <= 5, `${most} in one match`);
});

test('volleyball: easy, normal and hard are clearly different', () => {
  const lead = (mode) => { let d = 0; for (let s = 1; s <= 20; s++) { const m = play({ mode, seed: s, skill: 0.34 }); d += m.score[0] - m.score[1]; } return d / 20; };
  const [easy, normal, hard] = ['easy', 'normal', 'hard'].map(lead); assert.ok(easy > normal + 1.2 && normal > hard + 2, [easy, normal, hard].join());
});

test('at most three a side, as many as came; everybody gets every job about as often, and nobody waits long', () => {
  const { createMatch, step, swing, leap } = V;
  const seats = (n, mode = 'versus') => createMatch({ mode, players: Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}` })), random: () => 0.5 });
  assert.deepEqual([2, 3, 4, 5, 6, 7, 8].map((n) => seats(n).size), [2, 2, 2, 3, 3, 3, 3]); assert.deepEqual([1, 2, 3, 4].map((n) => seats(n, 'normal').size), [2, 2, 3, 3]);
  for (const [mode, n] of [['versus', 6], ['versus', 8], ['normal', 4]]) {
    const sum = {}, off = {}; let time = 0;
    for (let g = 0; g < 5; g++) {
      let s = g * 71 + 5; const random = () => (s = (s * 16807) % 2147483647) / 2147483647, m = createMatch({ mode, random, players: Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}` })) });
      for (let i = 0; i < 36000 && m.phase !== 'over'; i++) {
        step(m, 1 / 60); const k = m.contact;
        for (const t of [0, 1]) assert.equal(m.players.filter((p) => p.team === t && !p.off).length, m.size);
        for (const p of m.players) {
          if (!p.human) continue; if (p.off) { off[p.id] = (off[p.id] ?? 0) + 1 / 60; assert.ok(k?.seat !== p.seat && m.blocker !== p.seat && (m.phase !== 'serve' || m.server !== p.seat), 'who waits has nothing to do'); }
          if (m.phase === 'serve' && m.server === p.seat && m.time - m.phaseAt > 1) swing(m, p.id, { power: 0.6, go: 'down' });
          if (m.phase === 'rally' && k?.seat === p.seat && !k.hit && k.reach) { if (k.kind === 'spike' && m.time > k.t - 0.45 && m.time - p.leapAt > 1) leap(m, p.id); if (m.time >= k.t + (random() - 0.5) * 0.06) swing(m, p.id, { power: 0.7, go: 'on' }); }
        }
      }
      assert.equal(m.phase, 'over'); time += m.time; for (const p of m.players) if (p.human) for (const [k, v] of Object.entries(p.did)) (sum[p.id] ??= {})[k] = (sum[p.id][k] ?? 0) + v;
    }
    for (const side of [0, 1]) for (const job of ['set', 'spike', 'block', 'bump']) {
      const list = Object.entries(sum).filter(([id]) => (mode === 'versus' ? Number(id.slice(1)) % 2 : 0) === side).map(([, q]) => q[job]); if (!list.length) continue;
      assert.ok(Math.min(...list) > Math.max(...list) * 0.6, `${mode} ${n} ${job}: ${list}`);
    }
    if (n !== 6) for (const v of Object.values(off)) assert.ok(v / time < 0.42, `waits ${v / time}`);
  }
});
