import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FOUNTAIN, HOODS, cameraGroup, createPlaza, planPark, solidsOf } from '../js/plaza.js';
import { FAMILIES, GROUPS, spotOf } from '../js/groups.js';
import { WINGS } from '../js/plaza-size.js';
import { PITCH } from '../js/playground.js';
import { CATALOG, groupMode } from '../js/catalog.js';
import { PRACTICE, createPractice, practiceWords, scoreDrill } from '../js/plaza-practice.js';

const ids = CATALOG.map((s) => s.id);
const inside = (x, z) => WINGS.some(([x0, x1, z0, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1);

test('the park has five neighbourhoods, the same as in the menu, each a short straight walk from the fountain', () => {
  const spots = planPark(ids);
  const hood = (id) => spots.find((s) => s.id === id)?.hood;
  for (const h of HOODS) for (const id of h.sports) assert.equal(hood(spotOf(id)), h.id, id);
  for (const f of FAMILIES) { assert.equal(spots.filter((s) => f.sports.includes(s.id)).length, 1, `${f.name} is one spot`); assert.equal(spots.find((s) => s.id === f.sports[0]).name, f.name); }
  assert.ok(spots.length <= 15 /* the water got a spot of its own */ && spots.every((s) => Math.hypot(s.x, s.z) < 26), 'a small park');
  assert.equal(hood('volleyball'), 'nets'); assert.equal(hood('boxing'), 'aim'); assert.equal(hood('karts'), 'run'); assert.equal(hood('golf'), 'ball');
  for (const h of HOODS) assert.ok(spots.filter((s) => s.hood === h.id).length <= 6, 'few games in one area');
  for (const id of ['track', 'hunting']) {
    const s = spots.find((q) => q.id === id); assert.equal(s.soon, !ids.includes(id));
    assert.equal(planPark(ids.filter((x) => x !== id)).find((q) => q.id === id).soon, true, id + ' coming soon when not in the catalog');
  }
  assert.equal(planPark([...ids, 'track']).filter((s) => s.id === 'track').length, 1);
  assert.equal(planPark([...ids, 'track']).find((s) => s.id === 'track').soon, false);
  assert.equal(planPark([...ids, 'newsport']).find((s) => s.id === 'newsport').soon, false);
  assert.deepEqual(HOODS.map((h) => [h.id, h.name]), GROUPS.map((g) => [g.id, g.name]));
  assert.deepEqual(GROUPS.flatMap((g) => g.sports).sort(), [...ids].sort(), 'every game is in one group');
  for (const s of spots) {
    assert.ok(inside(s.x, s.z), `${s.id} inside`);
    assert.ok(Math.hypot(s.x, s.z) > FOUNTAIN + 2 && Math.hypot(s.x, s.z) < (s.hood === 'run' ? 45 : 38), `${s.id} near`);
    for (const o of spots) if (o !== s) assert.ok(Math.hypot(o.x - s.x, o.z - s.z) > 6.5, `${s.id} and ${o.id} apart`);
    // the straight line from the fountain to the spot stays in the park
    for (let t = 0.2; t <= 1; t += 0.05) assert.ok(inside(s.x * t, s.z * t), `${s.id} straight path`);
  }
});

test('every spot, even archery, can be walked to in a straight line from the fountain', () => {
  const p = createPlaza(ids); p.setMembers(['a']); let now = 0;
  for (let i = 0; i < 60; i++) { p.update(1 / 60, now); now += 1000 / 60; }
  for (const s of p.spots) {
    let steps = 0;
    while (p.near('a') !== s.id && steps++ < 1500) {
      const me = p.person('a');
      let dx = s.x - me.x, dz = s.z - me.z; const d = Math.hypot(dx, dz) || 1, r = Math.hypot(me.x, me.z);
      dx /= d; dz /= d;
      if (r < 3.6 && dx * me.x + dz * me.z < 0) { const tx = -me.z / r, tz = me.x / r; dx = tx + me.x / r * 0.3; dz = tz + me.z / r * 0.3; }
      p.move('a', dx, -dz, now); p.update(1 / 60, now); now += 1000 / 60;
    }
    assert.equal(p.near('a'), s.id, s.id);
  }
});

test('people bump into the soccer goal posts and slide around them instead of walking through', () => {
  const mid = (PITCH.z0 + PITCH.z1) / 2;
  const posts = [];
  for (const [x, s] of [[PITCH.x0, -1], [PITCH.x1, 1]]) for (const k of [-1, 1]) posts.push([x, mid + k * PITCH.goal], [x + s * PITCH.depth, mid + k * PITCH.goal]);
  const solids = solidsOf(createPlaza(ids).spots);
  for (const [x, z] of posts) assert.ok(solids.some((o) => o.x === x && Math.abs(o.z - z) < 1e-6), `post at ${x},${z}`);
  for (const [px, pz] of posts) {
    const p = createPlaza(ids); p.setMembers(['a']); let now = 0;
    // walk straight at the post from the pitch side and from behind, and from the sides
    for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let closest = Infinity;
      for (let i = 0; i < 150; i++) {
        if (i === 0) { /* start a little away */ }
        p.move('a', -sx, sz, now); p.update(1 / 60, now); now += 1000 / 60;
        const me = p.person('a');
        if (i > 40) closest = Math.min(closest, Math.hypot(me.x - px, me.z - pz));
      }
      // afterwards walk away: nobody is stuck
      for (let i = 0; i < 60; i++) { p.move('a', sx, -sz, now); p.update(1 / 60, now); now += 1000 / 60; }
    }
  }
  // direct check: push toward one post from the field, never end up on the far side of it
  const p = createPlaza(ids); p.setMembers(['a']); let now = 0;
  const [px, pz] = [PITCH.x0, mid + PITCH.goal]; let nearest = Infinity;
  const go = (x, z, secs) => { for (let i = 0; i < secs * 60; i++) { const me = p.person('a'); const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz) || 1; p.move('a', dx / d, -dz / d, now); p.update(1 / 60, now); now += 1000 / 60; const q = p.person('a'); nearest = Math.min(nearest, Math.hypot(q.x - px, q.z - pz)); } };
  go(0, 9, 4); go(px + 2, pz, 3);
  const before = p.person('a');
  assert.ok(before.x > px, 'starts on the field side');
  go(px - 3, pz, 3);
  const after = p.person('a');
  assert.ok(Math.hypot(after.x - px, after.z - pz) >= 0.5, `not inside the post: ${JSON.stringify(after)}`);
  assert.ok(nearest >= 0.5, `passed through the post: ${nearest}`); // at no moment, on whichever side they end up
});

