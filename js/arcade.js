// Runs every sport except golf on the big screen: the menu, the match, its panels and its messages.
// main.js owns the room, the seats and the leader; this file owns what happens between Start and the results.
// A sport module (docs/SPORTS.md) never sees a player's real id, so nothing it says or saves can leak one.
import { cleanArm, setArm } from './arm-live.js';
import { wordsHere } from './whose.js';
import { warm } from './scene-util.js';
import { showClock } from './clock.js';
import { familyOf, pickName } from './groups.js';
import { CATALOG, KART_CUPS, KART_TRACKS, KART_WAYS, cleanChoice, cleanOptions, drawTracks, fitting, groupVotes, groupMode, friendsPick, iconOf, modeOf, sidesOf, sportById, usualMode } from './catalog.js';
import { placesFrom } from './tournament.js';
import { attachReplays } from './replay.js';
import { MAX_PLAYERS } from './rules.js';
import { cleanStats } from './tally.js';
import { paintStats } from './stats-table.js';
import { NOBODY_PLAYING, activePlayers, rosterFor } from './sitout.js';

const MAX_LAG = 0.25;        // seconds
const MAX_LATE = 0.5;        // the same with an old picture on a friend's screen
const ECHOES = 7;            // round trips remembered per phone
const RESULT_WAIT = 2.6;     // seconds of celebration before the results cover it

// ---------- pure helpers (tested in test/arcade.test.js) ----------
const between = (v, low, high, otherwise = 0) => (Number.isFinite(v) ? Math.max(low, Math.min(high, v)) : otherwise);

const LINE_WAIT = 16000; // ms after the start

/** A phone's message with only the fields its kind has, all in range; null when it makes no sense. */
export function cleanInput(msg, inputs, buttons = []) {
  if (msg?.t === 'button') {
    return typeof msg.id === 'string' && buttons.some((b) => b.id === msg.id) ? { t: 'button', id: msg.id } : null;
  }
  // Where the phone points and whether it guards, told many times a second.
  if (msg?.t === 'aim') return inputs.some((k) => ['dart', 'bow', 'point', 'hunt', 'throw', 'disc'].includes(k)) ? { t: 'aim', on: msg.on === true, ...pointing(msg) } : null;
  if (msg?.t === 'steer') return inputs.includes('steer') ? { t: 'steer', x: between(msg.x, -1, 1), ...(Number.isFinite(msg.p) && { p: between(msg.p, -1, 1) }), ...(msg.u === 1 && { u: 1 }), ...(Number.isInteger(msg.k) && msg.k >= 0 && { k: msg.k }), ...(Number.isInteger(msg.f) && msg.f >= 0 && { f: msg.f }) } : null;
  if (msg?.t === 'slide') return inputs.includes('slide') ? { t: 'slide', on: msg.on === true, x: between(msg.x, -1, 1), y: between(msg.y, -1, 1) } : null; // the thumb on an air hockey paddle
  if (msg?.t === 'run') return inputs.includes('run') ? { t: 'run', x: between(msg.x, -1, 1), y: between(msg.y, -1, 1), j: msg.j === true, ...(Number.isInteger(msg.k) && msg.k >= 0 && msg.k < 1e6 && { k: msg.k }), ...(Number.isInteger(msg.u) && msg.u >= 0 && msg.u < 1e6 && { u: msg.u }) } : null; // the stick, JUMP and USE
  if (msg?.t === 'reel') return inputs.includes('rod') ? { t: 'reel', v: between(msg.v, 0, 1), ...(Number.isFinite(msg.tilt) && { tilt: between(msg.tilt, -1, 1) }) } : null;
  if (msg?.t === 'hunt') return inputs.includes('hunt') ? { t: 'hunt', x: between(msg.x, -1, 1), y: between(msg.y, -1, 1) } : null;
  if (msg?.t === 'cast' || msg?.t === 'jerk') return inputs.includes('rod') && Number.isFinite(msg.power) ? { t: msg.t, power: between(msg.power, 0, 1.1) } : null;
  if (msg?.t === 'leap') return inputs.includes('racket') || inputs.includes('shoot') ? { t: 'leap', ...(msg.soft === true && { soft: true }) } : null;
  if (msg?.t === 'guard') return inputs.includes('box') ? { t: 'guard', on: msg.on === true } : null;
  if (msg?.t === 'blade') return inputs.includes('sword') ? { t: 'blade', on: msg.on === true, x: between(msg.x, -1, 1), y: between(msg.y, -1, 1), f: between(msg.f, -1, 1) } : null;
  if (msg?.t === 'bow' && inputs.includes('bow')) return { t: 'bow', ...pointing(msg) };
  if (msg?.t === 'hoops') return inputs.includes('shoot') && ['pump', 'swipe'].includes(msg.kind) ? { t: 'hoops', kind: msg.kind, dir: between(msg.dir, -1, 1), power: between(msg.power, 0, 1.1) } : null; // basketball 1 on 1
  if (!inputs.includes(msg?.t) || !Number.isFinite(msg.power)) return null;
  const power = between(msg.power, 0, 1.1), spin = between(msg.spin, -1, 1), lift = between(msg.lift, -1, 1);
  switch (msg.t) {
    case 'racket': return ['fore', 'back', 'over'].includes(msg.side) ? { t: 'racket', power, side: msg.side, lift, spin, ...(Number.isFinite(msg.ago) && { ago: between(msg.ago, 0, 80) }), ...(['low', 'on', 'down', 'up'].includes(msg.go) && { go: msg.go }) } : null;
    case 'bat': return { t: 'bat', power, lift };
    case 'throw': return { t: 'throw', power, spin, ...(['over', 'side', 'under', 'out', 'in'].includes(msg.style) && { style: msg.style }), ...(Number.isFinite(msg.x) && Number.isFinite(msg.y) && { x: between(msg.x, -1, 1), y: between(msg.y, -1, 1) }) };
    case 'bowl': return { t: 'bowl', power, spin, angle: between(msg.angle, -1, 1) };
    case 'shoot': return { t: 'shoot', power, aim: between(msg.aim, -1, 1) };
    case 'dart': return { t: 'dart', power, x: between(msg.x, -1, 1), y: between(msg.y, -1, 1) };
    case 'disc': return { t: 'disc', power, x: between(msg.x, -1, 1) };
    case 'box': return ['jab', 'hook', 'upper'].includes(msg.punch) ? { t: 'box', power, punch: msg.punch } : null;
    case 'track': return ['pump', 'flick'].includes(msg.kind) ? { t: 'track', kind: msg.kind, power } : null;
    case 'sword': return Number.isFinite(msg.dir) ? { t: 'sword', power, dir: between(msg.dir, -Math.PI, Math.PI) } : null;
    default: return null;
  }
}
const pointing = (m) => ({ x: between(m.x, -1, 1), y: between(m.y, -1, 1), draw: between(m.draw, 0, 1), steady: between(m.steady, 0, 1) });

