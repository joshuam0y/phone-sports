// A level for every game, kept on the phone: it grows with playing and with playing well, and there is always one clear next goal.
// Made from the statistics every game already has (js/tally.js), so a new game only needs a line in GOALS, and works without one. Pure but for showLevel.
import { valueOf } from './awards.js';

const many = (n, one, more = `${one}s`) => (n === 1 ? `${'aeiou'.includes(one[0]) ? 'an' : 'a'} ${one}` : `${n} ${more}`);
const count = (one, more) => (n) => `${many(n, one, more)} in one game`;
const WIN = ['Win', 1, 1, (n) => (n === 1 ? 'win a game' : `win ${n} games in a row`)];
const racket = [['Balls hit back', 10, 5, (n) => `hit ${n} balls back in one game`], ['Winners', 2, 1, count('winning shot')], WIN];
// [column of the statistics, first goal, how much more every time it was reached, the words]
const GOALS = {
  golf: [['Pars', 1, 1, count('par')], ['Under par', 1, 1, (n) => `${many(n, 'hole')} under par`]],
  tennis: racket, pickleball: racket, tabletennis: racket,
  badminton: [['Perfect hits', 3, 2, count('perfect hit')], ['Smashes', 2, 1, count('smash', 'smashes')], ['Winners', 3, 1, count('winning shot')], ['Longest rally', 10, 4, (n) => `a rally of ${n} hits`], ['Jump smashes', 1, 1, count('jump smash', 'jump smashes')]],
  volleyball: [['Perfect hits', 3, 2, count('perfect hit')], ['Points won', 2, 1, (n) => `win ${many(n, 'point')} yourself`], ['Best streak', 3, 1, (n) => `${n} perfect hits in a row`], ['Aces', 1, 1, count('ace')], ['Blocks', 1, 1, count('block')]],
  baseball: [['Home runs', 1, 1, count('home run')], WIN], bowling: [['Strikes', 1, 1, count('strike')], ['Spares', 1, 1, count('spare')]],
  basketball: [['Shots in', 5, 2, (n) => `get ${n} shots in`], ['Swishes', 2, 1, count('swish', 'swishes')], ['Dunks', 1, 1, count('dunk')]], darts: [['Bullseyes', 1, 1, count('bullseye')], ['Triples', 1, 1, count('triple')]],
  karate: [['On time', 12, 6, (n) => `${n} moves on time`], ['Boards', 8, 4, (n) => `break ${n} boards`], WIN],
  boxing: [['Landed', 10, 4, (n) => `land ${n} punches`], ['Counters', 1, 1, count('counter')], WIN], sword: [['Hits', 5, 2, count('hit')], ['Blocks', 3, 1, count('block')], WIN],
  archery: [['Bullseyes', 1, 1, count('bullseye')], ['On target', 5, 1, (n) => `${many(n, 'arrow')} on target`]], karts: [['Boosts', 3, 2, count('boost')], ['Racers hit', 2, 1, (n) => `hit ${many(n, 'racer')}`], ['Flips', 1, 1, count('flip')], WIN],
  snow: [['Gates', 6, 3, (n) => `ride through ${n} gates`], ['Tricks', 1, 1, count('trick')], WIN], wake: [['Tricks', 4, 2, count('trick')], ['Points', 500, 250, (n) => `score ${n} points`], ['Perfect landings', 2, 1, count('perfect landing')], WIN], dash: [['Coins', 20, 10, (n) => `grab ${n} coins`], WIN], board: [['Coins', 30, 5, (n) => `collect ${n} coins in one game`], ['Chests', 1, 1, count('chest')], WIN], tower: [['Highest', 20, 5, (n) => `climb ${n} m`], WIN], donkey: [['Bullseyes', 1, 1, count('bullseye')], WIN],
  airhockey: [['Goals', 3, 1, count('goal')], ['Saves', 3, 2, count('save')], WIN], frisbee: [['Rings', 3, 1, count('ring')], ['Baskets', 2, 1, count('basket')], ['Gold rings', 1, 1, count('gold ring')]],
  fishing: [['Fish', 3, 1, (n) => `catch ${n} fish`], WIN], hunting: [['Shots hit', 8, 3, (n) => `${n} shots on target`], ['Best combo', 3, 1, (n) => `a combo of ${n}`]], track: [['Events won', 1, 1, (n) => `win ${many(n, 'event')}`], WIN],
};
const goalsOf = (sport) => (Object.hasOwn(GOALS, sport) ? GOALS[sport] : [WIN]);
const PLAY = 10, WON = 5, WELL = 5, DONE = 15, TIRED = 3; // points; a goal missed this often in a row makes way for another one

