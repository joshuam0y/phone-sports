import { createAwake } from './awake.js';
import { hasTeams, inOrder, swapped, teamsOf } from './teams.js';
import { createHeartbeat } from './heartbeat.js';
import { createComings, createNews } from './comings.js';
import { cleanArm, setArm } from './arm-live.js';
import { surfaceAt } from './course.js';
import { createCrowd } from './crowd.js';
import { CLUBS, launch, stepBall } from './physics.js';
import { drawHole, holeKey } from './hole-map.js';
import { far, farParts, fliesWords, mph, readShot, stopsWords } from './units.js';
import { tipOf } from './tips.js';
import { createReadyCard } from './ready-card.js';
import { CONTESTS, bestOf, contestBoard, contestOf, shown } from './golf-games.js';
import { powerNeeded, shapeOf, slopeWords, swingWords, tipFor, landing } from './advice.js';
import * as rules from './rules.js';
import { cleanStats } from './tally.js';
import { paintStats } from './stats-table.js';
import { NOBODY_PLAYING, activePlayers, nobodyPlaying, golfStep, startGolfRound, golfConnect, golfSitOut, golfAdd, endGolfRound, golfAdvance } from './sitout.js';
import { createScene } from './scene.js';
import { createArcade } from './arcade.js';
import { groupVotes, soloModes, sportById } from './catalog.js';
import { familyOf, spotOf } from './groups.js';
import { createLobby } from './lobby.js';
import { popular } from './plaza.js';
import { createPractice } from './plaza-practice.js';
import { lessonKeys } from './lessons.js';
import { createParty } from './party.js';
import { golfPlaces, placesFrom, tourMode } from './tournament.js';
import { throwConfetti } from './confetti.js';
import { PLANS, createRun, createTape } from './replay.js';
import { host, joinAsWatcher, cleanCode, randomCode } from './net.js';
import { createSlowWatch, createSlowSign, slowWords } from './slow-sign.js';
import { playout } from './playout.js';
import { cleanAvatar } from './avatar.js';
import { REACTIONS, besideCard, cleanText, createLimiter, FAN } from './chat.js';
import { VERSION, watchForUpdates } from './update.js';
import * as sound from './sound.js';
import { startScreenVoice, answerVoice, voiceMessage, voiceLeft, voiceScreen, voiceScreenLeft, SCREEN } from './voice-screen.js';
import { createWatch, createFanRow } from './watch.js';
import { createOpening, forStrangers, isOpenId } from './open-room.js';
import { createFinder } from './find-room.js';
import { createDoor, hostQuestion } from './door.js';
import { createVoteRoom } from './vote-room.js';
import { cleanRecords, createRecordBoard, createRecords } from './records.js';
import { drawAvatar } from './avatar-flat.js';
import { homesFor, peopleHere, cleanHomes, loudness, cleanAt } from './homes.js';
import { createBubbles } from './bubbles.js';
import { intensityOf } from './venue-music.js';
import { endLine, golfLine } from './announcer.js';
import { moveOf } from './try-moves.js';
import QR from '../vendor/qrcode.js';

const $ = (id) => document.getElementById(id);
const STEP = 1 / 120;
const FLIGHT_SPEED = 1.25; // slightly faster than life keeps turns moving
const RESULT_SECONDS = 3.2, QUICK_RESULT = 2.2; // quicker when many wait for their turn
const PRACTICE_SECONDS = 2.4; // how long a practice ball stays on camera after it stops
const SAVE_KEY = 'phone-golf-session';

const query = new URLSearchParams(location.search);
const watchCode = cleanCode(query.get('room') || query.get('watch'));
const openId = !watchCode && isOpenId(query.get('open')) ? query.get('open') : ''; // somebody's open room: no code, no names, only through the relay
const watching = Boolean(watchCode || openId);

const view = createScene($('view'));
const phones = new Map(); // player id -> {link, lastSeq}
const watchers = new Set();
const LEADER_WAIT = window.__leaderWait ?? 30000; // (tests shorten it) how long a leader who drops out keeps the role
const door = createDoor(); // who the host removed, and whether they ask to come back
const opening = createOpening({ say: (text) => room?.say?.(text) }); // people nobody here knows (open-room.js)
const friends = () => [...watchers].filter((w) => !w.stranger); // voices only go to these
const notNow = new Set(); // 'game/player': the host does not want to restart for them
let leader = null; // player id: starts, moves on and ends the game, and can remove people
let leaderGoneAt = 0;
const restingChoices = new Set(); // sitting out survives a dropped connection in the park
const crowd = createCrowd(); // players waiting for their turn
let spots = {}; // player id -> where they stand; watching screens receive it
let pen = null;

let game = rules.createGame([]);
let code = '';
let room = null;        // the open room; replaced when the group asks for a new code
let moving = false;     // phones are on their way to a new code
let ball = null;
let swingAngle = 0;
let followThrough = 0;
let shownHole = -1;
let accumulator = 0;
let resultTimer = 0;
let pendingEvents = [];
let sendTimer = 0;
let toastTimer;
let range = null; // before the game: id of the player at the driving range (Practice is on)
let practice = null; // a practice shot on screen: {from, left}; never touches the score
let shooter = null; // stays on camera until their result has been shown

// Every sport except golf. While one runs, the golf game waits in its lobby phase.
const arcade = createArcade({
  watching, phones, sound, changed: () => changed(), toast: (...a) => toast(...a),
  players: () => game.players,
  room: () => code || watchCode,
  leaderName: () => game.players.find((p) => p.id === leader)?.name,
  playersHere: () => playersHere(), seenLate: (id) => seenLate(id), lead: (as) => (room?.nearby?.(as) ? lateBy[as] ?? 0 : 0),
  follow: (ids) => stands.follow(ids), lining: (id) => liningUp.has(id) && performance.now() < liningUp.get(id),
  canPick: () => game.phase === 'lobby' && !brief && !votes.on,
  order: (list) => inOrder(list, teamOrder),
  onLeaveGolf() { endPractice(); range = null; swingAngle = 0; },
  onEnd(winners) { game.players = game.players.filter((p) => phones.has(p.id)); view.resize(); backInPark(winners); },
  onResult(result, seats, humanWon, stats) {
    celebrate(humanWon); sound.announce(endLine(result, humanWon, seats.length));
    if (watching) return;
    const list = seats.map((s) => ({ id: s.id, name: s.info.name })), right = stands.settle(placesFrom(result, list)[0] ?? []);
    if (right.length) setTimeout(() => toast(`${game.players.filter((p) => right.includes(p.id)).map((p) => p.name).join(' and ')} guessed right!`, 3200), 1200);
    if (!opening.masked) records.game(arcade.menu.sport, game.players.filter((p) => seats.some((s) => s.id === p.id)), humanWon ? placesFrom(result, list)[0] ?? [] : [], stats);
    if (!party.running) return;
    party.score(placesFrom(result, list), result.rows.find((r) => String(r.name).includes(list[0].name))?.text, result.lowWins === true, stats);
  },
  party: () => party,
});

// Between games everybody walks around the plaza.
const lobby = createLobby({
  view, watching, players: () => game.players, shown: () => shownPlayers(),
  jumped: () => sound.event('jump'),
  happened(e) {
    if (e.t === 'clap') { sound.event('bump'); for (const id of e.pair) phones.get(id)?.link.send({ t: 'bump' }); return; } // a high five
    if (e.t === 'note') { sound.event('note', { n: e.n }); return; }
    const name = { goal: 'goal', bell: 'bell', painted: 'bell', bounce: 'boing', kick: 'kick', step: 'step', paint: 'step' }[e.t];
    if (name) sound.event(name);
    if (['goal', 'bell'].includes(e.t)) phones.get(e.who ?? e.by)?.link.send({ t: 'bump' });
  },
  bumped(pair) { sound.event('bump'); for (const id of pair) phones.get(id)?.link.send({ t: 'bump' }); },
});
const party = createParty({
  watching, sound, changed: () => changed(), toast: (...a) => toast(...a), players: () => activePlayers(game.players),
  aliasOf: (id) => { const i = game.players.findIndex((p) => p.id === id); return i < 0 ? null : `p${i}`; },
  canPlan: () => game.phase === 'lobby' && !arcade.active && !brief,
  liked: (id) => arcade.lastMode(id),
  begin: () => start(),
  play(id, mode, chosen, options) {
    if (game.phase !== 'lobby' || !game.players.length || !arcade.play(id, mode, chosen, options)) return false;
    endPractice();
    range = null;
    if (id === 'golf') startGolf();
    return true;
  },
  onWon: (ids) => !opening.masked && records.trophy(game.players, ids),
  onTrophy() { sound.event('trophy'); throwConfetti($('tags'), 120); },
});
const records = createRecords(), paintRecords = createRecordBoard(document.querySelector('#lobby .brand')); // this room, this page: nothing is stored
let recordsSeen = null; // on a watching screen
const votes = createVoteRoom({
  watching, sound, changed: () => changed(), toast: (...a) => toast(...a), alias: (id) => party.alias(id), players: () => game.players,
  voters: () => activePlayers(game.players).filter((p) => phones.has(p.id)).map((p) => p.id),
  lining: () => [...liningUp.keys()],
  canOpen: () => game.phase === 'lobby' && !arcade.active && !brief && (!party.view() || party.needsVote),
  onGame(sport, mode, options) { arcade.choose(sport, mode, options); start(true); },
  onTour: (total) => party.voted(total),
  // All the games are chosen before the first one starts.
  onRound(sport, mode, options) { party.chosen(sport, mode, options); if (!party.needsVote) toast(party.programme, 5000); start(); },
  onCancel(inTour) { if (inTour) party.stop(); },
});
let walked = null;    // the game somebody picked by walking to its spot; from the menu it is null
let teamOrder = [];   // ids in the order the players were put into teams, see teams.js
let brief = null;     // the get-ready screen: {n, sport, mode, keys, tip, until, tried and ready: Sets of ids, known: ids that had the lesson before}
let briefSeen = null; // on a watching screen: what the host said about it
const taught = new Map(); // player id -> Set of lessons seen in this room
let standKey = ''; // how many people stood at each game the last time it was looked at
const practicing = createPractice(lobby.plaza.spots); // solo practice: player id -> the sport they stand at
let practiceKey = '';
let asksKey = '';
const presentPlayers = new Set();
/** Winners dance their way back into the park. */
function backInPark(winners = []) { arcade.choose(null); practicing.resetExtra(); lobby.sync(); lobby.celebrate(winners); }
function celebrate(won) {
  if (won) { sound.event('win'); throwConfetti($('arcadeHud')); } else sound.cheer(0.4);
}
const golfFinish = () => rules.quickPlaces(game, game.players.filter((p) => p.golfOut !== 'start')) ?? golfPlaces(game.players.filter((p) => p.golfOut !== 'start'), rules.courseOf(game).length);

/** A finished round of one person, for the level on their phone (js/levels.js). */
function roundOf(id) {
  const played = game.players.filter((p) => p.golfOut !== 'start'), s = cleanStats(rules.golfStats(played), played.map((p) => p.id)), row = s?.rows.find((r) => r.id === id);
  return { won: played.length > 1 && Boolean(golfFinish()[0]?.includes(id)), stats: row ? s.labels.map((l, i) => [l, row.values[i]]) : null };
}

// ---------- saving, so a refresh of the big screen does not end the round ----------
function save() {
  if (watching || leaving || game.phase === 'flight') return;
  sessionStorage.setItem(SAVE_KEY, JSON.stringify({ code, game, leader, kicked: door.save(), opening: opening.save(), resting: [...restingChoices], taught: [...taught].map(([id, keys]) => [id, [...keys]]), menu: arcade.menu, party: party.save() }));
}
function restore() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(SAVE_KEY));
    if (!saved?.code || !Array.isArray(saved.game?.players)) return;
    code = saved.code;
    game = saved.game;
    leader = typeof saved.leader === 'string' ? saved.leader : null;
    door.restore(saved.kicked); opening.restore(saved.opening);
    for (const id of saved.resting ?? []) restingChoices.add(id);
    for (const [id, keys] of saved.taught ?? []) taught.set(id, new Set(keys));
    arcade.restore(saved.menu);
    party.restore(saved.party);
    for (const p of game.players) p.connected = false;
    if (game.phase === 'lobby') game.players = game.players.filter((p) => p.connected);
  } catch { /* nothing usable saved */ }
}

