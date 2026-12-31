// Picking a game on the phone: big round pictures, first the kind of game, then the game.
// The same grid is used for one game and for the games of a tournament. Styles in css/menu.css.
import { CATALOG, groupVotes, iconOf, modesFor, nameOf, optionsFor, sportById } from './catalog.js';
import { GROUPS, familyOf, groupOf, pickName, spotOf } from './groups.js';
import { askMode } from './vote.js';

const PICTURES = {
  nets: '<ellipse cx="25" cy="23" rx="18" ry="20" fill="#fffdf3" stroke="#ffd23f" stroke-width="5" transform="rotate(-32 25 23)"/><path d="M14 16l22 15M20 9l20 14M11 25l18 13M17 34l8-26M26 38l10-26" stroke="#ff9fbd" stroke-width="2"/><path d="M37 41l14 17" stroke="#ffd23f" stroke-width="8" stroke-linecap="round"/><circle cx="52" cy="17" r="8" fill="#dff53a"/>',
  aim: '<circle cx="28" cy="35" r="23" fill="#fffdf3"/><circle cx="28" cy="35" r="16" fill="#ff5c9e"/><circle cx="28" cy="35" r="9" fill="#fffdf3"/><circle cx="28" cy="35" r="4" fill="#ff5c9e"/><path d="M28 35L52 11" stroke="#ffd23f" stroke-width="5" stroke-linecap="round"/><path d="M48 15l2-10 9 9-10 2z" fill="#ffd23f"/>',
  run: '<path d="M14 60V6" stroke="#fffdf3" stroke-width="5" stroke-linecap="round"/><path d="M16 8h42v28H16z" fill="#fffdf3"/><path d="M16 8h10.5v9.3H16zM37 8h10.5v9.3H37zM26.5 17.3H37v9.4H26.5zM47.5 17.3H58v9.4H47.5zM16 26.7h10.5V36H16zM37 26.7h10.5V36H37z" fill="#2b1b4d"/>',
  party: '<path d="M20 36q4 12 10 22M44 36q-4 12-14 22" stroke="#fffdf3" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="19" cy="22" rx="13" ry="16" fill="#ff7fb0"/><ellipse cx="45" cy="22" rx="13" ry="16" fill="#3fd0cf"/><path d="M13 17q1-6 6-7M39 17q1-6 6-7" stroke="#fffdf3" stroke-width="3" fill="none" stroke-linecap="round"/>',
  ball: '<circle cx="32" cy="32" r="25" fill="#ff9a4d" stroke="#2b1b4d" stroke-width="4"/><path d="M32 7v50M7 32h50M14 14c10 10 10 26 0 36M50 14c-10 10-10 26 0 36" fill="none" stroke="#2b1b4d" stroke-width="3.5"/>',
};
/** The first page: one button for each kind of game, see js/groups.js. A page never needs more than nine pictures. */
export const SPOTS = GROUPS.map((g) => ({ ...g, icon: PICTURES[g.id] }));
const MORE = { name: 'More games', color: '#0f8f96', icon: '<circle cx="19" cy="19" r="10" fill="#ff9fc4"/><circle cx="45" cy="19" r="10" fill="#fffdf3"/><circle cx="19" cy="45" r="10" fill="#fffdf3"/><circle cx="45" cy="45" r="10" fill="#ffd23f"/>' };
const COLORS = { volleyball: '#18aeb4', karts: '#ff5c9e', basketball: '#6f58cf', sword: '#ff9378', baseball: '#3f97dc', golf: '#17a98a', bowling: '#9a63d8', tennis: '#ff6f91', pickleball: '#3f97dc', badminton: '#9a63d8', tabletennis: '#18aeb4',
  darts: '#ff9378', donkey: '#ff5c9e', airhockey: '#4a49b8', frisbee: '#17a98a', race: '#18aeb4', tower: '#9a63d8', dash: '#3f97dc', snow: '#3f97dc', wake: '#18aeb4', party: '#ff5c9e', board: '#9a63d8', boxing: '#3f97dc', karate: '#9a63d8', archery: '#ff5c9e', fishing: '#18aeb4', hunting: '#6f58cf', track: '#ff9378' };
/** The colour behind the picture of a sport, wherever a phone shows it. */
export const colorOf = (sport) => COLORS[sport.id] ?? '#6f58cf';

/** Every page of the menu: a list of {sport} and {open}. A sport nobody has sorted yet gets a button More games, so none can get lost. */
export function pages(catalog = CATALOG) {
  const has = (id) => catalog.some((s) => s.id === id), sport = (id) => ({ sport: id }), spots = SPOTS.filter((s) => s.sports.some(has)), rest = catalog.filter((s) => !groupOf(s.id));
  return {
    front: [...spots.map((s) => ({ open: s.id })), ...(rest.length ? [{ open: 'more' }] : [])],
    ...(rest.length && { more: rest.map((s) => sport(s.id)) }),
    ...Object.fromEntries(spots.map((s) => [s.id, s.sports.filter(has).map(sport)])),
  };
}
const spotById = (id) => SPOTS.find((s) => s.id === id);
export const pageOf = (id, all = pages()) => Object.keys(all).find((page) => all[page].some((e) => e.sport === id)) ?? 'front';
export const pageBefore = (page) => (page === 'front' ? null : 'front');
export const pageName = (page) => (page === 'more' ? MORE.name : spotById(page)?.name ?? '');

