import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/sports/rally-core.js';
import { rng } from '../js/scene-util.js';

const IDS = Object.keys(R.SPORT);
const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `h${i}`, name: `H${i}`, color: '#f00', connected: true }));
const make = (sportId, mode = 'versus', n = 2, seed = 1) => R.createMatch({ sportId, mode, players: people(n), random: rng(seed) });
const run = (m, sec, until = () => false) => { for (let i = 0; i < sec * 60 && !until(); i++) R.step(m, 1 / 60); };
const next = (m) => run(m, 4, () => m.phase === 'serve' || m.phase === 'over');
/** Give a point and go on to the next serve. */
const point = (m, team) => { R.awardPoint(m, team); next(m); };

/** Plays with simulated people: swings with a normally distributed timing error, received `lag` late. */
function play(sportId, mode, n, seed, { sigma = 0.07, onStep } = {}) {
  const r = rng(seed), g = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()), m = R.createMatch({ sportId, mode, players: people(n), random: r });
  let key = null, queue = [];
  while (m.phase !== 'over' && m.time < 3600) {
    R.step(m, 1 / 60); onStep?.(m);
    for (const h of m.players) if (h.human) {
      const k = m.contact?.seat === h.seat ? m.contact : null, lag = 0.05 + r() * 0.05;
      if (k && key !== k) { key = k; queue.push({ t: k.t + g() * sigma + lag, lag, h, side: k.high ? 'over' : (r() < 0.85) === k.fore ? 'fore' : 'back' }); }
      if (m.phase === 'serve' && m.server === h.seat && m.time - m.phaseAt > 1.4 && !queue.length) queue.push({ t: sportId === 'tennis' ? m.phaseAt + 0.8 + R.TOSS.ideal + g() * sigma + lag : m.time + 0.1, lag, h, side: 'fore' });
    }
    for (const e of queue.filter((q) => m.time >= q.t)) R.swing(m, e.h.id, { power: Math.min(1.1, Math.max(0.2, 0.7 + g() * 0.15)), side: e.side, lift: g() * 0.25, spin: g() * 0.3 }, e.lag);
    queue = queue.filter((q) => m.time < q.t);
  }
  return m;
}
/** Until a person is about to hit. */
function rallyTo(m, seat, shots = 2) {
  for (let i = 0; i < 120 * 60; i++) {
    R.step(m, 1 / 120);
    if (m.phase === 'serve' && !m.players[m.server].bot && m.time - m.phaseAt > 0.6) R.swing(m, m.players[m.server].id, { power: 0.6, side: 'fore' }, 0);
    const k = m.contact; if (!k || m.pending) continue;
    if (k.seat === seat && m.shots >= shots) return k;
    if (!m.players[k.seat].bot && m.time >= k.t) R.swing(m, m.players[k.seat].id, { power: 0.6, side: k.fore ? 'fore' : 'back' }, 0);
  }
  assert.fail('no rally');
}

test('tennis: 15, 30, 40, deuce, advantage, game and first to two games', () => {
  const m = make('tennis'), text = () => [R.tennisPoints(m.score, 0), R.tennisPoints(m.score, 1)].join('-');
  const seen = [text()];
  for (const t of [0, 1, 0, 1, 0, 1, 0, 1, 1]) { point(m, t); seen.push(text()); }
  assert.deepEqual(seen, ['0-0', '15-0', '15-15', '30-15', '30-30', '40-30', '40-40', 'Ad-40', '40-40', '40-Ad']);
  point(m, 1); assert.deepEqual([m.games, m.score, m.server], [[0, 1], [0, 0], 1]); // the serve changes hands
  for (let g = 0; g < 2; g++) for (let i = 0; i < 4; i++) point(m, 0);
  assert.deepEqual([m.games, m.winner, m.phase], [[2, 1], 0, 'over']);
});

test('tennis: serve sides alternate, doubles serve rotates and partners keep their receiving side', () => {
  const m = make('tennis', 'doubles', 4);
  const servers = [];
  for (let g = 0; g < 3; g++) {
    servers.push(m.server);
    for (let i = 0; i < 4; i++) {
      assert.equal(m.serveSide, i % 2 ? -1 : 1);
      assert.equal(m.receiver, (1 - (m.server % 2)) + (i % 2 ? 2 : 0));
      point(m, g % 2);
    }
  }
  assert.deepEqual(servers, [0, 1, 2]);
});

