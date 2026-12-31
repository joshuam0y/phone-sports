// Slow-motion replays. While a sport runs, the last seconds of what it draws are kept; after a great shot the
// sport is paused, those seconds are drawn again slowly from another side, and then it goes on where it was.
// Nothing here touches the rules: a replay only calls the drawing half of a sport.
//
// A frame-based sport (its object has `view.render(frame, dt)` and `view.event(...)`) can have replays by
// exporting `replay` next to createSport, in the form of PLANS below. See docs/SPORTS.md.

const KEEP = 13;       // seconds remembered
const EVERY = 1 / 45;  // seconds between remembered frames
const PAUSE = 0.9;     // the first cheer comes before the replay
const AFTER = 0.75;    // seconds shown after the great moment itself (the pins are down, the ball has landed)

// on(...event): is this worth a replay? from(...event): the moment it is about. lead, tail: seconds shown before and
// after that moment. speed(s): how fast, s seconds after the moment. camera(frame, s, view): {eye, look, fov}, or null for the usual one.
// view(frames): optional, asked once as a replay starts, with all it will show as [{f, s}]; camera gets the answer.
export const PLANS = {
  bowling: {
    on: (kind) => kind === 'strike', from: (kind) => kind === 'crash', lead: 0.5, tail: 0.95, speed: (s) => (s < 0.95 ? 0.5 : 1.8),
    camera: (f, s) => ({ eye: [0.98 - (s + 0.5) * 0.35, 0.62, -16.4], look: [0, 0.16, -18.5], fov: 44 }),
  },
  baseball: {
    on: (kind) => kind === 'homer', from: (kind) => kind === 'crack', lead: 0.35, tail: 3.2, speed: (s) => (s < 0.22 ? 0.32 : 1.75),
    camera(f, s) {
      const m = f.side >= 0 ? 1 : -1;
      if (s < 0.4 || !f.ball) return { eye: [1.9 * m, 1.25, -3.1], look: [-0.5 * m, 1.05, 0], fov: 40 };
      const [x, y, z] = f.ball, d = Math.hypot(x, z) || 1; // from the outfield, watching it come over
      return { eye: [x / d * 74, 13, z / d * 74], look: [x, y, z], fov: 46, cut: s < 0.46 };
    },
  },
  golf: { lead: 1.45, tail: 0.75, speed: (s) => (s < 0 ? 0.5 : 0.8) }, // main.js records and draws this one
  rally: {
    on: (e) => e.type === 'point' && (e.over || e.reason === 'Ace'), from: (e) => e.type === 'hit', lead: 0.45, tail: 1.05, speed: (s) => (s < 1.05 ? 0.48 : 1),
  },
};

/** Between two remembered frames. Whole numbers are counters or names of things, so they never blend. */
export function mix(a, b, k) {
  if (typeof a === 'number' && typeof b === 'number') return Number.isInteger(a) && Number.isInteger(b) ? a : a + (b - a) * k;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length ? a.map((v, i) => mix(v, b[i], k)) : a;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    if (a.t0 !== b.t0) return a; // two different strokes
    const out = {};
    for (const key of Object.keys(a)) out[key] = key in b ? mix(a[key], b[key], k) : a[key];
    return out;
  }
  return a;
}

/** The last seconds, as JSON so that nothing in it can change afterwards. */
export function createTape(keep = KEEP, every = EVERY) {
  let list = [];
  return {
    add(t, data, replacer) {
      if (list.length && t - list.at(-1).t < every) return;
      list.push({ t, json: JSON.stringify(data, replacer) });
      while (list[0].t < t - keep) list.shift();
    },
    get start() { return list[0]?.t ?? 0; },
    get end() { return list.at(-1)?.t ?? 0; },
    at(t) {
      if (!list.length) return null;
      let i = list.length - 1;
      while (i > 0 && list[i].t > t) i--;
      const a = list[i], b = list[i + 1] ?? a, read = (e) => (e.data ??= JSON.parse(e.json));
      return mix(read(a), read(b), b === a ? 0 : Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))));
    },
    clear() { list = []; },
  };
}

