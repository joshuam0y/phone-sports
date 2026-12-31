// Extra walk-in practice in the park. Pure: no DOM, no Three.js.
// Phone motion comes from the same detectors the full games use (js/motion.js, js/motion-more.js).

export const MORE_PRACTICE = { baseball: 'bat', bowling: 'bowl', boxing: 'box', sword: 'sword', karts: 'steer' };
export const isMorePractice = (sport) => typeof sport === 'string' && Object.hasOwn(MORE_PRACTICE, sport);
export const PINS = [[0, -1.5], [-0.27, -1.9], [0.27, -1.9], [-0.54, -2.3], [0, -2.3], [0.54, -2.3]];
export const PITCH_TIME = 1.8;
export const PITCH_OPEN = 1.1;
export const PITCH_CLOSE = 2.45;

const num = Number.isFinite;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const between = (v, a, b, other = 0) => (num(v) ? clamp(v, a, b) : other);
const bend = (v) => Math.sign(v) * Math.abs(v) ** 1.35;
let serial = 0;

const START = {
  baseball: 'Watch for the pitch',
  bowling: 'Swing your arm back and forward to roll',
  boxing: 'Hold your phone upright and punch the bag',
  sword: 'Slash the practice dummy with your phone',
  karts: 'Hold your phone sideways and tilt to steer',
};

export function createExtraDrill(sport) {
  return {
    sport, phase: sport === 'baseball' ? 'wait' : 'ready', time: 0, pitch: 0, action: 0,
    words: '', resultFor: 0, good: false, power: 0.6, dir: 0, punch: 'jab',
    from: 0, offset: 0, down: [], rollTime: 1,
    steer: 0, lean: 0, inputAge: 0, lane: 0, lap: 0, speed: 1, flip: -1, boost: 0,
    star: 0, starLane: 0, stars: 0, steered: false, flipped: false, age: 0, used: ++serial,
  };
}

export function extraWords(p) {
  const e = p.extra;
  if (e.words && e.resultFor > 0) return e.words;
  switch (p.sport) {
    case 'baseball':
      if (e.phase === 'pitch') return e.time >= PITCH_OPEN ? 'Swing now!' : 'Wait until the ball turns green';
      return START.baseball;
    case 'bowling':
      return e.phase === 'roll' ? 'Watch the ball roll' : START.bowling;
    case 'karts':
      if (!e.steered && e.age < 5) return START.karts;
      if (!e.flipped) return 'Flick the top of your phone toward you to flip';
      return 'Steer your kart into the stars';
    default:
      return START[p.sport] ?? '';
  }
}

function result(p, good, words, seconds = 1.5) {
  const e = p.extra;
  p.tries++;
  if (good) p.good++;
  p.words = words;
  e.good = good;
  e.words = words;
  e.resultFor = seconds;
  return { good, words };
}

