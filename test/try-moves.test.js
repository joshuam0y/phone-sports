// "Try it" before a game: every move is felt by the game's own detector, and nobody gets stuck.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG } from '../js/catalog.js';
import { LESSONS, momentOf } from '../js/lessons.js';
import { MOVES, HELP_AFTER, MOVE_ON, QUICK, PRAISE, SIDEWAYS, clipOf, createTry, moveOf, movesFor } from '../js/try-moves.js';
import { EVERYDAY, PUNCHES, SHOTS, STROKES, DARTS, act, perform, random } from './arm-model.js';

const chest = { elev: 28, elbow: 92, grip: 65, plane: 8, rot: 15 }, flat = { elev: 20, elbow: 75, pro: 90, grip: 5, plane: 10, rot: 10 };
const up = { start: chest, keys: [[210, { elev: 95, elbow: 100, y: 0.06 }], [500, {}], [600, { ...chest, y: 0 }]] };
const upAndOver = { start: chest, keys: [[210, { elev: 95, elbow: 100, y: 0.06 }], [260, {}], [240, { elev: 122, elbow: [25, 0.1, 0.9], flex: [50, 0.45, 1] }], [600, { ...chest, flex: 0, y: 0 }]] };
const pumps = (n, ms, deep) => Array.from({ length: n }, () => [[ms * 0.45, { elbow: chest.elbow - deep, y: -deep / 400 }], [ms * 0.55, { elbow: chest.elbow, y: 0 }]]).flat();
const sword = { trunk: 0, lean: 5, plane: 5, elev: 25, rot: 15, elbow: 75, pro: 0, flex: 0, grip: 45 }, hold = { elev: 30, elbow: 80, grip: 40 };
const arm = { elev: 30, elbow: 95, grip: 40, plane: 15, rot: 0, trunk: 0, lean: 5, pro: 0, flex: 0 };
/** What a player does for each move: made with the jointed arm, not recorded. */
const DO = {
  hit: STROKES.tennis.forehand, serveOver: STROKES.tennis['simple serve'], serveUnder: STROKES.pickleball['underhand serve'], serveVolley: STROKES.tennis['simple serve'], spike: STROKES.tennis['simple serve'],
  jump: up, jumpShot: up, shoot: SHOTS['set shot'], pass: SHOTS['set shot'], hoopsShoot: upAndOver, pump: { start: chest, keys: pumps(5, 460, 28) }, steal: { start: chest, keys: [[170, { rot: 60, trunk: 12, x: -0.12 }], [350, { ...chest, trunk: 0, x: 0 }]] },
  bat: { start: { elev: 60, elbow: 100, rot: 0 }, keys: [[450, { trunk: -50, plane: 60, elev: 70, elbow: 95 }], [300, { trunk: 55, plane: 0, elev: 80, rot: 45, elbow: 40, flex: [15, 0.25, 0.9] }], [500, { trunk: 0 }]] },
  pitch: STROKES.tennis['simple serve'], punch: PUNCHES.jab, chop: PUNCHES.hook, kick: PUNCHES.uppercut ?? PUNCHES.upper, guard: { start: PUNCHES.jab.start, keys: [[2500, {}]] },
  pitchSide: { start: arm, keys: [[480, { trunk: -30, plane: 75, elev: 70, rot: -60, elbow: 80 }], [270, { trunk: 25, plane: 15, elev: 65, rot: 40, elbow: [30, 0.1, 0.9] }], [700, arm]] },
  pitchUnder: { start: arm, keys: [[450, { elev: -35, elbow: 15, grip: 40 }], [330, { elev: 60, elbow: 35, grip: [60, 0.3, 0.9] }], [700, arm]] },
  pitchTwist: { start: arm, keys: [[480, { trunk: -15, plane: 45, elev: 95, rot: -45, elbow: 105, pro: 30 }], [270, { trunk: 12, plane: 10, elev: [90, 0.2, 1], rot: 10, elbow: [35, 0.1, 0.9], pro: [-65, 0.2, 1], grip: [25, 0.2, 1] }], [700, arm]] },
  slash: { start: sword, keys: [[560, { elev: 85, elbow: 115, grip: 75 }], [300, { elev: 50, elbow: 20, grip: 20 }], [480, sword]] },
  disc: { start: flat, keys: [[380, { rot: 65, trunk: 12, flex: 25 }], [230, { rot: -15, trunk: -12, elbow: 60, flex: [-25, 0.3, 1] }], [600, flat]] },
  run: { start: hold, keys: pumps(7, 420, 45).map(([ms, to]) => [ms, { elbow: to.elbow - 12 }]) }, hop: { start: hold, keys: [[250, { elbow: 100 }], [160, { elev: 80, elbow: 40 }], [400, hold]] },
  hurl: { start: hold, keys: [[250, { elbow: 100 }], [160, { elev: 80, elbow: 40 }], [400, hold]] },
  cast: { start: chest, keys: [[320, { elbow: 125 }], [230, { elbow: 55, elev: 45 }], [500, chest]] }, yank: { start: chest, keys: [[700, {}], [220, { elev: 70, elbow: 115, y: 0.1 }], [500, chest]] },
  dart: DARTS['dart throw'],
  smash: STROKES.tennis['simple serve'], jumpBlock: up, rise: up, hook: PUNCHES.hook, uppercut: PUNCHES.uppercut ?? PUNCHES.upper, hold: { start: PUNCHES.jab.start, keys: [[2500, {}]] },
  bump: { start: { elev: 20, elbow: 35, grip: 40, plane: 8, rot: 5 }, keys: [[260, { elev: 8, elbow: 25 }], [300, { elev: 65, elbow: 40, y: 0.12 }], [600, { elev: 20, elbow: 35, y: 0 }]] },
  set: { start: { ...chest, elev: 60, elbow: 115 }, keys: [[220, { elev: 52, elbow: 125, y: -0.04 }], [240, { elev: 120, elbow: 40, y: 0.08 }], [600, { elev: 60, elbow: 115, y: 0 }]] },
  shake: { start: chest, keys: Array.from({ length: 10 }, (_, i) => [130, { elbow: i % 2 ? 65 : 115 }]) },
  whirl: { start: hold, keys: pumps(7, 420, 45).map(([ms, to]) => [ms, { elbow: to.elbow - 12 }]) },
  bend: { start: flat, keys: [[400, { pro: 55 }], [1200, {}]] }, lean: { start: chest, keys: [[400, { rot: 15, pro: 40 }], [1500, {}]] },
};
const BACK = { tennis: 'backhand', pickleball: 'backhand punch', tabletennis: 'backhand drive', badminton: 'backhand flick' };
const G = 9.81, DEG = Math.PI / 180;
/** Held sideways like a wheel, turned `deg` to the right. */
const wheel = (deg) => Array.from({ length: 90 }, (_, i) => ({ t: 5000 + i * 17, rx: 0, ry: 0, rz: 0, gx: -G * 0.82 * Math.cos(deg * DEG), gy: -G * 0.82 * Math.sin(deg * DEG), gz: G * 0.57 }));
/** The same wheel, still, then its top flicked toward the player. */
const flip = () => Array.from({ length: 110 }, (_, i) => { const back = (30 + 40 * Math.min(1, Math.max(0, (i - 60) / 12))) * DEG; return { t: 5000 + i * 17, rx: 0, ry: 0, rz: 0, gx: -G * Math.cos(back), gy: 0, gz: -G * Math.sin(back) }; });
/** A swing round one axis across a phone that hangs down (sign 1) or stands up, in steps [degrees, ms]. */
function hinge(steps, from = 0) {
  const out = []; let a = from, t = 5000;
  for (const [to, ms] of steps) { const n = Math.round(ms / 16.7), was = a; for (let i = 1; i <= n; i++) { const u = i / n, k = u * u * (3 - 2 * u), next = was + (to - was) * k, w = (next - a) / 0.0167; a = next; t += 16.7; out.push({ t, rx: 0, ry: 0, rz: w, gx: G * Math.sin(a * DEG), gy: G * Math.cos(a * DEG) * 0.8, gz: -G * 0.6 }); } }
  return out;
}
const samplesOf = (id, seed, left, sport) => {
  if (id === 'backhand') return act(STROKES[sport][BACK[sport]], random(seed), { left, seed }).samples;
  if (['flip', 'trick', 'waveJump'].includes(id)) return flip();
  if (['wide', 'left', 'right'].includes(id)) return wheel({ wide: 0, left: -30, right: 30 }[id]);
  if (id === 'level') return wheel(2);
  if (id === 'golf') return hinge([[0, 1300], [-110, 700], [100, 460], [100, 400]]);
  if (id === 'putt') return hinge([[0, 1300], [-28, 600], [26, 620], [26, 400]]);
  return DO[id] && act(DO[id], random(seed), { left, seed }).samples;
};
const later = (list, from) => list.map((s) => ({ ...s, t: s.t - list[0].t + from }));
const make = (sport, mode, more = {}) => createTry({ sport, mode, now: 0, ...more });
/** Lets the clock run without anybody moving. */
const idle = (go, from, to) => { for (let t = from; t <= to; t += 100) go.tick(t); return to; };

