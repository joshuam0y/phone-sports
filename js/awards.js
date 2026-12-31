// The end of a tournament: one award for everybody, each for something they really did. Pure: no DOM.
// The numbers come from the statistics of the games (js/tally.js) and from who finished where. Nothing is made up, and nobody is teased for a bad day.
import { sportById } from './catalog.js';

export const AWARD_TIME = 5; // seconds for each award on the big screen
const ORDINAL = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
const s = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const row = (v) => `${v} in a row`;

// What a column of a statistics table is worth: [title, words, how special, true when the lowest wins].
// Only things to be proud of. A column that is not here gives no award, so a new one can never hurt anybody.
const PRIDE = {
  'Holes in one': ['Best hole in one', (v, n) => s(n, 'hole in one', 'holes in one'), 10], 'Under par': ['Best under par', (v, n) => `${s(n, 'hole')} under par`, 8], Pars: ['Most pars', (v, n) => s(n, 'par'), 5],
  'Fairways hit': ['Best off the tee', (v) => `${v} of the tee shots on the fairway`, 5], 'Longest shot': ['Longest drive', (v) => `A shot of ${v}`, 7],
  Aces: ['Most aces', (v, n) => s(n, 'ace'), 8], Winners: ['Most winners', (v, n) => s(n, 'winning shot'), 6], Smashes: ['Best smasher', (v, n) => s(n, 'smash', 'smashes'), 7], 'Jump smashes': ['Highest flyer', (v, n) => s(n, 'jump smash', 'jump smashes'), 8],
  'Balls hit back': ['Best at getting it back', (v, n) => s(n, 'ball')+' hit back', 5], 'Longest rally': ['Longest rally', (v, n) => s(n, 'hit'), 6],
  'Points won': ['Biggest point scorer', (v, n) => s(n, 'point'), 6], Dives: ['Best diver', (v, n) => s(n, 'dive'), 7], Sets: ['Best teammate', (v, n) => s(n, 'set'), 6], Blocks: ['Best wall', (v, n) => s(n, 'block'), 6],
  Hits: ['Most hits', (v, n) => (/of/.test(v) ? `${v} on target` : s(n, 'hit')), 6], 'Home runs': ['Home run hero', (v, n) => s(n, 'home run'), 9], 'Longest hit': ['Longest hit', (v) => `A hit of ${v}`, 7], 'Runs batted in': ['Best at bringing them home', (v, n) => `${s(n, 'run')} batted in`, 6], 'Strikeouts pitched': ['Best pitcher', (v, n) => s(n, 'strikeout'), 7],
  Strikes: ['Most strikes', (v, n) => s(n, 'strike'), 8], Spares: ['Best clean-up', (v, n) => s(n, 'spare'), 6], 'Pins down': ['Most pins down', (v, n) => s(n, 'pin'), 5],
  'Shots in': ['Best shooter', (v) => `${v} shots went in`, 6], Swishes: ['Best swish', (v, n) => s(n, 'swish', 'swishes'), 7], 'Jump shots': ['Best jump shot', (v, n) => s(n, 'jump shot'), 6], 'Best streak': ['Hottest streak', row, 8, false, 2], 'Money balls': ['Money ball master', (v, n) => s(n, 'money ball'), 7], 'Perfect racks': ['Perfect rack', (v, n) => s(n, 'perfect rack'), 9],
  Bullseyes: ['Most bullseyes', (v, n) => s(n, 'bullseye'), 9], Triples: ['Best triple', (v, n) => s(n, 'triple'), 7], 'Best turn': ['Best turn', (v) => `${v} in one turn`, 6], 'Ducks and gold': ['Lucky duck', (v, n) => s(n, 'special target'), 7], 'All hit in a turn': ['Perfect turn', (v, n) => `${s(n, 'turn')} with every dart in`, 8],
  Landed: ['Best puncher', (v, n) => `${s(n, 'punch', 'punches')} landed`, 6], Counters: ['Best counter', (v, n) => s(n, 'counter'), 8], Uppercuts: ['Best uppercut', (v, n) => s(n, 'uppercut'), 7],
  Combos: ['Best combo', (v, n) => s(n, 'combo'), 9], Sliced: ['Best slicer', (v) => `${v} sliced`, 7], 'Best run': ['Best run', row, 8, false, 2],
  'On target': ['Sharpest eye', (v) => `${v} arrows on target`, 6], 'Almost bullseyes': ['So close to the middle', (v, n) => s(n, 'arrow') + ' just beside the bullseye', 5], 'Best arrow': ['Best arrow', (v) => `An arrow worth ${v}`, 5],
  'Best lap': ['Fastest lap', (v) => `A lap in ${v}`, 8, true], Boosts: ['Biggest speed fan', (v, n) => s(n, 'boost'), 6], Flips: ['Best flips', (v, n) => s(n, 'flip'), 8], 'Items used': ['Best surprise maker', (v, n) => `${s(n, 'item')} used`, 5],
  'So close': ['Closest calls', (v, n) => s(n, 'close pin'), 5], 'Best pin': ['Best pin', (v) => `${v} points for one pin`, 6],
  Fish: ['Best fisher', (v, n) => `${n} fish`, 7], 'Biggest fish': ['Biggest fish', (v) => `A fish of ${v}`, 9], 'Old boots': ['Best boot collection', (v, n) => s(n, 'old boot'), 6], 'Shots hit': ['Sharpest shooter', (v) => `${v} shots hit`, 6], 'Golden geese': ['Golden goose', (v, n) => s(n, 'golden goose', 'golden geese'), 9],
  'Events won': ['Best athlete', (v, n) => `${s(n, 'event')} won`, 8], 'Top speed': ['Fastest legs', (v) => `Top speed ${v}`, 8], 'Clean hurdles': ['Best over the hurdles', (v, n) => s(n, 'clean hurdle'), 7],
};
// For somebody without a number of their own on top. All of them are true for anybody who came to play.
const KIND = ['Best team spirit', 'Best company', 'Biggest heart', 'Best good sport', 'Best fun maker', 'Best park friend', 'Most welcome guest', 'Best at joining in'];

