// What to tell a golfer: how hard to swing before the shot, and what happened after it. Pure: no DOM.
import { CLUBS, launch, stepBall, suggestAim } from './physics.js';

/** Where a straight shot of this power stops, as a distance from where it was hit. */
function reach(hole, shot, power) {
  const ball = launch({ hole, ...shot, power, faceDeg: 0 }), { x, z } = shot.pos;
  for (let i = 0; i < 1500 && (ball.mode === 'fly' || ball.mode === 'roll'); i++) { stepBall(hole, ball, 1 / 60); ball.events.length = 0; }
  return ball.mode === 'holed' ? null : Math.hypot(ball.x - x, ball.z - z);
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
  const far = Math.hypot(hole.cup.x - pos.x, hole.cup.z - pos.z) + (club === 'putter' ? 0.3 : 0); // a putt should reach the hole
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
