// What golf says after a shot, help with putting, the two quick games and mini golf.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/rules.js';
import { ALL_COURSES, COURSES, onPath, surfaceAt } from '../js/course.js';
import { launch, stepBall, suggestAim, suggestClub } from '../js/physics.js';
import { contestBoard } from '../js/golf-games.js';
import { golfAdd } from '../js/sitout.js';
import { powerNeeded, puttLine, slopeWords, swingWords } from '../js/advice.js';
import { fliesWords, readShot, shotParts, stopsWords } from '../js/units.js';

const YD = 0.9144;
const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: 'ABCDEFGH'[i], color: '#fff' }));

test('after a shot: how far it went and how far from the flag, in plain words', () => {
  assert.deepEqual(shotParts(142 * YD, 32 * YD), ['142 yards', '32 from the flag']);
  assert.deepEqual(shotParts(142 * YD, 3), ['142 yards', '10 feet from the flag']);
  const g = R.createGame(people(2)); R.startGame(g, 'lake');
  const cup = R.holeOf(g).cup;
  R.applySwing(g, 'p0', { power: 0.8, faceDeg: 0 });
  R.finishShot(g, { mode: 'rest', x: cup.x, y: 0, z: cup.z + 3 });
  assert.equal(g.message, 'On the green! 139 yards, 10 feet from the flag');
  assert.deepEqual(readShot(g.message), { head: 'On the green!', far: '139 yards', rest: '10 feet from the flag' });
  for (const other of ['Birdie!', 'In the water, +1', '8 shots is the limit. On to the next!', '', undefined]) assert.equal(readShot(other), null);
});

test('what a club can do and where the shot ends are worded apart, so 230 and 259 do not clash', () => {
  assert.equal(fliesWords(210), 'flies up to 230 yards'); assert.equal(stopsWords(236.8), '◎ Stops at 259 yards'); assert.equal(stopsWords(3), '◎ Stops at 10 feet');
});

test('a slow putt that would stop beside the hole curls in; a chip or a quick putt does not', () => {
  const hole = { ...COURSES.lake[0], trees: [], bunkers: [], water: [], green: { x: 0, z: 0, rx: 100, rz: 100, y: 0 }, cup: { x: 0, z: -5 }, bounds: { minX: -400, maxX: 400, minZ: -400, maxZ: 400 } };
  const roll = (off, reach, club = 'putter') => { const b = launch({ hole, pos: { x: off, z: 0 }, club, power: Math.sqrt(reach / 35), aim: 0 }); if (club !== 'putter') { Object.assign(b, { mode: 'roll', vx: 0, vy: 0, vz: -Math.sqrt(1.8 * reach) }); } let n = 0; while (b.mode === 'fly' || b.mode === 'roll') { stepBall(hole, b, 1 / 60); assert.ok(n++ < 3000); } return b; };
  for (const off of [0.3, -0.45, 0.55]) for (const reach of [4.9, 5.1]) assert.equal(roll(off, reach).mode, 'holed', `${off} ${reach}`);
  assert.equal(roll(0, 4.6).mode, 'holed', 'a little short');
  assert.equal(roll(0.5, 5, 'wedge').mode, 'rest'); assert.equal(roll(0.5, 7).mode, 'rest'); assert.equal(roll(0, 4.2).mode, 'rest');
});

test('the line of a putt is the way it rolls, and the words fit the ground', () => {
  const lane = COURSES.adventure[0], pos = { x: 0, z: 0 };
  const line = puttLine({ hole: lane, pos, aim: 0, power: 0.5 }), b = launch({ hole: lane, pos, club: 'putter', power: 0.5, aim: 0, faceDeg: 0 });
  while (b.mode === 'roll') stepBall(lane, b, 1 / 60);
  assert.ok(line.length > 20 && Math.hypot(line.at(-1)[0] - b.x, line.at(-1)[1] - b.z) < 0.2);
  assert.equal(slopeWords(lane, pos, { x: 0, z: -10 }), 'Flat');
  assert.equal(slopeWords(lane, { x: 2.5, z: -19.3 }, { x: 9, z: -19.3 }), 'Over a bump');
  assert.match(slopeWords(lane, { x: 3.5, z: -19.3 }, { x: 5.8, z: -19.3 }), /^Uphill/);
  assert.match(slopeWords(lane, { x: 5.8, z: -19.3 }, { x: 8, z: -19.3 }), /^Downhill/);
  assert.match(slopeWords(lane, { x: 7, z: -18 }, { x: 7, z: -20.6 }), /rolls to the right/); // walking north, and the ground falls to the east
});