test('the camera frames everybody, however far apart they are', () => {
  assert.deepEqual(cameraGroup([{ x: 0, z: 0 }, { x: 5, z: 3 }]), [0, 1]);
  const list = [{ x: -20, z: 0 }, { x: -18, z: 2 }, { x: 22, z: 0 }, { x: -19, z: -3 }];
  assert.deepEqual(cameraGroup(list), [0, 1, 2, 3]);
  assert.deepEqual(cameraGroup([{ x: -40, z: -30 }, { x: 40, z: 25 }]), [0, 1]);
  assert.deepEqual(cameraGroup([]), []);
});

test('practice: standing at a sport starts it for that player only, walking away stops it', () => {
  const spots = createPlaza(ids).spots;
  const pr = createPractice(spots);
  assert.equal(pr.view('a'), null);
  assert.equal(pr.place('a', 'tennis'), true);
  assert.equal(pr.place('a', 'tennis'), false);
  assert.equal(practiceWords(pr.view('a')), 'Practicing tennis. Walk away to stop.');
  assert.equal(pr.view('b'), null);
  assert.equal(pr.drill('b', { t: 'drill', power: 0.8 }), null);
  const r = pr.drill('a', { t: 'drill', power: 0.7 });
  assert.equal(r.good, true);
  assert.equal(pr.view('a').tries, 1);
  assert.equal(pr.drill('a', { t: 'drill', power: 'x' }), null);
  pr.place('a', null);
  assert.equal(pr.view('a'), null);
  for (const id of ['golf', 'basketball', 'darts', 'archery', 'tennis', 'pickleball', 'badminton', 'tabletennis']) assert.ok(PRACTICE[id], id);
  pr.place('c', 'track');
  assert.equal(pr.view('c').can, false);
  assert.equal(pr.drill('c', { t: 'drill', power: 0.8 }), null);
  assert.equal(scoreDrill('basketball', { power: 0.7, aim: 0 }).good, true);
  assert.equal(scoreDrill('darts', { power: 0.7, x: 0.9, y: 0.5 }).good, false);
});

test('with friends each sport starts in its standard mode; karts keep their track', () => {
  assert.equal(groupMode('tennis', 1), null);
  for (const id of ['tennis', 'pickleball', 'badminton', 'tabletennis']) assert.equal(groupMode(id, 2), 'versus');
  assert.equal(groupMode('boxing', 2), 'versus');
  for (const n of [2, 4, 8]) assert.equal(groupMode('airhockey', n), 'versus');
  assert.equal(groupMode('sword', 2), 'fight');
  assert.equal(groupMode('sword', 3), 'melee');
  assert.equal(groupMode('karts', 4), null);
  assert.equal(groupMode('fishing', 2), 'fish'); assert.equal(groupMode('hunting', 2), 'points');
  assert.equal(groupMode('bowling', 3), 'quick');
});