test('every sport and mode has one to six moves, in words a phone can show', () => {
  for (const s of CATALOG) for (const m of s.modes) {
    const ids = movesFor(s.id, m.id);
    assert.ok(ids.length >= 1 && ids.length <= 6 && new Set(ids).size === ids.length, `${s.id} ${m.id}`);
    for (const id of ids) {
      const move = moveOf(id); assert.ok(move, id);
      assert.ok(s.inputs.includes(move.detect) || (s.id === 'basketball' && move.detect === 'hoops') || (move.detect === 'golf' && !s.inputs.length), `${s.id}: the game does not listen for ${move.detect}`);
    }
  }
  assert.deepEqual(movesFor('nonsense'), []); assert.deepEqual(movesFor('constructor'), []); assert.equal(moveOf('constructor'), null);
  for (const [id, m] of Object.entries(MOVES)) {
    assert.ok(m.say.length <= 34 && m.to.length <= 18, id);
    for (const w of [m.soft, m.wrong]) if (w) assert.ok(w.split(' ').length <= 6, `${id}: ${w}`);
  }
});

test('the moving player shows each move on its own, round and round, never the close look at the grip', () => {
  for (const id of Object.keys(MOVES)) {
    const clip = clipOf(id); assert.equal(clip.frames[0].at, 0);
    clip.frames.forEach((f, i) => { assert.equal(f.step, 1); if (i) assert.ok(f.at > clip.frames[i - 1].at, id); });
    assert.deepEqual(clip.frames.at(-1).h, clip.frames[0].h);
    for (let t = 0; t < 12; t += 0.17) assert.ok(momentOf(clip, t).b, id);
  }
  assert.equal(LESSONS.volley.frames[10].step, 2, 'the lesson itself is untouched');
});

