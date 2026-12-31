// The computers at the wheel. Everyone has a skill of their own and a way of driving, both drawn anew for every race (a grand prix keeps its
// drivers), so there is always somebody fast, somebody slow and somebody silly, and you never know who or where.

// lane: how far from the middle they like to drive, as a share of 9 m. stay: how long before they change their mind. line: 1 cuts the inside of a bend, below
// 0 runs wide. slide: how often they drift through a bend. slips: mistakes a minute. swing: how much their speed comes and goes. cut: how gladly they take a shortcut.
// hold: how long they keep an item, 1 is normal. shove: goes for whoever is next to it; below 0 makes room. flips: how often they show off in the air. start: chance of a flying start.
export const STYLES = {
  racer: { lane: 0.5, stay: [1.6, 3], line: 0.8, slide: 0.85, slips: 0.8, swing: 0.016, cut: 1.2, hold: 0.9, shove: 0, flips: 0.7, start: 0.5 },
  bully: { lane: 0.9, stay: [1.2, 3.2], line: 0.3, slide: 0.4, slips: 1.6, swing: 0.022, cut: 0.6, hold: 0.5, shove: 1, flips: 0.8, start: 0.35 },
  careful: { lane: 0.45, stay: [2.5, 5.5], line: 0, slide: 0.1, slips: 0.5, swing: 0.01, cut: 0.2, hold: 1.6, shove: -1, flips: 0.3, start: 0.1 },
  wild: { lane: 1.35, stay: [0.7, 2.2], line: -0.2, slide: 0.7, slips: 3.4, swing: 0.045, cut: 2.2, hold: 0.35, shove: 0.35, flips: 3, start: 0.4 },
  sly: { lane: 0.8, stay: [1.5, 4], line: 0.5, slide: 0.5, slips: 1.2, swing: 0.02, cut: 2, hold: 2.2, shove: 0, flips: 0.8, start: 0.3 },
  dreamer: { lane: 1.1, stay: [2.5, 6], line: -0.6, slide: 0.25, slips: 2.6, swing: 0.034, cut: 0.7, hold: 2.6, shove: 0, flips: 1, start: 0.05 },
};
const KINDS = Object.keys(STYLES);

/** Drivers for this many computers: skills spread over the whole range from 0 to 1, and as many different ways of driving as possible. */
export function pickDrivers(n, random) {
  const mix = (list) => list.map((v) => [random(), v]).sort((a, b) => a[0] - b[0]).map((v) => v[1]);
  const skills = mix(Array.from({ length: n }, (_, i) => (i + 0.15 + 0.7 * random()) / Math.max(1, n)));
  let bag = [];
  return skills.map((skill) => { if (!bag.length) bag = mix(KINDS); return { style: bag.pop(), skill }; });
}

/** What one driver carries through a race. */
export function newMind({ style = 'racer', skill = 0.5 } = {}, random = Math.random) {
  const s = STYLES[style] ?? STYLES.racer;
  return { ...s, style, skill, form: 0, aim: 0, formFor: 0, today: (random() - 0.5) * 0.024, slip: 0, slipTo: 0, slipIn: 4 + random() * 12, bend: 0, slides: false, pads: random() < 0.5, wary: random() < 0.4 + 0.5 * skill,
    look: 8 + random() * 3, grip: 1.9 + 0.5 * skill + random() * 0.3, sway: (1 - skill) * 0.12 * random(), beat: random() * 6, lap: 0, split: false, secret: false, cross: 0, calm: 0 };
}

/** Moods and mistakes. Returns what is added to the wheel. bend: the road where the kart is; safe: there is room for a mistake here. */
export function moods(m, dt, { bend, lap, clock, safe }, random) {
  if ((m.formFor -= dt) <= 0) { m.formFor = 4 + random() * 9; m.aim = (random() * 2 - 1) * m.swing; }
  m.form += (m.aim - m.form) * (1 - Math.exp(-dt * 0.7));
  if (lap !== m.lap) { m.lap = lap; m.split = random() < 0.15 * m.cut; m.secret = random() < 0.065 * m.cut; }
  const way = Math.abs(bend) > 0.01 ? Math.sign(bend) : 0;
  if (way !== m.bend) { m.bend = way; m.slides = way !== 0 && random() < m.slide * (0.5 + 0.6 * m.skill); }
  m.slip = Math.max(0, m.slip - dt);
  if ((m.slipIn -= dt * m.slips * (1.5 - m.skill)) <= 0) {
    if (safe) { m.slipIn = 25 + random() * 55; m.slip = 0.45 + random() * 0.5; m.slipTo = (way ? -way : random() < 0.5 ? -1 : 1) * (0.35 + random() * 0.35); } else m.slipIn = 0.3;
  }
  return Math.sin(clock * 2.3 + m.beat) * m.sway + (m.slip > 0 ? m.slipTo : 0);
}
