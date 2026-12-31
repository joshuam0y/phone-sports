// Where the phone points in the games that aim: the middle is the one that was lined up, and it never moves by itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import { OrientationPointer } from '../js/pointer.js';
import { createDetector } from '../js/motion-more.js';
import { HOLD_PICTURES, pictureFor } from '../js/hold-picture.js';

const REMOTE = { alpha: 40, beta: 10, gamma: 0 };
const lined = (() => { const p = new OrientationPointer(); p.centre(REMOTE); return p.lined; })();
const run = (p, o, s) => { for (let i = 0; i < s * 60; i++) p.update(o, 1 / 60); };
const ready = () => { const p = new OrientationPointer(); p.adopt(lined, REMOTE); return p; };

test('angle: holding still at the edge does not move the middle once the phone is lined up', () => {
  const p = ready(); run(p, { ...REMOTE, alpha: 40 - 24 }, 8); assert.ok(p.x > 0.9); assert.equal(p.recentred + p.lost, 0);
  run(p, REMOTE, 1); assert.ok(Math.abs(p.x) < 0.02 && Math.abs(p.y) < 0.02);
  run(p, { ...REMOTE, alpha: 40 - 60 }, 6); assert.equal(p.lost, 2, 'far beside the screen: the phone can offer to line up'); run(p, REMOTE, 1); assert.ok(Math.abs(p.x) < 0.02);
  const free = new OrientationPointer(); free.centre(REMOTE); run(free, { ...REMOTE, alpha: 16 }, 4); assert.ok(Math.abs(free.x) < 0.05, 'never lined up: the middle comes, as before');
});

test('angle: lined up like a remote, then held upright: the back of the phone points, left is left, and it goes back', () => {
  const p = ready(), up = (alpha, beta) => ({ alpha, beta, gamma: 0 });
  for (let b = 10; b < 80; b += 2) p.update(up(40, b), 1 / 60);
  run(p, up(40, 80), 1); assert.ok(Math.abs(p.x) < 0.02 && Math.abs(p.y) < 0.02, `${p.x} ${p.y}`);
  run(p, up(28, 80), 1); assert.ok(p.x > 0.4 && p.x < 0.55, `right ${p.x}`); run(p, up(52, 80), 1); assert.ok(p.x < -0.4);
  run(p, up(40, 90), 1); assert.ok(p.y > 0.3, `up ${p.y}`); run(p, up(40, 70), 1); assert.ok(p.y < -0.3);
  run(p, REMOTE, 1.5); assert.ok(Math.abs(p.x) < 0.02 && Math.abs(p.y) < 0.02); run(p, { ...REMOTE, beta: 22 }, 1); assert.ok(p.y > 0.4);
  const side = ready(); run(side, { alpha: 130, beta: 0, gamma: -90 }, 1); assert.ok(Math.abs(side.x) <= 1 && Number.isFinite(side.y));
});

const hold = (kind, use = lined) => {
  const d = createDetector({ kind }); d.lined = use; let t = 1000, was = REMOTE;
  const at = (o, ms) => { const from = was, n = Math.round(ms / 16); for (let i = 1; i <= n; i++) { t += 16; const k = i / n, now = { alpha: from.alpha + (o.alpha - from.alpha) * k, beta: from.beta + (o.beta - from.beta) * k, gamma: 0 }, b = now.beta * Math.PI / 180; d.push({ t, rx: (o.beta - from.beta) / ms * 1000, ry: 0, rz: (o.alpha - from.alpha) / ms * 1000, gx: 0, gy: -9.81 * Math.sin(b), gz: -9.81 * Math.cos(b), orientation: now }); } was = o; };
  return { d, at };
};
test('angle: darts and the bow: looking down at the button first does not move the middle; the ring is where the phone points', () => {
  for (const kind of ['dart', 'bow']) {
    const { d, at } = hold(kind); at({ alpha: 40, beta: 48, gamma: 0 }, 900); d.holdStart(); at({ alpha: 40, beta: 48, gamma: 0 }, 300); assert.equal(d.aim.y, 1);
    at(REMOTE, 900); at(REMOTE, 1200); assert.ok(Math.abs(d.aim.x) < 0.02 && Math.abs(d.aim.y) < 0.02, `${kind} ${JSON.stringify(d.aim)}`);
    at({ alpha: 35, beta: 15, gamma: 0 }, 300); at({ alpha: 35, beta: 15, gamma: 0 }, 300); assert.ok(d.aim.x > 0.25 && d.aim.y > 0.25, 'right is right, up is up');
    const turned = hold(kind); turned.at({ alpha: 140, beta: 10, gamma: 0 }, 900); turned.d.holdStart(); turned.at({ alpha: 140, beta: 10, gamma: 0 }, 1200); assert.ok(Math.abs(turned.d.aim.x) < 0.02, 'turned round since: the middle is where the hold began');
  }
});

test('angle: a pitcher lines up like a remote and holds it upright: the ring starts in the middle and follows the hand', () => {
  const { d, at } = hold('throw'); d.expect('centre/1'); at(REMOTE, 300); at({ alpha: 40, beta: 80, gamma: 0 }, 700); at({ alpha: 40, beta: 80, gamma: 0 }, 1200);
  assert.ok(Math.abs(d.point.x) < 0.05 && Math.abs(d.point.y) < 0.05, JSON.stringify(d.point));
  at({ alpha: 30, beta: 86, gamma: 0 }, 400); at({ alpha: 30, beta: 86, gamma: 0 }, 1000); assert.ok(d.point.x > 0.3 && d.point.y > 0.15, JSON.stringify(d.point));
});

test('angle: every game that aims has a drawing of how to hold the phone', () => {
  for (const kind of ['dart', 'bow', 'hunt', 'throw', 'rod', 'disc']) assert.match(HOLD_PICTURES[pictureFor(kind)], /^<svg/); assert.equal(pictureFor('golf'), null);
});

test('the phone loads every style sheet it was given', async () => {
  const { readFileSync } = await import('node:fs'), html = readFileSync(new URL('../phone.html', import.meta.url), 'utf8');
  for (const name of ['phone', 'arcade', 'pad', 'vote', 'menu', 'pictures', 'join']) assert.match(html, new RegExp(`href="css/${name}\\.css`), name);
});