test('how hard to swing has words for every strength, always with the green mark', () => {
  assert.deepEqual([0.1, 0.3, 0.5, 0.8, 1].map((n) => swingWords(n).split(' ')[0]), ['Tiny', 'Small', 'Medium', 'Big', 'Full']);
});

/** Everybody plays: shots is what each of them hits, [metres past the tee, metres to the right] or 'water' or 'out'. */
function contest(kind, shots) {
  const g = R.createGame(people(shots.length), { random: () => 0.5 }); R.startGame(g, kind);
  const turns = [];
  for (let i = 0; g.phase !== 'gameOver' && i < 80; i++) {
    if (g.phase !== 'ready') { R.advance(g); continue; }
    const p = R.currentPlayer(g), n = g.players.indexOf(p), s = shots[n][p.tries.length], hole = R.holeOf(g);
    turns.push(n); assert.deepEqual([p.pos.x, p.pos.z], [hole.tee.x, hole.tee.z], 'always from the tee');
    assert.ok(R.applySwing(g, p.id, { power: 0.5, faceDeg: 0 }));
    R.finishShot(g, typeof s === 'string' ? { mode: s } : { mode: 'rest', x: s[1], y: 0, z: -s[0] });
    JSON.parse(JSON.stringify(g));
  }
  assert.equal(g.phase, 'gameOver'); return { g, turns };
}

test('closest to the pin: three shots each in turn, only the nearest counts, water does not', () => {
  const { g, turns } = contest('pin', [[[100, 0], 'water', [116, 0]], [[121, 0], [90, 0], 'out'], ['water', 'water', 'out']]);
  assert.deepEqual(turns, [0, 1, 2, 0, 1, 2, 0, 1, 2]);
  assert.deepEqual(g.players[0].tries, [18, null, 2]); assert.equal(g.players[0].mark.z, -116);
  assert.deepEqual(R.quickPlaces(g), [['p0'], ['p1'], ['p2']]);
  assert.equal(g.message, 'A wins with 7 feet from the flag!');
  R.advance(g); assert.equal(g.phase, 'ready'); assert.deepEqual(g.players.map((p) => p.tries), [[], [], []]); assert.equal(g.players[0].mark, undefined);
  R.endGame(g); assert.ok(!('tries' in g.players[0]) && !('shots' in g));
});

test('long drive: three drives each, the longest wins, and the same number of yards is a tie', () => {
  const { g } = contest('drive', [[[180, 0], [200, 0], 'out'], [[200.2, 0], [150, 0], [160, 0]]]);
  assert.deepEqual(R.quickPlaces(g), [['p1', 'p0']]); assert.match(g.message, /tie with 219 yards/);
  const alone = contest('drive', [[[180, 0], [230, 10], [90, 0]]]).g; assert.equal(alone.message, 'Your best: 252 yards');
  R.advance(alone); const p = R.currentPlayer(alone); assert.equal(p.club, 'driver'); R.setClub(alone, p.id, 'putter'); assert.equal(p.club, 'driver', 'one club');
});

test('eight people play both quick games, two shots each at the pin so nobody waits long', () => {
  assert.equal(contest('pin', people(8).map((_, i) => [[100 + i, 0], [90, 0]])).turns.length, 16);
  const { g } = contest('drive', people(8).map((_, i) => [[100 + i, 0], [90, 0], [95, 0]])); assert.equal(R.quickPlaces(g)[0][0], 'p7'); assert.equal(R.quickPlaces(g).length, 8);
});

