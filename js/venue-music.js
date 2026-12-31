// Music for every venue, written for this game. The pure parts (which track a sport gets, how dramatic a
// moment is, how loud the music should be) are at the top so they can be tested without a browser.
// A sport built elsewhere plugs in with one line: registerTrack('track', TRACKS.track) or registerTrack('karts', null)
// when it brings its own music.

const hz = (note) => 440 * 2 ** ((note - 69) / 12);
const RATE = 22050;

// ---------- which track ----------
/** sport id -> track id, or null for no music of ours (the lobby tune, or the sport's own). */
export const TRACK_OF = {
  golf: 'golf', tennis: 'tennis', pickleball: 'pickleball', badminton: 'badminton', tabletennis: 'tabletennis',
  baseball: 'baseball', bowling: 'bowling', basketball: 'basketball', darts: 'darts', boxing: 'boxing', karate: 'karate',
  archery: 'archery', sword: 'sword', karts: null,
  track: 'track', volleyball: 'volleyball', airhockey: 'airhockey', race: 'race', snow: 'snow', wake: 'wake', tower: 'tower', dash: 'dash', party: 'party', board: 'board', frisbee: 'frisbee', donkey: 'donkey', fishing: 'fishing', hunting: 'hunting',
};
export function registerTrack(sport, track) { TRACK_OF[sport] = track ?? null; }
/** The track for a sport, 'lobby' for the plaza, or null. */
export function trackFor(sport) {
  if (!sport || sport === 'lobby') return 'lobby';
  return Object.hasOwn(TRACK_OF, sport) ? TRACK_OF[sport] : null;
}

// ---------- dramatic moments ----------
const pair = (v) => (Array.isArray(v) && v.length >= 2 ? [Number(v[0]) || 0, Number(v[1]) || 0] : null);
const nums = (v) => (Array.isArray(v) ? v.map(Number).filter(Number.isFinite) : []);
const closeRace = (scores, gap) => { const s = nums(scores).sort((a, b) => b - a); return s.length > 1 && s[0] - s[1] <= gap; };

/** Would this side win the rally match by taking the next point? */
function rallyPointWins(sport, s, side) {
  const score = pair(s.score), games = pair(s.games);
  if (!score) return false;
  const [a, b] = side === 0 ? score : [score[1], score[0]];
  if (sport === 'tennis') {
    if (!games) return false;
    const mine = side === 0 ? games[0] : games[1];
    const winsGame = a + 1 >= 4 && a + 1 - b >= 2;
    // Match point: winning this game wins the match. A cup match is one game, which looks the same as 0-0 early on,
    // so there it builds up (1) instead.
    if (winsGame && mine >= 1) return true;
    return false;
  }
  const target = 7;
  return (a + 1 >= target && a + 1 - b >= 2) || a + 1 >= 11;
}

function bowlingFrames(mode, players) {
  if (mode === 'quick') return 5;
  if (mode === 'short') return players > 6 ? 3 : 4;
  return 10;
}
/** Which frame a bowler is in (0 based), from the balls thrown. Read only. */
function bowlingFrame(rolls, count, short) {
  if (short) return Math.min(rolls.length, count - 1);
  let i = 0;
  for (let f = 0; f < count; f++) {
    const last = f === count - 1, r = rolls.slice(i);
    const strike = r[0] === 10, spare = !strike && r.length > 1 && r[0] + r[1] === 10;
    const size = last ? (strike || spare ? 3 : 2) : strike ? 1 : 2;
    if (r.length < size) return f;
    if (last) return f;
    i += size;
  }
  return count - 1;
}

/**
 * How dramatic it is right now: 0 normal, 1 building (close score, nearing the end), 2 peak
 * (match point, final frame or round, last lap, a big finish).
 * sport: catalog id. s: the sport's snapshot (arcade.snap) or, for golf, the golf game. mode: the chosen mode.
 */
