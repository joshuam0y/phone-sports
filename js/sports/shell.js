// What the newer sports have in common around their rules and their scene: sounds, messages to the phones,
// watching screens and the best solo score of this session. See docs/SPORTS.md.
import { Mirror } from './baseball-kit.js';
import { lineFor, quietFor } from '../announcer.js';

const CHEERS = { gold: 0.6, perfect: 1, down: 0.9, ton: 0.9, big: 0.5, over: 1 };
const FAR = 0.1; // seconds; on the same Wi-Fi it is a fraction of that
const best = new Map(); // 'darts/301' -> score; lives as long as the page

/** Data from another computer: plain values only, finite numbers, nothing huge. */
export function tidy(v, depth = 0) {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.max(-1e6, Math.min(1e6, v)) : 0;
  if (typeof v === 'string') return v.slice(0, 80);
  if (typeof v === 'boolean' || v === null) return v;
  if (typeof v !== 'object' || depth > 5) return null;
  if (Array.isArray(v)) return v.slice(0, 80).map((x) => tidy(x, depth + 1));
  return Object.fromEntries(Object.entries(v).slice(0, 40).map(([k, x]) => [k, tidy(x, depth + 1)]));
}
const numbers = (v, n) => Array.isArray(v) && v.length === n && v.every((x) => typeof x === 'number');
/** Does it have the shape of our own frame? loose: { aim: 4 } may be null or four numbers. rows: { balls: 5 } any number of rows of five.
 * rows: { view: 0 } plain numbers, as many as there are right now. */
export function fits(raw, own, loose = {}, rows = {}) {
  return Object.keys(own).every((k) => {
    const v = raw[k], o = own[k];
    if (k in loose) { if (v === undefined) raw[k] = null; return v == null || numbers(v, loose[k]); }
    if (k in rows && !rows[k]) return Array.isArray(v) && v.every((x) => typeof x === 'number');
    if (k in rows) { if (!Array.isArray(v)) return false; raw[k] = v.filter((r) => numbers(r, rows[k])); return true; }
    if (k === 'ev') return Array.isArray(v);
    return Array.isArray(o) ? numbers(v, o.length) : typeof v === typeof o && v !== null;
  });
}

/**
 * g: the match (update, input, frame, result, setConnected, players). view: the scene. react(kind, text, who): sounds.
 * plain, lists: what a watching screen glides between (see Mirror). loose, rows: see fits.
 * near(pid, msg), ahead(frame, list, dt): on a friend's computer, what people at it do right now, and the picture with that in it (js/near.js); list: what has come from the host and is not over yet.
 * great(kind, text, who, frame): worth a replay (a name: of the moment that plan.mark kept, see js/replay.js). The scene hears 'encore' a moment later, when its last frames are on the tape.
 */
