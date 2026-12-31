// Volleyball, the racket sports, baseball and basketball on a friend's computer (see ../near.js): whoever stands here swings and jumps at once.
// A swing is stretched so that it meets the ball when the host's answer comes, a jump so that it comes down when the host's does.
// Nothing is decided here, and the ball is only ever where the host says. Pure: the time is handed in, on the clock of the pictures.
const SPARE = 0.3;     // seconds after which the host has clearly not taken a swing
const MISSED = 0.06;   // a swing at nothing begins this much after it was heard; see swing() in rally-core.js
const quick = (x) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 2; // most of the way at once, then waiting for the ball

/** air: how long a jump is. back: how much of the way here the host makes up for by itself. */
export function createJumps({ air, back }) {
  const all = new Map();
  return {
    busy: (id, now) => { const j = all.get(id); return Boolean(j) && now - j.from < j.long; },
    tell(id, now, late) { all.set(id, { from: now, long: air + late - Math.min(late, back) }); },
    /** When the jump to show began, as if it were one of the usual length. host: what the picture says. */
    at(id, host, now) { const j = all.get(id), s = j ? now - j.from : 0; return j && s >= 0 && s < j.long ? now - s * air / j.long : host; },
    clear: () => all.clear(),
  };
}

export function createSwings() {
  const all = new Map();
  return {
    busy: (id, now) => { const a = all.get(id); return Boolean(a) && now - a.from < (a.miss ? 0.3 : a.way); },
    /** way: seconds until it meets the ball. miss: nothing to hit, so it is over at its own speed. more: how it looks. host: the last swing of the picture. */
    tell(id, now, { way = 0, miss = false, host = null, more = {} }) { all.set(id, { from: now, way: Math.max(0.07, way), miss, old: host?.t ?? null, more }); },
    /** The swing to show. host: {t, at}, when the host heard it and when it meets the ball. near: how far one that waits for the host has come, 0 to 1. */
    at(id, host, now) {
      const a = all.get(id); if (!a) return host;
      const fresh = (host?.t ?? null) !== a.old && host?.t !== a.same, since = now - a.from;
      if (a.miss) {
        if (fresh && Math.abs(host.at - host.t - MISSED) < 0.003) a.same = host.t; // the host saw the same: once is enough
        else if (fresh) { all.delete(id); return host; }
        if (since < 0 || since > 1.6) { all.delete(id); return host; }
        return { ...a.more, t: a.from, at: a.from + MISSED };
      }
      if ((fresh && host.at <= now) || since < 0 || (!fresh && since > a.way + SPARE)) { all.delete(id); return host; }
      const x = quick(since / a.way);
      return { ...a.more, t: a.from, at: now + 0.07 * (1 - x), near: x };
    },
    clear: () => all.clear(),
  };
}

/** Puts what is told here over what came from the host, for one player. keys: where the picture has it. */
export function over(p, key, show) {
  const own = (p.over ??= {}), o = (own[key] ??= {});
  if (p[key] !== o.shown || !('host' in o)) o.host = p[key]; // a new picture has come
  p[key] = o.shown = show(o.host);
}
