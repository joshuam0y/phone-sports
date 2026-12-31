// Boxing and Swordplay on a friend's computer: the arm of somebody who stands here moves at once, stretched so that it lands
// exactly when the host's answer comes. Whether it hit, and everybody else, is only what the host says. Pure: the time is handed in.
const SPARE = 0.3; // seconds after which the host has clearly not taken a swing

/** hit(kind), end(kind): seconds until it lands and until it is over. lag(kind): how much of the way the host makes up for by itself. */
export function createArms({ hit, lag }) {
  const people = new Map(); // who -> {list: [{kind, more, wait, met}], last}
  const of = (who) => { if (!people.has(who)) people.set(who, { list: [], last: null }); return people.get(who); };
  return {
    swing(who, kind, more = null) { const p = of(who); if (p.list.length < 2) p.list.push({ kind, more, wait: 0, met: false }); },
    /** What to show: {kind, more, at} or null for no swing. host: the same as the picture has it. late: seconds between a swing here and its picture. can: may they swing at all? */
    show(who, host, late, can, dt) {
      const p = of(who), fresh = host && (p.last === null || host.at < p.last - 0.02);
      p.last = host ? host.at : null;
      if (!can) p.list = [];
      for (const a of p.list) a.wait += dt;
      const a = p.list[0]; if (!a) return host;
      const h = hit(a.kind), way = Math.max(h, late + h - Math.min(lag(a.kind), late)), at = Math.min(h * 0.97, a.wait / way * h);
      if (fresh) a.met = true;
      if (a.met ? !host || host.at >= at : a.wait > way + SPARE) { p.list.shift(); return host; }
      return { kind: a.kind, more: a.more, at };
    },
    clear: () => people.clear(),
  };
}