export function intensityOf(sport, s, mode) {
  if (!s || typeof s !== 'object') return 0;
  const ph = s.ph ?? s.phase;
  const over = ph === 'over' || ph === 'gameOver';
  switch (sport) {
    case 'tennis': case 'pickleball': case 'badminton': case 'tabletennis': {
      if (over || s.winner != null) return 2;
      if (rallyPointWins(sport, s, 0) || rallyPointWins(sport, s, 1)) return 2;
      if (sport === 'tennis') { const games = pair(s.games), score = pair(s.score); if (games && score && games[0] + games[1] === 0 && ((score[0] >= 3 && score[0] > score[1]) || (score[1] >= 3 && score[1] > score[0]))) return 1; }
      const score = pair(s.score), games = pair(s.games);
      if (!score) return 0;
      if (sport === 'tennis') return games && games[0] >= 1 && games[1] >= 1 ? 1 : 0;
      const [a, b] = score;
      return Math.max(a, b) >= 5 && Math.abs(a - b) <= 2 ? 1 : 0;
    }
    case 'golf': {
      const holes = Number(s.holes) || 0, hole = Number(s.holeIndex) || 0;
      if (over || ph === 'holeOver' && holes && hole >= holes - 1) return 2;
      if (holes && hole >= holes - 1) {
        const totals = (s.players ?? []).map((p) => nums(p.scores).reduce((x, y) => x + y, 0));
        return closeRace(totals, 2) || totals.length < 2 ? 2 : 1;
      }
      return holes && hole >= holes - 2 ? 1 : 0;
    }
    case 'baseball': {
      if (over) return 2;
      if (Array.isArray(s.derby)) { // [pitches left, homers, best, total]
        const n = s.derby.length, each = n > 6 ? 4 : n > 5 ? 5 : n > 2 ? 6 : 10; // pitches each, see baseball-core
        const left = s.derby.map((d) => each - (Number(d?.[0]) || 0)), homers = s.derby.map((d) => Number(d?.[1]) || 0);
        if (left.length && Math.max(...left) <= 3) return 2;
        return closeRace(homers, 1) && homers.some((h) => h > 0) ? 1 : 0;
      }
      const inn = Number(s.inn) || 1, runs = pair(s.runs);
      const close = runs && Math.abs(runs[0] - runs[1]) <= 1, last = mode === 'inning' ? 1 : mode === 'long' ? 5 : 3;
      if (inn >= last) return close || !runs ? 2 : 1;
      return close && inn >= last - 1 ? 1 : 0;
    }
    case 'bowling': {
      if (over) return 2;
      const rolls = Array.isArray(s.rolls) ? s.rolls : [];
      const count = bowlingFrames(mode, rolls.length), short = mode === 'short';
      const frames = rolls.map((r) => bowlingFrame(Array.isArray(r) ? r : [], count, short));
      if (!frames.length) return 0;
      if (Math.max(...frames) >= count - 1) return 2;
      return Math.max(...frames) >= count - 2 ? 1 : 0;
    }
    case 'basketball': {
      if (over) return 2;
      const left = Number(s.left ?? NaN), late = Number.isFinite(left) && ph === 'play', points = nums(s.score);
      if (mode === 'one' || mode === 'two') { // to so many points, or against the clock
        const top = Math.max(0, ...points), close = closeRace(points, 4);
        if (s.sudden || top >= 18 || (late && left <= 20)) return 2;
        return (close && top >= 8) || (late && left <= 60) ? 1 : 0;
      }
      if (late && left <= 10) return 2;
      return (late && left <= 30) || (closeRace(s.score, 2) && points.some((x) => x > 0)) ? 1 : 0;
    }
    case 'darts': {
      if (over) return 2;
      const round = Number(s.round) || 1, n = nums(s.on).length || 1;
      const rounds = ({ 301: [12, 9, 7, 5, 5, 5, 4, 4], high: [5, 5, 4, 3, 3, 3, 3, 3], party: [6, 4, 3, 2, 2, 2, 2, 2] })[mode] ?? [5, 5, 4, 3, 3, 3, 3, 3];
      const last = rounds[Math.min(n, 8) - 1];
      if (round >= last) return 2;
      return round >= last - 1 || (closeRace(s.score, mode === '301' ? 20 : 15) && nums(s.score).some((x) => x > 0)) ? 1 : 0;
    }
    case 'karate': return over || Number(s.belt) >= 2 || ph === 'smash' ? 2 : Number(s.belt) === 1 || (ph === 'play' && Number(s.clock) > 25) ? 1 : 0;
    case 'boxing': {
      if (over) return 2;
      const bout = Number(s.bout) || 0, left = Number(s.left);
      const scores = nums(s.score);
      if (Number.isFinite(left) && left <= 10 && ph === 'fight') return 2;
      if (bout >= 2) return 2;
      return closeRace(scores, 3) && scores.some((x) => x > 0) ? 1 : 0;
    }
    case 'sword': {
      if (over) return 2;
      const wave = Number(s.wave) || 0, waves = Number(s.waves) || 0, heat = Number(s.heat) || 0, left = Number(s.left);
      if (waves && wave >= waves - 1 && wave > 0) return 2;
      if (Number.isFinite(left) && left <= 10 && ph === 'fight') return 2;
      if (heat >= 2) return 1;
      return closeRace(s.score, 2) ? 1 : 0;
    }
    case 'archery': {
      if (over) return 2;
      const shots = nums(s.shot), stage = Number(s.stage) || 0;
      const most = shots.length ? Math.max(...shots) : 0;
      if (stage >= 2 || most >= 4 && mode !== 'three') return 2;
      if (stage >= 1 || most >= 3) return closeRace(s.score, 5) || s.score?.length < 2 ? 2 : 1;
      return 0;
    }
    case 'frisbee': {
      const stage = Number(s.stage) || 0; if (over || (mode === 'course' ? stage >= (nums(s.score).length > 5 ? 2 : 3) : stage >= 2)) return 2;
      return stage >= 1 ? 1 : 0;
    }
    case 'airhockey': {
      if (over || s.sudden || Math.max(0, ...nums(s.score)) >= 6 || s.late) return 2;
      return closeRace(s.score, 1) && nums(s.score).some((x) => x > 1) ? 1 : 0;
    }
    case 'dash': case 'race': case 'wake': case 'snow': { const left = Number(s.left); return over || ph === 'over' || left >= 0 ? 2 : Number(s.t) > 25 && ph === 'race' ? 1 : 0; }
    case 'board': return over || ph === 'over' ? 2 : ph === 'race' && Number(s.leg) % 2 ? (Number(s.left) < 10 ? 2 : 1) : 0;
    case 'party': return over || ph === 'over' ? 2 : ph === 'race' && Number(s.left) < 10 ? 2 : ph === 'race' ? 1 : 0;
    case 'tower': return over || ph === 'over' || ph === 'race' && Number(s.t) > 40 ? 2 : ph === 'race' && Number(s.t) > 18 ? 1 : 0;
    case 'karts': {
      if (over || ph === 'over') return 2;
      const laps = Array.isArray(s.k) ? s.k.map((k) => Number(k?.[14]) || 0) : [];
      if (laps.length && Math.max(...laps) >= 2) return 2; // last lap, if karts ever asks us
      return 0;
    }
    default: return over ? 2 : 0;
  }
}

// ---------- how loud ----------
/** Loud and front and center; louder as it gets dramatic. */
export const LEVELS = [0.62, 0.70, 0.78];
export const DUCK = 0.3; // during a replay
/**
 * Target volumes for the lobby tune and the venue music.
 * { lobby, track, intensity, replay, muted } -> { lobby, venue }
 */
export function mixFor({ lobby = false, track = null, intensity = 0, replay = false, muted = false } = {}) {
  if (muted) return { lobby: 0, venue: 0 };
  const level = LEVELS[Math.max(0, Math.min(2, intensity | 0))];
  return { lobby: lobby ? 0.36 : 0, venue: !lobby && track ? level * (replay ? DUCK : 1) : 0 };
}

