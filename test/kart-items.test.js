// The newer kart items: fishing line, flamingo ride, duck guards and bubble gum.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createKarts, ITEMS, THING, FUN, DRIVE, ROD, RIDE, DUCKS, GUM, BUBBLE, STORM } from '../js/sports/kart-core.js';
import { ART } from '../js/sports/kart-items.js';

const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Player ${i + 1}`, color: '#123456', avatar: {} }));
function racing(n = 2, more = {}) {
  const g = createKarts({ mode: 'park', players: people(n), random: seeded(3), ...more });
  for (const p of g.players) g.input(p.id, { t: 'button', id: 'done' });
  while (g.phase !== 'race' || g.clock < 3) g.update(1 / 30);
  g.things.length = 0; for (const k of g.karts) Object.assign(k, { item: 0, shield: 0, big: 0, safe: 0, spin: 0, boost: 0, wait: 99, rod: 0, ride: 0, ducks: 0, gum: 0 });
  return g;
}
const use = (g, i, item) => { g.karts[i].item = item; g.input(`p${i}`, { t: 'button', id: 'item' }); };
const puddle = (g, k, kind) => { g.things.push({ id: 900, owner: 7, age: 3, kind, s: k.s, off: k.off, r: 1.5 }); g.update(1 / 60); };

test('every item has a name and a picture for the button', () => {
  assert.equal(ITEMS.length, 11); assert.equal(ART.length, ITEMS.length);
  for (const [i, it] of ITEMS.entries()) if (i) { assert.ok(it.name && ART[i].includes('<')); assert.ok(it.name.length < 16); }
  assert.equal(new Set(ITEMS.slice(1).map((i) => i.name)).size, 10);
});

test('duck guards: three hits are caught, the fourth is felt, and they swim away in the end', () => {
  const g = racing(), k = g.karts[0]; use(g, 0, DUCKS); assert.equal(k.ducks, 3);
  for (let i = 2; i >= 0; i--) { k.safe = 0; puddle(g, k, THING.jelly); assert.equal(k.ducks, i); assert.equal(k.spin, 0); }
  k.safe = 0; puddle(g, k, THING.jelly); assert.ok(k.spin > 0);
  k.spin = 0; use(g, 0, DUCKS); for (let t = 0; t < FUN.swim + 0.2; t += 1 / 30) g.update(1 / 30); assert.equal(k.ducks, 0);
});

test('bubble gum: whoever drives into it goes slowly for a moment, but never spins', () => {
  const g = racing(), k = g.karts[0], b = g.karts[1]; use(g, 1, GUM); assert.equal(g.things.at(-1).kind, THING.gum); g.things.length = 0;
  k.v = 24; puddle(g, k, THING.gum); assert.ok(k.gum > 0 && k.spin === 0 && g.things.length === 0);
  for (let i = 0; i < 40; i++) g.update(1 / 60); assert.ok(k.v < 17, `${k.v}`);
  for (let i = 0; i < 60; i++) g.update(1 / 60); assert.equal(k.gum, 0);
  b.safe = 0; b.shield = 5; puddle(g, b, THING.gum); assert.ok(b.gum === 0 && b.shield === 0, 'a bubble shield saves you');
});

test('flamingo ride: it steers for you, passes others, and nothing can hit you', () => {
  const g = racing(), k = g.karts[0]; g.input('p0', { t: 'steer', x: 1 }); use(g, 0, RIDE); const from = k.prog; let worst = 0;
  for (let t = 0; t < FUN.ride - 0.1; t += 1 / 60) { if (t > 1 && t < 1.1) puddle(g, k, THING.jelly); g.update(1 / 60); worst = Math.max(worst, Math.abs(k.off)); }
  assert.equal(k.spin, 0); assert.ok(worst < g.track.w, `off by ${worst}`); assert.ok(k.prog - from > DRIVE.top * FUN.ride * 1.05, `${k.prog - from}`);
  g.karts[1].item = STORM; g.update(0.3); assert.equal(k.ride, 0, 'then the person drives again');
});

test('fishing line: pulls you to the kart in front; with nobody near it is a boost', () => {
  const g = racing(), k = g.karts[0], q = g.karts.find((x) => x.place === k.place - 1) ?? g.karts.find((x) => x.place === 2);
  const at = g.track.spot(q.s - 30, 0); Object.assign(k, { x: at.x, y: at.y, z: at.z, dir: at.dir, s: g.track.mod(q.s - 30), off: 0, prog: q.prog - 30, v: q.v });
  for (const o of g.karts) if (o !== k && o !== q) o.prog += o.prog > q.prog - 30 && o.prog < q.prog ? 40 : 0;
  g.update(1 / 60); use(g, 0, ROD); assert.ok(k.rod > 0); assert.equal(g.frame().k[0][20], k.hook + 1); const t = g.karts[k.hook], before = t.prog - k.prog;
  for (let i = 0; i < 60 && k.rod > 0; i++) g.update(1 / 60); assert.ok(t.prog - k.prog < before - 3, `${before} became ${t.prog - k.prog}`);
  k.rod = 0; for (const o of g.karts) if (o !== k) o.prog = k.prog + 400; g.update(1 / 60); use(g, 0, ROD); assert.ok(k.rod === 0 && k.boost > 0.9);
});

test('who gets what: catching up is for the back, traps and ducks for the front', () => {
  const front = new Set(), back = new Set(), g = racing(1), k = g.karts[0], box = g.boxes[0];
  for (let i = 0; i < 500; i++) for (const [place, got] of [[1, front], [12, back]]) {
    const c = g.track.spot(box.s, box.off); Object.assign(k, { x: c.x, y: c.y, z: c.z, dir: c.dir, s: box.s, off: box.off, v: 0, item: 0, prog: place === 1 ? 700 : -300, ride: 0, spin: 0 }); g.things.length = 0; box.wait = 0; g.update(1 / 600); k.place = place; box.wait = 0; k.item = 0; g.update(1 / 600); if (k.item) got.add(k.item); k.done = 0;
  }
  for (const id of [RIDE, ROD, STORM]) { assert.ok(!front.has(id), `the leader never gets ${ITEMS[id].name}`); assert.ok(back.has(id), `the last one can get ${ITEMS[id].name}`); }
  for (const id of [DUCKS, GUM, BUBBLE]) assert.ok(front.has(id)); assert.ok(!back.has(GUM));
});

test('the phone gets the picture of what it holds, and a friend\'s screen sees the new items', () => {
  const g = racing(), k = g.karts[0]; Object.assign(k, { ducks: 2, swim: 5, gum: 1, ride: 1 }); g.things.push({ id: 5, owner: 1, age: 1, kind: THING.gum, s: 300, off: 0, r: 1.4 }); g.update(1 / 60);
  const f = JSON.parse(JSON.stringify(g.frame())); assert.deepEqual(f.k[0].slice(17, 21), [2, 1, 1, 0]); assert.ok(f.things.some((t) => t[1] === THING.gum));
});