/** Applies one message. null: ignored. {control:true}: only the kart's steering changed. */
export function extraInput(p, msg) {
  const e = p.extra;
  if (msg?.t !== 'drill') return null;
  if (msg.sport !== undefined && msg.sport !== p.sport) return null;

  if (p.sport === 'karts') {
    if (!num(msg.steer) || !num(msg.lean)) return null;
    e.steer = clamp(msg.steer, -1, 1);
    e.lean = clamp(msg.lean, -1, 1);
    e.inputAge = 0;
    let notify = false;
    if (Math.abs(e.steer) > 0.25 && !e.steered) { e.steered = true; notify = true; }
    if (msg.flip === true && e.flip < 0) {
      e.flip = 0;
      e.flipped = true;
      e.used = ++serial;
      return result(p, true, 'Backflip!', 0.9);
    }
    return notify ? { good: false, words: '', notice: true } : { control: true };
  }

  if (!num(msg.power)) return null;
  const power = clamp(msg.power, 0, 1.1);
  switch (p.sport) {
    case 'baseball': {
      if (e.phase !== 'pitch') return null;
      if (msg.pitch !== undefined && msg.pitch !== e.pitch) return null;
      e.from = e.time;
      e.power = power;
      e.action++;
      e.used = ++serial;
      const onTime = e.time >= PITCH_OPEN && e.time <= PITCH_CLOSE;
      const good = onTime;
      e.dir = clamp((PITCH_TIME - e.time) * -0.7, -0.55, 0.55);
      e.phase = good ? 'hit' : 'miss';
      e.time = 0;
      const metres = Math.round(45 + power * 65);
      return result(p, good, good ? (power >= 0.75 ? `Home run! About ${Math.round(metres * 3.28)} feet.` : `Nice hit! About ${Math.round(metres * 3.28)} feet.`) : 'Too early!');
    }
    case 'bowling': {
      if (e.phase !== 'ready') return null;
      const angle = between(msg.angle, -1, 1), spin = between(msg.spin, -1, 1);
      e.power = power;
      e.offset = clamp(bend(angle) * 0.85 + bend(spin) * 0.25, -1.15, 1.15);
      e.rollTime = 1.25 - 0.45 * Math.min(1, power);
      // Forgiving practice lane: a nearly straight roll takes all six pins.
      const reach = 0.95;
      e.down = PINS.flatMap(([x, z], i) => {
        const along = ( -0.25 - z) / 1.25;
        const at = e.offset * along;
        return Math.abs(x - at) <= reach - Math.abs(e.offset) * 0.35 && Math.abs(e.offset) < 1 ? [i] : [];
      });
      if (Math.abs(e.offset) <= 0.3) e.down = PINS.map((_, i) => i);
      e.phase = 'roll'; e.time = 0; e.words = ''; e.resultFor = 0;
      e.action++; e.used = ++serial;
      return { good: false, words: '', notice: true };
    }
    case 'boxing': {
      e.power = power;
      e.punch = ['jab', 'hook', 'upper'].includes(msg.punch) ? msg.punch : 'jab';
      e.phase = 'hit'; e.time = 0; e.action++; e.used = ++serial;
      const words = e.punch === 'upper' ? 'Uppercut! The bag rocked back.' : e.punch === 'hook' ? 'Hook! The bag swung sideways.' : 'Jab! You hit the bag.';
      return result(p, true, words, 1.1);
    }
    case 'sword': {
      e.power = power;
      e.dir = between(msg.dir, -Math.PI, Math.PI);
      e.phase = 'hit'; e.time = 0; e.action++; e.used = ++serial;
      const combo = p.extra.combo = e.combo && p.extra.age - e.lastSlash < 2.5 ? e.combo + 1 : 1;
      e.lastSlash = e.age;
      return result(p, true, combo > 1 ? `Nice slash! ${combo} in a row.` : 'Nice slash!', 1.1);
    }
    default: return null;
  }
}