// ---------- players ----------
const cleanName = (raw) => (typeof raw === 'string' ? raw.slice(0, 200) : '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Player';

/** A name nobody else in the room has: the second Josh becomes "Josh 2". Tournament points are matched by name. */
function freeName(raw, id) {
  if (opening.masked) { opening.own(id, cleanName(raw)); return opening.nameFor(id); }
  const name = cleanName(raw), taken = new Set(game.players.filter((p) => p.id !== id).map((p) => p.name.toLowerCase()));
  for (let n = 1; ; n++) {
    const tried = n === 1 ? name : `${name.slice(0, 12).trim()} ${n}`;
    if (!taken.has(tried.toLowerCase())) return tried;
  }
}

function seat(id, name, rawAvatar, wish) {
  const avatar = cleanAvatar(rawAvatar);
  const existing = game.players.find((p) => p.id === id);
  if (existing) {
    existing.name = freeName(name, id);
    existing.avatar = avatar;
    golfConnect(game, id, true);
    return existing;
  }
  if (game.players.length >= rules.MAX_PLAYERS && !rules.freeSeat(game)) return null;
  const free = (c) => !game.players.some((p) => p.color === c), color = rules.ALL_COLORS.includes(wish) && free(wish) ? wish : rules.COLORS.find(free);
  golfAdd(game, { id, name: freeName(name, id), color, avatar });
  return game.players.find((p) => p.id === id);
}

// ---------- who sits at which computer ----------
let homes = {}; // player -> the computers they sit at
/** Would this player hear themselves on this computer (or on a friend's)? */
function inRoom(id, w = null) {
  const at = phones.get(id)?.at;
  if (at) return at === (w ? w.screen : SCREEN);
  return !w; // typed the room code: they sit at the host
}
function findHomes() {
  if (watching || !watchers.size) { homes = watching ? homes : {}; return; }
  homes = homesFor([...phones].map(([id, p]) => ({ id, at: p.at })), [{ key: SCREEN }, ...[...watchers].map((w) => ({ key: w.screen }))], SCREEN);
}
const slowSign = createSlowSign(); let slowSaid = '';
/** Who plays at a friend's computer is told where that computer is, and it hears how late the pictures are that these people see (near.js). */
function introduce() {
  const lists = new Map([...watchers].map((w) => [w, {}]));
  for (const [id, p] of phones) {
    const w = [...watchers].find((q) => q.peerId && (homes[id] ?? []).includes(q.screen) && !homes[id].includes(SCREEN)), as = party.alias(id);
    if (w) lists.get(w)[as] = Math.round(arcade.lateBy(id) * 1000);
    const key = w ? `${w.peerId}/${as}` : '';
    if (p.link.stranger) { p.link.send({ t: 'near', own: watchers.size > 0 && [...watchers].some((q) => q.stranger && q.screen === p.at), as }); const own = [...watchers].find((q) => q.stranger && q.screen === p.at); if (own) lists.get(own)[as] = Math.round(arcade.lateBy(id) * 1000); continue; } // it knows its own computer; nobody tells it another one
    if (key || p.near) p.link.send({ t: 'near', to: w?.peerId ?? null, as }); // said every time: a phone whose link broke tries again
    p.near = key;
  }
  for (const [w, late] of lists) if (Object.keys(late).length) w.send({ t: 'late-by', late });
  const slow = [...watchers].filter((w) => (w.slow ??= createSlowWatch()).push(w.frames.late, w.frames.heard, performance.now())).map((w) => game.players.filter((p) => homes[p.id]?.includes(w.screen)).map((p) => p.name));
  const words = slow.length ? slowWords(slow.flat()) : '';
  if (words !== slowSaid) { slowSaid = words; slowSign.show(words); for (const w of watchers) w.send({ t: 'slow', words }); }
}
if (!watching) setInterval(() => { const before = JSON.stringify(homes); findHomes(); introduce(); if (JSON.stringify(homes) !== before) { paint(); sendSnapshot(); } }, 1000);
/** The players at this computer, or null when that makes no difference. */
const stands = createWatch(), fanRow = createFanRow($('fans'), { player: (id) => game.players.find((p) => p.id === id), draw: (a, color) => drawAvatar(cleanAvatar(a), color) });
/** In the room while others play: sitting out, or came in later. */
const isFan = (id) => { const p = game.players.find((q) => q.id === id), on = arcade.playing(); return Boolean(p && on && p.connected !== false && !on.includes(id)); };
/** What a waiting person's phone shows. Whom to follow can only be picked when nobody at their computer plays. */
function watchView(id) {
  const on = arcade.playing(), seatOf = (who) => game.players.findIndex((p) => p.id === who), near = (a, b) => homes[a]?.some((k) => homes[b]?.includes(k)), g = stands.guessed(id), pick = stands.picked(id);
  return { seats: on.map((who) => { const seat = seatOf(who), p = game.players[seat]; return p && { seat, name: p.name, color: p.color }; }).filter(Boolean),
    canPick: on.length > 1 && Boolean(homes[id]?.length) && !on.some((who) => near(who, id)), pick: pick ? seatOf(pick) : null,
    guess: g && { seat: seatOf(g.who), right: g.right }, points: stands.points(id), left: arcade.round() === null ? 0 : Math.ceil(stands.left(Date.now())) };
}
/** How much older the picture is that this player looks at (seconds): nothing here, more at a friend's computer. */
function seenLate(id) {
  const at = homes[id] ?? [];
  if (!at.length || at.includes(SCREEN)) return 0;
  return Math.min(...[...watchers].filter((w) => at.includes(w.screen)).map((w) => w.frames.late), 1) % 1;
}
const playersHere = () => peopleHere(homes, SCREEN, game.players.map((p) => p.id));
/** In the park only the people of this screen. In a round of golf a screen without players of its own shows everybody: it would be empty otherwise. */
const shownPlayers = () => { const mine = playersHere(); return mine && (mine.size || game.phase === 'lobby') ? game.players.filter((p) => mine.has(p.id)) : game.players; };

function onPhone(link) {
  let id = null;
  link.on((msg) => {
    if (msg.t === 'hello') {
      id = link.id;
      if (link.stranger) { const how = opening.phone(id, link, String(msg.at ?? '').slice(0, 4), Date.now()); if (how !== 'in') { sendAway(link, how === 'closed' ? { t: 'closed' } : { t: 'kicked', [how]: true }, how === 'asked'); if (how === 'asked') { sound.event('join'); changed(); } return; } }
      if (door.has(id)) { const how = door.knock(id, cleanName(msg.name), link, Date.now()); link.send({ t: 'kicked', [how]: true }); if (how === 'asked') { sound.event('join'); changed(); } return; }
      const hadSeat = game.players.some((p) => p.id === id);
      const player = seat(id, msg.name, msg.avatar, msg.color);
      if (player && !hadSeat && restingChoices.has(id)) {
        player.sitOut = true;
        if (!arcade.active) golfSitOut(game, id);
      }
      if (!player) {
        link.send({ t: 'full' });
        return;
      }
      player.handed = msg.handed === 'left' ? 'left' : 'right';
      const previous = phones.get(id);
      phones.set(id, { link, at: cleanAt(msg.at) || previous?.at || '', lastSeq: previous?.lastSeq, mayChat: previous?.mayChat ?? createLimiter(), mayCheer: previous?.mayCheer ?? createLimiter(FAN), mayDress: previous?.mayDress ?? createLimiter() });
      if (previous && previous.link !== link) previous.link.close();
      link.send({ t: 'you', color: player.color, name: player.name, version: VERSION, in: hadSeat || arcade.seatOf(id) ? 'back' : 'new' });
      const again = moving ? null : comings.back(id, player.name);
      if (!hadSeat && !moving && !again && !arcade.seatOf(id)) { // somebody new: a chime, and what happens next for them
        sound.event('join');
        toast(!arcade.active && game.phase !== 'lobby' && !player.golfOut ? `${player.name} joined! Playing from ${['ready', 'flight', 'result'].includes(game.phase) ? 'this hole' : 'the next hole'} on` : `${player.name} joined!`, 2000); // the other games say themselves when they come in
      }
      changed();
      return;
    }
    if (!id || phones.get(id)?.link !== link) return;
    if (link.stranger && ['voice', 'chat', 'name'].includes(msg.t)) return; // moves and small pictures only
    if (voiceMessage(id, msg)) { for (const w of friends()) w.send({ t: 'voice', id, on: msg.on === true, who: party.alias(id), here: inRoom(id, w), name: game.players.find((p) => p.id === id)?.name ?? '' }); return; }
    handleInput(id, msg, link);
  });
  link.onClose(() => {
    if (id && (door.gone(id, link) || opening.gone(link))) changed();
    if (!id || phones.get(id)?.link !== link) return;
    voiceLeft(id); for (const w of friends()) w.send({ t: 'voice', id, on: false });
    phones.delete(id);
    if (!moving) comings.left(id, game.players.find((p) => p.id === id)?.name, quit.delete(id));
    if (range === id) { range = null; endPractice(); }
    if (game.phase === 'lobby' && !arcade.active && !moving) game.players = game.players.filter((p) => p.id !== id);
    else golfConnect(game, id, false);
    changed();
  });
}

const onRange = (id) => (game.phase === 'lobby' && id && range === id ? game.players.find((p) => p.id === id) : undefined);

function sitOut(id, on) {
  const player = game.players.find((p) => p.id === id);
  if (on) restingChoices.add(id); else restingChoices.delete(id);
  if (!player || Boolean(player.sitOut) === on) return;
  if (on) {
    player.sitOut = true;
    if (arcade.active) arcade.sitOut(id);
    else golfSitOut(game, id);
  } else delete player.sitOut;
  changed();
}

function handleInput(id, msg, link) {
  if (msg.t === 'leaveRoom') { quit.add(id); restingChoices.delete(id); const leaver = game.players.find((p) => p.id === id); if (leaver) delete leaver.sitOut; return; }
  if (msg.t === 'arm') { const arm = cleanArm(msg), seat = arcade.seatOf(id); if (arm) { setArm(id, arm); if (seat) setArm(seat, arm); } return; }
  if (msg.t === 'sitOut') { if (typeof msg.on === 'boolean') sitOut(id, msg.on); return; }
  const sender = game.players.find((p) => p.id === id);
  if (!arcade.active && game.phase !== 'lobby' && sender?.golfOut && ['swing', 'practice', 'pose', 'club', 'aim', 'skip', 'next'].includes(msg.t)) {
    if (msg.t === 'swing') link?.send({ t: 'swingAck', seq: msg.seq });
    // The leader still moves the game on, even while sitting out.
    if (!(msg.t === 'next' && id === leader)) return;
  }
  if (msg.t === 'tried') { if (brief && msg.n === brief.n && !sender?.sitOut) { learned(id); brief.tried.add(id); changed(); } return; }
  if (msg.t === 'ready') { if (brief && msg.n === brief.n) { learned(id); brief.tried.add(id); brief.ready.add(id); changed(); } return; }
  if (msg.t === 'swap') { // who plays with whom
    const next = brief && msg.n === brief.n && brief.teams && !sender?.sitOut ? swapped(inOrder(students(), teamOrder), msg.a, msg.b) : null;
    if (next) { teamOrder = next; brief.until = Math.max(brief.until, Date.now() + BRIEF_WAIT / 3); sound.event('step'); changed(); }
    return;
  }
  if (msg.t === 'try') { if (brief && msg.n === brief.n && moveOf(msg.move) && !sender?.sitOut) { brief.trying.set(id, msg.move); changed(); } return; }
  if (msg.t === 'line' && typeof msg.on === 'boolean') { if (msg.on) liningUp.set(id, performance.now() + 3000); else liningUp.delete(id); paintX(); sendSnapshot(); return; }
  if (votes.input(id, msg, id === leader)) return;
  if (msg.t === 'pick' && id === leader) walked = null; // chosen in the menu: nothing to ask
  if (msg.t === 'line') { if (brief && !sender?.sitOut) readyCard.dot(sender, msg.x, msg.y); return; }
  if (msg.t === 'notYet') { if (id === leader && brief) { brief = null; changed(); } return; }
  if (brief && ['practice', 'range'].includes(msg.t)) return;
  if (party.input(msg, id === leader)) return;
  if (msg.t === 'mute') { if (id === leader) sound.setMuted(msg.on); return; }
  if (msg.t === 'announcer') { if (id === leader) sound.setAnnouncer(msg.on === true); return; }
  if (game.phase === 'lobby' && !arcade.active && lobby.input(id, msg, performance.now())) return;
  if (msg.t === 'drill') {
    const r = game.phase === 'lobby' && !arcade.active ? practicing.drill(id, msg) : null;
    if (r && !r.control) changed();
    return;
  }
  if (game.phase === 'lobby' && party.view() && (msg.t === 'practice' || (msg.t === 'range' && msg.on))) return; // the evening has its own order
  if (arcade.active && isFan(id)) { // waiting, not playing
    const who = game.players[msg.seat], at = arcade.playing().includes(who?.id) && who.name === msg.name ? who.id : null;
    if (msg.t === 'move') return stands.move(id, msg.x);
    if (msg.t === 'jump') return stands.jump(id);
    if (msg.t === 'watch') { stands.pick(id, at); changed(); return; }
    if (msg.t === 'guess') { if (at && arcade.round() !== null && stands.guess(id, at, Date.now())) changed(); return; }
  }
  if (msg.t === 'letIn') { if (id === leader) { if (msg.kind === 'guest') answerGuest(msg.n, true); else letBackIn(msg.n); } return; }
  if (msg.t === 'openRoom') { if (id === leader && typeof msg.on === 'boolean') setOpen(msg.on); return; }
  if (msg.t === 'notNow') { if (id === leader) sayNotNow(msg); return; }
  if (arcade.input(id, msg, id === leader)) return;
  const mine = rules.currentPlayer(game)?.id === id;
  switch (msg.t) {
    case 'swing': {
      link?.send({ t: 'swingAck', seq: msg.seq });
      const phone = phones.get(id);
      if (phone && phone.lastSeq === msg.seq) return;
      if (phone) phone.lastSeq = msg.seq;
      swing(id, msg.power, msg.faceDeg);
      break;
    }
    case 'range':
      if (msg.on === true) range = id;
      else if (range === id) { range = null; endPractice(); }
      swingAngle = 0;
      changed();
      break;
    case 'practice':
      practiceSwing(id, msg.power, msg.faceDeg);
      break;
    case 'pose':
      if (!practice && ((mine && game.phase === 'ready') || onRange(id)) && Number.isFinite(msg.angle)) swingAngle = Math.max(-270, Math.min(270, msg.angle));
      break;
    case 'club':
      if (typeof msg.club === 'string' && Object.hasOwn(CLUBS, msg.club)) {
        if (onRange(id)) onRange(id).club = msg.club;
        else rules.setClub(game, id, msg.club);
        changed();
      }
      break;
    case 'aim':
      if (Number.isFinite(msg.delta)) {
        const delta = Math.max(-0.2, Math.min(0.2, msg.delta));
        if (onRange(id)) onRange(id).aim += delta;
        else rules.nudgeAim(game, id, delta);
        changed();
      }
      break;
    case 'name': { // a new name from the phone's menu
      const player = game.players.find((p) => p.id === id);
      if (player && phones.get(id)?.mayDress(performance.now())) { player.name = freeName(msg.name, id); phones.get(id).link.send({ t: 'name', name: player.name }); changed(); }
      break;
    }
    case 'avatar': {
      const player = game.players.find((p) => p.id === id);
      if (player && game.phase !== 'flight' && phones.get(id)?.mayDress(performance.now())) { player.avatar = cleanAvatar(msg.avatar); changed(); }
      break;
    }
    case 'color': { // in the park only: during a game everybody is known by their colour
      const player = game.players.find((p) => p.id === id);
      if (player && game.phase === 'lobby' && !arcade.active && rules.ALL_COLORS.includes(msg.color) && !game.players.some((p) => p !== player && p.color === msg.color)) player.color = msg.color;
      if (player) { phones.get(id)?.link.send({ t: 'you', color: player.color, name: player.name, version: VERSION }); changed(); }
      break;
    }
    case 'react':
    case 'chat': {
      const player = game.players.find((p) => p.id === id);
      const react = msg.t === 'react';
      const body = react ? REACTIONS.find((r) => r === msg.text) : cleanText(msg.text);
      if (!player || !body || !phones.get(id)?.mayChat(performance.now())) return;
      // Who only watches cheers now and then: one word every few seconds, and not all of them at once.
      const fan = arcade.active ? !arcade.seatOf(id) : game.phase !== 'lobby' && Boolean(player.golfOut);
      if (fan && !(phones.get(id).mayCheer(performance.now()) && fansMay(performance.now()))) return;
      const line = { t: msg.t, name: player.name, color: player.color, text: body };
      showChat({ ...line, who: id });
      for (const p of phones.values()) if (react || !p.link.stranger) p.link.send(line); // what is typed stays among friends
      for (const w of react ? watchers : friends()) w.send({ ...line, who: party.alias(id) });
      break;
    }
    case 'start': if (id === leader) start(); break;
    case 'end': if (id === leader) end(); break;
    case 'restart': if (id === leader) restart(); break;
    case 'newCode': if (id === leader) newCode(); break;
    case 'kick': if (id === leader && msg.name === game.players[msg.seat]?.name) kick(msg.seat); break;
    case 'move': crowd.move(id, msg.x, msg.y, performance.now()); break;
    case 'jump': crowd.jump(id); break;
    case 'promote': if (id === leader && msg.name === game.players[msg.seat]?.name) promote(msg.seat); break;
    case 'skip': stopGolfReplay(); break;
    case 'next': stopGolfReplay(); if (id === leader || game.phase === 'result') next(); break;
  }
}

// Shown before the game starts and on the player's own turn, when nobody else's shot is on screen.
function practiceSwing(id, power, faceDeg) {
  if (!Number.isFinite(power) || !Number.isFinite(faceDeg)) return;
  const player = game.players.find((p) => p.id === id);
  const mine = game.phase === 'ready' && rules.currentPlayer(game)?.id === id;
  if (!player?.pos || !(game.phase === 'lobby' || mine)) return;
  power = Math.max(0, Math.min(1.1, power));
  const { club, aim } = player;
  const pos = { ...player.pos };
  ball = launch({ hole: rules.holeOf(game), pos, club, power, faceDeg, aim, wind: game.wind });
  shooter = { ...player, pos };
  if (game.phase === 'lobby') range = id;
  practice = { from: pos, left: PRACTICE_SECONDS };
  accumulator = 0;
  followThrough = 0.9;
  showPower(power);
  sound.hit(club, power);
  toast('Practice shot', 1100);
  paint();
  sendSnapshot();
}

function endPractice() {
  if (!practice) return;
  practice = null;
  ball = null;
  shooter = null;
  followThrough = 0;
  swingAngle = 0;
  showPower(0);
}

// The first to join leads. A leader who loses connection has a while to come back.
function checkLeader() {
  const here = (id) => phones.has(id) && !phones.get(id).link?.stranger && game.players.some((p) => p.id === id);
  if (leader && here(leader)) { leaderGoneAt = 0; return false; }
  if (leader && !leaderGoneAt) leaderGoneAt = Date.now();
  if (leader && Date.now() - leaderGoneAt < LEADER_WAIT) return false;
  const next = game.players.find((p) => here(p.id));
  if (!next) return false;
  const handedOver = Boolean(leader);
  leader = next.id;
  leaderGoneAt = 0;
  if (handedOver) toast(`${next.name} is the host now`, 2200);
  return true;
}
setInterval(() => { if (!watching && checkLeader()) changed(); }, 1000);

// Phones name each other by seat number, because real ids would let one take another's place.
function kick(seatNumber) {
  const player = Number.isInteger(seatNumber) ? game.players[seatNumber] : null;
  if (!player || player.id === leader) return;
  const phone = phones.get(player.id);
  if (phone?.link.stranger) { opening.out(player.id, phone.at); for (const w of [...watchers]) if (w.stranger && w.screen === phone.at) sendAway(w); } else door.remove(player.id, player.name);
  phone?.link.send({ t: 'kicked' });
  setTimeout(() => phone?.link.close(), 300);
  phones.delete(player.id);
  if (range === player.id) { range = null; endPractice(); }
  if (game.phase === 'lobby') game.players = game.players.filter((p) => p !== player);
  else golfConnect(game, player.id, false);
  toast(`${player.name} was removed`, 1800);
  changed();
}

// ---------- the questions on the host's phone ----------
/** Somebody waits for the next game, or somebody who was removed asks to come back. One question at a time. */
const askHost = () => opening.question() ?? hostQuestion({ removed: door.list(), canRestart: arcade.canRestart(), waiting: arcade.waiting().filter((p) => p.id !== leader && !notNow.has(`${arcade.round()}/${p.id}`)).map((p) => p.name) });
function letBackIn(n) {
  const who = door.letIn(n); if (!who) return;
  toast(`${who.name} can come back in`, 1800);
  who.link?.send({ t: 'again' }); // their phone says hello once more
  changed();
}
function sayNotNow(msg) {
  if (msg.kind === 'guest') return answerGuest(msg.n, false);
  if (msg.kind === 'back') { const who = door.notNow(msg.n, Date.now()); who?.link?.send({ t: 'kicked', no: true }); setTimeout(() => who?.link?.close(), 300); } else for (const p of arcade.waiting()) notNow.add(`${arcade.round()}/${p.id}`);
  changed();
}

function promote(seatNumber) {
  const player = Number.isInteger(seatNumber) ? game.players[seatNumber] : null;
  if (!player || !phones.has(player.id) || phones.get(player.id).link.stranger) return;
  leader = player.id;
  leaderGoneAt = 0;
  toast(`${player.name} is the host now`, 2200);
  changed();
}

// ---------- how to hold the phone, before a sport somebody has not played yet ----------
/** What the big button would start: a tournament's next sport, or the one on the menu. */
function comingUp() {
  if (party.view()) {
    const id = party.upcoming;
    const count = game.players.some((p) => p.sitOut) ? activePlayers(game.players).length : game.players.length;
    return id && { sport: id, mode: party.chosenMode ?? tourMode(sportById(id), count, arcade.lastMode(id)) };
  }
  return arcade.menu;
}
const keysFor = (next) => (next ? lessonKeys(next.sport, next.mode) : []);
const knows = (id) => brief.keys.every((k) => taught.get(id)?.has(k));
const BRIEF_WAIT = globalThis.__briefWait ?? 30000; // once everybody has tried it: then it starts without the ones who are not ready
let briefs = 0, briefTimer;
function learned(id) {
  if (!taught.has(id)) taught.set(id, new Set());
  for (const k of brief.keys) taught.get(id).add(k);
}
const students = () => game.players.filter((p) => phones.has(p.id) && !p.sitOut);

/** Everybody has seen it: play. The plan has changed: forget it. */
function settleBrief() {
  if (!brief) return;
  const next = comingUp();
  if (triedAll() && !brief.all) { brief.all = true; brief.until = Date.now() + BRIEF_WAIT; }
  if (game.phase !== 'lobby' || arcade.active || !students().length || next?.sport !== brief.sport || keysFor(next).join() !== brief.keys.join()) brief = null;
  else if (students().every((p) => brief.ready.has(p.id))) { brief = null; play(); }
}
const triedAll = () => students().every((p) => brief.tried.has(p.id));
/** Nobody can start the game over somebody's head while they learn it, unless they have walked away. */
const mayStart = () => Boolean(brief && (triedAll() || Date.now() - brief.n > BRIEF_WAIT * 2));
const teamsView = () => (brief.teams ? teamsOf(inOrder(students(), teamOrder)).map((t) => t.map((p) => ({ id: p.id, name: p.name, color: p.color }))) : null);
const briefView = () => brief && { x: true, n: brief.n, sport: brief.sport, mode: brief.mode, gear: brief.gear, tip: brief.tip, can: mayStart(), teams: teamsView(), left: brief.all ? Math.max(0, Math.ceil((brief.until - Date.now()) / 1000)) : null, // no clock while somebody is still trying
  list: students().map((p) => ({ id: p.id, name: p.name, color: p.color, done: brief.ready.has(p.id), tried: brief.tried.has(p.id), move: brief.tried.has(p.id) ? null : brief.trying.get(p.id) ?? null })) };
function countBrief() {
  clearInterval(briefTimer);
  briefTimer = setInterval(() => {
    if (!brief) clearInterval(briefTimer);
    else if (Date.now() >= brief.until) { brief = null; play(); changed(); }
    else changed();
  }, 1000);
}

/** The first press brings up the get-ready screen; a second one does not wait for the rest. */
function cannotStart() {
  if (!game.players.some((p) => p.sitOut) || !nobodyPlaying(game.players)) return false;
  if (game.phase === 'lobby' && party.view()?.stage === 'trophy') return false;
  toast(NOBODY_PLAYING, 3000);
  if (brief) { brief = null; changed(); }
  return true;
}

/** decided: the group has just voted. */
function start(decided = false) {
  if (game.phase !== 'lobby' || !game.players.length || arcade.active || votes.on) return;
  if (cannotStart()) return;
  if (party.needsVote) { const t = party.view(); votes.round(t.sports, t.total); return; }
  if (brief && !mayStart()) return; // everybody tries it first
  if (!brief && !decided && !party.view() && arcade.menu && walked === arcade.menu.sport && familyOf(walked) && votes.which(walked)) return;
  // Somebody alone is asked too, unless they have just picked it in the menu. Karts have a screen of their own for the tracks.
  if (!brief && !decided && !party.view() && arcade.menu && arcade.menu.sport !== 'karts' && !arcade.justPicked && soloModes(sportById(arcade.menu.sport)).length > 1 && votes.solo(arcade.menu.sport, arcade.plan().options)) return;
  if (!brief && !decided && !party.view() && arcade.menu && (groupVotes(sportById(arcade.menu.sport), students().length) || (students().length > 1 && familyOf(arcade.menu.sport)))) { // friends vote on how to play, or on the track; a battle has a place of its own
    const { sport, options } = arcade.plan();
    if (options?.way !== 'battle' && votes.ways(sport, options)) return;
  }
  if (!brief) {
    const next = comingUp(), keys = keysFor(next);
    if (keys.length && students().length) {
      endPractice();
      range = null;
      brief = { n: Date.now(), sport: next.sport, mode: next.mode, gear: next.sport === 'snow' && !party.view() ? arcade.plan().options?.gear : undefined, keys, tip: tipOf(next.sport, briefs++), tried: new Set(), ready: new Set(), trying: new Map(), all: false };
      brief.teams = hasTeams({ sport: next.sport, mode: next.mode, options: next.sport === 'karts' && !party.view() ? arcade.plan().options : null }, students().length);
      brief.known = new Set(students().filter((p) => knows(p.id)).map((p) => p.id));
      brief.until = Date.now() + BRIEF_WAIT * 6; // everybody walked away, the host too
      countBrief();
      changed();
      return;
    }
  }
  brief = null;
  play();
}

function play() {
  if (cannotStart()) return;
  if (party.go() || arcade.start()) return;
  startGolf();
}

function startGolf() {
  endPractice();
  range = null;
  startGolfRound(game, arcade.menu.mode ?? 'any'); arcade.forgetPick();
  changed();
}

/** The same round of golf from the first tee. The other sports do this themselves. */
function restart() {
  if (arcade.active) { arcade.restart(); return; }
  if (['lobby', 'gameOver'].includes(game.phase) || party.running || watching) return;
  const { course } = game;
  stopGolfReplay(); endPractice();
  ball = shooter = range = null; followThrough = swingAngle = resultTimer = 0;
  endGolfRound(game); startGolfRound(game, course);
  toast('Starting again!', 1500);
  changed();
}

function end() {
  if (arcade.active) { arcade.end(); return; }
  if (game.phase === 'lobby') return;
  const finished = game.phase === 'gameOver', winners = finished ? golfFinish()[0] ?? [] : [];
  endPractice();
  ball = null;
  shooter = null;
  followThrough = 0;
  swingAngle = 0;
  endGolfRound(game);
  if (!finished) { party.stop(); toast('Game ended', 1500); }
  backInPark(winners);
  changed();
}

function next() {
  if (!['result', 'holeOver', 'gameOver'].includes(game.phase)) return;
  if (game.phase === 'gameOver' && party.running) { end(); return; } // on to the standings
  if (game.phase === 'gameOver' && cannotStart()) return;
  resultTimer = 0;
  ball = null;
  shooter = null;
  if (game.phase === 'gameOver') {
    // Free the seats of people who have left before the next round.
    const present = game.players.filter((p) => p.connected);
    if (present.length) game.players = present;
  }
  swingAngle = 0;
  golfAdvance(game);
  if (game.phase === 'gameOver') {
    const groups = golfFinish(), first = game.players.find((p) => p.id === groups[0]?.[0]);
    const played = game.players.filter((p) => p.golfOut !== 'start'), stats = cleanStats(rules.golfStats(played), game.players.map((p) => p.id));
    if (!opening.masked) records.game('golf', played, groups[0] ?? [], stats);
    party.score(groups, first && !contestOf(game) ? `${total(first)} strokes` : '', true, stats);
  }
  changed();
}

// How hard the shot in front of a player has to be hit. Only worked out again when something about it changed.
let needKey = '', needValue = null;
function needFor(p) {
  if (!p?.pos || game.phase !== 'ready') return null;
  const key = JSON.stringify([game.course, game.short, game.holeIndex, p.club, p.pos.x, p.pos.z, game.wind]);
  if (key !== needKey) { needKey = key; needValue = powerNeeded({ hole: rules.holeOf(game), pos: p.pos, club: p.club, wind: game.wind }); }
  return needValue;
}
/** Where a straight shot of the marked strength ends up, for the maps. */
let landKey = '', landValue = null;
function landFor(p) {
  const need = needFor(p); if (need == null) return null;
  const key = JSON.stringify([needKey, p.aim]);
  if (key !== landKey) { landKey = key; landValue = landing({ hole: rules.holeOf(game), pos: p.pos, club: p.club, wind: game.wind, aim: p.aim, power: need }); }
  return landValue;
}
function paintMap(active) {
  drawHole($('tvMap'), { hole: rules.holeOf(game), pos: active.pos, land: aidNow(active)?.land ?? null, color: active.color, others: contestOf(game) ? game.players.filter((p) => p.mark).map((p) => ({ pos: p.mark, color: p.color })) : game.players.filter((p) => p !== active && !p.done && p.pos) });
}
/** Everything that helps with the shot in front of somebody. It goes to phones and friends' computers as it is. */
let slopeKey = '', slopeValue = '';
function aidFor(p) {
  const need = needFor(p); if (need == null) return null;
  const hole = rules.holeOf(game), key = JSON.stringify([game.course, needKey]);
  if (key !== slopeKey) { slopeKey = key; slopeValue = p.club === 'putter' ? slopeWords(hole, p.pos) : ''; }
  return { need, land: landFor(p), slope: slopeValue };
}
/** On a friend's computer it comes with the picture. */
const aidNow = (p) => (!watching ? aidFor(p) : p && game.phase === 'ready' && Number.isFinite(aidSeen?.need) ? { need: aidSeen.need, land: Number.isFinite(aidSeen.land?.x) && Number.isFinite(aidSeen.land?.z) ? aidSeen.land : null, slope: String(aidSeen.slope ?? '').slice(0, 60) } : null);
let aidSeen = null, swung = null; // swung: the last swing, for the panel of a friend's computer
function markPower(need) {
  $('powerWords').hidden = need == null;
  if (need != null) $('powerWords').textContent = swingWords(need);
  const mark = $('power').querySelector('b');
  mark.hidden = need == null;
  if (need != null) mark.style.left = `${Math.min(93, need * 100)}%`;
}

function swing(id, power, faceDeg) {
  if (!Number.isFinite(power) || !Number.isFinite(faceDeg)) return;
  power = Math.max(0, Math.min(1.1, power));
  const before = rules.currentPlayer(game);
  if (before?.id !== id || !before.pos) return;
  const { club, aim } = before, need = needFor(before), handed = before.handed;
  const pos = { ...before.pos };
  endPractice();
  if (before.golfOut) return;
  const launched = rules.applySwing(game, id, { power, faceDeg });
  if (!launched) return;
  ball = launched;
  shooter = { ...game.players.find((p) => p.id === id), club, pos, aim };
  accumulator = 0;
  followThrough = 0.9;
  showPower(power);
  sound.hit(club, power);
  const face = Math.abs(faceDeg);
  const off = need === null || (need === 1 && power > 1) ? 0 : power - need, close = 0.1;
  const quality = face >= 16 ? (faceDeg > 0 ? 'Pushed right' : 'Pulled left') : off > close ? 'Too strong' : off < -close ? 'Too soft' : face < 6 ? 'Perfect!' : 'Good hit';
  const shape = shapeOf(faceDeg, handed), tip = tipFor({ power, need, faceDeg, club, handed });
  toast(quality, 1100);
  swung = { power, note: `${Math.round(power * 100)}% power · ${shape}. ${tip}` };
  $('swingNote').textContent = swung.note;
  $('swingNote').hidden = false;
  phones.get(id)?.link.send({ t: 'impact', quality, need, shape, tip });
  changed();
}

// ---------- telling everybody ----------
function distanceFor(player) {
  const cup = rules.holeOf(game).cup;
  return Math.hypot(player.pos.x - cup.x, player.pos.z - cup.z);
}

function changed() {
  if (!watching) { checkLeader(); settleBrief(); findHomes(); }
  arcade.sync();
  if (!watching) { stands.sync(arcade.active ? game.players.filter((p) => isFan(p.id)).map((p) => p.id) : []); if (arcade.round() !== null) stands.round(arcade.round(), Date.now()); }
  lobby.sync(); finder.show(!watching && opening.known && !opening.masked);
  save();
  paint();
  if (watching) return;
  const active = rules.currentPlayer(game), tour = party.view();
  const tourForPhones = tour && { ...tour, list: tour.list.map(({ name, color, total: points, place }) => ({ name, color, total: points, place })) };
  const action = party.action(arcade.menu.sport), lesson = briefView();
  for (const [id, { link }] of phones) {
    const me = game.players.find((p) => p.id === id);
    if (!me) continue;
    const sitting = Boolean(me.sitOut || (arcade.active ? arcade.satOut(id) || isFan(id) && !arcade.choosing() : game.phase !== 'lobby' && me.golfOut));
    const blocked = game.players.some((p) => p.sitOut) && nobodyPlaying(game.players);
    const myAction = brief ? { label: 'Start now', ready: mayStart() } : action;
    link.send({
      t: 'state',
      phase: game.phase,
      yourTurn: active?.id === id && !sitting,
      turnName: active?.name ?? '',
      club: me.club,
      need: active?.id === id ? needFor(me) : null,
      slope: active?.id === id ? aidFor(me)?.slope ?? '' : '',
      map: game.phase === 'lobby' || arcade.active || !active?.pos ? null : { hole: holeKey(rules.holeOf(game)), pos: { x: active.pos.x, z: active.pos.z }, land: landFor(active), color: active.color, wind: game.wind },
      clubs: Object.values(CLUBS).filter((c) => (rules.holeOf(game).only ?? (rules.holeOf(game).mini ? 'putter' : c.id)) === c.id).map(({ id: clubId, name, carry }) => ({ id: clubId, name, carry })),
      distance: me.pos ? distanceFor(me) : null,
      par: rules.holeOf(game).par,
      hole: game.holeIndex + 1,
      strokes: me.strokes,
      ...(game.phase === 'gameOver' && !arcade.active && me.golfOut !== 'start' && { round: roundOf(id) }),
      contest: game.phase === 'lobby' || arcade.active ? null : contestBoard(game, me),
      players: game.players.filter((p) => p.connected && !p.sitOut).length,
      rangeTaken: Boolean(range) && range !== id,
      leading: id === leader,
      drill: game.phase === 'lobby' && !arcade.active ? practicing.view(id) : null,
      invite: inviteFor(id),
      leader: game.players.find((p) => p.id === leader)?.name ?? '',
      seats: game.players.map((p, seat) => ({ seat, name: p.name, color: p.color, me: p.id === id, here: p.connected, host: p.id === leader, out: Boolean(p.sitOut), ...(id === leader && phones.get(p.id)?.link.stranger && { guest: true }) })),
      message: game.message ?? '',
      ...(id === leader && opening.known && { openRoom: { on: opening.on, can: opening.on || canOpen(), here: opening.masked } }),
      ...(id === leader && { ask: askHost(), removed: door.list().map(({ n, name }) => ({ n, name })) }),
      tour: tourForPhones,
      action: blocked && (game.phase === 'lobby' || game.phase === 'gameOver') && tour?.stage !== 'trophy' ? { ...myAction, ready: false } : myAction,
      sitOut: Boolean(me.sitOut),
      starting: Boolean(brief),
      sitting,
      watch: arcade.active && isFan(id) ? watchView(id) : null,
      nobodyPlaying: blocked,
      vote: votes.viewFor(id),
      brief: lesson && !me.sitOut ? { ...lesson, me: id, tried: brief.tried.has(id), done: brief.ready.has(id), short: brief.known.has(id) } : null,
      sound: sound.state(), announcer: sound.announcerOn(),
      replay: Boolean(golfReplay?.on),
      ...arcade.stateFor(id),
    });
  }
  sendSnapshot();
}

/** Somebody near this player waits for a high five, a dance or a hug: {name, move}. */
function inviteFor(id) {
  const a = game.phase === 'lobby' && !arcade.active ? lobby.plaza.asks(id) : null, who = a && game.players.find((p) => p.id === a.id);
  return who ? { name: who.name, move: a.move } : null;
}

// A player's id lets their phone take its seat back, so watching screens never see the real ones.
function withoutIds() {
  const alias = new Map(game.players.map((p, i) => [p.id, `p${i}`]));
  const hide = (p) => p && { ...p, id: alias.get(p.id) ?? 'gone' };
  const places = Object.fromEntries(Object.entries(spots).map(([id, spot]) => [alias.get(id) ?? 'gone', spot]));
  return { game: { ...game, players: game.players.map(hide) }, shooter: hide(shooter), range: alias.get(range) ?? null, leader: alias.get(leader) ?? null, spots: places, pen, homes: Object.fromEntries(Object.entries(homes).filter(([id]) => alias.has(id)).map(([id, keys]) => [alias.get(id), keys])) };
}

/** In every drawn picture: small ones go out up to 30 times a second (frames.js). */
function keepSending(dt) {
  if (!watching && watchers.size && (sendTimer += dt) > Math.min(...[...watchers].map((w) => w.frames.gap)) / 1000 - 0.005) sendSnapshot(false);
}
function sendSnapshot(must = true) {
  sendTimer = 0;
  if (!watchers.size) { pendingEvents = []; return; }
  const snap = { t: 'snap', ...withoutIds(), ball: ball && { ...ball, events: pendingEvents }, swingAngle, practice, aid: game.phase === 'ready' ? aidFor(rules.currentPlayer(game)) : null, swung: game.phase === 'ready' ? null : swung, plaza: game.phase === 'lobby' && !arcade.active ? lobby.snapshot(party.alias) : null, tour: party.view(), vote: votes.view(), records: game.phase === 'lobby' && !arcade.active ? records.view() : null, brief: brief && { ...briefView(), list: briefView().list.map((p) => ({ ...p, id: party.alias(p.id) })) }, lines: [...liningUp.keys()].map(party.alias), announcer: sound.announcerOn(), replay: Boolean(golfReplay?.on), watch: arcade.active ? stands.snapshot(party.alias) : null, ...arcade.snapshot() };
  pendingEvents = [];
  const plain = opening.masked ? forStrangers(snap) : snap;
  for (const w of watchers) w.frames.push(w.stranger ? plain : snap, performance.now(), must);
}

// ---------- on-screen panels ----------
function el(tag, text, props = {}) {
  const node = document.createElement(tag);
  node.textContent = text;
  Object.assign(node, props);
  return node;
}

// Somebody's phone or computer dropped out, or is back: a small line of its own, on every screen.
const quit = new Set(), news = createNews($('news'));
const comings = createComings((text, good) => { news.show(text, good); for (const w of watchers) w.send({ t: 'news', text, good }); });

function toast(text, ms = 2200) {
  if (!text) return;
  $('toast').textContent = text;
  $('toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('on'), ms);
}

const bubbles = createBubbles($('bubbles')), fansMay = createLimiter({ burst: 2, every: 2000 });
/** Where somebody's head is right now; null when they are not in the picture. */
function headOf(id) {
  if (arcade.active) return fanRow.above(id, stands.fans());
  const at = lobby.open ? lobby.above(id) : game.phase !== 'lobby' && !golfReplay ? view.above(id) : null;
  return at && { ...at, up: lobby.open ? at.up : $('nameTag').hidden ? 0 : $('nameTag').offsetHeight };
}
let cheers = 0;
function showChat({ t, name, color, text, who }) {
  const results = t === 'react' && document.querySelector('#arcade .ac-card:not([hidden]), #card:not([hidden])')?.getBoundingClientRect();
  if (!results?.width && who && headOf(who)) return bubbles.say(who, text, color, performance.now(), t === 'react' && !arcade.active); // over their head; everybody else in the corner
  if (t === 'react') {
    const node = el('span', text);
    node.append(el('small', name));
    node.style.setProperty('--c', color);
    node.style.setProperty('--tilt', `${Math.random() * 40 - 20}deg`);
    node.style.left = `${25 + Math.random() * 45}%`;
    if (results?.width) { // nobody's numbers are covered
      const strip = besideCard(results, innerWidth, cheers++); if (!strip) return;
      node.className = 'aside'; node.style.left = `${strip.left}px`; node.style.width = `${strip.width}px`;
    }
    $('floaters').append(node);
    setTimeout(() => node.remove(), 2700);
    while ($('floaters').children.length > 14) $('floaters').firstChild.remove();
    return;
  }
  const line = el('p', '');
  line.append(el('b', name), text);
  line.style.setProperty('--c', color);
  $('chatFeed').append(line);
  setTimeout(() => line.remove(), 8000);
  while ($('chatFeed').children.length > 4) $('chatFeed').firstChild.remove();
}

function showPower(value) { $('power').firstElementChild.style.transform = `scaleX(${Math.min(1, value)})`; }

const total = (p) => p.scores.reduce((sum, s) => sum + (s ?? 0), 0);

function paintSitOutNotice() {
  let note = $('sitOutNotice');
  if (!note) {
    note = el('p', NOBODY_PLAYING, { id: 'sitOutNotice' });
    note.setAttribute('role', 'status');
    $('players').after(note);
  }
  const blocked = game.players.some((p) => p.sitOut) && nobodyPlaying(game.players);
  note.hidden = !blocked || party.view()?.stage === 'trophy';
  let extra = $('tourSitting');
  if (!extra) {
    extra = el('p', '', { id: 'tourSitting' });
    $('players').after(extra);
  }
  const tour = party.view();
  const inTable = new Set(tour && !tour.solo ? tour.list.map((p) => p.name) : []);
  const showTour = Boolean(tour && tour.stage !== 'plan');
  const remaining = showTour ? game.players.filter((p) => p.sitOut && !inTable.has(p.name)) : [];
  extra.hidden = !remaining.length;
  extra.replaceChildren(...remaining.map((p) => {
    const span = el('span', p.name);
    span.append(el('small', 'sitting out', { className: 'sitout-tag' }));
    return span;
  }));
}

// Lining up phones: every computer shows its own X, for the people who sit at it.
const liningUp = new Map(); // player -> until when, should their phone be gone
let linesSeen = []; // on a friend's computer: who, from the host
const bigX = Object.assign(document.createElement('div'), { id: 'bigX', hidden: true, innerHTML: '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M18 18 82 82M82 18 18 82"/></svg><b>Point your phone here</b>' });
document.body.append(bigX);
function paintX() {
  for (const [id, until] of liningUp) if (performance.now() > until) liningUp.delete(id);
  const mine = playersHere(), who = watching ? linesSeen : [...liningUp.keys()], known = (id) => homes[id]?.length;
  bigX.hidden = !who.some((id) => !mine || mine.has(id) || !known(id));
}
setInterval(paintX, 500);
const readyCard = createReadyCard($('briefing'), { player: () => game.players.find((p) => p.id === leader) ?? game.players[0], people: (id) => game.players.find((p) => p.id === id) });
function paintBrief(b) {
  const sport = b && sportById(b.sport);
  paintSitOutNotice();
  $('lobby').toggleAttribute('data-brief', Boolean(sport));
  $('briefing').hidden = !sport;
  if (!sport) { readyCard.hide(); return; }
  const mine = playersHere();
  readyCard.show(sport, b, (id) => !mine || mine.has(id) || !homes[id]?.length);
}

let cardTimer;
let lastPhase = '';
let lastTurn = '';
function paint() {
  const hole = rules.holeOf(game);
  const active = rules.currentPlayer(game);
  const inLobby = game.phase === 'lobby';
  arcade.paint();
  party.paint();
  party.paintHint(game.players.find((p) => p.id === leader)?.name);
  for (const cell of $('tourPanel').querySelectorAll('td.name')) {
    const existing = cell.querySelector('.sitout-tag');
    const p = game.players.find((q) => q.name === cell.firstChild?.textContent);
    if (p?.sitOut && !existing) {
      cell.append(el('small', 'sitting out', { className: 'sitout-tag' }));
    } else if (!p?.sitOut && existing) existing.remove();
  }
  paintRecords(watching ? recordsSeen : records.view());
  paintBrief(watching ? briefSeen : briefView());
  const golfing = !arcade.active && (!inLobby || Boolean(practice || onRange(range)));
  if (golfing && shownHole !== hole) { // the course is built when it is first needed
    shownHole = hole;
    view.setHole(hole);
  }

  $('lobby').hidden = !inLobby || arcade.active || Boolean(practice || onRange(range));
  $('rangeNote').hidden = !inLobby || arcade.active || !$('lobby').hidden;
  $('rangeNote').textContent = `${game.players.find((p) => p.id === range)?.name ?? 'Someone'} is on the driving range${openId ? '' : ` · Room ${code || watchCode}`} · ends by itself when the game starts`;
  $('hud').hidden = inLobby;
  $('end').hidden = watching || phones.size > 0; // the leader's phone runs the game; without any phone there has to be a way out
  $('how').hidden = !watching && game.players.length > 0;
  $('players').replaceChildren(...shownPlayers().map((p) => {
    const li = el('li', p.name, { className: p.connected ? '' : 'off' });
    li.style.setProperty('--c', p.color);
    if (p.id === leader) li.append(el('small', 'Host', { className: 'host-tag' }));
    if (!p.connected) li.append(el('small', 'phone away', { className: 'sitout-tag' }));
    if (p.sitOut || (!inLobby && p.golfOut)) li.append(el('small', 'sitting out', { className: 'sitout-tag' }));
    return li;
  }));

  const quick = inLobby ? null : contestBoard(game, active ?? game.players[0]), kind = contestOf(game);
  $('holeName').textContent = quick?.title ?? hole.name;
  $('holeInfo').textContent = quick ? quick.line : `Hole ${game.holeIndex + 1} of ${rules.courseOf(game).length} · Par ${hole.par}`;
  const following = game.players.length > 2 ? rules.teesNext(game) : null;
  $('scores').toggleAttribute('data-many', game.players.length > 4);
  $('scores').replaceChildren(...shownPlayers().map((p) => {
    const li = el('li', p.name, { className: `${p.connected ? '' : 'off'} ${!p.golfOut && active?.id === p.id ? 'now' : !p.golfOut && p === following ? 'next' : ''}` });
    li.style.setProperty('--c', p.color);
    if (p.golfOut) li.append(el('span', 'sitting out', { className: 'sitout-tag' })); else li.append(el('span', quick ? shown(kind, bestOf(kind, p.tries)) : p.done ? `${p.strokes} ✓` : String(p.strokes)));
    return li;
  }));
  const wind = game.wind ?? { x: 0, z: 0 };
  $('windArrow').style.transform = `rotate(${Math.atan2(wind.x, -wind.z)}rad)`;
  $('wind').hidden = mph(Math.hypot(wind.x, wind.z)) === 0;
  $('windSpeed').textContent = `Wind ${mph(Math.hypot(wind.x, wind.z))} mph`;
  $('turn').hidden = !active;
  if (game.phase === 'ready' || !golfing) markPower(aidNow(active)?.need ?? null);
  if (active) {
    $('turnName').textContent = active.golfOut ? 'Waiting for the players' : active.connected ? active.name : `Waiting for ${active.name}'s phone`;
    const [n, unit] = quick?.big ?? farParts(distanceFor(active)); $('turnFar').firstElementChild.textContent = n; $('turnFar').lastElementChild.textContent = quick?.big ? unit : `${unit} to the flag`;
    const aid = aidNow(active), slopes = aid?.slope, stops = aid?.land ? `\n${stopsWords(Math.hypot(aid.land.x - active.pos.x, aid.land.z - active.pos.z))}` : '';
    $('turnInfo').textContent = slopes ? slopes : quick?.best && !quick.big ? `${quick.best}${stops}` : `${CLUBS[active.club]?.name ?? ''}, ${fliesWords(CLUBS[active.club]?.carry ?? 0)}${stops}`;
    if (golfing && !inLobby) paintMap(active);
  }

  const over = (game.phase === 'holeOver' && !quick) || game.phase === 'gameOver';
  if (over) paintCard();
  if (game.phase === 'gameOver' && lastPhase !== 'gameOver') { celebrate(true); sound.announce(endLine(null, true, game.players.length)); }
  if (!inLobby || arcade.active) { lobby.close(); if (!watching) practicing.resetExtra(); }
  if ($('lobby').hidden) lobby.hideTags();
  sound.music(!$('lobby').hidden);
  sound.ambience(arcade.active ? 'crowd' : golfing ? 'park' : null);
  if (!over) { clearTimeout(cardTimer); $('card').hidden = true; }
  else if (game.phase !== lastPhase) {
    // Let the last putt be celebrated (and shown again) before the scorecard covers it.
    const show = () => { if (golfReplay) cardTimer = setTimeout(show, 300); else $('card').hidden = false; };
    cardTimer = setTimeout(show, game.phase === 'holeOver' && ball ? 2800 : 0);
  }

  const turnKey = `${game.holeIndex}/${active?.id}/${active?.strokes}`;
  if (game.phase !== lastPhase || turnKey !== lastTurn) {
    if (game.phase === 'ready') {
      showPower(0);
      $('swingNote').hidden = true;
      if (game.players.length > 1 && active) toast(`${active.name}'s turn`, 1500);
    } else if (game.phase === 'result' || (game.phase === 'holeOver' && ball)) { if (game.phase === 'holeOver') sound.announce(golfLine(game.message)); toast(readShot(game.message)?.head ?? game.message, 2600); } // the rest stands beside the ball
    lastPhase = game.phase;
    lastTurn = turnKey;
  }
}

/** The card of a quick game: every shot, and the best one. */
function paintTries(kind, head) {
  const first = golfFinish()[0] ?? [], shots = Array.from({ length: game.shots ?? 3 }, (_, i) => i);
  head.append(el('th', 'Player'), ...shots.map((i) => el('th', `${CONTESTS[kind].shot} ${i + 1}`)), el('th', 'Best'));
  const order = golfFinish().flat(), list = [...game.players].sort((a, b) => (order.indexOf(a.id) + 99) % 99 - (order.indexOf(b.id) + 99) % 99);
  $('cardTable').replaceChildren(head, ...list.filter((p) => p.golfOut !== 'start').map((p) => {
    const row = el('tr', '', { className: first.includes(p.id) ? 'win' : '' });
    row.append(el('td', p.name), ...shots.map((i) => el('td', shown(kind, p.tries?.[i]))), el('td', shown(kind, bestOf(kind, p.tries))));
    return row;
  }));
}

function paintCard() {
  const final = game.phase === 'gameOver';
  $('card').toggleAttribute('data-final', final);
  $('cardTitle').textContent = game.message || (final ? 'Final scores' : 'Hole complete');
  const kind = contestOf(game), head = el('tr', '');
  if (kind) paintTries(kind, head);
  else head.append(el('th', 'Player'), ...rules.courseOf(game).map((h, i) => el('th', `${i + 1} (${h.par})`)), el('th', 'Total'));
  const full = game.players.filter((p) => rules.courseOf(game).every((_, i) => p.scores[i] != null));
  const best = Math.min(...full.map(total));
  if (!kind) $('cardTable').replaceChildren(head, ...game.players.filter((p) => p.golfOut !== 'start').map((p) => {
    const row = el('tr', '', { className: final && full.includes(p) && total(p) === best ? 'win' : '' });
    row.append(el('td', p.name), ...rules.courseOf(game).map((_, i) => el('td', p.scores[i] ?? '–')), el('td', total(p)));
    return row;
  }));
  paintStats($('cardStats'), final ? cleanStats(rules.golfStats(game.players.filter((p) => p.golfOut !== 'start')), game.players.map((p) => p.id)) : null, (id) => game.players.find((p) => p.id === id));
  const boss = game.players.find((p) => p.id === leader)?.name ?? 'The host';
  $('cardWait').textContent = final ? `${boss} picks what’s next on their phone` : `${boss} starts the next hole on their phone`;
}

// ---------- main loop ----------
const realId = (alias) => (watching ? alias : game.players[/^p\d$/.test(alias) ? alias[1] : -1]?.id ?? alias);
let previous = performance.now();
let resting = false;
const heart = createHeartbeat(frame, () => !watching && (phones.size > 0 || watchers.size > 0));
document.addEventListener('visibilitychange', heart.look);
createAwake({ wanted: () => watching || phones.size > 0 }); // nobody touches a computer while they play with their phones
function frame(now) {
  if (watching) playout.tick(now);
  bubbles.frame(now, headOf);
  fanRow.paint(arcade.active ? stands.fans() : []);
  // When everybody in the plaza stands still, half the frames are enough.
  const inPlaza = !arcade.active && game.phase === 'lobby' && !practice && !onRange(range);
  const tour = inPlaza ? party.view() : null, trophy = tour?.stage === 'trophy' && !tour.award;
  const relaxed = inPlaza && lobby.calm && !trophy;
  if (relaxed && (resting = !resting)) { heart.next(); return; }
  const dt = Math.min(0.1, (now - previous) / 1000);
  previous = now;
  followMusic(now);
  if (arcade.active) { // golf rests: no physics, no drawing
    $('nameTag').hidden = true;
    arcade.frame(dt);
    if (!watching) stands.frame(dt);
    keepSending(dt);
    heart.next();
    return;
  }

  if (inPlaza) {
    $('nameTag').hidden = true;
    party.tick(dt);
    votes.frame(dt);
    const selected = tour ? tour.sports[tour.stage === 'standings' ? tour.index + 1 : tour.index] : arcade.menu.sport;
    if (!watching) { // walking up to a sport starts practicing it, for that player only
      let moved = false;
      if (!party.view() && !brief && !votes.on) { // the game most people walk to is the one that is picked
        const standing = activePlayers(game.players).filter((p) => p.connected).map((p) => [p.id, lobby.plaza.near(p.id)]), key = standing.map(([, s]) => s).filter(Boolean).sort().join();
        if (key !== standKey) { standKey = key; const want = popular(standing, leader, arcade.menu.sport); if (want) { walked = want; if (want !== spotOf(arcade.menu.sport)) arcade.pick(want); else walked = arcade.menu.sport; } }
      }
      for (const p of game.players) moved = practicing.place(p.id, party.view() ? null : lobby.plaza.near(p.id)) || moved;
      if (practicing.active) {
        presentPlayers.clear();
        for (const p of game.players) presentPlayers.add(p.id);
        if (practicing.update(dt, presentPlayers)) moved = true;
      }
      const asks = game.players.map((p) => { const a = lobby.plaza.asks(p.id); return a ? a.id + a.move : ''; }).join();
      if (asks !== asksKey) { asksKey = asks; moved = true; }
      const key = game.players.map((p) => JSON.stringify(practicing.view(p.id))).join('|');
      if (moved || key !== practiceKey) { practiceKey = key; if (moved) changed(); }
    }
    lobby.frame(dt, { selected: selected && spotOf(selected), choosing: !tour, ceremony: trophy ? tour.list.map((p) => ({ ...p, id: realId(p.id) })) : null, relaxed, practicing: watching ? null : practicing });
    keepSending(dt);
    heart.next();
    return;
  }

  if (golfReplay && playGolfReplay(dt)) {
    keepSending(dt);
    heart.next();
    return;
  }

  if (!watching) advanceSimulation(dt);
  else if (ball) glide(dt);

  const onCamera = (practice || ['flight', 'result', 'holeOver'].includes(game.phase)) && shooter;
  const active = onCamera || (onRange(range) ?? rules.currentPlayer(game) ?? game.players[0]);
  if (!watching) moveCrowd(active, dt);
  const events = ball?.events ?? [];
  for (const e of events) { sound.event(typeof e === 'string' ? e : e.type); if (Object.hasOwn(CUP_WORDS, e)) toast(CUP_WORDS[e], 1600); }
  const picture = {
    ball: drawnBall(),
    winners: game.phase === 'gameOver' ? golfFinish()[0] ?? [] : null,
    player: active?.pos ? { id: active.id, avatar: active.avatar, handed: active.handed, pos: active.pos, color: active.color, club: active.club, aim: active.aim, need: active.id === rules.currentPlayer(game)?.id ? aidNow(active)?.need : null } : null,
    others: shownPlayers().filter((p) => p.id !== active?.id && (game.phase === 'gameOver' || spots[p.id] || (!p.done && p.pos)))
      .map(({ id, avatar, pos, color, done, mark }) => ({ id, avatar, color, pos: contestOf(game) ? mark ?? null : done ? null : pos, spot: spots[id] })),
    phase: practice ? (rolling(ball) ? 'flight' : 'result') : onRange(range) ? 'ready' : game.phase,
    wind: game.wind,
    swingAngle,
    pen,
  };
  recordShot(picture, dt);
  view.update({ ...picture, dt });
  paintTag(active);
  paintShot();
  if (events.length) {
    pendingEvents.push(...events);
    ball.events = [];
  }
  keepSending(dt);
  heart.next();
}

// ---------- music for wherever the players are ----------
let musicChecked = -1;
function followMusic(now) {
  if (now - musicChecked < 250) return; // a few times a second is plenty
  musicChecked = now;
  const lobbyShown = !$('lobby').hidden;
  if (lobbyShown) return sound.scene({ lobby: true, sport: null, intensity: 0, replay: false });
  if (arcade.active) {
    const a = arcade.snapshot().arcade;
    const sport = a?.id ?? null;
    return sound.scene({ lobby: false, sport, intensity: a?.snap ? intensityOf(sport, a.snap, a.mode) : 0, replay: Boolean(a?.replay) });
  }
  const golfing = game.phase !== 'lobby' || Boolean(practice || onRange(range));
  if (!golfing) return sound.scene({ lobby: true, sport: null, intensity: 0, replay: false });
  const holes = rules.courseOf(game).length;
  sound.scene({ lobby: false, sport: 'golf', intensity: game.phase === 'lobby' ? 0 : intensityOf('golf', { ...game, holes }), replay: Boolean(golfReplay?.on) });
}

// ---------- the replay of a ball that drops in from far away ----------
const LONG_PUTT = 5; // metres
const golfTape = createTape();
let golfClock = 0, golfReplay = null, wasHoled = false, hostReplayed = false;
function recordShot(picture, dt) {
  golfClock += dt;
  golfTape.add(golfClock, picture, (key, v) => (key === 'avatar' ? undefined : v));
  const holed = ball?.mode === 'holed' && !practice && Boolean(shooter?.pos) && game.phase !== 'lobby';
  if (holed && !wasHoled) {
    const cup = rules.holeOf(game).cup;
    if (shooter.strokes === 1 || Math.hypot(shooter.pos.x - cup.x, shooter.pos.z - cup.z) >= LONG_PUTT) golfReplay = createRun(PLANS.golf, golfClock, golfTape);
  }
  wasHoled = holed;
}
function stopGolfReplay() {
  if (!golfReplay) return;
  const shown = golfReplay.on;
  golfReplay = null;
  hostReplayed = false;
  golfTape.clear();
  document.body.removeAttribute('data-replay');
  if (shown) changed();
}
/** True while it is on: the game waits. */
function playGolfReplay(dt) {
  const now = game.phase === 'lobby' ? false : golfReplay.tick(dt);
  if (now === null) return false;
  if (now === false) { stopGolfReplay(); return false; }
  const avatarOf = (p) => p && { ...p, avatar: game.players.find((q) => q.id === p.id)?.avatar };
  const f = golfTape.at(now.t), cup = rules.holeOf(game).cup, picture = { ...f, player: avatarOf(f.player), others: f.others.map(avatarOf) };
  if (now.first) { // back to before the shot
    const { pos, aim } = shooter ?? {};
    view.update({ ...picture, ball: null, phase: 'ready', player: { ...picture.player, ...(pos && { pos, aim }) }, dt: 0.001 });
    document.body.setAttribute('data-replay', '');
    sound.event('replay');
    changed();
  }
  if (now.passed) sound.event('holed');
  const b = f.ball ?? cup, from = shooter?.pos ?? b, d = Math.hypot(cup.x - from.x, cup.z - from.z) || 1, x = (cup.x - from.x) / d, z = (cup.z - from.z) / d;
  const ground = Math.min(b.y ?? 0, 99);
  view.update({ ...picture, dt: now.dt, shot: { eye: { x: cup.x + x * 2.4 + z * 0.9, y: ground + 0.8, z: cup.z + z * 2.4 - x * 0.9 }, look: { x: (cup.x + b.x) / 2, y: b.y + 0.1, z: (cup.z + b.z) / 2 } } });
  $('nameTag').hidden = true;
  return true;
}
$('golfReplay').onclick = stopGolfReplay;

// The name over the head of whoever is swinging. It goes once the ball is away.
function paintTag(active) {
  const spot = active && $('lobby').hidden && $('card').hidden && !rolling(ball) ? view.above(active.id) : null;
  const tag = $('nameTag');
  tag.hidden = !spot;
  if (!spot) return;
  if (tag.textContent !== active.name) tag.textContent = active.name;
  tag.style.background = active.color;
  tag.style.transform = `translate(${spot.x * innerWidth}px, ${spot.y * innerHeight}px) translate(-50%, -100%)`;
}

/** How far the ball is, beside it: it counts up in the air, and says how far from the flag it stopped. */
let shotWords = '';
function paintShot() {
  const on = ball && shooter?.pos && shooter.club !== 'putter' && !practice && !$('hud').hidden && $('card').hidden && ['fly', 'roll', 'rest'].includes(ball.mode) && !(game.phase === 'flight' && $('toast').classList.contains('on')) ? view.ballAt() : null, tag = $('shotTag');
  tag.hidden = !on;
  if (!on) return;
  const said = game.phase === 'flight' ? null : readShot(game.message);
  const [a, b] = said ? [said.far, said.rest] : [far(Math.hypot(ball.x - shooter.pos.x, ball.z - shooter.pos.z)), ''];
  if (shotWords !== a + b) { shotWords = a + b; tag.firstElementChild.textContent = a; tag.lastElementChild.textContent = b; tag.style.setProperty('--c', shooter.color); }
  const x = Math.max(0.16, Math.min(0.84, on.x)), y = Math.max(0.3, Math.min(0.9, on.y));
  tag.style.transform = `translate(${x * innerWidth}px, ${y * innerHeight}px) translate(-50%, calc(-100% - 9vh))`;
}

const rolling = (b) => b?.mode === 'fly' || b?.mode === 'roll';

/** What the hole and the flag did, in a few big words. */
const CUP_WORDS = { lip: 'Off the lip!', 'lip in': 'Off the rim and in!', flag: 'Off the flag!' };

function moveBall(dt) {
  accumulator += dt * FLIGHT_SPEED;
  while (accumulator >= STEP && rolling(ball)) {
    stepBall(rules.holeOf(game), ball, STEP);
    accumulator -= STEP;
  }
}

/** The ball where it is right now: the simulation moves in fixed steps, which would make the camera judder. */
function drawnBall() {
  if (watching || !rolling(ball) || !(accumulator > 0)) return ball;
  const k = Math.min(accumulator, STEP);
  return { ...ball, x: ball.x + ball.vx * k, y: ball.mode === 'fly' ? ball.y + ball.vy * k : ball.y, z: ball.z + ball.vz * k };
}

function practiceResult() {
  if (ball.mode === 'holed') return 'In the hole! (practice)';
  if (ball.mode === 'water') return 'Splash! (practice)';
  if (ball.mode === 'out') return 'Out of bounds (practice)';
  return `Practice: ${far(Math.hypot(ball.x - practice.from.x, ball.z - practice.from.z))}`;
}

function moveCrowd(active, dt) {
  spots = {};
  pen = null;
  if (game.phase === 'lobby' || !active?.pos) return;
  const hole = rules.holeOf(game);
  crowd.setShot(active.id, active.pos, active.aim, active.club, (x, z) =>
    ['water', 'bunker', 'out'].includes(surfaceAt(hole, x, z)) || hole.trees.some((t) => Math.hypot(t.x - x, t.z - z) < 1.6));
  crowd.setMembers(shownPlayers().filter((p) => p.connected && p.id !== active.id).map((p) => p.id));
  const now = performance.now();
  for (const pair of crowd.update(dt, now)) {
    sound.event('bump');
    for (const id of pair) phones.get(id)?.link.send({ t: 'bump' });
  }
  for (const p of game.players) {
    const spot = crowd.spot(p.id);
    if (spot) spots[p.id] = spot;
  }
  pen = crowd.pen();
}

function advanceSimulation(dt) {
  if (followThrough > 0) {
    followThrough -= dt;
    swingAngle = -150 * Math.min(1, (0.9 - followThrough) / 0.25);
  }
  if (practice && ball) {
    const moving = rolling(ball);
    moveBall(dt);
    if (moving && !rolling(ball)) toast(practiceResult(), 2200);
    else if (!moving && (practice.left -= dt) <= 0) {
      endPractice();
      changed();
    }
  } else if (game.phase === 'flight' && ball) {
    moveBall(dt);
    if (!rolling(ball)) {
      golfStep(game, () => rules.finishShot(game, ball));
      resultTimer = game.players.length > 4 ? QUICK_RESULT : RESULT_SECONDS;
      changed();
    }
  } else if ((game.phase === 'result' || (game.phase === 'holeOver' && contestOf(game))) && (resultTimer -= dt) <= 0) { // a quick game goes on to its results by itself
    next();
  }
}

// A watching screen gets ~20 positions a second; ease between them.
let target = null;
function glide(dt) {
  if (!target) return;
  const k = 1 - Math.exp(-dt * 18);
  for (const axis of ['x', 'y', 'z']) ball[axis] += (target[axis] - ball[axis]) * k;
}

sound.unlock(); // plays at once where the browser allows it; elsewhere with the first click, tap or key anywhere
document.addEventListener('visibilitychange', () => { if (!document.hidden && sound.state() === 'waiting') sound.unlock(); });
addEventListener('keydown', () => sound.unlock());
let soundAtPress = sound.state();
addEventListener('pointerdown', () => { soundAtPress = sound.state(); sound.unlock(); }, true);
addEventListener('resize', () => view.resize());

// Two clicks, so a stray one cannot throw a round away.
let endTimer;
$('end').onclick = () => {
  const sure = $('end').textContent !== 'End game';
  clearTimeout(endTimer);
  $('end').textContent = sure ? 'End game' : 'Click again to end';
  if (sure) end();
  else endTimer = setTimeout(() => { $('end').textContent = 'End game'; }, 3500);
  $('end').blur();
};
function paintSound() {
  const [icon, words] = { muted: ['🔇', 'Sound is off'], on: ['🔊', 'Sound is on'], waiting: ['🔊', 'Sound starts by itself'] }[sound.state()];
  for (const b of document.querySelectorAll('.sound-button')) { b.textContent = icon; b.title = words; b.setAttribute('aria-label', words); }
}
for (const b of document.querySelectorAll('.sound-button')) b.onclick = () => {
  b.blur();
  // The first click only wakes the browser's sound up (see pointerdown below).
  if (soundAtPress !== 'waiting') sound.setMuted(!sound.isMuted());
};
sound.onChange(() => { paintSound(); if (!watching) changed(); });
paintSound();
async function copyInvite() {
  const url = new URL(`./?room=${code}`, location.href).href;
  try {
    await navigator.clipboard.writeText(url);
    toast('Invite link copied', 1600);
  } catch { prompt('Send this link to your friends:', url); }
}
$('copyWatch').onclick = copyInvite;
$('newCode').hidden = watching;
$('newCode').onclick = () => { newCode(); $('newCode').blur(); };
$('roomTag').onclick = () => { copyInvite(); $('roomTag').blur(); };
$('joinRoom').onsubmit = (e) => {
  e.preventDefault();
  const typed = $('roomInput').value, wanted = cleanCode(/[?&](?:room|watch)=([A-Za-z0-9]+)/.exec(typed)?.[1] ?? typed); // a code, or a whole invite link
  const wrong = !wanted || wanted.length < 4 ? 'Type the code from your friend’s screen.' : wanted === (code || watchCode) && !gone ? 'That is the room you are in now.' : '';
  $('joinError').textContent = wrong; $('joinError').hidden = !wrong;
  if (!wrong) { leaveRoom(); setTimeout(() => location.assign(`./?room=${wanted}`), 250); } // a moment, so everybody here hears that this room closed
};
// Every computer opens a room of its own. To play with somebody at another house, one of the two goes to the other's room.
// The same button is the way back: Cancel while typing or connecting, Leave once in, and then this computer opens its own room again.
function joinButton(words, back = true) { $('joinFriend').textContent = words; $('joinFriend').dataset.back = String(back); }
if (watching) { joinButton('Cancel'); $('roomMore').hidden = true; }
$('joinFriend').onclick = () => {
  if (watching) return location.assign('./');
  const open = $('joinRoom').hidden;
  $('joinRoom').hidden = !open; $('joinFriend').setAttribute('aria-expanded', String(open)); $('joinError').hidden = true;
  if (open) joinButton('Cancel'); else { joinButton('Join a friend’s room', false); $('roomInput').value = ''; }
  if (open) $('roomInput').focus(); else $('joinFriend').blur();
};

const finder = createFinder({ button: $('findRoom'), look: () => opening.look(), go: (id) => { leaveRoom(); setTimeout(() => location.assign(`./?open=${id}`), 250); } });

$('version').innerHTML = `Version ${VERSION} · <a href="https://joshuamoy.com" target="_blank" rel="noopener">Made by Joshua Moy</a>`;
// Only between games; players' phones reconnect to the same room by themselves.
watchForUpdates(() => game.phase === 'lobby' && !practice && !range && !arcade.active && !party.view() && !brief && !votes.on);

// ---------- connect ----------
async function showRoom(roomCode) {
  code = roomCode;
  const url = new URL(`phone.html?room=${code}&at=${SCREEN}`, location.href).href;
  $('code').textContent = code;
  $('roomTag').textContent = `Room ${code} · Invite`;
  $('joinLink').href = url;
  $('joinLink').textContent = url.replace(/^https?:\/\//, '');
  // The library builds this SVG from our own URL, so it is safe to insert.
  $('qr').innerHTML = await QR.toString(url, { type: 'svg', margin: 1, color: { dark: '#2b1b4d', light: '#ffffff' } });
}

/** How many friends' computers are in this room. */
function paintScreens() {
  const n = friends().length;
  $('screens').hidden = !n; $('screens').textContent = n === 1 ? 'A friend’s computer is connected' : `${n} friends’ computers are connected`;
}
const PASS_KEY = 'pocket-open-' + openId; let inOpen = false, self = ''; // in somebody's open room, and what our own phone calls this computer
function stored(key, value) { try { if (value === undefined) return sessionStorage.getItem(key) ?? ''; sessionStorage.setItem(key, value); } catch { /* private mode */ } return ''; }
/** Let in: our own phone gets its own code, that does not say which room this is. */
async function showOpen() {
  const url = new URL(`phone.html?open=${openId}&at=${SCREEN}&by=${encodeURIComponent(self)}&pass=${stored(PASS_KEY)}`, location.href).href;
  $('roomWhose').textContent = 'You’re in!'; $('code').textContent = ''; $('roomTag').hidden = true; $('joinLink').href = url;
  $('help').textContent = 'You’re in. Scan the code with your phone to play.';
  const code = await QR.toString(url, { type: 'svg', margin: 1, color: { dark: '#2b1b4d', light: '#ffffff' } });
  if (!inOpen) return; $('qr').dataset.off = 'false'; $('qr').innerHTML = code; // built from our own URL
}
let shut = 0, gone = false; // how often in a row nobody was at that code, and whether it is over
/** Not in the room (yet): no code to scan, so nobody thinks they are in. */
function waitingFor(words) {
  $('qr').dataset.off = 'true'; $('qr').replaceChildren(Object.assign(document.createElement('span'), { textContent: words }));
  $('roomWhose').textContent = openId ? 'An open room' : 'Not connected yet'; $('code').textContent = watchCode; $('copyWatch').hidden = true;
  $('help').textContent = openId ? words : `${words} Room ${watchCode}`;
}
/** The room is over: never back in by itself. */
function roomClosed(words = 'This room closed.') {
  gone = true;
  if (openId) { waitingFor(words); joinButton('Start my own room'); $('help').textContent = `${words} Tap Start my own room to find another one.`; if (game.phase !== 'lobby' || arcade.active) location.replace('./'); return; }
  waitingFor('This room closed.');
  $('roomWhose').textContent = 'Type your friend’s new code'; $('code').textContent = ''; // the old one is dead
  $('joinRoom').hidden = false; joinButton('Start my own room');
  $('help').textContent = 'This room closed. Join another one, or start your own.';
  if (game.phase !== 'lobby' || arcade.active) location.replace('./');
}
/** This computer goes to another room: its own one closes for everybody in it, and its code is not used again. */
function leaveRoom() {
  if (watching) return;
  opening.close();
  for (const { link } of phones.values()) link.send({ t: 'closed' });
  for (const w of watchers) w.send({ t: 'closed' });
  leaving = true;
  sessionStorage.removeItem(SAVE_KEY);
}
let leaving = false;
let lateBy = {}; // on a friend's computer: how much later than their hand the people here see the host's picture, in seconds
const voiceWho = new Map(); // on a friend's computer: whose voice it is, as a public id
function watch() {
  if (gone) return;
  waitingFor('Connecting…');
  room = joinAsWatcher(watchCode, {
    ...(openId && { open: openId, pass: stored(PASS_KEY), onSelf(me) { self = me; if (inOpen) showOpen(); } }),
    onNear: (as, msg) => arcade.near(as, msg),
    screen: SCREEN,
    onCall: openId ? undefined : answerVoice,
    onOpen: () => { shut = 0; joinButton('Leave this room'); if (openId) { waitingFor('We asked. Wait for their yes.'); return; } $('qr').dataset.off = 'false'; $('copyWatch').hidden = false; showRoom(watchCode); $('help').textContent = 'You’re in your friend’s room. Scan the code to play too.'; $('roomWhose').textContent = 'Your friend’s room'; },
    onMessage(msg) {
      if (msg.t === 'closed' || msg.t === 'room') return roomClosed();
      if (openId && msg.t === 'notNow') return roomClosed('They said not now.');
      if (openId && msg.t === 'welcome') { stored(PASS_KEY, String(msg.pass ?? '').slice(0, 40)); inOpen = true; showOpen(); return; }
      if (msg.t === 'voice') { voiceWho.set(String(msg.id), String(msg.who ?? '')); return voiceMessage(String(msg.id), msg); }
      if ((msg.t === 'chat' || msg.t === 'react') && typeof msg.text === 'string') return showChat(msg);
      if (msg.t === 'late-by') { lateBy = Object.fromEntries(Object.entries(msg.late ?? {}).filter(([as, ms]) => /^p[0-7]$/.test(as) && Number.isFinite(ms)).map(([as, ms]) => [as, Math.max(0, Math.min(0.5, ms / 1000))])); return; }
      if (msg.t === 'news') return news.show(String(msg.text ?? '').slice(0, 90), msg.good === true);
      if (msg.t === 'slow') return slowSign.show(String(msg.words ?? '').slice(0, 90));
      if (msg.t === 'late') { if (ball) ball.events = [...(ball.events ?? []), ...msg.events]; return; }
      if (msg.t !== 'snap' || !Array.isArray(msg.game?.players)) return;
      const before = JSON.stringify(game);
      game = msg.game;
      swingAngle = msg.swingAngle;
      shooter = msg.shooter;
      const practiceChanged = Boolean(practice) !== Boolean(msg.practice) || range !== msg.range || leader !== msg.leader;
      lobby.apply(msg.plaza);
      votes.apply(msg.vote);
      if (msg.records) { recordsSeen = cleanRecords(msg.records); paintRecords(recordsSeen); }
      const tourChanged = party.apply(msg.tour);
      const briefChanged = JSON.stringify(briefSeen) !== JSON.stringify(msg.brief ?? null);
      briefSeen = msg.brief ?? null;
      linesSeen = Array.isArray(msg.lines) ? msg.lines.slice(0, 8).map(String) : []; paintX();
      if (typeof msg.announcer === 'boolean') sound.setAnnouncer(msg.announcer, false);
      range = msg.range;
      leader = msg.leader;
      practice = msg.practice;
      const aidChanged = JSON.stringify(aidSeen) !== JSON.stringify(msg.aid ?? null);
      aidSeen = msg.aid ?? null;
      if (Number.isFinite(msg.swung?.power) && msg.swung.note !== swung?.note && msg.game.phase !== 'ready') { showPower(msg.swung.power); $('swingNote').textContent = String(msg.swung.note).slice(0, 160); $('swingNote').hidden = false; }
      swung = msg.swung ?? null;
      spots = msg.spots ?? {};
      const homesBefore = JSON.stringify(homes);
      homes = cleanHomes(msg.homes);
      const homesChanged = JSON.stringify(homes) !== homesBefore;
      stands.apply(msg.watch);
      pen = msg.pen ?? null;
      target = msg.ball;
      if (msg.replay) hostReplayed = true; else if (hostReplayed && golfReplay?.on && golfReplay.left > 0.6) stopGolfReplay();
      if (!msg.ball) ball = null;
      else if (!ball) ball = { ...msg.ball };
      else {
        const { x, y, z } = ball;
        const events = [...(ball.events ?? []), ...(msg.ball.events ?? [])];
        ball = { ...msg.ball, x, y, z, events };
      }
      arcade.applySnapshot(msg);
      if (practiceChanged || aidChanged || tourChanged || briefChanged || homesChanged || JSON.stringify(game) !== before) paint();
    },
    onClose(reason) {
      slowSign.show(''); lateBy = {}; inOpen = false; self = '';
      if (gone) return;
      shut = reason === 'not-found' ? shut + 1 : 0;
      if (shut > 4) return roomClosed(); // a friend who only refreshed is back long before this
      waitingFor(reason === 'not-found' ? 'That room isn’t open. Trying again…' : 'Connection lost. Trying again…');
      if (game.phase !== 'lobby') toast('Reconnecting…');
      setTimeout(watch, 3000);
    },
  });
}

if (watching) {
  paint();
  watch();
} else {
  restore();
  paint();
  // Phones get a while to find their way back after a refresh; then their turns are skipped.
  setTimeout(() => {
    const missing = game.players.filter((p) => !p.connected);
    if (!missing.length || !game.players.some((p) => p.connected)) return;
    for (const p of missing) golfConnect(game, p.id, false);
    changed();
  }, 15000);
  room = openRoom(code || randomCode());
  setInterval(tickOpen, 1000);
  addEventListener('pagehide', () => room.close());
  addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });
}

function openRoom(wanted, onReady) {
  const mine = host({
    code: wanted,
    onWord(text) { if (mine && room && mine !== room) return; if (text === null) opening.linked(); else if (opening.word(text)) heardRelay(text); },
    onOpen(c) { showRoom(c); save(); onReady?.(c); onReady = null; },
    onPhone,
    onCall: answerVoice,
    onWatcher(w) { if (w.stranger) strangeScreen(w); else addScreen(w); },
    onError() { if (!$('qr').querySelector('svg')) $('qr').textContent = 'Can’t connect. Check your internet. Trying again…'; },
  });
  return mine;
}
function addScreen(w) {
      watchers.add(w);
      const again = moving ? null : comings.screenBack();
      if (!again && game.phase === 'lobby' && !arcade.active) { toast(w.stranger ? 'Someone new is here!' : 'A friend’s computer is connected!', 2400); sound.event('join'); }
      paintScreens();
      const hear = () => voiceScreen(w, (stream, options) => room.call(w.peerId, stream, options)); // friends' computers hear everybody too
      if (!w.stranger) { w.onPeer = hear; hear(); }
      w.onClose(() => { const names = game.players.filter((p) => inRoom(p.id, w)).map((p) => p.name); watchers.delete(w); if (!moving) comings.screenLeft(names); voiceScreenLeft(w); paintScreens(); });
      sendSnapshot();
}

// ---------- open to anyone (open-room.js) ----------
const canOpen = () => game.phase === 'lobby' && !arcade.active && !party.view() && !brief && !moving;
/** One last word, and the line closes; stay: it is only told. */
function sendAway(link, msg = { t: 'closed' }, stay = false) { link?.send(msg); if (!stay) setTimeout(() => link?.close(), 300); }
function setOpen(on) {
  if (on && !canOpen()) return;
  if (on === opening.on || !opening.set(on)) return;
  toast(on ? 'This room is open. You say who comes in.' : 'This room is private again.', 2600);
  hideNames(); tickOpen(); changed();
}
/** While it is open everybody has the name of an animal, on every screen and phone. */
function hideNames() {
  if (!opening.on) return;
  for (const p of game.players) if (!opening.hides(p.id)) { opening.own(p.id, p.name); p.name = opening.nameFor(p.id); phones.get(p.id)?.link.send({ t: 'name', name: p.name }); }
}
function showNames() {
  for (const [id, name] of opening.unmask()) { const p = game.players.find((q) => q.id === id); if (p) { p.name = freeName(name, id); phones.get(id)?.link.send({ t: 'name', name: p.name }); } }
  changed();
}
function tickOpen() {
  if (moving) return;
  const links = [...phones.values()].map((p) => p.link);
  const how = opening.tick({ game: arcade.menu.sport, people: Math.min(8, links.length), home: links.some((l) => !l.stranger), here: [...links, ...watchers].some((l) => l.stranger) }, Date.now());
  if (how === 'alone') { closeOpen(); changed(); }
  if (opening.over && game.phase === 'lobby' && !arcade.active && !party.view()) showNames();
}
/** Private again, and everybody who came in that way is out. */
function closeOpen() {
  opening.close();
  for (const l of [...[...phones.values()].map((p) => p.link), ...watchers]) if (l.stranger) sendAway(l);
}
function strangeScreen(w) {
  const taken = !/^[a-z0-9]{3}$/.test(w.screen) || w.screen === SCREEN || friends().some((q) => q.screen === w.screen);
  const how = taken ? 'closed' : opening.screen(w, Date.now());
  w.onClose(() => { if (opening.gone(w)) changed(); });
  if (how === 'in') strangerIn(w); else if (how === 'asked') { sound.event('join'); changed(); } else sendAway(w, { t: how === 'no' ? 'notNow' : 'closed' });
}
function strangerIn(w) {
  for (const q of [...watchers]) if (q !== w && q.stranger && q.screen === w.screen) q.close();
  w.send({ t: 'welcome', pass: opening.passOf(w.screen) }); addScreen(w);
}
function answerGuest(n, yes) {
  const g = opening.answer(n, yes, Date.now()); if (!g) return;
  if (g.kind === 'screen') { if (!yes) sendAway(g.link, { t: 'notNow' }); else if (g.link) strangerIn(g.link); } else if (yes) g.link?.send({ t: 'again' }); else sendAway(g.link, { t: 'kicked', no: true });
  changed();
}
function heardRelay(text) {
  if (text.startsWith('rooms ')) return finder.rooms(opening.rooms);
  if (text === 'open no') toast('Too many open rooms right now. Try again later.', 3000);
  changed();
}

/** A fresh code. The old room closes and everyone in it is dropped, so no ghost players stay in the lobby. */
function newCode() {
  if (watching || moving || brief || game.phase !== 'lobby' || arcade.active) return;
  closeOpen(); showNames();
  moving = true;
  const old = room;
  let settled = false;
  toast('Getting a new code…', 1500);
  room = openRoom(randomCode(), (c) => {
    if (settled) return;
    settled = true;
    // Everyone in the old room is dropped; their phones say to scan the new code. Nobody is taken along.
    for (const { link } of phones.values()) { link.send({ t: 'closed' }); }
    for (const w of watchers) w.send({ t: 'closed' });
    const dropped = [...phones.values()].map((p) => p.link);
    phones.clear();
    game.players = [];
    leader = null;
    door.clear();
    restingChoices.clear();
    practicing.clear();
    party.forget(); // a new room starts without the old standings
    toast(`New room code: ${c}. Everyone scans it to join again.`, 3200);
    setTimeout(() => { for (const link of dropped) link.close?.(); old.close(); moving = false; }, 800);
    changed();
  });
  setTimeout(() => { // no internet: stay where we are
    if (settled) return;
    settled = true;
    room.close();
    room = old; opening.linked();
    moving = false;
    toast('Couldn’t get a new code. Try again.', 2200);
  }, 10000);
}
startScreenVoice({
  playerNames: () => new Map(game.players.map((p) => [p.id, p.name])),
  isNear: (id) => !watching && inRoom(id),
  // In the park you hear whoever is close to you best; in a game everybody is as loud.
  volume(id) { const mine = playersHere(); return mine && lobby.open ? loudness(watching ? voiceWho.get(id) : id, mine, lobby.places()) : 1; },
});
window.__screenTest = Object.assign(arcade, { lobby, party, view, sound, golf: () => game, __swing: (power) => swing(game.players[game.turn].id, power, 0) }); // for the end-to-end tests
heart.next();
