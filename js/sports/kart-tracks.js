// The four kart tracks: plain data and the questions the rules and the scene ask about them. Pure, no three.js.
// Directions: dir in radians, 0 = -z, positive turns right. Forward is (sin dir, -cos dir), right is (cos dir, sin dir).
// s = metres along the lap (0 = the start line), off = metres to the right of the centreline, w = half the width of the road.
// verge = metres of slow ground beside the road before the soft fence. bank > 0 = the right side is lower (a right turn).

// p: [x, z, y, w] in driving order; the size is scaled so that a lap is `lap` metres. Places along the lap are parts of it (0..1).
const RAW = {
  park: { name: 'Sunny Park', laps: 3, lap: 800, w: 8.5, verge: 5,
    p: [[0, 40], [0, 0], [0, -40, 1], [10, -85, 3], [48, -112, 5], [92, -100, 4], [108, -60, 2], [92, -22, 1], [98, 16, 0], [138, 38, 0], [150, 78, 1], [122, 112, 2], [76, 112, 1], [44, 92, 0], [12, 80, 0]],
    ramps: [[0.435, 9, 1.7, 5.5], [0.64, 8, 1.5, 5]], pads: [[0.1, 0, 9], [0.5, 3, 8], [0.66, 0, 8], [0.8, -3, 8]], boxes: [[0.16, 4], [0.4, 4], [0.7, 4]],
    cut: [0.55, 0.68, 1, 7], hazards: [[0.2, 'ball'], [0.76, 'ball']],
    decor: { sky: 'day', ground: 'grass', props: ['trees', 'flowers', 'pond', 'balloons', 'picnic'], road: '#6f7680', edge: ['#ffffff', '#ff5a36'] } },
  city: { name: 'Neon City', laps: 3, lap: 810, w: 8, verge: 1.2,
    p: [[0, 50], [0, 15], [0, -22], [0, -66], [14, -104], [54, -116], [100, -112], [128, -84], [126, -44], [98, -20, 3], [50, -16, 8], [0, -16, 10.5], [-50, -16, 8], [-96, -8, 3], [-122, 24], [-124, 76], [-100, 114], [-56, 126], [-14, 118], [0, 86]],
    ramps: [[0.45, 9, 1.8, 5], [0.86, 8, 1.6, 5]], pads: [[0.06, -3, 8], [0.29, 0, 8], [0.6, 0, 8], [0.685, 3, 8]], boxes: [[0.13, 4], [0.5, 4], [0.8, 4]],
    cut: [0.2, 0.33, 1, 8], hazards: [[0.4, 'barrier'], [0.74, 'barrier']],
    decor: { sky: 'night', ground: 'pavement', props: ['towers', 'signs', 'lamps', 'bridge'], road: '#2b2f45', edge: ['#29e6ff', '#ff3fb4'] } },
  volcano: { name: 'Lava Beach', laps: 3, lap: 1000, w: 8.5, verge: 4,
    p: [[0, 32], [0, -6], [-4, -50, 1], [-34, -90, 4], [-84, -104, 8], [-124, -78, 12], [-126, -34, 15], [-92, -12, 17], [-62, 14, 18], [-70, 54, 17], [-108, 74, 14], [-128, 112, 10], [-104, 150, 6], [-58, 154, 3], [-22, 130, 1], [26, 140, 0], [70, 158, 0], [120, 146, 0], [138, 104, 0], [112, 66, 0], [112, 24, 0], [138, -14, 0], [134, -62, 0], [98, -84, 0], [62, -62, 0], [56, -14, 0], [60, 34, 0], [56, 84, 0], [30, 110, 0], [3, 90, 0], [0, 62, 0]],
    ramps: [[0.47, 10, 2.2, 6], [0.705, 9, 1.8, 5], [0.885, 8, 1.6, 5]], pads: [[0.06, 0, 9], [0.45, 0, 8], [0.6, -3, 8], [0.8, 0, 8], [0.862, 2, 8]], boxes: [[0.11, 4], [0.3, 4], [0.52, 4], [0.76, 4]],
    cut: [0.28, 0.36, 1, 8], hazards: [[0.2, 'rock'], [0.62, 'rock']],
    decor: { sky: 'sunset', ground: 'sand', props: ['palms', 'sea', 'lava', 'rocks', 'huts'], road: '#8a6f5c', edge: ['#fff1c9', '#ff7a2f'], peak: { x: -96, z: 20, y: 60 } } },
  candy: { name: 'Candy Cosmos', laps: 3, lap: 830, w: 9, verge: 1.2,
    p: [[0, 40], [0, 4], [6, -42, 3], [38, -76, 7], [84, -76, 11], [114, -44, 14], [108, -2, 15], [70, 16, 14.5], [30, 14, 12.5], [-10, 12, 12], [-52, 6, 11.5], [-84, -20, 10], [-122, -24, 7], [-146, 8, 4], [-134, 48, 2], [-96, 66, 1], [-68, 104, 0], [-30, 122, 0], [-3, 104, 0], [0, 74, 0]],
    ramps: [[0.5, 9, 1.8, 5.5], [0.76, 10, 2.2, 6], [0.2, 8, 1.5, 5]], pads: [[0.07, 3, 8], [0.22, 0, 8], [0.35, 0, 8], [0.475, 0, 8], [0.86, 3, 8]], boxes: [[0.12, 4], [0.42, 4], [0.7, 4]],
    cut: [0.52, 0.62, -1, 8], hazards: [[0.3, 'candy'], [0.72, 'candy']],
    decor: { sky: 'space', ground: 'stars', props: ['lollipops', 'planets', 'donuts', 'sprinkles'], road: '#ff9ad5', edge: ['#ffffff', '#7af0ff'] } },
};