// ---------- the tracks ----------
// Each track: tempo, bars, a chord per bar [bass, upper notes], a melody of [beat, note, beats], and a band.
// Bands: drums (kit), bass (style), lead (sound), extra layers switched on when it gets dramatic.
const ch = (bass, ...up) => [bass, ...up];
/** A melody written as steps of a scale, one for each half beat: a number starts a note, '-' holds it, '.' is a rest. */
export function tune(scale, text) {
  const out = [];
  text.trim().split(/\s+/).forEach((x, i) => { if (x === '-') { if (out.length) out.at(-1)[2] += 0.5; } else if (x !== '.') out.push([i / 2, scale[Number(x)], 0.5]); });
  return out;
}
export const TRACKS = {
  golf: { // calm but upbeat: sunny acoustic bounce
    bpm: 104, bars: 8, mood: 'calm but upbeat',
    chords: [ch(48, 60, 64, 67), ch(43, 59, 62, 67), ch(45, 60, 64, 69), ch(41, 60, 65, 69), ch(48, 60, 64, 67), ch(40, 59, 64, 67), ch(41, 60, 65, 69), ch(43, 59, 62, 67)],
    melody: [[0, 76, 1], [1, 79, 0.5], [1.5, 76, 0.5], [2, 74, 1], [3, 72, 1], [4, 71, 1], [5, 74, 1], [6, 79, 2],
      [8, 76, 1], [9, 81, 0.5], [9.5, 79, 0.5], [10, 76, 1], [11, 72, 1], [12, 74, 1.5], [13.5, 76, 0.5], [14, 72, 2],
      [16, 79, 1], [17, 76, 0.5], [17.5, 79, 0.5], [18, 81, 1], [19, 79, 1], [20, 77, 1], [21, 76, 1], [22, 74, 2],
      [24, 72, 0.5], [24.5, 74, 0.5], [25, 76, 1], [26, 79, 1], [27, 76, 1], [28, 74, 1], [29, 71, 1], [30, 72, 2]],
    band: { drums: 'light', bass: 'walk', lead: 'guitar', chord: 'strum' } },
  tennis: { // bright seaside pop
    bpm: 122, bars: 8, mood: 'bright and breezy',
    chords: [ch(45, 57, 61, 64), ch(42, 57, 61, 66), ch(38, 57, 62, 66), ch(40, 56, 59, 64), ch(45, 57, 61, 64), ch(42, 57, 61, 66), ch(38, 57, 62, 66), ch(40, 56, 59, 64)],
    melody: [[0, 73, 0.5], [0.5, 76, 0.5], [1, 81, 1], [2, 80, 0.5], [2.5, 81, 0.5], [3, 76, 1], [4, 78, 0.5], [4.5, 76, 0.5], [5, 73, 1], [6, 71, 1], [7, 73, 1],
      [8, 74, 0.5], [8.5, 78, 0.5], [9, 81, 1], [10, 83, 0.5], [10.5, 81, 0.5], [11, 78, 1], [12, 76, 1], [13, 80, 1], [14, 83, 2],
      [16, 81, 0.5], [16.5, 83, 0.5], [17, 85, 1], [18, 83, 0.5], [18.5, 81, 0.5], [19, 80, 1], [20, 78, 0.5], [20.5, 81, 0.5], [21, 78, 1], [22, 74, 1], [23, 76, 1],
      [24, 73, 1], [25, 76, 0.5], [25.5, 78, 0.5], [26, 80, 1], [27, 81, 1], [28, 80, 1], [29, 76, 1], [30, 73, 2]],
    band: { drums: 'pop', bass: 'octave', lead: 'synth', chord: 'stab' } },
  pickleball: { // sunny park shuffle
    bpm: 112, bars: 8, mood: 'friendly shuffle',
    chords: [ch(43, 55, 59, 62), ch(48, 55, 60, 64), ch(43, 55, 59, 62), ch(38, 57, 62, 66), ch(43, 55, 59, 62), ch(40, 55, 59, 64), ch(48, 55, 60, 64), ch(38, 57, 62, 66)],
    melody: [[0, 71, 0.66], [0.66, 74, 0.34], [1, 79, 1], [2, 78, 0.66], [2.66, 79, 0.34], [3, 74, 1], [4, 76, 0.66], [4.66, 74, 0.34], [5, 71, 1], [6, 67, 2],
      [8, 72, 0.66], [8.66, 76, 0.34], [9, 79, 1], [10, 76, 1], [11, 72, 1], [12, 74, 0.66], [12.66, 78, 0.34], [13, 81, 1], [14, 78, 2],
      [16, 79, 1], [17, 83, 0.66], [17.66, 81, 0.34], [18, 79, 1], [19, 74, 1], [20, 76, 0.66], [20.66, 79, 0.34], [21, 76, 1], [22, 71, 2],
      [24, 72, 1], [25, 74, 1], [26, 76, 0.66], [26.66, 74, 0.34], [27, 72, 1], [28, 71, 1], [29, 69, 1], [30, 67, 2]],
    band: { drums: 'shuffle', bass: 'walk', lead: 'keys', chord: 'stab' } },
  badminton: { // quick and light in the big hall
    bpm: 136, bars: 8, mood: 'quick and light',
    chords: [ch(50, 62, 65, 69), ch(46, 62, 65, 70), ch(43, 62, 67, 70), ch(45, 61, 64, 69), ch(50, 62, 65, 69), ch(46, 62, 65, 70), ch(48, 60, 64, 67), ch(45, 61, 64, 69)],
    melody: [[0, 81, 0.5], [0.5, 77, 0.5], [1, 74, 0.5], [1.5, 77, 0.5], [2, 81, 1], [3, 86, 1], [4, 84, 0.5], [4.5, 82, 0.5], [5, 81, 0.5], [5.5, 77, 0.5], [6, 74, 2],
      [8, 79, 0.5], [8.5, 82, 0.5], [9, 86, 0.5], [9.5, 84, 0.5], [10, 82, 1], [11, 79, 1], [12, 81, 0.5], [12.5, 79, 0.5], [13, 76, 1], [14, 73, 2],
      [16, 81, 0.5], [16.5, 84, 0.5], [17, 86, 1], [18, 84, 0.5], [18.5, 81, 0.5], [19, 79, 1], [20, 77, 0.5], [20.5, 81, 0.5], [21, 84, 1], [22, 81, 2],
      [24, 79, 0.5], [24.5, 77, 0.5], [25, 76, 0.5], [25.5, 77, 0.5], [26, 79, 1], [27, 81, 1], [28, 76, 1], [29, 73, 1], [30, 74, 2]],
    band: { drums: 'light', bass: 'pulse', lead: 'flute', chord: 'arp' } },
  tabletennis: { // fast rooftop electro
    bpm: 144, bars: 8, mood: 'fast and cheeky',
    chords: [ch(40, 52, 55, 59), ch(40, 52, 55, 59), ch(36, 48, 52, 55), ch(38, 50, 54, 57), ch(40, 52, 55, 59), ch(43, 55, 59, 62), ch(36, 48, 52, 55), ch(38, 50, 54, 57)],
    melody: [[0, 76, 0.25], [0.25, 79, 0.25], [0.5, 83, 0.5], [1, 79, 0.5], [1.5, 76, 0.5], [2, 74, 0.5], [2.5, 76, 0.5], [3, 79, 1],
      [4, 78, 0.25], [4.25, 79, 0.25], [4.5, 83, 0.5], [5, 86, 0.5], [5.5, 83, 0.5], [6, 79, 1], [7, 78, 1],
      [8, 76, 0.25], [8.25, 79, 0.25], [8.5, 83, 0.5], [9, 88, 0.5], [9.5, 86, 0.5], [10, 83, 0.5], [10.5, 79, 0.5], [11, 76, 1],
      [12, 74, 0.5], [12.5, 78, 0.5], [13, 81, 0.5], [13.5, 78, 0.5], [14, 74, 1], [15, 71, 1],
      [16, 76, 0.5], [16.5, 79, 0.5], [17, 83, 0.5], [17.5, 86, 0.5], [18, 83, 1], [19, 79, 1], [20, 81, 0.5], [20.5, 79, 0.5], [21, 76, 1], [22, 74, 2],
      [24, 72, 0.5], [24.5, 76, 0.5], [25, 79, 0.5], [25.5, 76, 0.5], [26, 74, 1], [27, 72, 1], [28, 71, 0.5], [28.5, 74, 0.5], [29, 78, 1], [30, 76, 2]],
    band: { drums: 'electro', bass: 'pulse', lead: 'chip', chord: 'arp' } },
  baseball: { // stadium organ swing
    bpm: 108, bars: 8, mood: 'stadium swing',
    chords: [ch(46, 58, 62, 65), ch(41, 57, 60, 65), ch(43, 58, 62, 67), ch(36, 55, 60, 64), ch(46, 58, 62, 65), ch(41, 57, 60, 65), ch(43, 58, 62, 67), ch(36, 55, 60, 64)],
    melody: [[0, 70, 0.66], [0.66, 74, 0.34], [1, 77, 0.66], [1.66, 74, 0.34], [2, 70, 1], [3, 72, 1], [4, 74, 0.66], [4.66, 77, 0.34], [5, 81, 1], [6, 77, 2],
      [8, 77, 0.66], [8.66, 81, 0.34], [9, 82, 1], [10, 81, 0.66], [10.66, 77, 0.34], [11, 74, 1], [12, 72, 1], [13, 74, 1], [14, 76, 2],
      [16, 70, 0.66], [16.66, 74, 0.34], [17, 77, 1], [18, 79, 0.66], [18.66, 77, 0.34], [19, 74, 1], [20, 75, 1], [21, 74, 1], [22, 70, 2],
      [24, 72, 1], [25, 76, 0.66], [25.66, 79, 0.34], [26, 76, 1], [27, 72, 1], [28, 74, 1], [29, 71, 1], [30, 70, 2]],
    band: { drums: 'swing', bass: 'walk', lead: 'organ', chord: 'stab' } },
  bowling: { // groovy disco funk under the paper moon
    bpm: 116, bars: 8, mood: 'groovy',
    chords: [ch(40, 55, 59, 62), ch(40, 55, 59, 62), ch(45, 57, 60, 64), ch(38, 54, 57, 60), ch(40, 55, 59, 62), ch(43, 55, 59, 62), ch(45, 57, 60, 64), ch(47, 54, 57, 62)],
    melody: [[0, 71, 0.5], [0.75, 74, 0.25], [1, 76, 0.5], [1.5, 74, 0.5], [2, 71, 1], [3, 67, 0.5], [3.5, 71, 0.5],
      [4, 74, 0.5], [4.75, 76, 0.25], [5, 79, 1], [6, 76, 0.5], [6.5, 74, 1.5],
      [8, 72, 0.5], [8.75, 76, 0.25], [9, 79, 0.5], [9.5, 81, 0.5], [10, 79, 1], [11, 76, 1], [12, 74, 0.5], [12.5, 72, 0.5], [13, 69, 1], [14, 66, 2],
      [16, 71, 0.5], [16.75, 74, 0.25], [17, 76, 0.5], [17.5, 79, 0.5], [18, 83, 1], [19, 79, 1], [20, 81, 0.5], [20.5, 79, 0.5], [21, 76, 1], [22, 74, 2],
      [24, 76, 0.5], [24.5, 74, 0.5], [25, 71, 1], [26, 69, 0.5], [26.5, 71, 0.5], [27, 74, 1], [28, 75, 1], [29, 74, 1], [30, 71, 2]],
    band: { drums: 'disco', bass: 'funk', lead: 'keys', chord: 'stab' } },
  basketball: { // sunset hip hop bounce
    bpm: 104, bars: 8, mood: 'cool bounce',
    chords: [ch(41, 56, 60, 63), ch(41, 56, 60, 63), ch(46, 58, 61, 65), ch(44, 56, 60, 63), ch(41, 56, 60, 63), ch(39, 55, 58, 63), ch(46, 58, 61, 65), ch(36, 55, 60, 63)],
    melody: [[0, 72, 0.75], [0.75, 75, 0.25], [1, 77, 1], [2, 75, 0.5], [2.5, 72, 1.5], [4, 70, 0.5], [4.5, 72, 0.5], [5, 75, 1], [6, 72, 2],
      [8, 73, 0.75], [8.75, 77, 0.25], [9, 80, 1], [10, 77, 0.5], [10.5, 73, 1.5], [12, 72, 1], [13, 70, 1], [14, 68, 2],
      [16, 72, 0.5], [16.5, 75, 0.5], [17, 77, 1], [18, 80, 0.75], [18.75, 79, 0.25], [19, 77, 1], [20, 75, 1], [21, 72, 1], [22, 70, 2],
      [24, 67, 0.75], [24.75, 70, 0.25], [25, 72, 1], [26, 75, 1], [27, 72, 1], [28, 70, 1], [29, 68, 1], [30, 65, 2]],
    band: { drums: 'hop', bass: 'funk', lead: 'keys', chord: 'pad' } },
  darts: { // playful treehouse jig
    bpm: 126, bars: 8, mood: 'playful',
    chords: [ch(43, 55, 59, 62), ch(48, 55, 60, 64), ch(43, 55, 59, 62), ch(38, 54, 57, 62), ch(43, 55, 59, 62), ch(45, 57, 60, 64), ch(48, 55, 60, 64), ch(38, 54, 57, 62)],
    melody: [[0, 79, 0.5], [0.5, 74, 0.5], [1, 71, 0.5], [1.5, 74, 0.5], [2, 79, 0.5], [2.5, 83, 0.5], [3, 81, 1],
      [4, 76, 0.5], [4.5, 79, 0.5], [5, 76, 0.5], [5.5, 72, 0.5], [6, 74, 1], [7, 71, 1],
      [8, 79, 0.5], [8.5, 81, 0.5], [9, 83, 0.5], [9.5, 81, 0.5], [10, 79, 1], [11, 74, 1], [12, 76, 0.5], [12.5, 74, 0.5], [13, 72, 1], [14, 74, 2],
      [16, 83, 0.5], [16.5, 81, 0.5], [17, 79, 0.5], [17.5, 76, 0.5], [18, 79, 1], [19, 83, 1], [20, 84, 0.5], [20.5, 83, 0.5], [21, 81, 1], [22, 79, 2],
      [24, 76, 0.5], [24.5, 72, 0.5], [25, 76, 0.5], [25.5, 79, 0.5], [26, 81, 1], [27, 79, 1], [28, 78, 1], [29, 74, 1], [30, 79, 2]],
    band: { drums: 'light', bass: 'oompah', lead: 'whistle', chord: 'stab' } },
  karate: { // evening on the roof, five notes and a steady drum
    bpm: 104, bars: 8, mood: 'calm and sharp',
    chords: [ch(45, 57, 60, 64), ch(45, 57, 60, 64), ch(41, 57, 60, 65), ch(43, 55, 59, 62), ch(45, 57, 60, 64), ch(48, 55, 60, 64), ch(41, 57, 60, 65), ch(40, 55, 59, 64)],
    melody: [[0, 69, 1.5], [1.5, 72, 0.5], [2, 74, 2], [4, 76, 1], [5, 74, 1], [6, 72, 2], [8, 69, 1.5], [9.5, 67, 0.5], [10, 69, 2], [12, 67, 1], [13, 64, 1], [14, 67, 2],
      [16, 69, 1.5], [17.5, 72, 0.5], [18, 76, 2], [20, 79, 1], [21, 76, 1], [22, 74, 2], [24, 72, 1], [25, 74, 1], [26, 72, 1], [27, 69, 1], [28, 67, 1], [29, 64, 1], [30, 67, 2]],
    band: { drums: 'disco', bass: 'pulse', lead: 'glow', chord: 'arp' } },
  boxing: { // big drums in the big top
    bpm: 112, bars: 8, mood: 'big drums',
    chords: [ch(38, 50, 53, 57), ch(38, 50, 53, 57), ch(34, 50, 53, 58), ch(36, 48, 52, 55), ch(38, 50, 53, 57), ch(41, 53, 57, 60), ch(34, 50, 53, 58), ch(33, 52, 57, 61)],
    melody: [[0, 62, 1], [1, 65, 0.5], [1.5, 62, 0.5], [2, 69, 1.5], [3.5, 67, 0.5], [4, 65, 1], [5, 62, 1], [6, 60, 2],
      [8, 62, 1], [9, 65, 0.5], [9.5, 69, 0.5], [10, 70, 1.5], [11.5, 69, 0.5], [12, 67, 1], [13, 65, 1], [14, 64, 2],
      [16, 65, 1], [17, 69, 0.5], [17.5, 72, 0.5], [18, 74, 1.5], [19.5, 72, 0.5], [20, 69, 1], [21, 65, 1], [22, 67, 2],
      [24, 69, 1], [25, 67, 1], [26, 65, 1], [27, 64, 1], [28, 62, 2], [30, 61, 1], [31, 62, 1]],
    band: { drums: 'big', bass: 'pulse', lead: 'brass', chord: 'pad' } },
  archery: { // focused and steady, with a lift
    bpm: 112, bars: 8, mood: 'focused, with a lift',
    chords: [ch(45, 57, 60, 64), ch(41, 57, 60, 65), ch(48, 55, 60, 64), ch(43, 55, 59, 62), ch(45, 57, 60, 64), ch(41, 57, 60, 65), ch(38, 57, 62, 65), ch(40, 56, 59, 64)],
    melody: [[0, 76, 1.5], [1.5, 72, 0.5], [2, 69, 1], [3, 72, 1], [4, 76, 2], [6, 74, 1], [7, 72, 1],
      [8, 77, 1.5], [9.5, 76, 0.5], [10, 72, 1], [11, 69, 1], [12, 71, 2], [14, 67, 2],
      [16, 72, 1], [17, 76, 1], [18, 79, 1.5], [19.5, 76, 0.5], [20, 74, 1], [21, 72, 1], [22, 71, 2],
      [24, 69, 1], [25, 72, 1], [26, 74, 1], [27, 76, 1], [28, 71, 1], [29, 68, 1], [30, 69, 2]],
    band: { drums: 'neon', bass: 'pulse', lead: 'flute', chord: 'arp' } },
  sword: { // epic
    bpm: 108, bars: 8, mood: 'epic',
    chords: [ch(38, 50, 53, 57), ch(34, 50, 53, 58), ch(41, 53, 57, 60), ch(36, 52, 55, 60), ch(38, 50, 53, 57), ch(34, 50, 53, 58), ch(43, 50, 55, 58), ch(33, 52, 57, 61)],
    melody: [[0, 69, 1.5], [1.5, 65, 0.5], [2, 62, 1], [3, 65, 1], [4, 69, 2], [6, 70, 1], [7, 69, 1],
      [8, 65, 1.5], [9.5, 67, 0.5], [10, 69, 1], [11, 70, 1], [12, 72, 3], [15, 70, 1],
      [16, 74, 1.5], [17.5, 72, 0.5], [18, 69, 1], [19, 65, 1], [20, 67, 2], [22, 69, 2],
      [24, 70, 1], [25, 69, 1], [26, 67, 1], [27, 65, 1], [28, 64, 2], [30, 61, 1], [31, 62, 1]],
    band: { drums: 'epic', bass: 'pulse', lead: 'brass', chord: 'pad' } },
  // ----- the coast at night: warm synths and big soft drums -----
  track: { // running along the beach road
    bpm: 132, bars: 8, mood: 'warm and driving',
    chords: [ch(38, 57, 62, 65), ch(38, 57, 60, 65), ch(43, 58, 62, 67), ch(36, 55, 60, 64), ch(41, 57, 60, 65), ch(34, 58, 62, 65), ch(43, 58, 62, 67), ch(45, 57, 62, 64)],
    melody: tune([69, 70, 72, 74, 76, 77, 79, 81, 82, 84], '3 . 3 5 - 4 3 - 0 - 2 3 - - . . 1 . 1 3 - 6 5 - 4 - 2 - 4 - . . 5 . 5 7 - 6 5 - 3 - 5 6 - - . . 8 7 6 - 5 3 - 1 0 - - 4 - - - .'),
    band: { drums: 'neon', bass: 'octave', lead: 'glow', chord: 'arp' } },
  volleyball: { // an afternoon on the sand
    bpm: 124, bars: 8, mood: 'sunny beach pop',
    chords: [ch(41, 57, 60, 65), ch(48, 55, 60, 64), ch(43, 58, 62, 67), ch(46, 58, 62, 65), ch(41, 57, 60, 65), ch(45, 57, 60, 64), ch(46, 58, 62, 65), ch(48, 58, 60, 64)],
    melody: tune([72, 74, 76, 77, 79, 81, 82, 84, 86, 88], '5 - . 5 4 3 - . 2 - 4 - 0 - - . 1 3 - 4 6 - 4 - 3 - 1 - 3 - - . 5 . 7 - 5 4 3 - 2 . 0 2 - 5 - . 6 5 - 3 1 - 3 - 4 - 6 4 2 - - .'),
    band: { drums: 'pop', bass: 'octave', lead: 'marimba', chord: 'strum' } },
  airhockey: { // the arcade with all its lights on
    bpm: 140, bars: 8, mood: 'neon arcade',
    chords: [ch(42, 57, 61, 66), ch(42, 57, 61, 66), ch(38, 57, 62, 66), ch(40, 56, 59, 64), ch(47, 59, 62, 66), ch(42, 57, 61, 66), ch(38, 57, 62, 66), ch(37, 56, 61, 65)],
    melody: tune([73, 74, 76, 78, 80, 81, 83, 85, 86, 88], '3 3 . 5 . 3 0 . 3 . 5 6 - 5 . . 1 1 . 3 . 5 7 . 6 - 4 . 2 - . . 6 . 5 . 3 1 . 3 5 - 3 . 0 - . . 1 . 3 5 . 8 7 - 7 . 4 . 0 - . .'),
    band: { drums: 'electro', bass: 'pulse', lead: 'chip', chord: 'stab' } },
  race: { // running down the pier with the sun going under
    bpm: 144, bars: 8, mood: 'on your toes',
    chords: [ch(43, 59, 62, 67), ch(43, 59, 62, 67), ch(40, 55, 59, 64), ch(48, 60, 64, 67), ch(45, 57, 60, 64), ch(50, 57, 62, 66), ch(47, 59, 62, 66), ch(50, 60, 62, 66)],
    melody: tune([67, 69, 71, 74, 76, 79, 81, 83, 86, 88], '2 . 4 2 . 4 5 - 4 . 2 - 1 2 . . 0 . 2 4 . 5 6 - 5 . 4 - 2 . . . 3 . 1 3 . 5 6 - 5 . 3 - 5 . 4 . 4 . 5 7 . 5 4 - 3 . 5 - 3 1 . .'),
    band: { drums: 'pop', bass: 'octave', lead: 'marimba', chord: 'stab' } },
  snow: { // down the mountain with the wind in your face
    bpm: 150, bars: 8, mood: 'crisp and fast',
    chords: [ch(40, 56, 59, 64), ch(47, 59, 63, 66), ch(49, 56, 61, 64), ch(45, 57, 61, 64), ch(40, 56, 59, 64), ch(44, 56, 59, 63), ch(45, 57, 61, 64), ch(47, 59, 63, 66)],
    melody: tune([64, 66, 68, 71, 73, 76, 78, 80, 83, 85], '5 . 3 5 . 7 8 - 7 . 5 3 - . . . 6 . 3 6 . 7 6 - . 3 . 1 3 - . . 4 . 5 7 . 5 4 - 2 . 4 5 - . . . 7 - 5 . 4 . 2 4 5 - 4 . 2 - . .'),
    band: { drums: 'disco', bass: 'pulse', lead: 'glow', chord: 'arp' } },
  wake: { // across the bay behind the cable, spray in the sun
    bpm: 128, bars: 8, mood: 'sun and spray',
    chords: [ch(41, 57, 60, 65), ch(50, 57, 62, 65), ch(46, 58, 62, 65), ch(48, 60, 64, 67), ch(41, 57, 60, 65), ch(45, 57, 60, 64), ch(46, 58, 62, 65), ch(48, 60, 64, 67)],
    melody: tune([65, 67, 69, 72, 74, 77, 79, 81, 84, 86], '2 . 3 5 . 7 5 - 4 . 5 7 - 5 . . 4 5 . 4 . 5 7 - 6 . 3 . 1 - . . 2 . 3 5 . 7 8 - 7 . 3 2 . 3 7 - 5 . 4 5 . 7 5 - 6 . 3 1 - 3 . .'),
    band: { drums: 'disco', bass: 'octave', lead: 'marimba', chord: 'arp' } },
  tower: { // floor after floor, and the sea is right behind
    bpm: 132, bars: 8, mood: 'up and up',
    chords: [ch(45, 57, 60, 64), ch(41, 57, 60, 65), ch(48, 55, 60, 64), ch(43, 59, 62, 67), ch(45, 57, 60, 64), ch(41, 57, 60, 65), ch(50, 57, 62, 65), ch(40, 56, 59, 64)],
    melody: tune([69, 71, 72, 74, 76, 77, 79, 81, 83, 84], '0 2 4 . 2 4 7 - 5 . 4 2 - 5 . . 2 4 6 . 4 6 9 - 8 . 6 4 - 3 . . 0 2 4 . 7 - 4 . 5 7 . 5 4 - 2 . 3 5 7 . 5 3 5 - 8 - . 8 6 . 4 .'),
    band: { drums: 'light', bass: 'octave', lead: 'chip', chord: 'arp' } },
  dash: { // all together, off along the water
    bpm: 134, bars: 8, mood: 'off we go',
    chords: [ch(45, 57, 61, 64), ch(42, 57, 61, 66), ch(38, 57, 62, 66), ch(40, 56, 59, 64), ch(45, 57, 61, 64), ch(47, 59, 62, 66), ch(38, 57, 62, 66), ch(40, 56, 62, 64)],
    melody: tune([69, 71, 73, 76, 78, 81, 83, 85, 88, 90], '3 - 2 . 0 . 2 3 5 - 4 . 3 - . . 4 . 4 3 . 2 0 - 1 . 3 - . 1 3 . 5 - 3 . 2 . 3 5 6 - 5 . 4 - 1 . 4 - 5 . 6 . 4 2 3 - 1 . 3 - . .'),
    band: { drums: 'disco', bass: 'octave', lead: 'glow', chord: 'strum' } },
  party: { // everybody on the roof, everybody at once
    bpm: 138, bars: 8, mood: 'everybody on the roof',
    chords: [ch(43, 55, 59, 62), ch(47, 59, 62, 66), ch(48, 60, 64, 67), ch(50, 57, 62, 66), ch(43, 55, 59, 62), ch(40, 55, 59, 64), ch(45, 57, 60, 64), ch(50, 60, 62, 66)],
    melody: tune([67, 69, 71, 72, 74, 76, 78, 79, 81, 83], '4 4 . 2 4 . 7 - 6 . 4 - 2 - . . 3 3 . 5 3 . 5 8 - 7 . 5 4 - . . 4 4 . 2 4 . 7 9 - 7 . 5 - 5 . . 5 . 3 1 . 3 5 7 . 6 5 4 - 1 . 4 .'),
    band: { drums: 'pop', bass: 'pulse', lead: 'whistle', chord: 'stab' } },
  board: { // a stroll round the pool with a die in the hand
    bpm: 124, bars: 8, mood: 'a stroll with a surprise',
    chords: [ch(41, 57, 60, 65), ch(50, 57, 62, 65), ch(46, 58, 62, 65), ch(48, 58, 60, 64), ch(41, 57, 60, 65), ch(45, 57, 60, 64), ch(43, 58, 62, 67), ch(48, 58, 64, 67)],
    melody: tune([65, 67, 69, 70, 72, 74, 76, 77, 79, 81], '4 . 2 4 . 5 4 - . 2 . 0 2 - . . 3 . 5 3 . 5 7 - 6 . 4 . 3 - . . 4 . 2 4 . 7 9 - . 7 . 6 4 - . . 5 . 3 1 . 3 5 . 4 . 6 . 7 - . .'),
    band: { drums: 'shuffle', bass: 'walk', lead: 'marimba', chord: 'stab' } },
  frisbee: { // drifting over the lawn
    bpm: 118, bars: 8, mood: 'floating and easy',
    chords: [ch(38, 57, 62, 66), ch(47, 59, 62, 66), ch(43, 59, 62, 67), ch(45, 57, 61, 64), ch(42, 57, 61, 66), ch(47, 59, 62, 66), ch(40, 55, 59, 64), ch(45, 57, 62, 64)],
    melody: tune([69, 71, 73, 74, 76, 78, 79, 81, 83, 85], '5 - - 4 3 - - . 1 - 3 - 5 - - . 6 - - 5 3 - 1 - 2 - 4 - - - . . 7 - - 5 4 - 2 - 3 - 5 - 8 - - . 6 - 4 - 1 - 4 - 3 - - 2 4 - - .'),
    band: { drums: 'light', bass: 'walk', lead: 'whistle', chord: 'arp' } },
  donkey: { // a party that has gone a little silly
    bpm: 128, bars: 8, mood: 'silly party',
    chords: [ch(48, 60, 64, 67), ch(43, 59, 62, 67), ch(48, 60, 64, 67), ch(45, 57, 61, 64), ch(38, 57, 62, 65), ch(43, 59, 62, 65), ch(48, 60, 64, 67), ch(43, 59, 62, 65)],
    melody: tune([67, 69, 71, 72, 74, 76, 77, 79, 81, 83], '3 . 5 . 7 . 5 3 4 . 2 . 0 - . . 3 4 5 . 8 . 7 . 5 - . 1 5 - . . 6 . 6 5 4 . 1 . 4 . 4 3 2 . 0 . 7 . 5 . 6 4 . 2 3 - . 0 3 - . .'),
    band: { drums: 'shuffle', bass: 'oompah', lead: 'keys', chord: 'stab' } },
  fishing: { // evening at the pier, feet in the water
    bpm: 106, bars: 8, mood: 'warm evening groove',
    chords: [ch(40, 59, 63, 68), ch(37, 59, 64, 68), ch(45, 57, 61, 68), ch(47, 57, 63, 66), ch(44, 59, 63, 68), ch(37, 59, 64, 68), ch(42, 57, 61, 64), ch(47, 59, 64, 66)],
    melody: tune([68, 69, 71, 73, 75, 76, 78, 80, 81, 83], '2 - 5 - - 4 3 - 2 - - 0 2 - - . 3 - 5 - - 7 6 - 4 - - 2 - - . . 7 - - 6 4 - 2 - 5 - 3 - - - . . 6 - 5 - 3 - 1 - 2 - 5 - 6 - - .'),
    band: { drums: 'hop', bass: 'walk', lead: 'marimba', chord: 'pad' } },
  hunting: { // clay birds and party lights: sneaking, then off
    bpm: 126, bars: 8, mood: 'sneaky and bright',
    chords: [ch(43, 58, 62, 67), ch(43, 58, 62, 65), ch(39, 58, 63, 67), ch(41, 57, 60, 65), ch(36, 55, 60, 63), ch(46, 58, 62, 65), ch(39, 58, 63, 67), ch(38, 57, 60, 66)],
    melody: tune([67, 69, 70, 72, 74, 75, 77, 79, 81, 82], '0 . . 2 . 4 . . 3 2 . 0 - . . . 5 . . 4 . 2 . . 3 . 1 . 3 - . . 5 . 7 . 5 3 . . 4 . 6 . 4 2 . . 7 - 5 . 4 - 2 . 1 . 3 . 4 - . .'),
    band: { drums: 'disco', bass: 'funk', lead: 'glow', chord: 'stab' } },
};

