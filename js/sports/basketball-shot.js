// The ball, the hoop and the shot, shared by the three point contest and the 1 on 1 and 2 on 2 games (pure, no DOM).
// Metres. The middle of the rim is above x = 0, z = 0; players stand on the +z side, the backboard is on the -z side.
import { clamp, gauss, lerp, num, round } from './match.js';

export const RIM = { y: 3.05, r: 0.27 }, BALL = 0.12, BOARD = { z: -0.45, w: 0.92, low: 2.88, high: 3.98 };
export const ARC = 6.75;
export const PERFECT = 0.17;               // seconds either side of the beat that cost nothing
export const FEEL = { close: 0.52, far: 0.64, slack: 0.20, learn: 0.5, straight: 0.13 };
// A jump shot: flick up to jump, flick forward at the top. up: seconds to the top, air: the whole jump, high: metres.
// quick: a flick this soon after is one single movement, and counts as a shot from the floor. good: seconds either side of the top.
export const JUMP = { up: 0.42, air: 0.84, high: 0.5, quick: 0.2, good: 0.17 };
export const jumpHeight = (since) => (since > 0 && since < JUMP.air ? JUMP.high * 4 * (since / JUMP.air) * (1 - since / JUMP.air) : 0);
const GRAVITY = 9.81;

/** The flick a distance asks for. */
export const needFor = (d) => lerp(FEEL.close, FEEL.far, clamp((d - 4.7) / (ARC - 4.7), 0, 1.2));

/**
 * One shot, worked out in advance: a point every 1/60 s. side and long are metres past the middle of the rim.
 * hoop(t) is where the rim is, t seconds after the ball leaves the hand.
 */
export function flight(from, { side = 0, long = 0, hoop = () => 0, rim = 1, g: pull = 1 }) {
  const G = GRAVITY * pull, R = RIM.r * rim;
  const apex = RIM.y + 1 + Math.hypot(from[0], from[2]) * 0.1, up = Math.sqrt(2 * G * (apex - from[1])), T = up / G + Math.sqrt(2 * (apex - RIM.y) / G);
  const x0 = hoop(T), dx = x0 - from[0], dz = -from[2], d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
  let [x, y, z] = from, vx = (dx + ux * long - uz * side) / T, vz = (dz + uz * long + ux * side) / T, vy = up;
  const path = [[x, y, z]], h = 1 / 240, near = R - 0.05;
  let scored = 0, touched = 0, floor = 0, hit = [];
  for (let i = 1; i < 240 * 7; i++) {
    const t = i * h, cx = hoop(t), py = y;
    vy -= G * h; x += vx * h; y += vy * h; z += vz * h;
    const rx = x - cx, rh = Math.hypot(rx, z);
    if (!scored) {
      const px = cx + (rh ? rx / rh : 1) * R, pz = (rh ? z / rh : 0) * R, nx = x - px, ny = y - RIM.y, nz = z - pz, n = Math.hypot(nx, ny, nz);
      if (n < BALL + 0.012 && n > 0) { // the iron
        const v = (vx * nx + vy * ny + vz * nz) / n;
        if (v < 0) { const k = 1.5 * v / n; vx = (vx - k * nx) * 0.86; vy -= k * ny; vz = (vz - k * nz) * 0.86; if (t - touched > 0.06) hit.push([t, 'rim']); touched = t; }
        x = px + nx / n * (BALL + 0.013); y = RIM.y + ny / n * (BALL + 0.013); z = pz + nz / n * (BALL + 0.013);
      }
      if (z - BALL < BOARD.z && z > BOARD.z - 0.2 && Math.abs(rx) < BOARD.w + BALL && y > BOARD.low - BALL && y < BOARD.high + BALL && vz < 0) {
        z = BOARD.z + BALL; vz *= -0.6; vx *= 0.9; hit.push([t, 'board']);
      }
    }
    if (!scored && py >= RIM.y && y < RIM.y && Math.hypot(x - cx, z) < near) { scored = t; vx = vx * 0.15; vz *= 0.15; vy *= 0.55; } // the net slows it
    if (y < BALL && vy < 0) { y = BALL; vy *= -0.62; vx *= 0.8; vz *= 0.8; if (!floor) floor = t; hit.push([t, 'floor']); }
    if (i % 4 === 0) path.push([x, y, z]);
    if (floor && t > floor + 0.9) break;
  }
  return { path, scored, clean: scored > 0 && !hit.some(([t]) => t < scored), hit: hit.slice(0, 6), end: path.length / 60 };
}

