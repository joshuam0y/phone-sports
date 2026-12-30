// What to tell a golfer: how hard to swing before the shot, and what happened after it. Pure: no DOM.
import { heightAt } from './course.js';
import { CLUBS, launch, slope, stepBall, suggestAim, target } from './physics.js';

/** Where a straight shot of this power stops, as a distance from where it was hit. */
function reach(hole, shot, power) {
  const ball = launch({ hole, ...shot, power, faceDeg: 0 }), { x, z } = shot.pos; let way = 0;
  for (let i = 0; i < 1500 && (ball.mode === 'fly' || ball.mode === 'roll'); i++) {
    const px = ball.x, pz = ball.z; stepBall(hole, ball, 1 / 60); ball.events.length = 0;
    if (!ball.loop) way += Math.hypot(ball.x - px, ball.z - pz);
  }
  return ball.mode === 'holed' ? null : hole.mini ? way : Math.hypot(ball.x - x, ball.z - z); // between walls a hard ball comes back, so there the whole way counts
}

/** Where a straight shot of this power ends up along this aim: what the maps draw. In the hole or in water counts too. */
export function landing({ hole, pos, club, wind, aim, power }) {
  if (!hole || !pos || !CLUBS[club] || !Number.isFinite(power)) return null;
  const ball = launch({ hole, pos, club, wind, aim, power, faceDeg: 0 });
  for (let i = 0; i < 1500 && (ball.mode === 'fly' || ball.mode === 'roll'); i++) { stepBall(hole, ball, 1 / 60); ball.events.length = 0; }
  return { x: Math.round(ball.x * 10) / 10, z: Math.round(ball.z * 10) / 10 };
}

/** The power (0.05 to 1) that brings a straight shot to the hole; 1 when it is out of reach. */
export function powerNeeded({ hole, pos, club, wind }) {
  if (!hole || !pos || !CLUBS[club]) return null;
  const shot = { pos, club, wind, aim: suggestAim(hole, pos) };
  const goal = hole.mini ? target(hole, pos) : hole.cup; // round a corner it is the corner that counts
  const far = Math.hypot(goal.x - pos.x, goal.z - pos.z) + (club === 'putter' ? 0.3 : 0); // a putt should reach the hole
  let low = 0.05, high = 1;
  const full = reach(hole, shot, 1);
  if (full !== null && full <= far) return 1;
  for (let i = 0; i < 6; i++) {
    const mid = (low + high) / 2, d = reach(hole, shot, mid);
    if (d === null) return mid;
    if (d < far) low = mid; else high = mid;
  }
  return Math.round((low + high) * 50) / 100;
}

/** The way a putt of this power rolls, slopes and walls included: points [x, z], close together. */
export function puttLine({ hole, pos, aim, power }) {
  const ball = launch({ hole, pos, club: 'putter', aim, power, faceDeg: 0 }), line = [[pos.x, pos.z]];
  for (let i = 0; i < 1500 && ball.mode === 'roll' && !ball.drop; i++) {
    stepBall(hole, ball, 1 / 60); ball.events.length = 0;
    if (ball.loop) continue;
    const [x, z] = line.at(-1); if (Math.hypot(ball.x - x, ball.z - z) > 0.12) line.push([ball.x, ball.z]);
  }
  return line;
}

/** What the ground does between the ball and the hole, in a few words. */
export function slopeWords(hole, pos, end = hole.cup) {
  const far = Math.hypot(end.x - pos.x, end.z - pos.z); if (far < 0.3) return 'Flat';
  const ux = (end.x - pos.x) / far, uz = (end.z - pos.z) / far, n = 40, from = heightAt(hole, pos.x, pos.z), to = heightAt(hole, end.x, end.z);
  let top = -Infinity, low = Infinity, side = 0;
  for (let i = 0; i <= n; i++) {
    const x = pos.x + ux * far * i / n, z = pos.z + uz * far * i / n, h = heightAt(hole, x, z), [gx, gz] = slope(hole, x, z);
    top = Math.max(top, h); low = Math.min(low, h); side += (-gx * -uz - gz * ux) / (n + 1); // downhill, to the right of the line
  }
  const loop = (hole.loops ?? []).some((l) => { const t = ((l.x - pos.x) * ux + (l.z - pos.z) * uz) / far; return t > 0 && t < 1 && Math.sin(l.dir) * ux - Math.cos(l.dir) * uz > 0.7; });
  if (loop) return 'Round the loop';
  const way = top - Math.max(from, to) > 0.05 ? 'Over a bump' : Math.min(from, to) - low > 0.05 ? 'Through a dip' : (to - from) / far > 0.01 ? 'Uphill' : (to - from) / far < -0.01 ? 'Downhill' : '';
  const turn = Math.abs(side) > 0.01 ? `rolls to the ${side > 0 ? 'right' : 'left'}` : '';
  return !way && !turn ? 'Flat' : way && turn ? `${way}, ${turn}` : way || `It ${turn}`;
}

/** How hard to swing, in words. The same on the phone and on the big screen. */
export const swingWords = (need) => `${need < 0.22 ? 'Tiny' : need < 0.42 ? 'Small' : need < 0.68 ? 'Medium' : need < 0.97 ? 'Big' : 'Full'} swing, to the green mark`;

/** Words for the way the ball was turned. right: degrees the face pointed right of the target. */
export function shapeOf(right, handed = 'right') {
  const size = Math.abs(right);
  if (!Number.isFinite(size) || size < 5) return 'Straight';
  const slice = (right > 0) === (handed !== 'left');
  return `${size < 14 ? 'Slight ' : 'Big '}${slice ? 'slice' : 'hook'} ${right > 0 ? 'right' : 'left'}`;
}

/** One tip, about whatever cost the most. */
export function tipFor({ power, need, faceDeg, club, handed = 'right' }) {
  const off = need == null ? 0 : power - need, putt = club === 'putter', close = 0.05;
  const turned = Math.max(0, Math.abs(faceDeg) - 5) / 12, wrong = need === 1 && off > 0 ? 0 : Math.max(0, Math.abs(off) - close) / 0.15;
  if (turned < 0.35 && wrong < 0.35) return putt ? 'Lovely putt. Do that again!' : 'Great swing. Do that again!';
  if (wrong >= turned) return off > 0 ? `A little softer. You needed about ${Math.round(need * 100)}%.` : `Swing harder. You needed about ${Math.round(need * 100)}%.`;
  const slice = (faceDeg > 0) === (handed !== 'left');
  return putt ? 'Keep your wrists still through the ball.' : slice ? 'Roll your wrists over a bit sooner to stop the slice.' : 'Keep your wrists quieter to stop the hook.';
}
