// Tournament night: three to five sports, points for every finish, a podium at the end. Pure: no DOM.
// A tour is plain JSON, so it survives a refresh of the big screen and can be sent to watching ones.
import { sportById } from './catalog.js';

export const MIN_SPORTS = 3;
export const MAX_SPORTS = 5;
const POINTS = [3, 2, 1];

/** The leader's list of sports: known ones, once each, five at most. */
export function cleanTour(raw) {
  if (!Array.isArray(raw)) return null;
  return [...new Set(raw.slice(0, 40).filter((id) => typeof id === 'string' && sportById(id)))].slice(0, MAX_SPORTS);
}
export const isReady = (list) => Array.isArray(list) && list.length >= MIN_SPORTS && list.length <= MAX_SPORTS;

/** The mode that lets everybody compete. A sport may say so itself with `tour` in the catalog: an id, or {players: id}. */
export function tourMode(sport, players) {
  const has = (id) => sport.modes.some((m) => m.id === id), wish = typeof sport.tour === 'object' ? sport.tour?.[players] : sport.tour;
  const order = players > 2 ? ['doubles', 'derby', 'quick', 'versus'] : players === 2 ? ['versus', 'derby', 'quick'] : ['normal', 'derby', 'quick'];
  return [wish, ...order].find((id) => typeof id === 'string' && has(id)) ?? sport.modes[0]?.id ?? null;
}

const number = (text) => { const n = parseFloat(String(text).replace(/^[^\d-]*/, '')); return Number.isFinite(n) ? n : -Infinity; };
/**
 * Who finished where, from what a sport shows at the end: [[ids that came first], [second], ...].
 * A sport can hand over `places` itself; otherwise rows are matched by name (a team's row names everybody in it).
 */
export function placesFrom(result, seats) {
  const ids = seats.map((s) => s.id);
  if (Array.isArray(result?.places)) return result.places.map((g) => [].concat(g).filter((id) => ids.includes(id))).filter((g) => g.length);
  const left = [...seats], groups = [];
  const rows = (result?.rows ?? []).map((row, i) => ({ row, i, score: number(row.text), team: [] }));
  for (const r of rows) { // exact names first, so "Al" is not found in "Al & Bo" while Al has a row of his own
    const k = left.findIndex((s) => s.name === r.row.name);
    if (k >= 0) r.team.push(...left.splice(k, 1));
  }
  for (const r of rows) for (const s of [...left]) if (String(r.row.name).split(/\s*(?:&|,|\+| and )\s*/).includes(s.name)) { r.team.push(s); left.splice(left.indexOf(s), 1); }
  rows.sort((a, b) => Boolean(b.row.winner) - Boolean(a.row.winner) || b.score - a.score || a.i - b.i);
  let before = null;
  for (const r of rows) {
    if (!r.team.length) continue;
    const members = r.team.map((s) => s.id);
    if (before && Boolean(before.row.winner) === Boolean(r.row.winner) && (r.row.winner || before.row.text === r.row.text)) groups.at(-1).push(...members);
    else groups.push(members);
    before = r;
  }
  return groups;
}

/** Golf: fewest strokes first; whoever missed a hole comes after those who played them all. */
export function golfPlaces(players, holes) {
  const list = players.map((p) => ({ id: p.id, missed: Array.from({ length: holes }, (_, i) => p.scores[i]).filter((s) => s == null).length, total: p.scores.reduce((sum, s) => sum + (s ?? 0), 0) }))
    .filter((p) => p.missed < holes).sort((a, b) => a.missed - b.missed || a.total - b.total);
  const groups = [];
  list.forEach((p, i) => { if (i && list[i - 1].missed === p.missed && list[i - 1].total === p.total) groups.at(-1).push(p.id); else groups.push([p.id]); });
  return groups;
}

export function createTour({ sports, players, n = 1 }) {
  return {
    n, sports: cleanTour(sports), index: 0, stage: 'play', solo: players.length === 1,
    players: players.map((p) => ({ id: p.id, name: p.name, color: p.color, avatar: p.avatar, points: [] })),
    lines: [], // solo: what was scored in each sport, and the session's best
  };
}

/** Somebody who joined during the evening starts at zero. */
export function joinTour(tour, players) {
  for (const p of players) {
    const known = tour.players.find((q) => q.id === p.id);
    if (known) Object.assign(known, { name: p.name, color: p.color, avatar: p.avatar });
    else if (tour.players.length < 8) tour.players.push({ id: p.id, name: p.name, color: p.color, avatar: p.avatar, points: Array(tour.index).fill(0) });
  }
  if (tour.players.length > 1) tour.solo = false;
}

/** Points for the sport just played. Ties share the higher points: two winners get 3 each and the next gets 1. */
export function scoreTour(tour, groups, line = null) {
  if (tour.stage !== 'play') return;
  const earned = new Map();
  let place = 0;
  for (const group of groups) {
    for (const id of group) if (!earned.has(id)) earned.set(id, POINTS[place] ?? 0);
    place += group.length;
  }
  for (const p of tour.players) p.points[tour.index] = earned.get(p.id) ?? 0;
  tour.lines[tour.index] = line;
  tour.stage = tour.index + 1 < tour.sports.length ? 'standings' : 'trophy';
}
export function nextSport(tour) {
  if (tour.stage !== 'standings') return null;
  tour.index++;
  tour.stage = 'play';
  return tour.sports[tour.index];
}

/** Everybody from first to last: {id, name, color, points, last, place}. Equal points share a place. */
export function standings(tour) {
  const list = tour.players.map((p) => ({ id: p.id, name: p.name, color: p.color, avatar: p.avatar, points: p.points.reduce((a, b) => a + (b ?? 0), 0), last: p.points.at(-1) ?? 0 }));
  list.sort((a, b) => b.points - a.points); // stable: earlier players stay ahead in a tie
  return list.map((p) => ({ ...p, place: 1 + list.filter((q) => q.points > p.points).length }));
}

// ---------- the best score of the session, for each sport ----------
/** Golf counts strokes, so there less is more. Returns {text, best, isNew}. */
export function keepBest(bests, sport, name, text, lowWins = false) {
  const value = number(text), old = Object.hasOwn(bests, sport) ? bests[sport] : null;
  const isNew = Number.isFinite(value) && (!old || (lowWins ? value < old.value : value > old.value));
  if (isNew) bests[sport] = { value, text, name };
  return { text, best: bests[sport] ?? null, isNew };
}
