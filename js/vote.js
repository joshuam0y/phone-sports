// Everybody votes on what to play: the questions, the cards, who voted for what, pointing, and a fair way out of a tie. Pure: no DOM.
// js/vote-room.js runs it on the big screen, js/vote-board.js draws it there and js/phone-vote.js on the phones.
import { kinOf } from './groups.js';
import { CATALOG, KINDS, SIDE_ASK, iconOf, kindOf, modesFor, nameOf, optionsFor, sidesOf, soloModes, sportById } from './catalog.js';

export const VOTE_TIME = 20;     // seconds for each question
export const SETTLE = 1;         // everybody voted: a moment to still change your mind
export const HOLD_TIME = 3;      // hold still on a card this long: time to look, and to change your mind
export const WON_TIME = 2;       // the winning card alone
export const LENGTHS = [3, 4, 5];
export const CARDS = 4;
export const SURPRISE = '?';     // the card "Surprise me" of a mode question
const STILL = 0.2;               // shares of the way from the middle to the edge a hand may shake
const AWAY = 0.22;               // so far a dot has to come before it can vote, or a phone at rest would vote by itself
const LOOKED = 3;                // after so many seconds a dot that is not in the middle counts anyway
const LINE_WAIT = 20;             // so long at most the clock waits for phones that are still being lined up
const LOST = 0.6;                // no word from a phone for so long: its dot goes

function shuffle(list, random) {
  const all = [...list];
  for (let i = all.length - 1; i > 0; i--) { const k = Math.min(i, Math.floor(random() * (i + 1))); [all[i], all[k]] = [all[k], all[i]]; }
  return all;
}

/** Random games for this many people, the ones already played last. */
export function pickGames(want, { players, played = [], contest = false, random = Math.random, catalog = CATALOG }) {
  const fit = shuffle(catalog.filter((s) => modesFor(s, players, contest).length), random).map((s) => s.id);
  return [...fit.filter((id) => !played.includes(id)), ...fit.filter((id) => played.includes(id))].slice(0, want);
}

const isSurprise = (mode) => /^surprise/i.test(mode.name);
/** The cards for the modes of a sport: four at most, and "Surprise me" where that leaves room or not all of them fit. */
export const modeCards = (sport, { players, contest = false, random = Math.random }) => cardsFrom(modesFor(sport, players, contest), random);
/** The same for maps, courts, lengths and whatever else a sport lets people choose. */
export function cardsFrom(fit, random = Math.random) {
  const plain = fit.filter((m) => !isSurprise(m)), own = fit.find(isSurprise);
  if (fit.length < 2) return fit.map((m) => m.id);
  if (plain.length === CARDS && !own) return plain.map((m) => m.id);
  const some = shuffle(plain, random).slice(0, CARDS - 1), keep = plain.filter((m) => some.includes(m)); // in the order of the menu
  return [...keep.map((m) => m.id), own?.id ?? SURPRISE];
}

/** How the cards lie: two or three next to each other, four in two rows. */
export const columnsOf = (count) => (count > 3 ? 2 : Math.max(1, count));
/** The card under a dot; x and y from -1 to 1, right and up. -1: none. Far below is a phone in somebody's lap. */
export function cardAt(x, y, count) {
  if (!count || !(Math.abs(x) <= 1) || !(Math.abs(y) <= 1) || y < -0.97) return -1;
  const columns = columnsOf(count), rows = Math.ceil(count / columns);
  const c = Math.min(columns - 1, Math.floor((x + 1) / 2 * columns)), r = Math.min(rows - 1, Math.floor((1 - y) / 2 * rows)), i = r * columns + c;
  return i < count ? i : -1;
}

/** Eeny meeny miny moe: which of the tied cards is lit when. It slows down and ends on the winner. -> [[card, until this second], ...] */
export function hopPlan(tied, winner) {
  const k = tied.length, at = tied.indexOf(winner), least = 11, n = least + ((at - (least - 1)) % k + k) % k, plan = [];
  let t = 0;
  for (let i = 0; i < n; i++) { t += 0.1 + 0.42 * (i / (n - 1)) ** 2; plan.push([tied[i % k], t]); }
  return plan;
}