export const MODES = Object.entries(RAW).map(([id, t]) => ({ id, name: t.name }));
export const wrapAngle = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

/** A smooth closed curve through the points, as samples [x, z, y, w] about a metre apart. */
function trace(p, w) {
  const n = p.length, at = (i) => p[(i + n) % n], raw = [], F = 24;
  for (let i = 0; i < n; i++) for (let k = 0; k < F; k++) {
    const u = k / F, q = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    raw.push([0, 1, 2, 3].map((c) => {
      const [a, b, d, e] = q.map((v) => v[c] ?? (c === 3 ? w : 0));
      return 0.5 * (2 * b + (d - a) * u + (2 * a - 5 * b + 4 * d - e) * u * u + (3 * b - a - 3 * d + e) * u ** 3);
    }));
  }
  return raw;
}
const lengthOf = (r) => r.reduce((n, a, i) => { const b = r[(i + 1) % r.length]; return n + Math.hypot(b[0] - a[0], b[1] - a[1]); }, 0);
function even(r, count) { // the same curve with its points at equal distances
  const total = lengthOf(r), out = []; let i = 0, gone = 0;
  for (let k = 0; k < count; k++) {
    const want = (k * total) / count;
    for (;;) {
      const a = r[i % r.length], b = r[(i + 1) % r.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (gone + d >= want || i >= r.length - 1) { const u = d ? Math.min(1, (want - gone) / d) : 0; out.push(a.map((v, c) => v + (b[c] - v) * u)); break; }
      gone += d; i++;
    }
  }
  return out;
}
const soften = (r, times) => { for (; times > 0; times--) r = r.map((a, i) => { const b = r[(i + r.length - 1) % r.length], d = r[(i + 1) % r.length]; return a.map((v, c) => v * 0.5 + (b[c] + d[c]) * 0.25); }); return r; };

function build(id) {
  const t = RAW[id]; let r = soften(even(trace(t.p, t.w), 800), 260);
  const k = t.lap / lengthOf(r); r = r.map(([x, z, y, w]) => [x * k, z * k, Math.max(0, y), w]);
  const n = Math.round(t.lap); r = even(r, n); // one sample a metre
  const length = lengthOf(r), step = length / n, mod = (s) => ((s % length) + length) % length;
  const dirs = r.map((_, i) => { const a = r[(i + n - 1) % n], b = r[(i + 1) % n]; return Math.atan2(b[0] - a[0], a[1] - b[1]); });
  const bend = soften(dirs.map((_, i) => [wrapAngle(dirs[(i + 3) % n] - dirs[(i + n - 3) % n]) / (6 * step)]), 30).map((v) => v[0]); // turn per metre
  const banks = bend.map((c) => Math.max(-0.2, Math.min(0.2, c * 5)));
  const at = (s) => {
    const f = mod(s) / step, i = Math.floor(f) % n, j = (i + 1) % n, u = f - Math.floor(f), mix = (a, b) => a + (b - a) * u;
    return { x: mix(r[i][0], r[j][0]), y: mix(r[i][2], r[j][2]), z: mix(r[i][1], r[j][1]), dir: wrapAngle(dirs[i] + wrapAngle(dirs[j] - dirs[i]) * u), w: mix(r[i][3], r[j][3]), bank: mix(banks[i], banks[j]), bend: mix(bend[i], bend[j]) };
  };
  /** Where is this spot on the lap? hint: the last known s, so that a bridge is never mistaken for the road below. d = metres from the centreline. */
  const near = (x, z, hint = null) => {
    let best = Infinity, b = 0; const mid = hint === null ? 0 : Math.round(mod(hint) / step), from = hint === null ? 0 : mid - 25, to = hint === null ? n - 1 : mid + 25;
    for (let q = from; q <= to; q++) { const i = (q + n) % n, d = (r[i][0] - x) ** 2 + (r[i][1] - z) ** 2; if (d < best) { best = d; b = i; } }
    const dx = x - r[b][0], dz = z - r[b][1], sd = Math.sin(dirs[b]), cd = Math.cos(dirs[b]), along = Math.max(-2, Math.min(2, dx * sd - dz * cd));
    const s = mod(b * step + along), c = at(s), off = (x - c.x) * Math.cos(c.dir) + (z - c.z) * Math.sin(c.dir);
    return { s, off, d: Math.hypot(x - c.x, z - c.z) };
  };
  const place = (f) => Math.round(f * length * 10) / 10;
  // A shortcut: a paved lane beside the road on the inside of a bend, extra metres wide. side 1 = right, -1 = left.
  const cut = t.cut ? { s0: place(t.cut[0]), s1: place(t.cut[1]), side: t.cut[2], extra: t.cut[3] } : null;
  if (cut) cut.len = cut.s1 - cut.s0;
  /** How far into the shortcut a spot is, 0 outside .. 1 well inside, with soft ends so it is easy to join. */
  const cutAt = (s, off) => {
    if (!cut || off * cut.side < at(s).w - 0.6) return 0;
    const u = mod(s - cut.s0); if (u > cut.len) return 0;
    const edge = Math.min(1, u / 12, (cut.len - u) / 12);
    const across = Math.min(1, (off * cut.side - at(s).w + 0.6) / 1.5);
    return Math.max(0, edge) * Math.max(0, across);
  };
  /** Extra room beside the road on this side, for the shortcut. */
  const cutRoom = (s, off) => { if (!cut || off * cut.side <= 0) return 0; const u = mod(s - cut.s0); return u <= cut.len ? cut.extra * Math.min(1, u / 12, (cut.len - u) / 12) : 0; };
  // Moving hazards: they slide across the road and back. Touching one slows you for a moment, never a spin.
  const hazards = (t.hazards ?? []).map(([f, kind], i) => ({ s: place(f), kind, phase: i * 1.7 }));
  const ramps = t.ramps.map(([f, len, h, w]) => ({ s: place(f), len, h, w })); // rises over len metres, then ends in the air; w = half its width
  const pads = t.pads.map(([f, off, len]) => ({ s: place(f), off, len, w: 1.7 })); // w = half its width
  const boxes = t.boxes.map(([f, many]) => ({ s: place(f), offs: Array.from({ length: many }, (_, i) => (i - (many - 1) / 2) * 3.4) })); // flat list: row by row
  /** Height of the ground, with the slope of the bank and the ramps. */
  const ground = (s, off, c = at(s)) => {
    let y = c.y - Math.sin(c.bank) * Math.max(-c.w - 1, Math.min(c.w + 1, off));
    for (const p of ramps) { const u = mod(s - p.s); if (u <= p.len && Math.abs(off) <= p.w) y += (p.h * u) / p.len; }
    return y;
  };
  const spot = (s, off) => { const c = at(s); return { x: c.x + Math.cos(c.dir) * off, z: c.z + Math.sin(c.dir) * off, y: ground(s, off, c), dir: c.dir }; };
  // The grid: pairs behind the start line, index 0 in front.
  const grid = Array.from({ length: 12 }, (_, i) => ({ s: mod(-6 - Math.floor(i / 3) * 3.6), off: (i % 3 - 1) * 3.4 }));
  return { id, name: t.name, laps: t.laps, verge: t.verge, w: t.w, cut, cutAt, cutRoom, hazards, length, points: r.map(([x, z, y, w]) => ({ x, z, y, w })), ramps, pads, boxes, grid, decor: t.decor, at, near, ground, spot, mod,
    boxCount: boxes.reduce((m, b) => m + b.offs.length, 0) };
}

const made = new Map();
export function trackOf(id) { if (!Object.hasOwn(RAW, id)) id = 'park'; if (!made.has(id)) made.set(id, build(id)); return made.get(id); }
/** Everything about each track, built when first asked for. */
export const TRACKS = Object.defineProperties({}, Object.fromEntries(Object.keys(RAW).map((id) => [id, { enumerable: true, get: () => trackOf(id) }])));