const HELD = ['bowl', 'dart', 'bow'], THUMB = ['pin', 'hunt', 'slide', 'stick', 'runJump', 'drift', 'item', 'snowHop'], ROUND = ['reel', 'block'];
test('the real detector feels every move, right and left hand', (t) => {
  const weak = [];
  for (const s of CATALOG) for (const mode of new Map(s.modes.map((m) => [movesFor(s.id, m.id).join(), m.id])).values()) {
    movesFor(s.id, mode).forEach((id, n) => {
      if ([...HELD, ...THUMB, ...ROUND].includes(id)) return;
      let good = 0; const runs = 12;
      for (let i = 0; i < runs; i++) {
        const left = i % 2 === 1, go = make(s.id, mode, { handed: left ? 'left' : 'right' });
        for (let k = 0; k < n; k++) go.next(0);
        for (const x of samplesOf(id, i + 1, left && !['golf', 'putt'].includes(id), s.id)) { go.push(x, x.t - 5000); if (go.state.phase === 'yes') break; }
        if (go.state.passed.includes(id)) good++;
      }
      t.diagnostic(`${s.id} ${mode} ${id}: ${good} of ${runs}`);
      if (good < runs * 0.7) weak.push(`${s.id} ${id}: ${good} of ${runs}`);
    });
  }
  assert.deepEqual(weak, []);
});

