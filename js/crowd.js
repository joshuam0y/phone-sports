// Players waiting for their turn walk around a roped-off area beside the shot. Pure: no DOM, no Three.js.
// Positions are kept relative to the shot (r = right, f = forward, metres), so the area follows the game.
const RADIUS = 0.42;
const SPEED = 2.7;
const GRAVITY = 14;
const INPUT_MS = 600; // a stick that goes silent is let go
const TURN_LIMIT = 0.5; // the area only follows the aim once it has turned this far (radians)

const AREAS = { shot: { near: 3.1, far: 8.2, front: 0.4, back: 6.2 }, putt: { near: 2.3, far: 5.6, front: 0.4, back: 4.4 } };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/** Moves people by their sticks, with jumps and bouncy bumps. `list` holds [id, person]; returns the pairs that just bumped.
 * groundOf(p): how high the ground under somebody is; speedOf(id): how much faster they run. */
export function stepPeople(list, dt, now, speed, groundOf = () => 0, speedOf = () => 1) {
  const bumps = [];
  for (const [id, p] of list) {
    const [sx, sy] = now - p.stickAt < INPUT_MS ? p.stick : [0, 0];
    const ground0 = groundOf(p), air = p.h > ground0 + 1e-6, run = speed * speedOf(id), k = 1 - Math.exp(-dt * (air ? 3 : 9));
    p.vr += (sx * run - p.vr) * k;
    p.vf += (sy * run - p.vf) * k;
    p.r += p.vr * dt;
    p.f += p.vf * dt;
    p.vh -= GRAVITY * dt;
    const ground = groundOf(p), down = !air && p.vh <= 0 && p.h - ground < 0.4; // walking down a slope keeps the feet on it
    p.h = down ? ground : Math.max(ground, p.h + p.vh * dt);
    p.on = p.h === ground;
    if (p.on) { if (p.vh < -1) p.fell = -p.vh; p.vh = 0; }
    if (Math.hypot(sx, sy) > 0.15) { p.face = Math.atan2(sx, sy); p.still = 0; } else p.still += dt;
  }
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const [ia, a] = list[i], [ib, c] = list[j];
    let dr = c.r - a.r, df = c.f - a.f, d = Math.hypot(dr, df);
    if (d >= RADIUS * 2 || Math.abs(a.h - c.h) > 1.3) continue;
    if (d < 1e-3) { dr = 1; df = 0; d = 1; }
    const nr = dr / d, nf = df / d, push = (RADIUS * 2 - Math.min(d, RADIUS * 2)) / 2;
    a.r -= nr * push; a.f -= nf * push; c.r += nr * push; c.f += nf * push;
    const closing = (a.vr - c.vr) * nr + (a.vf - c.vf) * nf;
    if (closing > 0) {
      const kick = closing * 1.1 + 0.6; // bouncier than life
      a.vr -= nr * kick; a.vf -= nf * kick; c.vr += nr * kick; c.vf += nf * kick;
      if (closing > 0.9) bumps.push([ia, ib]);
    }
  }
  return bumps;
}

