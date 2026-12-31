// The announcer: a short line at the big moments, on every computer that shows the game. One line at a time, never over a start or
// a jump cue. The computer's own voice says it. A recorded line takes its place as soon as its id is in CLIPS (assets/voice/<id>.mp3).

/** id: [what is said, how much it matters, seconds before the same line may come again]. */
export const LINES = {
  marks: ['On your marks', 5, 0], set: ['Set', 5, 0], false: ['False start. We start again', 5, 0],
  strike: ['Strike!', 2, 4], turkey: ['Three in a row!', 3, 4], spare: ['Spare!', 1, 8],
  homer: ['Home run!', 3, 3], strikeout: ['Strike three!', 1, 15],
  ace: ['Hole in one!', 4, 3], eagle: ['Eagle!', 3, 3], birdie: ['Birdie!', 2, 6],
  serve: ['Ace!', 2, 15], match: ['Match point!', 3, 25],
  ko: ['Knockout!', 4, 3], down: ['Knockdown!', 3, 6],
  bull: ['Bullseye!', 2, 10], turn: ['What a turn!', 3, 10],
  dunk: ['What a dunk!', 2, 30], rack: ['Perfect rack!', 3, 10],
  goal: ['Goal!', 1, 12], last: ['Next goal wins!', 4, 10],
  best: ['New personal best!', 4, 5], winner: ['We have a winner!', 6, 3], tie: ["It's a tie!", 6, 3], well: ['Well played!', 6, 3],
};
/** Which lines are recorded. Empty: the computer's own voice says all of them. */
export const CLIPS = new Set();

const SAYS = {
  track: { marks: 'marks', set: 'set', false: 'false', best: 'best' },
  bowling: { strike: (t) => (/^Turkey/.test(t) ? 'turkey' : 'strike'), spare: 'spare' },
  baseball: { homer: 'homer', strikeout: 'strikeout' },
  boxing: { ko: 'ko', down: 'down' },
  darts: { ton: 'turn', big: (t) => (/^Bullseye/.test(t) ? 'bull' : null) },
  archery: { big: (t) => (/\b10\b/.test(t) ? 'bull' : null) },
  basketball: { dunk: 'dunk', perfect: 'rack' },
  airhockey: { goal: (t) => (/^Own/.test(t) ? null : 'goal'), sudden: 'last' },
};
/** The line for something that happened in a sport, or null: most things are not worth one. */
export function lineFor(sport, kind, text = '') {
  const said = Object.hasOwn(SAYS, sport) && Object.hasOwn(SAYS[sport], kind) ? SAYS[sport][kind] : null;
  return typeof said === 'function' ? said(text) : said;
}
/** Golf says what the hole was in its own message. */
export const golfLine = (message = '') => (/^Hole in one/.test(message) ? 'ace' : /^(Eagle|Albatross)/.test(message) ? 'eagle' : /^Birdie/.test(message) ? 'birdie' : null);
/** The end of a match. A person alone, or people who lost to a computer, hear something kind. */
export function endLine(result, humanWon, people) {
  if (/^New best/.test(result?.title ?? '')) return 'best';
  if (!humanWon || people < 2) return 'well';
  return (result?.rows ?? []).filter((r) => r.winner).length > 1 && /tie/i.test(result.title ?? '') ? 'tie' : 'winner';
}
/** Moments when nobody may talk, in seconds: a start, a count, the moment to jump. */
const QUIET = { gun: 1.6, now: 1.4, count: 1.3, go: 1.3, steady: 6 };
export const quietFor = (kind) => (Object.hasOwn(QUIET, kind) ? QUIET[kind] : 0);

/**
 * say(id, words, done) starts a line and returns how to stop it. duck(on): the music makes room. may(): is there sound, and nobody talking?
 * now(): seconds. later(fn, seconds) returns how to cancel.
 */
export function createAnnouncer({ say, duck, may, now, later, on = true }) {
  let current = null, next = null, quiet = 0, stopStart = null;
  const at = new Map();
  function clear() { stopStart?.(); stopStart = null; const c = current; current = null; if (c) { c.stop?.(); c.giveUp?.(); duck(false); } }
  function start(id) {
    const me = current = { id };
    const done = () => { if (current !== me) return; me.giveUp?.(); current = null; duck(false); if (next) { const n = next; next = null; if (now() - n.at < 5) announce(n.id); } };
    // A moment after the bang or the bell, which come first. The starter does not wait.
    stopStart = later(() => {
      stopStart = null; if (!may()) return done();
      duck(true); at.set(id, now()); me.giveUp = later(done, 4); me.stop = say(id, LINES[id][0], done);
    }, LINES[id][1] === 5 ? 0 : 0.3);
  }
  function announce(id) {
    if (!api.on || !Object.hasOwn(LINES, id) || !may() || now() < quiet) return false;
    const [, weight, rest] = LINES[id]; if (rest && now() - (at.get(id) ?? -99) < rest) return false;
    if (current) {
      const busy = LINES[current.id][1];
      if (weight === 6 && busy < 6) { next = { id, at: now() }; return true; } // the result waits for the end of the line before it
      if (weight <= busy && weight !== 5) return false;
      clear();
    }
    start(id); return true;
  }
  const api = {
    on, announce,
    /** Silence now, and for a while. */
    hush(seconds = 1) { quiet = Math.max(quiet, now() + seconds); next = null; clear(); },
    set(value) { api.on = value === true; if (!api.on) { next = null; clear(); } },
    get saying() { return current?.id ?? null; },
  };
  return api;
}

// ---------- the browser ----------
const NICE = [/^Samantha/, /Google US English/, /^(Aria|Jenny|Guy|Microsoft (Aria|Jenny|Guy|Zira|David))/, /^(Ava|Allison|Alex|Karen|Daniel)/];
function pickVoice() {
  const all = speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang));
  for (const n of NICE) { const v = all.find((q) => n.test(q.name)); if (v) return v; }
  return all.find((v) => /US/i.test(v.lang) && v.localService) ?? all[0] ?? null;
}
const recorded = new Map();
/** Says a line and returns how to stop it. */
export function browserSay(id, words, done) {
  if (CLIPS.has(id)) {
    if (!recorded.has(id)) recorded.set(id, new Audio(`assets/voice/${id}.mp3`)); // loaded the first time it is needed
    const clip = recorded.get(id); clip.currentTime = 0; clip.onended = done; clip.play().catch(done);
    return () => { clip.onended = null; clip.pause(); };
  }
  if (typeof speechSynthesis === 'undefined') { done(); return null; }
  const line = new SpeechSynthesisUtterance(words), voice = pickVoice();
  if (voice) line.voice = voice;
  line.lang = voice?.lang ?? 'en-US'; line.rate = 1.08; line.pitch = 1.1; line.volume = 1; line.onend = line.onerror = done;
  speechSynthesis.cancel(); speechSynthesis.speak(line);
  return () => { line.onend = line.onerror = null; speechSynthesis.cancel(); };
}