/** "7 of 9" -> 7, "0:42" -> 42, "410 ft" -> 410; not a number -> null. */
export function valueOf(text) {
  const time = /^(\d+):(\d+(?:\.\d+)?)$/.exec(text);
  if (time) return Number(time[1]) * 60 + Number(time[2]);
  const n = /^-?\d+(?:\.\d+)?/.exec(String(text).trim());
  return n ? Number(n[0]) : null;
}

/** What has to be remembered of one game. groups: real ids by finish. stats: { labels, rows: [{ id, values }] } with real ids, or null. */
export function gameLog(sport, groups, stats) {
  const places = {};
  let place = 1;
  for (const g of groups) { for (const id of g) places[id] ??= place; place += g.length; }
  return { sport, places, stats: stats ? { labels: stats.labels, rows: stats.rows.filter((r) => typeof r.id === 'string') } : null };
}

/** The one player who is alone at the top (or the bottom) of a list of [id, number]; null when nobody is. */
function alone(list, low = false) {
  const all = [...list].sort((a, b) => (low ? a[1] - b[1] : b[1] - a[1]));
  return all.length > 1 && all[0][1] !== all[1][1] ? all[0] : null;
}

/** Everything somebody could get an award for: [{ id, title, words, sport, worth }] */
export function claims(log, players) {
  const out = [], give = (id, title, words, worth, sport = null) => { if (players.some((p) => p.id === id)) out.push({ id, title, words, worth, sport }); };
  const games = log.filter(Boolean), name = (id) => sportById(id)?.name ?? '', count = players.length;
  for (const g of games) for (const [i, label] of (g.stats?.labels ?? []).entries()) {
    if (!Object.hasOwn(PRIDE, label)) continue;
    const [title, words, worth, low = false, least = 1] = PRIDE[label];
    const top = alone(g.stats.rows.map((r) => [r.id, valueOf(r.values[i]), r.values[i]]).filter(([, n]) => n !== null && (!low || n > 0)), low);
    if (top && top[1] >= least) give(top[0], title, `${words(top[2], top[1])} in ${name(g.sport)}`, worth, g.sport);
  }
  const mine = players.map((p) => ({ p, places: games.map((g) => g.places[p.id] ?? null) }));
  const been = mine.map(({ p, places }) => ({ p, list: places.flatMap((v, i) => (v ? [[v, games[i].sport]] : [])) }));
  const risen = alone(been.filter((b) => b.list.length > 1).map((b) => [b.p.id, b.list[0][0] - b.list.at(-1)[0], b.list]));
  if (risen?.[1] > 0) give(risen[0], 'Most improved', `From ${ORDINAL[risen[2][0][0]]} in ${name(risen[2][0][1])} to ${ORDINAL[risen[2].at(-1)[0]]} in ${name(risen[2].at(-1)[1])}`, 9);
  const wins = alone(been.map((b) => [b.p.id, b.list.filter(([v]) => v === 1).length]));
  if (wins?.[1] > 1) give(wins[0], wins[1] === games.length ? 'Unstoppable' : 'Most games won', wins[1] === games.length ? `Won all ${wins[1]} games` : `Won ${wins[1]} of ${games.length} games`, 8);
  for (const [g, title, when] of [[games[0], 'Fastest start', 'first'], [games.at(-1), 'Strongest finish', 'last']]) {
    const first = Object.keys(g?.places ?? {}).filter((id) => g.places[id] === 1);
    if (games.length > 1 && first.length === 1 && Object.keys(g.places).length > 1) give(first[0], title, `Won the ${when} game, ${name(g.sport)}`, 6, g.sport);
  }
  const order = [...players].sort((a, b) => b.points - a.points);
  if (order.length > 1 && order[0].points - order[1].points === 1 && order[1].points !== order[2]?.points) give(order[1].id, 'Closest to the trophy', 'Only 1 point away', 7);
  for (const { p, list } of been) {
    if (list.length === games.length && games.length > 2 && new Set(list.map(([v]) => v)).size === 1 && list[0][0] < Math.max(2, count)) give(p.id, 'Steadiest player', `${ORDINAL[list[0][0]]} in every single game`, 6);
    const best = [...list].sort((a, b) => a[0] - b[0])[0];
    if (best && best[0] <= Math.ceil(count / 2) && best[0] < count) give(p.id, `Star of ${name(best[1])}`, `${ORDINAL[best[0]]} place in ${name(best[1])}`, 4, best[1]);
  }
  return out;
}