// The few ways to play that most people want. The rest is behind More; what is chosen always shows.
const MAIN = { golf: ['any', 'mini', 'pin', 'drive'], track: ['meet', 'hept'], hunting: ['points', 'team', 'draw'], sword: ['duel', 'fight', 'crowd', 'slice'] };
const VOTED = 'Press Play. Then everybody votes how to play.', WHICH = 'Press Play. Then everybody votes which one.';
const listsOf = (sport, mode) => optionsFor(sport, mode).filter((o) => o.choices.length > 1).map((o) => o.id);
/** Every way to play that is good for this many people, and the one that is chosen. */
const waysFor = (sport, mode, players) => { const fit = modesFor(sport, players).map((m) => m.id); return sport.modes.map((m) => m.id).filter((id) => fit.includes(id) || id === mode); };
/** What the page of one game asks: {main: modes to show, asks: the questions behind More}. Karts ask for the track before the race. */
export function questionsFor(sport, mode, players) {
  if (sport.id === 'karts') return { main: [], way: 'way', ask: '', asks: [] };
  if (players > 1) return { main: [], way: null, ask: familyOf(sport.id) ? WHICH : groupVotes(sport, players) ? VOTED : sport.blurb, asks: familyOf(sport.id) ? [] : listsOf(sport, mode).filter((id) => sport.options.find((o) => o.id === id).modes === undefined) };
  const all = sport.modes.length > 1 ? waysFor(sport, mode, players) : [];
  const few = (MAIN[sport.id] ?? all).filter((id) => all.includes(id) && !['versus', 'doubles'].includes(id));
  const main = all.filter((id) => few.includes(id) || id === mode);
  return { main, way: null, ask: askMode(sport.id), asks: [...(main.length < all.length ? ['mode'] : []), ...listsOf(sport, mode)] };
}

const picture = (icon) => `<svg viewBox="0 0 64 64" aria-hidden="true">${icon}</svg>`; // our own drawings
/** Fills box with all pages. onSport(id), onPage(page). Every sport is in it once; the page decides what shows. */
export function createGrid(box, { onSport, onPage }) {
  const all = pages();
  let page = 'front', crowd = false;
  box.classList.add('games');
  for (const [name, list] of Object.entries(all)) for (const { sport: id, open } of list) {
    const what = id ? sportById(id) : open === 'more' ? MORE : spotById(open), b = document.createElement('button'), disc = document.createElement('i'), label = document.createElement('span');
    b.type = 'button'; b.dataset.page = name; b.dataset[id ? 'sport' : 'open'] = id ?? open;
    disc.innerHTML = id ? iconOf(what) : picture(what.icon); label.textContent = what.name;
    b.style.setProperty('--c', id ? colorOf(what) : what.color);
    b.append(disc, label); box.append(b);
  }
  const buttons = [...box.children];
  function show(next) {
    page = Object.hasOwn(all, next) ? next : 'front';
    for (const b of buttons) b.hidden = b.dataset.page !== page || (crowd && Boolean(b.dataset.sport) && spotOf(b.dataset.sport) !== b.dataset.sport);
    const n = buttons.filter((b) => !b.hidden).length; box.dataset.count = n <= 4 ? 'few' : n <= 6 ? 'six' : 'many'; box.scrollTop = 0;
    onPage?.(page);
  }
  box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.open) show(b.dataset.open); else onSport(b.dataset.sport); });
  show('front');
  return {
    show, get page() { return page; },
    /** With friends the games of a family are one button: which one it will be is for everybody to say. */
    together(on) { if (crowd === on) return; crowd = on; for (const b of buttons) if (b.dataset.sport) b.lastElementChild.textContent = pickName(sportById(b.dataset.sport), on ? 2 : 1); show(page); },
    /** chosen: ids in order. numbered: their places are written on them. A button that leads to a chosen one is marked too. */
    mark(chosen, numbered = false) {
      const under = (open) => all[open].reduce((n, e) => n + (e.sport ? Number(chosen.includes(e.sport)) : under(e.open)), 0);
      for (const b of buttons) {
        const at = b.dataset.sport ? chosen.indexOf(b.dataset.sport) + 1 : under(b.dataset.open);
        if (b.dataset.sport) b.setAttribute('aria-pressed', String(at > 0)); else b.toggleAttribute('data-inside', at > 0);
        b.firstElementChild.dataset.order = numbered && at ? (b.dataset.sport ? at : '✓') : '';
      }
    },
  };
}

