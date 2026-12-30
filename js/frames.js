// What a friend's screen gets many times a second. The whole picture goes over the sure way now and then (a "key");
// in between only what is different from a key the other end is known to have, over the way that never waits for a lost packet.
// So every small picture is complete by itself: one that gets lost, or comes too late, is simply skipped.
// An older page never says 'seen'. It gets whole pictures the sure way, as it always did. Pure: the time is handed in.
const plainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/** The same picture with short numbers: a thousandth is less than anybody can see. */
export const trim = (v) => JSON.parse(JSON.stringify(v, (k, x) => (typeof x === 'number' && !Number.isInteger(x) ? Math.round(x * 1000) / 1000 : x)));

/** Lists, for a page that knows them (it says v: 2): '~' says which places are different; '>' how many went away in front and what came behind. */
function listDelta(a, b) {
  const old = a.map((x) => JSON.stringify(x)), now = b.map((x) => JSON.stringify(x));
  if (old.length === now.length && old.every((x, i) => x === now[i])) return undefined;
  let best = b, size = now.join().length + 2;
  const offer = (d) => { const n = JSON.stringify(d).length; if (n < size) { best = d; size = n; } };
  if (a.length === b.length && b.length) offer({ '~': Object.fromEntries(b.flatMap((x, i) => (old[i] === now[i] ? [] : [[i, delta(a[i], x, true)]]))) });
  if (b.length && a.length) { const n = old.indexOf(now[0]), stay = old.length - n; if (n >= 0 && stay <= now.length && old.slice(n).every((x, i) => x === now[i])) offer({ '>': [n, b.slice(stay)] }); }
  return best;
}
/** What has to change in `a` to get `b`, or undefined when nothing does. Lists count as one thing, unless `lists`. '-' names what is gone, '=' says "all of it is new". */
export function delta(a, b, lists = false) {
  if (lists && Array.isArray(a) && Array.isArray(b)) return listDelta(a, b);
  if (!plainObject(a) || !plainObject(b)) return JSON.stringify(a) === JSON.stringify(b) ? undefined : plainObject(b) ? { '=': b } : b;
  const out = {}, gone = Object.keys(a).filter((k) => !own(b, k));
  for (const k of Object.keys(b)) {
    const d = own(a, k) ? delta(a[k], b[k], lists) : plainObject(b[k]) ? { '=': b[k] } : b[k];
    if (d !== undefined) out[k] = d;
  }
  if (gone.length) out['-'] = gone;
  return Object.keys(out).length ? out : undefined;
}
/** Changes `a`. */
export function apply(a, d) {
  if (d === undefined) return a;
  if (!plainObject(d)) return d;
  if (own(d, '=')) return d['='];
  if (Array.isArray(a)) {
    if (Array.isArray(d['>'])) return [...a.slice(d['>'][0]), ...(Array.isArray(d['>'][1]) ? d['>'][1] : [])];
    if (plainObject(d['~'])) for (const i of Object.keys(d['~'])) if (/^\d+$/.test(i) && +i < a.length) a[i] = apply(a[i], d['~'][i]);
    return a;
  }
  if (!plainObject(a)) return a; // not from us
  for (const k of Array.isArray(d['-']) ? d['-'] : []) delete a[k];
  for (const k of Object.keys(d)) if (k !== '-' && k !== '__proto__') a[k] = apply(a[k], d[k]);
  return a;
}

const QUICK_MS = 1000 / 60, FAST_MS = 1000 / 30, SLOW_MS = 1000 / 20; // between pictures: very small ones, small ones, whole ones
const TINY = 650, PLENTY = 800; // characters on average: from here twice as many pictures are no burden, from there they are
const EARLY = 5;          // ms; screens draw 60 times a second, never exactly
const KEY_MS = 400, OLD_KEY_MS = 4000, BIG = 900; // a new key when the difference has grown big, or after a while
const BACKLOG = 3000;     // bytes still waiting to leave: another picture would only make them later
const OLD_BACKLOG = 16000; // the same for whole pictures
const PART = 12000;       // characters; longer messages do not get through in one piece
const TRIPS = 7;

