// Turn order, scoring and phases. Pure: `game` is plain JSON; every function mutates it in place.
import { ALL_COURSES, COURSES, heightAt, surfaceAt } from './course.js';
import { far, shotParts, yards } from './units.js';
import { CONTESTS, contestOf, contestPlaces, contestResult, contestWords } from './golf-games.js';
import { CLUBS, launch, suggestAim, suggestClub } from './physics.js';
import { add, most, got, percent, tallies } from './tally.js';

export const MAX_PLAYERS = 8;
/** One for everybody, in the order people join. Picked to stay apart for colour-blind eyes too; white text reads on all. */
export const COLORS = ['#e8432e', '#2878e0', '#e39a00', '#780078', '#28a078', '#6b3f1d', '#28a0c8', '#5000c8'];
// Anybody may also pick one of these. The eight above are handed out first: they stay apart for colour-blind eyes too.
export const ALL_COLORS = [...COLORS, '#ff5fa8', '#c4ab00', '#6cb51f', '#14562b', '#ff8a72', '#7a1430', '#a88be8', '#b3936a', '#8792a0', '#23262f'];
export const COLOR_NAMES = ['Red', 'Blue', 'Orange', 'Purple', 'Teal', 'Brown', 'Sky', 'Violet', 'Pink', 'Yellow', 'Lime', 'Forest', 'Coral', 'Maroon', 'Lilac', 'Tan', 'Gray', 'Black'];
const MAX_WIND = 7;
const OVER_PAR_LIMIT = 5, SHORT_LIMIT = 3; // the short game picks up sooner
// Kept outside the game so it stays plain JSON; a restored game falls back to Math.random.
const randoms = new WeakMap();

/** The short game ('one'): a single par 3 from any course, another one every time. */
const SHORT = Object.entries(COURSES).flatMap(([course, holes]) => holes.flatMap((h, hole) => (h.par === 3 && !h.mini ? [{ course, hole }] : [])));
/** The courses a surprise is drawn from. */
export const ROUNDS = ['lake', 'adventure', 'canyon', 'snow', 'night', 'keys', 'ocean'];
const randomOf = (game) => randoms.get(game) ?? Math.random;
function pickShort(game) {
  const list = SHORT.filter((s) => s.course !== game.short?.course);
  game.short = list[Math.floor(randomOf(game)() * list.length)] ?? SHORT[0];
}
const shortHole = (game) => COURSES[game.short?.course]?.[game.short.hole] ?? COURSES.lake[0];

/** The holes of this round. */
export const courseOf = (game) => (game.course === 'one' ? [shortHole(game)] : Object.hasOwn(ALL_COURSES, game.course ?? '') ? ALL_COURSES[game.course] : COURSES.lake);
export const holeOf = (game) => courseOf(game)[game.holeIndex];
/** Where a ball is picked up: the most strokes one hole can cost. */
export const mostStrokes = (game, i = game.holeIndex) => courseOf(game)[i].par + (game.course === 'one' || game.course === 'mini' ? SHORT_LIMIT : OVER_PAR_LIMIT);
const byId = (game, id) => game.players.find((p) => p.id === id);
const playable = (p) => Boolean(p && p.connected && !p.done);
const distance = (hole, p) => Math.hypot(p.pos.x - hole.cup.x, p.pos.z - hole.cup.z);

function teePos(hole) {
  return { x: hole.tee.x, y: heightAt(hole, hole.tee.x, hole.tee.z), z: hole.tee.z };
}

function suggest(hole, p, wind) {
  p.club = hole.only ?? suggestClub(hole, p.pos, wind);
  p.aim = suggestAim(hole, p.pos);
}

function toTee(hole, p) {
  p.pos = teePos(hole);
  p.strokes = 0;
  p.done = false;
  suggest(hole, p);
}

// Extra fields such as avatar are kept; the game fields are always ours.
function newPlayer(raw, hole) {
  const p = { ...raw, scores: [], tally: {}, connected: true };
  toTee(hole, p);
  return p;
}

export function createGame(players = [], { random } = {}) {
  const game = {
    phase: 'lobby', holeIndex: 0, turn: 0, wind: { x: 0, z: 0 }, message: '',
    players: players.slice(0, MAX_PLAYERS).map((p) => newPlayer(p, COURSES.lake[0])),
  };
  if (random) randoms.set(game, random);
  return game;
}

