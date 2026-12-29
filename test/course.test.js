import test from 'node:test';
import assert from 'node:assert/strict';
import { HOLES, surfaceAt, heightAt } from '../js/course.js';

test('three holes with the promised shape', () => {
  assert.equal(HOLES.length, 3);
  assert.deepEqual(HOLES.map((h) => h.par), [3, 4, 5]);
  for (const h of HOLES) {
    assert.equal(surfaceAt(h, h.tee.x, h.tee.z), 'tee');
    assert.equal(surfaceAt(h, h.cup.x, h.cup.z), 'green');
    assert.equal(surfaceAt(h, h.bounds.minX - 1, 0), 'out');
    assert.ok(h.trees.length >= 20, `${h.name} trees ${h.trees.length}`);
    for (const t of h.trees) assert.equal(surfaceAt(h, t.x, t.z), 'rough');
    for (const b of h.bunkers) assert.equal(surfaceAt(h, b.x, b.z), 'bunker');
    for (const w of h.water) assert.equal(surfaceAt(h, w.x, w.z), 'water');
    assert.equal(surfaceAt(h, h.path[0].x, h.path[0].z - 20), 'fairway');
  }
  assert.ok(HOLES[2].water.length > 0);
});

test('terrain is continuous, greens nearly flat, water level and in a dip', () => {
  for (const h of HOLES) {
    const b = h.bounds, e = 0.05;
    for (let x = b.minX - 5; x <= b.maxX + 5; x += 0.7) {
      for (let z = b.minZ - 5; z <= b.maxZ + 5; z += 0.7) {
        const y = heightAt(h, x, z);
        const slope = Math.hypot(heightAt(h, x + e, z) - y, heightAt(h, x, z + e) - y) / e;
        const s = surfaceAt(h, x, z);
        assert.ok(slope < 0.6, `${h.name} slope ${slope} at ${x},${z}`);
        if (s === 'green') assert.ok(slope < 0.03, `${h.name} green slope ${slope}`);
      }
    }
    for (const w of h.water) {
      assert.equal(heightAt(h, w.x, w.z), heightAt(h, w.x + w.rx * 0.9, w.z));
      for (let a = 0; a < 6.28; a += 0.2) {
        const rim = heightAt(h, w.x + Math.cos(a) * w.rx * 1.6, w.z + Math.sin(a) * w.rz * 1.6);
        assert.ok(rim > w.level + 0.2, `${h.name} rim ${rim}`);
      }
    }
  }
});

test('surfaceAt is fast', () => {
  const h = HOLES[2], t = performance.now();
  for (let i = 0; i < 1e6; i++) surfaceAt(h, (i % 120) - 60, -(i % 430));
  assert.ok(performance.now() - t < 1500);
});