test('quick games: somebody leaves or joins on the way and it still ends', () => {
  const g = R.createGame(people(2)); R.startGame(g, 'pin');
  const hit = (z) => { const p = R.currentPlayer(g); R.applySwing(g, p.id, { power: 0.5, faceDeg: 0 }); R.finishShot(g, { mode: 'rest', x: 0, y: 0, z }); R.advance(g); return p.id; };
  assert.equal(R.teesNext(g).id, 'p1'); assert.equal(hit(-100), 'p0'); R.setConnected(g, 'p1', false); assert.equal(R.teesNext(g), null); assert.equal(hit(-110), 'p0');
  R.addPlayer(g, { id: 'late', name: 'L', color: '#000' }); assert.deepEqual([hit(-111), hit(-112), hit(-113), hit(-114)], ['p0', 'late', 'late', 'late'], 'whose turn it already was hits first');
  if (g.phase === 'holeOver') R.advance(g);
  assert.equal(g.phase, 'gameOver'); assert.deepEqual(R.quickPlaces(g), [['late'], ['p0']]);
});

test('quick games: what the screen says about a shot, and the panels', () => {
  const g = R.createGame(people(2)); R.startGame(g, 'pin'); const said = [];
  for (const z of [-100, -112, -90, -115]) { const p = R.currentPlayer(g); R.applySwing(g, p.id, { power: 0.5, faceDeg: 0 }); R.finishShot(g, { mode: 'rest', x: 0, y: 0, z }); said.push(g.message); R.advance(g); }
  assert.deepEqual(said, ['Good shot! 109 yards, 20 from the flag', 'The nearest so far! 122 yards, 20 feet from the flag', 'Good shot! 98 yards, 31 from the flag', 'The nearest so far! 126 yards, 10 feet from the flag']);
  for (const m of said) assert.ok(readShot(m));
  assert.deepEqual(contestBoard(g, g.players[1]), { title: 'Closest to the pin', line: 'Shot 3 of 3', best: 'Best: 10 feet', big: null });
  R.endGame(g); assert.equal(contestBoard(g, g.players[0]), null);
});

test('the quick games fit the driver and the irons: a good swing reaches the green, a full drive stays on the course', () => {
  const pin = ALL_COURSES.pin[0], club = suggestClub(pin, pin.tee), power = powerNeeded({ hole: pin, pos: pin.tee, club, wind: { x: 0, z: 0 } });
  assert.ok(power > 0.5 && power < 1, `${club} ${power}`);
  const drive = ALL_COURSES.drive[0];
  for (const faceDeg of [0, 12, -12]) for (const p of [0.4, 0.8, 1.1]) {
    const b = launch({ hole: drive, pos: drive.tee, club: 'driver', power: p, faceDeg, aim: suggestAim(drive, drive.tee), wind: { x: 1, z: 1 } });
    while (b.mode === 'fly' || b.mode === 'roll') stepBall(drive, b, 1 / 60);
    assert.equal(b.mode, 'rest', `${faceDeg} ${p}`);
  }
});

