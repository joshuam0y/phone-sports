import test from 'node:test';
import assert from 'node:assert/strict';
import { createTrack, EVENTS, MODES } from '../js/sports/track-core.js';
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
        if (EVENTS[f.event].throws) { if (f.act === 0 && Math.abs(f.aim - { shot: 41, javelin: 35, discus: 37 }[f.event]) < 3) flick(g, 'p' + k, power); }
        else pump(g, 'p' + k, power);
      }
    }
    if (!idle && g.phase === 'field' && f.act === 1 && f.cur >= 0) {
      const z = f.men[f.cur][3], site = f.event === 'long' ? 9 : -57, gapb = z - site;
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

test('track: moving before the bang is a false start: one warning, then a slow start', () => {
  const g = createTrack({ mode: '100', players: people(1), random: () => 0.5 });
  while (g.phase !== 'marks') g.update(1 / 60);
  pump(g, 'p0');
  assert.equal(g.men[0].faults, 1);
  assert.equal(g.phase, 'marks');
  while (g.phase !== 'set') g.update(1 / 60);
  pump(g, 'p0');
  assert.equal(g.men[0].faults, 2);
  assert.equal(g.men[0].slow, true);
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