/** Holds the button and lets go when the hand is fastest, or after `ms`. */
function held(sport, id, stroke, seed, { left = false, release = 0, from = 300 } = {}) {
  const { samples, strokes } = act(stroke, random(seed), { left, seed }), go = make(sport, 'x', { handed: left ? 'left' : 'right' }), end = strokes[stroke.hit ?? 1].at + release;
  let down = false;
  for (const x of samples) {
    const t = x.t - 5000;
    if (!down && t > from) { down = true; go.press(t); assert.equal(go.state.holding, true); }
    go.push(x, t); if (down && t > end) { go.release(t); break; }
  }
  return go.state.passed.includes(id);
}
test('hold, swing, let go: bowling, darts and archery', (t) => {
  const roll = { start: { elev: 5, elbow: 10, grip: 5, rot: 0, plane: 5 }, keys: [[550, { elev: -40 }], [420, { elev: 60, elbow: 20 }], [400, {}]] };
  const string = { start: { elev: 30, elbow: 65, grip: 0, rot: 0 }, hit: 0, keys: [[1900, {}], [300, {}]] };
  for (const [sport, id, stroke, release] of [['bowling', 'bowl', roll, 0], ['darts', 'dart', DARTS['dart throw'], 60], ['archery', 'bow', string, 1800]]) {
    let good = 0; for (let i = 0; i < 12; i++) if (held(sport, id, stroke, i + 1, { left: i % 2 === 1, release })) good++;
    t.diagnostic(`${id}: ${good} of 12`); assert.ok(good >= 9, `${id} ${good}`);
  }
  // Swung without the button: it says so.
  const go = make('bowling', 'full'); for (const x of act(roll, random(2)).samples) go.push(x, x.t - 5000);
  idle(go, 2100, 2300); for (const x of later(act(roll, random(2)).samples, 9000).slice(0, 1)) go.push(x, 2400);
  assert.equal(go.state.passed.length, 0); assert.equal(go.state.hint, 'Hold the button first');
  // Let go too early: that is said as well, and the second time the moving player comes back.
  const bow = make('archery', 'six'); const calm = act(string, random(3)).samples;
  for (const x of calm.slice(0, 60)) bow.push(x, x.t - 5000);
  bow.press(1000); bow.push(calm[60], 1010); bow.release(1050); assert.equal(bow.state.hint, 'Hold a little longer'); assert.equal(bow.state.help, false);
  bow.press(2000); bow.push(calm[61], 2010); bow.release(2050); assert.equal(bow.state.help, true);
});
test('block, reel in, tap and slide', () => {
  const sw = make('sword', 'duel'); sw.next(0);
  for (const x of act({ start: sword, keys: [[350, { elev: 60, elbow: 80, rot: 70, grip: 10 }], [1500, {}]] }, random(4)).samples) sw.push(x, x.t - 5000);
  assert.ok(sw.state.passed.includes('block'));
  const rod = make('fishing', 'fish'); rod.next(0); rod.next(0); rod.next(0);
  for (const x of perform(chest, [[4000, {}]], { waves: [{ joint: 'elbow', size: 14, hz: 2 }, { joint: 'plane', size: 14, hz: 2, phase: 1.57 }] }).samples) rod.push(x, x.t - 5000);
  assert.ok(rod.state.passed.includes('reel'));
  for (const sport of ['hunting']) { const go = make(sport, 'x'); go.press(900); assert.equal(go.state.phase, 'yes'); }
  const ice = make('airhockey', 'easy'); for (let i = 0; i < 5; i++) ice.slide(0.2, 500 + i); assert.equal(ice.state.phase, 'try'); ice.slide(-0.3, 600); assert.equal(ice.state.phase, 'yes');
  for (const [sport, before, id] of [['karts', 3, 'drift'], ['karts', 4, 'item'], ['tower', 1, 'runJump']]) { const go = make(sport, 'two'); for (let i = 0; i < before; i++) go.next(0); assert.equal(go.state.id, id); go.press(900); assert.equal(go.state.phase, 'yes', id); }
  const snow = make('snow', 'pine'); for (let i = 0; i < 3; i++) snow.next(0); assert.equal(snow.state.id, 'snowHop'); snow.press(900); assert.equal(snow.state.phase, 'yes'); snow.next(2000); assert.equal(snow.state.id, 'trick'); snow.press(2900); assert.equal(snow.state.phase, 'try', 'a tap is never a trick'); for (const x of flip()) snow.push(x, 3000 + x.t - 5000); assert.equal(snow.state.phase, 'yes', 'a flick is');
  assert.ok(!movesFor('snow', 'pine', 'ski').includes('trick'), 'no tricks on skis'); assert.ok(!movesFor('wake', 'wake').includes('snowHop'), 'on the water nothing is tapped');
  const stick = make('race', 'pier'); stick.slide(2, 600); assert.deepEqual(stick.state.passed, ['stick']);
  const kart = make('karts', 'park'); for (let i = 0; i < 90; i++) kart.push({ t: 5000 + i * 17, rx: 0, ry: 0, rz: 0, gx: 0, gy: -9.8, gz: -1 }, i * 17); assert.equal(kart.state.id, 'wide', 'first of all: turn it sideways'); assert.equal(kart.state.passed.length, 0);
  for (const x of wheel(0)) kart.push(x, 1600 + x.t - 5000); assert.deepEqual(kart.state.passed, ['wide']); kart.next(9000);
  for (let i = 0; i < 90; i++) kart.push({ t: 9000 + i * 17, rx: 0, ry: 0, rz: 0, gx: 0, gy: -9.8, gz: -1 }, 10000 + i * 17); assert.equal(kart.state.hint, SIDEWAYS, 'upright again it asks for sideways'); assert.equal(kart.state.passed.length, 1);
});