/** Whose turn it is, or null when nobody is playing. May be disconnected if everybody left. */
export function currentPlayer(game) {
  return ['ready', 'flight', 'result'].includes(game.phase) ? game.players[game.turn] ?? null : null;
}

// ---------- turns ----------

/** Index of the next player: anyone yet to tee off, then the farthest from the cup. -1 if none. */
function nextTurn(game) {
  const hole = holeOf(game);
  if (contestOf(game)) { // everybody hits once, then everybody hits again
    const left = game.players.filter(playable), least = Math.min(...left.map((p) => p.strokes));
    return left.length ? game.players.indexOf(left.find((p) => p.strokes === least)) : -1;
  }
  let best = -1;
  for (let i = 0; i < game.players.length; i++) {
    const p = game.players[i];
    if (!playable(p)) continue;
    if (p.strokes === 0) return i;
    if (best < 0 || distance(hole, p) > distance(hole, game.players[best])) best = i;
  }
  return best;
}

/** Who certainly plays next while the ball of somebody else is on its way: the next one to tee off, or null. */
export function teesNext(game) {
  const now = currentPlayer(game);
  if (now && game.phase !== 'result' && contestOf(game)) {
    const mine = now.strokes + (game.phase === 'ready' ? 1 : 0), rest = game.players.filter((p) => p !== now && playable(p));
    return rest.filter((p) => p.strokes < mine).sort((a, b) => a.strokes - b.strokes)[0] ?? (mine < game.shots ? null : rest[0] ?? null);
  }
  return now && game.phase !== 'result' ? game.players.find((p) => p !== now && playable(p) && p.strokes === 0) ?? null : null;
}

/** Give the turn to the right player, or end the hole. With nobody connected, just wait. */
function pickTurn(game) {
  const i = nextTurn(game);
  if (i >= 0) {
    game.turn = i;
    suggest(holeOf(game), game.players[i], game.wind);
  } else if (game.players.some((p) => p.connected)) {
    endHole(game);
  }
}

/** Re-pick only if the current player can no longer play. */
function settle(game) {
  if (game.phase !== 'ready' && game.phase !== 'result') return;
  if (!playable(game.players[game.turn])) pickTurn(game);
}

/** The shots of a quick game; a round of golf has none. */
function fresh(game, p) {
  delete p.mark;
  if (contestOf(game)) p.tries = []; else delete p.tries;
}

function startHole(game, index) {
  game.holeIndex = index;
  const hole = holeOf(game);
  for (const p of game.players) { toTee(hole, p); fresh(game, p); }
  const random = randomOf(game);
  const [calm, strong] = hole.wind ?? [0, MAX_WIND];
  const speed = calm + random() * (strong - calm), angle = random() * Math.PI * 2;
  game.wind = { x: Math.sin(angle) * speed, z: -Math.cos(angle) * speed };
  game.phase = 'ready';
  game.turn = 0;
  const kind = contestOf(game);
  game.message = kind ? `${CONTESTS[kind].name}: ${game.shots} shots each` : `Hole ${index + 1}: ${hole.name}, par ${hole.par}`;
  pickTurn(game);
}

function endHole(game) {
  for (const p of game.players) {
    // Someone who left before finishing has no score for this hole.
    if (p.scores.length <= game.holeIndex) p.scores[game.holeIndex] = p.done ? p.strokes : null;
    p.done = true;
  }
  game.phase = 'holeOver';
}

function newGame(game) {
  for (const p of game.players) { p.scores = []; p.tally = {}; }
  const kind = contestOf(game);
  if (kind) game.shots = CONTESTS[kind].shots(game.players.filter((p) => p.connected).length); else delete game.shots;
  if (game.course === 'one') pickShort(game);
  startHole(game, 0);
}

export function startGame(game, course = 'lake') {
  if (game.phase === 'lobby' && game.players.some((p) => p.connected)) {
    if (course === 'any') { // another one than last time
      const list = ROUNDS.filter((c) => c !== game.lastCourse);
      course = list[Math.floor(randomOf(game)() * list.length)] ?? 'lake';
    }
    if (course !== 'one') game.lastCourse = course;
    game.course = course;
    newGame(game);
  }
  return game;
}

/** Back to the lobby at any moment. Scores are dropped, and so are players who have left. */
export function endGame(game) {
  if (game.phase === 'lobby') return;
  const present = game.players.filter((p) => p.connected);
  if (present.length) game.players = present;
  Object.assign(game, { phase: 'lobby', course: 'lake', holeIndex: 0, turn: 0, wind: { x: 0, z: 0 }, message: '' });
  delete game.shots;
  for (const p of game.players) {
    p.scores = [];
    fresh(game, p);
    toTee(holeOf(game), p);
  }
}

