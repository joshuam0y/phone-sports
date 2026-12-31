// Lining up the phone, in one step: point at the big X and hold still. The phone says Done (and buzzes, where it can); nothing to press.
const STILL = 1000;           // ms of holding still
const RATE = 14, SWAY = 0.05; // deg/s and share of gravity: calmer than this is still, a normal hand is
const RAISE = 0.2;            // how far the phone has to tip first: whoever is still reading has not pointed yet
const READ = 700, ANYWAY = 4000; // ms: the least there is to read; after this no raising is asked for
const LEVEL = 0.64;           // the top of the phone looks at a screen across the room; steeper than about 40 degrees is a phone that is being read
const GIVE_UP = 15000;        // ms: whoever cannot hold it like that gets on without

/** Pure. push(sample) with t in ms; `share` is 0..1 of the holding still, true comes back once, when it is done. */
export class StillWatch {
  constructor() { this.from = null; this.first = null; this.raised = false; this.since = null; this.was = null; this.share = 0; this.done = false; this.pointing = false; }
  push({ t, rx, ry, rz, gx, gy, gz }) {
    if (this.done || !Number.isFinite(t)) return false;
    this.from ??= t;
    const n = Math.hypot(gx, gy, gz), g = n > 2 ? [gx / n, gy / n, gz / n] : null, turn = [rx, ry, rz].every(Number.isFinite) ? Math.hypot(rx, ry, rz) : 0;
    if (g) { this.first ??= g; if (Math.hypot(...g.map((v, i) => v - this.first[i])) > RAISE) this.raised = true; }
    // Lined up while it is still being read, the middle would be somewhere near the ceiling for the rest of the visit.
    this.pointing = Boolean(g) && Math.abs(g[1]) < LEVEL;
    const ready = t - this.from > READ && (this.pointing || t - this.from > GIVE_UP) && (this.raised || t - this.from > ANYWAY);
    if (!ready || !g || turn > RATE || (this.was && Math.hypot(...g.map((v, i) => v - this.was[i])) > SWAY)) { this.since = null; this.was = null; this.share = 0; return false; }
    this.was ??= g; this.since ??= t;
    this.share = Math.min(1, (t - this.since) / STILL);
    return (this.done = this.share >= 1);
  }
}

const AIM = 'Point your phone at the screen', STAY = 'Good! Hold still…';
const HOW = 'Hold it like a TV remote. Aim the top at the big X.', WAIT = 'Hold still until it says Done!';
// A phone in a hand's place, pointing at a big screen with the X on it.
const PICTURE = '<svg viewBox="0 0 200 170" aria-hidden="true"><rect x="30" y="6" width="140" height="80" rx="9" fill="#1a1238" stroke="#8ffbf3" stroke-width="5"/><path d="M85 31l30 30M115 31L85 61" stroke="#ffc36b" stroke-width="10" stroke-linecap="round"/><path class="ray" d="M100 112V94" stroke="#8ffbf3" stroke-width="6" stroke-linecap="round" stroke-dasharray="1 11"/><g class="phone"><path d="M84 164l5-42h22l5 42z" fill="#fffdf3" stroke="#1a1238" stroke-width="4" stroke-linejoin="round"/><path d="M89 158l4-30h14l4 30z" fill="#6a55b0"/><path d="M100 146v-13M94 138l6-6 6 6" fill="none" stroke="#fffdf3" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g></svg>';
/** The screen on the phone. tell(on): the big screens show their X, or not. onDone(): the middle is where it points now. onClose(). */
export function createLineUp({ make, tell, onDone, onClose, buzz }) {
  const box = make('<section id="lineUp" role="dialog" aria-modal="true" aria-labelledby="lineWords" hidden><i aria-hidden="true"><b></b></i><h2 id="lineWords" role="status"></h2><p></p><button type="button" class="quiet" hidden>Skip</button></section>');
  document.body.append(box);
  const [mark, words, more, skip] = box.children; mark.insertAdjacentHTML('beforebegin', `<div class="line-how">${PICTURE}</div>`);
  let watch = null, told = -Infinity, opened = 0, timer;
  const close = () => { if (box.hidden) return; clearTimeout(timer); watch = null; box.hidden = true; tell(false); onClose(); };
  skip.onclick = close;
  // Without sensors nothing would ever happen here.
  setInterval(() => { if (!box.hidden && watch) { if (performance.now() - opened > 9000) skip.hidden = false; if (performance.now() - told > 1000) { told = performance.now(); tell(true); } } }, 300);
  return {
    get open() { return !box.hidden; },
    start() { clearTimeout(timer); watch = new StillWatch(); opened = told = performance.now(); skip.hidden = true; box.dataset.done = 'false'; mark.style.setProperty('--p', 0); words.textContent = AIM; more.textContent = HOW; box.dataset.aim = 'false'; box.hidden = false; tell(true); },
    close,
    push(sample) {
      if (!watch) return;
      const done = watch.push(sample); mark.style.setProperty('--p', watch.share.toFixed(2));
      const aim = watch.pointing; if (String(aim) !== box.dataset.aim) { box.dataset.aim = aim; if (!done) { words.textContent = aim ? STAY : AIM; more.textContent = aim ? WAIT : HOW; } }
      if (!done) return;
      watch = null; onDone(); buzz(); tell(false); skip.hidden = true;
      box.dataset.done = 'true'; words.textContent = 'Done!'; more.textContent = '';
      timer = setTimeout(close, 900);
    },
  };
}