test('one after the other: praise, then the next move, then done', () => {
  const go = make('airhockey', 'easy'); go.slide(2, 1000); assert.equal(go.state.phase, 'yes');
  go.tick(1000 + PRAISE - 50); assert.equal(go.state.phase, 'yes'); go.tick(1000 + PRAISE); assert.equal(go.state.phase, 'done');
  const v = make('volleyball', 'easy'); let t = 0;
  for (const id of ['serveVolley', 'bump', 'set', 'jumpBlock', 'spike']) {
    assert.equal(v.state.id, id);
    for (const x of later(samplesOf(id, 5, false), t + 9000)) { t = x.t - 9000; v.push(x, t); v.tick(t); }
    t = idle(v, t, t + 1500);
  }
  assert.equal(v.state.phase, 'done'); assert.deepEqual(v.state.passed, ['serveVolley', 'bump', 'set', 'jumpBlock', 'spike']);
});
test('too soft: it says what to change, and after two misses the moving player is back', () => {
  const go = make('volleyball', 'easy'), soft = { start: chest, keys: [[230, { elbow: 70 }], [800, chest]] }; let t = 0;
  const once = () => { for (const x of later(perform(soft.start, soft.keys, { after: 700 }).samples, t + 9000)) { t = x.t - 9000; go.push(x, t); go.tick(t); } };
  once(); assert.equal(go.state.passed.length, 0); assert.equal(go.state.hint, 'Swing down faster'); assert.equal(go.state.help, false);
  once(); assert.equal(go.state.help, true); assert.equal(go.state.phase, 'try', 'they can still do it');
  go.next(t); assert.equal(go.state.id, 'bump'); assert.equal(go.state.help, false); assert.equal(go.state.hint, '');
});
test('nobody gets stuck: every game ends by itself, by going on, and by Skip', () => {
  for (const s of CATALOG) for (const m of s.modes) {
    const n = movesFor(s.id, m.id).length, still = make(s.id, m.id);
    idle(still, 0, HELP_AFTER); assert.equal(still.state.help, true); assert.ok(still.state.hint);
    idle(still, HELP_AFTER, n * (MOVE_ON + 200)); assert.equal(still.state.phase, 'done', `${s.id} ${m.id}`);
    const on = make(s.id, m.id); for (let i = 0; i < n; i++) on.next(i); assert.equal(on.state.phase, 'done');
    const off = make(s.id, m.id); off.skip(); assert.equal(off.state.phase, 'done'); off.push({ t: 1 }, 1); off.press(2); off.release(3); off.slide(1, 4); off.tick(5); off.next(6); assert.equal(off.state.phase, 'done');
  }
});
test('the second time it is one quick move, and it goes on without an answer', () => {
  for (const s of CATALOG) for (const m of s.modes) {
    const go = make(s.id, m.id, { short: true }); assert.equal(go.state.total, 1);
    idle(go, 0, QUICK - 200); assert.equal(go.state.phase, 'try'); assert.equal(go.state.help, false); go.tick(QUICK); assert.equal(go.state.phase, 'done');
  }
  assert.ok(QUICK <= 5000);
});
test('two players: one is through, the other is not touched by it', () => {
  const a = make('volleyball', 'versus'), b = make('volleyball', 'versus'); a.skip(); b.tick(100);
  assert.equal(a.state.phase, 'done'); assert.equal(b.state.phase, 'try'); assert.equal(b.state.move.to, 'the serve');
});
test('standing in a room and walking about passes no swing', () => {
  for (const [sport, mode] of [['tennis', 'easy'], ['volleyball', 'easy'], ['baseball', 'derby'], ['frisbee', 'rings']]) for (const name of ['standing in guard, swaying', 'walking, reading the phone', 'walking, arm hanging']) {
    const go = make(sport, mode), e = EVERYDAY[name]; for (const x of perform(e.start, [[e.ms, {}]], { waves: e.waves }).samples) go.push(x, x.t - 5000);
    assert.deepEqual(go.state.passed, [], `${sport} ${name}`);
  }
});