// ---------- people coming and going ----------

/** Full house: somebody who has left makes room for a friend at the door. False when everybody is here. */
export function freeSeat(game) {
  const active = currentPlayer(game), i = game.players.findIndex((p) => !p.connected && !(p === active && game.phase !== 'ready'));
  if (i < 0) return false;
  game.players.splice(i, 1);
  if (i === game.turn && active) pickTurn(game);
  else { if (i < game.turn) game.turn--; settle(game); }
  return true;
}

/** Adds a player, or reconnects one with the same id. Returns the player, or null when full. */
export function addPlayer(game, raw) {
  const existing = byId(game, raw.id);
  if (existing) {
    const { pos, strokes, scores, tally, done, club, aim, connected, tries, mark, ...details } = raw;
    Object.assign(existing, details);
    setConnected(game, raw.id, true);
    return existing;
  }
  if (game.players.length >= MAX_PLAYERS && !freeSeat(game)) return null;
  const p = newPlayer(raw, holeOf(game));
  fresh(game, p);
  const inPlay = ['ready', 'flight', 'result'].includes(game.phase);
  const missed = game.phase === 'lobby' ? 0 : game.holeIndex + (inPlay ? 0 : 1);
  p.scores = Array(missed).fill(null);
  if (!inPlay && game.phase !== 'lobby') p.done = true;
  game.players.push(p);
  settle(game);
  return p;
}

export function setConnected(game, id, connected) {
  const p = byId(game, id);
  if (!p) return;
  p.connected = Boolean(connected);
  settle(game);
}

// ---------- playing ----------

const canAdjust = (game, id) =>
  (game.phase === 'ready' || game.phase === 'result') && currentPlayer(game)?.id === id;

export function setClub(game, id, club) {
  if (!holeOf(game).mini && !holeOf(game).only && canAdjust(game, id) && Object.hasOwn(CLUBS, club)) currentPlayer(game).club = club;
}

export function nudgeAim(game, id, delta) {
  if (canAdjust(game, id) && Number.isFinite(delta)) currentPlayer(game).aim += delta;
}

export function applySwing(game, id, { power, faceDeg }) {
  const p = currentPlayer(game);
  if (game.phase !== 'ready' || p?.id !== id || !playable(p)) return null;
  p.strokes++;
  if (p.club === 'putter') add(p, 'putts');
  game.phase = 'flight';
  game.message = '';
  return launch({
    hole: holeOf(game), pos: p.pos, club: p.club, power, faceDeg, aim: p.aim, wind: game.wind });
}

function scoreName(strokes, par) {
  if (strokes === 1) return 'Hole in one!';
  const names = { '-3': 'Albatross!', '-2': 'Eagle!', '-1': 'Birdie!', 0: 'Par', 1: 'Bogey', 2: 'Double bogey' };
  const over = strokes - par;
  return names[over] ?? `In the hole, ${over > 0 ? '+' : ''}${over}`;
}

function restMessage(hole, p, went) {
  const left = distance(hole, p);
  const words = p.club === 'putter' ? `${far(left)} to go` : shotParts(went, left).join(', ');
  const where = { green: 'On the green!', bunker: 'In the bunker', rough: 'In the rough', fairway: 'On the fairway' };
  return `${where[surfaceAt(hole, p.pos.x, p.pos.z)] ?? 'Safe'}. ${words}`.replace('!.', '!');
}

/** What this shot adds to the table at the end. */
function count(hole, p, ball) {
  if (p.strokes === 1 && !hole.mini) add(p, 'tees');
  if (ball.mode === 'water' || ball.mode === 'out') return add(p, ball.mode === 'water' ? 'water' : 'out');
  const holed = ball.mode === 'holed', at = holed ? hole.cup : ball;
  if (p.club !== 'putter') most(p, 'far', Math.round(Math.hypot(at.x - p.pos.x, at.z - p.pos.z)));
  if (holed) { if (p.strokes === 1) { add(p, 'aces'); add(p, 'good'); } if (p.strokes < hole.par) add(p, 'birdies'); else if (p.strokes === hole.par) add(p, 'pars'); }
  else { const where = surfaceAt(hole, ball.x, ball.z); if (where === 'bunker') add(p, 'sand'); if (p.strokes === 1 && (where === 'fairway' || where === 'green')) add(p, 'good'); }
}
export const golfStats = (players) => tallies(players, [['Holes in one', 'aces'], ['Under par', 'birdies'], ['Pars', 'pars'], ['Fairways hit', (p) => percent(got(p, 'good'), got(p, 'tees'))], ['Longest shot', (p) => (got(p, 'far') ? `${yards(got(p, 'far'))} yd` : '')], ['Putts', 'putts'], ['Bunkers', 'sand'], ['In the water', 'water'], ['Out of bounds', 'out']]);

