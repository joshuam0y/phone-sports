import test from 'node:test';
import assert from 'node:assert/strict';
import { tune, LEVELS, TRACKS, TRACK_OF, intensityOf, mixFor, registerTrack, trackFor } from '../js/venue-music.js';
import { CATALOG } from '../js/catalog.js';

test('every sport has its own venue track, and karts keep their own music', () => {
  const sports = ['golf', 'tennis', 'pickleball', 'badminton', 'tabletennis', 'baseball', 'bowling', 'basketball', 'darts', 'boxing', 'karate', 'archery', 'sword', 'track', 'volleyball', 'airhockey', 'race', 'snow', 'wake', 'tower', 'dash', 'party', 'board', 'frisbee', 'fishing', 'hunting'];
  assert.deepEqual([...sports, 'karts'].sort(), CATALOG.map((c) => c.id).sort());
  const tracks = sports.map((s) => trackFor(s));
  assert.deepEqual(tracks, sports);
  assert.equal(new Set(tracks).size, sports.length);
  for (const s of sports) {
    assert.ok(TRACKS[s], s + ' has music');
    assert.ok(CATALOG.some((c) => c.id === s), s + ' is in the catalog');
    assert.equal(TRACKS[s].chords.length, TRACKS[s].bars);
    assert.ok(TRACKS[s].melody.length > 10);
  }
  assert.equal(trackFor('karts'), null);
  assert.equal(trackFor('lobby'), 'lobby');
  assert.equal(trackFor(null), 'lobby');
  assert.equal(trackFor('unknown-sport'), null);
});

test('another sport can plug in with one line', () => {
  const before = { ...TRACK_OF };
  registerTrack('track', 'sword');
  assert.equal(trackFor('track'), 'sword');
  registerTrack('party', null);
  assert.equal(trackFor('party'), null);
  for (const k of Object.keys(TRACK_OF)) if (!(k in before)) delete TRACK_OF[k];
  Object.assign(TRACK_OF, before);
  assert.equal(trackFor('track'), before.track);
  assert.equal(trackFor('track'), 'track');
});

test('racket sports build up at match point and when the score is close', () => {
  assert.equal(intensityOf('tennis', { phase: 'rally', score: [1, 0], games: [0, 0] }), 0);
  assert.equal(intensityOf('tennis', { phase: 'rally', score: [0, 0], games: [1, 1] }), 1);
  assert.equal(intensityOf('tennis', { phase: 'serve', score: [3, 1], games: [1, 0] }), 2); // game and match point
  assert.equal(intensityOf('tennis', { phase: 'serve', score: [3, 1], games: [0, 0] }), 1); // game point in the first game: building
  assert.equal(intensityOf('tennis', { phase: 'over', score: [0, 0], games: [2, 0], winner: 0 }), 2);
  for (const sport of ['pickleball', 'badminton', 'tabletennis']) {
    assert.equal(intensityOf(sport, { phase: 'rally', score: [2, 1] }), 0, sport);
    assert.equal(intensityOf(sport, { phase: 'rally', score: [5, 4] }), 1, sport);
    assert.equal(intensityOf(sport, { phase: 'rally', score: [6, 5] }), 2, sport);
    assert.equal(intensityOf(sport, { phase: 'rally', score: [6, 2] }), 2, sport);
    assert.equal(intensityOf(sport, { phase: 'rally', score: [6, 6] }), 1, sport); // win by 2
    assert.equal(intensityOf(sport, { phase: 'rally', score: [7, 6] }), 2, sport);
  }
});

test('golf, baseball and bowling get louder near the end', () => {
  const golf = (holeIndex, phase = 'ready', scores = [[4, 4], [4, 5]]) => ({ phase, holeIndex, holes: 9, players: scores.map((s) => ({ scores: s })) });
  assert.equal(intensityOf('golf', golf(2)), 0);
  assert.equal(intensityOf('golf', golf(7)), 1);
  assert.equal(intensityOf('golf', golf(8)), 2);
  assert.equal(intensityOf('golf', golf(8, 'ready', [[3, 3], [6, 6]])), 1);
  assert.equal(intensityOf('golf', golf(8, 'gameOver')), 2);

  assert.equal(intensityOf('baseball', { ph: 'pitch', inn: 1, runs: [0, 0] }), 0);
  assert.equal(intensityOf('baseball', { ph: 'pitch', inn: 2, runs: [2, 1] }), 1);
  assert.equal(intensityOf('baseball', { ph: 'pitch', inn: 3, runs: [4, 0] }), 1);
  assert.equal(intensityOf('baseball', { ph: 'pitch', inn: 3, runs: [2, 2] }), 2);
  assert.equal(intensityOf('baseball', { ph: 'pitch', derby: [[2, 1], [1, 2]] }), 1);
  assert.equal(intensityOf('baseball', { ph: 'pitch', derby: [[8, 1], [9, 2]] }), 2);

  const open = (frames) => Array.from({ length: frames * 2 }, () => 3); // two balls a frame, no strikes
  assert.equal(intensityOf('bowling', { ph: 'ready', rolls: [open(2), open(1)] }, 'full'), 0);
  assert.equal(intensityOf('bowling', { ph: 'ready', rolls: [open(8), open(7)] }, 'full'), 1);
  assert.equal(intensityOf('bowling', { ph: 'ready', rolls: [open(9), open(8)] }, 'full'), 2);
  assert.equal(intensityOf('bowling', { ph: 'ready', rolls: [Array(9).fill(10)] }, 'full'), 2); // strikes reach the last frame sooner
  assert.equal(intensityOf('bowling', { ph: 'ready', rolls: [open(4)] }, 'quick'), 2);
  assert.equal(intensityOf('bowling', { ph: 'ready', rolls: [open(2)] }, 'quick'), 0);
  assert.equal(intensityOf('bowling', { ph: 'over', rolls: [] }, 'full'), 2);
});

