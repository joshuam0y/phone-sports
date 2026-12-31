import test from 'node:test';
import { SPLASH } from '../js/playground.js';
import assert from 'node:assert/strict';
import { EMOTES, FOUNTAIN, PARK, cleanPeople, createPlaza, layout } from '../js/plaza.js';
import { CATALOG } from '../js/catalog.js';

const ids = CATALOG.map((s) => s.id);
function run(p, seconds, each = () => {}, from = 0) { const bumps = []; for (let i = 0; i < seconds * 60; i++) { const now = from + i * 1000 / 60; each(now); bumps.push(...p.update(1 / 60, now)); } return bumps; }

test('every number of sports fits: apart from each other, inside the park, off the fountain', () => {
  for (let n = 1; n <= 14; n++) {
    const list = layout(n);
    assert.equal(list.length, n);
    list.forEach((a, i) => {
      assert.ok(Math.hypot(a.x / PARK.rx, a.z / PARK.rz) < 0.95);
      assert.ok(Math.hypot(a.x, a.z) > FOUNTAIN + 1.5);
      for (const b of list.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > (n <= 12 ? 3.6 : 3), `${n} sports: ${Math.hypot(a.x - b.x, a.z - b.z)}`);
    });
  }
});

test('nobody leaves the park or stands in the fountain, whatever the stick does', () => {
  for (let a = 0; a < 12; a++) {
    const p = createPlaza(ids), who = ['a', 'b', 'c', 'd'];
    p.setMembers(who);
    run(p, 8, (now) => {
      who.forEach((id, i) => p.move(id, Math.cos(a / 12 * 6.283 + i + now / 3000) * 9, Math.sin(a / 12 * 6.283 + i + now / 3000) * 9, now));
      if (now % 900 < 17) p.jump('a');
      for (const id of who) { const s = p.person(id); assert.ok(Math.hypot(s.x / PARK.rx, s.z / PARK.rz) <= 1.001 && Math.hypot(s.x - SPLASH.x, s.z - SPLASH.z) > FOUNTAIN, JSON.stringify(s)); }
    });
  }
});

test('up on the stick walks away from the camera, right goes right', () => {
  const p = createPlaza(ids); p.setMembers(['a']); run(p, 1);
  const before = p.person('a');
  run(p, 0.5, (now) => p.move('a', 1, 0, now), 1000);
  assert.ok(p.person('a').x > before.x + 1);
  const mid = p.person('a');
  run(p, 0.5, (now) => p.move('a', 0, 1, now), 2000);
  assert.ok(p.person('a').z < mid.z - 1);
});

test('every spot can be walked to, and counts only after standing there a moment', () => {
  const p = createPlaza(ids); p.setMembers(['a']); let now = 0;
  for (const s of p.spots) {
    let steps = 0;
    while (p.near('a') !== s.id && steps++ < 1200) {
      const me = p.person('a');
      // round the fountain when it is in the way
      let dx = s.x - me.x, dz = s.z - me.z; const d = Math.hypot(dx, dz), r = Math.hypot(me.x, me.z);
      const k = d < 1 ? d : 1;
      dx = dx / (d || 1) * k; dz = dz / (d || 1) * k;
      if (r < 4.4 && dx * me.x + dz * me.z < 0) { [dx, dz] = [-me.z / r + me.x / r * 0.4, me.x / r + me.z / r * 0.4]; }
      p.move('a', dx, -dz, now); p.update(1 / 60, now); now += 1000 / 60;
      if (p.person('a') && Math.hypot(s.x - p.person('a').x, s.z - p.person('a').z) > 1.8) assert.notEqual(p.near('a'), s.id);
    }
    assert.equal(p.near('a'), s.id);
  }
});

test('people bump and are pushed apart', () => {
  const p = createPlaza(ids); p.setMembers(['a', 'b']); run(p, 1);
  const bumps = run(p, 3, (now) => { p.move('a', 1, 0, now); p.move('b', -1, 0, now); }, 1000);
  assert.ok(bumps.length > 0);
  const a = p.person('a'), b = p.person('b');
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.7);
});

test('emotes: only known ones, they end, walking and jumping stop them', () => {
  const p = createPlaza(ids); p.setMembers(['a']); run(p, 1);
  for (const bad of ['fly', '__proto__', null, 7, undefined]) assert.equal(p.emote('a', bad, 1000), false);
  assert.equal(p.emote('nobody', 'wave', 1000), false);
  assert.equal(p.emote('a', 'wave', 1000), true);
  run(p, 1, undefined, 1000); assert.equal(p.person('a').emote, 'wave');
  run(p, 2, undefined, 2000); assert.equal(p.person('a').emote, null);
  p.emote('a', 'sit', 5000); run(p, 60, undefined, 5000); assert.equal(p.person('a').emote, 'sit');
  run(p, 0.1, (now) => p.move('a', 1, 0, now), 66000); assert.equal(p.person('a').emote, null);
  p.emote('a', 'dance', 70000); p.jump('a'); assert.equal(p.person('a').emote, null);
  assert.equal(new Set(EMOTES.map((e) => e.id)).size, EMOTES.length);
});

test('bad input changes nothing; places are kept between games', () => {
  const p = createPlaza(ids); p.setMembers(['a', 'b']); run(p, 1);
  for (const bad of [NaN, Infinity, 'x', null, {}, undefined]) p.move('a', bad, bad, 1000);
  p.move('nobody', 1, 1, 0); p.jump('nobody');
  run(p, 1, undefined, 1000);
  const before = p.person('a');
  assert.ok(Number.isFinite(before.x));
  p.setMembers(['a']); assert.deepEqual(p.person('a'), before); assert.equal(p.person('b'), null);
});

test('people from another screen are cleaned', () => {
  assert.deepEqual(cleanPeople({ p0: { x: 1e9, z: NaN, h: -4, face: 'x', speed: 7, emote: '<b>' } }), { p0: { x: PARK.rx, z: 0, h: 0, air: false, face: null, speed: 1, emote: null } });
  assert.deepEqual(cleanPeople({ evil: { x: 1 }, p9: {}, p1: null }), {});
  for (const bad of [null, 'x', 7, undefined]) assert.deepEqual(cleanPeople(bad), {});
  const p = createPlaza(ids); p.setMembers(['real-id']); p.emote('real-id', 'dance', 0);
  const snap = JSON.parse(JSON.stringify(p.snapshot(() => 'p0')));
  assert.deepEqual(cleanPeople(snap), snap);
  assert.ok(!JSON.stringify(snap).includes('real-id'));
});
