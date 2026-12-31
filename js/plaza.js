// The sports park where everybody waits between games: where things stand and how people walk about.
// Pure: no DOM, no Three.js. Metres; x = right, z = toward the camera, the fountain is at 0,0.
import { stepPeople } from './crowd.js';
import { createPlayground, groundAt, keepInside, YARD } from './playground.js';
import { CLAPS, EMOTES, KNOWN, isPair } from './moves.js';
import { PARK } from './plaza-size.js';
import { PITCH } from './playground.js';

export { PARK };

export { EMOTES };
export const FOUNTAIN = 2.5;                 // radius nobody can enter
const RADIUS = 0.42;
const SPEED = 5.4;
export const REACH = 1.75;      // this close to the middle of a spot counts as standing on it
const SETTLE = 0.3;      // seconds on a spot before it counts, so walking past picks nothing
const PROP = 0.75;       // size of the obstacle at the back of every spot
const STICK = 0.15;
const HEAR = 9, TOUCH = 1.25;   // how far away somebody can answer with a tap; this close is an answer by itself

/** The four neighbourhoods. Sports not named here (new ones) join the back neighbourhood, or the right one when it is full. */
export const HOODS = [
  { id: 'rackets', name: 'Racket sports', sports: ['tennis', 'pickleball', 'badminton', 'tabletennis', 'volleyball'] },
  { id: 'games', name: 'Balls & targets', sports: ['basketball', 'baseball', 'bowling', 'darts', 'archery', 'boxing', 'sword', 'frisbee', 'golf'] },
  { id: 'track', name: 'Track & party games', sports: ['track', 'donkey', 'airhockey', 'fishing', 'hunting'] },
  { id: 'racing', name: 'Racing', sports: ['karts'] },
];
/** Spots kept ready, with a sign, for sports still being built. They turn into the real spot when the sport is in the catalog. */
export const SOON = [
  { id: 'track', name: 'Track & Field', color: '#c2410c' },
  { id: 'donkey', name: 'Pin the Tail', color: '#b5651d' },
  { id: 'fishing', name: 'Fishing', color: '#1f7f8c' },
  { id: 'hunting', name: 'Hunting', color: '#8a4a1c' },
];
export const BENCHES = [[-10, 9.5], [12, 9.5]];
export const hoodOf = (id) => HOODS.find((h) => h.sports.includes(id))?.id ?? null;

// Room for new sports in each neighbourhood.
const PLACES = { rackets: 5, games: 10, track: 6, racing: 5 };

/** Every sport stands on one wide arc, so no sport is behind another and each has a straight walk from the fountain. */
function arcPlaces(count) {
  const samples = [];
  let length = 0, prev = null;
  for (let i = 0; i <= 2400; i++) {
    const a = (-110.5 + 221 * i / 2400) * Math.PI / 180;
    const x = 34.9 * Math.sin(a), z = -(Math.abs(a) < Math.PI / 2 ? 31.6 : 28.2) * Math.cos(a);
    if (prev) length += Math.hypot(x - prev[0], z - prev[1]);
    const p = [x, z];
    samples.push({ length, p }); prev = p;
  }
  return Array.from({ length: count }, (_, i) => samples.find((v) => v.length >= (count === 1 ? length / 2 : length * i / (count - 1)) - 1e-9).p.map((v) => Math.round(v * 100) / 100));
}

/** Every spot of the park for these sports: [{id, hood, x, z, turn, soon}], plus the ready-made spots for sports not out yet.
 * turn: rotation about y that faces the fountain. */
