// Where everything is in the stadium, in metres. Pure: shared by the rules and the scene.
// y is up, the origin is the middle of the infield, "ahead" is -z. dir 0 looks at -z, positive is turned left.
export const HALF = 42.195, INNER = 36.5, LANE = 1.22, LANES = 8;
export const HURDLES = Array.from({ length: 5 }, (_, k) => Math.round((110 - 13.72 - k * 18.28) * 100) / 100); // metres to go. Every second one of the real ten: there is time to run in between
export const HURDLE_HIGH = 1.067;
export const ZONES = [[310, 280], [210, 180], [110, 80]];
// The same places the stadium in track-scenery.js is painted and built with.
export const SITES = {
  long: { x: 30.4, z: 9, run: 38 }, high: { x: 11, z: -57, run: 14 },
  shot: { x: -22, z: -22 }, discus: { x: -12, z: 50 }, javelin: { x: 0, z: 45, run: 18 },
};
export const GREEN = { javelin: 35, discus: 37, shot: 41 }, GREEN_WIDE = 8; // the good angle to let go, degrees either side

/**
 * The middle of a lane with `left` metres to go. Lanes further out start further on by themselves: they are measured on
 * their own line. straight: the 100 m and the hurdles start on the piece of track that sticks out before the home straight.
 */
export function place(lane, left, straight = false) {
  const r = INNER + LANE * (lane + 0.5), bend = Math.PI * (INNER + LANE * lane + (lane ? 0.2 : 0.3)), line = HALF * 2;
  if (left < 0) { const a = Math.PI * -left / bend; return { x: r * Math.cos(a), z: -HALF - r * Math.sin(a), dir: a }; } // slowing down round the next bend
  if (straight || left <= line) return { x: r, z: left - HALF, dir: 0 };
  let d = left - line;
  if (d <= bend) { const a = Math.PI * d / bend; return { x: r * Math.cos(a), z: HALF + r * Math.sin(a), dir: -a }; }
  d -= bend;
  if (d <= line) return { x: -r, z: HALF - d, dir: -Math.PI };
  const a = Math.PI * (d - line) / bend;
  return { x: -r * Math.cos(a), z: -HALF - r * Math.sin(a), dir: -Math.PI - a };
}
