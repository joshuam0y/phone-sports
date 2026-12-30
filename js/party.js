// Tournament night on the big screen: choosing the sports, the panel with the standings, what comes next.
// The rules and points are in tournament.js; main.js starts the sports and says how they ended.
import { iconOf, sportById, CATALOG } from './catalog.js';
import { pickGames } from './vote.js';
import { MAX_SPORTS, MIN_SPORTS, actionFor, cleanTour, cleanView, createTour, isReady, joinTour, keepBest, nextSport, prizesFor, scoreTour, tourMode, tourView } from './tournament.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
const ORDINAL = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

/** players(): everyone in the room. canPlan(): the lobby is open. play(sport, mode, chosen): starts it, false when it cannot. begin(): the big button. */
export function createParty({ watching, players, aliasOf, canPlan, play, begin = () => {}, liked, changed, toast, sound, onTrophy }) {
  const $ = (id) => document.getElementById(id);
  let tour = null, draft = null, seen = null; // seen: what a watching screen was told
  let bests = {};

  const view = () => (watching ? seen : tourView(tour, draft, aliasOf));
  const running = () => (watching ? Boolean(seen && seen.stage !== 'plan') : Boolean(tour));

  function toggle(id) {
    if (!draft || !cleanTour([id])?.length) return;
    if (draft.includes(id)) draft = draft.filter((s) => s !== id);
    else if (draft.length < MAX_SPORTS) draft = [...draft, id];
    else return toast(`${MAX_SPORTS} sports at most`, 1400);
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
    const id = tour.sports[tour.index], sport = sportById(id), chosen = tour.modes?.[tour.index];
    if (!play(id, chosen ?? tourMode(sport, players().length, liked(id)), Boolean(chosen), tour.options?.[tour.index])) toast('Somebody has to join first', 1800);
  }

  /** The leader's big button. False when there is no tournament to act on. */
  function go() {
    if (draft) {
      if (!isReady(draft) || !players().length) return true;
      tour = createTour({ sports: draft, players: players(), n: Date.now() });
      draft = null;
      start();
    } else if (tour?.stage === 'play') start();
    else if (tour?.stage === 'standings') { nextSport(tour); start(); } else if (tour) stop();
    else return false;
    return true;
  }
  /** The sport nobody has voted for yet is the one that would be next. */
  const needsVote = () => Boolean(tour?.total) && ((tour.stage === 'play' && !tour.sports[tour.index]) || (tour.stage === 'standings' && !tour.sports[tour.index + 1]));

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

  // ---------- the panel in the lobby ----------
  let shown = '';
  function paint() {
    const v = view(), panel = $('tourPanel');
    $('lobby').dataset.stage = v?.stage ?? 'menu';
    const key = JSON.stringify(v);
    if (key === shown) return;
    const before = shown && JSON.parse(shown)?.stage;
    shown = key;
    panel.hidden = !v || v.stage === 'plan';
    if (panel.hidden) return;
    const last = v.stage === 'trophy', first = v.list.filter((p) => p.place === 1);
    if (last && before !== 'trophy') onTrophy();
    const words = v.stage === 'play' ? `Game ${v.index + 1} of ${v.total}`
      : v.solo ? (last ? 'Tour complete!' : `${v.index + 1} of ${v.total} done`)
        : last ? `${first.map((p) => p.name).join(' and ')} ${first.length > 1 ? 'share the trophy!' : 'wins the trophy!'}` : `Standings after ${v.index + 1} of ${v.total}`;
    const table = el('table');
    if (v.solo) {
      v.sports.forEach((id, i) => {
        const row = el('tr', i > v.index ? 'later' : ''), icon = el('td', 'icon'), line = v.lines[i];
        icon.innerHTML = iconOf(sportById(id)); // our own drawing
        row.append(icon, el('td', 'name', sportById(id).name), el('td', '', line?.text || (i < v.lines.length ? 'No score' : '')), el('td', line?.isNew ? 'new' : '', line?.isNew ? 'Session best!' : line?.best ? `Best ${line.best.text}` : ''));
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
    panel.replaceChildren(el('h2', '', words), table);
  }

  function paintHint(leaderName) {
    const planning = view()?.stage === 'plan';
    $('tourHint').hidden = !planning;
    $('tourHint').textContent = `${leaderName ?? 'The host'} is picking ${MIN_SPORTS} to ${MAX_SPORTS} sports for the tournament. Points for every finish: ${prizesFor(players().length).join(', ')}.`;
  }

  return {
    alias: aliasOf, input, go, stop, score, toggle, surprise, paint, paintHint, view,
    plan() { if (canPlan() && !tour) { draft = []; changed(); } },
    get planning() { return view()?.stage === 'plan'; },
    get running() { return running(); },
    /** A tournament where everybody votes before every game. */
    voted(total) { if (canPlan() && !tour) { draft = null; tour = createTour({ sports: [], total, players: players(), n: Date.now() }); changed(); } },
    get needsVote() { return !watching && needsVote(); },
    /** What everybody has voted for next. */
    chosen(sport, mode, options) { if (!needsVote()) return; tour.sports.push(sport); (tour.modes ??= [])[tour.sports.length - 1] = mode; (tour.options ??= [])[tour.sports.length - 1] = options ?? null; },
    get chosenMode() { return tour?.modes?.[tour.stage === 'standings' ? tour.index + 1 : tour.index] ?? null; },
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
