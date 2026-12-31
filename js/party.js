// Tournament night on the big screen: choosing the sports, the panel with the standings, what comes next.
// The rules and points are in tournament.js; main.js starts the sports and says how they ended.
import { drawAvatar } from './avatar-flat.js';
import { iconOf, modesFor, sportById, CATALOG } from './catalog.js';
import { AWARD_TIME, awardsFor, gameLog, soloAward } from './awards.js';
import { pickGames } from './vote.js';
import { MAX_SPORTS, MIN_SPORTS, actionFor, cleanTour, cleanView, createTour, isReady, joinTour, keepBest, nextSport, prizesFor, scoreTour, standings, tourMode, tourView } from './tournament.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
const STAR = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 6l8 17 19 2-14 13 4 19-17-10-17 10 4-19L5 25l19-2z" fill="#ffd23f" stroke="#fffdf3" stroke-width="3" stroke-linejoin="round"/></svg>';
const ORDINAL = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

/** players(): everyone in the room. canPlan(): the lobby is open. play(sport, mode, chosen): starts it, false when it cannot. begin(): the big button. */
export function createParty({ watching, players, aliasOf, canPlan, play, begin = () => {}, liked, changed, toast, sound, onTrophy, onWon = () => {} }) {
  const $ = (id) => document.getElementById(id);
  let tour = null, draft = null, seen = null; // seen: what a watching screen was told
  let bests = {};

  const view = () => (watching ? seen : tourView(tour, draft, aliasOf));
  const running = () => (watching ? Boolean(seen && seen.stage !== 'plan') : Boolean(tour));

  function toggle(id) {
    if (!draft || !cleanTour([id])?.length) return;
    if (draft.includes(id)) draft = draft.filter((s) => s !== id);
    else if (draft.length < MAX_SPORTS) draft = [...draft, id];
    else return toast(`${MAX_SPORTS} games at most`, 1400);
    sound.event('pick');
    changed();
  }
  function surprise() {
    if (!draft) return;
    const left = CATALOG.map((s) => s.id).filter((id) => !draft.includes(id)), want = Math.max(MIN_SPORTS, draft.length);
    if (draft.length >= MIN_SPORTS) { draft = []; left.splice(0, left.length, ...CATALOG.map((s) => s.id)); }
    while (draft.length < want && left.length) draft = [...draft, ...left.splice(Math.floor(Math.random() * left.length), 1)];
    sound.event('pick');
    changed();
  }
  function start() {
    joinTour(tour, players());
    const id = tour.sports[tour.index], sport = sportById(id), wish = tour.modes?.[tour.index], here = players().length;
    const chosen = wish && modesFor(sport, here, here > 1).some((m) => m.id === wish) ? wish : null; // chosen long ago: somebody may have come or gone since
    if (!play(id, chosen ?? tourMode(sport, players().length, liked(id)), Boolean(chosen), tour.options?.[tour.index])) toast('Someone has to join first', 1800);
  }

  /** The leader's big button. False when there is no tournament to act on. */
  function go() {
    if (nextAward()) return true;
    if (draft) {
      if (!isReady(draft) || !players().length) return true;
      tour = createTour({ sports: draft, players: players(), n: Date.now() }); tour.help = true;
      draft = null;
      start();
    } else if (tour?.stage === 'play') start();
    else if (tour?.stage === 'standings') { nextSport(tour); start(); } else if (tour) stop();
    else return false;
    return true;
  }
  /** The next award on the big screen, after the last one the trophy. False when there is none. */
  function nextAward() {
    if (watching || tour?.stage !== 'trophy' || !tour.awards?.[tour.award]) return false;
    tour.award++; awardLeft = AWARD_TIME;
    changed();
    return true;
  }
  let awardLeft = AWARD_TIME;
  const GONE = 60; // seconds without anybody: that tournament is over
  let empty = 0;
  const nobody = () => !players().some((p) => p.connected !== false);
  /** Everybody votes on all the games before the first one starts. */
  const needsVote = () => Boolean(tour?.total) && ['play', 'standings'].includes(tour.stage) && tour.sports.length < tour.total;

  function stop(words) {
    if (!tour && !draft) return;
    tour = draft = null;
    if (words) toast(words, 1800);
    changed();
  }

  /** groups: real ids by finish. words: what one player alone scored. */
  function score(groups, words = '', lowWins = false, stats = null) {
    if (!tour || tour.stage !== 'play') return;
    joinTour(tour, players());
    const name = tour.players.find((p) => p.id === groups[0]?.[0])?.name ?? tour.players[0].name;
    scoreTour(tour, groups, tour.solo ? keepBest(bests, tour.sports[tour.index], name, words, lowWins) : null);
    (tour.log ??= [])[tour.index] = gameLog(tour.sports[tour.index], groups, stats);
    if (tour.stage !== 'trophy') return;
    if (!tour.solo) onWon(standings(tour).filter((p) => p.place === 1).map((p) => p.id));
    tour.award = 0; awardLeft = AWARD_TIME;
    tour.awards = tour.solo ? soloAward(tour.log, tour.players[0], tour.lines.filter((l) => l?.isNew).length) : awardsFor(tour.log, standings(tour));
  }

  function input(msg, leading) {
    if (msg.t !== 'tour') return false;
    if (!leading) return true;
    if (msg.act === 'stop') stop(tour ? 'Tournament ended' : '');
    else if (canPlan() && !tour) {
      if (msg.act === 'plan' && !draft) { draft = []; changed(); }
      if (msg.act === 'toggle') toggle(msg.sport);
      if (msg.act === 'surprise') surprise();
      if (msg.act === 'random') { draft = pickGames(Math.max(MIN_SPORTS, Math.min(MAX_SPORTS, Math.round(Number(msg.n)) || MIN_SPORTS)), { players: players().length, contest: players().length > 1 }); begin(); }
    }
    return true;
  }

  // ---------- one award at a time, before the trophy ----------
  function paintAward(a) {
    let box = $('award');
    if (!box) { if (!a) return; box = el('section', ''); box.id = 'award'; box.setAttribute('role', 'status'); box.onclick = () => nextAward(); $('lobby').append(box); }
    box.hidden = !a;
    if (!a) { box.replaceChildren(); return; }
    const who = el('div', 'aw-who'), medal = el('div', 'aw-medal'), words = el('div', 'aw-words'), sport = a.sport && sportById(a.sport);
    who.append(drawAvatar(a.avatar, a.color)); medal.innerHTML = sport ? iconOf(sport) : STAR; // our own drawings
    medal.style.setProperty('--c', sport?.color ?? '#b3246b'); box.style.setProperty('--c', a.color);
    words.append(el('small', '', `Award ${a.i + 1} of ${a.of}`), el('h2', '', a.title), el('b', '', a.name), el('p', '', a.words));
    const card = el('div', 'aw-card'); card.append(who, medal, words); box.replaceChildren(card);
    sound.event('pick');
  }

  // ---------- the panel in the lobby ----------
  let shown = '';
  function paint() {
    const v = view(), panel = $('tourPanel'), alone = !watching && nobody();
    $('lobby').dataset.stage = v?.stage ?? 'menu';
    const key = JSON.stringify([v, alone]);
    if (key === shown) return;
    const was = shown && JSON.parse(shown)[0], before = was?.award ? 'awards' : was?.stage;
    shown = key;
    panel.hidden = !v || v.stage === 'plan' || Boolean(v.award) || alone;
    paintAward(v?.award);
    if (panel.hidden) return;
    const last = v.stage === 'trophy', first = v.list.filter((p) => p.place === 1);
    if (last && before !== 'trophy') onTrophy();
    const words = v.stage === 'play' ? `Game ${v.index + 1} of ${v.total}`
      : v.solo ? (last ? 'Tournament over!' : `${v.index + 1} of ${v.total} done`)
        : last ? `${first.map((p) => p.name).join(' and ')} ${first.length > 1 ? 'share the trophy!' : 'wins the trophy!'}` : `Standings after ${v.index + 1} of ${v.total}`;
    const table = el('table');
    if (v.solo) {
      v.sports.forEach((id, i) => {
        const row = el('tr', i > v.index ? 'later' : ''), icon = el('td', 'icon'), line = v.lines[i];
        icon.innerHTML = iconOf(sportById(id)); // our own drawing
        row.append(icon, el('td', 'name', sportById(id).name), el('td', '', line?.text || (i < v.lines.length ? 'No score' : '')), el('td', line?.isNew ? 'new' : '', line?.isNew ? 'New best!' : line?.best ? `Best ${line.best.text}` : ''));
        table.append(row);
      });
    } else {
      const head = el('tr');
      head.append(el('th'), el('th'), ...v.sports.map((id) => { const th = el('th', 'icon'); th.innerHTML = iconOf(sportById(id)); th.title = sportById(id).name; return th; }), el('th', '', 'Points'));
      table.append(head, ...v.list.map((p) => {
        const row = el('tr', p.place === 1 ? 'win' : ''), name = el('td', 'name', p.name);
        row.style.setProperty('--c', p.color);
        row.append(el('td', '', ORDINAL[p.place]), name, ...v.sports.map((_, i) => el('td', '', p.points[i] === undefined ? '' : p.points[i] ? `+${p.points[i]}` : '0')), el('td', 'total', String(p.total)));
        return row;
      }));
    }
    panel.replaceChildren(el('h2', '', words), table, ...(v.help ? [el('p', 'tour-help', `${v.help} gets 1 extra point to catch up in ${v.stage === 'play' ? 'this' : 'the next'} game!`)] : []));
  }

  function paintHint(leaderName) {
    const planning = view()?.stage === 'plan';
    $('tourHint').hidden = !planning;
    $('tourHint').textContent = `${leaderName ?? 'The host'} is picking ${MIN_SPORTS} to ${MAX_SPORTS} games for the tournament. Points for 1st place on down: ${prizesFor(players().length).join(', ')}.`;
  }

  return {
    alias: aliasOf, input, go, stop, score, toggle, surprise, paint, paintHint, view,
    plan() { if (canPlan() && !tour) { draft = []; changed(); } },
    get planning() { return view()?.stage === 'plan'; },
    get running() { return running(); },
    /** A tournament where everybody votes on the games. */
    voted(total) { if (canPlan() && !tour) { draft = null; tour = createTour({ sports: [], total, players: players(), n: Date.now() }); tour.help = true; changed(); } },
    get needsVote() { return !watching && needsVote(); },
    /** What everybody has voted for next. */
    chosen(sport, mode, options) { if (!needsVote()) return; tour.sports.push(sport); (tour.modes ??= [])[tour.sports.length - 1] = mode; (tour.options ??= [])[tour.sports.length - 1] = options ?? null; },
    /** "Golf, then Karts, then Boxing" */
    get programme() { return (tour?.sports ?? []).map((id) => sportById(id).name).join(', then '); },
    get chosenMode() { return tour?.modes?.[tour.stage === 'standings' ? tour.index + 1 : tour.index] ?? null; },
    /** Only while the park is on the big screen. */
    tick(dt) {
      if (watching) return;
      empty = tour && nobody() ? empty + dt : 0;
      if (empty > GONE) { empty = 0; stop(); return; }
      if (tour?.stage === 'trophy' && tour.awards?.[tour.award] && (awardLeft -= dt) <= 0) nextAward();
    },
    /** A new room: nothing of the old one is left. */
    forget() { bests = {}; stop(); },
    apply(raw) { const before = JSON.stringify(seen); seen = cleanView(raw); return JSON.stringify(seen) !== before; },
    save: () => ({ tour, bests }),
    restore(raw) {
      if (raw?.bests && typeof raw.bests === 'object') bests = { ...raw.bests };
      const t = raw?.tour;
      if (t && (t.total ? cleanTour(t.sports)?.length : isReady(cleanTour(t.sports))) && Array.isArray(t.players) && Array.isArray(t.lines) && t.sports[t.index]) tour = t;
    },
    /** The sport the big button would start, or null when it would not start one. */
    get upcoming() {
      if (draft) return isReady(draft) ? draft[0] : null;
      if (!tour) return null;
      return tour.stage === 'play' ? tour.sports[tour.index] : tour.stage === 'standings' ? tour.sports[tour.index + 1] : null;
    },
    action: (sportId) => actionFor(view(), sportId),
  };
}
