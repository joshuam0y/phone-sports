// The playground in front of the sports park: a ball with two goals, trampolines, and a climbing course with a slide. Pure: no DOM, no Three.js. Metres; x = right, z = toward the camera.
// People are the ones from js/plaza.js: {r: x, f: -z, h: height of the feet, vr, vf, vh, on}.
import { PARK, WINGS } from './plaza-size.js';

export const YARD = { x0: -27, x1: 27, z0: 11.4, z1: 27.4 };
export const GATE = { half: 2.5, z0: 6, z1: 14 };       // the way from the park into the yard
export const PITCH = { x0: -9.8, x1: 9.8, z0: -5.8, z1: 4.6, goal: 1.8, depth: 1.1 }; // the heart of the park, all the games round it; goal: half the width of the mouth
const MID = [(PITCH.x0 + PITCH.x1) / 2, (PITCH.z0 + PITCH.z1) / 2];
/** The splash fountain with its dance floor. */
export const SPLASH = { x: -9.5, z: 19.4, r: 2.5 };
/** Run over it and it takes your colour; when it is full, whoever has the most tiles wins and it starts again. */
export const FLOOR = { x0: 4.4, z0: 18.6, n: 6, m: 5, s: 1.3 };
/** A piano to walk on: one key after the other. */
export const PIANO = { x0: -25.6, z0: 17.2, n: 8, w: 1.05, d: 3.4 };
const EAST = 8.6; // the climb stands at the side, so that it hides nobody
const box = (x, z, w, d, h) => ({ x0: x + EAST - w / 2, x1: x + EAST + w / 2, z0: z - d / 2, z1: z + d / 2, h });
/** The climb, in order; the last one is the tower with the bell. */
export const BLOCKS = [box(7.6, 24.6, 2.1, 2.1, 0.55), box(10.6, 24.6, 1.9, 1.9, 1.1), box(13.6, 24.4, 1.9, 1.9, 1.6), box(16.7, 21.6, 1.2, 5.4, 1.95), box(16.4, 16.4, 1.9, 1.9, 2.4), box(13.1, 16.2, 1.8, 1.8, 2.85), box(9.3, 16.4, 3, 3, 3.3)];
export const SLIDE = { x0: 3.4 + EAST, x1: 7.8 + EAST, z0: 15.6, z1: 17.2, h: 3.3 }; // high at x1, down to the grass at x0
export const TRAMPOLINES = [{ x: 5.6, z: 14.8, r: 1.6, h: 0.3 }, { x: 9.4, z: 14.6, r: 1.4, h: 0.3 }];
export const START = { x: 5 + EAST, z: 24.6, r: 1.05 };
export const BALL = 0.46;
const RADIUS = 0.42, STEP = 0.32, SHOW = 6;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const within = (b, x, z, pad = 0) => x > b.x0 - pad && x < b.x1 + pad && z > b.z0 - pad && z < b.z1 + pad;

/** How high the ground is for somebody whose feet are at height h: only what they stand on or over counts. */
export function groundAt(x, z, h) {
  let g = 0;
  const top = (v) => { if (v <= h + STEP && v > g) g = v; };
  if (z < YARD.z0) return 0;
  for (const b of BLOCKS) if (within(b, x, z, 0.16)) top(b.h);
  for (const t of TRAMPOLINES) if (Math.hypot(x - t.x, z - t.z) < t.r) top(t.h);
  if (within(SLIDE, x, z, 0.05)) top(slideAt(x));
  return g;
}
const slideAt = (x) => { const t = clamp((x - SLIDE.x0) / (SLIDE.x1 - SLIDE.x0), 0, 1); return SLIDE.h * t * t * (1.6 - 0.6 * t); };