/** Moves practice on. True when the phone should get new words. */
export function updateExtra(p, dt) {
  const e = p.extra, before = extraWords(p), beforePitch = e.pitch, beforePhase = e.phase;
  e.age += dt;
  e.time += dt;
  if (e.resultFor > 0) {
    e.resultFor -= dt;
    if (e.resultFor <= 0) { e.resultFor = 0; e.words = ''; }
  }
  switch (p.sport) {
    case 'baseball':
      if (e.phase === 'wait' && e.time >= 1.1) { e.phase = 'pitch'; e.time = 0; e.pitch++; }
      else if (e.phase === 'pitch' && e.time > PITCH_CLOSE) { e.phase = 'pass'; e.from = e.time; e.time = 0; }
      else if (['hit', 'miss', 'pass'].includes(e.phase) && e.time >= 1.5) { e.phase = 'wait'; e.time = 0; }
      break;
    case 'bowling':
      if (e.phase === 'roll' && e.time >= e.rollTime) {
        const n = e.down.length;
        e.phase = 'result'; e.time = 0;
        result(p, n > 0, n === PINS.length ? 'Strike! All six pins down.' : n ? `You knocked down ${n} pin${n === 1 ? '' : 's'}.` : 'Missed the pins. Try a straighter roll.', 1.4);
      } else if (e.phase === 'result' && e.time >= 1.4) {
        e.phase = 'ready'; e.time = 0; e.down = [];
      }
      break;
    case 'boxing': case 'sword':
      if (e.phase === 'hit' && e.time >= 1.2) { e.phase = 'ready'; e.time = 0; }
      break;
    case 'karts': {
      e.inputAge += dt;
      if (e.inputAge > 2.5) { e.steer = 0; e.lean = 0; }
      if (e.flip >= 0) {
        e.flip += dt / 0.8;
        if (e.flip >= 1) { e.flip = -1; e.boost = 1.2; }
      }
      e.boost = Math.max(0, e.boost - dt);
      const wanted = (e.lean >= 0 ? 1 + e.lean * 0.45 : 1 + e.lean * 0.6) + (e.boost > 0 ? 0.65 : 0);
      e.speed += (wanted - e.speed) * Math.min(1, dt * 4);
      e.lane += (e.steer * 0.36 - e.lane) * Math.min(1, dt * 5);
      const previous = e.lap;
      e.lap += dt * e.speed / 5.5;
      // Three stars on every lap; the first one is always straight down the middle.
      const index = Math.floor(e.lap * 3);
      if (index !== Math.floor(previous * 3)) {
        if (Math.abs(e.lane - e.starLane) <= 0.34) {
          e.stars++;
          result(p, true, `Star! ${e.stars} collected.`, 1);
        }
        e.star++;
        e.starLane = e.star < 2 ? 0 : [0, 0.36, -0.36][e.star % 3];
      }
      break;
    }
  }
  return before !== extraWords(p) || beforePitch !== e.pitch || (p.sport === 'baseball' && beforePhase !== e.phase);
}

/** Only what another screen needs to draw it. */
const VISUAL = ['sport', 'phase', 'time', 'from', 'good', 'power', 'dir', 'punch', 'offset', 'down', 'rollTime', 'lane', 'lap', 'flip', 'boost', 'starLane', 'action'];
export function extraSnapshot(e) {
  const out = {};
  for (const k of VISUAL) out[k] = typeof e[k] === 'number' ? Math.round(e[k] * 1000) / 1000 : Array.isArray(e[k]) ? [...e[k]] : e[k];
  return out;
}
export function cleanExtraSnapshot(raw) {
  const out = [];
  if (!Array.isArray(raw)) return out;
  const seen = new Set();
  for (const r of raw.slice(0, 5)) {
    if (!r || !isMorePractice(r.sport) || seen.has(r.sport) || typeof r.phase !== 'string') continue;
    seen.add(r.sport);
    const e = extraSnapshot(createExtraDrill(r.sport));
    for (const k of VISUAL) {
      if (typeof e[k] === 'number' && num(r[k])) e[k] = r[k];
    }
    e.phase = ['wait', 'ready', 'pitch', 'hit', 'miss', 'pass', 'roll', 'result'].includes(r.phase) ? r.phase : e.phase;
    e.down = Array.isArray(r.down) ? r.down.filter((i) => Number.isInteger(i) && i >= 0 && i < PINS.length) : [];
    e.punch = ['jab', 'hook', 'upper'].includes(r.punch) ? r.punch : 'jab';
    e.good = Boolean(r.good);
    e.instruction = typeof r.instruction === 'string' ? r.instruction.slice(0, 120) : START[r.sport];
    out.push(e);
  }
  return out;
}