/** The whole way from "What do we play?" to Play. choose(sport, mode), option(list, choice), play(), closed(). */
export function createGameMenu({ make, setText, choose, option, play, closed }) {
  const sheet = make(`<section id="sports" class="sheet page" role="dialog" aria-modal="true" aria-labelledby="sportsTitle" hidden><div>
    <h2 id="sportsTitle"></h2><div id="pickTiles" role="group" aria-label="Games"></div>
    <div id="pickGame" hidden><i id="pickIcon" aria-hidden="true"></i><div><p id="pickWords"></p><div id="pickModes" role="group" aria-label="Ways to play"></div><div id="pickOptions" hidden></div><div id="pickAsks" hidden></div><button type="button" id="pickMore" class="quiet">More</button></div></div>
    <footer><button type="button" id="pickBack" class="quiet">Back</button><button type="button" id="pickPlay" class="big">Play</button></footer></div></section>`);
  const q = (id) => sheet.querySelector(`#${id}`), modes = q('pickModes'), options = q('pickOptions'), asks = q('pickAsks');
  let step = 'games', menu = { sport: 'golf' }, state = null;
  const grid = createGrid(q('pickTiles'), { onSport(id) { choose(id); step = 'game'; paint(); }, onPage() { if (step === 'games') paint(); } });
  const now = () => { const sport = sportById(menu.sport); return { sport, ...questionsFor(sport, menu.mode, state?.players ?? 1) }; };
  const askOf = (sport, id) => (id === 'mode' ? askMode(sport.id) : sport.options.find((o) => o.id === id).ask);
  const chosen = (sport, id) => (id === 'mode' ? { name: nameOf(sport.modes.find((m) => m.id === menu.mode), state?.players ?? 1) } : sport.options.find((o) => o.id === id).choices.find((c) => c.id === state?.options?.[id]))?.name ?? 'Surprise me';
  function back() {
    const { asks: list } = now();
    if (step === 'games') { const to = pageBefore(grid.page); if (to) grid.show(to); else { sheet.hidden = true; closed(); } return; }
    if (step === 'game') { step = 'games'; grid.show(pageOf(menu.sport)); return; }
    step = step !== 'more' && list.length > 1 ? 'more' : 'game';
    paint();
  }
  function paint() {
    if (sheet.hidden) return;
    const { sport, main, way, ask, asks: list } = now(), people = state?.players ?? 1, games = step === 'games';
    if (!games && !['game', 'more', ...list].includes(step)) step = 'game'; // the list went away with another way to play
    grid.together(people > 1); grid.mark([people > 1 ? spotOf(sport.id) : sport.id]);
    setText(q('sportsTitle'), games ? pageName(grid.page) || 'What do we play?' : step === 'game' ? pickName(sport, people) : step === 'more' ? 'More' : askOf(sport, step));
    q('pickTiles').hidden = !games; q('pickGame').hidden = games;
    q('pickPlay').hidden = step !== 'game'; q('pickPlay').disabled = state?.action?.ready === false;
    if (games) return;
    if (q('pickIcon').dataset.sport !== sport.id) { q('pickIcon').dataset.sport = sport.id; q('pickIcon').style.setProperty('--c', colorOf(sport)); q('pickIcon').innerHTML = iconOf(sport); }
    q('pickGame').dataset.step = step === 'game' ? 'game' : 'ask';
    setText(q('pickWords'), step !== 'game' ? '' : way ? sport.options.find((o) => o.id === way).ask : ask);
    modes.hidden = step !== 'mode' && !(step === 'game' && main.length);
    const ways = waysFor(sport, menu.mode, people);
    for (const b of modes.children) { b.hidden = !(step === 'mode' ? ways : main).includes(b.dataset.mode); setText(b.lastElementChild ?? b, nameOf(sport.modes.find((m) => m.id === b.dataset.mode), people) ?? b.textContent); }
    const row = step === 'game' ? way : list.includes(step) && step !== 'mode' ? step : null;
    options.hidden = !row;
    for (const r of options.children) r.hidden = r.dataset.list !== row;
    q('pickMore').hidden = step !== 'game' || !list.length;
    asks.hidden = step !== 'more';
    if (step === 'more') asks.replaceChildren(...list.map((id) => { const b = make('<button type="button"><b></b><small></small></button>'); b.dataset.ask = id; b.firstElementChild.textContent = askOf(sport, id); b.lastElementChild.textContent = chosen(sport, id); return b; }));
  }
  const answered = () => { if (step !== 'game') back(); };
  modes.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { choose(menu.sport, b.dataset.mode); answered(); } });
  options.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { option(b.dataset.list, b.dataset.choice); answered(); } });
  asks.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { step = b.dataset.ask; paint(); } });
  q('pickMore').onclick = () => { const { asks: list } = now(); step = list.length > 1 ? 'more' : list[0]; paint(); };
  q('pickBack').onclick = back;
  q('pickPlay').onclick = () => { sheet.hidden = true; play(); closed(); };
  return {
    sheet,
    open() { sheet.hidden = false; step = 'games'; grid.show('front'); },
    paint(nextMenu, nextState) { menu = nextMenu; state = nextState; paint(); },
  };
}