/** Keeps a person inside the park (the middle and its four neighbourhoods), the gate or the yard, whichever is nearest. */
export function keepInside(p) {
  const x = p.r, z = -p.f, spots = [];
  const boxes = [...WINGS.map(([x0, x1, z0, z1]) => ({ x0: x0 + RADIUS, x1: x1 - RADIUS, z0: z0 + RADIUS, z1: z1 - RADIUS })),
    { x0: YARD.x0 + RADIUS, x1: YARD.x1 - RADIUS, z0: YARD.z0 + RADIUS, z1: YARD.z1 - RADIUS }, { x0: -GATE.half, x1: GATE.half, z0: GATE.z0, z1: GATE.z1 }];
  for (const b of boxes) {
    if (within(b, x, z)) return false;
    spots.push([clamp(x, b.x0, b.x1), clamp(z, b.z0, b.z1)]);
  }
  const [nx, nz] = spots.reduce((a, b) => (Math.hypot(b[0] - x, b[1] - z) < Math.hypot(a[0] - x, a[1] - z) ? b : a));
  p.r = nx; p.f = -nz; p.vr *= 0.7; p.vf *= 0.7;
  return true;
}

export function createPlayground() {
  const ball = { x: MID[0], z: MID[1], y: BALL, vx: 0, vz: 0, vy: 0, last: null, wait: 0 };
  const score = [0, 0];       // left goal, right goal
  const runs = new Map();     // person -> {t, step}
  const tiles = Array(FLOOR.n * FLOOR.m).fill(null), keys = new Map(); let dry = 0, since = 0; // tiles: who ran over each one last; keys: person -> the key they stand on
  let result = null;          // {words, by, left}
  let best = null;            // {id, t}: the fastest climb while this screen is open

  const say = (words, by = null, left = SHOW) => { result = { words, by, left }; };
  function walls(p) {
    const x = p.r, z = -p.f;
    if (z < YARD.z0) return;
    const out = (b, h) => {
      if (p.h > h - STEP || !within(b, x, z, RADIUS * 0.6)) return;
      const pad = RADIUS * 0.6, d = [x - b.x0 + pad, b.x1 + pad - x, z - b.z0 + pad, b.z1 + pad - z], k = d.indexOf(Math.min(...d));
      if (k === 0) { p.r = b.x0 - pad; p.vr = Math.min(0, p.vr); } else if (k === 1) { p.r = b.x1 + pad; p.vr = Math.max(0, p.vr); } else if (k === 2) { p.f = -(b.z0 - pad); p.vf = Math.max(0, p.vf); } else { p.f = -(b.z1 + pad); p.vf = Math.min(0, p.vf); }
    };
    for (const b of BLOCKS) out(b, b.h);
    if (within(SLIDE, x, z, RADIUS * 0.6)) out(SLIDE, slideAt(x));
  }

  function kick(id, p, events) {
    const dx = ball.x - p.r, dz = ball.z + p.f, d = Math.hypot(dx, dz), reach = RADIUS + BALL;
    if (d >= reach || p.h > ball.y + 0.5 || ball.wait > 0) return;
    const nx = d > 1e-3 ? dx / d : 1, nz = d > 1e-3 ? dz / d : 0, toward = Math.max(0, (p.vr - ball.vx) * nx + (-p.vf - ball.vz) * nz);
    ball.x = p.r + nx * reach; ball.z = -p.f + nz * reach;
    const hit = toward * 1.75 + (p.h > 0.1 ? 2.5 : 0.4); // jumping into it kicks harder
    ball.vx += nx * hit; ball.vz += nz * hit; ball.vy = Math.max(ball.vy, toward * 0.45 + (p.h > 0.1 ? 2.2 : 0));
    if (toward > 1) { ball.last = id; events.push({ t: 'kick', by: id }); }
  }
  function rollBall(dt, events) {
    if (ball.wait > 0) { if ((ball.wait -= dt) <= 0) Object.assign(ball, { x: MID[0], z: MID[1], y: 3.4, vx: 0, vz: 0, vy: 0, last: null }); return; }
    const speed = Math.hypot(ball.vx, ball.vz), most = 15;
    if (speed > most) { ball.vx *= most / speed; ball.vz *= most / speed; }
    const drag = Math.exp(-dt * (ball.y > BALL + 0.02 ? 0.25 : 0.95));
    ball.vx *= drag; ball.vz *= drag; ball.vy -= 14 * dt;
    ball.x += ball.vx * dt; ball.z += ball.vz * dt; ball.y += ball.vy * dt;
    if (ball.y < BALL) { ball.y = BALL; ball.vy = ball.vy < -1.6 ? -ball.vy * 0.55 : 0; }
    const mid = (PITCH.z0 + PITCH.z1) / 2, mouth = Math.abs(ball.z - mid) < PITCH.goal - BALL * 0.6 && ball.y < 2;
    if (ball.z < PITCH.z0 + BALL) { ball.z = PITCH.z0 + BALL; ball.vz = Math.abs(ball.vz) * 0.75; }
    if (ball.z > PITCH.z1 - BALL) { ball.z = PITCH.z1 - BALL; ball.vz = -Math.abs(ball.vz) * 0.75; }
    for (const [side, line, sign] of [[0, PITCH.x0, 1], [1, PITCH.x1, -1]]) {
      const inside = (ball.x - line) * sign; // metres in front of this goal line
      if (inside < -BALL * 0.5 && mouth) {
        score[side]++; ball.wait = 1.6; ball.vx *= 0.1; ball.vz *= 0.1;
        say('GOAL!', ball.last, 2.6); events.push({ t: 'goal', by: ball.last, side }); return;
      }
      if (inside < BALL && !mouth) { ball.x = line + sign * BALL; ball.vx = sign * Math.abs(ball.vx) * 0.75; }
    }
  }

  const tileAt = (x, z) => { const i = Math.floor((x - FLOOR.x0) / FLOOR.s), k = Math.floor((z - FLOOR.z0) / FLOOR.s); return i < 0 || k < 0 || i >= FLOOR.n || k >= FLOOR.m ? -1 : k * FLOOR.n + i; };
  const keyAt = (x, z) => (z < PIANO.z0 || z > PIANO.z0 + PIANO.d ? -1 : ((i) => (i < 0 || i >= PIANO.n ? -1 : i))(Math.floor((x - PIANO.x0) / PIANO.w)));
  function toys(list, dt, events) {
    if (dry > 0 && (dry -= dt) <= 0) tiles.fill(null);
    for (const [id, p] of list) {
      const x = p.r, z = -p.f, key = p.on ? keyAt(x, z) : -1, tile = p.on && dry <= 0 ? tileAt(x, z) : -1;
      if (key !== (keys.get(id) ?? -1)) { keys.set(id, key); if (key >= 0) events.push({ t: 'note', by: id, n: key }); }
      if (tile >= 0 && tiles[tile] !== id) {
        if (tiles.every((v) => v === null)) since = 0;
        tiles[tile] = id; events.push({ t: 'paint', by: id });
      }
    }
    since += dt; const there = new Set(list.map(([id]) => id)); for (const id of keys.keys()) if (!there.has(id)) keys.delete(id);
    if (dry <= 0 && tiles.every((v) => v !== null)) {
      const count = new Map(); for (const v of tiles) count.set(v, (count.get(v) ?? 0) + 1);
      const [[who, n]] = [...count].sort((a, b) => b[1] - a[1]); dry = 4;
      say(count.size > 1 ? `painted the most: ${n} of ${tiles.length} tiles!` : `painted the whole floor in ${since.toFixed(1)} seconds!`, who, 4); events.push({ t: 'painted', by: who });
    }
  }

  /** people: Map of id -> person, already moved. */
  function update(people, dt, events = []) {
    const list = [...people];
    for (const [id, p] of list) {
      const x = p.r, z = -p.f;
      walls(p); kick(id, p, events);
      const tramp = TRAMPOLINES.find((t) => Math.hypot(x - t.x, z - t.z) < t.r && Math.abs(p.h - t.h) < 0.05);
      if (tramp && p.on) { p.vh = Math.min(11, Math.max(6.4, (p.fell ?? 0) * 0.92 + 1.6)); p.h += 0.02; p.on = false; p.fell = 0; events.push({ t: 'bounce', by: id }); }
      if (p.on && p.h > 0.12 && within(SLIDE, x, z, 0.05) && Math.abs(p.h - slideAt(x)) < 0.3) { p.vr = Math.min(p.vr, -7.5); p.sliding = true; } else p.sliding = false;
      // the climb
      if (Math.hypot(x - START.x, z - START.z) < START.r && p.h < 0.1) runs.set(id, { t: 0, step: -1 });
      const run = runs.get(id);
      if (run) {
        run.t += dt;
        const b = BLOCKS[run.step + 1];
        if (b && p.on && within(b, x, z, 0.16) && Math.abs(p.h - b.h) < 0.05) {
          run.step++;
          if (run.step === BLOCKS.length - 1) {
            const t = Math.round(run.t * 10) / 10, record = !best || t < best.t;
            if (record) best = { id, t };
            runs.delete(id); say(`reached the bell in ${t.toFixed(1)} seconds${record ? '. Best climb so far!' : '!'}`, id); events.push({ t: 'bell', by: id, time: t });
          } else events.push({ t: 'step', by: id });
        }
        if (run.t > 90 || z < YARD.z0) runs.delete(id);
      }
    }
    for (const id of runs.keys()) if (!people.has(id)) runs.delete(id);
    rollBall(dt, events); toys(list, dt, events);

    if (result && (result.left -= dt) <= 0) result = null;
    return events;
  }

  const r2 = (v) => Math.round(v * 100) / 100;
  return {
    update, ball, score,
    get calm() { return !result && dry <= 0 && ball.wait <= 0 && Math.hypot(ball.vx, ball.vz) < 0.05 && ball.y <= BALL; },
    /** What a screen draws. as: turns an id into the public one. */
    look(as = (id) => id) {
      const run = [...runs].map(([id, r]) => [as(id), Math.round(r.t * 10) / 10]).filter(([id, t]) => id && t > 0.4);
      return {
        ball: [r2(ball.x), r2(ball.y), r2(ball.z)], score: [...score],
        result: result && { words: result.words, by: result.by && as(result.by) }, runs: run, best: best && { by: as(best.id), t: best.t },
        tiles: tiles.map((v) => (v && as(v)) || null), keys: [...new Set([...keys.values()].filter((k) => k >= 0))],
      };
    },
  };
}

