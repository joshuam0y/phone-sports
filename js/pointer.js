// Hunting pointer from device orientation. The back of an upright portrait phone points at the screen.
const D = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const REACH = 25; // degrees from the middle to either edge
export const EDGE_WAIT = 2.5; // seconds holding still near an edge before the middle comes to you; only for somebody who never lined up
const OTHER_GRIP = 50, HOME_GRIP = 30, GRIP_WAIT = 0.35; // degrees from the middle, and seconds of holding still, that tell another way of holding the phone
const LOST = 1.5; // reaches to the side: nobody aims at anything there

/** Shortest signed turn from b to a, in degrees (-180..180), across 0/360. */
export function angleDiff(a, b = 0) {
  const d = (((a - b) % 360) + 360) % 360;
  return d >= 180 ? d - 360 : d;
}

/** World direction of a device-fixed vector. W3C rotation: Z(alpha), X(beta), Y(gamma). */
export function worldDirection(o, v = [0, 0, -1]) {
  const a = o.alpha * D, b = o.beta * D, g = (Number.isFinite(o.gamma) ? o.gamma : 0) * D;
  const x1 = Math.cos(g) * v[0] + Math.sin(g) * v[2];
  const y1 = v[1];
  const z1 = -Math.sin(g) * v[0] + Math.cos(g) * v[2];
  const x2 = x1;
  const y2 = Math.cos(b) * y1 - Math.sin(b) * z1;
  const z2 = Math.sin(b) * y1 + Math.cos(b) * z1;
  return [Math.cos(a) * x2 - Math.sin(a) * y2, Math.sin(a) * x2 + Math.cos(a) * y2, z2];
}

export const validOrientation = (o) => Boolean(o) && Number.isFinite(o.alpha) && Number.isFinite(o.beta);

/** Yaw is positive to the left; pitch is positive upward. Using the whole rotation avoids the jump of alpha and gamma near upright. */
export function directionAngles(o, v, before = 0) {
  const [east, north, up] = worldDirection(o, v);
  const flat = Math.hypot(east, north);
  return { yaw: flat > 0.08 ? Math.atan2(-east, north) / D : before, pitch: Math.atan2(up, flat) / D };
}

/**
 * The direction that is level and forward when the round starts. Upright, that is straight out of the back of the phone;
 * tipped back to read the screen, or held flat like a remote, it still points at the screen.
 */
export function forwardAxis(o) {
  const top = worldDirection(o, [0, 1, 0])[2];
  const back = worldDirection(o, [0, 0, -1])[2];
  // up in device axes: y = top, z = -back. Turn it a quarter turn within the phone's long plane.
  const y = -back, z = -top;
  const n = Math.hypot(y, z);
  if (n < 0.3) return [0, 0, -1];
  return [0, y / n, z / n];
}

/** Degrees between where a part of the phone points and a middle. */
function apart(o, axis, base) {
  const d = worldDirection(o, axis), p = base.pitch * D, y = base.yaw * D;
  return Math.acos(clamp(-d[0] * Math.sin(y) * Math.cos(p) + d[1] * Math.cos(y) * Math.cos(p) + d[2] * Math.sin(p), -1, 1)) / D;
}

export function mapPointer(now, base) {
  return {
    x: clamp(-angleDiff(now.yaw, base.yaw) / REACH, -1, 1),
    y: clamp(angleDiff(now.pitch, base.pitch) / REACH, -1, 1),
  };
}

export class OrientationPointer {
  constructor() { this.base = null; this.axis = [0, 0, -1]; this.current = null; this.x = this.y = 0; this.anchor = null; this.still = 0; this.recentred = 0; this.home = null; this.grips = true; this.held = null; this.lost = 0; }