export function createShell({ id, g, view, watching, send, toast, sound, react, tick, plain, lists = [], whole = false, loose = {}, rows = {}, great = () => false, hud, phoneState, near = null, ahead = null, roll = null }) {
  const mirror = watching ? new Mirror(plain, lists, whole, roll) : null, key = `${id}/${g.bestKey ?? g.mode}`, solo = g.players.length === 1 && !g.noBest;
  let frame = null, seen = g.joined ? g.eventId : 0, final = null, started = false, record = null, encore = 0, encoreOf = '';
  const now = () => {
    if (g.phase === 'over' && !record) {
      const score = solo ? g.soloScore() : null, before = best.get(key) ?? null;
      const fresh = score !== null && (before === null || (g.lowIsBest ? score < before : score > before));
      if (fresh) best.set(key, score);
      record = { fresh: fresh && before !== null };
    }
    return { ...g.frame(), best: solo ? best.get(key) ?? -1 : -1, fresh: record?.fresh ? 1 : 0 };
  };
  frame = now();
  const own = frame, find = (pid) => g.players.find((p) => p.id === pid);
  const result = () => {
    const r = g.result();
    if (!r || !solo) return r;
    if ((best.get(key) ?? g.soloScore()) === null) return r; // did not get home, today or before: there is no best yet
    return { ...r, title: record?.fresh ? `New best: ${r.title}` : r.title, rows: [...r.rows, { name: 'Best so far today', text: g.show(best.get(key) ?? g.soloScore()), winner: false }] };
  };
  const words = (list) => list.map((b) => ({ ...b }));
  return {
    update(dt) {
      dt = Math.min(Math.max(Number(dt) || 0, 0), 0.1);
      if (watching) { mirror.tick(dt); frame = mirror.now() || frame; if (ahead) g.shown = frame = ahead(frame, mirror.list, dt); } else { g.update(dt); frame = now(); }
      for (const [n, kind, text, who] of frame.ev) if (n > seen) {
        seen = n;
        if (kind === 'feel') { const [how, say] = text.split('|'); if (!watching && find(who)) send(who, { t: 'feel', kind: how, ...(say && { say }) }); continue; }
        view.event(kind, text, who, frame); const g2 = great(kind, text, who, frame); if (g2) { encore = 0.6; encoreOf = typeof g2 === 'string' ? g2 : ''; } react(kind, text, who); sound?.hush?.(quietFor(kind)); sound?.announce?.(lineFor(id, kind, text)); if (Object.hasOwn(CHEERS, kind)) sound?.cheer?.(CHEERS[kind]);
        if (text && !/^[\d\s|:,.-]+$/.test(text)) toast(text, kind === 'big' || kind === 'over' ? 2300 : 1500); // a bare number is for the scene, not for people
      }
      view.render(frame, dt);
      tick?.(frame, dt);
      if (encore > 0 && (encore -= dt) <= 0) view.event('encore', encoreOf, null, frame);
    },
    ...(g.join && { join: (player) => g.join(player), game: g }), // somebody new while it runs, see docs/SPORTS.md
    input(pid, msg, lag = 0) { if (!watching) g.input(pid, msg, Math.min(Math.max(Number(lag) || 0, 0), 0.5)); },
    ...(near && watching && { near }),
    setLate(pid, s, away = false) { const p = find(pid); if (p) { p.far = away && s > FAR ? Math.min(0.4, s) : 0; p.elsewhere = Boolean(away); } }, // people at a friend's computer
    setConnected(pid, on) { g.setConnected(pid, on); },
    setHanded(pid, handed) { const p = find(pid); if (p) p.left = handed === 'left'; },
    hud: () => { const h = hud(frame); if (solo && frame.best >= 0 && frame.ph !== 'over') h.info += `${h.info ? ' · ' : ''}best ${g.show(frame.best)}`; return h; },
    phoneState(pid) {
      const p = find(pid), out = { yourTurn: false, detect: null, prompt: 'Watch the big screen', status: '', buttons: [] };
      if (!p) return out;
      if (g.phase === 'over') return { ...out, prompt: 'Game over', handed: p.left ? 'left' : 'right' };
      const s = { ...out, handed: p.left ? 'left' : 'right', ...phoneState(p) };
      return { ...s, buttons: words(s.buttons) };
    },
    result: () => (watching ? final : result()),
    stats: () => (watching ? null : g.stats?.() ?? null),
    snapshot: () => ({ ...now(), res: result() }),
    applySnapshot(raw) {
      if (!watching || !raw || !Array.isArray(raw.ev)) return;
      const s = tidy(raw);
      s.ev = s.ev.filter((e) => Array.isArray(e) && typeof e[0] === 'number' && typeof e[1] === 'string').map(([a, b, c, d]) => [a, b, typeof c === 'string' ? c : '', d ?? null]);
      if (rows.own) s.own ??= []; // an older host does not say it
      if (!fits(s, own, loose, rows)) return;
      if ('turn' in own) s.turn = Math.max(0, Math.min(g.players.length - 1, Math.round(s.turn)));
      const last = s.ev.at(-1)?.[0] || 0;
      if (!started || last < seen) { seen = last; started = true; } // joined late, or the host started again
      final = s.res && Array.isArray(s.res.rows) ? { title: String(s.res.title), ...(s.res.lowWins === true && { lowWins: true }), rows: s.res.rows.filter((r) => r && typeof r === 'object').slice(0, 13).map((r) => ({ name: String(r.name), text: String(r.text), winner: Boolean(r.winner), ...(typeof r.cpu === "boolean" && { cpu: r.cpu }), ...(typeof r.color === "string" && { color: r.color.slice(0, 24) }) })) } : null;
      mirror.push(s);
    },
    resize: () => view.resize(), dispose: () => view.dispose(), debug: g, view,
  };
}

