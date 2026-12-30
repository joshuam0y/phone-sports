// A friend's computer in another city, without a network: the host's pictures travel over a made-up line with delay, jitter and loss,
// and we look at what the friend sees and how their swings are judged. Everything runs on a made-up clock, so it is the same every time.
// `before`: the way it was up to 4.17 (whole pictures 15 times a second, one after the other, played as they come).
import { createFrames, createFrameReader } from '../js/frames.js';
import { Playout } from '../js/playout.js';
import { rng } from '../js/scene-util.js';

export const LINES = { near: { delay: 5, jitter: 3, loss: 0 }, 40: { delay: 40, jitter: 10, loss: 0.01 }, 90: { delay: 90, jitter: 25, loss: 0.02 }, 150: { delay: 150, jitter: 40, loss: 0.03 } };

/** One direction of a line. sure: a lost packet is sent again and holds up everything behind it. */
export function createLine({ delay, jitter, loss }, random) {
  const going = [];
  let free = 0;
  const way = () => delay + random() * random() * jitter * 2;
  return {
    sure(msg, now) {
      let at = now + way();
      while (random() < loss) at += 2 * delay + 60; // noticed, asked for, sent again
      free = Math.max(free, at); going.push({ at: free, msg });
    },
    fast(msg, now) { if (random() >= loss) going.push({ at: now + way(), msg }); },
    arrived(now) { const out = going.filter((g) => g.at <= now).sort((a, b) => a.at - b.at); for (const g of out) going.splice(going.indexOf(g), 1); return out.map((g) => g.msg); },
  };
}

/** The old two-picture mirror, for one moving number. */
class OldMirror {
  constructor() { this.a = this.b = null; this.at = 0; this.gap = 0.05; }
  push(v) { this.a = this.now() ?? v; this.b = v; if (this.at) this.gap = Math.max(0.03, Math.min(0.2, this.gap + (this.at - this.gap) * 0.2)); this.at = 0; }
  tick(dt) { this.at += dt; }
  now() { return this.b === null ? null : this.a + (this.b - this.a) * Math.min(1, this.at / (this.gap * 1.1)); }
}

/** snap(ms): the picture at that moment. What is shown is followed by a value that says when it was made. */
export function watchFar({ line, before = false, seconds = 40, seed = 1, snap = () => ({}) }) {
  const random = rng(seed), down = createLine(line, random), up = createLine(line, random), playout = new Playout(), old = new OldMirror(), list = [];
  let now = 0, bytes = 0, sent = 0, got = 0, oldAt = 0, shown = null;
  const count = (msg) => { bytes += (typeof msg === 'string' ? msg : JSON.stringify(msg)).length; sent++; };
  const host = createFrames({ sure(msg) { count(msg); down.sure(JSON.stringify(msg), now); }, fast(text) { count(text); down.fast(text, now); return true; } });
  const AWAY = 5_000_000; // the friend's clock says something else
  const reader = createFrameReader({ say: (msg) => up.sure(msg, now) });
  if (!before) reader.hello();
  const ages = [], steps = [], late = [];
  for (let i = 0; i < seconds * 60; i++) {
    now = i * 1000 / 60;
    const pic = { ...snap(now), made: now };
    if (before) { if (now - oldAt > 50.1) { oldAt = now; const msg = { t: 'snap', ...pic }; count(msg); down.sure(JSON.stringify(msg), now); } } else {
      for (const msg of up.arrived(now)) host.seen(msg, now);
      host.push(pic, now, false);
    }
    // At the friend's: their screen draws at its own moments.
    const there = now + 7;
    for (const text of down.arrived(there)) {
      const msg = JSON.parse(text);
      if (before) { got++; old.push(msg.made); continue; }
      const whole = reader.take(msg, there + AWAY, playout.behind);
      if (whole?.t === 'snap') { got++; playout.hear(whole.at, there + AWAY); list.push({ at: whole.at, made: whole.made, whole }); }
    }
    let made;
    if (before) { old.tick(1 / 60); made = old.now(); } else {
      playout.tick(there + AWAY);
      while (list.length > 1 && list[1].at <= playout.time) list.shift();
      const [a, b] = list;
      made = !a ? null : !b || playout.time <= a.at ? a.made : a.made + (b.made - a.made) * (playout.time - a.at) / (b.at - a.at);
    }
    if (made === null) continue;
    if (now > 5000) { ages.push(there - made); if (shown !== null) steps.push(made - shown); late.push(host.late * 1000); }
    shown = made;
  }
  const sorted = [...ages].sort((a, b) => a - b), mean = ages.reduce((a, b) => a + b, 0) / ages.length;
  return {
    age: Math.round(mean), worst: Math.round(sorted[Math.floor(sorted.length * 0.99)]),
    wobble: Math.round(Math.sqrt(ages.reduce((s, a) => s + (a - mean) ** 2, 0) / ages.length)),
    stuck: Math.round(steps.filter((s) => s < 2).length / steps.length * 1000) / 10, // % of drawn pictures in which nothing moved
    perSecond: Math.round(sent / seconds), size: Math.round(bytes / sent), kilobytes: Math.round(bytes / seconds / 100) / 10, got,
    ages, late, // of every drawn picture: how old it was, and how old the host thought it was
  };
}