/** Who comes after the one whose turn it is: a row number, or -1 when there are no turns to wait for. */
export function upNext(rows) {
  const now = rows.findIndex((r) => r.active), n = rows.length;
  if (n < 3 || now < 0 || rows.filter((r) => r.active).length > 1) return -1;
  for (let k = 1; k < n; k++) if (!rows[(now + k) % n].off && !rows[(now + k) % n].done) return (now + k) % n;
  return -1;
}

/** Remembers the last few sequence numbers of one phone; true the first time a number is seen. */
export function createSeen(size = 16) {
  const list = [];
  return (seq) => {
    if (!Number.isFinite(seq) || list.includes(seq)) return false;
    list.push(seq);
    if (list.length > size) list.shift();
    return true;
  };
}

/** One-way delay: half the median round trip. */
export function createLag() {
  const trips = [];
  return {
    add(ms) {
      if (!Number.isFinite(ms) || ms < 0) return;
      trips.push(ms);
      if (trips.length > ECHOES) trips.shift();
    },
    get seconds() {
      const sorted = [...trips].sort((a, b) => a - b);
      return between((sorted[sorted.length >> 1] ?? 0) / 2000, 0, MAX_LAG);
    },
  };
}

// ---------- the host ----------
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * phones: Map of real id -> {link}. players(): everyone in the room. changed(): tell phones, watchers and panels.
 * canPick(): the lobby is open. onLeaveGolf(): stop the driving range. onEnd(winners): back in the lobby.
 * party: the tournament (party.js). onResult(result, seats, humanWon): a match has just been decided, on every screen.
 */