/**
 * start: 'what' (one game or a tournament?), 'length', 'mode' (the host picked the sport and maybe a court, the group says how to play it), or 'game' for one round of a tournament (contest).
 * first: how many questions there were before, so that no two have the same number. played: games of this tournament so far. setVoters() has to be told who is here.
 */
export function createVote({ start = 'what', played = [], round = 0, total = 0, first = 0, random = Math.random, catalog = CATALOG, sport: fixed = null, options: known = null, alone = false, settled = false }) {
  const contest = start === 'game', asked = new Set();
  let n = first, kind = null, open = false, step, cards, ways = null, sport = fixed, mode = null, option = null, options = { ...known }, votes, dots, left, settle, phase, clock, plan, tied, won, result = null, voters = [], lining = false, waited = 0;

  function ask(next, list) {
    n++; step = next; cards = list; votes = new Map(); dots = new Map(); left = VOTE_TIME; settle = SETTLE; phase = 'vote'; clock = 0; plan = null; tied = []; won = -1;
  }
  const count = () => (alone ? 1 : Math.max(2, voters.length));
  const ofKind = (want) => (want ? catalog.filter((s) => kindOf(s, want, count())) : catalog);
  const askGame = () => { const some = ofKind(kind); if (!some.length) kind = null; ask('game', pickGames(CARDS, { players: count(), played, contest, random, catalog: some.length ? some : catalog })); };
  /** One team, two teams or everybody for themselves? Only what there is a game for. */
  function askKind() { const kinds = KINDS.filter((k) => ofKind(k).length); if (kinds.length > 1) ask('kind', [...kinds, SURPRISE]); else askGame(); }
  /** The games that share a spot with the one that was picked. */
  const kin = () => kinOf(fixed).map((id) => catalog.find((s) => s.id === id)).filter((s) => s && modesFor(s, alone ? 1 : count()).length).map((s) => s.id);
  function begin() { if (start === 'mode') { if (!settled && kin().length > 1) ask('game', kin()); else askWay(catalog.find((s) => s.id === sport)); } else if (start === 'length') ask('length', LENGTHS.map(String)); else if (contest) askGame(); else ask('what', ['one', 'tour']); }

  function put(id, card, how) {
    const old = votes.get(id);
    if (old?.card === card && (old.how === 'tap' || how !== 'tap')) return false;
    votes.set(id, { card, how }); settle = SETTLE;
    return true;
  }
  function close() {
    const sum = cards.map((_, i) => [...votes].filter(([id, v]) => v.card === i && voters.includes(id)).length), top = Math.max(...sum);
    tied = cards.map((_, i) => i).filter((i) => sum[i] === top);
    won = tied[Math.min(tied.length - 1, Math.floor(random() * tied.length))];
    dots.clear(); clock = 0;
    if (tied.length > 1) { phase = 'tie'; plan = hopPlan(tied, won); } else phase = 'won';
  }
  /** Together or against each other, where there are teams; then which of the ways to play. */
  function askWay(def) {
    const sides = contest || alone ? null : sidesOf(def, count());
    ways = null;
    const wanted = kind && kindOf(def, kind, count()); // that was the first question already
    if (wanted) {
      Object.assign(options, wanted.options); ways = modesFor(def, count()).filter((m) => wanted.modes.includes(m.id));
      const some = cardsFrom(ways, random); if (some.length > 1) ask('mode', some); else { mode = some[0]; askOption(); }
      return;
    }
    if (sides) { ask('side', ['together', 'against']); return; }
    const list = alone ? cardsFrom(soloModes(def), random) : modeCards(def, { players: count(), contest, random });
    if (list.length > 1) ask('mode', list); else { mode = list[0]; askOption(); }
  }
  function finish() {
    const card = cards[won];
    if (step === 'what') { if (card === 'tour') ask('length', LENGTHS.map(String)); else askKind(); return; }
    if (step === 'kind') { kind = card === SURPRISE ? null : card; askGame(); return; }
    if (step === 'length') { result = { type: 'tour', total: Number(card) }; return; }
    if (step === 'game') {
      if (card !== sport) options = {};
      sport = card;
      askWay(catalog.find((s) => s.id === card));
      return;
    }
    if (step === 'side') {
      const def = catalog.find((s) => s.id === sport), only = (sidesOf(def, count()) ?? {})[card]; // somebody may have left since
      ways = modesFor(def, count()).filter((m) => !only || only.includes(m.id));
      const list = cardsFrom(ways, random);
      if (list.length > 1) ask('mode', list); else { mode = list[0]; askOption(); }
      return;
    }
    if (step === 'option') { options[option] = drawn(card, lists().find((o) => o.id === option).choices); askOption(); return; }
    mode = drawn(card, ways ?? (alone ? soloModes(catalog.find((s) => s.id === sport)) : null) ?? modesFor(catalog.find((s) => s.id === sport), count(), contest));
    askOption();
  }
  const lists = () => optionsFor(catalog.find((s) => s.id === sport), mode);
  /** A surprise is any of them, also one that was not on a card. */
  function drawn(card, all) {
    if (card !== SURPRISE) return card;
    const fit = all.filter((m) => !isSurprise(m));
    return fit[Math.min(fit.length - 1, Math.floor(random() * fit.length))].id;
  }
  /** The next list of the sport; where there is only one choice there is nothing to ask. */
  function askOption() {
    for (const o of lists()) { // the host picks a game: only how to play it is asked, so that it starts soon
      if (o.always ? asked.has(o.id) : known || Object.hasOwn(options, o.id)) continue;
      asked.add(o.id);
      const list = cardsFrom(o.choices, random);
      if (list.length > 1) { option = o.id; ask('option', list); return; }
      options[o.id] = list[0];
    }
    result = { type: contest ? 'round' : 'one', sport, mode, ...(Object.keys(options).length && { options }) };
  }

  return {
    setVoters(ids) {
      voters = [...ids];
      if (!open) { open = true; begin(); }
      for (const id of [...dots.keys()]) if (!voters.includes(id)) dots.delete(id);
    },
    /** Who is still lining up their phone: the clock waits for them, or their first vote would be over before they can point. */
    setLining(ids) { lining = waited < LINE_WAIT && ids.some((id) => voters.includes(id)); },
    /** A tap on the phone. ballot: the question it was for, so a late tap never counts for the next one. */
    tap(id, ballot, card) {
      if (ballot !== n || phase !== 'vote' || !voters.includes(id) || !Number.isInteger(card) || !cards[card]) return false;
      dots.delete(id);
      return put(id, card, 'tap');
    },
    /** Where a phone points. Who has tapped has decided: their dot does nothing more. */
    point(id, x, y) {
      if (phase !== 'vote' || !voters.includes(id) || votes.get(id)?.how === 'tap' || !Number.isFinite(x) || !Number.isFinite(y)) return;
      x = Math.max(-1, Math.min(1, x)); y = Math.max(-1, Math.min(1, y));
      const d = dots.get(id);
      if (!d) { dots.set(id, { x, y, from: [x, y], awake: false, still: [x, y], held: 0, quiet: 0 }); return; }
      d.x = x; d.y = y; d.quiet = 0;
      if (!d.awake && Math.hypot(x - d.from[0], y - d.from[1]) > AWAY) d.awake = true;
      if (Math.hypot(x - d.still[0], y - d.still[1]) > STILL) { d.still = [x, y]; d.held = 0; }
    },
    /** True when something changed that the phones show too. */
    tick(dt) {
      if (result || !open) return false;
      const before = `${n}${phase}${Math.ceil(left)}${votes.size}`;
      let voted = false;
      if (lining && phase === 'vote') { waited += dt; return false; }
      clock += dt;
      if (phase === 'vote') {
        left = Math.max(0, left - dt);
        for (const [id, d] of dots) {
          if ((d.quiet += dt) > LOST) { dots.delete(id); continue; }
          if (!d.awake && clock > LOOKED && Math.hypot(d.x, d.y) > 0.3) d.awake = true;
          const card = d.awake ? cardAt(d.x, d.y, cards.length) : -1;
          if (card !== d.card) { d.card = card; d.held = 0; d.still = [d.x, d.y]; }
          if (card < 0 || votes.get(id)?.card === card) { d.held = 0; continue; }
          if ((d.held += dt) >= HOLD_TIME) { d.held = 0; voted = put(id, card, 'point') || voted; }
        }
        settle = voters.length && voters.every((id) => votes.has(id)) ? settle - dt : SETTLE;
        if (left <= 0 || settle <= 0) close();
      } else if (phase === 'tie') { if (clock >= plan.at(-1)[1] + 0.35) { phase = 'won'; clock = 0; } } else if (clock >= WON_TIME) finish();
      return voted || Boolean(result) || before !== `${n}${phase}${Math.ceil(left)}${votes.size}`;
    },
    get result() { return result; },
    get ballot() { return n; },
    voteOf: (id) => (voters.includes(id) ? votes.get(id)?.card ?? -1 : -1),
    waiting: () => voters.filter((id) => !votes.has(id)),
    /** For the big screens. alias(id): the public name of somebody. */
    frame(alias = (id) => id) {
      const r2 = (v) => Math.round(v * 100) / 100, lit = phase === 'won' ? won : phase === 'tie' ? (plan.find(([, until]) => clock < until) ?? plan.at(-1))[0] : -1;
      return { n, step, sport, ...(alone && { alone }), option: step === 'option' ? option : null, cards, phase, left: Math.ceil(left), lit, tied: phase === 'tie' ? tied : [], round, total, nobody: phase !== 'vote' && !votes.size, lining: lining && phase === 'vote',
        votes: [...votes].filter(([id]) => voters.includes(id)).map(([id, v]) => [alias(id), v.card]),
        dots: phase === 'vote' ? [...dots].map(([id, d]) => [alias(id), r2(d.x), r2(d.y), r2(Math.min(1, d.held / HOLD_TIME))]) : [] };
    },
  };
}

