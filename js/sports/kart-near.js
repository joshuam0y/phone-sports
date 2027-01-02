// Your own kart on a friend's computer answers your phone at once. The picture from the host is old by the way there and back; so from the
// newest one this computer drives your kart on by the same rules, with what your phone did since. The host stays right about everything:
// each new picture starts it over, and what was guessed wrong is eased out. The other karts are moved along the road by the same time,
// so that everybody is where they will be when you get there. Pure: the time is handed in.
import { DRIVE } from './kart-core.js';

const SLEW = 0.3, GENTLE = 0.06; // seconds of the future won or given up in a second, so nobody jumps; the second one for a small change, which nobody should see
const STEP = 1 / 60, EASE = 0.14, FAR_OFF = 14; // seconds; metres from which gliding back makes no sense
const PRESSES = ['drift', 'flip', 'item'], KEEP = 1200, LOST = 700; // ms
const BALL = 2; // of the things on the road the one that rolls

/** g: a match of this computer's own that nobody sees. lead(pid): seconds between a move here and its picture from the host, 0: no phone nearby. */
export function createKartNear({ g, lead }) {
  const people = new Map(), rest = new Map(), balls = new Map(), { track } = g;
  let ahead = 0;
  const speeds = [], calm = (i, v, dt) => (speeds[i] = speeds[i] === undefined || Math.abs(v - speeds[i]) > 12 ? v : speeds[i] + (v - speeds[i]) * (1 - Math.exp(-dt / 0.12))); // it comes in steps, and a step would be seen
  const of = (pid) => { if (!people.has(pid)) people.set(pid, { steers: [], presses: [], count: null, base: null, at: 0, k: null, off: null }); return people.get(pid); };
  const along = (row, id, seconds, speed) => { // the same place beside the middle of the road, that much further
    const was = track.near(row[0], row[2], rest.has(id) && Math.abs(rest.get(id).x - row[0]) + Math.abs(rest.get(id).z - row[2]) < 20 ? rest.get(id).s : null);
    rest.set(id, { x: row[0], z: row[2], s: was.s });
    const to = track.spot(track.mod(was.s + speed * seconds), was.off), from = track.spot(was.s, was.off), out = [...row];
    out[0] += to.x - from.x; out[1] += to.y - from.y; out[2] += to.z - from.z; out[3] += Math.atan2(Math.sin(to.dir - from.dir), Math.cos(to.dir - from.dir));
    return out;
  };
  /** The kart moves on to the moment `until`, ms on the host's clock. */
  function drive(p, pid, until, clock) {
    while (p.at < until - 0.5) {
      const ms = Math.min(STEP * 1000, until - p.at); p.at += ms;
      let s = null; for (const q of p.steers) if (q.at <= p.at) s = q;
      if (s) g.input(pid, { t: 'steer', x: s.x, p: s.p, ...(s.u && { u: 1 }) });
      for (const q of p.presses) if (!q.done && q.at <= p.at) { q.done = true; g.input(pid, { t: 'button', id: q.id }); }
      g.forward(p.k, ms / 1000, clock(p.at));
    }
  }
  return {
    /** The phone beside this screen did something; it counts at the host at `at` (ms on its clock). */
    tell(pid, msg, at) {
      const p = of(pid);
      if (msg.t === 'steer') { p.steers.push({ at, x: msg.x, p: msg.p ?? 0, u: msg.u === 1 }); if (p.steers.length > 90) p.steers.shift(); }
      else if (msg.t === 'button' && PRESSES.includes(msg.id) && p.count !== null) p.presses.push({ at, id: msg.id, n: ++p.count, done: false });
    },
    /** f: the picture to show, of the moment `time`. list: the ones that are here from then on, {at, s}, oldest first. */
    show(f, list, time, dt) {
      let newest = list.at(-1);
      const own = f.ph === 'race' && newest?.s.ph === 'race' && Number.isFinite(time) ? g.players.flatMap((q, i) => (lead(q.id) > 0 && f.k[i] && !f.k[i][16] && !newest.s.k[i]?.[16] ? [i] : [])) : [];
      const want = own.length ? Math.max(...own.map((i) => lead(g.players[i].id))) : 0;
      const rate = Math.abs(want - ahead) > 0.06 ? SLEW : GENTLE;
      ahead = f.ph !== 'race' ? 0 : ahead + Math.max(-1, Math.min(1, (want - ahead) / dt / rate || 0)) * rate * dt;
      if (ahead < 0.01) { people.forEach((p) => { p.base = null; }); return f; }
      const until = time + ahead * 1000; newest = list.findLast((q) => q.at <= until) ?? newest; // on a very good line some are of a moment after that
      const k = f.k.map((row, i) => (own.includes(i) || row[16] && f.ph !== 'race' ? row : along(row, i, ahead, calm(i, row[6] * DRIVE.top, dt))));
      for (const i of own) {
        const pid = g.players[i].id, p = of(pid), kart = g.karts[i], state = newest.s.own?.find((r) => r[0] === i), clock = (at) => newest.s.t + (at - newest.at) / 1000;
        if (!state || until < newest.at) { k[i] = along(f.k[i], i, ahead, f.k[i][6] * DRIVE.top); p.base = null; continue; }
        const first = p.base === null;
        if (p.base !== newest.at) {
          const seen = state[2]; let was;
          if (first) was = along(f.k[i], i, ahead, f.k[i][6] * DRIVE.top); // up to now nobody drove it on
          else { drive(p, pid, until, clock); was = [kart.x, kart.y, kart.z, kart.dir].map((v, n) => v + p.off[n]); } // where the old guess would be at this very moment
          p.k = kart; p.base = newest.at;
          p.presses = p.presses.filter((q) => q.n > seen && q.at > newest.at - LOST); if (!p.presses.length) p.count = seen;
          for (const q of p.presses) q.done = false;
          while (p.steers.length > 1 && p.steers[1].at < newest.at - KEEP) p.steers.shift();
          g.restore(i, newest.s.k[i], state); p.at = newest.at;
          drive(p, pid, until, clock);
          const off = [kart.x, kart.y, kart.z, kart.dir].map((v, n) => was[n] - v);
          p.off = Math.hypot(off[0], off[1], off[2]) > FAR_OFF ? [0, 0, 0, 0] : off;
        }
        drive(p, pid, until, clock);
        const e = Math.exp(-dt / EASE), row = [...f.k[i]]; p.off = p.off.map((v) => v * e);
        g.rowOf(kart).slice(0, 11).forEach((v, n) => { row[n] = v; });
        [kart.x, kart.y, kart.z, kart.dir].forEach((v, n) => { row[n] = v + p.off[n]; });
        k[i] = row;
      }
      const things = f.things.map((t) => {
        if (t[1] !== BALL) return t;
        const b = balls.get(t[0]) ?? { x: t[2], z: t[4], v: 0 }, v = dt > 0 ? Math.min(60, Math.hypot(t[2] - b.x, t[4] - b.z) / dt) : b.v; b.v += (v - b.v) * Math.min(1, dt * 8); b.x = t[2]; b.z = t[4]; balls.set(t[0], b);
        const r = along([t[2], t[3], t[4], 0], `t${t[0]}`, ahead, b.v); return [t[0], t[1], r[0], r[1], r[2], t[5]];
      });
      if (balls.size > 40) balls.clear();
      return { ...f, t: f.t + ahead, k, things };
    },
    get ahead() { return ahead; },
  };
}