export const trackLength = (t) => t.bars * 4 * (60 / t.bpm);

// ---------- rendering ----------
const CHUNK = 2, TAIL = 1.4;

/**
 * Renders a track into two seamless loops of the same length: the normal one and the dramatic one
 * (extra drums, a higher answering line and a driving bass). Rendered a couple of bars at a time.
 */
export async function renderTrack(id) {
  const t = TRACKS[id];
  if (!t || typeof OfflineAudioContext === 'undefined') return null;
  const beat = 60 / t.bpm, n = Math.round(trackLength(t) * RATE);
  const normal = new Float32Array(n), hype = new Float32Array(n);
  for (let bar = 0; bar < t.bars; bar += CHUNK) {
    const [a, b] = await renderBars(t, bar, Math.min(t.bars, bar + CHUNK), beat);
    const from = Math.round(bar * 4 * beat * RATE);
    for (let i = 0; i < a.length; i++) normal[(from + i) % n] += a[i];
    for (let i = 0; i < b.length; i++) hype[(from + i) % n] += b[i];
  }
  // Every venue equally loud, and never clipping. The dramatic loop is scaled like the normal one (not to its own
  // peak), so its extra drums really do make it louder and fuller.
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(normal[i]));
  const k = peak > 0 ? 0.8 / peak : 1;
  const make = (data, limit) => {
    for (let i = 0; i < n; i++) { const v = data[i] * k; data[i] = limit ? Math.tanh(v / 0.95) * 0.95 : v; }
    const buf = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: RATE });
    buf.copyToChannel(data, 0);
    return buf;
  };
  return { normal: make(normal, false), hype: make(hype, true), length: n / RATE };
}