/** The host's end, one for every friend's computer. sure(msg), fast(text): send; fast answers false when there is no such way. waiting(): bytes not sent yet. */
export function createFrames({ sure, fast = () => false, waiting = () => 0, relayed = false }) {
  const keys = new Map(), trips = [];
  let n = 0, light = false, lists = false, small = false, acked = 0, keyAt = -Infinity, at = -Infinity, owed = [], held = 0, usual = 900, heard = null;
  const gap = () => (!light || relayed ? SLOW_MS : small ? QUICK_MS : FAST_MS);
  return {
    get gap() { return gap(); },
    get light() { return light; },
    /** When that page last said something (ms); null: never. */
    get heard() { return heard; },
    /** Seconds between a moment of the game and the moment it is seen there; 0 when that page does not say. */
    get late() { return trips.length ? Math.min(0.6, (Math.min(...trips) / 2 + held) / 1000) : 0; },
    /** The other end tells which key it has, and how late it shows things. */
    seen(msg, now) {
      light = true; heard = now; lists = msg.v >= 2 || lists;
      if (keys.has(msg.b) && msg.b > acked) { acked = msg.b; for (const k of keys.keys()) if (k < acked) keys.delete(k); }
      const trip = now - msg.at - msg.held;
      if (Number.isFinite(msg.at) && Number.isFinite(trip) && trip >= 0 && trip < 5000) { trips.push(trip); if (trips.length > TRIPS) trips.shift(); }
      if (Number.isFinite(msg.behind)) held = Math.min(500, Math.max(0, msg.behind));
    },
    /** `must`: something was decided, do not wait for the next turn. True when it went out. */
    push(snap, now, must = false) {
      const events = snap.ball?.events ?? []; // said only once, so they are never dropped
      if (!must && now - at < gap() - EARLY) { owed.push(...events); return false; }
      const quiet = now - at > 200, full = waiting() > (light ? BACKLOG : OLD_BACKLOG);
      if (full) { owed.push(...events); owed.splice(0, owed.length - 40); return false; }
      if (snap.ball && owed.length) snap = { ...snap, ball: { ...snap.ball, events: [...owed, ...events] } };
      owed = [];
      at = now;
      const stamp = Math.round(now * 10) / 10, plain = trim(snap), base = keys.get(acked);
      let text = '';
      if (light && base && !quiet && !plain.ball?.events?.length && now - keyAt < OLD_KEY_MS) {
        text = JSON.stringify({ t: 'f', n: n + 1, at: stamp, b: acked, d: delta(base, plain, lists) ?? {} });
        usual += (text.length - usual) * 0.05; small = lists && usual < (small ? PLENTY : TINY);
        // Too different from the key: a new one. While it is on its way the old one still serves.
        if (text.length > BIG && now - keyAt > KEY_MS) text = '';
      }
      n++;
      if (text) { if (!fast(text)) sure(JSON.parse(text)); return true; }
      keyAt = now;
      if (light) { keys.set(n, plain); for (const k of keys.keys()) if (k !== acked && keys.size > 12) { keys.delete(k); break; } } else { keys.clear(); keys.set(n, plain); }
      const key = { ...plain, t: 'snap', n, b: n, at: stamp }, whole = light ? JSON.stringify(key) : '';
      if (whole.length <= PART) sure(key);
      else for (let i = 0, of = Math.ceil(whole.length / PART); i < of; i++) sure({ t: 'part', n, i, of, x: whole.slice(i * PART, (i + 1) * PART) });
      return true;
    },
  };
}

/** The friend's end. take(msg, now): the whole picture, or null when there is nothing (new) to show. */
export function createFrameReader({ say = () => {} } = {}) {
  const keys = new Map();
  let newest = 0, parts = null, saidAt = -Infinity;
  const told = (msg, now, behind, b) => { saidAt = now; say({ t: 'seen', b, at: msg?.at ?? null, held: 0, behind: Math.round(behind) }); };
  return {
    hello() { say({ t: 'seen', b: 0, v: 2 }); },
    take(msg, now, behind = 0) {
      if (msg.t === 'part') {
        if (!(msg.of > 1 && msg.of <= 40) || typeof msg.x !== 'string') return null;
        if (parts?.n !== msg.n) parts = { n: msg.n, list: [] };
        parts.list[msg.i] = msg.x;
        if (parts.list.filter((x) => typeof x === 'string').length < msg.of) return null;
        const text = parts.list.join(''); parts = null;
        try { msg = JSON.parse(text); } catch { return null; }
      }
      if (msg.t === 'snap') {
        if (!Number.isFinite(msg.b)) return msg; // an older host
        const { n, b, at, ...plain } = msg;
        keys.set(b, JSON.stringify(plain)); while (keys.size > 14) keys.delete(keys.keys().next().value);
        told(msg, now, behind, b);
        if (n > newest) { newest = n; return msg; }
        return plain.ball?.events?.length ? { t: 'late', events: plain.ball.events } : null; // overtaken: only what is said once still counts
      }
      if (msg.t !== 'f' || !(msg.n > newest) || !keys.has(msg.b)) return null;
      newest = msg.n;
      if (now - saidAt > 500) told(msg, now, behind, msg.b);
      const whole = apply(JSON.parse(keys.get(msg.b)), msg.d);
      if (whole.ball) whole.ball.events = [];
      return { ...whole, t: 'snap', at: msg.at };
    },
  };
}
