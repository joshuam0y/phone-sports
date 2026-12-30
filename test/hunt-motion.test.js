import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { HOLD } from '../js/catalog.js';
import { createDetector } from '../js/motion-more.js';

/** A phone held like a TV remote, tipped back by 'start' degrees. Positive pitch turns the top up. */
function phone(kind = 'hunt', start = 45) {
  const d = createDetector({ kind });
  let t = 1000, angle = start * Math.PI / 180;
  const shots = [];
  function sample(rx = 0, rz = 0, lift = 0) {
    t += 1000 / 60;
    angle += rx * Math.PI / 180 / 60;
    const up = [0, Math.sin(angle), Math.cos(angle)];
    const g = up.map((v) => -v * (9.81 + lift));
    // Turning about the screen's normal also turns the sight sideways.
    const e = d.push({ t, rx, ry: 0, rz, gx: g[0], gy: g[1], gz: g[2] });
    if (e) shots.push(e);
  }
  const wait = (ms = 500) => { for (let i = 0; i < Math.round(ms * 60 / 1000); i++) sample(); };
  const turn = (degrees, ms, back = false) => {
    const n = Math.round(ms * 60 / 1000);
    for (let i = 0; i < n; i++) {
      const v = Math.PI * degrees / (2 * ms / 1000) * Math.sin(Math.PI * (i + 0.5) / n);
      if (back) sample(0, v); else sample(v);
    }
  };
  wait(800);
  return { d, shots, sample, wait, turn };
}

const near = (a, b, tol = 0.06) => assert.ok(Math.abs(a.x - b.x) <= tol && Math.abs(a.y - b.y) <= tol, JSON.stringify({ shot: a, aim: b }));

test('hunting: a small quick flick up fires once, where the sight was before the flick', () => {
  for (const start of [0, 45, 80]) for (const [degrees, ms] of [[8, 130], [14, 150], [22, 180], [30, 220]]) {
    const p = phone('hunt', start);
    p.turn(6, 600, true); p.wait(500);
    const aim = { ...p.d.point };
    p.turn(degrees, ms);
    assert.equal(p.shots.length, 1, JSON.stringify({ start, degrees, ms, shots: p.shots }));
    assert.equal(p.shots[0].t, 'hunt');
    near(p.shots[0], aim);
    p.turn(-degrees, ms + 80); p.wait(600);
    assert.equal(p.shots.length, 1, 'coming back down fired again');
    near(p.d.point, aim, 0.12);
  }
});

test('hunting: a quick lift of the hand also fires, and separate flicks fire separately', () => {
  const p = phone();
  const aim = { ...p.d.point };
  for (const lift of [5, 7, 6, 4, 0, -5, -6, -3]) p.sample(0, 0, lift);
  p.wait(700);
  assert.equal(p.shots.length, 1);
  near(p.shots[0], aim);
  for (let i = 0; i < 2; i++) { p.turn(15, 150); p.turn(-15, 220); p.wait(600); }
  assert.equal(p.shots.length, 3);
});

test('hunting: a little dip before the flick still fires at the original aim', () => {
  const p = phone();
  p.turn(-6, 600); p.wait(600);
  const aim = { ...p.d.point };
  p.turn(-4, 120); p.turn(20, 180); p.wait(300);
  assert.equal(p.shots.length, 1);
  near(p.shots[0], aim, 0.1);
});

test('hunting: aiming slowly, trembling and turning sideways do not fire', () => {
  const p = phone();
  p.wait(1000);
  for (let i = 0; i < 120; i++) p.sample(Math.sin(i * 1.7) * 12, Math.cos(i * 1.3) * 12);
  assert.equal(p.shots.length, 0);
  p.turn(12, 800); p.wait(200);
  p.turn(-12, 800); p.wait(200);
  p.turn(6, 350); p.wait(200);
  const flat = phone('hunt', 0);
  flat.turn(20, 200, true); flat.wait(300);
  assert.equal(p.shots.length, 0, JSON.stringify(p.shots));
  assert.equal(flat.shots.length, 0, 'turning sideways');
  const down = phone();
  down.turn(-18, 160); down.wait(500);
  assert.equal(down.shots.length, 0, 'a flick down');
});

