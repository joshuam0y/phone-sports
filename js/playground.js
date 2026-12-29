// The playground in front of the sports park: a ball with two goals, trampolines, a climbing course with a slide,
// and pads that start tag or a coin hunt. Pure: no DOM, no Three.js. Metres; x = right, z = toward the camera.
// People are the ones from js/plaza.js: {r: x, f: -z, h: height of the feet, vr, vf, vh, on}.
import { PARK } from './plaza-size.js';

export const YARD = { x0: -19, x1: 19, z0: 11.4, z1: 27.4 };
export const GATE = { half: 2.5, z0: 6, z1: 14 };       // the way from the park into the yard
export const PITCH = { x0: -17.6, x1: -4.4, z0: 13.2, z1: 24.6, goal: 2.3, depth: 1.1 }; // goal: half the width of the mouth
const box = (x, z, w, d, h) => ({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h });
/** The climb, in order; the last one is the tower with the bell. */
export const BLOCKS = [box(7.6, 24.6, 2.1, 2.1, 0.55), box(10.6, 24.6, 1.9, 1.9, 1.1), box(13.6, 24.4, 1.9, 1.9, 1.6), box(16.7, 21.6, 1.2, 5.4, 1.95), box(16.4, 16.4, 1.9, 1.9, 2.4), box(13.1, 16.2, 1.8, 1.8, 2.85), box(9.3, 16.4, 3, 3, 3.3)];
export const SLIDE = { x0: 3.4, x1: 7.8, z0: 15.6, z1: 17.2, h: 3.3 }; // high at x1, down to the grass at x0
export const TRAMPOLINES = [{ x: 9.6, z: 20.6, r: 1.55, h: 0.3 }, { x: 13.2, z: 20.4, r: 1.35, h: 0.3 }];
export const START = { x: 5, z: 24.6, r: 1.05 };
export const PADS = [{ id: 'tag', x: 0, z: 18.6, r: 1.15 }, { id: 'coins', x: 0, z: 23.6, r: 1.15 }];
export const BALL = 0.46;
export const COINS = 13;
export const APART = 3.1; // metres between two coins at least
const RADIUS = 0.42, STEP = 0.32, HOLD = 0.9, COIN_TIME = 40, TAG_TIME = 45, SHOW = 6;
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

/** Keeps a person inside the park, the gate or the yard, whichever is nearest. */
export function keepInside(p) {
  const x = p.r, z = -p.f, rx = PARK.rx - RADIUS, rz = PARK.rz - RADIUS, spots = [];
  const o = Math.hypot(x / rx, z / rz);
  if (o <= 1) return false;
  spots.push([x / o, z / o]);
  for (const b of [{ x0: YARD.x0 + RADIUS, x1: YARD.x1 - RADIUS, z0: YARD.z0 + RADIUS, z1: YARD.z1 - RADIUS }, { x0: -GATE.half, x1: GATE.half, z0: GATE.z0, z1: GATE.z1 }]) {
    if (within(b, x, z)) return false;
    spots.push([clamp(x, b.x0, b.x1), clamp(z, b.z0, b.z1)]);
  }
  const [nx, nz] = spots.reduce((a, b) => (Math.hypot(b[0] - x, b[1] - z) < Math.hypot(a[0] - x, a[1] - z) ? b : a));
  p.r = nx; p.f = -nz; p.vr *= 0.7; p.vf *= 0.7;
  return true;
}