for (const id of ['pickleball', 'badminton']) test(`${id}: a point every rally, server's court follows the score, win by two`, () => {
  const m = make(id);
  assert.equal(m.serveSide, 1);
  point(m, 0); assert.deepEqual([m.server, m.serveSide], [0, -1]);
  point(m, 1); assert.deepEqual([m.server, m.serveSide, m.score], [1, -1, [1, 1]]); // side out scores as well
  point(m, 1); assert.equal(m.serveSide, 1);
  while (m.score[0] < 6) point(m, 0); while (m.score[1] < 6) point(m, 1);
  point(m, 0); assert.equal(m.winner, null); point(m, 1); point(m, 1); assert.equal(m.winner, null);
  if (id === 'badminton') { while (m.score[0] < 10) { point(m, 0); if (m.score[1] < 10) point(m, 1); } assert.equal(m.winner, null); point(m, 0); assert.equal(m.score[0], 11); } // capped at 11
  else point(m, 1);
  assert.notEqual(m.winner, null); assert.equal(m.phase, 'over');
});

for (const id of ['pickleball', 'badminton']) test(`${id} doubles: only the serving side changes courts, the right partner serves`, () => {
  const m = make(id, 'doubles', 4), first = m.server;
  assert.equal(first, 0); assert.equal(m.receiver, 1);
  point(m, 0); assert.deepEqual([m.server, m.serveSide, m.receiver], [0, -1, 3]); // same server, other court, other receiver
  point(m, 1); assert.equal(m.server % 2, 1); assert.equal(m.serveSide, -1); assert.equal(m.server, 3); // odd score: the player in the left court
  point(m, 1); assert.deepEqual([m.server, m.serveSide], [3, 1]);
  point(m, 0); assert.deepEqual([m.score, m.server, m.serveSide], [[2, 2], 2, 1]);
});

test('table tennis: two serves each, one each from 6-6, win by two', () => {
  const m = make('tabletennis'), order = [];
  for (let i = 0; i < 8; i++) { order.push(m.server); point(m, i % 2); }
  assert.deepEqual(order, [0, 0, 1, 1, 0, 0, 1, 1]);
  while (m.score[1] < 6) { if (m.score[0] < 6) point(m, 0); point(m, 1); }
  assert.deepEqual(m.score, [6, 6]);
  const late = []; for (const t of [0, 1, 0, 1]) { late.push(m.server); point(m, t); }
  assert.deepEqual(late, [0, 1, 0, 1]); assert.equal(m.winner, null);
  point(m, 0); point(m, 0); assert.equal(m.winner, 0);
});

test('table tennis doubles: serve order rotates and partners must hit in turn', () => {
  const m = make('tabletennis', 'doubles', 4), pairs = [];
  for (let i = 0; i < 8; i++) { if (i % 2 === 0) pairs.push([m.server, m.receiver]); point(m, i % 2); }
  assert.deepEqual(pairs, [[0, 1], [1, 2], [2, 3], [3, 0]]);
  let prev = null, checked = 0;
  play('tabletennis', 'doubles', 4, 3, { onStep: (g) => { if (g.shot && g.shot !== prev) { if (prev && g.shots > 1) { assert.equal(g.shot.by, (prev.by + 1) % 4); checked++; } prev = g.shot; } } });
  assert.ok(checked > 50);
});

test('service courts: diagonal box, kitchen line, short line and doubles long line', () => {
  let m = make('tennis'); // team 0 serves from its right (x > 0) to x < 0, z < 0
  assert.ok(R.serveIn(m, -2, -4)); assert.ok(!R.serveIn(m, 2, -4)); assert.ok(!R.serveIn(m, -2, -7)); assert.ok(!R.serveIn(m, -2, 4)); assert.ok(R.serveIn(m, -2, -m.c.service));
  m = make('pickleball');
  assert.ok(R.serveIn(m, -1, -5)); assert.ok(!R.serveIn(m, -1, -m.c.kitchen)); assert.ok(!R.serveIn(m, -1, -1)); assert.ok(R.serveIn(m, -1, -m.c.L / 2));
  m = make('badminton');
  assert.ok(R.serveIn(m, -1, -m.c.short)); assert.ok(!R.serveIn(m, -1, -1.5)); assert.ok(R.serveIn(m, -1, -6.5)); assert.ok(!R.serveIn(m, -2.9, -4));
  m = make('badminton', 'doubles', 4);
  assert.ok(!R.serveIn(m, -1, -6.5)); assert.ok(R.serveIn(m, -2.9, -4)); // doubles: short and wide
  m = make('tabletennis', 'doubles', 4);
  assert.ok(R.serveIn(m, -0.5, -1)); assert.ok(!R.serveIn(m, 0.5, -1));
});

