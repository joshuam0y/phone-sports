// The sports park where everybody waits between games: where things stand and how people walk about.
// Pure: no DOM, no Three.js. Metres; x = right, z = toward the camera, the fountain is at 0,0.
import { stepPeople } from './crowd.js';
import { createPlayground, groundAt, keepInside, YARD } from './playground.js';
import { PARK } from './plaza-size.js';

export { PARK };

export const EMOTES = [
  { id: 'wave', name: 'Wave', icon: '👋', seconds: 2.6 }, { id: 'dance', name: 'Dance', icon: '🕺', seconds: 6 },
  { id: 'cheer', name: 'Cheer', icon: '🙌', seconds: 2.4 }, { id: 'laugh', name: 'Laugh', icon: '😂', seconds: 2.8 },
  { id: 'flex', name: 'Flex', icon: '💪', seconds: 3.2 }, { id: 'sit', name: 'Sit', icon: '🧘', seconds: Infinity },
];
export const FOUNTAIN = 2.5;                 // radius nobody can enter
const RADIUS = 0.42;
const SPEED = 4.6;
const REACH = 1.75;      // this close to the middle of a spot counts as standing on it
const SETTLE = 0.3;      // seconds on a spot before it counts, so walking past picks nothing
const PROP = 0.75;       // size of the obstacle at the back of every spot
const STICK = 0.15;

/** Where each sport's set piece stands: round the oval, with the side toward the camera left open. */
export function layout(count) {
  const gap = 0.95; // radians left free in front, on both sides together
  // Even steps along the edge, not even angles: an oval is longer at the sides.
  const at = (a) => ({ x: Math.sin(a) * (PARK.rx - 3.1), z: Math.cos(a) * (PARK.rz - 2.3) });
  const path = [], N = 720;
  let length = 0, before = null;
  for (let i = 0; i <= N; i++) {
    const a = gap / 2 + (2 * Math.PI - gap) * i / N, p = at(a);
    if (before) length += Math.hypot(p.x - before.x, p.z - before.z);
    path.push({ ...p, length });
    before = p;
  }
  return Array.from({ length: count }, (_, i) => {
    const want = count === 1 ? length / 2 : length * (count - 1 - i) / (count - 1); // the first sport is at the front left
    const p = path.find((q) => q.length >= want - 1e-9) ?? path.at(-1);
    return { x: p.x, z: p.z, turn: Math.atan2(-p.x, -p.z) }; // turn: rotation about y that faces the fountain
  });
}

export function createPlaza(sportIds, options) {
  const yard = createPlayground(options);
  const spots = layout(sportIds.length).map((s, i) => {
    const d = Math.hypot(s.x, s.z) || 1;
    return { ...s, id: sportIds[i], prop: { x: s.x + s.x / d * 1.9, z: s.z + s.z / d * 1.9 } };
  });
  const people = new Map(); // id -> see stepPeople, plus {emote, emoteEnd, near, nearFor}
  let joined = 0;

  function setMembers(ids) {
    for (const id of people.keys()) if (!ids.includes(id)) people.delete(id);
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
  }
  function jump(id) {
    const p = people.get(id);
    if (p?.on) { p.vh = 5.4; p.emote = null; }
  }
  /** False when there is no such emote or person. */
  function emote(id, name, now) {
    const p = people.get(id), e = EMOTES.find((q) => q.id === name);
    if (!p || !e) return false;
    p.emote = name === 'sit' && p.emote === 'sit' ? null : name;
    p.emoteEnd = now + e.seconds * 1000;
    return true;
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
    const bumps = stepPeople([...people], dt, now, SPEED, (p) => groundAt(p.r, -p.f, p.h), yard.speedOf);
    yard.update(people, dt, events);
    for (const p of people.values()) {
      push(p, 0, 0, FOUNTAIN + RADIUS);
      for (const s of spots) push(p, s.prop.x, s.prop.z, PROP + RADIUS);
      keepInside(p);
      if (p.emote && (now >= p.emoteEnd || Math.hypot(...p.stick) > STICK && now - p.stickAt < 600)) p.emote = null;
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
    return p ? { x: round(p.r), z: round(-p.f), h: round(p.h), air: !p.on, face: p.face === null || p.still > 6 ? null : round(p.face), speed: round(Math.min(1, Math.hypot(p.vr, p.vf) / SPEED)), emote: p.emote } : null;
  }
  return {
    spots, yard, setMembers, move, jump, emote, update, person,
    /** The sport somebody has walked up to, or null. */
    near(id) { const p = people.get(id); return p?.near && p.nearFor >= SETTLE ? p.near : null; },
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
    out[id] = { x: num(p.x, YARD.x0, YARD.x1), z: num(p.z, -PARK.rz, YARD.z1), h: num(p.h, 0, 12), air: Boolean(p.air), face: Number.isFinite(p.face) ? num(p.face, -10, 10) : null, speed: num(p.speed, 0, 1), emote: EMOTES.some((e) => e.id === p.emote) ? p.emote : null };
  }
  return out;
}