export function planPark(sportIds) {
  const ids = [...sportIds];
  for (const s of SOON) if (!ids.includes(s.id)) ids.push(s.id);
  const groups = Object.fromEntries(HOODS.map((h) => [h.id, []]));
  for (const id of ids) {
    let hood = hoodOf(id) ?? 'track';
    if (groups[hood].length >= PLACES[hood]) hood = groups.games.length < PLACES.games ? 'games' : 'track';
    groups[hood].push(id);
  }
  const ordered = Object.fromEntries(HOODS.map((h) => [h.id, [...h.sports.filter((id) => groups[h.id].includes(id)), ...groups[h.id].filter((id) => !h.sports.includes(id))]]));
  // Around the park from the front left, across the back, to the front right.
  const ring = [...ordered.racing, ...ordered.rackets.slice().reverse(), ...ordered.track, ...ordered.games.slice().reverse()];
  const positions = arcPlaces(ring.length), places = Object.fromEntries(ring.map((id, i) => [id, positions[i]]));
  const spots = [];
  for (const h of HOODS) {
    ordered[h.id].forEach((id) => {
      const [x, z] = places[id];
      const soon = !sportIds.includes(id), info = SOON.find((s) => s.id === id);
      spots.push({ id, hood: h.id, x, z, turn: Math.atan2(-x, -z), soon, ...(soon && info ? { name: info.name, color: info.color } : {}) });
    });
  }
  return spots;
}

// The big signs and the lamps at the back stand between two sports, wherever those are, so they never block the way to one.
const degreesOf = (s) => Math.atan2(s.x, -s.z) * 180 / Math.PI;
const GAPS = (() => { const r = planPark(HOODS.flatMap((h) => h.sports)).map((s) => ({ at: degreesOf(s), hood: s.hood })).sort((a, b) => a.at - b.at); return r.slice(1).map((s, i) => ({ at: (r[i].at + s.at) / 2, hood: r[i].hood, inside: r[i].hood === s.hood })); })();
const spotAt = (degrees, distance) => { const a = degrees * Math.PI / 180; return [Math.round(Math.sin(a) * distance * 100) / 100, Math.round(-Math.cos(a) * distance * 100) / 100]; };
const gate = (id, distance) => {
  const own = GAPS.filter((g) => g.hood === id), inner = own.filter((g) => g.inside), list = inner.length ? inner : own, g = list[(list.length - 1) >> 1], [x, z] = spotAt(g.at, distance); g.used = true;
  return [id, x, z, Math.atan2(-x, -z)];
};
const lamp = (degrees, distance) => { const g = GAPS.filter((q) => !q.used).reduce((a, q) => (Math.abs(q.at - degrees) < Math.abs(a.at - degrees) ? q : a)); g.used = true; return spotAt(g.at, distance); };
/** Wide entrances to the four neighbourhoods: [hood, x, z, turn]. */
export const HOOD_GATES = [gate('rackets', 17), gate('games', 17), gate('track', 16), gate('racing', 18)];
export const LAMPS = [lamp(-37, 15), lamp(8, 15), [-7.5, 6.5], [7.5, 6.5]];

/** Where each sport's set piece stands (kept for callers that only know how many sports there are). */
export function layout(count) {
  const ids = Array.isArray(count) ? count : Array.from({ length: count }, (_, i) => `sport${i}`);
  return planPark(ids).filter((s) => ids.includes(s.id)).map(({ x, z, turn }) => ({ x, z, turn }));
}