test('a game with a stick asks for the phone sideways first, and upright is fine too', () => {
  const ids = (t) => { const seen = []; for (let now = 0; now < 90000 && t.state.phase !== 'done'; now += 100) { if (seen.at(-1) !== t.state.id) seen.push(t.state.id); t.tick(now); } return seen; };
  for (const sport of ['tower', 'race', 'dash', 'party', 'board']) assert.deepEqual(ids(make(sport, null, { upright: true })), ['roomy', 'stick', 'runJump'], sport);
  assert.deepEqual(ids(make('tower')), ['stick', 'runJump']); assert.deepEqual(ids(make('tower', null, { upright: true, short: true })), ['stick']); assert.deepEqual(ids(make('darts', 'party', { upright: true })), ['dart']);
  const a = make('tower', null, { upright: true }); a.turned(500); assert.equal(a.state.phase, 'yes'); a.tick(500 + PRAISE); assert.equal(a.state.id, 'stick'); a.turned(3000); assert.equal(a.state.phase, 'try');
  const b = make('tower', null, { upright: true }); b.next(300); assert.equal(b.state.id, 'stick'); // Keep it upright
});

test('everything a player can do in a game is taught: the ones that were once forgotten', () => {
  const has = (sport, mode, ...ids) => assert.deepEqual(ids.filter((id) => !movesFor(sport, mode).includes(id)), [], `${sport} ${mode}`);
  has('volleyball', 'easy', 'serveVolley', 'bump', 'set', 'spike', 'jumpBlock'); has('golf', 'lake', 'golf', 'putt'); has('boxing', 'versus', 'punch', 'hook', 'uppercut', 'guard', 'shake'); has('karate', 'belts', 'punch', 'chop', 'kick', 'hold');
  for (const s of ['tennis', 'pickleball', 'badminton', 'tabletennis']) has(s, 'easy', 'hit', 'backhand'); has('badminton', 'easy', 'smash', 'jump'); has('basketball', 'two', 'rise', 'pass'); has('karts', 'park', 'drift', 'item', 'flip'); has('snow', 'pine', 'snowHop', 'trick'); has('wake', 'wake', 'waveJump', 'level');
  for (const s of ['race', 'tower', 'dash', 'party', 'board']) has(s, undefined, 'stick', 'runJump'); has('frisbee', 'rings', 'bend', 'disc'); has('fishing', 'fish', 'cast', 'yank', 'lean', 'reel'); has('track', 'meet', 'run', 'hop', 'hurl'); has('track', 'discus', 'whirl', 'hurl');
});
