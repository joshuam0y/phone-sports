import test from 'node:test';
import assert from 'node:assert/strict';
import { attachReplays } from '../js/replay.js';
import { replay } from '../js/sports/basketball.js';

test('basketball: a block is shown again once play has stopped, from the shot before it', () => {
  const drawn = [], view = { render: (f) => drawn.push(f.n), event() {} }, r = attachReplays({ sport: { view }, module: { replay }, file: 'basketball', sound: { event() {} } });
  let n = 0; const go = (sec) => { for (let i = 0; i < sec * 60; i++) view.render({ n: n += 1.5, ball: [0, 2, 3] }, 1 / 60); };
  go(2); view.event('shot'); const at = n; go(0.3); view.event('block'); go(3); view.event('shot'); go(1); view.event('encore', 'block'); drawn.length = 0;
  let shown = 0; for (let i = 0; i < 600; i++) if (r.tick(1 / 60)) shown++;
  assert.ok(shown > 60, `${shown}`); assert.ok(Math.min(...drawn) < at && Math.max(...drawn) < at + 1.6 * 90 && Math.max(...drawn) > at + 60, `${at}: ${Math.min(...drawn)} to ${Math.max(...drawn)}`);
});