test('the other sports peak in their final round, late in a round, or at the end', () => {
  assert.equal(intensityOf('basketball', { ph: 'play', left: 60, score: [6, 0] }, 'racks'), 0);
  assert.equal(intensityOf('basketball', { ph: 'play', left: 25, score: [12, 2] }, 'racks'), 1);
  assert.equal(intensityOf('basketball', { ph: 'play', left: 9, score: [18, 2] }, 'racks'), 2);
  assert.equal(intensityOf('basketball', { ph: 'play', left: null, score: [4, 0] }, 'one'), 0);
  assert.equal(intensityOf('basketball', { ph: 'play', left: null, score: [10, 9] }, 'two'), 1);
  assert.equal(intensityOf('basketball', { ph: 'play', left: null, score: [19, 9] }, 'one'), 2);
  assert.equal(intensityOf('darts', { ph: 'ready', round: 1, score: [0, 0], on: [1, 1] }, 'high'), 0);
  assert.equal(intensityOf('darts', { ph: 'ready', round: 5, score: [40, 90], on: [1, 1] }, 'high'), 2);
  assert.equal(intensityOf('boxing', { ph: 'fight', bout: 0, left: 20, score: [0, 0] }), 0);
  assert.equal(intensityOf('boxing', { ph: 'fight', bout: 0, left: 6, score: [4, 8] }), 2);
  assert.equal(intensityOf('boxing', { ph: 'fight', bout: 2, left: 20, score: [4, 8] }), 2);
  assert.equal(intensityOf('sword', { ph: 'fight', wave: 0, waves: 4, left: 30, score: [0] }), 0);
  assert.equal(intensityOf('sword', { ph: 'fight', wave: 3, waves: 4, left: 30, score: [0] }), 2);
  assert.equal(intensityOf('archery', { ph: 'ready', stage: 0, shot: [1, 1], score: [5, 3] }, 'six'), 0);
  assert.equal(intensityOf('archery', { ph: 'ready', stage: 0, shot: [5, 4], score: [30, 20] }, 'six'), 2);
  assert.equal(intensityOf('boxing', null), 0);
});

test('the music is loud, louder when dramatic, ducked in replays and silent when muted', () => {
  const normal = mixFor({ track: 'boxing', intensity: 0 });
  const building = mixFor({ track: 'boxing', intensity: 1 });
  const peak = mixFor({ track: 'boxing', intensity: 2 });
  assert.ok(normal.venue >= 0.6, 'front and center');
  assert.ok(normal.venue > mixFor({ lobby: true }).lobby, 'louder than the lobby tune');
  assert.ok(building.venue > normal.venue && peak.venue > building.venue);
  assert.deepEqual(LEVELS, [...LEVELS].sort((a, b) => a - b));
  const replay = mixFor({ track: 'boxing', intensity: 2, replay: true });
  assert.ok(replay.venue > 0 && replay.venue < normal.venue);
  for (const opts of [{ lobby: true }, { track: 'golf', intensity: 2 }, { track: 'golf', replay: true }]) {
    assert.deepEqual(mixFor({ ...opts, muted: true }), { lobby: 0, venue: 0 });
  }
  assert.deepEqual(mixFor({ lobby: true, track: 'golf' }), { lobby: 0.36, venue: 0 });
  assert.equal(mixFor({ track: null }).venue, 0);
});

test('every tune fits its bars, stays in reach, has its own melody and is lively enough', () => {
  const seen = new Set();
  for (const [id, t] of Object.entries(TRACKS)) {
    assert.ok(t.bpm >= 104, `${id} ${t.bpm}`);
    for (const [b, note, beats] of t.melody) { assert.ok(b >= 0 && b + beats <= t.bars * 4 + 1e-9, `${id} ${b}`); assert.ok(note >= 57 && note <= 90, `${id} ${note}`); }
    const moves = t.melody.slice(0, 12).map((m, i, all) => (i ? `${m[1] - all[i - 1][1]}/${m[0] - all[i - 1][0]}` : '')).join(); assert.ok(!seen.has(moves), id); seen.add(moves);
  }
  assert.deepEqual(tune([60, 62], '0 - . 1'), [[0, 60, 1], [1.5, 62, 0.5]]);
});
