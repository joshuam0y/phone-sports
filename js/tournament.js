// Tournament night: three to five sports, points for every finish, a podium at the end. Pure: no DOM.
// A tour is plain JSON, so it survives a refresh of the big screen and can be sent to watching ones.
import { cleanAvatar } from './avatar.js';
import { crowdMode, sportById } from './catalog.js';

export const MIN_SPORTS = 3;
export const MAX_SPORTS = 5;
/** Points for first, second...: 3, 2, 1, or with five and more something for everybody. Fixed when a tour starts. */
export const prizesFor = (n) => (n > 4 ? Array.from({ length: Math.min(n, 8) }, (_, i) => Math.min(n, 8) - i) : [3, 2, 1]);

/** The leader's list of sports: known ones, once each, five at most. */
export function cleanTour(raw) {
  if (!Array.isArray(raw)) return null;
  return [...new Set(raw.slice(0, 40).filter((id) => typeof id === 'string' && sportById(id)))].slice(0, MAX_SPORTS);
}
export const isReady = (list) => Array.isArray(list) && list.length >= MIN_SPORTS && list.length <= MAX_SPORTS;

/** The mode that lets everybody compete. A sport may say so itself with `tour` in the catalog: an id, or {players: id}.
 * liked: what the leader chose last, for sports where every mode is open to all (the golf courses). */
