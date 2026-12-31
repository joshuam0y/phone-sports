import test from 'node:test';
import assert from 'node:assert/strict';
import { CLAPS, EMOTES, KNOWN, MOVE_GROUPS, POSES, isPair } from '../js/moves.js';
import { cleanPeople, createPlaza } from '../js/plaza.js';

const setup = (names) => { const p = createPlaza(['tennis', 'golf']); p.setMembers(names); let now = 0; const run = (s, each = () => {}) => { for (let i = 0; i < s * 60; i++) { each(now); p.update(1 / 60, now); now += 1000 / 60; } }; run(1); return { p, run, now: () => now }; };
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('a few moves at a time, every one can be drawn, and no arm is longer than an arm', () => {
  for (const g of MOVE_GROUPS) assert.ok(g.moves.length <= 6, g.name);
  for (const id of KNOWN) {
    if (id === 'wave' || id === 'cheer') continue; // these two are older than the list of poses
    let last = null;
    for (let t = 0; t < 8; t += 1 / 60) {
      const q = POSES[id](t); assert.equal(q.hands.length, 2); assert.equal(q.legs.length, 2);
      q.hands.forEach((h, i) => { assert.ok(h.every(Number.isFinite), id); assert.ok(Math.hypot(h[0] - (i ? 0.35 : -0.35), h[1] - 1.27, h[2]) < 0.98, `${id} at ${t.toFixed(2)}: ${h}`); });
      assert.ok(Math.abs(q.x ?? 0) <= 0.36 && Math.abs(q.y ?? 0) <= 0.61, id);
      if (last && id !== 'toy' && id !== 'stomp') q.hands.forEach((h, i) => assert.ok(Math.hypot(...h.map((v, k) => v - last.hands[i][k])) < 0.4, `${id} jumps at ${t.toFixed(2)}`));
      last = q;
    }
  }
});

test('the hands of a high five meet between the two', () => {
  const gap = EMOTES.find((e) => e.id === 'highfive').gap;
  for (const t of CLAPS) { const a = POSES['highfive-a'](t).hands[0], b = POSES['highfive-b'](t).hands[0]; assert.ok(Math.abs(a[2] + b[2] - gap) < 0.12); assert.ok(Math.abs(a[1] - b[1]) < 0.05); }
});

test('one asks, the other answers with one tap: they walk together, face each other and both stop', () => {
  for (const id of ['highfive', 'duo', 'hug']) {
    const { p, run, now } = setup(['a', 'b', 'c']); assert.ok(far(p.person('a'), p.person('b')) > 2);
    p.emote('a', id, now()); run(0.5); assert.deepEqual(p.asks('b'), { id: 'a', move: id }); assert.equal(p.asks('a'), null);
    assert.equal(p.emote('b', 'join', now()), true); run(2.5);
    const a = p.person('a'), b = p.person('b'); assert.ok(isPair(a.emote) && isPair(b.emote) && a.emote !== b.emote, `${id}: ${a.emote} ${b.emote}`);
    assert.ok(Math.abs(far(a, b) - EMOTES.find((e) => e.id === id).gap) < 0.05); assert.ok(Math.abs(Math.abs(a.face - b.face) - Math.PI) < 0.01); assert.equal(p.asks('c'), null);
    const snap = JSON.parse(JSON.stringify(p.snapshot((q) => `p${'abc'.indexOf(q)}`))); assert.deepEqual(cleanPeople(snap), snap); // friends' computers get the same
    run(8); assert.equal(p.person('a').emote, null); assert.equal(p.person('b').emote, null);
  }
});

test('coming close is an answer too, and so is wanting the same', () => {
  const { p, run, now } = setup(['a', 'b']); p.emote('a', 'highfive', now()); run(0.5);
  run(1.2, (t) => { const a = p.person('a'), b = p.person('b'), d = far(a, b); if (!b.emote) p.move('b', (a.x - b.x) / d, -(a.z - b.z) / d, t); });
  assert.ok(isPair(p.person('b').emote)); run(5); assert.equal(p.person('b').emote, null);
  const two = setup(['a', 'b']); two.p.emote('a', 'duo', two.now()); two.run(0.6); two.p.emote('b', 'duo', two.now()); two.run(2.5); assert.ok(isPair(two.p.person('a').emote));
});

test('nobody is held: walking off, leaving and waiting in vain all end it', () => {
  const pair = () => { const q = setup(['a', 'b']); q.p.emote('a', 'duo', q.now()); q.run(0.5); q.p.emote('b', 'join', q.now()); q.run(2); assert.ok(isPair(q.p.person('a').emote)); return q; };
  const walk = pair(); walk.run(0.3, (t) => walk.p.move('b', 1, 0, t)); assert.equal(walk.p.person('a').emote, null); assert.equal(walk.p.person('b').emote, null);
  const left = pair(); left.p.setMembers(['a']); left.run(0.2); assert.equal(left.p.person('a').emote, null);
  const alone = setup(['a']); alone.p.emote('a', 'hug', alone.now()); alone.run(15); assert.equal(alone.p.person('a').emote, null);
  assert.equal(alone.p.emote('a', 'join', alone.now()), false); assert.equal(alone.p.emote('a', 'duo-a', alone.now()), false);
});

test('every move has a picture on the phone', async () => {
  const { movePicture } = await import('../js/move-picture.js');
  for (const e of EMOTES) for (const t of [0, 0.7, 2, 9]) { const s = movePicture(e.id, t); assert.ok(s.length > 300 && !/NaN|undefined|Infinity/.test(s), e.id); }
  assert.equal(movePicture('constructor', 1), '');
});