/** What another computer said about the playground: only sound numbers and short words get through. */
export function cleanLook(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const num = (v, lo, hi) => (Number.isFinite(v) ? clamp(v, lo, hi) : 0), who = (v) => (/^p[0-7]$/.test(v) ? v : null);
  const spot = (a) => [num(a?.[0], -25, 25), num(a?.[1], 0, 12), num(a?.[2], -15, 32)], pairs = (a) => (Array.isArray(a) ? a.slice(0, 8).map((q) => [who(q?.[0]), num(q?.[1], 0, 999)]).filter(([id]) => id) : []);
  return {
    ball: spot(raw.ball), score: [0, 1].map((i) => num(raw.score?.[i], 0, 999)), runs: pairs(raw.runs),
    result: raw.result && typeof raw.result.words === 'string' ? { words: raw.result.words.slice(0, 70), by: who(raw.result.by) } : null,
    tiles: Array.from({ length: FLOOR.n * FLOOR.m }, (_, i) => who(raw.tiles?.[i])), keys: (Array.isArray(raw.keys) ? raw.keys : []).filter((k) => Number.isInteger(k) && k >= 0 && k < PIANO.n).slice(0, 8),
    best: raw.best && who(raw.best.by) ? { by: who(raw.best.by), t: num(raw.best.t, 0, 99) } : null,
  };
}