export function createCrowd() {
  const people = new Map(); // id -> {r, f, vr, vf, h, vh, face, still, stick, stickAt}
  let frame = null; // {x, z, aim, side, area}
  let key = '';

  const world = (r, f) => {
    const s = Math.sin(frame.aim), c = Math.cos(frame.aim);
    return { x: frame.x + c * r + s * f, z: frame.z + s * r - c * f };
  };
  const bounds = () => {
    const { near, far, front, back } = AREAS[frame.area];
    return { r0: frame.side > 0 ? near : -far, r1: frame.side > 0 ? far : -near, f0: front, f1: back };
  };

  /** Call every frame with the shot on screen. `isBad(x, z)` marks water, trees and so on. */
  function setShot(id, pos, aim, club, isBad = () => false) {
    const area = club === 'putter' ? 'putt' : 'shot';
    const next = `${id}/${pos.x.toFixed(1)}/${pos.z.toFixed(1)}/${area}`;
    if (next !== key) {
      const old = frame && bounds();
      key = next;
      const score = (side) => {
        frame = { x: pos.x, z: pos.z, aim, side, area };
        const b = bounds();
        let bad = 0;
        for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) {
          const p = world(b.r0 + (b.r1 - b.r0) * i / 4, b.f0 + (b.f1 - b.f0) * j / 4);
          if (isBad(p.x, p.z)) bad++;
        }
        return bad;
      };
      const right = score(1), left = score(-1);
      frame.side = right <= left ? 1 : -1;
      const b = bounds();
      for (const p of people.values()) { // keep everyone's place within the area
        p.r = b.r0 + (p.r - old.r0) / (old.r1 - old.r0) * (b.r1 - b.r0);
        p.f = b.f0 + (p.f - old.f0) / (old.f1 - old.f0) * (b.f1 - b.f0);
      }
    }
    const off = wrap(aim - frame.aim); // small aim changes leave everyone where they are
    if (Math.abs(off) > TURN_LIMIT) frame.aim += off - Math.sign(off) * TURN_LIMIT;
  }

  function setMembers(ids) {
    for (const id of people.keys()) if (!ids.includes(id)) people.delete(id);
    if (!frame) return;
    const b = bounds();
    for (const id of ids) {
      if (people.has(id)) continue;
      const n = people.size;
      people.set(id, { r: b.r0 + (b.r1 - b.r0) * [0.3, 0.7, 0.5, 0.12, 0.88, 0.12, 0.88][n % 7], f: b.f0 + (b.f1 - b.f0) * [0.7, 0.55, 0.3, 0.5, 0.85, 0.9, 0.2][n % 7], vr: 0, vf: 0, h: 0, vh: 0, face: null, still: 9, stick: [0, 0], stickAt: -Infinity });
    }
  }

  function move(id, x, y, now) {
    const p = people.get(id);
    if (!p || typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const k = 1 / Math.max(1, Math.hypot(x, y));
    p.stick = [clamp(x, -1, 1) * k, clamp(y, -1, 1) * k];
    p.stickAt = now;
  }
  function jump(id) {
    const p = people.get(id);
    if (p && p.h === 0) p.vh = 4.6;
  }

  /** Returns the pairs that just bumped into each other. */
  function update(dt, now) {
    if (!frame) return [];
    dt = clamp(dt, 0, 0.05);
    const b = bounds(), list = [...people], bumps = stepPeople(list, dt, now, SPEED);
    for (const [, p] of list) {
      if (p.r < b.r0 + RADIUS || p.r > b.r1 - RADIUS) p.vr *= -0.3;
      if (p.f < b.f0 + RADIUS || p.f > b.f1 - RADIUS) p.vf *= -0.3;
      p.r = clamp(p.r, b.r0 + RADIUS, b.r1 - RADIUS);
      p.f = clamp(p.f, b.f0 + RADIUS, b.f1 - RADIUS);
    }
    return bumps;
  }

  const round = (v) => Math.round(v * 1000) / 1000;
  /** Where to draw a person: {x, z, h, face (heading, or null to watch the shot), speed 0..1} */
  function spot(id) {
    const p = people.get(id);
    if (!p || !frame) return null;
    const { x, z } = world(p.r, p.f);
    return { x: round(x), z: round(z), h: round(p.h), face: p.still > 1.2 || p.face === null ? null : round(frame.aim + p.face), speed: round(clamp(Math.hypot(p.vr, p.vf) / SPEED, 0, 1)) };
  }
  function pen() {
    if (!frame || !people.size) return null;
    const b = bounds();
    return [[b.r0, b.f0], [b.r1, b.f0], [b.r1, b.f1], [b.r0, b.f1]].map(([r, f]) => { const p = world(r, f); return [round(p.x), round(p.z)]; });
  }
  return { setShot, setMembers, move, jump, update, spot, pen };
}
