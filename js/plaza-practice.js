// Solo practice in the sports park: walking up to a sport lets that one player practice it, without changing anything for the others.
// Pure: no DOM. The phone finds the swings (js/phone.js) and sends {t:'drill', ...}; the big screen scores them.
import { CATALOG } from './catalog.js';
import { MORE_PRACTICE, isMorePractice, createExtraDrill, createExtraDetector, extraInput, extraWords, updateExtra, extraSnapshot } from './plaza-drills.js';

/** Sports where practicing right in the park works: the phone's usual swing, shot, flick or release, scored simply. */
export const PRACTICE = {
  golf: 'swing', basketball: 'shoot', darts: 'dart', archery: 'bow',
  tennis: 'racket', pickleball: 'racket', badminton: 'racket', tabletennis: 'racket', volleyball: 'racket',
  ...MORE_PRACTICE,
};
const between = (v, low, high, otherwise = 0) => (Number.isFinite(v) ? Math.max(low, Math.min(high, v)) : otherwise);
const nameOf = (id) => CATALOG.find((s) => s.id === id)?.name ?? id;

/** A practice try from a phone, cleaned, or null. */
export function cleanDrill(msg, sport) {
  const kind = PRACTICE[sport];
  if (!kind || msg?.t !== 'drill') return null;
  if (kind === 'swing') return Number.isFinite(msg.power) ? { power: between(msg.power, 0, 1.5) } : null;
  if (kind === 'bow') return { x: between(msg.x, -1, 1), y: between(msg.y, -1, 1), steady: between(msg.steady, 0, 1, 1) };
  if (!Number.isFinite(msg.power)) return null;
  return { power: between(msg.power, 0, 1.1), x: between(msg.x, -1, 1), y: between(msg.y, -1, 1), aim: between(msg.aim, -1, 1) };
}

/** What happened, in plain words, and whether it counted as a good one. Forgiving: most real swings count. */
export function scoreDrill(sport, d) {
  const off = Math.hypot(d.x ?? 0, d.y ?? 0);
  switch (PRACTICE[sport]) {
    case 'swing': {
      const m = Math.round(22 + d.power * 197);
      return { good: d.power > 0.35, words: d.power > 0.35 ? `Nice hit! About ${m} yards.` : `A little tap, about ${m} yards. Swing a bit harder!` };
    }
    case 'shoot': {
      const good = d.power > 0.2 && Math.abs(d.aim) < 0.6;
      return { good, words: good ? 'Swish! In the hoop.' : Math.abs(d.aim) >= 0.6 ? 'Just missed. Aim straight at the hoop.' : 'Too soft. Snap your wrist a bit more.' };
    }
    case 'dart': {
      const good = off < 0.55;
      return { good, words: good ? (off < 0.2 ? 'Bullseye!' : 'On the board!') : 'Missed the board. Aim at it, then flick.' };
    }
    case 'bow': {
      const miss = off + (1 - d.steady) * 0.3;
      return { good: miss < 0.6, words: miss < 0.2 ? 'Bullseye!' : miss < 0.6 ? 'Hit the target!' : 'Just missed. Hold still, then let go.' };
    }
    default: {
      const good = d.power > 0.15;
      return { good, words: good ? 'Good shot! It came back off the wall.' : 'A soft one. Swing through it!' };
    }
  }
}

