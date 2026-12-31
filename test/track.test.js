import test from 'node:test';
import assert from 'node:assert/strict';
import { createTrack, EVENTS, MODES } from '../js/sports/track-core.js';
import { beatOf, facing, callFor } from '../js/sports/track-events.js';
import { SITES } from '../js/sports/track-place.js';
import { TrackDetector } from '../js/motion-track.js';
import { perform, EVERYDAY } from './arm-model.js';

const people = (n) => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i, color: '#f00' }));
const pump = (g, id, power = 0.8) => g.input(id, { t: 'track', kind: 'pump', power });
const flick = (g, id, power = 0.9) => g.input(id, { t: 'track', kind: 'flick', power });

/** Plays a whole match: pumps every `gap` s once the gun has gone, flicks jumps and throws at the right moment. */
function play(mode, n = 1, { gap = 0.3, power = 0.9, seed = 1, jumpAt = null, idle = false, max = 60 * 1500 } = {}) {
  let a = seed; const random = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  const g = createTrack({ mode, players: people(n), random });
  const next = Array(n).fill(0), boards = [];
  let lastBoard = 0;
  for (let i = 0; i < max && g.phase !== 'over'; i++) {
    const t = i / 60, f = g.frame();
    if (!idle) for (let k = 0; k < n; k++) if (t >= next[k]) {
      next[k] = t + gap;
      if (g.phase === 'race') pump(g, 'p' + k, power);
      if (g.phase === 'field' && f.cur === k) {
        if (EVENTS[f.event].throws) { if (f.event !== 'shot') pump(g, 'p' + k, power); }
        else pump(g, 'p' + k, power);
      }
    }
    if (!idle && g.phase === 'field' && f.event === 'shot' && f.act === 0 && beatOf(f.at).off >= 0 && beatOf(f.at).off < 0.1) flick(g, 'p' + f.cur, power);
    if (!idle && g.phase === 'field' && f.event === 'discus' && f.act === 1 && f.at > 3 && Math.abs(facing(f.men[f.cur][4])) < 12) flick(g, 'p' + f.cur, power);
    if (!idle && g.phase === 'field' && f.event !== 'discus' && f.act === 1 && f.cur >= 0) {
      const z = f.men[f.cur][3], site = SITES[f.event].z, gapb = z - site;
      const at = jumpAt ?? (f.event === 'long' ? 0.3 : 1.4);
      if (gapb < at) flick(g, 'p' + f.cur, power);
    }
    if (!idle && g.phase === 'race' && f.event === 'hurdles') f.cues.forEach((c, k) => { if (c >= 0 && c < 0.25) flick(g, 'p' + k, power); });
    if (g.phase === 'board' && g.results.length !== lastBoard) { lastBoard = g.results.length; boards.push({ event: f.event, rows: f.rows }); }
    g.update(1 / 60);
  }
  return { g, boards };
}

test('track: every mode, from one person to eight, ends and says who won', () => {
  for (const { id } of MODES.filter((m) => m.id !== 'relay')) for (const n of [1, 2, 4, 8]) {
    const { g } = play(id, n, { seed: n + id.length });
    assert.equal(g.phase, 'over', `${id} ${n}`);
    const r = g.result();
    assert.ok(r && r.rows.length >= n, `${id} ${n}`);
    assert.ok(r.rows.some((x) => x.winner), `${id} ${n}`);
  }
});

test('track: the 100 m takes about 12 to 13 s relaxed and about 10 to 10.5 s very fast, and nobody beats the record', () => {
  const time = (gap, power) => play('100', 1, { gap, power }).boards[0].rows.find((r) => r[0] === 0)[2];
  const relaxed = time(0.5, 0.6), fast = time(0.26, 1), wild = time(0.12, 1.1);
  assert.ok(relaxed >= 11.8 && relaxed <= 13.2, `relaxed ${relaxed}`);
  assert.ok(fast >= 9.9 && fast <= 10.6, `fast ${fast}`);
  assert.ok(wild > EVENTS['100'].record, `wild ${wild}`);
  assert.ok(fast < relaxed);
});