/** A frame from another computer, or on a phone: the right shape, known cards, nothing taken on trust. */
export function cleanVote(raw, find = sportById) {
  if (!raw || typeof raw !== 'object' || !['what', 'length', 'kind', 'game', 'side', 'mode', 'option'].includes(raw.step) || !Array.isArray(raw.cards)) return null;
  const sport = ['side', 'mode', 'option'].includes(raw.step) ? find(raw.sport) : null, list = raw.step === 'option' ? sport?.options?.find((o) => o.id === raw.option)?.choices : sport?.modes, whole = (v, low, high) => (Number.isFinite(v) ? Math.max(low, Math.min(high, Math.round(v))) : low);
  if (['side', 'mode', 'option'].includes(raw.step) && !list) return null;
  const known = { what: (c) => c === 'one' || c === 'tour', length: (c) => LENGTHS.map(String).includes(c), side: (c) => c === 'together' || c === 'against', kind: (c) => c === SURPRISE || KINDS.includes(c), game: (c) => Boolean(find(c)) }[raw.step] ?? ((c) => c === SURPRISE || list.some((m) => m.id === c));
  const cards = raw.cards.slice(0, CARDS);
  if (!cards.length || !cards.every((c) => typeof c === 'string' && known(c))) return null;
  const ok = (id) => /^p[0-7]$/.test(id), card = (v) => Number.isInteger(v) && v >= 0 && v < cards.length, rows = (v) => (Array.isArray(v) ? v.slice(0, 8).filter((r) => Array.isArray(r) && ok(r[0])) : []);
  const near = (v, low) => (Number.isFinite(v) ? Math.max(low, Math.min(1, v)) : 0);
  return {
    n: whole(raw.n, 0, 1e6), step: raw.step, sport: sport?.id ?? null, ...(raw.alone === true && { alone: true }), option: raw.step === 'option' ? raw.option : null, cards, phase: ['tie', 'won'].includes(raw.phase) ? raw.phase : 'vote', left: whole(raw.left, 0, VOTE_TIME), lit: card(raw.lit) ? raw.lit : -1,
    tied: Array.isArray(raw.tied) ? raw.tied.slice(0, CARDS).filter(card) : [], round: whole(raw.round, 0, 9), total: whole(raw.total, 0, 9), nobody: raw.nobody === true, lining: raw.lining === true,
    votes: rows(raw.votes).filter((r) => card(r[1])).map((r) => [r[0], r[1]]), dots: rows(raw.dots).map((r) => [r[0], near(r[1], -1), near(r[2], -1), near(r[3], 0)]),
  };
}

