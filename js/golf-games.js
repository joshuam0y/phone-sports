// The two quick golf games: closest to the pin and long drive. Everybody hits a few shots from the tee; only the best one counts.
// Pure: no DOM. Rules.js runs the turns; p.tries holds the metres of every shot, null for one that does not count.
import { far, farParts, shotParts, yards } from './units.js';

export const CONTESTS = {
  pin: { name: 'Closest to the pin', shot: 'Shot', shots: (people) => (people > 4 ? 2 : 3), low: true },
  drive: { name: 'Long drive', shot: 'Drive', shots: () => 3, low: false },
};
export const contestOf = (game) => (Object.hasOwn(CONTESTS, game.course ?? '') ? game.course : null);

/** The best of some shots in metres, or null. */
export function bestOf(kind, tries) {
  const list = (tries ?? []).filter(Number.isFinite);
  return list.length ? Math[CONTESTS[kind].low ? 'min' : 'max'](...list) : null;
}
/** A result as everybody reads it. Two that read the same are a tie. */
export const shown = (kind, metres) => (metres == null ? '\u2013' : kind === 'drive' ? `${yards(metres)} yards` : metres === 0 ? 'in the hole' : far(metres));
const better = (kind, a, b) => (CONTESTS[kind].low ? a < b : a > b);

/** Who finished where: [[ids that came first], [second], ...]. Whoever has no shot that counts shares the last place. */
export function contestPlaces(kind, players) {
  const list = players.filter((p) => p.tries?.length).map((p) => ({ id: p.id, best: bestOf(kind, p.tries) }));
  list.sort((a, b) => (a.best == null) - (b.best == null) || (CONTESTS[kind].low ? a.best - b.best : b.best - a.best));
  const groups = [];
  list.forEach((p, i) => { if (i && shown(kind, list[i - 1].best) === shown(kind, p.best)) groups.at(-1).push(p.id); else groups.push([p.id]); });
  return groups;
}

/** What to say about the shot that p just hit. before: p's tries without it. */
export function contestWords(kind, { p, before, others, metres, went, mode }) {
  if (metres == null) return mode === 'water' ? 'In the water. That one doesn’t count' : 'Out of bounds. That one doesn’t count';
  if (kind === 'pin' && metres === 0) return 'Hole in one!';
  const mine = bestOf(kind, before), rest = others.map((o) => bestOf(kind, o.tries)).filter((m) => m != null);
  const words = kind === 'drive' ? `${yards(metres)} yards` : shotParts(went, metres).join(', ');
  const own = mine == null || better(kind, metres, mine);
  if (own && rest.every((m) => better(kind, metres, m)) && (mine != null || rest.length)) return `The ${kind === 'drive' ? 'longest' : 'nearest'} so far! ${words}`;
  return `${own && mine != null ? `${p.name} beats their best!` : kind === 'drive' ? 'Nice drive!' : 'Good shot!'} ${words}`;
}

export function contestResult(kind, players) {
  const first = contestPlaces(kind, players)[0] ?? [], winners = players.filter((p) => first.includes(p.id)), best = bestOf(kind, winners[0]?.tries);
  if (best == null) return 'Good game!';
  const text = kind === 'pin' && best > 0 ? `${shown(kind, best)} from the flag` : kind === 'pin' ? 'a hole in one' : shown(kind, best);
  if (players.length === 1) return `Your best: ${text}`;
  return winners.length === 1 ? `${winners[0].name} wins with ${text}!` : `${winners.map((p) => p.name).join(' and ')} tie with ${text}!`;
}

/** The words of the panels, the same on the phone and on the big screen. big: [number, words], left out when the flag's distance belongs there. */
export function contestBoard(game, p) {
  const kind = contestOf(game); if (!kind || !p) return null;
  const c = CONTESTS[kind], best = bestOf(kind, p.tries), n = Math.min(game.shots ?? 3, (p.tries?.length ?? 0) + 1), parts = best == null || best === 0 ? null : farParts(best);
  return { title: c.name, line: `${c.shot} ${n} of ${game.shots ?? 3}`, best: best == null ? '' : `Best: ${shown(kind, best)}`,
    big: kind !== 'drive' ? null : parts ? [String(yards(best)), 'yards is your best'] : ['Go!', 'as far as you can'] };
}
