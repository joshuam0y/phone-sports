// Good swings from another city: the player swings when it looks right on their own screen, give or take what a hand does.
import { createBaseball } from '../js/sports/baseball-core.js';
import * as rally from '../js/sports/rally-core.js';
import { createLag } from '../js/arcade.js';
import { rng } from '../js/scene-util.js';
import { watchFar } from './far-net.js';

const HAND = 0.03; // seconds, how exactly people swing
export function swings({ sport, line, before, tries = 120, seed = 3 }) {
  const net = watchFar({ line, before, seed }), random = rng(seed), lag = createLag();
  const way = () => (line.delay + random() * random() * line.jitter * 2) / 1000;
  for (let i = 0; i < 7; i++) lag.add((way() + way()) * 1000);
  let hit = 0, off = 0, judged = 0;
  for (let i = 0; i < tries; i++) {
    // How old the picture is right then, how long the swing travels, and what the host thinks both take.
    const k = Math.floor(random() * net.ages.length), real = net.ages[k] / 1000 + way(), hand = (random() + random() - 1) * HAND * 2;
    const told = before ? Math.min(0.3, lag.seconds) : Math.min(0.5, lag.seconds + net.late[k] / 1000);
    const err = (sport === 'baseball' ? baseball : tennis)(real + hand, told, seed + i, before);
    if (err !== null) { hit++; off += Math.abs(err); judged++; }
  }
  return { hit: `${Math.round(hit / tries * 100)}%`, offMs: judged ? Math.round(off / judged * 1000) : null };
}
const player = { id: 'p0', name: 'A', color: '#fff', connected: true, handed: 'right' };
function baseball(late, told, seed, before) {
  const g = createBaseball({ mode: 'derby', players: [player], random: rng(seed) });
  if (!before) g.players[0].far = told;
  for (let i = 0; i < 1200 && !(g.phase === 'pitch' && g.clock >= g.pitch.at + late); i++) { if (g.phase === 'result') return null; g.update(1 / 120); }
  g.input('p0', { t: 'bat', power: 0.8, lift: 0.3 }, told);
  return g.swing?.hit ? g.swing.err : null;
}
function tennis(late, told, seed, before) {
  const m = rally.createMatch({ sportId: 'tennis', mode: 'normal', players: [player], random: rng(seed) }), me = m.players.find((p) => p.human);
  if (!before && told > 0.12) me.lag = told;
  let k = null;
  for (let i = 0; i < 6000; i++) {
    rally.step(m, 1 / 120);
    if (m.phase === 'serve' && m.server === me.seat && m.time - m.phaseAt > 1) rally.swing(m, 'p0', { t: 'racket', power: 0.6, side: 'fore', lift: 0, spin: 0 }, 0);
    if (m.contact?.seat === me.seat) k = m.contact; else if (k) return null; // gone before the swing was here
    if (k && m.time >= k.t + late) { const err = m.time - told - k.t; return rally.swing(m, 'p0', { t: 'racket', power: 0.7, side: k.high ? 'over' : k.fore ? 'fore' : 'back', lift: 0, spin: 0 }, told) === 'hit' ? err : null; }
  }
  return null;
}
