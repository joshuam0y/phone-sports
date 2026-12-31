// A browser stops drawing a page that nobody can see: another tab, or another window right on top of it. The big screen runs the game
// for everybody, also for friends in another house, so it would stand still for all of them. A worker keeps the time meanwhile.
const EVERY = 33; // ms

/** draw(now): the next picture. wanted(): somebody is playing. Gives next(): asks for one picture, however often it is called. */
export function createHeartbeat(draw, wanted, { now = () => performance.now(), ask = (fn) => requestAnimationFrame(fn), hidden = () => document.hidden, ticker = workerTicker } = {}) {
  let asked = false, at = -Infinity, stop = null;
  const run = (t) => { at = now(); draw(t); };
  const next = () => { if (asked) return; asked = true; ask((t) => { asked = false; run(t); }); };
  return {
    next,
    /** When the page is hidden or seen again. */
    look() {
      const on = hidden();
      if (on && !stop) stop = ticker(() => { if (hidden() && wanted() && now() - at > EVERY - 5) run(now()); }, EVERY);
      if (!on && stop) { stop(); stop = null; }
    },
  };
}

/** Timers of a hidden page only go off once a second; those of a worker do not wait. */
function workerTicker(fn, ms) {
  try {
    const url = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms})`], { type: 'text/javascript' })), worker = new Worker(url);
    worker.onmessage = fn;
    return () => { worker.terminate(); URL.revokeObjectURL(url); };
  } catch { const t = setInterval(fn, ms); return () => clearInterval(t); }
}
