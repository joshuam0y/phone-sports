// Your own runner on a friend's computer answers your phone at once, as in kart-near.js: from the newest picture of the host this computer
// runs you on by the same rules, with what your phone did since; what was guessed wrong is eased out. Pure: the time is handed in.
import { STEP } from './runner-core.js';
import { R } from './race-core.js';

const EASE = 0.1, FAR_OFF = 5, SLEW = 0.3, GENTLE = 0.06, KEEP = 1200;

export function createRaceNear({ g, lead }) {
  const people = new Map(); let ahead = 0;
  const of = (pid) => { if (!people.has(pid)) people.set(pid, { told: [], base: null, off: [0, 0, 0], clock: 0, r: null }); return people.get(pid); };
  /** On to the moment `until` (ms of the host); then its place between the last two steps. */
  function run(p, pid, until, ms) {
    while (ms(p.clock + STEP) <= until) {
      const to = p.clock + STEP; let s = null; for (const q of p.told) if (q.at <= ms(to)) s = q; if (s) g.input(pid, s.msg);
      g.forward(p.r, to); p.clock = to;
    }
    const u = Math.max(0, Math.min(1, (until - ms(p.clock)) / 1000 / STEP)), r = p.r; return [r.px + (r.x - r.px) * u, r.py + (r.y - r.py) * u, r.pz + (r.z - r.pz) * u];
  }
  return {
    tell(pid, msg, at) { if (msg.t !== 'run' && msg.t !== 'steer') return; const p = of(pid); p.told.push({ at, msg }); if (p.told.length > 90) p.told.shift(); },
    show(f, list, time, dt) {
      const last = list.at(-1), mine = f.ph === 'race' && last?.s.ph === 'race' && Number.isFinite(time) ? g.players.flatMap((q, i) => (lead(q.id) > 0 && !f.r[i]?.[R.done] && !last.s.r[i]?.[R.done] ? [i] : [])) : [];
      const want = mine.length ? Math.max(...mine.map((i) => lead(g.players[i].id))) : 0, rate = Math.abs(want - ahead) > 0.06 ? SLEW : GENTLE;
      ahead = f.ph !== 'race' ? 0 : ahead + Math.max(-1, Math.min(1, (want - ahead) / dt / rate || 0)) * rate * dt;
      if (ahead < 0.01) { people.forEach((p) => { p.base = null; }); return f; }
      const until = time + ahead * 1000, newest = list.findLast((q) => q.at <= until) ?? last, ms = (clock) => newest.at + (clock - newest.s.t) * 1000;
      const r = f.r.map((row) => { const out = [...row]; if (!row[R.out] && !row[R.done]) { out[R.x] += row[R.vx] * ahead; out[R.z] += row[R.vz] * ahead; } return out; });
      for (const i of mine) {
        const pid = g.players[i].id, p = of(pid), state = newest.s.own?.find((q) => q[0] === i); if (!state) { p.base = null; continue; }
        if (p.base !== newest.at) {
          const was = p.base === null ? r[i].slice(1, 4) : p.shown.map((v, n) => v + [r[i][4] * dt, 0, r[i][6] * dt][n]);
          p.base = newest.at; while (p.told.length > 1 && p.told[1].at < newest.at - KEEP) p.told.shift();
          g.world.tiles.clear(); for (const [id, at] of newest.s.tiles) g.world.tiles.set(id, at);
          p.r = g.restore(state); p.clock = state[1]; if (!p.told.length) g.players[i].inp.n = p.r.seen; const now = run(p, pid, until, ms), off = now.map((v, n) => was[n] - v);
          p.off = Math.hypot(...off) > FAR_OFF || p.r.out > 0 ? [0, 0, 0] : off;
        }
        const now = run(p, pid, until, ms), e = Math.exp(-dt / EASE); p.off = p.off.map((v) => v * e);
        const row = g.rowOf(p.r); row[R.place] = f.r[i][R.place]; row[R.cp] = f.r[i][R.cp]; for (let n = 15; n < row.length; n++) row[n] = f.r[i][n]; now.forEach((v, n) => { row[1 + n] = v + p.off[n]; }); p.shown = row.slice(1, 4); r[i] = row;
      }
      return { ...f, t: f.t + ahead, r };
    },
    get ahead() { return ahead; },
  };
}
