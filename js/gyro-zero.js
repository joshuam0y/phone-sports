// Every gyro says it is turning a little when it is not, cheap phones by several degrees a second. Left alone that makes
// aims creep and arms swing round. While the phone lies or is held still, this learns what "not turning" looks like and
// takes it off every reading. Pure: no DOM, no clock of its own.
const num = Number.isFinite;
const LIE = { ms: 600, spread: 2.5, shift: 0.02, most: 8, trust: 0.6 };   // on a table: quick and sure
const HELD = { ms: 1300, spread: 14, shift: 0.035, most: 5, trust: 0.18 }; // in a steady hand: slower, more careful
const GAP = 120; // ms without a reading: start again

export class GyroZero {
  constructor() { this.zero = [0, 0, 0]; this.lie = []; this.held = []; }

  /** The same sample with the resting error taken off. Samples without a gyro reading pass through. */
  fix(s) {
    if (![s?.t, s?.rx, s?.ry, s?.rz].every(num)) return s;
    const g = [s.gx, s.gy, s.gz], n = Math.hypot(...g);
    if (g.every(num) && n > 2) {
      const row = [s.t, s.rx, s.ry, s.rz, g[0] / n, g[1] / n, g[2] / n];
      if (this.#learn(this.lie, row, LIE)) this.held = [];
      else this.#learn(this.held, row, HELD);
    }
    const [x, y, z] = this.zero;
    return { ...s, rx: s.rx - x, ry: s.ry - y, rz: s.rz - z };
  }

  #learn(rows, row, { ms, spread, shift, most, trust }) {
    const last = rows.at(-1);
    if (last && (row[0] <= last[0] || row[0] - last[0] > GAP)) rows.length = 0;
    rows.push(row);
    if (row[0] - rows[0][0] < ms || rows.length < 12) return false;
    const range = (k) => { let a = Infinity, b = -Infinity; for (const r of rows) { a = Math.min(a, r[k]); b = Math.max(b, r[k]); } return b - a; };
    const steady = [1, 2, 3].every((k) => range(k) <= spread) && [4, 5, 6].every((k) => range(k) <= shift);
    const mean = [1, 2, 3].map((k) => rows.reduce((sum, r) => sum + r[k], 0) / rows.length);
    // Not still, or turning steadily on purpose: look again a moment later.
    if (!steady || Math.hypot(...mean) > most) { rows.splice(0, Math.ceil(rows.length / 4)); return false; }
    this.zero = this.zero.map((z, i) => z + (mean[i] - z) * trust);
    rows.length = 0;
    return true;
  }
}
