// The dance floor round the fountain: a wave of light, and full on under somebody's feet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TILES, glowOf } from '../js/plaza-neon.js';
import { FOUNTAIN } from '../js/plaza.js';

test('a tile is bright under a foot and never dark or too bright', () => {
  for (const t of TILES) {
    assert.ok(Math.hypot(t.x, t.z) > FOUNTAIN + 0.2, 'outside the water');
    for (let time = 0; time < 9; time += 0.7) { const g = glowOf(t, time, []); assert.ok(g >= 0.29 && g <= 0.71, String(g)); }
    assert.equal(glowOf(t, 1, [{ x: t.x, z: t.z, h: 0 }]), 1); assert.ok(glowOf(t, 1, [{ x: t.x, z: t.z, h: 2 }]) < 0.8, 'not while jumping');
  }
});
