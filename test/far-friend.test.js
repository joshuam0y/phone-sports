// A friend at a computer in another city: what they see, how late, and whether their swings count (made-up line, see far-net.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { delta, apply, trim, createFrames, createFrameReader } from '../js/frames.js';
import { Playout, playout } from '../js/playout.js';
import { Mirror } from '../js/sports/baseball-kit.js';
import { rng } from '../js/scene-util.js';
import { LINES, watchFar, createLine } from './far-net.js';
import { swings } from './far-swings.js';

const copy = (v) => JSON.parse(JSON.stringify(v));

test('the difference between two pictures gives the second one again', () => {
  const r = rng(5), some = (d) => { const k = Math.floor(r() * (d > 2 ? 4 : 6)); return k === 0 ? null : k === 1 ? Math.round(r() * 5) : k === 2 ? r() * 9 : k === 3 ? 'abc'[Math.floor(r() * 3)] : k === 4 ? Array.from({ length: 1 + r() * 3 }, () => some(d + 1)) : Object.fromEntries(['a', 'b', 'c', 'd'].filter(() => r() < 0.7).map((n) => [n, some(d + 1)])); };
  for (let i = 0; i < 3000; i++) {
    const a = trim({ x: some(0), y: some(0), z: some(0) }), b = trim({ x: some(0), y: r() < 0.5 ? a.y : some(0), z: some(0) }), d = delta(a, b);
    assert.deepEqual(apply(copy(a), d === undefined ? undefined : copy(d)), b);
  }
  assert.equal(delta({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] }), undefined);
  assert.equal(({}).bad, undefined); apply({}, JSON.parse('{"__proto__":{"bad":1}}')); assert.equal(({}).bad, undefined);
});

test('every picture that is shown is exactly one the host made, also on a bad line, and small', () => {
  const made = new Map(), people = Array.from({ length: 8 }, (_, i) => ({ id: `p${i}`, name: `Player ${i}`, avatar: { skin: '#fff', hat: 'cap' } }));
  const snap = (t) => { const s = { game: { players: people, turn: Math.floor(t / 3000) }, arcade: { snap: { ball: t % 4000 < 2000 ? [t / 7, 1, 2] : null, ph: t % 5000 < 900 ? 'intro' : 'play', ...(t % 7000 > 3000 && { extra: { a: t % 9 } }) } } }; return s; };
  const random = rng(9), line = { delay: 90, jitter: 40, loss: 0.08 }, down = createLine(line, random), up = createLine(line, random);
  let now = 0, shown = 0, fast = 0, chars = 0;
  const host = createFrames({ sure: (m) => down.sure(JSON.stringify(m), now), fast: (x) => { fast++; chars += x.length; down.fast(x, now); return true; } }), far = createFrameReader({ say: (m) => up.sure(m, now) });
  far.hello();
  for (let i = 0; i < 3600; i++) {
    now = i * 1000 / 60;
    for (const m of up.arrived(now)) host.seen(m, now);
    const s = snap(now); if (host.push(s, now)) made.set(Math.round(now * 10) / 10, trim(s));
    for (const x of down.arrived(now)) {
      const w = far.take(JSON.parse(x), now); if (!w) continue;
      const { t, n, b, at, ...rest } = w; shown++; assert.deepEqual(rest, made.get(at), `at ${at}`);
    }
  }
  assert.ok(shown > 1400, `${shown}`); assert.ok(chars / fast < 400, `${chars / fast} characters`);
});

test('golf: a sound that is said once arrives exactly once', () => {
  const random = rng(4), line = { delay: 60, jitter: 60, loss: 0.1 }, down = createLine(line, random), up = createLine(line, random), heard = [];
  let now = 0, said = 0, wait = 0;
  const host = createFrames({ sure: (m) => down.sure(copy(m), now), fast: (x) => { down.fast(JSON.parse(x), now); return true; }, waiting: () => wait }), far = createFrameReader({ say: (m) => up.sure(m, now) });
  far.hello();
  for (let i = 0; i < 1800; i++) {
    now = i * 1000 / 60; wait = i % 200 < 12 ? 99999 : 0;
    for (const m of up.arrived(now)) host.seen(m, now);
    host.push({ ball: { x: i, events: i % 37 === 0 && i < 1700 ? [`e${said++}`] : [] } }, now);
    for (const m of down.arrived(now)) { const w = far.take(m, now); heard.push(...(w?.t === 'late' ? w.events : w?.ball.events ?? [])); }
  }
  assert.deepEqual(heard.sort(), Array.from({ length: said }, (_, i) => `e${i}`).sort());
});

