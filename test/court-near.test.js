// Volleyball and the racket sports on a friend's computer: your own person swings and jumps at once, and the ball stays the host's (court-near.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBat, createJumps, createSwings, over } from '../js/sports/court-near.js';
import * as rally from '../js/sports/rally-core.js';
import * as volley from '../js/sports/volley-core.js';
import { rng } from '../js/scene-util.js';

const people = [0, 1].map((i) => ({ id: `p${i}`, name: `P${i}`, color: '#fff', handed: 'right' })), copy = (v) => JSON.parse(JSON.stringify(v));

test('a swing begins at once, only goes forward, and meets the ball when the answer is here', () => {
  const s = createSwings(), late = 0.27; let before = -1, first = null, landed = null; const old = { t: 1, at: 1 }, answer = { t: 10 + late, at: 10 + late };
  s.tell('p1', 10, { way: late, host: old });
  for (let t = 10; t < 10.6; t += 1 / 60) {
    const a = s.at('p1', t >= 10 + late + 0.02 ? answer : old, t);
    if (a.near !== undefined) { assert.ok(a.near >= before); before = a.near; assert.ok(t - a.at <= 1e-9 && t - a.at >= -0.0701); if (first === null && a.near > 0.1) first = t - 10; } else if (landed === null) { landed = t - 10; assert.equal(a, answer); }
  }
  assert.ok(first < 0.035, `${first}`); assert.ok(before > 0.99); assert.ok(landed < late + 0.05);
});
test('a swing the host never took is put down again; a miss is shown once, at its own speed', () => {
  const s = createSwings(), old = { t: 1, at: 1 }; s.tell('p1', 10, { way: 0.27, host: old }); assert.ok(s.at('p1', old, 10.5).near); assert.equal(s.at('p1', old, 10.6), old); assert.equal(s.at('p1', old, 10.61), old);
  s.tell('p1', 20, { miss: true, host: old }); assert.equal(s.at('p1', old, 20.1).at, 20.06);
  const echo = { t: 20.27, at: 20.33 }; assert.equal(s.at('p1', echo, 20.3).at, 20.06, 'the same miss from the host is not a second swing'); assert.equal(s.at('p1', { t: 20.9, at: 20.9 }, 20.95).t, 20.9, 'the next one is');
  s.tell('p1', 30, { miss: true, host: old }); assert.equal(s.at('p1', { t: 30.2, at: 30.2 }, 30.3).t, 30.2, 'the host saw a hit after all');
});
test('a jump goes up at once and comes down with the host’s; no second jump', () => {
  const j = createJumps({ air: 0.8, back: 0.1 }), late = 0.27, up = (at, t) => { const u = (t - at) / 0.8; return u > 0 && u < 1 ? 4 * u * (1 - u) : 0; }; let last = 0, turns = 0, dir = 1;
  j.tell('p1', 5, late); assert.ok(up(j.at('p1', -9, 5.05), 5.05) > 0.15);
  for (let t = 5; t < 7; t += 1 / 60) { const host = t > 5 + late ? 5 + late - 0.1 : -9, h = up(j.at('p1', host, t), t); if (Math.sign(h - last) === -dir && Math.abs(h - last) > 1e-9) { turns++; dir = -dir; } assert.ok(Math.abs(h - last) < 0.12); last = h; }
  assert.equal(turns, 1, 'up once and down once'); assert.equal(last, 0); assert.equal(j.at('p1', 6.5, 6.6), 6.5);
  j.tell('p1', 9, late); const top = 9 + late - 0.1 + 0.4; assert.ok(Math.abs(top - j.at('p1', -9, top) - 0.4) < 1e-9, 'highest when the host says so: a ring closes then');
});
test('what is shown never hides what the host says next', () => {
  const p = { x: 1 }; over(p, 'x', () => 7); assert.equal(p.x, 7); over(p, 'x', (h) => h); assert.equal(p.x, 1); over(p, 'x', () => 7); p.x = 2; over(p, 'x', (h) => h); assert.equal(p.x, 2);
});

