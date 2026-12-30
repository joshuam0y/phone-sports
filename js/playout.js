// The clock of a friend's screen. Pictures from the host come unevenly, so they are shown a little late, each at its right moment.
// How late is learned from the connection itself: hardly at all on a good one, more when it stutters. Pure: the time is always handed in.
const KEEP = 4000;            // ms of pictures it learns from
const LEAST = 25, MOST = 350; // ms behind the quickest picture
const SPARE = 6;              // ms on top, so that a picture is there just before it is needed
const SLOWER = 0.25, FASTER = 0.06; // how much the clock may drag or hurry while it changes its mind
const JUMP = 600;             // ms: too far off to glide there

export class Playout {
  constructor() { this.reset(); }
  reset() { this.rows = []; this.stamp = null; this.lag = null; this.time = null; this.quickest = 0; this.want = 0; this.last = null; }

  /** A picture the host made at `stamp` (ms on its clock) has arrived. */
  hear(stamp, now) {
    const before = this.stamp;
    this.stamp = stamp;
    // How far behind one has to be so that the picture before this one lasted until now.
    const need = before !== null && stamp - before < 500 ? now - before : null;
    this.rows.push({ now, way: now - stamp, need });
    while (this.rows.length > 1 && now - this.rows[0].now > KEEP) this.rows.shift();
    this.quickest = Math.min(...this.rows.map((r) => r.way));
    const needs = this.rows.map((r) => r.need).filter((n) => n !== null).sort((a, b) => a - b);
    const most = needs.length ? needs[Math.min(needs.length - 1, Math.floor(needs.length * 0.95))] - this.quickest : 60;
    this.want = this.quickest + Math.min(MOST, Math.max(LEAST, most + SPARE));
    if (this.lag === null) this.lag = this.want;
  }

  /** Once for every picture this screen draws. `time` is then the moment of the host's clock to show; null when the host does not say. */
  tick(now) {
    if (this.lag === null) { this.last = now; return; }
    const dt = Math.min(100, Math.max(0, now - (this.last ?? now))), off = this.want - this.lag;
    this.last = now;
    this.lag = Math.abs(off) > JUMP ? this.want : this.lag + Math.max(-dt * FASTER, Math.min(dt * SLOWER, off));
    this.time = now - this.lag;
  }

  /** ms this screen waits on purpose, on top of the way here. */
  get behind() { return this.lag === null ? 0 : Math.max(0, this.lag - this.quickest); }
}

/** The one of this page. */
export const playout = new Playout();