export function createPlayground({ random = Math.random } = {}) {
  const ball = { x: -11, z: 18.9, y: BALL, vx: 0, vz: 0, vy: 0, last: null, wait: 0 };
  const score = [0, 0];       // left goal, right goal
  const pads = new Map();     // id of the pad -> {by, for}
  const runs = new Map();     // person -> {t, step}
  let round = null;           // {kind, left, score: {id: n}, it, coins, safe}
  let result = null;          // {words, by, left}
  let best = null;            // {id, t}: the fastest climb while this screen is open

  const say = (words, by = null, left = SHOW) => { result = { words, by, left }; };
  const outOf = (b, x, z, pad) => !within(b, x, z, pad);
  /** Coins spread over the whole yard, never in a bunch. */
  function scatter() {
    const list = [];
    for (let tries = 0; list.length < COINS && tries < 900; tries++) { const c = coinSpot(); if (list.every((q) => Math.hypot(q.x - c.x, q.z - c.z) >= APART)) list.push(c); }
    return list;
  }
  function coinSpot() {
    for (let i = 0; i < 60; i++) {
      if (random() < 0.3) { const b = BLOCKS[Math.floor(random() * BLOCKS.length)]; return { x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2, y: b.h + 0.8 }; }
      if (random() < 0.12) { const t = TRAMPOLINES[Math.floor(random() * 2)]; return { x: t.x, z: t.z, y: 2.7 }; }
      const x = YARD.x0 + 1.4 + random() * (YARD.x1 - YARD.x0 - 2.8), z = YARD.z0 + 1.2 + random() * (YARD.z1 - YARD.z0 - 2.4);
      if (BLOCKS.every((b) => outOf(b, x, z, 0.9)) && outOf(SLIDE, x, z, 0.9) && TRAMPOLINES.every((t) => Math.hypot(t.x - x, t.z - z) > t.r + 0.6)) return { x, z, y: random() < 0.25 ? 1.7 : 0.8 };
    }
    return { x: 0, z: 21, y: 0.8 };
  }
  function start(kind, ids) {
    if (round || kind === 'tag' && ids.length < 2) return false;
    result = null;
    round = { kind, left: kind === 'tag' ? TAG_TIME : COIN_TIME, score: Object.fromEntries(ids.map((id) => [id, 0])), it: null, safe: 0, coins: [] };
    if (kind === 'tag') { round.it = ids[Math.floor(random() * ids.length)]; round.safe = 2; } else round.coins = scatter();
    return true;
  }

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
    if (ball.wait > 0) { if ((ball.wait -= dt) <= 0) Object.assign(ball, { x: -11, z: 18.9, y: 3.4, vx: 0, vz: 0, vy: 0, last: null }); return; }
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
    rollBall(dt, events);

    for (const pad of PADS) {
      const by = list.find(([, p]) => p.h < 0.05 && Math.hypot(p.r - pad.x, -p.f - pad.z) < pad.r && Math.hypot(p.vr, p.vf) < 0.8)?.[0];
      const was = pads.get(pad.id), time = by && was?.by === by ? was.for + dt : 0;
      pads.set(pad.id, { by, for: time });
      if (by && time >= HOLD && !round) {
        if (start(pad.id, list.map(([id]) => id))) events.push({ t: 'round', kind: pad.id });
        else if (!result) say('Tag needs at least two people.', null, 3);
        pads.set(pad.id, { by, for: 0 });
      }
    }
    if (round) playRound(people, list, dt, events);
    if (result && (result.left -= dt) <= 0) result = null;
    return events;
  }

  function playRound(people, list, dt, events) {
    round.left -= dt;
    for (const [id] of list) round.score[id] ??= 0;
    for (const id of Object.keys(round.score)) if (!people.has(id)) delete round.score[id];
    if (round.kind === 'coins') {
      for (const [id, p] of list) round.coins = round.coins.filter((c) => {
        if (Math.hypot(c.x - p.r, c.z + p.f) > 0.85 || Math.abs(c.y - 0.8 - p.h) > 0.75) return true;
        round.score[id]++; events.push({ t: 'coin', by: id }); return false;
      });
      if (!round.coins.length) round.coins = scatter();
    } else {
      if (!people.has(round.it)) { if (!list.length) { round = null; return; } round.it = list[0][0]; round.safe = 2; }
      round.safe = Math.max(0, round.safe - dt);
      const it = people.get(round.it);
      if (!round.safe) for (const [id, p] of list) {
        if (id === round.it || Math.hypot(p.r - it.r, p.f - it.f) > 1.05 || Math.abs(p.h - it.h) > 1) continue;
        events.push({ t: 'tagged', by: round.it, who: id }); round.it = id; round.safe = 1.4; break;
      }
    }
    if (round.left > 0) return;
    if (round.kind === 'coins') {
      const top = Math.max(0, ...Object.values(round.score)), first = Object.keys(round.score).filter((id) => round.score[id] === top);
      if (first.length === 1 && top) say(`wins the coin hunt with ${top} coins!`, first[0]); else say(top ? `It is a tie with ${top} coins each!` : 'Nobody found a coin.');
      events.push({ t: 'over', by: first.length === 1 && top ? first[0] : null });
    } else { say('is still it. Everybody else wins!', round.it); events.push({ t: 'over', by: null }); }
    round = null;
  }

  const r2 = (v) => Math.round(v * 100) / 100;
  return {
    update, start, ball, score,
    /** Somebody who is it runs a little faster. */
    speedOf: (id) => (round?.kind === 'tag' && round.it === id ? 1.12 : 1),
    get round() { return round; }, get calm() { return !round && !result && ball.wait <= 0 && Math.hypot(ball.vx, ball.vz) < 0.05 && ball.y <= BALL; },
    /** What a screen draws. as: turns an id into the public one. */
    look(as = (id) => id) {
      const run = [...runs].map(([id, r]) => [as(id), Math.round(r.t * 10) / 10]).filter(([id, t]) => id && t > 0.4);
      return {
        ball: [r2(ball.x), r2(ball.y), r2(ball.z)], score: [...score],
        round: round && { kind: round.kind, left: Math.ceil(round.left), it: round.it && as(round.it), score: Object.entries(round.score).map(([id, n]) => [as(id), n]), coins: round.coins.map((c) => [r2(c.x), r2(c.y), r2(c.z)]) },
        result: result && { words: result.words, by: result.by && as(result.by) }, runs: run, best: best && { by: as(best.id), t: best.t },
      };
    },
  };
}

/** What another computer said about the playground: only sound numbers and short words get through. */
export function cleanLook(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const num = (v, lo, hi) => (Number.isFinite(v) ? clamp(v, lo, hi) : 0), who = (v) => (/^p[0-7]$/.test(v) ? v : null);
  const spot = (a) => [num(a?.[0], -25, 25), num(a?.[1], 0, 12), num(a?.[2], -15, 32)], pairs = (a) => (Array.isArray(a) ? a.slice(0, 8).map((q) => [who(q?.[0]), num(q?.[1], 0, 999)]).filter(([id]) => id) : []);
  const g = raw.round;
  return {
    ball: spot(raw.ball), score: [0, 1].map((i) => num(raw.score?.[i], 0, 999)), runs: pairs(raw.runs),
    round: g && typeof g === 'object' ? { kind: g.kind === 'tag' ? 'tag' : 'coins', left: num(g.left, 0, 99), it: who(g.it), score: pairs(g.score), coins: Array.isArray(g.coins) ? g.coins.slice(0, COINS).map(spot) : [] } : null,
    result: raw.result && typeof raw.result.words === 'string' ? { words: raw.result.words.slice(0, 70), by: who(raw.result.by) } : null,
    best: raw.best && who(raw.best.by) ? { by: who(raw.best.by), t: num(raw.best.t, 0, 99) } : null,
  };
}