/** One useful thing after a miss, by number (see p.last). */
export const TIPS = ['', 'Too soft: flick a bit harder', 'Too hard: a bit softer', 'Too early: wait for the ring', 'Too late: go as it closes', 'Too far left: flick straight', 'Too far right: flick straight', 'Too late: flick at the top of your jump'];

/**
 * What a flick does to the ball. p remembers this player's usual flick: shift, sway, flicks. off: seconds from the right moment.
 * high: let go in the air. Returns {side, long, last: [flick, wanted, tip]} for flight and for the phone.
 */
export function judge(p, { d, power, aim, off = 0, high = false, random }) {
  const need = needFor(d), over = (v, free) => Math.sign(v) * Math.max(0, Math.abs(v) - free);
  // Some flick from the wrist and some with the whole arm. The first shot tells what is normal for this player.
  // The middle of the last five flicks is what is normal, so a single wild one stays wild.
  if (!p.flicks.length) { p.shift = clamp(need - num(power, need), -FEEL.learn, FEEL.learn); p.sway = aim; }
  p.flicks = [...p.flicks.slice(-4), [need - num(power, need), aim]];
  const flick = num(power, need) + p.shift, pe = flick - need, we = aim - p.sway;
  const usual = (k) => { const a = p.flicks.map((q) => q[k]).sort((x, y) => x - y); return a[a.length >> 1]; };
  if (p.flicks.length > 2) { p.shift = clamp(usual(0), -FEEL.learn, FEEL.learn); p.sway = usual(1); }
  const side = clamp(over(off, PERFECT) * 0.6 + Math.sign(we) * (Math.min(Math.abs(we), FEEL.straight) * 0.6 + over(Math.abs(we), FEEL.straight) * 2.2), -1.1, 1.1) + gauss(random) * 0.012, much = over(pe, FEEL.slack);
  // Too hard goes past the rim. Every change in power moves the ball a little; a normal flick still drops in.
  const long = (much < 0 ? -0.08 + much * 3.2 : much > 0.10 ? Math.min(2.3, 1.75 + (much - 0.10) * 2) : much > 0 ? 0.14 + much * 3 : 0.03 + pe / FEEL.slack * 0.11) + gauss(random) * 0.012;
  // What spoiled it most, for one tip: 0 nothing, 1 too soft, 2 too hard, 3 early, 4 late, 5 left, 6 right, 7 late in the air.
  const bad = Math.abs(much) * 2.6, late = Math.abs(over(off, PERFECT)) * 0.6, wide = Math.abs(over(we, FEEL.straight)) * 1.9;
  const tip = bad + late + wide < 0.06 ? 0 : wide > bad && wide > late ? (we < 0 ? 5 : 6) : bad > late ? (pe < 0 ? 1 : 2) : off < 0 ? 3 : high ? 7 : 4;
  return { side, long, last: [round(flick), round(need), tip] };
}
/** Where a ball is t seconds into its flight, written into out. */
export function along(path, t, out = [0, 0, 0]) {
  const k = clamp(t * 60, 0, path.length - 1), i = Math.floor(k), a = path[i], b = path[Math.min(path.length - 1, i + 1)];
  for (let j = 0; j < 3; j++) out[j] = lerp(a[j], b[j], k - i);
  return out;
}