// Bowling in a full game releases with a thumb. Here the same detector is always listening,
// and releases by itself just after the fastest point of the forward swing.
function bowlingDrill(d) {
  let quiet = null, moving = false, back = null, previous = null, coolingSince = null;

  function reset(p = null) {
    d.holdStart();
    if (p) {
      d.hold.path.push(p);
      if (Math.abs(p.long[1]) < 0.85) d.hold.heading = [p.long[0], 0, p.long[2]];
    }
    moving = false; back = null; previous = null;
  }
  const travel = (p) => [p.swing[2], -p.swing[0]];

  return {
    kind: 'bowl',
    push(s) {
      if (!s || !num(s.t)) return null;
      if (!d.hold) d.holdStart();
      const before = d.hold.path.at(-1);
      d.push(s);
      const h = d.hold, p = h?.path.at(-1);
      if (!p || p === before) return null;
      const t = p.t;
      if (p.v < 35) quiet ??= t; else quiet = null;
      const still = quiet === null ? 0 : t - quiet;

      if (coolingSince !== null) {
        if (t - coolingSince >= 700 && (still >= 180 || t - coolingSince >= 1600)) {
          coolingSince = null;
          reset(p);
        }
        return null;
      }

      if (!moving) {
        if (p.v < 70) {
          if (still >= 300 || h.path.length > 40) reset(p);
          return null;
        }
        moving = true;
      }
      if (still > 1500) { reset(p); return null; }

      const go = travel(p);
      if (!h.heading && !back && p.v >= 70) back = go;
      const forward = (q) => {
        const v = travel(q);
        if (h.heading) return v[0] * h.heading[0] + v[1] * h.heading[2] > 0;
        return Boolean(back && v[0] * back[0] + v[1] * back[1] < 0);
      };
      const prev = previous;
      previous = p;
      if (!prev || prev.v < 90 || !forward(prev)) return null;
      if (p.v > prev.v * 0.82 && forward(p)) return null;

      // Keep the recording intact if this turns out not to be a roll.
      const event = d.holdEnd();
      if (!event) {
        d.hold = h;
        return null;
      }
      coolingSince = t;
      d.holdStart();
      return { t: 'drill', sport: 'bowling', power: event.power, angle: event.angle, spin: event.spin };
    },
  };
}

/** On the phone: existing sport detectors, adapted to practice messages. */
export function createExtraDetector(createDetector, sport, options = {}) {
  const kind = MORE_PRACTICE[sport];
  if (!kind) return null;
  const d = createDetector({ kind, sport, handed: options.handed === 'left' ? 'left' : 'right', strength: num(options.strength) ? options.strength : 1 });
  if (kind === 'bowl') return bowlingDrill(d);
  if (kind === 'steer') {
    let sentAt = -Infinity, steer = 0, lean = 0;
    return {
      kind,
      push(s) {
        if (!s || !num(s.t)) return null;
        d.push(s);
        const x = Math.round(d.steer * 100) / 100, y = Math.round(d.lean * 100) / 100;
        d.pull?.();
        const flip = Boolean(d.flicked());
        const elapsed = s.t - sentAt;
        if (elapsed < 0) sentAt = -Infinity;
        if (!flip && elapsed >= 0 && (elapsed < 100 || (elapsed < 1000 && Math.abs(x - steer) < 0.02 && Math.abs(y - lean) < 0.02))) return null;
        sentAt = s.t; steer = x; lean = y;
        return { t: 'drill', sport, steer: x, lean: y, flip };
      },
    };
  }
  let since = -Infinity;
  const gap = kind === 'box' || kind === 'sword' ? 300 : 700;
  return {
    kind,
    push(s) {
      if (!s) return null;
      const e = d.push(s);
      if (!e || e.t !== kind || e.setup || s.t - since < gap) return null;
      since = s.t;
      return { t: 'drill', sport, power: num(e.power) ? e.power : 0.6, ...(kind === 'box' ? { punch: e.punch } : {}), ...(kind === 'sword' ? { dir: e.dir } : {}) };
    },
  };
}