  centre(o = this.orientation, smooth = false) {
    if (!validOrientation(o)) { this.base = null; return; }
    this.orientation = { ...o };
    if (!smooth || !this.base) {
      this.axis = forwardAxis(o);
      this.base = directionAngles(o, this.axis);
      this.current = { ...this.base };
      this.x = this.y = 0;
    } else {
      this.base = { ...directionAngles(o, this.axis, this.current?.yaw ?? 0) };
      this.current = { ...this.base };
    }
    this.anchor = { ...this.base };
    this.still = 0;
  }

  /** What was lined up before the game: {base, axis}. The middle stays there; it never comes to the phone by itself. */
  get lined() { return this.home ?? (this.base && { base: { ...this.base }, axis: [...this.axis] }); }
  adopt(lined, o = this.orientation) {
    this.home = lined; this.held = null;
    this.axis = [...lined.axis]; this.base = { ...lined.base }; this.anchor = { ...lined.base }; this.still = 0;
    this.current = validOrientation(o) ? directionAngles(o, this.axis, this.base.yaw) : { ...this.base };
  }

  /**
   * Lined up like a remote, then held upright (a pitcher, a hunter): the top of the phone now looks at the ceiling, so its back does
   * the pointing. Left and right stay as they were lined up, and how it is held now is level. Held like a remote again, all is as before.
   */
  #regrip(dt, paused) {
    const o = this.orientation, { home } = this, other = this.axis.some((v, i) => v !== home.axis[i]);
    let to = null;
    if (other && apart(o, home.axis, home.base) < HOME_GRIP) to = home;
    else if (apart(o, this.axis, this.base) > OTHER_GRIP) {
      const axis = forwardAxis(o), now = directionAngles(o, axis, home.base.yaw);
      if (Math.abs(angleDiff(now.yaw, home.base.yaw)) < 45) to = { axis, base: { yaw: home.base.yaw, pitch: now.pitch } };
    }
    if (!to || paused) { this.held = null; return; }
    const top = worldDirection(o, [0, 1, 0]), back = worldDirection(o, [0, 0, -1]);
    if (!this.held || [...top, ...back].some((v, i) => Math.abs(v - this.held.at[i]) > 0.09)) this.held = { at: [...top, ...back], for: 0 };
    if ((this.held.for += Math.max(0, dt)) < GRIP_WAIT) return;
    this.held = null; this.axis = [...to.axis]; this.base = { ...to.base }; this.current = directionAngles(o, this.axis, this.base.yaw);
  }

  update(o, dt, paused = false) {
    if (!validOrientation(o)) return false;
    this.orientation = { alpha: o.alpha, beta: o.beta, gamma: Number.isFinite(o.gamma) ? o.gamma : 0 };
    if (!this.base) { this.centre(this.orientation); return true; }
    this.current = directionAngles(this.orientation, this.axis, this.current.yaw);
    if (this.home && this.grips) this.#regrip(dt, paused);
    const dx = -angleDiff(this.current.yaw, this.base.yaw) / REACH;
    const dy = angleDiff(this.current.pitch, this.base.pitch) / REACH;
    const edge = this.home ? Math.abs(dx) > LOST && Math.abs(dy) < 1 : Math.abs(dx) >= 0.9 || Math.abs(dy) >= 0.9;
    const moved = Math.hypot(angleDiff(this.current.yaw, this.anchor.yaw), angleDiff(this.current.pitch, this.anchor.pitch));
    if (!edge || paused || moved > 2.5) {
      this.anchor = { ...this.current };
      this.still = 0;
    } else {
      this.still += Math.max(0, dt);
      if (this.still >= EDGE_WAIT && this.home) { this.lost++; this.still = 0; } // the phone offers to line up again
      else if (this.still >= EDGE_WAIT) { this.centre(this.orientation, true); this.recentred++; }
    }
    const to = mapPointer(this.current, this.base);
    const k = 1 - Math.exp(-Math.max(0, dt) * 12);
    this.x += (to.x - this.x) * k;
    this.y += (to.y - this.y) * k;
    return true;
  }
}