/** Solid things people bump into and slide around: circles {x, z, r} and walls {x0, z0, x1, z1, r}. Metres. */
const POST = 0.12;
export function solidsOf(spots) {
  const out = [];
  const mid = (PITCH.z0 + PITCH.z1) / 2;
  for (const [x, s] of [[PITCH.x0, -1], [PITCH.x1, 1]]) for (const k of [-1, 1]) {
    out.push({ x, z: mid + k * PITCH.goal, r: POST });
    out.push({ x: x + s * PITCH.depth, z: mid + k * PITCH.goal, r: POST });
  }
  // benches and lamps round the fountain, and the posts of the big neighbourhood signs
  for (const [, x, z, turn] of HOOD_GATES) out.push({ x, z, r: 0.12 });
  for (const [x, z] of LAMPS) out.push({ x, z, r: 0.14 });
  for (const [x, z] of BENCHES) out.push({ x0: x - 0.85, x1: x + 0.85, z0: z - 0.25, z1: z + 0.25, r: 0.05 });
  for (const s of spots) {
    const c = Math.cos(s.turn), n = Math.sin(s.turn);
    const at = (lx, lz) => ({ x: s.x + lx * c + lz * n, z: s.z - lx * n + lz * c });
    const post = (lx, lz, r = POST) => out.push({ ...at(lx, lz), r });
    const wall = (ax, az, bx, bz, r = 0.08) => { const a = at(ax, az), b = at(bx, bz); out.push({ x0: a.x, z0: a.z, x1: b.x, z1: b.z, r }); };
    switch (s.id) {
      case 'tennis': case 'pickleball': case 'badminton': case 'volleyball': wall(-1.9, -1.7, 1.9, -1.7); break;
      case 'tabletennis': out.push({ ...at(0, -1.75), box: [1.25, 0.85], c, n }); break;
      case 'basketball': post(0, -2.35, 0.14); break;
      case 'golf': post(0, -1.9, 0.08); break;
      case 'baseball': wall(-1.8, -2.8, 1.8, -2.8); break;
      case 'darts': post(-0.7, -2.2); post(0.7, -2.2); break;
      case 'archery': post(-0.65, -2.35); post(0.65, -2.35); break;
      case 'boxing': for (const a of [-1, 1]) post(a * 1.9, -2.4); break;
      case 'sword': post(0, -2.1, 0.6); break;
      case 'karts': post(-0.2, -1.95, 0.8); post(1.35, -2.3, 0.08); break;
      case 'frisbee': post(0.3, -2.1, 0.45); break;
      case 'airhockey': out.push({ ...at(0, -1.8), box: [1.2, 0.72], c, n }); break;
      default: post(0, -2, 0.55);
    }
    // the sign post
    if (s.board) out.push({ x: s.board.x, z: s.board.z, r: 0.08 });
  }
  return out;
}

/** Pushes a person out of one solid thing, unless they are jumping over something low. */
function bump(p, o) {
  const x = p.r, z = -p.f;
  let cx, cz;
  if (o.box) { // a turned box, for the table tennis table
    const dx = x - o.x, dz = z - o.z, lx = dx * o.c - dz * o.n, lz = dx * o.n + dz * o.c;
    const qx = Math.max(-o.box[0], Math.min(o.box[0], lx)), qz = Math.max(-o.box[1], Math.min(o.box[1], lz));
    if (qx === lx && qz === lz) { // inside: out through the nearest side
      const ex = o.box[0] - Math.abs(lx), ez = o.box[1] - Math.abs(lz);
      const [ox, oz] = ex < ez ? [Math.sign(lx || 1) * (o.box[0] + RADIUS), lz] : [lx, Math.sign(lz || 1) * (o.box[1] + RADIUS)];
      p.r = o.x + ox * o.c + oz * o.n; p.f = -(o.z - ox * o.n + oz * o.c); return;
    }
    cx = o.x + qx * o.c + qz * o.n; cz = o.z - qx * o.n + qz * o.c;
  } else if (o.x0 !== undefined) {
    const dx = o.x1 - o.x0, dz = o.z1 - o.z0, len = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - o.x0) * dx + (z - o.z0) * dz) / len));
    cx = o.x0 + dx * t; cz = o.z0 + dz * t;
  } else { cx = o.x; cz = o.z; }
  let dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz);
  const need = (o.r ?? 0) + RADIUS;
  if (d >= need) return;
  if (d < 1e-3) { dx = 0; dz = 1; d = 1; }
  p.r = cx + dx / d * need; p.f = -(cz + dz / d * need);
}