const rolled = (hole, from, power, aim) => { const b = launch({ hole, pos: from, club: 'putter', power, aim, faceDeg: 0 }), seen = []; let n = 0, top = 0; while (b.mode === 'roll' || b.mode === 'fly') { stepBall(hole, b, 1 / 60); seen.push(...b.events.splice(0)); top = Math.max(top, b.y); assert.ok(n++ < 4000 && Number.isFinite(b.x + b.y + b.z)); } return { b, seen, top }; };
test('mini golf: every lane is good ground from tee to cup, and nothing stands on it by mistake', () => {
  assert.equal(ALL_COURSES.mini.length, 4);
  for (const h of ALL_COURSES.mini) {
    for (const p of [h.tee, h.cup]) { assert.equal(surfaceAt(h, p.x, p.z), 'green', h.name); for (const o of h.posts) assert.ok(Math.hypot(o.x - p.x, o.z - p.z) > o.r + 0.5); }
    for (const t of [...h.trees, ...h.decor]) { const c = onPath(h.path, t.x, t.z); assert.ok(Math.hypot(t.x - c.x, t.z - c.z) > h.width + 1, `${h.name} ${t.kind ?? 'tree'}`); }
    assert.equal(suggestClub(h, h.tee), 'putter');
  }
});
test('mini golf: a ball never leaves the lane, whatever the shot', () => {
  for (const h of ALL_COURSES.mini) for (let i = 0; i < 80; i++) { const { b } = rolled(h, h.tee, 0.1 + (i % 10) / 9, i * 0.0785); if (b.mode !== 'holed') { assert.equal(b.mode, 'rest'); assert.equal(surfaceAt(h, b.x, b.z), 'green', `${h.name} ${i}`); } }
});
test('mini golf: a firm ball goes round the loop and on, a soft one rolls back down', () => {
  const h = ALL_COURSES.mini[2], [loop] = h.loops, over = rolled(h, h.tee, 0.75, 0.03), soft = rolled(h, h.tee, 0.46, 0);
  assert.ok(over.seen.includes('loop') && over.top > loop.r * 1.9 && (over.b.mode === 'holed' || over.b.z < loop.z - 3));
  assert.ok(soft.seen.includes('loop') && soft.top < loop.r * 1.5 && soft.b.z > loop.z, `${soft.top} ${soft.b.z}`);
  assert.equal(slopeWords(h, h.tee), 'Round the loop'); assert.notEqual(slopeWords(h, { x: 0, z: -9 }), 'Round the loop');
});
test('mini golf: whoever follows the green mark gets round close to par, and a wild player gets round too', () => {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, gauss = () => rnd() + rnd() + rnd() - 1.5;
  for (const [skill, most] of [[0.06, 0.6], [0.35, 2.4]]) {
    const all = Array.from({ length: 25 }, () => {
      const g = R.createGame(people(1), { random: rnd }); R.startGame(g, 'mini');
      for (let n = 0; g.phase !== 'gameOver' && n < 80; n++) {
        if (g.phase !== 'ready') { R.advance(g); continue; }
        const p = R.currentPlayer(g), hole = R.holeOf(g), need = powerNeeded({ hole, pos: p.pos, club: p.club, wind: g.wind }), b = R.applySwing(g, 'p0', { power: Math.max(0.05, need * (1 + gauss() * skill)), faceDeg: gauss() * skill * 40 });
        let k = 0; while ((b.mode === 'roll' || b.mode === 'fly') && k++ < 4000) { stepBall(hole, b, 1 / 60); b.events.length = 0; } R.finishShot(g, b);
      }
      assert.equal(g.phase, 'gameOver'); return g.players[0].scores;
    });
    const mean = ALL_COURSES.mini.map((_, k) => all.reduce((t, r) => t + r[k], 0) / all.length); console.log('mini', skill, mean.map((m) => m.toFixed(2)).join(' '));
    mean.forEach((m, k) => assert.ok(m <= ALL_COURSES.mini[k].par + most, `hole ${k + 1}: ${m}`));
  }
});

test('somebody who joins mini golf or a quick game late plays along, and the round still ends', () => {
  const rest = (g) => { const c = R.holeOf(g).cup; return { mode: 'rest', x: c.x, y: 0, z: c.z + 6 }; };
  for (const course of ['mini', 'pin', 'drive']) {
    const g = R.createGame(people(2)); R.startGame(g, course);
    const shoot = () => { R.applySwing(g, g.players[g.turn].id, { power: 0.6, faceDeg: 0 }); R.finishShot(g, course === 'mini' && g.players[g.turn].strokes > 1 ? { mode: 'holed', ...R.holeOf(g).cup } : rest(g)); };
    if (course === 'mini') { for (let i = 0; i < 80 && g.holeIndex < 1; i++) { if (g.phase === 'ready') shoot(); else R.advance(g); } assert.equal(g.holeIndex, 1); } else shoot();
    const late = golfAdd(g, { id: 'late', name: 'Gran', color: '#fff' });
    if (course === 'mini') assert.equal(late.scores[0], R.mostStrokes(g, 0)); else assert.deepEqual(late.tries, []);
    let turns = 0; for (let i = 0; i < 400 && g.phase !== 'gameOver'; i++) { if (g.phase === 'ready') { if (g.players[g.turn].id === 'late') turns++; shoot(); } else R.advance(g); }
    assert.equal(g.phase, 'gameOver', course); assert.ok(turns >= 2, `${course}: ${turns} turns`);
  }
  const m = R.createGame(people(1)); R.startGame(m, 'mini'); assert.equal(R.mostStrokes(m), R.holeOf(m).par + 3, 'mini golf keeps its short limit');
});