/** A shot of a quick game: back to the tee, with its distance written down. */
function finishTry(game, hole, p, ball) {
  const kind = contestOf(game), lost = ball.mode === 'water' || ball.mode === 'out', at = ball.mode === 'holed' ? hole.cup : ball, before = p.tries ?? [];
  const went = Math.hypot(at.x - p.pos.x, at.z - p.pos.z), metres = lost ? null : Math.round((kind === 'drive' ? went : distance(hole, { pos: at })) * 100) / 100;
  if (!lost && kind === 'pin') most(p, 'far', Math.round(went)); // for a drive it is the result itself
  if (kind === 'pin' && metres === 0) add(p, 'aces');
  game.message = contestWords(kind, { p, before, others: game.players.filter((q) => q !== p), metres, went, mode: ball.mode });
  p.tries = [...before, metres];
  if (metres != null && before.every((m) => m == null || (CONTESTS[kind].low ? metres < m : metres > m))) p.mark = { x: at.x, y: heightAt(hole, at.x, at.z), z: at.z }; // their best ball stays there
  p.pos = teePos(hole);
  p.done = p.tries.length >= game.shots;
  game.phase = 'result';
  pickTurn(game);
}

export function finishShot(game, ball) {
  if (game.phase !== 'flight') return;
  const hole = holeOf(game), p = game.players[game.turn], limit = mostStrokes(game);
  if (contestOf(game)) return finishTry(game, hole, p, ball);
  count(hole, p, ball);
  if (ball.mode === 'holed') {
    p.done = true;
    p.pos = { x: hole.cup.x, y: heightAt(hole, hole.cup.x, hole.cup.z), z: hole.cup.z };
    game.message = scoreName(p.strokes, hole.par);
  } else if (ball.mode === 'water' || ball.mode === 'out') {
    p.strokes++;
    game.message = ball.mode === 'water' ? 'In the water, +1' : 'Out of bounds, +1';
    if (hole.drop && p.strokes >= 4) { // two splashes are enough
      p.pos = { x: hole.drop.x, y: heightAt(hole, hole.drop.x, hole.drop.z), z: hole.drop.z };
      game.message = 'In the water, +1. Next one from the island!';
    }
  } else {
    const went = Math.hypot(ball.x - p.pos.x, ball.z - p.pos.z);
    p.pos = { x: ball.x, y: heightAt(hole, ball.x, ball.z), z: ball.z };
    game.message = restMessage(hole, p, went);
  }
  if (!p.done && p.strokes >= limit) {
    p.strokes = limit;
    p.done = true;
    game.message = `${limit} shots is the limit. On to the next!`;
  }
  game.phase = 'result';
  pickTurn(game);
}

/** Who finished where in a quick game, or null in a round of golf. */
export const quickPlaces = (game, players = game.players) => (contestOf(game) ? contestPlaces(contestOf(game), players) : null);

function winnerMessage(game) {
  if (contestOf(game)) return contestResult(contestOf(game), game.players.filter((p) => p.tries?.length));
  const total = (p) => p.scores.reduce((sum, s) => sum + s, 0);
  const full = game.players.filter((p) => courseOf(game).every((_, i) => p.scores[i] != null));
  if (!full.length) return 'Good game!';
  const best = Math.min(...full.map(total));
  const winners = full.filter((p) => total(p) === best).map((p) => p.name);
  if (game.players.length === 1) return `Round complete: ${best} strokes`;
  return winners.length === 1 ? `${winners[0]} wins with ${best}!` : `${winners.join(' and ')} tie on ${best}!`;
}

export function advance(game) {
  if (game.phase === 'result') {
    game.phase = 'ready';
    game.message = '';
    settle(game);
  } else if (game.phase === 'holeOver') {
    if (game.holeIndex + 1 < courseOf(game).length) startHole(game, game.holeIndex + 1);
    else {
      game.phase = 'gameOver';
      game.message = winnerMessage(game);
    }
  } else if (game.phase === 'gameOver') {
    newGame(game);
  }
}