/** Points the whole way up to a level. Every level takes a little more. */
const upTo = (level) => (level - 1) * 20 + 5 * (level - 1) * (level - 2);
export function levelOf(points) { let l = 1; while (l < 999 && points >= upTo(l + 1)) l++; return { level: l, part: (points - upTo(l)) / (upTo(l + 1) - upTo(l)) }; }

/** What was kept, whatever it is, in the right shape. */
const clean = (sport, s) => { const n = (v, top = 1e6) => (Number.isFinite(v) && v > 0 ? Math.min(top, Math.floor(v)) : 0), list = goalsOf(sport); return { points: n(s?.points), row: n(s?.row), at: n(s?.at) % list.length, tries: n(s?.tries), steps: list.map((_, i) => n(s?.steps?.[i], 1e4)) }; };
const goalNow = (sport, s) => { const [label, first, more, words] = goalsOf(sport)[s.at], n = first + more * s.steps[s.at]; return { label, n, words: words(n) }; };

/** One game more. stats: [[column, value], ...] of this person, or null. -> what to keep, and what to show. */
export function played(sport, before, { won = false, stats = null } = {}) {
  const s = clean(sport, before), was = levelOf(s.points), goal = goalNow(sport, s); s.row = won ? s.row + 1 : 0;
  const value = goal.label === 'Win' ? s.row : valueOf((stats ?? []).find((r) => r[0] === goal.label)?.[1] ?? '') ?? 0, done = value >= goal.n;
  s.points += PLAY + (won ? WON : 0) + (done ? DONE : Math.max(0, Math.round(WELL * value / goal.n)));
  if (done) s.steps[s.at]++;
  if (done || ++s.tries >= TIRED) { s.at = (s.at + 1) % s.steps.length; s.tries = 0; }
  const now = levelOf(s.points);
  return { keep: s, show: { level: now.level, up: now.level > was.level, done, from: now.level > was.level ? 0 : was.part, part: now.part, next: `Next: ${goalNow(sport, s).words}` } };
}

/** Counts every finished game once, also when the page is opened again on the results. game: { sport, n, won, stats }, or null while nothing is over. */
export function createLevels(store) {
  let key = null, shown = null;
  const read = () => { try { return JSON.parse(store.get('levels')) ?? {}; } catch { return {}; } };
  return (game) => {
    if (!game) { key = shown = null; return null; }
    const k = `${game.sport}/${game.n}`; if (k === key) return shown;
    const all = read(), mark = `${k}/${JSON.stringify(game.stats ?? null)}`; key = k;
    if (all.last?.mark === mark && all.last.show) return shown = { ...all.last.show, from: all.last.show.part };
    const { keep, show } = played(game.sport, all[game.sport], game);
    store.set('levels', JSON.stringify({ ...all, [game.sport]: keep, last: { mark, show } }));
    return shown = show;
  };
}

/** The line on the result page: the level, how far it is to the next one, and the goal. */
export function showLevel(el, show) {
  el.hidden = !show; if (!show) { el.dataset.key = ''; return; }
  const key = JSON.stringify(show); if (el.dataset.key === key) return; el.dataset.key = key;
  const b = document.createElement('b'), i = document.createElement('i'), span = document.createElement('span');
  b.textContent = `${show.done ? 'Goal done! ' : show.up ? 'Level up! ' : ''}Level ${show.level}`; span.textContent = show.next; i.setAttribute('aria-hidden', 'true');
  i.style.setProperty('--from', show.from); i.style.setProperty('--to', show.part); el.replaceChildren(b, i, span);
}