export function createArcade({ watching, phones, players, room, sound, toast, changed, canPick, onLeaveGolf, onEnd, onResult, party, leaderName = () => null, playersHere = () => null, order = (list) => list, seenLate = () => 0, lead = () => 0, follow = () => null, lining = () => false }) {
  const $ = (id) => document.getElementById(id);
  let menu = { sport: 'golf', mode: 'any' };
  let voted = null;       // {sport, mode, options} the group has voted for: nothing else may change it before it is played
  const extras = {};      // sport -> {court: 'beach', ...}: what was chosen last from the lists of the sport, see optionsFor
  const lastMode = {};    // sport -> mode chosen last
  let justPicked = null;    // the sport whose mode was picked in the menu since the last game: no need to ask again
  const alone = new Set(); // sports whose mode somebody chose for one player: with friends it is asked again
  /** What friends picked themselves, if it still fits this many. */
  const friendMode = (id, n) => (friendsPick(id) && !(n > 1 && alone.has(id) && sidesOf(sportById(id), n)) ? fitting(id, lastMode[id], n) : null);
  let match = null;       // {n, def, mode, seats:[{pid, id, info}], sport, canvas, over, ...}
  const links = new Map(); // real id -> {lag, seen}; outlives a dropped connection
  const linkOf = (id) => {
    if (!links.has(id)) links.set(id, { lag: createLag(), seen: createSeen() });
    return links.get(id);
  };

  /** How long ago the player saw what they answer to: the way from the phone, and how old the picture on their screen is. */
  const lateBy = (id) => Math.min(MAX_LATE, linkOf(id).lag.seconds + seenLate(id));

  // ---------- panels ----------
  const ui = el('section', '');
  ui.id = 'arcadeHud';
  ui.hidden = true;
  const title = el('b'), info = el('span'), scores = el('ol', 'ac-scores'), prompt = el('div', 'ac-prompt');
  const titleCard = el('div', 'ac-title'), corner = el('div', 'ac-corner'), roomTag = el('span'), soundButton = el('button', 'sound-button'), endButton = el('button', '', 'End game'), cardWait = el('p', 'ac-wait');
  const card = el('div', 'ac-card'), cardTitle = el('h2'), table = el('table'), statsTable = el('table', 'stats'), tables = el('div', 'ac-tables');
  const replayTag = el('button', 'ac-replay', watching ? 'Replay' : 'Replay · click to skip'), veil = el('div', 'ac-loading', 'Getting ready…');
  titleCard.append(title, info);
  corner.append(roomTag, soundButton, endButton); // the room's name stays in sight; a picture of the code would lie over the game
  tables.append(table, statsTable); card.append(cardTitle, tables, cardWait);
  const call = el('div', 'ac-call'), time = el('div', 'clock ac-clock'); call.hidden = time.hidden = true; const whoHere = el('div', 'ac-here'); whoHere.hidden = true;
  const trackPick = el('div', 'ac-trackpick'); trackPick.hidden = true;
  // Each card is a picture of the real track; the chosen one plays a short silent film of it. The film lies over the picture and only shows once it runs.
  const release = document.querySelector?.('meta[name="version"]')?.content ?? '';
  const trackFile = (id, type) => `assets/tracks/${id}.${type}?v=${release}`;
  trackPick.innerHTML = `<h2></h2><p class="way" style="font-weight:800"></p><div>${KART_TRACKS.map(([id, name, a, b]) => `<div class="tp" data-mode="${id}" style="background:linear-gradient(160deg, ${b}, ${a})"><img alt="" loading="lazy" decoding="async" src="${trackFile(id, 'jpg')}"><video muted loop playsinline preload="none" tabindex="-1" aria-hidden="true" src="${trackFile(id, 'mp4')}"></video><b>${name}</b></div>`).join('')}</div><p>The host picks on their phone</p>`;
  for (const v of trackPick.querySelectorAll('video')) {
    v.muted = true; // the attribute alone does not count for a page made in script, and only silent films may start by themselves
    v.onplaying = () => { if (!v.paused) v.classList.add('runs'); };
    v.onerror = () => v.classList.remove('runs');
  }
  trackPick.querySelectorAll('img').forEach((i) => { i.onerror = () => { i.hidden = true; }; }); // the colours behind it stay
  function paintTrackPick() {
    const shown = Boolean(match?.choosing), [way, name, how] = KART_WAYS.find(([id]) => id === match?.options?.way) ?? KART_WAYS[0];
    if (shown) { trackPick.querySelector('h2').textContent = way === 'race' ? 'Pick a track' : name; trackPick.querySelector('.way').textContent = way === 'race' ? '' : how; trackPick.querySelector('div').style.display = way === 'battle' ? 'none' : ''; }
    // A grand prix: its four tracks light up, with their number. A surprise stays one.
    const prix = shown && way === 'prix', chosen = prix ? String(match.options.tracks ?? '') : '', tracks = chosen.split('-'), cup = prix && KART_CUPS.find(([, , ids]) => ids.join('-') === chosen);
    if (prix) trackPick.querySelector('.way').textContent = cup ? cup[1] : chosen === 'random' ? 'Four surprise tracks' : how;
    for (const d of trackPick.querySelectorAll('.tp')) {
      const at = tracks.indexOf(d.dataset.mode), on = shown && (prix ? at >= 0 : d.dataset.mode === match.mode), v = d.querySelector('video');
      d.classList.toggle('on', on); if (at >= 0) d.dataset.n = at + 1; else delete d.dataset.n;
      if (on && !prix && !document.hidden) { if (v.paused) v.play()?.catch(() => {}); } // no film: the picture stays
      else if (!v.paused || v.currentTime) { v.pause(); v.classList.remove('runs'); v.currentTime = 0; }
    }
  }
  document.addEventListener('visibilitychange', paintTrackPick);
  const sittingList = el('div', 'ac-sitting');
  sittingList.hidden = true;
  titleCard.append(sittingList);
  ui.append(veil, trackPick, replayTag, titleCard, scores, prompt, call, whoHere, time, corner, card);
  // Whose screen this is stands on the right, under the scores, however many rows they have. Games without that list have their own place for it (arcade.css).
  if (globalThis.ResizeObserver) new ResizeObserver(() => { whoHere.style.top = scores.offsetHeight ? `${scores.offsetTop + scores.offsetHeight + 8}px` : ''; }).observe(scores);
  $('hud').before(ui);
  replayTag.disabled = watching;
  replayTag.onclick = () => { replayTag.blur(); match?.replays?.stop(); };
  let endTimer;
  endButton.onclick = () => { // two clicks, as in golf
    const sure = endButton.textContent !== 'End game';
    clearTimeout(endTimer);
    endButton.textContent = sure ? 'End game' : party().running ? 'Click again to end the tournament' : 'Click again to end';
    if (sure) end(match?.over ? '' : 'Game ended');
    else endTimer = setTimeout(() => { endButton.textContent = 'End game'; }, 3500);
    endButton.blur();
  };

  const tiles = new Map();
  for (const sport of CATALOG) {
    const b = el('div', 'sport-tile'); // to look at: the leader picks on the phone
    b.style.setProperty('--c', sport.color);
    b.innerHTML = iconOf(sport); // our own drawing
    b.append(el('span', '', sport.name));
    tiles.set(sport.id, b);
    $('sportTiles').append(b);
  }

  function paintMenu() {
    const sport = sportById(menu.sport);
    const plan = party().planning ? party().view().sports : null;
    for (const [id, b] of tiles) {
      b.toggleAttribute('data-in', Boolean(plan?.includes(id)));
      b.dataset.order = plan?.includes(id) ? plan.indexOf(id) + 1 : '';
    }
    const people = players().filter((p) => p.connected !== false && !p.sitOut).length, now = $('sportNow'), key = `${sport.id}/${menu.mode}/${people > 1}`;
    now.hidden = !players().length || Boolean(party().planning || party().running); // a tournament says itself what comes next
    if (now.dataset.key !== key) {
      now.dataset.key = key;
      now.style.setProperty('--c', sport.color);
      now.innerHTML = iconOf(sport); // our own drawing
      const shared = people > 1 && familyOf(sport.id), mode = shared ? 'Everybody votes which one' : groupVotes(sport, people) ? 'Everybody votes how to play' : sport.modes.length > 1 && (menu.mode !== 'normal' || people > 1) ? modeOf(sport, menu.mode, people) : '', words = el('span', '', `Next: ${pickName(sport, people)}`);
      words.append(el('small', '', mode ? `${mode}. Walk to a game to pick it.` : 'Walk to a game to pick it.'));
      now.append(words);
    }
  }

  /** Friends at other computers: says whose picture this is, so that nobody drives along with the wrong kart. */
  let hereKey = '', hereTimer;
  function paintHere(at) {
    const key = at ? match.seats.map((s, i) => `${s.info.name}/${s.info.color}/${at.has(i)}`).join() : '';
    if (key === hereKey) return;
    hereKey = key; whoHere.hidden = !at; clearTimeout(hereTimer); whoHere.removeAttribute('data-short');
    if (!at) return;
    hereTimer = setTimeout(() => whoHere.setAttribute('data-short', ''), 12000); // by then everybody knows; the names here stay
    const chip = (s) => { const n = el('b', '', s.info.name); n.style.setProperty('--c', s.info.color); return n; }, mine = match.seats.filter((_, i) => at.has(i)), far = match.seats.filter((_, i) => !at.has(i));
    whoHere.replaceChildren(el('span', '', 'This screen:'), ...mine.map(chip), el('span', 'far', 'Other screens:'), ...far.map((s) => { const c = chip(s); c.className = 'far'; return c; }));
  }

  let shownHud = '';
  function paintHud() {
    const { clock, ...hud } = match?.sport?.hud() ?? {}; // clock: the seconds left, for games against time
    if (!hud.scores) return;
    showClock(time, match.over ? null : clock, true);
    const paused = !watching && !match.seats.some((s) => here(s)), at = seatsHere(match), ours = wordsHere(hud, at);
    const words = paused ? 'Waiting for everyone’s phone' : match.over ? '' : ours.prompt;
    const key = JSON.stringify([hud, words, ours.call, match.over]);
    paintHere(at);
    if (key === shownHud) return;
    shownHud = key;
    title.textContent = hud.title;
    info.textContent = hud.info;
    prompt.textContent = words;
    prompt.hidden = !words;
    const [big = '', how = '', now = false, huge = false] = (!match.over && ours.call) || [], text = `${big}|${how}`; // one big word for right now
    call.hidden = !big; if (call.dataset.text !== text) { call.dataset.text = text; call.replaceChildren(el('b', '', big), el('span', '', how)); } call.toggleAttribute('data-now', Boolean(now)); call.toggleAttribute('data-huge', Boolean(huge));
    const next = match.over ? -1 : upNext(hud.scores);
    scores.toggleAttribute('data-many', hud.scores.length > 4);
    scores.replaceChildren(...hud.scores.map((s, i) => {
      const li = el('li', `${s.active ? 'now' : ''} ${s.off ? 'off' : ''} ${i === next ? 'next' : ''}`);
      li.style.setProperty('--c', s.color);
      li.append(el('b', '', s.name), el('span', '', s.text));
      return li;
    }));
  }

  /** What everybody did, once the match is over. A broken count never spoils the results. */
  function statsNow() {
    if (!match?.over) return null;
    if (watching) return match.stats ?? null;
    if (match.stats === undefined) { try { match.stats = cleanStats(match.sport?.stats?.(), match.seats.map((s) => s.pid)); } catch (err) { console.error(err); match.stats = null; } }
    return match.stats;
  }

  function paintCard() {
    const result = match?.over && match.sport?.result();
    card.hidden = !result;
    if (!result) return;
    const stats = statsNow();
    card.toggleAttribute('data-wide', Boolean(stats) && result.rows.length + stats.rows.length > 8);
    paintStats(statsTable, stats, (id) => match.seats.find((s) => s.pid === id)?.info);
    const rival = beatenBy(result);
    cardTitle.textContent = rival && !watching && !result.headline ? `You lost to ${rival}` : result.title;
    cardWait.textContent = `${leaderName() ?? 'The host'} picks what’s next on their phone`;
    table.replaceChildren(...result.rows.map((r) => {
      const row = el('tr', r.winner ? 'win' : '');
      if (r.cpu === true) row.classList.add('cpu');
      else if (r.cpu === false) { row.classList.add('real'); if (typeof r.color === 'string') row.style.setProperty('--c', r.color); }
      const name = el('td', '', r.name); if (r.cpu === true) name.append(el('small', 'cpu-tag', 'CPU'));
      row.append(name, el('td', '', r.text));
      return row;
    }));
  }

  function paint() {
    paintMenu();
    ui.hidden = !match; ui.dataset.sport = match?.def.id ?? '';
    veil.hidden = !match || Boolean(match.sport && !match.warming) || Boolean(match.choosing);
    if (trackPick) { trackPick.hidden = !match?.choosing; paintTrackPick(); }
    if (!veil.hidden && match) { const karts = match.def.id === 'karts', want = karts ? 'kart' : 'other'; if (veil.dataset.kind !== want) { veil.dataset.kind = want; veil.replaceChildren(...(karts ? [el('b', '', 'Getting the karts ready'), el('span', 'ac-load-bar'), el('small', '', 'Next: make your kart on your phone')] : [el('b', '', 'Getting ready…'), el('span', 'ac-load-bar')])); } }
    titleCard.hidden = scores.hidden = !match?.sport || Boolean(match.warming);
    const waits = waitingWords();
    const sittingNames = match ? players().filter((p) => p.sitOut || match.seats.some((s) => s.id === p.id && s.out)).map((p) => p.name) : [];
    sittingList.hidden = !sittingNames.length && !waits.length;
    const sittingText = [...sittingNames.map((name) => name + ' · sitting out'), ...waits.map(([name, how]) => `${name} · ${how === 'soon' ? 'coming in' : 'in the next game'}`)].join(', ');
    if (sittingList.textContent !== sittingText) sittingList.textContent = sittingText;
    if (!match?.sport) prompt.hidden = true;
    roomTag.textContent = `Room ${room()}`; endButton.hidden = watching || phones.size > 0; // only when no phone is left to do it
    $('view').style.visibility = match?.sport ? 'hidden' : '';
    paintCard();
  }

  // ---------- the menu ----------
  function pick(sportId, mode) {
    if (watching || match || !canPick()) return;
    voted = null;
    const friends = players().filter((p) => p.connected !== false && !p.sitOut).length >= 2;
    const fixed = friends && sportId !== 'karts' && !friendsPick(sportId);
    if (fixed && mode && sportId === menu.sport) return; // with friends the mode is not theirs to change
    if (friends && mode && sportId !== 'karts' && !fitting(sportId, mode, activePlayers(players()).length)) return; // a level of the computer, or too many people for it
    const next = cleanChoice(sportId, (fixed ? groupMode(sportId, activePlayers(players()).length) : null) ?? mode ?? (friends ? friendMode(sportId, activePlayers(players()).length) : lastMode[sportId]) ?? (friends ? groupMode(sportId, activePlayers(players()).length) : null) ?? usualMode(sportId, activePlayers(players()).length));
    if (next && mode) justPicked = next.sport;
    if (next && mode && !fixed) { lastMode[next.sport] = next.mode; alone[friends ? 'delete' : 'add'](next.sport); } // a choice of their own stays
    if (!next || (next.sport === menu.sport && next.mode === menu.mode)) return;
    menu = next;
    if (menu.sport !== 'golf') onLeaveGolf();
    changed();
  }

  // ---------- a match ----------
  const here = (seat) => !seat.out && phones.has(seat.id) && players().some((p) => p.id === seat.id);
  const publicOf = (p, pid) => ({ id: pid, name: p.name, color: p.color, avatar: p.avatar, connected: true, handed: p.handed === 'left' ? 'left' : 'right' });

  const aliasOf = (s) => players().find((p) => p.name === s.info.name && p.color === s.info.color)?.id;
  /** With friends at other computers: the seats (numbers) of the people at this one. Null shows everybody. */
  function seatsHere(m) {
    const mine = playersHere(), idOf = (s) => s.id ?? players().find((p) => p.name === s.info.name && p.color === s.info.color)?.id; // a friend's computer only knows public names
    if (!mine) return null;
    const list = m.seats.flatMap((s, i) => (mine.has(idOf(s)) ? [i] : []));
    if (!list.length && m.seats.length > 1) { const who = follow(mine), i = who ? m.seats.findIndex((s) => idOf(s) === who) : -1; if (i >= 0) return new Set([i]); } // only people who watch: the one they picked
    return list.length && list.length < m.seats.length ? new Set(list) : null; // a screen with no player of its own shows the whole game, never an empty picture
  }
  /** The sport on a new canvas. `mine.info` holds public ids only. game: the match that is going on, when only the picture is made again. */
  function build(mine, game) {
    // Behind every panel, in the place of the golf course.
    mine.canvas = el('canvas', 'ac-view');
    $('view').after(mine.canvas);
    mine.started ??= mine.seats.length;
    const before = warm.until;
    mine.sport = mine.module.createSport({
      ...mine.options, options: mine.options ?? {}, sportId: mine.def.id, mode: mine.mode, canvas: mine.canvas, watching, sound, toast,
      players: mine.seats.map((s) => ({ ...s.info })), started: mine.started, ...(game && { game }),
      here: () => seatsHere(mine), lining: () => mine.seats.some((s) => s.id && !s.out && lining(s.id)),
      lead(pid) { const s = watching && mine.seats.find((q) => q.pid === pid); return s ? lead(aliasOf(s)) : 0; }, // see near.js
      send(pid, msg) {
        const seat = mine.seats.find((s) => s.pid === pid);
        if (seat && !seat.out && match === mine) phones.get(seat.id)?.link.send(msg);
      },
    });
    mine.replays = null;
    try { mine.replays = attachReplays({ sport: mine.sport, module: mine.module, file: mine.def.file, sound }); } catch (err) { console.error(err); } // a game without replays is still a game
    shownHud = '';
    // The loading screen stays (and keeps moving) until the graphics card is ready, so that play never begins with a frozen picture.
    const mark = warm.until;
    mine.warming = mark !== before && mark;
    if (mine.warming) mark.then(() => { if (match === mine && mine.warming === mark) { mine.warming = null; changed(); } });
  }
  /** Somebody new is in the match: the same match goes on, in a picture with room for everybody. */
  function grow(mine) {
    // A watching screen only mirrors: its own copy has too few places, and the next picture from the other computer fills a new one.
    const game = watching ? undefined : mine.sport.game;
    scrap(mine);
    build(mine, game);
    if (!watching) for (const s of mine.seats) if (!here(s)) mine.sport.setConnected(s.pid, false);
  }
  /** Loads the sport. */
  async function open(mine) {
    justPicked = null;
    try {
      const module = await import(`./sports/${mine.def.file}.js`);
      if (match !== mine) return;
      // Let the loading screen be painted before the game is built, so it is never a blank wait.
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
      if (match !== mine) return;
      mine.module = module;
      build(mine);
      if (!watching) for (const s of mine.seats) if (s.out) mine.sport.setConnected(s.pid, false);
      sync();
      changed();
    } catch (err) {
      console.error(err);
      if (match === mine) failed();
    }
  }
  function failed() {
    if (watching) return close(); // the next snapshot tries again
    if (party().running && !match.over) party().score([]); // nobody gets points; the evening goes on
    match.over = true;
    end('Sorry, that game stopped working');
  }

  function scrap(old) {
    try { old.sport?.dispose(); } catch (err) { console.error(err); }
    // A page may only have a few WebGL contexts; do not wait for the garbage collector.
    try { old.canvas?.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* never had one */ }
    old.canvas?.remove();
  }
  function close() {
    const old = match;
    match = null;
    if (!old) return;
    scrap(old);
    clearTimeout(endTimer);
    endButton.textContent = 'End game';
  }

  /** The computer's name when it beat everybody here, otherwise ''. */
  function beatenBy(result) {
    const names = match.seats.map((s) => s.info.name), top = result.rows.filter((r) => r.winner);
    return top.length && !top.some((r) => names.some((n) => String(r.name).includes(n))) ? String(top[0].name) : '';
  }

  /** A module names its places by public id; the tournament needs the real ones. */
  const named = (r) => (r?.places ? { ...r, places: r.places.map((g) => g.map((pid) => match.seats.find((s) => s.pid === pid)?.id).filter(Boolean)) } : r);

  /** Tells the page once that somebody has won. */
  function decided() {
    match.over = true;
    const result = named(match.sport.result());
    const stats = watching ? null : statsNow();
    onResult(result, match.seats, !beatenBy(result), stats && { labels: stats.labels, rows: stats.rows.map((r) => ({ ...r, id: match.seats.find((s) => s.pid === r.id)?.id })) });
  }

  // ---------- somebody new while a game is running ----------
  /** In the room and never in this match. Whoever chose to sit out when it began has already picked the next one. */
  const newcomers = () => (!match || watching || match.choosing || match.over ? [] : players().filter((p) => phones.has(p.id) && !p.sitOut && !match.excluded?.includes(p.id) && !match.seats.some((s) => s.id === p.id)));
  /** 'soon': they come in at the next good moment. 'next': this one goes on without them. null: they play, or sit out. */
  function waitOf(id) {
    if (!match || watching || match.choosing || match.over) return null;
    const p = players().find((q) => q.id === id), seat = match.seats.find((s) => s.id === id);
    if (!p || p.sitOut || (seat && !seat.out)) return null;
    if (seat || match.excluded?.includes(id)) return 'next';
    return match.waits?.get(id) ?? (match.sport && !match.sport.join ? 'next' : 'soon');
  }
  const waiting = () => (match && !watching ? players().filter((p) => phones.has(p.id) && waitOf(p.id) === 'next') : []);
  /** What the big screens say about them: [[name, how], ...]. */
  const waitingWords = () => (watching ? match?.waitWords ?? [] : match ? players().filter((p) => phones.has(p.id) && waitOf(p.id)).map((p) => [p.name, waitOf(p.id)]) : []);
  /** Asks the sport (see `join` in docs/SPORTS.md). It says when the moment is good, or that they have to wait for the next game. */
  function letIn(mine) {
    if (mine.over || mine.replays?.active) return;
    let grown = false, news = false;
    for (const p of newcomers()) {
      const pid = `p${mine.seats.length}`, info = publicOf(p, pid), how = mine.sport.join && mine.seats.length < MAX_PLAYERS ? mine.sport.join({ ...info }) : null;
      mine.waits ??= new Map();
      if (how === true) {
        mine.seats.push({ pid, id: p.id, info, on: true, told: '' }); mine.waits.delete(p.id); grown = true;
        toast(`${p.name} is in! Playing from now on`, 2200);
      } else {
        const word = how === false ? 'soon' : 'next';
        if (mine.waits.get(p.id) !== word) { mine.waits.set(p.id, word); news = true; if (word === 'next') toast(`${p.name} is in the next game`, 2200); }
      }
    }
    if (grown) grow(mine);
    if (grown || news) changed();
  }

  /** The same game from the start, with everybody who is here now. Not in a tournament, and not while a kart track is being picked. */
  /** One person against computers may stop the clock. With friends in the game nobody can. */
  const canPause = (mine) => Boolean(mine?.sport) && !mine.over && !mine.choosing && mine.seats.filter((s) => s.id && !s.out).length === 1;
  const pausedNow = (mine) => (watching ? Boolean(mine?.paused) : Boolean(mine?.paused) && canPause(mine));
  const canRestart = () => Boolean(match?.sport) && !watching && !match.over && !party().running;
  function restart() {
    if (!canRestart()) return false;
    const { mode, def, options } = match, picked = lastMode[def.id];
    if (!begin()) return false;
    match.mode = mode; match.options = options; if (picked === undefined) delete lastMode[def.id]; else lastMode[def.id] = picked;
    if (match.choosing) { match.choosing = false; menu = { sport: def.id, mode }; open(match); }
    toast('Starting again!', 1500); changed();
    return true;
  }

  function begin() {
    const roster = order(rosterFor(players(), phones)); // the teams are in the order, see teams.js
    const def = sportById(menu.sport);
    if (!watching && !roster.length && players().some((p) => p.sitOut)) toast(NOBODY_PLAYING, 3000);
    if (watching || !def.file || !roster.length) return false;
    close();
    const seats = roster.map((p, i) => ({ pid: `p${i}`, id: p.id, info: publicOf(p, `p${i}`), on: true, told: '' }));
    const mode = (voted?.sport === menu.sport ? voted.mode : null) ?? (friendMode(menu.sport, roster.length) === menu.mode ? menu.mode : null) ?? groupMode(menu.sport, roster.length) ?? menu.mode; // friends play the standard mode, or what they picked
    match = { n: Date.now(), def, mode, options: cleanOptions(def, mode, voted?.sport === def.id ? voted.options : extras[def.id]), seats, excluded: players().filter((p) => p.sitOut).map((p) => p.id), sport: null, canvas: null, over: false, wait: RESULT_WAIT, tell: 0, ping: 0 };
    // Karts: first the leader picks the track on a screen of its own, then the garage, then the race.
    if (def.id === 'karts' && !party().running && !voted) { match.choosing = true; match.mode = lastMode.karts ?? 'park'; menu = { sport: 'karts', mode: match.mode }; changed(); return true; }
    changed();
    open(match);
    return true;
  }

    /** The kart race has not begun while the track is being picked, so the grid can still change. */
  function prepareKarts() {
    if (!match?.choosing) return true;
    const keep = match.seats.filter((s) => !s.out);
    const returning = rosterFor(players(), phones).filter((p) => match.excluded?.includes(p.id) || !match.seats.some((s) => s.id === p.id)); // also somebody who came in just now
    if (!keep.length && !returning.length) { toast(NOBODY_PLAYING, 3000); return false; }
    if (keep.length !== match.seats.length || returning.length) {
      const keptPlayers = keep.map((s) => players().find((p) => p.id === s.id)).filter(Boolean);
      // Keep a disconnected player who did not sit out, as before.
      const combined = [...keep.map((s) => ({ id: s.id, p: keptPlayers.find((p) => p.id === s.id), s })), ...returning.map((p) => ({ id: p.id, p, s: null }))];
      match.seats = combined.slice(0, MAX_PLAYERS).map(({ id, p, s }, i) => {
        const pid = 'p' + i;
        return s ? { ...s, pid, info: { ...s.info, id: pid }, told: '' } : { pid, id, info: publicOf(p, pid), on: true, told: '' };
      });
      match.excluded = players().filter((p) => p.sitOut).map((p) => p.id);
    }
    return true;
  }

  /** A grand prix on four tracks nobody knows: drawn here, when it begins, so that every screen gets the same. */
  function surprise(m) { if (m.options?.tracks === 'random') m.options = { ...m.options, tracks: drawTracks() }; }

  function end(words) {
    if (!match) return;
    const decidedAlready = match.over;
    let winners = [];
    try { if (decidedAlready) winners = placesFrom(named(match.sport?.result()), match.seats.map((s) => ({ id: s.id, name: s.info.name })))[0] ?? []; } catch (err) { console.error(err); }
    close();
    if (words) toast(words, 1600);
    if (!decidedAlready) party().stop();
    onEnd(winners);
    changed();
  }

  /** After anybody came or went. */
  function seatedOutToast(seat) { return seat.info.name + ' is sitting out'; }

  function sync() {
    if (watching) return;
    if (!match) { // many people: the short version, until somebody picks another
      if (voted) return;
      const n = players().filter((p) => p.connected !== false && !p.sitOut).length, group = friendMode(menu.sport, n) ?? groupMode(menu.sport, n);
      if (canPick() && group) menu = { sport: menu.sport, mode: group };
      else if (canPick() && !lastMode[menu.sport]) menu = { sport: menu.sport, mode: usualMode(menu.sport, n) };
      return;
    }
    for (const seat of match.seats) {
      const on = here(seat);
      if (on !== seat.on) {
        seat.on = seat.info.connected = on;
        seat.told = '';
        match.sport?.setConnected(seat.pid, on);
        if (seat.out && players().some((p) => p.id === seat.id)) toast(seatedOutToast(seat), 1600); // a lost phone: see comings.js
      }
      const player = players().find((p) => p.id === seat.id);
      const handed = player?.handed === 'left' ? 'left' : 'right';
      if (player && handed !== seat.info.handed) {
        seat.info.handed = handed;
        match.sport?.setHanded?.(seat.pid, handed);
      }
    }
  }

  const playOf = (seat) => {
    const { yourTurn, detect, prompt: words, status, note, buttons, handed, stroke, garage, rink, run, hoops, slope, pitches, pad, leap } = match.sport.phoneState(seat.pid);
    const replay = Boolean(match.replays?.active); // it plays to the end, unless somebody skips it
    return { yourTurn: yourTurn && !replay, detect, prompt: replay ? 'Watch the replay!' : words, status, ...(note && !replay && { note }), buttons: replay ? [] : buttons, handed: handed ?? seat.info.handed, stroke, ...(pitches && !replay && { pitches }), replay, ...(pad && !replay && { pad }), ...(leap && !replay && { leap }), ...(hoops && !replay && { hoops }), ...(run && !replay && { run }), ...(slope && !replay && { slope }), ...(rink && !replay && { rink }), ...(garage && { garage: { taken: garage.taken, level: garage.level } }) };
  };

  /** True when the message was for the menu or a sport, and golf must not see it. */
  function input(id, msg, leading) {
    if (msg.t === 'pick' && msg.options && typeof msg.options === 'object') { // from the lists of a sport; only what it has
      const def = sportById(msg.sport);
      if (leading && match?.choosing && def === match.def) { extras[def.id] = cleanOptions(def, match.mode, { ...extras[def.id], ...msg.options }); match.options = extras[def.id]; changed(); } // karts: what to play, before the track
      else if (leading && !match && canPick() && def) { extras[def.id] = cleanOptions(def, menu.mode, { ...extras[def.id], ...msg.options }); changed(); }
      return true;
    }
    if (msg.t === 'pick') { if (leading && match?.choosing && msg.sport === 'karts') { const next = cleanChoice('karts', msg.mode); if (next) { menu = next; match.mode = next.mode; changed(); } return true; } if (leading) pick(msg.sport, msg.mode); return true; }
    if (msg.t === 'hand') {
      const player = players().find((p) => p.id === id);
      if (player && ['left', 'right'].includes(msg.handed)) { player.handed = msg.handed; changed(); }
      return true;
    }
    if (msg.t === 'echo') { linkOf(id).lag.add(performance.now() - msg.at); return true; }
    // The driving range belongs to golf.
    if (!match && menu.sport !== 'golf' && canPick() && ['practice', 'range'].includes(msg.t)) return true;
    if (!match) return false;
    if (msg.t === 'start' && leading && match?.choosing) { if (!prepareKarts()) return true; match.choosing = false; match.mode = menu.mode; lastMode.karts = menu.mode; surprise(match); open(match); changed(); return true; }
    if (['start', 'end', 'kick', 'promote', 'chat', 'react', 'avatar'].includes(msg.t)) return false;
    if (msg.t === 'restart') { if (leading) restart(); return true; }
    if (msg.t === 'next') { if (leading && match.over && !party().running) begin(); else if (leading && match.over) end(); return true; }
    if (msg.t === 'pause') { if (match.seats.some((s) => s.id === id && !s.out) && Boolean(match.paused) !== (msg.on === true)) { match.paused = msg.on === true && canPause(match); changed(); } return true; }
    if (msg.t === 'skip') { if (match.seats.some((s) => s.id === id && !s.out)) match.replays?.stop(); return true; }
    if (match.seats.some((s) => s.id === id && s.out) || (!match.seats.some((s) => s.id === id) && players().some((p) => p.id === id && p.sitOut))) {
      if (Number.isFinite(msg.seq)) phones.get(id)?.link.send({ t: 'swingAck', seq: msg.seq });
      if (msg.t === 'name') return false;
      return true;
    }
    if (msg.t === 'aim' || msg.t === 'guard' || msg.t === 'blade' || msg.t === 'steer' || msg.t === 'slide' || msg.t === 'run' || msg.t === 'reel' || msg.t === 'leap') { // no answer needed: the next one is on its way
      const seat = match.over ? null : match.seats.find((s) => s.id === id), clean = seat && match.sport && cleanInput(msg, match.def.inputs);
      if (clean && !match.replays?.active && !pausedNow(match)) match.sport.input(seat.pid, clean, lateBy(id));
      return true;
    }
    if (!Number.isFinite(msg.seq)) return true; // golf's own messages
    phones.get(id)?.link.send({ t: 'swingAck', seq: msg.seq }); // also for a repeat: the first answer may be lost
    const seat = match.seats.find((s) => s.id === id);
    if (!seat || !match.sport || match.over || !linkOf(id).seen(msg.seq)) return true;
    const clean = cleanInput(msg, match.def.inputs, msg.t === 'button' ? match.sport.phoneState(seat.pid).buttons : []);
    if (clean && !match.replays?.active && !pausedNow(match)) match.sport.input(seat.pid, clean, lateBy(id));
    return true;
  }

  /** On a friend's computer: what a phone beside it did. Only the picture here uses it. */
  function near(as, msg) {
    if (!watching || !match?.sport?.near || match.over || match.replays?.active) return;
    const seat = match.seats.find((s) => aliasOf(s) === as); if (seat && msg.t === 'arm') { const arm = cleanArm(msg); if (arm) setArm(seat.pid, arm); return; }
    const clean = seat && (msg.t === 'button' ? cleanInput(msg, match.def.inputs, [{ id: String(msg.id).slice(0, 20) }]) : cleanInput(msg, match.def.inputs));
    if (clean) try { match.sport.near(seat.pid, clean); } catch (err) { console.error(err); }
  }

  function frame(dt) {
    if (!match?.sport || match.warming) return;
    const mine = match;
    try {
      const anyone = watching || mine.seats.some(here);
      const paused = pausedNow(mine), replaying = paused ? Boolean(mine.replays?.active) : Boolean(mine.replays?.tick(dt));
      ui.toggleAttribute('data-paused', paused);
      ui.toggleAttribute('data-replay', replaying);
      // At the very start the game waits until everybody's phone is lined up. Whoever comes in later does that on their own.
      const early = Date.now() - mine.n < LINE_WAIT && mine.seats.some((s) => s.id && !s.out && lining(s.id));
      if (!replaying) mine.sport.update(anyone && !early && !paused ? dt : 0);
      if (!watching) letIn(mine);
      if (!watching) {
        if ((mine.ping -= dt) <= 0) {
          mine.ping = [...mine.seats].some((s) => here(s) && !linkOf(s.id).lag.seconds) ? 0.25 : 1;
          for (const s of mine.seats) { phones.get(s.id)?.link.send({ t: 'echo', at: performance.now() }); mine.sport.setLate?.(s.pid, lateBy(s.id), seenLate(s.id)); }
        }
        if ((mine.tell -= dt) <= 0) {
          mine.tell = 0.04;
          for (const s of mine.seats) {
            if (s.out) continue;
              const play = playOf(s), key = JSON.stringify(play);
            if (key === s.told || !phones.has(s.id)) continue;
            s.told = key;
            phones.get(s.id).link.send({ t: 'sport', play });
          }
        }
        if (!mine.over && !replaying && mine.sport.result() && (mine.wait -= dt) <= 0) { decided(); changed(); }
      }
      paintHud();
    } catch (err) {
      console.error(err);
      failed();
    }
  }

  /** Extra fields for the state message of one phone. */
  function stateFor(id) {
    if (!match) return { menu, options: cleanOptions(sportById(menu.sport), menu.mode, voted?.sport === menu.sport ? voted.options : extras[menu.sport]) };
    const found = match.seats.find((s) => s.id === id);
    const seat = found && !found.out ? found : null;
    const play = seat && match.sport ? playOf(seat) : null;
    if (seat && play) seat.told = JSON.stringify(play);
    return {
      menu, phase: 'sport', yourTurn: false, ...(match.choosing && match.options && { options: match.options }),
      sport: { id: match.def.id, n: match.n, loading: !match.sport, choosing: Boolean(match.choosing), playing: Boolean(seat), wait: waitOf(id), over: match.over, canPause: Boolean(seat) && canPause(match), paused: pausedNow(match), title: match.over ? match.sport?.result()?.title : '', stats: seat ? mine(seat.pid) : null, won: Boolean(match.over && seat && wins(seat)), play },
    };
  }

  /** One person's own numbers, for their phone: [[what, how many], ...] */
  function mine(pid) { const s = statsNow(), row = s?.rows.find((r) => r.id === pid); return row ? s.labels.map((l, i) => [l, row.values[i]]) : null; }

  /** Did they win it, alone or with their team? */
  function wins(seat) { const r = match.sport?.result(); return Boolean(r) && (r.places ? r.places.length > 1 && r.places[0].includes(seat.pid) : r.rows.length > 1 && r.rows.some((q) => q.winner && String(q.name).split(/\s*(?:&|,|\+| and )\s*/).includes(seat.info.name))); }

  const snapshot = () => ({
    menu,
    arcade: match && { choosing: Boolean(match.choosing), n: match.n, id: match.def.id, mode: match.mode, ...(match.options && { options: match.options }), over: match.over, stats: statsNow(), started: match.started ?? match.seats.length, waits: waitingWords(), players: match.seats.map((s) => s.info), replay: Boolean(match.replays?.active), paused: pausedNow(match), snap: match.sport?.snapshot() ?? null },
  });

  /** On a watching screen. Everything comes from another computer, so nothing is taken on trust. */
  function applySnapshot({ menu: rawMenu, arcade: s }) {
    const before = JSON.stringify([menu, match?.n, match?.over]);
    menu = cleanChoice(rawMenu?.sport, rawMenu?.mode) ?? menu;
    const def = s && sportById(s.id);
    if (!def?.file || !Array.isArray(s.players)) close();
    else {
      const what = cleanOptions(def, s.mode, s.options), choosing = s.choosing === true;
      if (match?.n === s.n && match.choosing && choosing) { // karts: the track that would be raced now, until the host has decided
        if (match.mode !== s.mode || JSON.stringify(match.options) !== JSON.stringify(what)) { match.mode = s.mode; match.options = what; changed(); }
        return;
      }
      // Never keep a picture of another track, court or way to play than the one the host's computer has.
      if (match?.n !== s.n || match.choosing !== choosing && (match.choosing || choosing) || match.mode !== s.mode || JSON.stringify(match.options) !== JSON.stringify(what)) {
        close();
        const seats = s.players.slice(0, MAX_PLAYERS).map((info) => ({ pid: info.id, id: null, info }));
        match = { n: s.n, def, mode: s.mode, options: what, seats, sport: null, canvas: null, over: false, choosing };
        if (choosing) { changed(); return; }
        open(match);
      }
      const words = (Array.isArray(s.waits) ? s.waits : []).slice(0, MAX_PLAYERS).filter((w) => Array.isArray(w) && typeof w[0] === 'string').map(([name, how]) => [name.slice(0, 14), how === 'soon' ? 'soon' : 'next']);
      if (JSON.stringify(words) !== JSON.stringify(match.waitWords ?? [])) { match.waitWords = words; paint(); }
      if (match.started === undefined && Number.isInteger(s.started) && s.started > 0 && s.started <= s.players.length) match.started = s.started;
      if (s.players.length > match.seats.length && match.seats.length < MAX_PLAYERS && !match.replays?.active) { // somebody new came in there
        match.seats.push(...s.players.slice(match.seats.length, MAX_PLAYERS).map((info) => ({ pid: info.id, id: null, info })));
        if (match.sport) try { grow(match); } catch (err) { console.error(err); return close(); }
      }
      if (match.sport && s.snap) {
        try {
          if (!match.replays?.active) match.sport.applySnapshot(s.snap);
          match.replays?.follow(s.replay === true); match.paused = s.paused === true;
          s.players.forEach((p, i) => {
            const seat = match.seats[i];
            if (seat && p.handed !== seat.info.handed) { seat.info = p; match.sport.setHanded?.(p.id, p.handed); }
          });
          if (s.over && s.stats) match.stats = cleanStats(s.stats, match.seats.map((q) => q.pid));
          if (s.over && !match.over && !match.replays?.active && match.sport.result()) decided();
        } catch (err) { console.error(err); close(); }
      }
    }
    if (JSON.stringify([menu, match?.n, match?.over]) !== before) changed();
  }

  addEventListener('resize', () => { try { match?.sport?.resize(); } catch (err) { console.error(err); } });

  function sitOut(id) {
    if (!match || watching) return;
    const seat = match.seats.find((s) => s.id === id);
    if (seat && !seat.out) {
      seat.out = true;
      if (!match.excluded) match.excluded = [];
      if (!match.excluded.includes(id)) match.excluded.push(id);
      sync();
    } else if (!seat) {
      if (!match.excluded) match.excluded = [];
      if (!match.excluded.includes(id)) match.excluded.push(id);
    }
  }

  return {
    sitOut, restart, canRestart,
    /** Everybody who waits for the next game although they want to play. */
    waiting,
    /** Watching this game, even after asking to join the next one. Before a kart race starts they can still get in. */
    satOut(id) {
      if (!match || match.choosing) return false;
      const seat = match.seats.find((s) => s.id === id);
      return seat ? Boolean(seat.out) : Boolean(match.excluded?.includes(id));
    },
    get active() { return Boolean(match); },
    get menu() { return menu; },
    get justPicked() { return justPicked === menu.sport; },
    forgetPick() { justPicked = null; }, // golf has begun
    restore(raw) { menu = cleanChoice(raw?.sport, raw?.mode) ?? menu; if (![1, 4, MAX_PLAYERS].some((n) => usualMode(menu.sport, n) === menu.mode)) lastMode[menu.sport] = menu.mode; },
    /** False when golf is chosen: main.js starts that itself. */
    /** Starts one particular sport, for a tournament. */
    play(id, mode, chosen = false, options = null) { const next = cleanChoice(id, mode); if (!next || match) return false; menu = next; voted = chosen ? { ...next, options } : null; return sportById(id).file ? begin() : true; },
    lastMode: (id) => lastMode[id] ?? null,
    /** What would be played now, with the lists of the sport. */
    plan: () => ({ ...menu, options: cleanOptions(sportById(menu.sport), menu.mode, voted?.sport === menu.sport ? voted.options : extras[menu.sport]) }),
    /** What the group has voted for, or null: the usual rules again. */
    choose(id, mode, options = null) { const next = id ? cleanChoice(id, mode) : null; voted = next && { ...next, options }; if (next) { menu = next; if (menu.sport !== 'golf') onLeaveGolf(); } },
    pick,
    start() { if (menu.sport === 'golf') return false; if (match?.choosing) { if (!prepareKarts()) return true; match.choosing = false; match.mode = menu.mode; lastMode.karts = menu.mode; surprise(match); open(match); changed(); return true; } if (!match) begin(); return true; },
    end: () => end(match?.over ? '' : 'Game ended'),
    /** The people in this game, or null. */
    playing: () => (match ? match.seats.filter((s) => !s.out && s.id).map((s) => s.id) : null),
    choosing: () => Boolean(match?.choosing),
    round: () => (match?.sport && !match.over ? match.n : null),
    seatOf: (id) => match?.seats.find((s) => s.id === id)?.pid ?? null,
    input, near, lateBy, sync, frame, paint, stateFor, snapshot, applySnapshot,
    debug: () => match?.sport?.debug, // for the end-to-end tests
  };
}