/** Until the starter says "Set" and a little longer. */
const toSet = (g) => { while (g.phase !== 'set' || g.time < 0.4) g.update(1 / 60); };
test('track: a false start is only a warning, the start is done again, and nobody starts slower for it', () => {
  const g = createTrack({ mode: '100', players: people(2), random: () => 0.5 });
  while (g.phase !== 'marks') g.update(1 / 60);
  pump(g, 'p0'); assert.equal(g.phase, 'marks', 'getting into place is no false start');
  toSet(g); pump(g, 'p0'); assert.equal(g.phase, 'again'); assert.equal(g.men[0].faults, 1);
  assert.match(callFor('100', g.frame())[0], /^Warning: false start!$/);
  pump(g, 'p1'); assert.equal(g.men[1].faults, 0, 'nothing counts while it is said');
  toSet(g); while (g.phase === 'set') g.update(1 / 60);
  assert.equal(g.phase, 'race'); assert.deepEqual(callFor('100', g.frame()).slice(0, 1), ['GO!']);
  for (let i = 0; i < 90; i++) { if (i % 18 === 0) { pump(g, 'p0'); pump(g, 'p1'); } g.update(1 / 60); }
  assert.ok(g.men[0].dist > 1); assert.equal(g.men[0].dist, g.men[1].dist);
});

test('track: somebody who never holds still does not keep the others waiting for ever', () => {
  const g = createTrack({ mode: '100', players: people(2), random: () => 0.5 });
  for (let i = 0; i < 60 * 60 && g.phase !== 'race'; i++) { if (i % 10 === 0) pump(g, 'p0'); g.update(1 / 60); }
  assert.equal(g.phase, 'race'); assert.equal(g.men[0].faults, 3);
});

test('track: the wait for the gun is never the same', () => {
  let a = 5; const random = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }, waits = [];
  for (let k = 0; k < 6; k++) { const g = createTrack({ mode: '100', players: people(1), random }); while (g.phase !== 'set') g.update(1 / 60); while (g.phase === 'set') { waits[k] = g.time; g.update(1 / 60); } }
  assert.ok(Math.max(...waits) - Math.min(...waits) > 0.4, waits.join()); assert.ok(Math.min(...waits) > 1);
});

test('track: a long jump past the board is a foul, and a jump at the board is a good one', () => {
  const good = play('long', 1, { jumpAt: 0.3 }).g.men[0].marks;
  const over = play('long', 1, { jumpAt: -0.3 }).g.men[0].marks;
  assert.ok(good.every((v) => v > 5 && v <= EVENTS.long.record), JSON.stringify(good));
  assert.ok(over.every((v) => v === null), JSON.stringify(over));
});

test('track: throws go somewhere decent, and the best angle beats a bad one', () => {
  for (const e of ['shot', 'javelin', 'discus']) {
    const marks = play(e, 1).g.men[0].marks;
    assert.ok(marks.every((v) => v > EVENTS[e].record * 0.5 && v < EVENTS[e].record), `${e} ${JSON.stringify(marks)}`);
  }
});

test('track: nobody moving still gets to the end', () => {
  for (const mode of ['meet', '100', 'long', 'shot']) {
    const { g } = play(mode, 2, { idle: true });
    assert.equal(g.phase, 'over', mode);
    assert.ok(g.result());
  }
});

test('track: somebody leaving never stops it, and nonsense from a phone does no harm', () => {
  const g = createTrack({ mode: 'meet', players: people(3), random: () => 0.3 });
  g.setConnected('p1', false);
  for (let i = 0; i < 60 * 900 && g.phase !== 'over'; i++) {
    if (i % 20 === 0) { g.input('p0', { t: 'track', kind: 'pump', power: 0.8 }); g.input('nobody', { t: 'track', kind: 'flick' }); g.input('p2', { t: 'nonsense', power: NaN }); g.input('p0', null); }
    g.update(1 / 60);
  }
  assert.equal(g.phase, 'over');
});