function renderBars(t, first, end, beat) {
  const len = Math.ceil(((end - first) * 4 * beat + TAIL) * RATE);
  const ctxs = [0, 1].map(() => new OfflineAudioContext(1, len, RATE));
  const outs = ctxs.map((c) => { const g = c.createGain(); g.gain.value = 0.5; g.connect(c.destination); return g; });
  const hiss = ctxs[0].createBuffer(1, RATE, RATE), h = hiss.getChannelData(0);
  for (let i = 0; i < h.length; i++) h[i] = Math.random() * 2 - 1;
  const band = t.band;

  // layer 0: normal, layer 1: the extra drama on top of the normal parts (mixed in afterwards)
  const voice = (layer, at, note, length, gain, type, attack = 0.005, bend = 1) => {
    const ctx = ctxs[layer], o = ctx.createOscillator(), a = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(hz(note) * bend, at); if (bend !== 1) o.frequency.exponentialRampToValueAtTime(hz(note), at + 0.06);
    a.gain.setValueAtTime(0.0001, at); a.gain.linearRampToValueAtTime(gain, at + attack); a.gain.exponentialRampToValueAtTime(0.0004, at + length);
    o.connect(a).connect(outs[layer]); o.start(at); o.stop(at + length + 0.01);
  };
  const hit = (layer, at, length, freq, gain, type = 'bandpass') => {
    const ctx = ctxs[layer], s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), a = ctx.createGain();
    s.buffer = hiss; f.type = type; f.frequency.value = freq; f.Q.value = type === 'bandpass' ? 1.1 : 0.7;
    a.gain.setValueAtTime(gain, at); a.gain.exponentialRampToValueAtTime(0.0004, at + length);
    s.connect(f).connect(a).connect(outs[layer]); s.start(at, (at * 7) % 0.8); s.stop(at + length + 0.01);
  };
  const kick = (layer, at, gain = 0.8, low = 42) => voice(layer, at, low, 0.2, gain, 'sine', 0.002, 3.2);
  const snare = (layer, at, gain = 0.4) => { hit(layer, at, 0.13, 1800, gain); voice(layer, at, 55, 0.08, gain * 0.5, 'triangle', 0.002, 1.6); };
  const hat = (layer, at, gain = 0.12, open = false) => hit(layer, at, open ? 0.16 : 0.04, 7500, gain, 'highpass');
  const tom = (layer, at, note, gain = 0.5) => voice(layer, at, note, 0.28, gain, 'sine', 0.002, 1.8);

  const at = (b) => (b - first * 4) * beat, here = (b) => b >= first * 4 && b < end * 4;
  const leadType = { guitar: 'triangle', synth: 'sawtooth', keys: 'triangle', flute: 'sine', chip: 'square', organ: 'square', whistle: 'sine', brass: 'sawtooth', glow: 'sawtooth', marimba: 'triangle' }[band.lead] ?? 'triangle';
  const leadGain = { sawtooth: 0.09, square: 0.07 }[leadType] ?? 0.2;

  for (const [b, note, beats] of t.melody) {
    if (!here(b)) continue;
    const s = at(b), long = beats * beat * 0.95 + 0.05;
    voice(0, s, note, long, leadGain, leadType, band.lead === 'flute' || band.lead === 'brass' ? 0.04 : 0.005);
    if (band.lead === 'organ' || band.lead === 'whistle') voice(0, s, note + 12, long, leadGain * 0.35, 'sine');
    if (band.lead === 'brass') voice(0, s, note - 12, long, 0.06, 'sawtooth', 0.05);
    if (band.lead === 'glow') { voice(0, s, note, long, leadGain * 0.7, 'sawtooth', 0.02, 1.006); voice(0, s, note - 12, long, 0.05, 'triangle', 0.02); } // two that are never quite in tune
    if (band.lead === 'marimba') voice(0, s, note + 12, 0.16, 0.09, 'sine');
    voice(1, s, note + 12, long * 0.8, leadGain * 0.45, leadType === 'sawtooth' ? 'square' : leadType); // answering line up high
  }

  t.chords.forEach(([bass, ...up], bar) => {
    const b0 = bar * 4;
    if (!here(b0)) return;
    const T = (x) => at(b0 + x);
    // chords
    if (band.chord === 'stab') for (const x of [0.5, 1.5, 2.5, 3.5]) up.forEach((n) => voice(0, T(x), n, beat * 0.35, 0.05, 'triangle'));
    else if (band.chord === 'strum') for (const x of [0, 2]) up.forEach((n, i) => voice(0, T(x) + i * 0.02, n, beat * 1.4, 0.05, 'triangle'));
    else if (band.chord === 'arp') for (let i = 0; i < 8; i++) voice(0, T(i / 2), up[i % up.length] + (i >= 6 ? 12 : 0), beat * 0.45, 0.05, 'triangle');
    else up.forEach((n) => voice(0, T(0), n, beat * 3.8, 0.035, 'sawtooth', 0.25));
    for (const x of [0, 1, 2, 3]) up.forEach((n) => voice(1, T(x + 0.5), n + 12, beat * 0.25, 0.03, 'triangle'));

    // a warm carpet under every venue: the same coast everywhere
    if (band.chord !== 'pad') up.forEach((n) => { voice(0, T(0), n, beat * 3.9, 0.026, 'triangle', 0.3, 1.004); voice(0, T(0), n + 12, beat * 3.9, 0.01, 'sine', 0.5); });

    // bass
    if (band.bass === 'walk') for (const [x, d] of [[0, 0], [1, 7], [2, 12], [3, 7]]) voice(0, T(x), bass + d, beat * 0.8, 0.3, 'triangle');
    else if (band.bass === 'octave') for (let i = 0; i < 8; i++) voice(0, T(i / 2), bass + (i % 2 ? 12 : 0), beat * 0.4, 0.26, 'triangle');
    else if (band.bass === 'funk') for (const [x, d] of [[0, 0], [0.75, 0], [1.5, 12], [2, 0], [2.5, 10], [3.25, 7], [3.5, 12]]) voice(0, T(x), bass + d, beat * 0.3, 0.28, 'sawtooth');
    else if (band.bass === 'oompah') for (const [x, d] of [[0, 0], [1, 7], [2, 0], [3, 7]]) voice(0, T(x), bass + d, beat * 0.5, 0.3, 'triangle');
    else for (let i = 0; i < 8; i++) voice(0, T(i / 2), bass, beat * 0.35, 0.28, 'sawtooth');
    for (let i = 0; i < 16; i++) voice(1, T(i / 4), bass + 12, beat * 0.18, 0.07, 'square'); // driving sixteenths

    // drums
    const d = band.drums;
    if (d === 'light') { kick(0, T(0), 0.55); kick(0, T(2), 0.5); snare(0, T(1), 0.22); snare(0, T(3), 0.22); for (let i = 0; i < 8; i++) hat(0, T(i / 2), 0.07); }
    else if (d === 'pop') { kick(0, T(0)); kick(0, T(2)); kick(0, T(2.5), 0.5); snare(0, T(1)); snare(0, T(3)); for (let i = 0; i < 8; i++) hat(0, T(i / 2), 0.1); }
    else if (d === 'shuffle') { kick(0, T(0)); kick(0, T(2)); snare(0, T(1), 0.3); snare(0, T(3), 0.3); for (const x of [0, 0.66, 1, 1.66, 2, 2.66, 3, 3.66]) hat(0, T(x), 0.09); }
    else if (d === 'electro') { for (const x of [0, 1, 2, 3]) kick(0, T(x), 0.75); snare(0, T(1), 0.35); snare(0, T(3), 0.35); for (let i = 0; i < 16; i++) hat(0, T(i / 4), i % 2 ? 0.05 : 0.09); }
    else if (d === 'swing') { kick(0, T(0), 0.6); kick(0, T(2), 0.5); snare(0, T(1), 0.25); snare(0, T(3), 0.25); for (const x of [0, 0.66, 1, 1.66, 2, 2.66, 3, 3.66]) hat(0, T(x), 0.1); }
    else if (d === 'disco') { for (const x of [0, 1, 2, 3]) kick(0, T(x), 0.75); snare(0, T(1)); snare(0, T(3)); for (let i = 0; i < 8; i++) hat(0, T(i / 2), 0.08, i % 2 === 1); }
    else if (d === 'hop') { kick(0, T(0), 0.85); kick(0, T(1.75), 0.6); kick(0, T(2.5), 0.7); snare(0, T(1), 0.4); snare(0, T(3), 0.4); for (let i = 0; i < 8; i++) hat(0, T(i / 2), 0.08); }
    else if (d === 'neon') { kick(0, T(0), 0.8); kick(0, T(1.5), 0.45); kick(0, T(2), 0.8); for (const x of [1, 3]) { snare(0, T(x), 0.36); hit(0, T(x), 0.24, 1300, 0.16); } for (let i = 0; i < 8; i++) hat(0, T(i / 2), i % 2 ? 0.11 : 0.06); if (bar % 4 === 3) [2.5, 3, 3.25, 3.5].forEach((x, i) => tom(0, T(x), 52 - i * 4, 0.32)); }
    else if (d === 'march') { kick(0, T(0), 0.6, 38); kick(0, T(2), 0.55, 38); snare(0, T(1), 0.2); snare(0, T(3), 0.2); for (let i = 0; i < 8; i++) hat(0, T(i / 2), 0.05); }
    else if (d === 'big') { kick(0, T(0), 1, 36); kick(0, T(0.75), 0.7, 36); kick(0, T(2), 0.9, 36); kick(0, T(2.5), 0.6, 36); snare(0, T(1), 0.5); snare(0, T(3), 0.5); tom(0, T(3.5), 45, 0.45); tom(0, T(3.75), 41, 0.45); for (let i = 0; i < 8; i++) hat(0, T(i / 2), 0.06); }
    else if (d === 'epic') { kick(0, T(0), 0.95, 34); kick(0, T(2), 0.85, 34); tom(0, T(1), 43, 0.5); tom(0, T(2.5), 40, 0.5); tom(0, T(3), 38, 0.55); tom(0, T(3.5), 36, 0.6); for (const x of [0, 2]) hit(0, T(x), 0.9, 3000, 0.12, 'highpass'); }
    // drama: double kick, busy hats, a fill at the end of every other bar
    for (const x of [0.5, 1.5, 2.75, 3.5]) kick(1, T(x), 0.45, d === 'big' || d === 'epic' ? 36 : 42);
    for (let i = 0; i < 16; i++) hat(1, T(i / 4), 0.06);
    if (bar % 2 === 1) [3, 3.25, 3.5, 3.75].forEach((x, i) => tom(1, T(x), 50 - i * 3, 0.4));
    if (d === 'big' || d === 'epic') for (const x of [1, 3]) snare(1, T(x), 0.3);
  });

  return Promise.all(ctxs.map((c) => c.startRendering())).then((bufs) => {
    const a = bufs[0].getChannelData(0), b = bufs[1].getChannelData(0), both = new Float32Array(a.length);
    for (let i = 0; i < a.length; i++) both[i] = a[i] * 0.8 + b[i];
    return [a, both];
  });
}
