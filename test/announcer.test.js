import test from 'node:test';
import assert from 'node:assert/strict';
import { CLIPS, LINES, createAnnouncer, endLine, golfLine, lineFor, quietFor } from '../js/announcer.js';

/** A voice that needs two seconds for each line, and a clock turned by hand. */
function stage() {
  const s = { t: 100, said: [], stopped: 0, ducked: false, may: true, jobs: [] };
  s.a = createAnnouncer({ say: (id, words, done) => { s.said.push(id); const stop = s.later(done, 2); return () => { s.stopped++; stop(); }; }, duck: (on) => { s.ducked = on; }, may: () => s.may, now: () => s.t, later: (fn, d) => s.later(fn, d) });
  s.later = (fn, d) => { const j = { at: s.t + d, fn }; s.jobs.push(j); return () => { s.jobs = s.jobs.filter((q) => q !== j); }; };
  s.run = (d) => { const end = s.t + d; for (;;) { const j = s.jobs.filter((q) => q.at <= end).sort((a, b) => a.at - b.at)[0]; if (!j) break; s.jobs = s.jobs.filter((q) => q !== j); s.t = Math.max(s.t, j.at); j.fn(); } s.t = end; };
  return s;
}

test('announcer: one line at a time, the music makes room and comes back', () => {
  const s = stage(); s.a.announce('strike'); s.run(0.5); assert.deepEqual(s.said, ['strike']); assert.ok(s.ducked);
  assert.equal(s.a.announce('spare'), false); s.run(3); assert.deepEqual(s.said, ['strike']); assert.equal(s.ducked, false);
});
test('announcer: the result waits for the line before it, something bigger does not', () => {
  const s = stage(); s.a.announce('ko'); s.run(0.5); s.a.announce('winner'); s.run(5); assert.deepEqual(s.said, ['ko', 'winner']);
  const b = stage(); b.a.announce('goal'); b.run(0.5); b.a.announce('last'); b.run(1); assert.deepEqual(b.said, ['goal', 'last']); assert.equal(b.stopped, 1);
});
test('announcer: silent at a start and at the moment to jump', () => {
  const s = stage(); s.a.announce('set'); s.run(0.1); s.a.hush(quietFor('gun')); assert.equal(s.stopped, 1); assert.equal(s.ducked, false);
  assert.equal(s.a.announce('best'), false); s.run(2); assert.equal(s.a.announce('best'), true);
  for (const k of ['gun', 'now', 'go', 'count', 'steady']) assert.ok(quietFor(k) > 1, k); assert.equal(quietFor('hit'), 0);
});
test('announcer: off is off, and nothing is said without sound or while friends talk', () => {
  const s = stage(); s.a.set(false); assert.equal(s.a.announce('homer'), false); s.a.set(true); s.may = false; assert.equal(s.a.announce('homer'), false); s.run(3); assert.deepEqual(s.said, []);
});
test('announcer: the same line does not come again and again', () => {
  const s = stage(); s.a.announce('dunk'); s.run(5); assert.equal(s.a.announce('dunk'), false); s.run(30); assert.equal(s.a.announce('dunk'), true);
});
test('announcer: only big moments have a line, and every line exists', () => {
  assert.equal(lineFor('bowling', 'strike', 'STRIKE!'), 'strike'); assert.equal(lineFor('bowling', 'strike', 'Turkey!'), 'turkey'); assert.equal(lineFor('bowling', 'pins', '7 pins'), null);
  assert.equal(lineFor('boxing', 'ko'), 'ko'); assert.equal(lineFor('track', 'marks'), 'marks'); assert.equal(lineFor('track', 'feel'), null); assert.equal(lineFor('nothing', 'toString'), null);
  assert.equal(golfLine('Hole in one!'), 'ace'); assert.equal(golfLine('Par'), null);
  const row = (winner) => ({ name: 'A', winner });
  assert.equal(endLine({ title: 'A wins!', rows: [row(true), row(false)] }, true, 2), 'winner'); assert.equal(endLine({ title: 'It’s a tie!', rows: [row(true), row(true)] }, true, 2), 'tie');
  assert.equal(endLine({ title: 'A wins!', rows: [row(true)] }, false, 2), 'well'); assert.equal(endLine({ title: 'New best: 40', rows: [row(true)] }, true, 1), 'best');
  for (const [id, [words]] of Object.entries(LINES)) assert.ok(words.length < 30 && !words.includes('—'), id); for (const id of CLIPS) assert.ok(LINES[id], id);
});
