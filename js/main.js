import { HOLES } from './course.js';
import { CLUBS, launch, stepBall } from './physics.js';
import * as rules from './rules.js';
import { createScene } from './scene.js';
import { host, joinAsWatcher, cleanCode, randomCode } from './net.js';
import { cleanAvatar, randomAvatar } from './avatar.js';
import { REACTIONS, cleanText, createLimiter } from './chat.js';
import { VERSION, watchForUpdates } from './update.js';
import * as sound from './sound.js';
import QR from '../vendor/qrcode.js';

const $ = (id) => document.getElementById(id);
const COLORS = ['#e8432e', '#2878e0', '#e39a00', '#8a44cf'];
const STEP = 1 / 120;
const FLIGHT_SPEED = 1.25; // slightly faster than life keeps turns moving
const RESULT_SECONDS = 3.2;
const PRACTICE_SECONDS = 2.4; // how long a practice ball stays on camera after it stops
const SAVE_KEY = 'phone-golf-session';
const KEYBOARD = 'keyboard';

const watchCode = cleanCode(new URLSearchParams(location.search).get('watch'));
const watching = Boolean(watchCode);

const view = createScene($('view'));
const phones = new Map(); // player id -> {link, lastSeq}
const watchers = new Set();

let game = rules.createGame([]);
let code = '';
let ball = null;
let swingAngle = 0;
let followThrough = 0;
let shownHole = -1;
let accumulator = 0;
let resultTimer = 0;
let charge = null;
let pendingEvents = [];
let sendTimer = 0;
let toastTimer;
let practice = null; // a practice shot on screen: {from, left}; never touches the score
let shooter = null; // stays on camera until their result has been shown

// ---------- saving, so a refresh of the big screen does not end the round ----------
function save() {
  if (watching || game.phase === 'flight') return;
  sessionStorage.setItem(SAVE_KEY, JSON.stringify({ code, game }));
}
function restore() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(SAVE_KEY));
    if (!saved?.code || !Array.isArray(saved.game?.players)) return;
    code = saved.code;
    game = saved.game;
    for (const p of game.players) p.connected = p.id === KEYBOARD;
    if (game.phase === 'lobby') game.players = game.players.filter((p) => p.connected);
  } catch { /* nothing usable saved */ }
}

