// Sitting out: a player stays in the room and keeps their place, but does not play.
import * as rules from './rules.js';

export const NOBODY_PLAYING = 'Everyone is sitting out. Someone has to join before a game can start.';

export const activePlayers = (players) => players.filter((p) => !p.sitOut);
export const nobodyPlaying = (players) => players.length > 0 && !players.some((p) => !p.sitOut && p.connected !== false);

/** Connected players who want to play. A stray disconnected seat must keep its old behaviour unless it sits out. */
export function rosterFor(players, phones) {
  return players.filter((p) => phones.has(p.id) && !p.sitOut).slice(0, rules.MAX_PLAYERS);
}

/** Golf shares its player list with the room. While a golf rule runs, sitting-out players look
 *  disconnected to the unchanged golf rules; afterwards everyone keeps their real connection. */
export function golfStep(game, fn) {
  const saved = [];
  for (const p of game.players) {
    if (p.golfOut && p.connected) { saved.push(p); p.connected = false; }
  }
  try { return fn(); }
  finally { for (const p of saved) p.connected = true; }
}

function resetGolf(game) {
  for (const p of game.players) {
    delete p.golfOut;
    if (p.sitOut) p.golfOut = 'start';
  }
}

export function startGolfRound(game, course) {
  if (game.phase === 'lobby' && game.players.some((p) => p.sitOut)) {
    if (nobodyPlaying(game.players)) return game;
    resetGolf(game);
    golfStep(game, () => rules.startGame(game, course));
    if (game.phase === 'lobby') for (const p of game.players) delete p.golfOut;
    return game;
  }
  if (game.phase === 'lobby') for (const p of game.players) delete p.golfOut;
  return rules.startGame(game, course);
}

export function golfConnect(game, id, connected) {
  const p = game.players.find((q) => q.id === id);
  if (!p || !game.players.some((q) => q.golfOut)) return rules.setConnected(game, id, connected);
  if (p.golfOut) { p.connected = Boolean(connected); return; }
  return golfStep(game, () => rules.setConnected(game, id, connected));
}

export function golfSitOut(game, id) {
  const p = game.players.find((q) => q.id === id);
  if (!p || game.phase === 'lobby' || game.phase === 'gameOver' || p.golfOut) return;
  p.golfOut = 'mid';
  golfStep(game, () => rules.setConnected(game, id, false));
}

export function golfAdd(game, raw) {
  const known = game.players.some((p) => p.id === raw.id), added = rules.addPlayer(game, raw);
  // Somebody new gets the most strokes a hole can cost for each one they missed, so that joining late never wins.
  if (added && !known && game.phase !== 'lobby') added.scores = added.scores.map((s, i) => s ?? rules.mostStrokes(game, i));
  golfSettle(game);
  return added;
}

/** If adding somebody gave the turn to a player who sits out, pass it on. */
export function golfSettle(game) {
  if (game.phase === 'lobby' || !game.players.some((p) => p.golfOut)) return;
  const p = rules.currentPlayer(game);
  if (p?.golfOut) golfStep(game, () => rules.setConnected(game, p.id, false));
}

export function endGolfRound(game) {
  if (game.phase === 'lobby') return rules.endGame(game);
  const result = rules.endGame(game);
  for (const p of game.players) delete p.golfOut;
  return result;
}

export function golfAdvance(game) {
  if (game.phase === 'gameOver') {
    resetGolf(game);
    return golfStep(game, () => rules.advance(game));
  }
  return golfStep(game, () => rules.advance(game));
}