test('service faults: tennis gives a second serve, the others give the point', () => {
  for (const id of IDS.filter((v) => v !== 'tabletennis')) {
    const m = make(id); run(m, 1);
    assert.equal(R.swing(m, 'h0', { power: 0.05, side: 'fore' }, 0), 'serve');       // far too weak: into the net
    run(m, 6, () => m.phase === 'point');
    if (id === 'tennis') {
      assert.deepEqual([m.score, m.serveNo], [[0, 0], 2]); next(m); run(m, 0.6);
      R.swing(m, 'h0', { power: 0.05, side: 'fore' }, 0); run(m, 6, () => m.phase === 'point');
    }
    assert.deepEqual([m.score, m.serveNo], [[0, 1], 1], id);
  }
});

test('a table tennis serve bounces on its own side first, and nobody volleys', () => {
  const m = make('tabletennis'); run(m, 1); R.swing(m, 'h0', { power: 0.6, side: 'fore' }, 0);
  const b = m.shot.events.filter((e) => e.type === 'bounce');
  assert.ok(b[0].z > 0 && b[0].table && b[1].z < 0 && b[1].table && m.shot.good);
  for (let i = 0; i < 6; i++) play('tabletennis', 'versus', 2, i, { onStep: (g) => assert.ok(!g.contact?.volley) });
});

test('pickleball: two-bounce rule and no volleys from the kitchen', () => {
  let volleys = 0;
  for (let i = 0; i < 12; i++) play('pickleball', i % 2 ? 'doubles' : 'versus', i % 2 ? 4 : 2, i, { onStep: (g) => {
    const k = g.contact; if (!k?.volley) return;
    volleys++; assert.ok(g.shots >= 3, 'serve and return must bounce'); assert.ok(Math.abs(k.fz) > g.c.kitchen, 'feet outside the kitchen');
    if (g.time > k.t - 0.02) assert.ok(Math.abs(g.players[k.seat].z) > g.c.kitchen);
  } });
  assert.ok(volleys > 100);
});

test('a let is replayed without a point; a clipped serve is live in pickleball and badminton', () => {
  for (const id of ['tennis', 'badminton']) {
    const m = make(id); run(m, 1); R.swing(m, 'h0', { power: 0.6, side: 'fore' }, 0);
    m.contact = null; m.shot.cord = true; m.shot.good = true;
    run(m, 4, () => m.phase === 'point');
    assert.deepEqual(m.score, id === 'tennis' ? [0, 0] : [1, 0]);
  }
});

test('timing decides direction, mirrored for left-handers and for the far team', () => {
  const landing = (seat, handed, off, seed) => {
    const m = R.createMatch({ sportId: 'tennis', mode: 'versus', players: people(2).map((p) => ({ ...p, handed })), random: rng(seed) });
    const k = rallyTo(m, seat), base = m.shots; run(m, 3, () => m.time >= k.t + off);
    R.swing(m, `h${seat}`, { power: 0.6, side: k.fore ? 'fore' : 'back' }, 0); run(m, 1, () => m.shots > base);
    return { lx: (seat ? -1 : 1) * m.shot.events[0].x, side: k.side };
  };
  for (const seat of [0, 1]) for (const handed of ['right', 'left']) {
    let d = 0;
    for (let s = 1; s < 12; s++) { const e = landing(seat, handed, -0.14, s), l = landing(seat, handed, 0.14, s); d += (l.lx - e.lx) * e.side; }
    assert.ok(d / 11 > 2, `early goes across the body (${seat} ${handed} ${d / 11})`);
  }
});