test('a new room code drops everyone in the old room, and their phones say so', () => {
  const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  const body = main.slice(main.indexOf('function newCode()'), main.indexOf('window.__screenTest'));
  assert.match(body, /t: 'closed'/);
  assert.doesNotMatch(body, /phones\.values\(\)\) link\.send\(\{ t: 'room'/);
  assert.match(body, /phones\.clear\(\)/);
  assert.match(body, /game\.players = \[\]/);
  const phone = readFileSync(new URL('../js/phone.js', import.meta.url), 'utf8');
  assert.match(phone, /case 'closed':[\s\S]{0,200}This room closed\. Scan the new code to join\./);
});

test('every straight path from the fountain to a sport is wide and clear', () => {
  const spots = createPlaza(ids).spots;
  for (const s of spots) {
    assert.ok(inside(s.board.x, s.board.z), s.id + ' sign inside the park');
    for (const o of solidsOf(spots)) {
      for (let d = 4; d <= Math.hypot(s.x, s.z); d += 0.5) {
        const t = d / Math.hypot(s.x, s.z), x = s.x * t, z = s.z * t;
        let cx, cz;
        if (o.x !== undefined) { cx = o.x; cz = o.z; }
        else {
          const dx = o.x1 - o.x0, dz = o.z1 - o.z0, l = dx * dx + dz * dz || 1;
          const u = Math.max(0, Math.min(1, ((x - o.x0) * dx + (z - o.z0) * dz) / l));
          cx = o.x0 + u * dx; cz = o.z0 + u * dz;
        }
        assert.ok(Math.hypot(x - cx, z - cz) - (o.r ?? 0) > 1.0, s.id + ' clear path at ' + d);
      }
    }
  }
});

test('a closed room is over: nobody goes back in or follows by itself, and no code shows before a computer is really in', () => {
  const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8'), phone = readFileSync(new URL('../js/phone.js', import.meta.url), 'utf8');
  const leave = main.slice(main.indexOf('function leaveRoom()'), main.indexOf('let leaving'));
  assert.match(leave, /phones\.values\(\)\) link\.send\(\{ t: 'closed'/); assert.match(leave, /watchers\) w\.send\(\{ t: 'closed'/); assert.match(leave, /removeItem\(SAVE_KEY\)/);
  assert.doesNotMatch(main, /w\.send\(\{ t: 'room'/);
  const watch = main.slice(main.indexOf('\nfunction watch()'));
  assert.ok(watch.indexOf('showRoom(watchCode)') > watch.indexOf('onOpen'), 'the code to scan comes after the connection');
  const over = phone.slice(phone.indexOf('function roomOver()'), phone.indexOf('function lost('));
  assert.match(over, /hangUp\(\)/); assert.match(over, /room = ''/);
  assert.doesNotMatch(main, /Back to my own room/);
});

test('a phone is in the room before the motion question is answered, so a friend who says no is still seen', () => {
  const phone = readFileSync(new URL('../js/phone.js', import.meta.url), 'utf8'), body = phone.slice(phone.indexOf('async function join()'), phone.indexOf('function enter()'));
  assert.ok(body.indexOf('askForMotion()') < body.indexOf('enter();') && body.indexOf('enter();') < body.indexOf('await answer'));
  assert.match(phone.slice(phone.indexOf('async function comeIn()'), phone.indexOf('function paintMotion()')), /enter\(\)/);
});

test('a phone gets the controller, also with "Desktop Website" on, when it calls itself a Mac or a Linux computer', () => {
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15';
  const cases = [[mac, 5, 440, 956, true], [mac, 5, 834, 1194, false], [mac, 0, 1512, 982, false], ['Mozilla/5.0 (X11; Linux x86_64) Chrome/143.0.0.0 Safari/537.36', 5, 393, 852, true],
    ['Mozilla/5.0 (X11; Linux x86_64) Chrome/143.0.0.0', 0, 1920, 1080, false], ['Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X)', 5, 393, 852, true], ['Mozilla/5.0 (Windows NT 10.0) Chrome/143.0.0.0', 10, 1920, 1080, false]];
  for (const page of ['index.html', 'phone.html']) {
    const html = readFileSync(new URL(`../${page}`, import.meta.url), 'utf8'), rule = /(\/iPhone\|iPod.*?< 600\))/.exec(html)[1];
    const phone = new Function('navigator', 'screen', `return ${rule};`);
    for (const [userAgent, maxTouchPoints, width, height, want] of cases) assert.equal(Boolean(phone({ userAgent, maxTouchPoints }, { width, height })), want, `${page}: ${userAgent} ${width}`);
  }
});
