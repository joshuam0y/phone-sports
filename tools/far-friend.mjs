// How a friend in another city sees the game, before and now: node tools/far-friend.mjs
import { LINES, watchFar } from '../test/far-net.js';
import { swings } from '../test/far-swings.js';
const people = Array.from({ length: 8 }, (_, i) => ({ id: `p${i}`, name: `Player ${i}`, color: '#ff5a36', avatar: { skin: '#e0a878', hair: 'short', hat: 'cap' }, pos: { x: 0, z: 0 }, strokes: [0, 0, 0], total: 0 }));
const snap = (t) => ({ game: { phase: 'lobby', players: people, holeIndex: 0, wind: { x: 0, z: 0 } }, tour: null, arcade: { n: 1, id: 'baseball', players: people, snap: { t: t / 1000, ball: [Math.sin(t / 300), Math.cos(t / 400), t / 5000 % 18], field: Array.from({ length: 9 }, (_, i) => [i, i * 2, 0]) } } });
for (const [name, line] of Object.entries(LINES)) for (const before of [true, false]) {
  const { ages, late, got, ...r } = watchFar({ line, before, snap });
  console.log(String(name).padEnd(5), before ? 'before' : 'now   ', JSON.stringify(r));
}
for (const sport of ['baseball', 'tennis']) for (const [name, line] of Object.entries(LINES)) for (const before of [true, false]) console.log(sport.padEnd(9), String(name).padEnd(5), before ? 'before' : 'now   ', JSON.stringify(swings({ sport, line, before })));