test('a swing is judged when it was made, and a late message never makes the ball jump', () => {
  for (const id of IDS) for (let seed = 1; seed < 9; seed++) {
    const m = make(id, 'versus', 2, seed), k = rallyTo(m, 0, 1), lag = 0.12;
    m.players[0].lag = lag;
    let prev = R.ballPos(m), top = 0;
    run(m, 3, () => { const b = R.ballPos(m); top = Math.max(top, Math.hypot(b.x - prev.x, b.y - prev.y, b.z - prev.z)); prev = b; return m.time >= k.t + lag; });
    const shots = m.shots;
    assert.equal(R.swing(m, 'h0', { power: 0.6, side: k.fore ? 'fore' : 'back' }, lag), 'hit', id);
    assert.equal(m.shots, shots + 1);
    assert.ok(m.lastHit.q > 0.7, `${id} perfect although late: ${m.lastHit.q}`);
    const b = R.ballPos(m); assert.ok(Math.hypot(b.x - prev.x, b.y - prev.y, b.z - prev.z) < 0.35, 'no jump');
    assert.ok(Math.hypot(b.x - k.x, b.y - k.y, b.z - k.z) < 1.2, `${id} still near the racket`);
  }
});

test('the latest swing in the window, plus delay, still reaches the ball', () => {
  let hit = 0, all = 0;
  for (const id of IDS) for (let seed = 1; seed < 16; seed++) {
    const m = make(id, 'easy', 1, seed), k = rallyTo(m, 0, 1), lag = 0.1, w = R.windowOf(m) * 0.9;
    run(m, 3, () => m.time >= k.t + w + lag); all++;
    if (R.swing(m, 'h0', { power: 0.6, side: 'fore' }, lag) === 'hit') hit++;
  }
  assert.ok(hit / all > 0.9, `${hit}/${all}`);
});

test('the wrong side costs quality but does not miss', () => {
  const q = (wrong) => { const m = make('tennis', 'versus', 2, 4), k = rallyTo(m, 0); run(m, 3, () => m.time >= k.t); assert.equal(R.swing(m, 'h0', { power: 0.6, side: k.fore !== wrong ? 'fore' : 'back' }, 0), 'hit'); return m.lastHit.q; };
  assert.ok(q(true) < q(false) - 0.1);
});

test('swings out of turn, with odd data or from strangers do no harm', () => {
  const m = make('badminton');
  assert.equal(R.swing(m, 'nobody', { power: 1 }, 0), null); run(m, 1);
  assert.equal(R.swing(m, 'h1', { power: 1 }, 0), null);
  R.swing(m, 'h0', {}, NaN); run(m, 30);
  for (const p of m.players) assert.ok(Number.isFinite(p.x + p.z));
  const b = R.ballPos(m); assert.ok(Number.isFinite(b.x + b.y + b.z));
});

test('even flawless players finish their rallies', () => {
  for (const id of IDS) { const m = play(id, 'versus', 2, 5, { sigma: 0 }); assert.equal(m.phase, 'over'); assert.ok(Math.max(...m.stats.rallies) < 90, `${id} ${Math.max(...m.stats.rallies)}`); }
});

test('nobody swinging: serves happen by themselves and the match still ends', () => {
  for (const id of IDS) { const m = make(id, 'versus', 2, 2); run(m, 3600, () => m.phase === 'over'); assert.equal(m.phase, 'over', id); }
});

test('hundreds of computer matches finish', () => {
  for (const id of IDS) for (const mode of ['easy', 'normal', 'hard', 'doubles']) for (let i = 0; i < 25; i++) {
    const m = R.createMatch({ sportId: id, mode, players: people(1).map((p) => ({ ...p, connected: false })), random: rng(i * 13 + 5) });
    run(m, 3600, () => m.phase === 'over');
    assert.equal(m.phase, 'over', `${id} ${mode} ${i}`);
    assert.ok(Math.max(...m.stats.rallies) < 80);
  }
});

test('a phone that drops out mid-rally is replaced by the computer, and gets its place back', () => {
  for (const id of IDS) for (let seed = 1; seed < 8; seed++) {
    const m = make(id, seed % 2 ? 'versus' : 'doubles', 2, seed), k = rallyTo(m, 0, 1);
    run(m, 1, () => m.time > k.t - 0.2 + seed * 0.05);
    R.setConnected(m, 'h0', false); assert.ok(m.players[0].bot);
    const from = m.stats.rallies.length;
    assert.equal(R.swing(m, 'h0', { power: 1 }, 0), null);
    run(m, 60, () => m.stats.rallies.length > from + 2 || m.phase === 'over');
    assert.ok(m.stats.rallies.length > from, id);
    R.setConnected(m, 'h0', true); assert.ok(!m.players[0].bot);
    if (m.phase !== 'over') { const j = rallyTo(m, 0, 1); run(m, 2, () => m.time >= j.t); assert.equal(R.swing(m, 'h0', { power: 0.6, side: 'fore' }, 0), 'hit'); }
    R.setConnected(m, 'h0', false); R.setConnected(m, 'h1', false);
    run(m, 3600, () => m.phase === 'over'); assert.equal(m.phase, 'over');
  }
});