/** Host and friend's screen, `way` seconds apart. say(screen match) -> what the phone there does now. near(what) sees it at once. */
function two(core, options, { way = 0.105, held = 0.06, seconds = 60, say, step }) {
  const host = core.createMatch({ ...options, random: rng(5) }), here = core.createMatch({ ...options, random: rng(9) }), late = way * 2 + held, up = [], pics = [];
  for (let i = 0; i < seconds * 60; i++) {
    const now = i / 60;
    for (const u of up.filter((x) => x.at <= now)) { up.splice(up.indexOf(u), 1); step(host, u.msg, late); }
    for (const p of host.players) p.late = way ? late : 0; // as the arcade says every second
    core.step(host, 1 / 60); if (i % 2 === 0) pics.push({ at: now + way + held, s: copy(core.pack(host)) });
    while (pics.length && pics[0].at <= now) core.unpack(here, pics.shift().s);
    here.time = host.time - way - held; if (here.time < 0.2) continue;
    const msg = say(here, now); if (msg) up.push({ at: now + way, msg });
  }
  return { host, here };
}
for (const sportId of ['tennis', 'badminton', 'pickleball', 'tabletennis']) test(`${sportId}: a friend's screen reads a swing as the host will`, () => {
  const seen = []; let told = [], wait = 0;
  two(rally, { sportId, mode: 'normal', players: [people[0]] }, {
    say: (m, now) => {
      const p = m.players[0], k = m.contact; if (now < wait || p.bot) return null;
      const due = m.phase === 'serve' ? m.server === 0 && m.time - m.phaseAt > 1.5 : k?.seat === 0 && m.time > k.t - 0.04; if (!due) return null;
      wait = now + 0.8; const msg = { t: 'racket', power: 0.6, lift: 0, spin: 0, side: k?.high ? 'over' : k?.fore === false ? 'back' : 'fore' }; seen.push(rally.reading(m, p, msg, m.time)); return msg;
    },
    step: (m, msg, late) => told.push(rally.swing(m, 'p0', msg, late)),
  });
  seen.length = told.length; const same = seen.filter((v, i) => v === told[i] || (v === 'miss' && ['early', 'late'].includes(told[i]))).length;
  assert.ok(told.length > 8, `${told.length} swings`); assert.ok(told.filter((t) => t === 'hit').length > 3); assert.ok(same / told.length > 0.9, `${same} of ${told.length}: ${seen} | ${told}`);
});
test('volleyball: read the same on both, and a jump and spike from far away counts as one from here', () => {
  const run = (way) => {
    const seen = [], told = [], spikes = [], jumps = createJumps({ air: volley.LEAP.air, back: 0.1 }); let wait = 0, jumped = null;
    two(volley, { mode: 'easy', players: [people[0]] }, { way, held: way ? 0.06 : 0, seconds: 240,
      say: (m, now) => {
        const p = m.players[0], k = m.contact; if (p.bot) return null; if (way) over(p, 'leapAt', (h) => jumps.at('p0', h, m.time));
        if (k?.seat === 0 && k.kind === 'spike' && k.reach && !k.hit && jumped !== k.t && m.time > k.t - 0.3) { jumped = k.t; if (way) jumps.tell('p0', m.time, way * 2 + 0.06); return { t: 'leap' }; }
        const due = m.phase === 'serve' ? m.server === 0 && m.time - m.phaseAt > 1.5 : k?.seat === 0 && k.reach && !k.hit && m.time > k.t - 0.02; if (now < wait || !due) return null;
        wait = now + 0.9; const msg = { t: 'racket', power: 0.6, lift: 0.2, side: 'fore' }; seen.push(volley.reading(m, p, msg, m.time)); return msg;
      },
      step: (m, msg, late) => { if (msg.t === 'leap') return volley.leap(m, 'p0', way ? late : 0); const spike = m.contact?.kind === 'spike'; told.push(volley.swing(m, 'p0', msg, way ? late : 0)); if (spike && m.lastHit) spikes.push(m.lastHit === 'spike' || m.contact?.hit?.leaping === true); } });
    seen.length = told.length; return { seen, told, spikes };
  };
  const far = run(0.105), home = run(0), share = (l) => l.filter(Boolean).length / l.length, same = far.seen.filter((v, i) => v === far.told[i]).length;
  assert.ok(far.told.length > 12 && same / far.told.length > 0.9, `${same} of ${far.told.length}: ${far.seen} | ${far.told}`);
  assert.ok(far.spikes.length > 2 && home.spikes.length > 2, `${far.spikes.length} ${home.spikes.length}`); assert.equal(share(home.spikes), 1); assert.equal(share(far.spikes), 1, `${far.spikes}`);
});

test('volleyball: the ball also hangs for a person after a computer has played it', () => {
  const m = volley.createMatch({ mode: 'normal', players: [people[0]], random: rng(3) }); let n = 0, before = null;
  for (let i = 0; i < 60 * 240 && n < 12; i++) {
    volley.step(m, 1 / 60); const k = m.contact; if (m.phase === 'serve' && m.server === 0 && m.time - m.phaseAt > 1) volley.swing(m, 'p0', { power: 0.6, lift: 0.2 });
    if (k?.seat === 0 && k.reach && k !== before) { before = k; n++; assert.ok(m.ball.slowAt !== null, `${k.kind} number ${n}`); } if (k?.seat === 0 && k.reach && !k.hit && m.time > k.t) volley.swing(m, 'p0', { power: 0.6 });
  }
  assert.equal(n, 12);
});

test('baseball: the bat goes round at once, never back, and follows the host from the moment it meets the ball', () => {
  const b = createBat(), late = 0.27; let last = -1; b.tell(late + 0.07); assert.equal(createBat().at(null, true, 0.02), null);
  for (let t = 1 / 60; t < 0.6; t += 1 / 60) { const since = t - late, host = since > 0 ? [since, 0.07, 1, 0, 90] : null, r = b.at(host, true, 1 / 60), w = r[0] >= r[1] ? 1 + (r[0] - r[1]) : r[0] / r[1]; assert.ok(w >= last - 0.03, `${t}: ${w} after ${last}`); last = w; if (t < 0.02) assert.ok(w > 0.05); }
  assert.ok(last > 1); assert.equal(b.busy, false); b.tell(0.2); for (let i = 0; i < 40; i++) b.at(null, true, 1 / 60); assert.equal(b.busy, false, 'not taken: down again');
});
