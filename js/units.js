// Golf distances the way golfers say them: yards for shots, feet for short putts. Pure: no DOM.
const YARD = 0.9144, FOOT = 0.3048;
export const yards = (metres) => Math.round(metres / YARD);
/** [number, unit] for a distance in metres. */
export function farParts(metres) {
  if (metres < 18 * YARD) { const ft = Math.max(1, Math.round(metres / FOOT)); return [String(ft), ft === 1 ? 'foot' : 'feet']; }
  return [String(yards(metres)), 'yards'];
}
export const far = (metres) => farParts(metres).join(' ');
/** After a shot, in plain words: ['142 yards', '12 from the flag']. The unit is only said twice when it changes. */
export function shotParts(metres, left) {
  const [n, unit] = farParts(metres), [m, other] = farParts(left);
  return [`${n} ${unit}`, `${m}${unit === other ? '' : ` ${other}`} from the flag`];
}
/** The parts of a message like "On the green! 142 yards, 12 from the flag": what comes first, how far, and the rest. */
export function readShot(message) {
  const m = /^(.+?)([.!]) (\d+ (?:yards|feet|foot))(?:, (.+))?$/.exec(message ?? '');
  return m && { head: m[2] === '!' ? `${m[1]}!` : m[1], far: m[3], rest: m[4] ?? '' };
}
/** What a club does and where this shot ends, so the two numbers are never mistaken for each other. The same on the phone and on the big screen. */
export const fliesWords = (carry) => `flies up to ${yards(carry)} yards`;
export const stopsWords = (metres) => `◎ Stops at ${far(metres)}`;
/** Weights and lengths of a catch: "3.5 lb", "19 inches". */
export const pounds = (kg) => `${(Math.round(kg * 22.046) / 10).toFixed(1)} lb`;
export const inches = (cm) => `${Math.round(cm / 2.54)} inches`;
export const mph = (metresPerSecond) => Math.round(metresPerSecond * 2.23694);