test('an older page on either side still works', () => {
  const sent = [], host = createFrames({ sure: (m) => sent.push(copy(m)), fast: () => assert.fail('an older page does not listen there') });
  for (let i = 0; i < 60; i++) host.push({ t: 'snap', game: { players: [] }, i }, i * 17);
  assert.ok(sent.length > 15 && sent.every((m) => m.t === 'snap' && m.game.players), 'whole pictures, as before');
  assert.equal(host.late, 0);
  const far = createFrameReader(), old = { t: 'snap', game: { players: [] } };
  assert.equal(far.take(old, 5), old); // from an older host
  playout.reset();
  const m = new Mirror(['x'], []); m.push({ ph: 'a', x: 0 }); m.tick(0.05); m.push({ ph: 'a', x: 1 }); m.tick(0.02);
  assert.ok(m.now().x > 0 && m.now().x < 1, 'plays the last two as they come');
});

test('a picture too big for one message arrives in parts', () => {
  const far = createFrameReader(), got = []; let host;
  host = createFrames({ sure: (m) => { assert.ok(JSON.stringify(m).length < 16000); const w = far.take(copy(m), 0); if (w) got.push(w); } });
  host.seen({ t: 'seen', b: 0 }, 0); const big = Array.from({ length: 3000 }, (_, i) => `row ${i}`);
  host.push({ t: 'snap', big }, 10); assert.deepEqual(got[0]?.big, big);
});

test('a line that is full gets no more pictures, so nothing old piles up', () => {
  let sent = 0; const host = createFrames({ sure: () => sent++, waiting: () => 20000 });
  for (let i = 0; i < 60; i++) host.push({ t: 'snap' }, i * 17); assert.equal(sent, 0);
});

test('a friend in another city sees a smooth game that is hardly older than the way there', () => {
  for (const name of [40, 90, 150]) {
    const line = LINES[name], was = watchFar({ line, before: true }), is = watchFar({ line });
    assert.ok(is.age < was.age && is.age < line.delay + line.jitter + 85, `${name}: ${is.age} ms, was ${was.age}`);
    assert.ok(is.worst < was.worst * 0.75, `${name}: at worst ${is.worst}, was ${was.worst}`);
    assert.ok(is.stuck < 1 && is.wobble < 12, `${name}: stands still ${is.stuck}%, wobbles ${is.wobble} ms`);
    const off = is.late.map((l, i) => Math.abs(l - is.ages[i])).sort((a, b) => a - b);
    assert.ok(off[Math.floor(off.length * 0.95)] < 45, `${name}: the host knows how old it is, within ${off[Math.floor(off.length * 0.95)]}`);
  }
});

test('the clock waits longer when the line gets worse, and comes back', () => {
  const p = new Playout(), r = rng(2); let t = 0;
  const run = (seconds, jitter) => { for (let i = 0; i < seconds * 30; i++) { t += 33.3; p.hear(t, t + 50 + r() * jitter); p.tick(t + 60); } return p.behind; };
  const calm = run(6, 2), rough = run(6, 90), again = run(12, 2);
  assert.ok(calm < 60 && rough > calm + 30 && again < calm + 15, `${calm} ${rough} ${again}`);
});

test('good swings from another city count, in baseball and in tennis', () => {
  for (const sport of ['baseball', 'tennis']) for (const name of [40, 90, 150]) {
    const { hit, offMs } = swings({ sport, line: LINES[name], before: false, tries: 60 });
    assert.ok(parseInt(hit) >= 95 && offMs < 45, `${sport} ${name}: ${hit}, ${offMs} ms off`);
  }
});
