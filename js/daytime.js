// What time it is in the park: the sun follows the clock and the season of the big screen's own computer. Pure numbers: no DOM, no Three.js.

/** Sunrise and sunset in hours of that day's clock, close enough for a place as far north as New York or Rome. */
export function sunTimes(date = new Date()) {
  const start = new Date(date.getFullYear(), 0, 1), day = (date - start) / 864e5, long = 12.1 + 3.1 * Math.cos((day - 171) / 365.25 * Math.PI * 2);
  const winter = Math.max(start.getTimezoneOffset(), new Date(date.getFullYear(), 6, 1).getTimezoneOffset()), noon = 12 + (winter - date.getTimezoneOffset()) / 60; // clocks move in summer
  return { rise: noon - long / 2, set: noon + long / 2 };
}
// sky: horizon, middle, top. lit: how bright lamps and neon are.
const NIGHT = { sky: ['#7a3f9e', '#3a2280', '#130c38'], glow: '#000000', stars: 1, fog: '#6a3a96', hemi: ['#c9b6ff', '#7a4a9a', 1.55], sun: ['#cdd2ff', 0.9], cloud: ['#6a4fb0', '#2c1d62'], lit: 1 };
const MORNING = { sky: ['#ffdcd0', '#ffb3c8', '#8fb4ea'], glow: '#ffd9a8', stars: 0, fog: '#ffdcd6', hemi: ['#ffeef2', '#a8c8b4', 1.55], sun: ['#ffe0c0', 1.9], cloud: ['#fff2f0', '#c79ab4'], lit: 0.15 };
const NOON = { sky: ['#ffd8e2', '#a4e4ea', '#3fb8d8'], glow: '#ffe9b0', stars: 0, fog: '#ffdfe6', hemi: ['#f0faff', '#a4cdb4', 1.6], sun: ['#fff1d8', 2.3], cloud: ['#ffffff', '#b9a9c4'], lit: 0 };
const EVENING = { sky: ['#ffcf9e', '#ff7fb6', '#5a4fc8'], glow: '#ffb070', stars: 0, fog: '#ffb8ae', hemi: ['#ffe0ea', '#c08ab0', 1.6], sun: ['#ffc79a', 2.1], cloud: ['#ffd6d6', '#b8609a'], lit: 0.6 };

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
function mix(a, b, k) {
  if (typeof a === 'number') return a + (b - a) * k;
  if (typeof a === 'string') { const p = hex(a), q = hex(b); return `#${p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join('')}`; }
  if (Array.isArray(a)) return a.map((v, i) => mix(v, b[i], k));
  return Object.fromEntries(Object.keys(a).map((n) => [n, mix(a[n], b[n], k)]));
}
/** How the park looks at that moment; everything changes slowly. */
export function dayLook(date = new Date()) {
  const { rise, set } = sunTimes(date), h = date.getHours() + date.getMinutes() / 60;
  const keys = [[0, NIGHT], [rise - 0.9, NIGHT], [rise + 0.3, MORNING], [rise + 2.2, NOON], [set - 1.8, NOON], [set - 0.3, EVENING], [set + 0.3, EVENING], [set + 1.3, NIGHT], [24, NIGHT]];
  const i = Math.max(1, keys.findIndex(([at]) => at > h)), [a, from] = keys[i - 1], [b, to] = keys[i];
  return mix(from, to, Math.max(0, Math.min(1, (h - a) / Math.max(0.01, b - a))));
}