test('seats: together against the computer, or on opposite teams', () => {
  const seats = (mode, n) => R.createMatch({ sportId: 'tennis', mode, players: people(n) }).players.map((p) => (p.human ? p.team : 'c'));
  assert.deepEqual(seats('normal', 1), [0, 'c']); assert.deepEqual(seats('versus', 2), [0, 1]);
  assert.deepEqual(seats('normal', 2), [0, 'c', 0, 'c']); assert.deepEqual(seats('doubles', 2), [0, 1, 'c', 'c']);
  assert.deepEqual(seats('doubles', 3), [0, 1, 0, 'c']); assert.deepEqual(seats('versus', 4), [0, 1, 0, 1]);
});

test('a watching screen rebuilds the same ball and score from JSON', () => {
  for (const id of IDS) {
    const m = make(id, 'versus', 2, 3), w = make(id, 'versus', 2, 9); rallyTo(m, 0, 2); run(m, 0.2);
    const json = JSON.stringify(R.pack(m)); assert.ok(json.length < 4000, `${json.length}`);
    R.unpack(w, JSON.parse(json)); w.time = m.time;
    const a = R.ballPos(m), b = R.ballPos(w);
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 0.02); assert.deepEqual(w.score, m.score);
  }
});

test('balance: people with 60-80 ms timing error win easy matches, and harder levels are harder', { timeout: 300000 }, (t) => {
  for (const id of IDS) {
    const rate = {};
    for (const mode of ['easy', 'normal', 'hard']) {
      let win = 0; const N = 14, hits = [];
      for (let i = 0; i < N; i++) { const m = play(id, mode, 1, i * 7 + 1, { sigma: i % 2 ? 0.06 : 0.08 }); win += m.winner === 0; hits.push(...m.stats.rallies); }
      const mean = hits.reduce((a, b) => a + b) / hits.length; rate[mode] = win / N;
      t.diagnostic(`${id} ${mode}: wins ${win}/${N}, ${mean.toFixed(1)} hits per rally`);
      assert.ok(mean > 3.5 && mean < 13, `${id} ${mode} ${mean}`);
    }
    assert.ok(rate.easy >= 0.85, `${id} easy ${rate.easy}`); assert.ok(rate.hard < rate.easy && rate.hard <= rate.normal && rate.hard > 0, `${id} ${JSON.stringify(rate)}`);
  }
});

test('people get real backhands, most of all in pickleball and table tennis, and few on easy', () => {
  const share = (id, mode) => { let back = 0, all = 0;
    for (let seed = 1; seed < 14; seed++) { const m = make(id, mode, 1, seed); let key = null;
      run(m, 90, () => { const k = m.contact; if (k && k !== key && !m.players[k.seat].bot && !k.high) { key = k; all++; back += !k.fore; }
        if (k && !m.players[k.seat].bot && m.time >= k.t) R.swing(m, m.players[k.seat].id, { power: 0.6, side: k.fore ? 'fore' : 'back' }, 0);
        if (m.phase === 'serve' && !m.players[m.server].bot && m.time - m.phaseAt > 1) R.swing(m, m.players[m.server].id, { power: 0.6, side: 'fore' }, 0); return m.phase === 'over'; }); }
    return { part: back / all, all }; };
  for (const id of ['tennis', 'pickleball', 'badminton', 'tabletennis']) { const { part, all } = share(id, 'normal'); console.log(id, 'normal', part.toFixed(2), all, 'easy', share(id, 'easy').part.toFixed(2)); assert.ok(all > 60 && part > 0.2 && part < 0.7, `${id}: ${part}`); }
});

test('the wrong side comes back soft and high, except on easy', () => {
  const hit = (mode, wrong) => { const m = make('pickleball', mode, 2, 4), k = rallyTo(m, 0); run(m, 3, () => m.time >= k.t); assert.equal(R.swing(m, 'h0', { power: 0.6, side: k.fore !== wrong ? 'fore' : 'back' }, 0), 'hit'); run(m, 1, () => m.shot.by === 0); return m.shot.kind; };
  assert.equal(hit('versus', true), 'lob');
  assert.notEqual(hit('versus', false), 'lob');
});