export function tourMode(sport, players, liked = null) {
  const has = (id) => sport.modes.some((m) => m.id === id), wish = typeof sport.tour === 'object' ? sport.tour?.[Math.min(players, 4)] : sport.tour;
  const order = players > 2 ? ['doubles', 'derby', 'quick', 'versus'] : players === 2 ? ['versus', 'derby', 'quick'] : ['normal', 'derby', 'quick'];
  return [wish, crowdMode(sport, players), ...order, liked].find((id) => typeof id === 'string' && has(id)) ?? sport.modes[0]?.id ?? null;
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
  // Where the winner has the lowest number (darts from 301), fewer is better for everybody.
  const top = rows.find((r) => r.row.winner)?.score, low = result?.lowWins === true || (Number.isFinite(top) && rows.some((r) => r.score > top) && !rows.some((r) => r.score < top));
  rows.sort((a, b) => Boolean(b.row.winner) - Boolean(a.row.winner) || (low ? a.score - b.score : b.score - a.score) || a.i - b.i);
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

/** total: how many games, when they are only chosen on the way (a group vote before every round). */
export function createTour({ sports, players, n = 1, total = 0 }) {
  return {
    ...(total && { total }),
    n, sports: cleanTour(sports), index: 0, stage: 'play', solo: players.length === 1, prizes: prizesFor(players.length),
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

/** Whoever is alone in last place and at least this far behind the leader gets a little help: one extra point for finishing the next game. */
export const HELP_FROM = 3;
export function helpFor(tour) {
  if (tour.solo || tour.stage === 'trophy' || !tour.help) return null;
  const list = standings(tour), last = list.at(-1);
  return list.length > 1 && last.points < list.at(-2).points && list[0].points - last.points >= HELP_FROM ? last.id : null;
}

/** Points for the sport just played. Ties share the higher points: two winners get 3 each and the next gets 1. */
export function scoreTour(tour, groups, line = null) {
  if (tour.stage !== 'play') return;
  const earned = new Map(), helped = helpFor(tour);
  let place = 0;
  const prizes = tour.prizes ?? prizesFor(0);
  for (const group of groups) {
    for (const id of group) if (!earned.has(id)) earned.set(id, prizes[place] ?? 0);
    place += group.length;
  }
  if (earned.has(helped)) earned.set(helped, earned.get(helped) + 1);
  for (const p of tour.players) p.points[tour.index] = earned.get(p.id) ?? 0;
  tour.lines[tour.index] = line;
  tour.stage = tour.index + 1 < (tour.total ?? tour.sports.length) ? 'standings' : 'trophy';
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

// ---------- what every screen and phone may know about it ----------
const nameOf = (id) => sportById(id)?.name.toLowerCase() ?? '';

/** The award on the big screen right now, before the trophy: {i, of, name, color, avatar, title, words, sport}, or null. */
function awardView(tour) {
  const a = tour.stage === 'trophy' ? tour.awards?.[tour.award] : null;
  return a ? { i: tour.award, of: tour.awards.length, name: a.name, color: a.color, avatar: a.avatar, title: a.title, words: a.words, sport: a.sport } : null;
}

/** aliasOf turns a real id into a public one. draft: the leader is still choosing. */
export function tourView(tour, draft, aliasOf) {
  if (draft) return { stage: 'plan', sports: draft, index: 0, solo: false, list: [], lines: [] };
  if (!tour) return null;
  const done = tour.stage === 'play' ? tour.index : tour.index + 1;
  return {
    stage: tour.stage, sports: tour.sports, index: tour.index, solo: tour.solo,
    list: standings(tour).map((p, i) => ({ id: aliasOf(p.id) ?? `t${i}`, name: p.name, color: p.color, avatar: p.avatar, total: p.points, place: p.place, points: tour.players.find((q) => q.id === p.id).points.slice(0, done) })),
    lines: tour.lines.slice(0, done), total: tour.total ?? tour.sports.length, award: awardView(tour), help: tour.players.find((p) => p.id === helpFor(tour))?.name ?? '',
  };
}

/** The same, received from another computer. */
export function cleanView(raw) {
  if (!raw || typeof raw !== 'object' || !['plan', 'play', 'standings', 'trophy'].includes(raw.stage)) return null;
  const whole = (v, max) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : 0);
  const words = (v) => (typeof v === 'string' ? v.slice(0, 60) : '');
  const color = (v) => (/^#[0-9a-f]{3,8}$/i.test(v) ? v : '#1f7a3b');
  const list = (v, most) => (Array.isArray(v) ? v.slice(0, most) : []);
  return {
    stage: raw.stage, sports: cleanTour(raw.sports) ?? [], index: whole(raw.index, MAX_SPORTS - 1), solo: raw.solo === true,
    list: list(raw.list, 8).filter((p) => p && typeof p === 'object').map((p) => ({
      id: /^[pt]\d$/.test(p.id) ? p.id : 'gone', name: words(p.name), color: color(p.color), avatar: cleanAvatar(p.avatar),
      total: whole(p.total, 9 * MAX_SPORTS), place: whole(p.place, 8), points: list(p.points, MAX_SPORTS).map((v) => whole(v, 9)),
    })),
    lines: list(raw.lines, MAX_SPORTS).map((l) => (l && typeof l === 'object' ? { text: words(l.text), isNew: l.isNew === true, best: l.best && typeof l.best === 'object' ? { text: words(l.best.text) } : null } : null)),
    help: words(raw.help),
    total: whole(raw.total, MAX_SPORTS) || (cleanTour(raw.sports) ?? []).length,
    award: raw.award && typeof raw.award === 'object' && raw.stage === 'trophy' ? { i: whole(raw.award.i, 7), of: whole(raw.award.of, 8), name: words(raw.award.name), color: color(raw.award.color), avatar: cleanAvatar(raw.award.avatar), title: words(raw.award.title), words: words(raw.award.words), sport: sportById(raw.award.sport)?.id ?? null } : null,
  };
}

/** The one big button of the lobby, the same on the big screen and on the leader's phone. */
export function actionFor(view, sportId) {
  if (!view) return { label: `Play ${nameOf(sportId)}`, ready: true };
  switch (view.stage) {
    case 'plan': return { label: isReady(view.sports) ? 'Start the tournament' : `Pick ${MIN_SPORTS - view.sports.length} more`, ready: isReady(view.sports) };
    case 'play': return { label: view.sports[view.index] ? `Play ${nameOf(view.sports[view.index])}` : 'Vote for the first game', ready: true };
    case 'standings': return { label: view.sports[view.index + 1] ? `Next: ${nameOf(view.sports[view.index + 1])}` : 'Vote for the next game', ready: true };
    case 'trophy': if (view.award) return { label: view.award.i + 1 < view.award.of ? 'Next award' : 'Show the trophy', ready: true }; // falls through
    default: return { label: 'Back to the park', ready: true };
  }
}
