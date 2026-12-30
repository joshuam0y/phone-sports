
import test from 'node:test';
import assert from 'node:assert/strict';
import { MODES, trackOf } from '../js/sports/kart-tracks.js';
import { hazardOff } from '../js/sports/kart-core.js';

for (const { id } of MODES) test(id + ': a shortcut beside the road, with room to drive it and soft ends', () => {
  const t = trackOf(id), c = t.cut;
  assert.ok(c, 'has a shortcut');
  const mid = c.s0 + c.len / 2, w = t.at(mid).w, off = c.side * (w + c.extra * 0.6);
  assert.ok(t.cutAt(mid, off) > 0.9, 'the shortcut lane counts as road');
  assert.equal(t.cutAt(mid, -off), 0, 'only on its own side');
  assert.equal(t.cutAt(mid, 0), 0, 'not on the road itself');
  assert.ok(t.cutRoom(mid, off) > c.extra * 0.9, 'extra room beside the road');
  assert.ok(t.cutRoom(c.s0 + 1, off) < c.extra * 0.2, 'the ends open gently');
  assert.equal(t.cutRoom(t.mod(c.s0 - 5), off), 0, 'no extra room before it');
  assert.ok(Math.abs(c.side * (w + c.extra)) > w + t.verge - 1, 'the shortcut goes past the usual fence');
});

for (const { id } of MODES) test(id + ': moving hazards stay on one side and leave the other side free', () => {
  const t = trackOf(id);
  assert.equal(t.hazards.length, 2);
  for (const h of t.hazards) {
    const w = t.at(h.s).w, side = h.phase ? -1 : 1;
    for (let time = 0; time < 20; time += 0.25) { const off = hazardOff(t, h, time); assert.ok(off * side >= -0.01 && Math.abs(off) <= w - 1, 'stays on the road, on its side: ' + off); }
    assert.ok(h.s > 20 && h.s < t.length - 30);
  }
});
