// What the rules of the newer sports share: players, events, turns. Pure, no DOM.
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
export const lerp = (a, b, t) => a + (b - a) * t;
export const round = (v) => Math.round(v * 1000) / 1000 || 0;
export const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
export const GRACE = 3; // seconds a lost phone is waited for

/** A match with phases, a clock, recent events and people who may drop out. */
export function createMatch({ mode, players, random = Math.random }, extra) {
  const g = {
    mode, random, phase: 'intro', time: 0, clock: 0, turn: 0, events: [], eventId: 0, lowIsBest: false,
    players: players.slice(0, 8).map((p) => ({ ...p, connected: p.connected !== false, left: p.handed === 'left', away: 0, ...extra() })),
  };
  /** Somebody new while it runs (g.join of a sport): they start with nothing, the sport gives them their place. */
  g.add = (p) => { const q = { ...p, connected: true, left: p.handed === 'left', away: 0, ...extra() }; g.players.push(q); g.joined = true; return q; };
  g.event = (kind, text = '', who = null) => { g.events.push([++g.eventId, kind, text, who]); if (g.events.length > 12) g.events.shift(); };
  g.go = (phase) => { g.phase = phase; g.time = 0; };
  g.here = (p) => Boolean(p) && (p.connected || p.away < GRACE);
  g.setConnected = (id, on) => { const p = g.players.find((q) => q.id === id); if (p) { if (p.connected && !on) p.away = 0; p.connected = Boolean(on); } };
  g.tick = (dt) => {
    dt = clamp(num(dt, 0), 0, 0.1); g.time += dt; g.clock += dt;
    for (const p of g.players) p.away = p.connected ? 0 : p.away + dt;
    return dt;
  };
  Object.defineProperty(g, 'current', { get: () => g.players[g.turn] });
  g.common = () => ({ ph: g.phase, t: round(g.time), turn: g.turn, on: g.players.map((p) => (p.connected ? 1 : 0)), lefty: g.players.map((p) => (p.left ? 1 : 0)), ev: g.events.map((e) => [...e]) });
  g.show = (score) => String(score);
  /** Rows of the results, best first. */
  g.table = (score, text, unit) => {
    const all = g.players.map((p) => ({ p, s: score(p) })), top = g.lowIsBest ? Math.min(...all.map((a) => a.s)) : Math.max(...all.map((a) => a.s));
    const wins = all.filter((a) => a.s === top).length;
    return {
      ...(g.lowIsBest && { lowWins: true }),
      title: all.length === 1 ? unit(all[0].s) : wins > 1 ? 'It’s a tie!' : `${all.find((a) => a.s === top).p.name} wins!`,
      rows: all.sort((a, b) => (g.lowIsBest ? a.s - b.s : b.s - a.s)).map((a) => ({ name: a.p.name, text: text(a.p), winner: a.s === top })),
    };
  };
  return g;
}