test('hunting: flicks fire only in hunting; with a thumb on the glass only the thumb fires, where the sight was before the tap', () => {
  const pin = phone('point');
  pin.turn(20, 150); pin.wait(300);
  assert.equal(pin.shots.length, 0);
  const p = phone('hunt'); p.d.tap = true;
  p.turn(6, 600, true); p.wait(500); const aim = { ...p.d.steady };
  near(aim, p.d.point); p.turn(14, 150); p.wait(300); assert.equal(p.shots.length, 0, 'no flick while the thumb shoots');
  const q = phone('hunt'); q.d.tap = true; q.wait(400); const held = { ...q.d.point };
  q.sample(120); q.sample(120); near(q.d.steady, held, 0.02); // the jolt of the tap does not move the shot
});

test('only hunting turns the whole phone into a fire button, and it says so in one line', () => {
  const pad = readFileSync(new URL('../js/phone-party.js', import.meta.url), 'utf8'), hunt = readFileSync(new URL('../js/sports/hunt.js', import.meta.url), 'utf8');
  assert.match(pad, /if \(!rate \|\| pad\.hidden\)/); assert.match(pad, /if \(!rate \|\| e\.target/); assert.match(hunt, /fire: p\.power === 0 \? 2 : 1/);
  for (const f of readdirSync(new URL('../js/sports/', import.meta.url))) if (f !== 'hunt.js') assert.doesNotMatch(readFileSync(new URL(`../js/sports/${f}`, import.meta.url), 'utf8'), /pad: \{[^}]*\bfire:/, f);
  assert.equal(HOLD.hunt, 'Point your phone at the screen. Tap it to shoot.');
});

test('pitching: the throw is the old one, and it goes where the phone rested before the arm went back', async () => {
  const { createDetector } = await import('../js/motion-more.js'), { MotionDetector } = await import('../js/motion.js');
  const wave = (n, peak) => Array.from({ length: n }, (_, i) => peak * Math.sin(Math.PI * (i + 0.5) / n)), idle = [0, 0, 0];
  const play = (turn) => {
    const pitch = createDetector({ kind: 'throw', handed: 'right' }), old = new MotionDetector({ kind: 'throw', handed: 'right' }), out = [], was = []; let t = 0, alpha = 0, beta = 80, rested = null;
    const go = (rx, ry) => { t += 1000 / 60; beta += rx / 60; alpha += ry / 60; const b = beta * Math.PI / 180, s = { t, rx, ry, rz: 0, gx: 0, gy: -9.81 * Math.sin(b), gz: -9.81 * Math.cos(b) }; const e = pitch.push({ ...s, orientation: { alpha, beta, gamma: 0 } }), o = old.push(s); if (e) out.push(e); if (o) was.push(o); };
    for (let i = 0; i < 30; i++) go(...idle); pitch.expect('centre/1'); for (const v of wave(24, turn)) go(0, v); for (let i = 0; i < 40; i++) go(...idle);
    rested = pitch.point; for (const v of wave(20, 300)) go(v, 0); for (let i = 0; i < 6; i++) go(...idle); for (const v of wave(16, -800)) go(v, 0); for (let i = 0; i < 30; i++) go(...idle);
    return { out, was, rested };
  };
  for (const turn of [0, 45, -45]) {
    const { out, was, rested } = play(turn); assert.equal(out.length, 1); assert.equal(was.length, 1);
    assert.equal(out[0].power, was[0].power); assert.equal(out[0].spin, was[0].spin);
    assert.ok(Math.abs(out[0].x - rested.x) < 0.08 && Math.abs(out[0].y - rested.y) < 0.12, `${JSON.stringify(out[0])} ${JSON.stringify(rested)}`);
    if (turn) assert.ok(Math.sign(out[0].x) === -Math.sign(turn) && Math.abs(out[0].x) > 0.2, `turned ${turn}: ${out[0].x}`);
  }
});
test('the big screen accepts an aim and a spot from a pitcher', async () => {
  const { cleanInput } = await import('../js/arcade.js');
  assert.deepEqual(cleanInput({ t: 'throw', power: 0.7, spin: 0, x: 5, y: -0.2 }, ['bat', 'throw']), { t: 'throw', power: 0.7, spin: 0, x: 1, y: -0.2 });
  assert.deepEqual(cleanInput({ t: 'throw', power: 0.7, spin: 0 }, ['bat', 'throw']), { t: 'throw', power: 0.7, spin: 0 });
  assert.equal(cleanInput({ t: 'aim', on: true, x: 0.2, y: 0.1 }, ['bat', 'throw']).x, 0.2);
});