/** Keeps who is practicing what. spots: the park's spots (with `soon`). */
export function createPractice(spots) {
  const at = new Map(); // id -> {sport, tries, good, words}
  const soon = (id) => spots.some((s) => s.id === id && s.soon);
  return {
    /** The player stands at this spot now (or null). True when something changed. */
    place(id, spot) {
      const was = at.get(id)?.sport ?? null;
      if (spot === was) return false;
      if (!spot) { at.delete(id); return true; }
      at.set(id, { sport: spot, tries: 0, good: 0, words: '', ...(isMorePractice(spot) && !soon(spot) ? { extra: createExtraDrill(spot) } : {}) });
      return true;
    },
    leave(id) { return at.delete(id); },
    clear() { at.clear(); },
    /** A try. Returns the result, or null when the player is not practicing a sport that can be practiced. */
    drill(id, msg) {
      const p = at.get(id);
      if (!p) return null;
      if (p.extra) return extraInput(p, msg);
      const d = cleanDrill(msg, p.sport);
      if (!d) return null;
      const r = scoreDrill(p.sport, d);
      p.tries++; if (r.good) p.good++;
      p.words = r.words;
      return r;
    },
    /** For the phone: null, or {sport, name, can, tries, good, words}. */
    view(id) {
      const p = at.get(id);
      if (!p) return null;
      const s = spots.find((q) => q.id === p.sport);
      return { sport: p.sport, name: s?.soon ? s.name : nameOf(p.sport), soon: soon(p.sport), can: Boolean(PRACTICE[p.sport]) && !soon(p.sport), tries: p.tries, good: p.good, words: p.words,
        ...(p.extra ? { instruction: extraWords(p), ...(p.sport === 'baseball' ? { pitch: p.extra.pitch } : {}) } : {}) };
    },
    /** Timed practice: pitches, rolling balls and the little kart loop. */
    update(dt, present = null) {
      dt = Number.isFinite(dt) ? Math.max(0, Math.min(0.1, dt)) : 0;
      let changed = false;
      for (const [id, p] of at) {
        if (!p.extra) continue;
        if (present && !present.has(id)) { at.delete(id); changed = true; continue; }
        if (updateExtra(p, dt)) changed = true;
      }
      return changed;
    },
    /** One set of practice props per sport: whoever acted there most recently. */
    visuals() {
      const chosen = new Map();
      for (const [id, p] of at) {
        if (!p.extra) continue;
        const old = chosen.get(p.sport);
        if (!old || p.extra.used > old.p.extra.used) chosen.set(p.sport, { id, p });
      }
      const list = [...chosen.values()].sort((a, b) => a.p.extra.used - b.p.extra.used);
      return list.map(({ id, p }) => ({ ...extraSnapshot(p.extra), instruction: extraWords(p), id }));
    },
    get active() { for (const p of at.values()) if (p.extra) return true; return false; },
    /** A game took over: the next visit to the park starts these drills fresh. */
    resetExtra() { for (const [id, p] of at) if (p.extra) at.delete(id); },
  };
}

/** The words on the phone while practicing. */
export function practiceWords(v) {
  if (!v) return '';
  if (v.soon) return `${v.name} is coming soon. Walk away to go back.`;
  if (!v.can) return `You're at ${v.name}. Walk away to go back.`;
  if (isMorePractice(v.sport) && v.instruction) return v.instruction;
  return `Practicing ${v.name.toLowerCase()}. Walk away to stop.${v.words ? ` ${v.words}` : ''}`;
}

/** On the phone: turns motion into practice tries for the sport being practiced. Golf uses the phone's own swing detector. */
export function createDrillDetector(createDetector, sport, options = {}) {
  if (isMorePractice(sport)) return createExtraDetector(createDetector, sport, options);
  const kind = PRACTICE[sport];
  if (!kind || kind === 'swing') return null;
  const d = createDetector({ kind, sport });
  const aims = kind === 'dart' || kind === 'bow';
  let since = 0;
  return {
    kind,
    push(s) {
      if (aims && !d.hold) d.holdStart(); // no button to hold while walking: the aim is always on
      let e = d.push(s);
      if (kind === 'bow' && d.hold && d.aim?.draw >= 1 && Math.hypot(s.rx ?? 0, s.ry ?? 0, s.rz ?? 0) > 220) e = d.holdEnd(); // a quick flick lets the arrow go
      if (aims && !d.hold) d.holdStart();
      if (!e || typeof e !== 'object' || !e.t) return null;
      if (s.t - since < 700) return null;
      since = s.t;
      return { t: 'drill', power: e.power ?? 0.6, x: e.x ?? 0, y: e.y ?? 0, aim: e.aim ?? 0, steady: e.steady ?? 1 };
    },
  };
}