/**
 * players: [{ id, name, color, avatar, points }], from first to last. -> one award each, the winner's last:
 * [{ id, name, color, avatar, title, words, sport }]. No title twice.
 */
export function awardsFor(log, players) {
  const all = claims(log, players), games = log.filter(Boolean), used = new Set(), sports = new Map(), given = new Map();
  const of = (id) => all.filter((c) => c.id === id), good = (id) => of(id).filter((c) => c.worth > 4).length;
  // Whoever has the least to choose from goes first, and of those the one furthest from the trophy.
  for (const p of [...players].reverse().sort((a, b) => good(a.id) - good(b.id))) {
    const worth = (c) => c.worth - 1.5 * (sports.get(c.sport) ?? 0);
    let best = of(p.id).filter((c) => !used.has(c.title)).sort((a, b) => worth(b) - worth(a))[0];
    if (!best) {
      const played = games.filter((g) => g.places[p.id]).length;
      best = { title: KIND.find((t) => !used.has(t)), words: !played ? 'Here for the party' : `Played ${played === games.length && played > 1 ? `all ${played} games` : s(played, 'game')}${p.points > 0 ? ` and won ${s(p.points, 'point')}` : ''}`, sport: null };
    }
    used.add(best.title);
    if (best.sport) sports.set(best.sport, (sports.get(best.sport) ?? 0) + 1);
    given.set(p.id, { id: p.id, name: p.name, color: p.color, avatar: p.avatar, title: best.title, words: best.words, sport: best.sport });
  }
  return [...players].reverse().map((p) => given.get(p.id));
}

/** Alone there is nobody to compare with: one award for the tour. bests: how many session bests. */
export const soloAward = (log, p, bests) => [{ id: p.id, name: p.name, color: p.color, avatar: p.avatar, title: 'Best solo tour', words: `${s(log.filter(Boolean).length, 'game')} played${bests ? `, ${s(bests, 'session best')}` : ''}`, sport: null }];