// ---------- players ----------
const cleanName = (raw) => (typeof raw === 'string' ? raw.slice(0, 200) : '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Player';

function seat(id, name, rawAvatar) {
  const avatar = cleanAvatar(rawAvatar);
  const existing = game.players.find((p) => p.id === id);
  if (existing) {
    existing.name = cleanName(name);
    existing.avatar = avatar;
    rules.setConnected(game, id, true);
    return existing;
  }
  if (game.players.length >= 4) return null;
  const color = COLORS.find((c) => !game.players.some((p) => p.color === c));
  rules.addPlayer(game, { id, name: cleanName(name), color, avatar });
  return game.players.find((p) => p.id === id);
}

function onPhone(link) {
  let id = null;
  link.on((msg) => {
    if (msg.t === 'hello') {
      id = link.id;
      const player = id === KEYBOARD ? null : seat(id, msg.name, msg.avatar);
      if (!player) {
        link.send({ t: 'full' });
        return;
      }
      const previous = phones.get(id);
      phones.set(id, { link, lastSeq: previous?.lastSeq, mayChat: previous?.mayChat ?? createLimiter(), mayDress: previous?.mayDress ?? createLimiter() });
      if (previous && previous.link !== link) previous.link.close();
      link.send({ t: 'you', color: player.color, name: player.name, version: VERSION });
      changed();
      return;
    }
    if (!id || phones.get(id)?.link !== link) return;
    handleInput(id, msg, link);
  });
  link.onClose(() => {
    if (!id || phones.get(id)?.link !== link) return;
    phones.delete(id);
    if (game.phase === 'lobby') game.players = game.players.filter((p) => p.id !== id);
    else rules.setConnected(game, id, false);
    changed();
  });
}

function handleInput(id, msg, link) {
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
    case 'practice':
      practiceSwing(id, msg.power, msg.faceDeg);
      break;
    case 'pose':
      if (mine && game.phase === 'ready' && Number.isFinite(msg.angle)) swingAngle = Math.max(-270, Math.min(270, msg.angle));
      break;
    case 'club':
      if (typeof msg.club === 'string' && Object.hasOwn(CLUBS, msg.club)) { rules.setClub(game, id, msg.club); changed(); }
      break;
    case 'aim':
      if (Number.isFinite(msg.delta)) { rules.nudgeAim(game, id, Math.max(-0.2, Math.min(0.2, msg.delta))); changed(); }
      break;
    case 'avatar': {
      const player = game.players.find((p) => p.id === id);
      if (player && game.phase !== 'flight' && phones.get(id)?.mayDress(performance.now())) { player.avatar = cleanAvatar(msg.avatar); changed(); }
      break;
    }
    case 'react':
    case 'chat': {
      const player = game.players.find((p) => p.id === id);
      const react = msg.t === 'react';
      const body = react ? REACTIONS.find((r) => r === msg.text) : cleanText(msg.text);
      if (!player || !body || !phones.get(id)?.mayChat(performance.now())) return;
      const line = { t: msg.t, name: player.name, color: player.color, text: body };
      showChat(line);
      for (const p of phones.values()) p.link.send(line);
      for (const w of watchers) w.send(line);
      break;
    }
    case 'start': start(); break;
    case 'end': end(); break;
    case 'next': next(); break;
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
  ball = launch({ hole: HOLES[game.holeIndex], pos, club, power, faceDeg, aim, wind: game.wind });
  shooter = { ...player, pos };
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

function start() {
  if (game.phase !== 'lobby' || !game.players.length) return;
  endPractice();
  rules.startGame(game);
  changed();
}

function end() {
  if (game.phase === 'lobby') return;
  endPractice();
  ball = null;
  shooter = null;
  followThrough = 0;
  swingAngle = 0;
  charge = null;
  rules.endGame(game);
  toast('Game ended', 1500);
  changed();
}

function next() {
  if (!['result', 'holeOver', 'gameOver'].includes(game.phase)) return;
  resultTimer = 0;
  ball = null;
  shooter = null;
  if (game.phase === 'gameOver') {
    // Free the seats of people who have left before the next round.
    const present = game.players.filter((p) => p.connected);
    if (present.length) game.players = present;
  }
  swingAngle = 0;
  rules.advance(game);
  changed();
}

function swing(id, power, faceDeg) {
  if (!Number.isFinite(power) || !Number.isFinite(faceDeg)) return;
  power = Math.max(0, Math.min(1.1, power));
  const before = rules.currentPlayer(game);
  if (before?.id !== id || !before.pos) return;
  const { club, aim } = before;
  const pos = { ...before.pos };
  endPractice();
  const launched = rules.applySwing(game, id, { power, faceDeg });
  if (!launched) return;
  ball = launched;
  shooter = { ...game.players.find((p) => p.id === id), club, pos, aim };
  accumulator = 0;
  followThrough = 0.9;
  showPower(power);
  sound.hit(club, power);
  const face = Math.abs(faceDeg);
  const quality = face < 6 ? 'Pure!' : face < 16 ? 'Good contact' : faceDeg > 0 ? 'Pushed right' : 'Pulled left';
  toast(quality, 1100);
  phones.get(id)?.link.send({ t: 'impact', quality });
  changed();
}

// ---------- telling everybody ----------
function distanceFor(player) {
  const cup = HOLES[game.holeIndex].cup;
  return Math.hypot(player.pos.x - cup.x, player.pos.z - cup.z);
}

function changed() {
  save();
  paint();
  if (watching) return;
  const active = rules.currentPlayer(game);
  for (const [id, { link }] of phones) {
    const me = game.players.find((p) => p.id === id);
    if (!me) continue;
    link.send({
      t: 'state',
      phase: game.phase,
      yourTurn: active?.id === id,
      turnName: active?.name ?? '',
      club: me.club,
      clubs: Object.values(CLUBS).map(({ id: clubId, name }) => ({ id: clubId, name })),
      distance: me.pos ? distanceFor(me) : null,
      par: HOLES[game.holeIndex].par,
      hole: game.holeIndex + 1,
      strokes: me.strokes,
      message: game.message ?? '',
    });
  }
  sendSnapshot();
}

// A player's id lets their phone take its seat back, so watching screens never see the real ones.
function withoutIds() {
  const alias = new Map(game.players.map((p, i) => [p.id, p.id === KEYBOARD ? KEYBOARD : `p${i}`]));
  const hide = (p) => p && { ...p, id: alias.get(p.id) ?? 'gone' };
  return { game: { ...game, players: game.players.map(hide) }, shooter: hide(shooter) };
}

function sendSnapshot() {
  sendTimer = 0;
  if (!watchers.size) { pendingEvents = []; return; }
  const snap = { t: 'snap', ...withoutIds(), ball: ball && { ...ball, events: pendingEvents }, swingAngle, practice };
  pendingEvents = [];
  for (const w of watchers) if (!w.busy) w.send(snap);
}

// ---------- on-screen panels ----------
function el(tag, text, props = {}) {
  const node = document.createElement(tag);
  node.textContent = text;
  Object.assign(node, props);
  return node;
}

function toast(text, ms = 2200) {
  if (!text) return;
  $('toast').textContent = text;
  $('toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('on'), ms);
}

function showChat({ t, name, color, text }) {
  if (t === 'react') {
    const node = el('span', text);
    node.append(el('small', name));
    node.style.setProperty('--c', color);
    node.style.setProperty('--tilt', `${Math.random() * 40 - 20}deg`);
    node.style.left = `${25 + Math.random() * 45}%`;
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

const metres = (m) => (m < 10 ? `${m.toFixed(1)} m` : `${Math.round(m)} m`);
const total = (p) => p.scores.reduce((sum, s) => sum + (s ?? 0), 0);

let cardTimer;
let lastPhase = '';
let lastTurn = '';
function paint() {
  const hole = HOLES[game.holeIndex];
  const active = rules.currentPlayer(game);
  const inLobby = game.phase === 'lobby';
  if (shownHole !== game.holeIndex) {
    shownHole = game.holeIndex;
    view.setHole(hole);
  }

  $('lobby').hidden = !inLobby || Boolean(practice);
  $('hud').hidden = inLobby;
  $('end').hidden = watching;
  $('players').replaceChildren(...game.players.map((p) => {
    const li = el('li', p.name, { className: p.connected ? '' : 'off' });
    li.style.setProperty('--c', p.color);
    return li;
  }));
  $('start').disabled = !game.players.length;
  $('keyboard').hidden = game.players.some((p) => p.id === KEYBOARD);

  $('holeName').textContent = hole.name;
  $('holeInfo').textContent = `Hole ${game.holeIndex + 1} of ${HOLES.length} · Par ${hole.par}`;
  $('scores').replaceChildren(...game.players.map((p) => {
    const li = el('li', p.name, { className: `${p.connected ? '' : 'off'} ${active?.id === p.id ? 'now' : ''}` });
    li.style.setProperty('--c', p.color);
    li.append(el('span', p.done ? `${p.strokes} ✓` : String(p.strokes)));
    return li;
  }));
  const wind = game.wind ?? { x: 0, z: 0 };
  $('windArrow').style.transform = `rotate(${Math.atan2(wind.x, -wind.z)}rad)`;
  $('windSpeed').textContent = `Wind ${Math.hypot(wind.x, wind.z).toFixed(0)} m/s`;
  $('turn').hidden = !active;
  if (active) {
    $('turnName').textContent = active.connected ? active.name : `Waiting for ${active.name}'s phone`;
    const how = active.id === KEYBOARD ? ' · hold Space to swing, arrows aim, 1–4 club' : '';
    $('turnInfo').textContent = `${CLUBS[active.club]?.name ?? ''} · ${metres(distanceFor(active))} to the pin${how}`;
  }

  const over = game.phase === 'holeOver' || game.phase === 'gameOver';
  if (over) paintCard();
  if (!over) { clearTimeout(cardTimer); $('card').hidden = true; }
  else if (game.phase !== lastPhase) {
    // Let the last putt be celebrated before the scorecard covers it.
    cardTimer = setTimeout(() => { $('card').hidden = false; }, game.phase === 'holeOver' && ball ? 2800 : 0);
  }

  const turnKey = `${game.holeIndex}/${active?.id}/${active?.strokes}`;
  if (game.phase !== lastPhase || turnKey !== lastTurn) {
    if (game.phase === 'ready') {
      showPower(0);
      if (game.players.length > 1 && active) toast(`${active.name}'s turn`, 1500);
    } else if (game.phase === 'result' || (game.phase === 'holeOver' && ball)) toast(game.message, 2600);
    lastPhase = game.phase;
    lastTurn = turnKey;
  }
}

function paintCard() {
  const final = game.phase === 'gameOver';
  $('cardTitle').textContent = game.message || (final ? 'Final scores' : 'Hole complete');
  const head = el('tr', '');
  head.append(el('th', 'Player'), ...HOLES.map((h, i) => el('th', `${i + 1} (${h.par})`)), el('th', 'Total'));
  const full = game.players.filter((p) => HOLES.every((_, i) => p.scores[i] != null));
  const best = Math.min(...full.map(total));
  $('cardTable').replaceChildren(head, ...game.players.map((p) => {
    const row = el('tr', '', { className: final && full.includes(p) && total(p) === best ? 'win' : '' });
    row.append(el('td', p.name), ...HOLES.map((_, i) => el('td', p.scores[i] ?? '–')), el('td', total(p)));
    return row;
  }));
  $('next').textContent = final ? 'Play again' : 'Next hole';
  $('next').hidden = watching;

}

// ---------- main loop ----------
let previous = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - previous) / 1000);
  previous = now;

  if (!watching) advanceSimulation(dt);
  else if (ball) glide(dt);

  const onCamera = (practice || ['flight', 'result', 'holeOver'].includes(game.phase)) && shooter;
  const active = onCamera || (rules.currentPlayer(game) ?? game.players[0]);
  const events = ball?.events ?? [];
  for (const e of events) sound.event(typeof e === 'string' ? e : e.type);
  view.update({
    ball,
    player: active?.pos ? { id: active.id, avatar: active.avatar, pos: active.pos, color: active.color, club: active.club, aim: active.aim } : null,
    others: game.players.filter((p) => p.id !== active?.id && !p.done && p.pos).map(({ id, avatar, pos, color }) => ({ id, avatar, pos, color })),
    phase: practice ? (rolling(ball) ? 'flight' : 'result') : game.phase,
    wind: game.wind,
    swingAngle,
    dt,
  });
  if (events.length) {
    pendingEvents.push(...events);
    ball.events = [];
  }
  if (!watching && watchers.size && (sendTimer += dt) > 0.05) sendSnapshot();
  requestAnimationFrame(frame);
}

const rolling = (b) => b?.mode === 'fly' || b?.mode === 'roll';

function moveBall(dt) {
  accumulator += dt * FLIGHT_SPEED;
  while (accumulator >= STEP && rolling(ball)) {
    stepBall(HOLES[game.holeIndex], ball, STEP);
    accumulator -= STEP;
  }
}

function practiceResult() {
  if (ball.mode === 'holed') return 'In the hole! (practice)';
  if (ball.mode === 'water') return 'Splash! (practice)';
  if (ball.mode === 'out') return 'Out of bounds (practice)';
  return `Practice: ${metres(Math.hypot(ball.x - practice.from.x, ball.z - practice.from.z))}`;
}

function advanceSimulation(dt) {
  if (charge) {
    charge.value = Math.min(1.1, charge.value + dt / 1.3);
    showPower(charge.value);
    swingAngle = charge.value * 150;
  }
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
      rules.finishShot(game, ball);
      resultTimer = RESULT_SECONDS;
      changed();
    }
  } else if (game.phase === 'result' && (resultTimer -= dt) <= 0) {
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

// ---------- keyboard play ----------
const keyboardTurn = () => game.phase === 'ready' && rules.currentPlayer(game)?.id === KEYBOARD;
addEventListener('keydown', (e) => {
  sound.unlock();
  if (watching || e.target.closest?.('button,a')) return;
  if (e.code === 'Space') e.preventDefault();
  if (!keyboardTurn()) return;
  if (e.code === 'Space' && !e.repeat) charge = { value: 0 };
  if (e.code === 'ArrowLeft') handleInput(KEYBOARD, { t: 'aim', delta: -0.015 });
  if (e.code === 'ArrowRight') handleInput(KEYBOARD, { t: 'aim', delta: 0.015 });
  const club = Object.keys(CLUBS)[Number(e.key) - 1];
  if (club) handleInput(KEYBOARD, { t: 'club', club });
});
addEventListener('keyup', (e) => {
  if (e.code !== 'Space' || !charge) return;
  const power = charge.value;
  charge = null;
  if (keyboardTurn()) swing(KEYBOARD, power, (Math.random() - 0.5) * 14);
});
addEventListener('blur', () => { if (charge) { charge = null; swingAngle = 0; showPower(0); } });
addEventListener('pointerdown', () => sound.unlock());
addEventListener('resize', () => view.resize());

$('start').onclick = () => { start(); $('start').blur(); };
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
$('next').onclick = () => { next(); $('next').blur(); };
$('keyboard').onclick = () => { seat(KEYBOARD, 'Keyboard', randomAvatar()); changed(); $('keyboard').blur(); };
$('copyWatch').onclick = async () => {
  const url = new URL(`index.html?watch=${code}`, location.href).href;
  try {
    await navigator.clipboard.writeText(url);
    toast('Link copied', 1400);
  } catch { prompt('Send this link to your friend:', url); }
};

$('version').textContent = `Version ${VERSION}`;
// Only between games; players' phones reconnect to the same room by themselves.
watchForUpdates(() => game.phase === 'lobby' && !practice);

// ---------- connect ----------
async function showRoom(roomCode) {
  code = roomCode;
  const url = new URL(`phone.html?room=${code}`, location.href).href;
  $('code').textContent = code;
  $('roomTag').textContent = `Room ${code}`;
  $('joinLink').href = url;
  $('joinLink').textContent = url.replace(/^https?:\/\//, '');
  // The library builds this SVG from our own URL, so it is safe to insert.
  $('qr').innerHTML = await QR.toString(url, { type: 'svg', margin: 1, color: { dark: '#12321f', light: '#fffdf3' } });
}

function watch() {
  $('start').hidden = true;
  $('keyboard').hidden = true;
  $('keyboard').style.display = 'none';
  $('copyWatch').hidden = true;
  $('help').textContent = 'Connecting to your friend’s game…';
  showRoom(watchCode);
  joinAsWatcher(watchCode, {
    onOpen: () => { $('help').textContent = 'You’re watching this room. Scan the code to play too; the host starts the game.'; },
    onMessage(msg) {
      if ((msg.t === 'chat' || msg.t === 'react') && typeof msg.text === 'string') return showChat(msg);
      if (msg.t !== 'snap' || !Array.isArray(msg.game?.players)) return;
      const before = JSON.stringify(game);
      game = msg.game;
      swingAngle = msg.swingAngle;
      shooter = msg.shooter;
      const practiceChanged = Boolean(practice) !== Boolean(msg.practice);
      practice = msg.practice;
      target = msg.ball;
      if (!msg.ball) ball = null;
      else if (!ball) ball = { ...msg.ball };
      else {
        const { x, y, z } = ball;
        const events = [...(ball.events ?? []), ...(msg.ball.events ?? [])];
        ball = { ...msg.ball, x, y, z, events };
      }
      if (practiceChanged || JSON.stringify(game) !== before) paint();
    },
    onClose(reason) {
      $('help').textContent = reason === 'not-found' ? 'That room isn’t open. Ask your friend for a new link. Retrying…' : 'Connection lost. Reconnecting…';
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
    for (const p of missing) rules.setConnected(game, p.id, false);
    changed();
  }, 15000);
  const room = host({
    code: code || randomCode(),
    onOpen(c) { showRoom(c); save(); },
    onPhone,
    onWatcher(w) {
      watchers.add(w);
      w.onClose(() => watchers.delete(w));
      sendSnapshot();
    },
    onError() { if (!$('qr').querySelector('svg')) $('qr').textContent = 'Can’t reach the pairing service. Check your internet; retrying…'; },
  });
  addEventListener('pagehide', () => room.close());
  addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });
}
requestAnimationFrame(frame);