/** The clock of one replay: waits, runs from `anchor - lead` to `anchor + tail`, or to just after `moment` when that is later, and is done. */
export function createRun(plan, anchor, tape, pause = PAUSE, moment = anchor) {
  let wait = pause, t = Math.max(tape.start, anchor - plan.lead), started = false;
  let last = Infinity;
  return {
    /** null while waiting; then {t, s, dt, first, passed}; false when finished. */
    tick(dt) {
      if (!started) {
        if ((wait -= dt) > 0) return null;
        started = true;
        last = Math.min(tape.end, Math.max(anchor + plan.tail, moment + AFTER)); // only now: the tape ran on during the wait
        return { t, s: t - anchor, dt: 0, first: true, passed: false };
      }
      const slow = dt * plan.speed(t - anchor), before = t;
      if ((t += slow) >= last) return false;
      return { t, s: t - anchor, dt: slow, first: false, passed: before < anchor && t >= anchor };
    },
    get on() { return started; },
    get left() { return last - t; },
  };
}

/** Watches one match and replays its great shots. Null for a sport without them. */
export function attachReplays({ sport, module, file, sound }) {
  const plan = module?.replay ?? PLANS[file], view = sport.view;
  if (!plan || typeof view?.event !== 'function' || typeof view.render !== 'function') return null;
  const state = file === 'rally' || plan.state ? sport.debug : null; // these draw straight from their match
  // What never changes, and the match's own list of events (a stroke has one too, and that is needed).
  const drop = function (key, v) { return ['c', 'avatar', 'random'].includes(key) || (key === 'events' && this === state) || v === Infinity ? undefined : v; };
  const tape = createTape(), draw = view.render, tell = view.event, stage = view.stage, shoot = stage?.shot;
  // plan.mark(...event): a name for the moment it is about, for a replay that waits until play has stopped; then on(...event) comes with that name as its words.
  let clock = 0, anchor = 0, run = null, saved = null, seenByHost = false, marks = {}, angle;

  view.render = (a, b) => {
    clock += (state ? a : b) || 0;
    tape.add(clock, state ?? a, state ? drop : undefined);
    return state ? draw.call(view, a) : draw.call(view, a, b);
  };
  view.event = (...e) => {
    try { if (plan.from(...e)) anchor = clock; const name = plan.mark?.(...e); if (name) marks[name] = anchor;
      const old = plan.mark ? marks[e[1]] : undefined, at = old ?? anchor; if (plan.on(...e) && at && clock - at < KEEP - 1) run = createRun(plan, at, tape, PAUSE, old === undefined ? clock : at); } catch (err) { console.error(err); }
    return tell.apply(view, e);
  };

  function show({ t, s, dt, first }, real) {
    const f = tape.at(t);
    if (state) {
      if (first) { saved = { ...state }; view.setView?.(saved.players.some((p) => p.human && p.team === 1) && !saved.players.some((p) => p.human && p.team === 0) ? 0 : 1); }
      const { players, ...rest } = f;
      Object.assign(state, rest, { contact: null, players: saved.players.map((p, i) => ({ ...p, ...players[i] })) });
      draw.call(view, dt || 1e-4);
      return;
    }
    if (first) { angle = undefined; if (plan.view) { const all = []; for (let u = 0; u <= run.left; u += 0.1) all.push({ f: tape.at(t + u), s: s + u }); angle = plan.view(all); } }
    const cam = plan.camera?.(f, s, angle);
    if (cam && stage) stage.shot = () => shoot.call(stage, cam.eye, cam.look, first || cam.cut ? 0 : 7, real, cam.fov);
    draw.call(view, f, dt);
  }
  function stop() {
    if (!run) return;
    const was = run.on;
    run = null;
    seenByHost = false;
    if (state && saved) { Object.assign(state, saved); saved = null; view.setView?.(null); }
    if (stage && was) stage.shot = (eye, look, rate, dt, fov) => { stage.shot = shoot; shoot.call(stage, eye, look, 0, dt, fov); }; // cut back
    tape.clear();
    anchor = 0; marks = {};
  }
  return {
    get active() { return Boolean(run?.on); },
    stop,
    /** A watching screen ends its replay when the host's has been skipped. */
    follow(hostOn) { if (hostOn) seenByHost = true; else if (seenByHost && run?.on && run.left > 1) stop(); }, // nearly done: just a little behind the host
    /** True while the replay is on and the sport has to wait. */
    tick(dt) {
      if (!run) return false;
      const now = run.tick(dt);
      if (now === null) return false;
      if (now === false) { stop(); return false; }
      if (now.first) sound.event('replay');
      if (now.passed) sound.event('slow hit');
      show(now, dt);
      return true;
    },
  };
}
