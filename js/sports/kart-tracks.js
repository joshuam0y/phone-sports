// The eight kart tracks: plain data and the questions the rules and the scene ask about them. Pure, no three.js.
// Directions: dir in radians, 0 = -z, positive turns right. Forward is (sin dir, -cos dir), right is (cos dir, sin dir).
// s = metres along the lap (0 = the start line), off = metres to the right of the centreline, w = half the width of the road.
// verge = metres of slow ground beside the road before the soft fence. bank > 0 = the right side is lower (a right turn).

// Things only some tracks have (all optional):
//   jumps [place, run, height, gap, seconds]: the whole road curls up and ends; everybody is thrown over the gap and always lands behind it.
//   low [from, to, pull]: low gravity on this stretch. falls [place, period, phase]: rocks fall there, a ring on the road warns first.
//   swings [place, period, phase]: a pendulum over the road. split: a solid wall between the road and the shortcut, this far from its ends.
//   bank [gain, most]: steeper bends. coast: how much a slope down speeds everybody up. steep: how steep the road may get.
//   secret [from, to, side]: a second, narrow lane behind a hedge, on the inside of a long bend. No sign says so; it saves about a second.
//   A ramp with a fifth value of 1 is a big one: time for a double trick.
// p: [x, z, y, w] in driving order; the size is scaled so that a lap is `lap` metres. Places along the lap are parts of it (0..1).
const RAW = {
  park: { name: 'Sunny Park', laps: 3, lap: 800, w: 8.5, verge: 5,
    p: [[0, 40], [0, 0], [0, -40, 1], [10, -85, 3], [48, -112, 5], [92, -100, 4], [108, -60, 2], [92, -22, 1], [98, 16, 0], [138, 38, 0], [150, 78, 1], [122, 112, 2], [76, 112, 1], [44, 92, 0], [12, 80, 0]],
    secret: [0.256, 0.376, 1], ramps: [[0.435, 9, 1.7, 5.5], [0.64, 13, 3.4, 5, 1]], pads: [[0.1, 0, 9], [0.5, 3, 8], [0.66, 0, 8], [0.8, -3, 8]], boxes: [[0.16, 4], [0.4, 4], [0.7, 4]],
    cut: [0.55, 0.68, 1, 7], hazards: [[0.2, 'ball'], [0.76, 'ball']],
    decor: { sky: 'day', ground: 'grass', props: ['trees', 'flowers', 'pond', 'balloons', 'picnic'], road: '#6f7680', edge: ['#ffffff', '#ff5a36'] } },
  city: { name: 'Neon City', laps: 3, lap: 810, w: 8, verge: 1.2,
    p: [[0, 50], [0, 15], [0, -22], [0, -66], [14, -104], [54, -116], [100, -112], [128, -84], [126, -44], [98, -20, 3], [50, -16, 8], [0, -16, 10.5], [-50, -16, 8], [-96, -8, 3], [-122, 24], [-124, 76], [-100, 114], [-56, 126], [-14, 118], [0, 86]],
    secret: [0.59, 0.71, -1], ramps: [[0.45, 13, 3.6, 5, 1], [0.86, 8, 1.6, 5]], pads: [[0.06, -3, 8], [0.29, 0, 8], [0.6, 0, 8], [0.685, 3, 8]], boxes: [[0.13, 4], [0.5, 4], [0.8, 4]],
    cut: [0.2, 0.33, 1, 8], hazards: [[0.4, 'barrier'], [0.74, 'barrier']],
    decor: { sky: 'night', ground: 'pavement', props: ['towers', 'signs', 'lamps', 'bridge'], road: '#2b2f45', edge: ['#29e6ff', '#ff3fb4'] } },
  volcano: { name: 'Lava Beach', laps: 3, lap: 1000, w: 8.5, verge: 4,
    p: [[0, 32], [0, -6], [-4, -50, 1], [-34, -90, 4], [-84, -104, 8], [-124, -78, 12], [-126, -34, 15], [-92, -12, 17], [-62, 14, 18], [-70, 54, 17], [-108, 74, 14], [-128, 112, 10], [-104, 150, 6], [-58, 154, 3], [-22, 130, 1], [26, 140, 0], [70, 158, 0], [120, 146, 0], [138, 104, 0], [112, 66, 0], [112, 24, 0], [138, -14, 0], [134, -62, 0], [98, -84, 0], [62, -62, 0], [56, -14, 0], [60, 34, 0], [56, 84, 0], [30, 110, 0], [3, 90, 0], [0, 62, 0]],
    secret: [0.055, 0.15, -1], ramps: [[0.47, 13, 3.7, 6, 1], [0.705, 9, 1.8, 5], [0.885, 8, 1.6, 5]], pads: [[0.06, 0, 9], [0.45, 0, 8], [0.6, -3, 8], [0.8, 0, 8], [0.862, 2, 8]], boxes: [[0.11, 4], [0.3, 4], [0.52, 4], [0.76, 4]],
    cut: [0.28, 0.36, 1, 8], hazards: [[0.2, 'rock'], [0.62, 'rock']],
    decor: { sky: 'sunset', ground: 'sand', props: ['palms', 'sea', 'lava', 'rocks', 'huts'], road: '#8a6f5c', edge: ['#fff1c9', '#ff7a2f'], peak: { x: -96, z: 20, y: 60 } } },
  candy: { name: 'Candy Cosmos', laps: 3, lap: 830, w: 9, verge: 1.2,
    p: [[0, 40], [0, 4], [6, -42, 3], [38, -76, 7], [84, -76, 11], [114, -44, 14], [108, -2, 15], [70, 16, 14.5], [30, 14, 12.5], [-10, 12, 12], [-52, 6, 11.5], [-84, -20, 10], [-122, -24, 7], [-146, 8, 4], [-134, 48, 2], [-96, 66, 1], [-68, 104, 0], [-30, 122, 0], [-3, 104, 0], [0, 74, 0]],
    secret: [0.335, 0.455, 1], ramps: [[0.5, 13, 3.6, 5.5, 1], [0.76, 10, 2.2, 6], [0.2, 8, 1.5, 5]], pads: [[0.07, 3, 8], [0.22, 0, 8], [0.35, 0, 8], [0.475, 0, 8], [0.86, 3, 8]], boxes: [[0.12, 4], [0.42, 4], [0.7, 4]],
    cut: [0.52, 0.62, -1, 8], hazards: [[0.3, 'candy'], [0.72, 'candy']],
    decor: { sky: 'space', ground: 'stars', props: ['lollipops', 'planets', 'donuts', 'sprinkles'], road: '#ff9ad5', edge: ['#ffffff', '#7af0ff'] } },
  moon: { name: 'Moon Station', laps: 3, lap: 860, w: 8.5, verge: 2,
    p: [[0, 70], [0, 30], [0, -4], [1, -40, 0], [16, -80, 2], [54, -104, 6], [96, -96, 10], [120, -60, 13], [122, -14, 14], [116, 30, 14], [88, 62, 13], [46, 54, 12], [10, 24, 11], [-28, -6, 10], [-70, -26, 8], [-112, -14, 6], [-134, 24, 4], [-128, 70, 2], [-100, 108, 0], [-56, 132, 0], [-14, 126, 0], [0, 100, 0]],
    secret: [0.198, 0.312, 1], ramps: [[0.348, 9, 1.8, 5.5], [0.545, 9, 1.8, 5.5], [0.835, 9, 1.8, 5.5]], pads: [[0.06, 0, 9], [0.255, 2, 8], [0.28, 0, 8], [0.305, -2, 8], [0.33, 0, 8], [0.505, -2, 8], [0.526, 0, 8], [0.8, 0, 8]], boxes: [[0.12, 4], [0.47, 4], [0.67, 4]],
    cut: [0.69, 0.79, -1, 8], hazards: [[0.17, 'robot'], [0.9, 'robot']], low: [[0.345, 0.445, 0.42], [0.54, 0.65, 0.42]],
    decor: { sky: 'moon', ground: 'moon', props: ['station', 'craters', 'rings'], road: '#1d2c5e', edge: ['#e8f6ff', '#3fd0ff'] } },
  crater: { name: 'Fire Mountain', laps: 3, lap: 880, w: 8.5, verge: 2.5,
    p: [[90, 58], [90, 24], [90, -8], [88, -44, 1], [62, -84, 3], [16, -100, 6], [-34, -96, 9], [-78, -72, 12], [-96, -34, 15], [-76, -4, 17], [-36, 0, 19], [0, 0, 19.5], [36, 0, 18], [90, 0, 9.5], [130, 6, 5], [158, 34, 2], [160, 78, 0], [142, 116, 0], [112, 124, 0], [92, 98, 0]],
    secret: [0.797, 0.88, 1], ramps: [[0.14, 9, 1.8, 5], [0.7, 8, 1.4, 5]], pads: [[0.06, 0, 9], [0.23, 0, 8], [0.5, 0, 9], [0.68, 0, 8], [0.88, 3, 8]], boxes: [[0.1, 4], [0.35, 4], [0.64, 4], [0.84, 4]],
    cut: [0.37, 0.48, -1, 8], hazards: [[0.2, 'rock'], [0.77, 'rock']], jumps: [[0.537, 16, 2, 30, 1.5]], falls: [[0.26, 5.5, 0], [0.295, 6.5, 2.4], [0.325, 5.5, 3.6], [0.8, 6, 1.2], [0.87, 6.5, 4]],
    decor: { sky: 'ember', ground: 'lava', props: ['lava', 'crater'], road: '#4a4048', edge: ['#ffe2b0', '#ff6a1f'] } },
  castle: { name: 'Spooky Castle', laps: 3, lap: 850, w: 8.5, verge: 3.5,
    p: [[0, 60], [0, 20], [0, -24], [-12, -66, 2], [-48, -92, 4], [-92, -84, 6], [-116, -48, 7], [-108, -6, 7], [-76, 20, 6], [-62, 54, 4], [-84, 92, 2], [-78, 132, 1], [-40, 150, 0], [-6, 130, 0], [0, 96, 0]],
    secret: [0.753, 0.866, -1], ramps: [[0.236, 9, 1.8, 5.5], [0.655, 9, 1.8, 5.5]], pads: [[0.06, 0, 9], [0.345, -13.4, 8], [0.4, -13.4, 8], [0.62, 0, 8], [0.86, -3, 8]], boxes: [[0.165, 4], [0.465, 4], [0.76, 4]],
    cut: [0.29, 0.445, -1, 9], split: 22, jumps: [[0.095, 14, 2, 30, 1.5]], hazards: [[0.2, 'ghost'], [0.9, 'ghost']], swings: [[0.505, 4.4, 0], [0.54, 4.4, 1.6], [0.575, 4.4, 3.2]],
    decor: { sky: 'spooky', ground: 'grass', props: ['castle', 'pumpkins'], road: '#57566e', edge: ['#e9e2ff', '#8dff6a'] } },
  coaster: { name: 'Coaster City', laps: 3, lap: 880, w: 8, verge: 1.4, bank: [11, 0.36], coast: 0.8, steep: 0.34,
    p: [[0, 88], [0, 48], [0, 8, 0], [0, -30, 10], [3, -72, 22], [28, -106, 25], [68, -112, 25], [100, -88, 18], [110, -48, 4], [108, -6, 2], [90, 32, 7], [50, 44, 13], [0, 44, 14.5], [-50, 44, 14], [-90, 56, 9], [-108, 92, 0], [-90, 130, 0], [-50, 146, 0], [-14, 134, 0]],
    secret: [0.24, 0.349, 1], ramps: [[0.396, 9, 1.5, 5], [0.685, 8, 1.5, 5]], pads: [[0.06, 0, 9], [0.09, 0, 8], [0.375, 0, 9], [0.565, 0, 8], [0.73, 0, 8]], boxes: [[0.21, 4], [0.45, 4], [0.76, 4]],
    cut: [0.78, 0.9, -1, 8], hazards: [[0.48, 'cup'], [0.93, 'cup']], jumps: [[0.604, 14, 1.8, 28, 1.4]],
    decor: { sky: 'fair', ground: 'plaza', props: ['wheel', 'tents', 'houses'], road: '#b5654a', edge: ['#fffaf0', '#19b5b1'] } },
};