/** The game most people stand at: standing is [[id, sport or null]]. Even: the one the leader stands at, otherwise the one that was on already. Null when nobody stands anywhere. */
export function popular(standing, leader, current) {
  const count = new Map();
  for (const [, sport] of standing) if (sport) count.set(sport, (count.get(sport) ?? 0) + 1);
  if (!count.size) return null;
  const top = Math.max(...count.values()), tied = [...count.keys()].filter((s) => count.get(s) === top), boss = standing.find(([id]) => id === leader)?.[1];
  return tied.includes(boss) ? boss : tied.includes(current) ? current : tied[0];
}

/** Who the shared camera shows: everybody, however far apart they walk, so nobody loses sight of themselves. */
export function cameraGroup(list) {
  return list.map((_, i) => i);
}

export function createPlaza(sportIds, options) {
  const yard = createPlayground(options);
  const spots = planPark(sportIds).map((s) => {
    const d = Math.hypot(s.x, s.z) || 1;
    return { ...s, prop: { x: s.x + s.x / d * 1.9, z: s.z + s.z / d * 1.9 }, board: { x: s.x + s.x / d * 3.6, z: s.z + s.z / d * 3.6, w: 2.8 } };
  });
  const solids = solidsOf(spots);
  const people = new Map(); // id -> see stepPeople, plus {emote, emoteEnd, near, nearFor}
  let joined = 0;

  function setMembers(ids) {
    for (const id of people.keys()) if (!ids.includes(id)) { part(people.get(id)); people.delete(id); }
    for (const id of ids) {
      if (people.has(id)) continue;
      const place = [-1.5, 1.5, -4.2, 4.2, -2.9, 2.9, -5.6, 5.6][joined++ % 8]; // in front of the fountain, dropping in
      people.set(id, { r: place, f: -5, vr: 0, vf: 0, h: 2.2, vh: 0, on: false, face: Math.PI, still: 0, stick: [0, 0], stickAt: -Infinity, emote: null, emoteEnd: 0, near: null, nearFor: 0 });
    }
  }

  function move(id, x, y, now) {
    const p = people.get(id);
    if (!p || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const k = 1 / Math.max(1, Math.hypot(x, y));
    p.stick = [Math.max(-1, Math.min(1, x)) * k, Math.max(-1, Math.min(1, y)) * k];
    p.stickAt = now;
    if (p.goal && Math.hypot(...p.stick) > STICK) p.goal = null; // they walk somewhere else after all
  }
  function jump(id) {
    const p = people.get(id);
    if (p?.on && !p.pair) { p.vh = 5.4; p.emote = p.goal = null; }
  }
  /** False when there is no such emote or person. 'join' answers whoever nearby is waiting for somebody. */
  function emote(id, name, now) {
    const p = people.get(id), e = EMOTES.find((q) => q.id === name);
    if (!p || (!e && name !== 'join')) return false;
    if (p.pair) { if (now - p.pair.since < 600) return true; part(p); }
    p.goal = null;
    // Two who want the same thing find each other.
    const other = !e || e.pair ? waiting(p, e?.id) : null;
    if (other) { p.emote = null; p.goal = { who: other, until: now + 4500 }; return true; }
    if (!e) return false;
    p.emote = name === 'sit' && p.emote === 'sit' ? null : name;
    p.emoteEnd = now + e.seconds * 1000; p.asked = now;
    return true;
  }

  const apart = (a, b) => Math.hypot(a.r - b.r, a.f - b.f), pairOf = (p) => (p.emote && !p.pair ? EMOTES.find((e) => e.id === p.emote && e.pair) : null);
  /** The nearest person who waits for somebody, for one move or for any. */
  function waiting(p, name = null, reach = HEAR) {
    let best = null;
    for (const q of people.values()) if (q !== p && q.on && pairOf(q) && (!name || q.emote === name) && apart(p, q) < (best ? apart(p, best) : reach)) best = q;
    return best;
  }
  /** Ends a move for two, for both. */
  function part(p) { if (!p?.pair) return; const q = p.pair.with; for (const o of [p, q]) { o.pair = null; o.emote = null; o.still = 0; } }
  /** They stand side by side as the camera sees them, so both faces show. */
  function together(asker, p, now) {
    const e = pairOf(asker), mid = [(asker.r + p.r) / 2, (asker.f + p.f) / 2], left = asker.r <= p.r ? asker : p;
    for (const [o, with_] of [[asker, p], [p, asker]]) {
      const s = o === left ? -1 : 1;
      Object.assign(o, { goal: null, vr: 0, vf: 0, face: -s * Math.PI / 2, emote: `${e.id}-${s < 0 ? 'a' : 'b'}`, emoteEnd: now + e.pair * 1000 });
      o.pair = { with: with_, since: now, from: [o.r, o.f], to: [mid[0] + s * e.gap / 2, mid[1]], held: now - o.stickAt < 600 && Math.hypot(...o.stick) > STICK };
    }
  }
  /** Before people step: whoever answered walks over by themselves. */
  function lead(now) {
    for (const p of people.values()) {
      if (!p.goal) continue;
      const q = p.goal.who;
      if (now > p.goal.until || !pairOf(q) || ![...people.values()].includes(q)) { p.goal = null; p.stick = [0, 0]; continue; }
      const d = apart(p, q) || 1; p.stick = [(q.r - p.r) / d, (q.f - p.f) / d]; p.stickAt = now;
    }
  }
  /** After people stepped: who is close enough begins, and who has begun stays in place. */
  function meet(now, events) {
    for (const p of people.values()) {
      if (p.pair || !p.on || (p.emote && !pairOf(p))) continue;
      const q = p.goal ? (apart(p, p.goal.who) < TOUCH ? p.goal.who : null) : waiting(p, p.emote, TOUCH);
      if (q && pairOf(q) && now - q.asked > 400) { together(q, p, now); }
    }
    for (const p of people.values()) {
      if (!p.pair) continue;
      const u = Math.min(1, (now - p.pair.since) / 350), k = u * u * (3 - 2 * u), { from, to } = p.pair;
      p.r = from[0] + (to[0] - from[0]) * k; p.f = from[1] + (to[1] - from[1]) * k; p.vr = p.vf = 0; p.still = 0;
      const pushing = Math.hypot(...p.stick) > STICK && now - p.stickAt < 600;
      if (!pushing) p.pair.held = false;
      if (p.emote === 'highfive-a' && now - p.pair.since >= (CLAPS[p.pair.claps ?? 0] ?? Infinity) * 1000) { p.pair.claps = (p.pair.claps ?? 0) + 1; events.push({ t: 'clap', pair: [p, p.pair.with].map((o) => [...people].find(([, q]) => q === o)?.[0]) }); }
      if (now >= p.emoteEnd || (pushing && !p.pair.held)) part(p);
    }
  }

  function push(p, x, z, radius) {
    let dx = p.r - x, dz = -p.f - z, d = Math.hypot(dx, dz);
    if (d >= radius) return;
    if (d < 1e-3) { dx = 0; dz = 1; d = 1; p.f = -z; p.r = x; }
    p.r = x + dx / d * radius;
    p.f = -(z + dz / d * radius);
  }

  /** Returns the pairs that just bumped into each other. What happens in the playground is added to `events`. */
  function update(dt, now, events = []) {
    dt = Math.max(0, Math.min(0.05, dt));
    lead(now);
    const bumps = stepPeople([...people], dt, now, SPEED, (p) => groundAt(p.r, -p.f, p.h));
    meet(now, events);
    yard.update(people, dt, events);
    for (const p of people.values()) {
      push(p, 0, 0, FOUNTAIN + RADIUS);
      for (const o of solids) bump(p, o);
      keepInside(p);
      if (p.emote && !p.pair && (now >= p.emoteEnd || Math.hypot(...p.stick) > STICK && now - p.stickAt < 600)) p.emote = null;
      const spot = spots.find((s) => Math.hypot(s.x - p.r, s.z + p.f) < REACH)?.id ?? null;
      p.nearFor = spot === p.near ? p.nearFor + dt : 0;
      p.near = spot;
    }
    return bumps;
  }

  const round = (v) => Math.round(v * 1000) / 1000;
  /** What a screen needs to draw a person: face is their heading, 0 = away from the camera, or null to look at the camera. */
  function person(id) {
    const p = people.get(id);
    return p ? { x: round(p.r), z: round(-p.f), h: round(p.h), air: !p.on, face: p.pair ? round(p.face) : p.face === null || p.still > 6 ? null : round(p.face), speed: round(Math.min(1, Math.hypot(p.vr, p.vf) / SPEED)), emote: p.emote } : null;
  }
  return {
    spots, yard, setMembers, move, jump, emote, update, person,
    /** The sport somebody has walked up to, or null. */
    near(id) { const p = people.get(id); return p?.near && p.nearFor >= SETTLE ? p.near : null; },
    /** Who nearby waits for this person: {id, move}, or null. For a big button on their phone. */
    asks(id) { const p = people.get(id), q = p && !p.pair && !p.goal && !pairOf(p) ? waiting(p) : null; return q ? { id: [...people].find(([, o]) => o === q)[0], move: q.emote } : null; },
    /** Everyone at once, for watching screens. */
    snapshot(aliasOf) { return Object.fromEntries([...people.keys()].map((id) => [aliasOf(id), person(id)])); },
    get calm() { return yard.calm && ![...people.values()].some((p) => p.still < 4 || p.emote || !p.on); },
  };
}

/** Names over heads: how many pixels each one goes up so that none covers another. tags: [{x, y, w, h, up}] in pixels,
 * x the middle and y the bottom; up: where it was before, so that two people side by side do not swap all the time.
 * The one lowest in the picture is nearest and stays. */
export function liftTags(tags, most = 3) {
  const order = tags.map((t, i) => [t.y - (t.up ? 8 : 0), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]), done = [], out = Array(tags.length).fill(0);
  for (const [, i] of order) {
    const t = tags[i], near = done.filter((q) => Math.abs(q.x - t.x) < (q.w + t.w) / 2 + 3);
    const hits = (up) => near.filter((q) => Math.abs(q.y - (t.y - up)) < (q.h + t.h) / 2).length;
    // Stay, or go just above one of the others; the lowest free place wins.
    const ups = [0, ...near.map((q) => t.y - q.y + (q.h + t.h) / 2 + 1)].filter((up) => up >= 0 && up <= most * t.h + 9).sort((p, q) => p - q);
    const best = ups.find((up) => !hits(up)) ?? ups.reduce((p, q) => (hits(q) < hits(p) ? q : p));
    out[i] = best;
    done.push({ ...t, y: t.y - best });
  }
  return out;
}

/** People from another computer: only finite numbers inside the park and known emotes get through. */
export function cleanPeople(raw) {
  const out = {}, num = (v, low, high) => (Number.isFinite(v) ? Math.max(low, Math.min(high, v)) : 0);
  for (const [id, p] of Object.entries(raw && typeof raw === 'object' ? raw : {}).slice(0, 8)) {
    if (!/^p[0-7]$/.test(id) || !p || typeof p !== 'object') continue;
    out[id] = { x: num(p.x, -PARK.rx, PARK.rx), z: num(p.z, -PARK.rz, YARD.z1), h: num(p.h, 0, 12), air: Boolean(p.air), face: Number.isFinite(p.face) ? num(p.face, -10, 10) : null, speed: num(p.speed, 0, 1), emote: KNOWN.has(p.emote) ? p.emote : null };
  }
  return out;
}
