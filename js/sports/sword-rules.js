// The one rule every Swordplay mode shares: which blade stops which slash. Pure.
// Directions are angles on the plane in front of a fighter, seen by that fighter: 0 = right, PI/2 = up.
const TAU = Math.PI * 2;
export const SLASH = { hit: 0.1, end: 0.4 }, CROSS = 0.75; // seconds; radians from which a blade lies across a slash
export const KEEP = 0.18; // seconds a slash that comes too early is remembered
export const wrap = (a) => a - TAU * Math.round(a / TAU);
/** Between two lines (not arrows): 0 along each other, PI/2 crossing. */
export const crossing = (a, b) => { const d = Math.abs(wrap(a - b)); return Math.min(d, Math.PI - d); };
/**
 * The one rule of slash and block: a slash is stopped when the blade lies across its path, some 45 degrees either way.
 * Flat stops an overhead cut, upright stops a sideways one. The two stand opposite, so the slasher's right is the other's left.
 */
export const stops = (blade, slash) => crossing(Math.PI - slash, blade) > CROSS;
/** Where the blade points on a screen: [pitch, roll]. right = sin roll, up = cos roll sin pitch, ahead = cos roll cos pitch. */
export const angles = ([x, y, f]) => { const d = Math.hypot(x, y, f) || 1; return [Math.round(Math.atan2(y, f) * 1000) / 1000 || 0, Math.round(Math.asin(x / d) * 1000) / 1000 || 0]; };