// ---------- words and pictures, the same on every screen ----------
/** The same question on the phone of the host and in a vote. */
export const askMode = (id) => ASK[id] ?? 'Which one?';
const ASK = { golf: 'Which golf game?', karts: 'Which track?', track: 'Which event?' };
export function questionOf(v, find = sportById) {
  if (v.step === 'what') return 'One game or tournament?';
  if (v.step === 'length') return 'How many games?';
  if (v.step === 'kind') return 'What do you feel like?';
  if (v.step === 'game') return v.total ? `Game ${v.round} of ${v.total}: what do we play?` : 'What do we play?';
  if (v.step === 'side') return `${find(v.sport).name}: ${SIDE_ASK.toLowerCase()}`;
  if (v.step === 'option') { const o = find(v.sport).options.find((q) => q.id === v.option); return `${find(v.sport).name}: ${(o.ask ?? `Which ${o.name}?`).toLowerCase()}`; }
  return `${find(v.sport).name}: ${askMode(v.sport).toLowerCase()}`;
}
const PICTURE = {
  one: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M22 12l30 20-30 20z" fill="#fffdf3" stroke="#fffdf3" stroke-width="8" stroke-linejoin="round"/></svg>',
  tour: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M18 14H6q0 16 14 18M46 14h12q0 16-14 18" fill="none" stroke="#ffe9a0" stroke-width="5"/><path d="M16 7h32v16q0 17-16 19-16-2-16-19z" fill="#ffd23f"/><path d="M32 41v9" stroke="#ffd23f" stroke-width="7"/><path d="M19 50h26v8H19z" fill="#fffdf3"/></svg>',
  [SURPRISE]: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="8" y="26" width="48" height="32" rx="5" fill="#fffdf3"/><rect x="4" y="17" width="56" height="13" rx="4" fill="#ffd23f"/><path d="M27 17h10v41H27z" fill="#ff5a36"/><path d="M32 17Q16 16 19 7q7-5 13 10Q38 2 45 7q3 9-13 10z" fill="none" stroke="#ff5a36" stroke-width="5" stroke-linejoin="round"/></svg>',
};
PICTURE.together = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="21" cy="18" r="10" fill="#fffdf3"/><circle cx="43" cy="18" r="10" fill="#ffd23f"/><path d="M4 56q0-24 17-24 11 0 11 12 0-12 11-12 17 0 17 24z" fill="#fffdf3"/><path d="M32 44q0-12 11-12 17 0 17 24H32z" fill="#ffd23f"/></svg>';
PICTURE.against = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="13" cy="20" r="9" fill="#fffdf3"/><path d="M2 56q0-23 11-23t11 23z" fill="#fffdf3"/><circle cx="51" cy="20" r="9" fill="#ffd23f"/><path d="M40 56q0-23 11-23t11 23z" fill="#ffd23f"/><path d="M35 14l-9 18h7l-4 16 10-20h-7z" fill="#fffdf3"/></svg>';
PICTURE.teams = PICTURE.against.replace('<circle cx="13"', '<circle cx="22" cy="15" r="7" fill="#fffdf3" opacity=".6"/><circle cx="42" cy="15" r="7" fill="#ffd23f" opacity=".6"/><circle cx="13"');
PICTURE.solo = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M23 26h18v32H23z" fill="#ffd23f"/><path d="M4 38h17v20H4z" fill="#fffdf3"/><path d="M43 44h17v14H43z" fill="#fffdf3" opacity=".75"/><circle cx="32" cy="14" r="8" fill="#ffd23f"/><circle cx="12.5" cy="27" r="7" fill="#fffdf3"/><circle cx="51.5" cy="33" r="7" fill="#fffdf3" opacity=".75"/></svg>';
const KIND = { together: ['All on one team', 'You against the computer', '#0f8f96'], teams: ['Team against team', 'Friends on both sides', '#b3246b'], solo: ['Everyone for themselves', 'One winner', '#6a4fc4'], [SURPRISE]: ['Surprise me', 'Any game', '#2064bf'] };
const number = (n) => `<svg viewBox="0 0 64 64" aria-hidden="true"><text x="32" y="55" font-size="64" font-weight="900" text-anchor="middle" fill="#fffdf3">${n}</text></svg>`;
/** {name, small, color, icon (our own drawing), picture (a file, or '')} of one card. */
export function cardOf(v, i, find = sportById) {
  const c = v.cards[i];
  if (v.step === 'what') return c === 'one' ? { name: 'One game', small: 'Pick one and play', color: '#0f8f96', icon: PICTURE.one, picture: '' } : { name: 'Tournament', small: '3 to 5 games, one winner', color: '#b3246b', icon: PICTURE.tour, picture: '' };
  if (v.step === 'length') return { name: `${c} games`, small: { 3: 'Short', 4: 'Medium', 5: 'Long' }[c], color: { 3: '#0f8f96', 4: '#6a4fc4', 5: '#d92f78' }[c], icon: number(Number(c)), picture: '' };
  if (v.step === 'kind') { const [name, small, color] = KIND[c]; return { name, small, color, icon: PICTURE[c], picture: '' }; }
  if (v.step === 'side') return c === 'together' ? { name: 'Together', small: 'One team against the computer', color: '#0f8f96', icon: PICTURE.together, picture: '' } : { name: 'Against each other', small: 'Friend against friend', color: '#b3246b', icon: PICTURE.against, picture: '' };
  if (v.step === 'game') { const s = sportById(c); return { name: s.name, small: '', color: s.color, icon: iconOf(s), picture: '' }; }
  const s = find(v.sport), mode = (v.step === 'option' ? s.options.find((o) => o.id === v.option).choices : s.modes).find((m) => m.id === c), any = !mode || isSurprise(mode);
  return { name: any ? 'Surprise me' : v.step === 'mode' ? nameOf(mode, v.alone ? 1 : 2) : mode.name, small: '', color: s.color, icon: any ? PICTURE[SURPRISE] : iconOf(s, mode), picture: any ? '' : mode.picture ?? (v.step === 'mode' && s.id === 'karts' ? `assets/tracks/${mode.id}.jpg` : '') };
}
/** The line under the question. */
export function wordsOf(v) {
  if (v.lining) return 'First line up: point your phone at the big X on the screen and hold still';
  if (v.phase === 'vote') return 'Point your phone at a card and hold still, or tap it on your phone';
  const name = v.lit >= 0 ? cardOf(v, v.lit).name : '';
  if (v.phase === 'tie') return v.nobody ? (v.alone ? 'We’ll pick one for you' : 'No votes, so we’ll pick one') : 'It’s a tie! Picking one…';
  return name === 'Surprise me' ? 'Surprise!' : `${name} it is!`;
}
