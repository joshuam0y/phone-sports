// Golf distances the way golfers say them: yards for shots, feet for short putts. Pure: no DOM.
const YARD = 0.9144, FOOT = 0.3048;
export const yards = (metres) => Math.round(metres / YARD);
/** [number, unit] for a distance in metres. */
export function farParts(metres) {
  if (metres < 18 * YARD) { const ft = Math.max(1, Math.round(metres / FOOT)); return [String(ft), ft === 1 ? 'foot' : 'feet']; }
  return [String(yards(metres)), 'yards'];
}
export const far = (metres) => farParts(metres).join(' ');
export const mph = (metresPerSecond) => Math.round(metresPerSecond * 2.23694);