// Not in the list of tracks: a small round beach road for the battle, wide enough for everybody. Its look is in kart-arena.js.
const half = (x, z, k) => Array.from({ length: 7 }, (_, i) => { const a = i / 6 * Math.PI; return [x === 0 ? 36 - Math.cos(a) * 36 : 36 + Math.cos(a) * 36, z + k * Math.sin(a) * 36]; }); // half a circle at one end
const ARENA = { name: 'Flamingo Bay', laps: 3, lap: 370, w: 13, verge: 2,
  p: [-10, -20, -30].map((z) => [0, z]).concat(half(0, -36, -1), [-30, -20, -10, 0, 10, 20, 30].map((z) => [72, z]), half(72, 36, 1), [30, 20, 10, 0].map((z) => [0, z])),
  ramps: [[0.45, 9, 1.6, 4]], pads: [[0.1, -8, 8], [0.62, 8, 8]], boxes: [[0.14, 5], [0.32, 5], [0.54, 5], [0.7, 5], [0.88, 5]],
  decor: { sky: 'sunset', ground: 'sand', props: ['palms'], road: '#ffc9b0', edge: ['#ffffff', '#19b5b1'] } };
const spec = (id) => (id === 'arena' ? ARENA : RAW[id]);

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
  const t = spec(id); let r = soften(even(trace(t.p, t.w), 800), 260);
  const k = t.lap / lengthOf(r); r = r.map(([x, z, y, w]) => [x * k, z * k, Math.max(0, y), w]);
  const n = Math.round(t.lap); r = even(r, n); // one sample a metre
  const length = lengthOf(r), step = length / n, mod = (s) => ((s % length) + length) % length;
  const dirs = r.map((_, i) => { const a = r[(i + n - 1) % n], b = r[(i + 1) % n]; return Math.atan2(b[0] - a[0], a[1] - b[1]); });
  const bend = soften(dirs.map((_, i) => [wrapAngle(dirs[(i + 3) % n] - dirs[(i + n - 3) % n]) / (6 * step)]), 30).map((v) => v[0]); // turn per metre
  const [lean, most] = t.bank ?? [5, 0.2], banks = bend.map((c) => Math.max(-most, Math.min(most, c * lean)));
  const at = (s) => {
    const f = mod(s) / step, i = Math.floor(f) % n, j = (i + 1) % n, u = f - Math.floor(f), mix = (a, b) => a + (b - a) * u;
    return { x: mix(r[i][0], r[j][0]), y: mix(r[i][2], r[j][2]), z: mix(r[i][1], r[j][1]), dir: wrapAngle(dirs[i] + wrapAngle(dirs[j] - dirs[i]) * u), w: mix(r[i][3], r[j][3]), bank: mix(banks[i], banks[j]), bend: mix(bend[i], bend[j]) };
  };
  /** Where is this spot on the lap? hint: the last known s, so that a bridge is never mistaken for the road below. d = metres from the centreline. */
  const near = (x, z, hint = null) => {
    let best = Infinity, b = 0; const mid = hint === null ? 0 : Math.round(mod(hint) / step), from = hint === null ? 0 : mid - 25, to = hint === null ? n - 1 : mid + 25;
    for (let q = from; q <= to; q++) { const i = (q + n) % n, d = (r[i][0] - x) ** 2 + (r[i][1] - z) ** 2; if (d < best) { best = d; b = i; } }
    const dx = x - r[b][0], dz = z - r[b][1], sd = Math.sin(dirs[b]), cd = Math.cos(dirs[b]), tight = Math.max(0.3, 1 - (dx * cd + dz * sd) * bend[b]), along = Math.max(-2, Math.min(2, (dx * sd - dz * cd) / tight)); // beside a bend a metre there is more or less than one in the middle
    const s = mod(b * step + along), c = at(s), off = (x - c.x) * Math.cos(c.dir) + (z - c.z) * Math.sin(c.dir);
    return { s, off, d: Math.hypot(x - c.x, z - c.z) };
  };
  const place = (f) => Math.round(f * length * 10) / 10;
  // A shortcut: a paved lane beside the road on the inside of a bend, extra metres wide. side 1 = right, -1 = left.
  const cut = t.cut ? { s0: place(t.cut[0]), s1: place(t.cut[1]), side: t.cut[2], extra: t.cut[3] } : null;
  if (cut) cut.len = cut.s1 - cut.s0;
  // The hidden lane: the hedge beside it starts as a point after `mouth` metres and is as solid as a wall. half = room to each side of its middle.
  const secret = t.secret ? { s0: place(t.secret[0]), s1: place(t.secret[1]), side: t.secret[2], extra: 9.4 - t.verge, mouth: 30, open: 5 } : null;
  if (secret) secret.len = secret.s1 - secret.s0;
  const lanes = [cut, secret].filter(Boolean);
  /** How far into a shortcut a spot is, 0 outside .. 1 well inside, with soft ends so it is easy to join. */
  const cutAt = (s, off) => {
    for (const q of lanes) {
      const u = mod(s - q.s0); if (u > q.len || off * q.side < at(s).w - 0.6) continue;
      const edge = Math.min(1, u / 12, (q.len - u) / 12), across = Math.min(1, (off * q.side - at(s).w + 0.6) / 1.5);
      return Math.max(0, edge) * Math.max(0, across);
    }
    return 0;
  };
  /** Extra room beside the road on this side, for the shortcuts. */
  const cutRoom = (s, off) => { for (const q of lanes) { const u = mod(s - q.s0); if (u <= q.len && off * q.side > 0) return q.extra * Math.min(1, u / (q.open ?? 12), (q.len - u) / 12); } return 0; };
  // Moving hazards: they slide across the road and back. Touching one slows you for a moment, never a spin.
  const hazards = (t.hazards ?? []).map(([f, kind], i) => ({ s: place(f), kind, phase: i * 1.7 }));
  const ramps = t.ramps.map(([f, len, h, w, big]) => ({ s: place(f), len, h, w, big: Boolean(big) })); // rises over len metres, then ends in the air; w = half its width
  const pads = t.pads.map(([f, off, len]) => ({ s: place(f), off, len, w: 1.7 })) // w = half its width
    .concat(secret ? [0.4, 0.72].map((f) => ({ s: secret.s0 + secret.len * f, off: secret.side * (t.w + 5.2), len: 8, w: 1.7 })) : []); // two in the hidden lane
  const boxes = t.boxes.map(([f, many]) => ({ s: place(f), offs: Array.from({ length: many }, (_, i) => (i - (many - 1) / 2) * 3.4) })); // flat list: row by row
  // The big jumps: the road curls up over the last `run` metres before the lip at s. Then nothing for `gap` metres.
  const jumps = (t.jumps ?? []).map(([f, run, h, gap, time]) => ({ s: place(f), run, h, gap, time }));
  const lift = (s) => { let y = 0; for (const j of jumps) { const u = mod(s - j.s + j.run); if (u <= j.run) y += j.h * (u / j.run) ** 2; } return y; };
  /** The jump whose gap is at this place, or null: there is no road here. */
  const gapAt = (s) => { for (const j of jumps) { const u = mod(s - j.s); if (u > 0 && u < j.gap) return j; } return null; };
  const low = (t.low ?? []).map(([a, b, pull]) => ({ s0: place(a), len: place(b) - place(a), pull }));
  /** How hard things fall here: 1 everywhere, less on a low gravity stretch, with soft ends. */
  const pull = (s) => { for (const z of low) { const u = mod(s - z.s0); if (u < z.len) return 1 + (z.pull - 1) * Math.min(1, u / 8, (z.len - u) / 8); } return 1; };
  const falls = (t.falls ?? []).map(([f, period, phase], i) => ({ i, s: place(f), period, phase }));
  const swings = (t.swings ?? []).map(([f, period, phase]) => ({ s: place(f), kind: 'swing', period, phase }));
  // The wall between road and shortcut: it starts as a point, so whoever comes straight at it is led past on one side.
  const split = cut && t.split ? { s0: cut.s0 + t.split, len: cut.len - t.split * 2, side: cut.side } : null;
  /** The wall at this place: at = its middle (metres right of the centreline), room = how near the middle of a kart may come. Null: no wall. */
  // room: how near the middle of a kart may come. It is full where the drawn wall begins, so nobody drives through its first stones.
  const splitAt = (s) => { if (!split) return null; const u = mod(s - split.s0 + 8); if (u >= split.len + 16) return null; return { at: split.side * (at(s).w + 0.6), room: 1.45 * Math.min(1, u / 8, (split.len + 16 - u) / 8) }; };
  /** The hedge of the hidden lane, in the same words; side = where the lane is. */
  const hedgeAt = (s) => { if (!secret) return null; const m = secret.mouth, long = secret.len - m * 2, u = mod(s - secret.s0 - m + 6); return u >= long + 12 ? null : { at: secret.side * (at(s).w + 0.6), room: 1.45 * Math.min(1, u / 8, (long + 12 - u) / 8), side: secret.side }; };
  /** Either of the two walls beside a shortcut. */
  const wallAt = (s) => { const q = splitAt(s); return q ? { ...q, side: split.side } : hedgeAt(s); };
  /** Is this the way into a shortcut? Its side, or 0. */
  const mouthAt = (s) => { for (const q of lanes) if (mod(s - q.s0 + 6) < (q === secret ? q.mouth : 24) + 6) return q.side; return 0; };
  /** Height of the ground, with the slope of the bank and the ramps. */
  const ground = (s, off, c = at(s)) => {
    let y = c.y - Math.sin(c.bank) * Math.max(-c.w - 1, Math.min(c.w + 1, off)) + (jumps.length ? lift(s) : 0);
    for (const p of ramps) { const u = mod(s - p.s); if (u <= p.len && Math.abs(off) <= p.w) y += (p.h * u) / p.len; }
    return y;
  };
  const spot = (s, off) => { const c = at(s); return { x: c.x + Math.cos(c.dir) * off, z: c.z + Math.sin(c.dir) * off, y: ground(s, off, c), dir: c.dir }; };
  // The grid: pairs behind the start line, index 0 in front.
  const grid = Array.from({ length: 12 }, (_, i) => ({ s: mod(-6 - Math.floor(i / 3) * 3.6), off: (i % 3 - 1) * 3.4 }));
  return { id, name: t.name, laps: t.laps, verge: t.verge, w: t.w, cut, cutAt, cutRoom, hazards, length, points: r.map(([x, z, y, w]) => ({ x, z, y, w })), ramps, pads, boxes, grid, jumps, lift, gapAt, low, pull, falls, swings, split, splitAt, secret, hedgeAt, wallAt, mouthAt, blocks: [...hazards, ...swings], coast: t.coast ?? 0, steep: t.steep ?? 0.2, bankMost: most, decor: t.decor, at, near, ground, spot, mod,
    boxCount: boxes.reduce((m, b) => m + b.offs.length, 0) };
}

const made = new Map();
export function trackOf(id) { if (id !== 'arena' && !Object.hasOwn(RAW, id)) id = 'park'; if (!made.has(id)) made.set(id, build(id)); return made.get(id); }
/** Everything about each track, built when first asked for. */
export const TRACKS = Object.defineProperties({}, Object.fromEntries(Object.keys(RAW).map((id) => [id, { enumerable: true, get: () => trackOf(id) }])));