test('a computer that wins is never announced as if the player had won', async () => {
  const { createMatch, awardPoint, pointCall, endWords } = await import('../js/sports/rally-core.js');
  const person = (n) => ({ id: `id${n}`, name: ['Josh', 'Moos'][n], color: '#fff', connected: true });
  const solo = createMatch({ sportId: 'tennis', players: [person(0)], mode: 'easy' }), bot = solo.players.find((p) => !p.human), me = solo.players.find((p) => p.human);
  for (const reason of ['Winner', 'Ace']) {
    assert.match(pointCall(solo, bot.team, reason), new RegExp(bot.name));
    assert.doesNotMatch(pointCall(solo, bot.team, reason), /winner|!/i);
  }
  assert.equal(pointCall(solo, me.team, 'Winner'), 'Great shot!');
  solo.winner = bot.team;
  assert.equal(endWords(solo), `You lost to ${bot.name}`);
  assert.equal(endWords(solo, false), `${bot.name} wins!`);
  solo.winner = me.team;
  assert.equal(endWords(solo), `You beat ${bot.name}!`);
  const friends = createMatch({ sportId: 'tennis', players: [person(0), person(1)], mode: 'versus' });
  friends.winner = 1;
  assert.match(pointCall(friends, 1, 'Winner'), /^Winner for (Josh|Moos)!$/);
  assert.match(endWords(friends), /^(Josh|Moos) wins!$/);
});

test('tennis: the phone says how long ago the hand was fastest, so an even swing goes straight and an early one across, for either hand and end', async () => {
  const R = await import('../js/sports/rally-core.js'), { MotionDetector } = await import('../js/motion.js'), { STROKES, act, random } = await import('./arm-model.js'), { cleanInput } = await import('../js/arcade.js'), { rng } = await import('../js/scene-util.js');
  for (const handed of ['right', 'left']) for (const name of ['forehand', 'backhand']) for (let i = 0; i < 4; i++) { // told within 12 ms of the truth, whatever the detector waited
    const s = STROKES.tennis[name], p = act(s, random(i + 3), { left: handed === 'left' }), d = new MotionDetector({ kind: 'racket', sport: 'tennis', handed }); d.expect(null, s.side); let at = null;
    for (const x of p.samples) { const e = d.push(x); if (e && !e.setup) at ??= x.t - 5000 - cleanInput({ ...e, ago: d.ago }, ['racket']).ago; }
    assert.ok(Math.abs(at - p.hit.at) < 12, `${handed} ${name}: ${at - p.hit.at}`);
  }
  for (const handed of ['right', 'left']) for (const seat of [0, 1]) {
    const land = (e) => {
      const me = { id: 'p0', name: 'A', connected: true, handed }, you = { id: 'p1', name: 'B', connected: true }, m = R.createMatch({ sportId: 'tennis', mode: 'versus', players: seat ? [you, me] : [me, you], random: rng(5) });
      m.server = 1 - seat; m.receiver = seat; for (let i = 0; i < 4000; i++) {
        R.step(m, 1 / 120); if (m.phase === 'serve' && m.server === 1 - seat && Math.abs((R.tossTime(m) ?? 9) - 0.72) < 0.01) R.swing(m, 'p1', { side: 'over', power: 0.6 }, 0);
        const k = m.contact; if (k?.seat !== seat || m.phase !== 'rally' || m.time < k.t + e * R.windowOf(m) + 0.025) continue;
        const id = m.shot.id, s = seat ? -1 : 1, base = R.shotPos(m.shot, k.t).x * s * 0.3; R.swing(m, 'p0', { side: k.high ? 'over' : k.fore ? 'fore' : 'back', power: 0.7 }, 0.025);
        while (m.shot.id === id) R.step(m, 1 / 120); return { x: m.shot.events.find((x) => x.type === 'bounce').x * s - base, across: -k.side };
      }
      return assert.fail('no ball');
    };
    const early = land(-0.45), even = land(0), late = land(0.45);
    assert.ok(Math.abs(even.x) < 0.3, `${even.x}`); assert.ok(early.x * early.across > 1 && late.x * late.across < -1, `${handed} ${seat}: ${early.x} ${late.x}`);
  }
});
