// The sports park where everybody waits between games: where things stand and how people walk about.
// Pure: no DOM, no Three.js. Metres; x = right, z = toward the camera, the fountain is at 0,0.
import { stepPeople } from './crowd.js';
import { createPlayground, groundAt, keepInside, YARD } from './playground.js';
import { CLAPS, EMOTES, KNOWN, isPair } from './moves.js';
import { PARK } from './plaza-size.js';
import { PITCH, SPLASH } from './playground.js';
import { GROUPS, familyOf, spotOf } from './groups.js';

export { PARK };

export { EMOTES };
export const FOUNTAIN = SPLASH.r;                 // radius nobody can enter
const RADIUS = 0.42;
const SPEED = 7;
export const REACH = 1.75;      // this close to the middle of a spot counts as standing on it
const SETTLE = 0.3;      // seconds on a spot before it counts, so walking past picks nothing
const PROP = 0.75;       // size of the obstacle at the back of every spot
const STICK = 0.15;
const HEAR = 9, TOUCH = 1.25;   // how far away somebody can answer with a tap; this close is an answer by itself

/** The five areas (js/groups.js), each two or three spots round its own middle, open toward the fountain, so the way in is clear.
 * at: the middle. back: the direction of the game in the middle of the horseshoe, in degrees from straight back. Games not named here (new ones) join the area with the most room. */
const PLACES = { aim: [[-15.1, -0.4], -80], nets: [[-14.3, -12.8], -44], run: [[-0.5, -18.5], -30, 7], party: [[13.2, -13.2], 11], ball: [[15.1, -0.4], 80] };
const RING = 5.4; // metres from the middle of an area to a game; wider where there are four
export const HOODS = GROUPS.map((g) => ({ ...g, at: PLACES[g.id][0], back: PLACES[g.id][1], ring: PLACES[g.id][2] ?? RING }));
/** Spots kept ready, with a sign, for sports still being built. They turn into the real spot when the sport is in the catalog. */
export const SOON = [
  { id: 'track', name: 'Track & Field', color: '#c2410c' },
  { id: 'fishing', name: 'Fishing', color: '#1f7f8c' },
  { id: 'hunting', name: 'Hunting', color: '#8a4a1c' },
];
export const BENCHES = [[-10, 9.5], [12, 9.5]];
export const hoodOf = (id) => HOODS.find((h) => h.sports.includes(id))?.id ?? null;

const STEP = 75 * Math.PI / 180, WIDE = 170 * Math.PI / 180; // how far round from one game to the next
const r2 = (v) => Math.round(v * 100) / 100;

/** Every spot of the park for these sports: [{id, hood, x, z, turn, out, soon}], plus the ready-made spots for sports not out yet.
 * turn: rotation about y that faces the middle of its area. out: the direction away from there, for what stands behind the spot. */
export function planPark(sportIds) {
  const ids = sportIds.filter((id) => spotOf(id) === id || !sportIds.includes(spotOf(id)));
  for (const s of SOON) if (!ids.includes(s.id) && !sportIds.includes(s.id)) ids.push(s.id);
  const groups = Object.fromEntries(HOODS.map((h) => [h.id, h.sports.filter((id) => ids.includes(id))]));
  for (const id of ids) if (!hoodOf(id)) HOODS.map((h) => groups[h.id]).reduce((a, g) => (g.length < a.length ? g : a)).push(id);
  return HOODS.flatMap((h) => groups[h.id].map((id, i, list) => {
    const a = h.back * Math.PI / 180 + Math.min(STEP, WIDE / Math.max(1, list.length - 1)) * (i - (list.length - 1) / 2), out = [Math.sin(a), -Math.cos(a)];
    const soon = !sportIds.includes(id), info = SOON.find((s) => s.id === id);
    return { id, hood: h.id, x: r2(h.at[0] + out[0] * h.ring), z: r2(h.at[1] + out[1] * h.ring), out, turn: Math.atan2(-out[0], -out[1]), soon, ...(soon && info ? { name: info.name, color: info.color } : familyOf(id) ? { name: familyOf(id).name } : {}) };
  }));
}

export const HOOD_GATES = []; // the park is small enough to see every game from the fountain, so the areas need no signs of their own
export const LAMPS = [[-11, -6.2], [11, -6.2], [-7.5, 6.5], [7.5, 6.5]];
/** Which areas somebody is in or close to: only there do the signs of the single games stand up. */
export const areasNear = (people) => HOODS.filter((h) => people.some((p) => Math.hypot(p.x - h.at[0], p.z - h.at[1]) < RING + 5)).map((h) => h.id);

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
      case 'karate': for (const a of [-1, 1]) post(a * 1.2, -2.3); wall(-0.55, -1.5, 0.55, -1.5, 0.25); break;
      case 'boxing': for (const a of [-1, 1]) post(a * 1.9, -2.4); break;
      case 'sword': post(0, -2.1, 0.6); break;
      case 'wake': wall(-1.2, -2.2, -0.5, -2.2, 0.15); wall(0.35, -2.1, 1.35, -2.1, 0.4); break;
      case 'snow': wall(-0.95, -2.2, 1.15, -2.2, 0.2); break;
      case 'karts': post(-0.2, -1.95, 0.8); post(1.35, -2.3, 0.08); break;
      case 'frisbee': post(0.3, -2.1, 0.45); break;
      case 'board': post(-0.75, -2.1, 0.5); post(0.75, -2.1, 0.5); break;
      case 'race': case 'dash': post(-1.1, -2, 0.5); post(1.1, -2, 0.5); break; // people can slip through the gap
      case 'donkey': case 'hunting': case 'fishing': post(0, -2.05, 0.8); break;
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
    return { ...s, prop: { x: s.x + s.out[0] * 1.9, z: s.z + s.out[1] * 1.9 }, board: { x: s.x + s.out[0] * 3.6, z: s.z + s.out[1] * 3.6, w: 2.8 } };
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
      push(p, SPLASH.x, SPLASH.z, FOUNTAIN + RADIUS);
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