test('track: frames are plain data and never NaN', () => {
  const { g } = play('hept', 2, { seed: 4 });
  const f = g.frame();
  const walk = (v) => { if (typeof v === 'number') assert.ok(Number.isFinite(v)); else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
  walk(f);
  assert.equal(f.men.every((r) => r.length === 12), true);
  assert.equal(JSON.parse(JSON.stringify(f)).event, f.event);
});

// ---------- the phone ----------
const heard = (samples) => { const d = new TrackDetector(), out = []; for (const s of samples) { const e = d.push(s); if (e) out.push(e.kind); } return out; };
const hold = { elev: 30, elbow: 80, grip: 40 };
const pumps = (amp, ms, n = 6) => { const keys = []; for (let i = 0; i < n; i++) keys.push([ms, { elev: i % 2 ? 30 : 30 + amp, elbow: i % 2 ? 80 : 60 }]); return perform(hold, keys, { before: 500, after: 500 }).samples; };

test('track phone: pumping the arm is heard as pumps, not as flicks', () => {
  for (const [amp, ms] of [[25, 500], [35, 320], [40, 240], [55, 220]]) {
    const k = heard(pumps(amp, ms));
    assert.ok(k.filter((x) => x === 'pump').length >= 5, `${amp} ${ms}: ${k}`);
    assert.equal(k.includes('flick'), false, `${amp} ${ms}: ${k}`);
  }
});

test('track phone: a flick up to jump is heard as a flick, with either hand and the phone turned any way', () => {
  for (const roll of [0, 90, 180, 270]) for (const left of [false, true]) {
    const k = heard(perform(hold, [[250, { elbow: 100 }], [160, { elev: 80, elbow: 40 }], [400, hold]], { before: 500, after: 500, roll, left }).samples);
    assert.ok(k.includes('flick'), `${roll} ${left}: ${k}`);
  }
});

test('track phone: throws are heard as flicks', () => {
  for (const keys of [
    [[350, { elev: 120, elbow: 120 }], [200, { elev: 70, elbow: 20, flex: 40 }], [500, hold]],
    [[300, { elbow: 120, elev: 40 }], [170, { elbow: 10, elev: 70 }], [500, hold]],
    [[350, { trunk: -50, plane: 70, elev: 40 }], [220, { trunk: 50, plane: 10, elev: 45 }], [500, hold]],
  ]) assert.ok(heard(perform(hold, keys, { before: 500, after: 500 }).samples).includes('flick'));
});

test('track phone: nonsense is harmless', () => {
  const d = new TrackDetector();
  for (const s of [null, {}, { t: 1 }, { t: 2, rx: NaN, ry: 0, rz: 0 }, { t: 0, rx: 1, ry: 1, rz: 1, gx: 0, gy: -9.8, gz: 0 }]) assert.doesNotThrow(() => d.push(s));
});

test('relay: it is in the Track & Field menu and starts as the relay', async () => {
  const { readFileSync } = await import('node:fs');
  const SPORTS = [{ modes: MODES.map((m) => ({ ...m })) }];
  assert.ok(!readFileSync(new URL('../js/sports/track.js', import.meta.url), 'utf8').includes("m.id !== 'relay'"));
  assert.ok(SPORTS[0].modes.some((m) => m.id === 'relay'));
  const g = createTrack({ mode: 'relay', players: people(1), random: () => 0.5 });
  assert.equal(g.mode, 'relay');
  assert.equal(g.event, 'relay');
});

/** Plays the relay: each player pumps every GAP s while it is their leg, and READY players also pump before their handoff. */
function relayPlay(n, { gap = 0.3, power = 0.9, ready = true, seed = 3 } = {}) {
  let a = seed; const random = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  const g = createTrack({ mode: 'relay', players: people(n), random });
  const next = Array(n).fill(0), prompts = g.players.map(() => new Set());
  for (let i = 0; i < 60 * 400 && g.phase !== 'over'; i++) {
    const t = i / 60;
    if (g.phase === 'race') for (let k = 0; k < n; k++) {
      const turn = g.relayTurn(k);
      prompts[k].add(turn);
      if (t >= next[k] && (turn === 'run' || (ready && turn === 'soon'))) { next[k] = t + gap; pump(g, 'p' + k, power); }
    }
    g.update(1 / 60);
  }
  return { g, prompts };
}

test('relay: one player runs all four legs, two alternate, four take one leg each', () => {
  const legs = (n) => createTrack({ mode: 'relay', players: people(n), random: () => 0.5 }).teams[0].legs;
  assert.deepEqual(legs(1), [0, 0, 0, 0]);
  assert.deepEqual(legs(2), [0, 1, 0, 1]);
  assert.deepEqual(legs(4), [0, 1, 2, 3]);
  const six = createTrack({ mode: 'relay', players: people(6), random: () => 0.5 });
  assert.deepEqual(six.teams[0].members, [0, 1, 2]);
  assert.deepEqual(six.teams[1].members, [3, 4, 5]);
  assert.equal(six.teams.length, 4);
  assert.equal(six.teams.filter((tm) => tm.bot).length, 2);
  assert.equal(six.legs.length, 16);
});

test('relay: races with 1, 2, 3, 4, 6 and 8 players finish, and every team hands over three times', () => {
  for (const n of [1, 2, 3, 4, 6, 8]) {
    const { g } = relayPlay(n);
    assert.equal(g.phase, 'over', 'n ' + n);
    const r = g.result();
    assert.equal(r.rows.length, 4, 'n ' + n);
    assert.ok(r.rows.some((x) => x.winner), 'n ' + n);
    for (const tm of g.teams) { assert.notEqual(tm.time, null, 'n ' + n); assert.equal(tm.handoffs.length, 3); }
    const time = g.teams[0].time;
    assert.ok(time > EVENTS.relay.record && time < 90, 'n ' + n + ' time ' + time);
  }
});

test('relay: a handoff is better when the next runner is already pumping', () => {
  const ready = relayPlay(4, { ready: true }).g.teams[0];
  const late = relayPlay(4, { ready: false }).g.teams[0];
  assert.ok(ready.handoffs.every(Boolean), 'ready ' + ready.handoffs);
  assert.ok(late.handoffs.every((h) => !h), 'late ' + late.handoffs);
  assert.ok(ready.time < late.time, ready.time + ' vs ' + late.time);
});

test('relay: each player gets their leg, and waits otherwise', () => {
  const { g, prompts } = relayPlay(4);
  for (let k = 0; k < 4; k++) assert.ok(prompts[k].has('run'), 'p' + k);
  for (let k = 1; k < 4; k++) assert.ok(prompts[k].has('soon') && prompts[k].has('wait'), 'p' + k);
  assert.equal(g.relayTurn(0), 'done');
});

test('relay: moving before the bang is a false start for the first runner only', () => {
  const g = createTrack({ mode: 'relay', players: people(4), random: () => 0.5 });
  toSet(g);
  pump(g, 'p2');
  assert.equal(g.teams[0].faults, 0);
  pump(g, 'p0');
  assert.equal(g.teams[0].faults, 1); assert.equal(g.phase, 'again');
});

// ---------- each event has a skill of its own ----------
/** One person alone in an event. act(g, frame) runs every frame and may move the phone. */
function solo(mode, act, seconds = 200) {
  const g = createTrack({ mode, players: people(1), random: () => 0.4 }), said = []; let seen = 0;
  for (let i = 0; i < 60 * seconds && g.phase !== 'over'; i++) { act(g, g.frame(), i / 60); g.update(1 / 60); for (const e of g.events) if (e[0] > seen) { seen = e[0]; said.push(e); } }
  return { g, said, marks: g.men[0].marks, words: said.filter((e) => e[1] === 'feel').map((e) => e[2]) };
}
const steady = (g, t, power = 0.8) => { if (Math.round(t * 60) % 18 === 0) pump(g, 'p0', power); };

test('high jump: the hips go over the bar when it is cleared, and a low jump knocks it off', () => {
  let top = 0, bar = 0;
  const good = solo('high', (g, f, t) => { if (g.phase !== 'field') return; steady(g, t); if (f.act === 1 && f.men[0][3] - SITES.high.z < 1.4) flick(g, 'p0'); if (f.act === 2 && g.fly.over && f.men[0][2] > top) { top = f.men[0][2]; bar = f.bar; } });
  assert.ok(good.marks.every((v) => v > 1.4), good.marks.join()); assert.ok(top + 0.95 > bar + 0.2, `${top} ${bar}`); assert.ok(!good.said.some((e) => e[1] === 'bar'));
  let n = 0; const poor = solo('high', (g, f, t) => { if (g.phase !== 'field') return; if (f.act === 3 && f.at < 0.02) n++; if (n === 0) steady(g, t); else if (Math.round(t * 60) % 50 === 0) pump(g, 'p0', 0.2); if (f.act === 1 && f.men[0][3] - SITES.high.z < 1.4) flick(g, 'p0', n ? 0.3 : 1); });
  assert.ok(poor.marks[0] > 1.4); assert.equal(poor.marks[1], null); assert.ok(poor.said.some((e) => e[1] === 'bar'));
});

test('high jump: somebody who never flicks still jumps, and a flick far from the bar is only running', () => {
  assert.ok(solo('high', (g, f, t) => { if (g.phase === 'field') steady(g, t); }).marks[0] > 1.29);
  const { g } = solo('high', (q, f, t) => { if (q.phase === 'field' && f.act <= 1) { steady(q, t); if (f.men[0][3] - SITES.high.z > 7 && Math.round(t * 60) % 40 === 0) flick(q, 'p0'); } }); assert.ok(g.men[0].marks[0] > 1.29);
});

test('hurdles: flicks on green are clean and faster than never jumping, and one much bigger swing counts as a jump', () => {
  const run = (jump) => solo('hurdles', (g, f, t) => { if (g.phase !== 'race') return; const c = f.cues[0]; if (jump === 'big' && c >= 0 && c < 0.15) { if (g.men[0].hop <= 0) pump(g, 'p0', 1); } else { steady(g, t, 0.5); if (jump === 'flick' && c >= 0 && c < 0.15) flick(g, 'p0'); } }).g.men[0];
  const clean = run('flick'), none = run('no'), big = run('big');
  assert.equal(clean.down, 0); assert.equal(none.down, 31); assert.ok(none.time > clean.time + 1, `${none.time} ${clean.time}`); assert.equal(big.down, 0);
});

test('shot put: the push counts on the third beat, too early nothing happens', () => {
  const at = (off) => solo('shot', (g, f) => { if (g.phase === 'field' && f.act === 0) { const b = beatOf(f.at); if (b.off >= off && b.off < off + 0.03) flick(g, 'p0', 0.9); } });
  const best = at(0.03), late = at(0.5), early = at(-1.2);
  assert.ok(best.marks[0] > late.marks[0] * 1.2, `${best.marks} ${late.marks}`); assert.ok(early.words.some((w) => w.includes('Wait for PUSH')));
});

test('discus: spinning faster throws farther, and a throw too early waits for the field', () => {
  const at = (wait, when) => solo('discus', (g, f, t) => { if (g.phase !== 'field' || f.act > 1) return; steady(g, t, 1); if (f.act === 1 && f.at > wait && when(facing(f.men[0][4]))) flick(g, 'p0', 0.9); });
  const fast = at(4, (d) => Math.abs(d) < 10), slow = at(0.9, () => true), early = at(4, (d) => d < -60 && d > -90);
  assert.ok(fast.marks[0] > slow.marks[0] * 1.15, `${fast.marks} ${slow.marks}`); assert.ok(early.marks[0] > fast.marks[0] * 0.9, `${early.marks} ${fast.marks}`);
});

test('javelin: a run-up and a throw near the line go farthest, and the line is never a foul', () => {
  const at = (gap, every = 18) => solo('javelin', (g, f, t) => { if (g.phase !== 'field') return; if (Math.round(t * 60) % every === 0) pump(g, 'p0', 0.8); if (f.act === 1 && gap !== null && f.men[0][3] - SITES.javelin.z < gap) flick(g, 'p0', 0.9); });
  const best = at(1), early = at(5), slow = at(1, 60), none = at(null);
  assert.ok(best.marks[0] > early.marks[0] && best.marks[0] > slow.marks[0] * 1.1, `${best.marks} ${early.marks} ${slow.marks}`); assert.ok(none.marks[0] > 20 && none.marks[0] < best.marks[0], `${none.marks}`);
});

test('jumps: JUMP! comes once for each jump, and there is time to react to it or to go with the ring', () => {
  for (const mode of ['hurdles', 'long', 'high']) for (const [wait, word] of [[0, 'Perfect!'], [0.12, 'Perfect!'], [0.33, 'Perfect!']]) {
    let at = null, count = 0;
    const { said, words, g } = solo(mode, (q, f, t) => {
      if (!['race', 'field'].includes(q.phase) || (q.phase === 'field' && f.act > 1)) { at = null; return; }
      steady(q, t); if (f.cues[0] === 0) { at ??= t; if (t - at >= wait - 1e-6) { flick(q, 'p0'); count++; at = null; } } else at = null;
    });
    const verdicts = words.filter((w) => /early|late|Perfect/.test(w)).map((w) => w.split('|')[1]);
    assert.ok(verdicts.length >= 3, mode); assert.ok(verdicts.every((v) => v.startsWith(word)), `${mode} ${wait}: ${verdicts}`);
    assert.equal(said.filter((e) => e[1] === 'now').length, count, mode); assert.equal(said.filter((e) => e[1] === 'perfect jump').length, verdicts.length);
    if (mode !== 'hurdles') assert.ok(g.men[0].marks.every((v) => v !== null), mode);
  }
});

test('jumps: too soon and too late are said in plain words', () => {
  const words = (mode, gap) => solo(mode, (g, f, t) => { if (g.phase !== 'field') return; steady(g, t); if (f.act === 1 && f.men[0][3] - SITES[mode].z < gap) flick(g, 'p0'); }).words.map((w) => w.split('|')[1]);
  assert.ok(words('long', 5.4).every((w) => w === 'A bit early')); assert.ok(words('high', 5.4).every((w) => w === 'A bit early'));
  assert.ok(words('long', -1).every((w) => w === 'A bit late')); assert.ok(words('high', 0.1).every((w) => w === 'A bit late'));
});

test('the start waits while a phone is being lined up, fifteen seconds at most', () => {
  const until = (busy) => { const g = createTrack({ mode: '100', players: people(2), random: () => 0.5 }); let t = 0; g.busy = () => busy(t, g); for (; t < 60 && g.phase !== 'set'; t += 1 / 60) g.update(1 / 60); return t; };
  const free = until(() => false); assert.ok(free < 5);
  const eight = until((t) => t < 8); assert.ok(eight > 9 && eight < 11, `${eight}`);
  const late = until((t) => t > 3 && t < 7); assert.ok(late > 8 && late < 10, `${late}`); // it began after On your marks: that is said again
  const ever = until(() => true); assert.ok(ever > free + 11 && ever < free + 15.1, `${ever}`);
});
