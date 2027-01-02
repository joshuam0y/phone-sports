// Phone controller. phone.html loads this on iPhones and Android phones.
import { keepUpright, pageBox, pagePoint, pageSize } from './upright.js';
import { createAwake } from './awake.js';
import { VERSION, watchForUpdates } from './update.js';
import { QUICK, REACTIONS, cleanText } from './chat.js';
import { SwingDetector } from './swing.js';
import { drawHole, holeFrom, holeView } from './hole-map.js';
import { farParts, fliesWords, mph, stopsWords } from './units.js';
import { swingWords } from './advice.js';
import { AVATAR_OPTIONS, CATEGORIES, COLOR_PARTS, cleanAvatar, randomAvatar } from './avatar.js';
import { joinAsPhone, cleanCode } from './net.js';
import { createLevels, showLevel } from './levels.js';
import { createPhoneArcade } from './phone-arcade.js';
import { createMoves } from './phone-moves.js';
import { createPictures } from './maker-pictures.js';
import { ALL_COLORS as COLORS, COLOR_NAMES } from './rules.js';
import { drawIcons } from './icons.js';
import { drawAvatar } from './avatar-flat.js';
import { startPhoneVoice } from './voice-phone.js';
import { ArmTracker } from './arm-live.js';
import { GyroZero } from './gyro-zero.js';
import { createStream } from './stream.js';
import { createPhoneSitOut } from './sitout-phone.js';
import { createJoinPhone, joinWords } from './join-phone.js';
import { createDetector as createMoreDetector } from './motion-more.js';
import { createDrillDetector, practiceWords } from './plaza-practice.js';
import { isMorePractice } from './plaza-drills.js';
import { askAndroid, isAndroid, linkFor, openSensors, otherBrowser } from './sensors.js';

const $ = (id) => document.getElementById(id);
const screenSize = window.screen;
const AIM_STEP = 0.012;      // radians per tick while an aim button is held
const POSE_MS = 15;
const ANDROID = isAndroid(navigator.userAgent, navigator.maxTouchPoints, Math.min(screenSize.width, screenSize.height));
const PRACTICE_IDLE_MS = 30000;
const PRACTICE_IDLE_TURN_MS = 15000; // on your own turn, so the game does not wait long
const RESEND_MS = 700;
const RESEND_TRIES = 6;
const SENSOR_WAIT_MS = 2000;
const SPARE_WAIT_MS = 700;
const BUSY_RATE = 150;       // deg/s; touches during a swing are the hand slipping, not a choice

// ---------- things remembered on this phone ----------
const store = {
  get(key) { try { return localStorage.getItem(`phone-golf-${key}`); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(`phone-golf-${key}`, value); } catch { /* private browsing */ } },
};
const golfLevels = createLevels(store);
function phoneId() {
  let id = store.get('id');
  if (!id) {
    id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
    store.set('id', id);
  }
  return id;
}
function savedAvatar() {
  try { return cleanAvatar(JSON.parse(store.get('avatar') || 'null') ?? undefined); } catch { return cleanAvatar(); }
}

const id = phoneId();
const link = new URLSearchParams(location.search);
let openId = /^[a-z0-9]{16}$/.test(link.get('open') ?? '') ? link.get('open') : ''; // somebody's open room, from the code on our own computer
let room = openId || cleanCode(link.get('room'));
const cleanAt = (v) => (/^[a-z0-9]{3}$/.test(v ?? '') ? v : '');
function storedAt(code, value) {
  if (!code) return '';
  try {
    if (value === undefined) return cleanAt(localStorage.getItem(`phone-golf-at-${code}`));
    if (value) localStorage.setItem(`phone-golf-at-${code}`, value); else localStorage.removeItem(`phone-golf-at-${code}`);
  } catch { /* private mode */ }
  return value ?? '';
}
let at = cleanAt(link.get('at')) || storedAt(room);
if (room && at) storedAt(room, at);
function openLook() { document.documentElement.toggleAttribute('data-open', Boolean(openId)); } // no voice, no typing and nothing to invite with (css)
openLook();
let roomFromLink = Boolean(room);
let hasAvatar = Boolean(store.get('avatar'));
let avatar = hasAvatar ? savedAvatar() : { ...randomAvatar(Math.random, { full: true }), shirt: 'mine' }; // a new person wears their own colour
let screen = 'home';
const screenOrientation = window.screen.orientation;

const RATES = [600, 800, 1100];
const savedRate = Number(store.get('fullRate'));
// gravitySign -1: iPhones report gy as negative when upright, so holding the phone up to read it never arms.
const detector = new SwingDetector({ gravitySign: -1, fullRate: RATES.includes(savedRate) ? savedRate : 800 });

// Every sport except golf, and the menu.
const arcade = createPhoneArcade({
  send: (msg) => send(msg), stream: createStream((msg) => sendFast(msg)), store, sound: { tone, whack }, refresh: () => refresh(),
  open: () => canSwing(),
  look: () => ({ avatar, color: getComputedStyle(document.documentElement).getPropertyValue('--me').trim() }),
  fullRate: () => detector.fullRate,
  stopPractice() { practice = false; },
  aligned() { tracker.align(); }, // the racket's straight ahead as well
});

function show(name) {
  screen = name;
  for (const el of document.querySelectorAll('[data-screen]')) el.hidden = el.id !== name;
  refresh();
}

// ---------- sound (the silent switch mutes it; the help text says so) ----------
let audio;
let quiet = store.get('quiet') === '1';
function unlockAudio() {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state !== 'running') audio.resume().catch(() => {});
  } catch { /* no sound on this phone */ }
}
function envelope(peak, seconds, delay = 0) {
  const g = audio.createGain();
  const t = audio.currentTime + delay;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  g.connect(audio.destination);
  return g;
}
function tone(from, to, seconds, peak, delay = 0) {
  if (quiet || audio?.state !== 'running') return;
  const t = audio.currentTime + delay;
  const o = audio.createOscillator();
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + seconds);
  o.connect(envelope(peak, seconds, delay));
  o.start(t);
  o.stop(t + seconds + 0.02);
}
function whack(power) {
  navigator.vibrate?.(40 + 60 * Math.min(1, power)); // Android only
  const loud = 0.25 + 0.6 * Math.min(1, power);
  tone(240, 70, 0.14, loud);
  if (quiet || audio?.state !== 'running') return;
  const noise = audio.createBuffer(1, audio.sampleRate * 0.06, audio.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 2600;
  source.buffer = noise;
  source.connect(filter).connect(envelope(loud, 0.06));
  source.start();
}

// ---------- keeping the screen awake ----------
const awake = createAwake({ wanted: () => screen !== 'home' });
const stayAwake = () => awake.look();

// ---------- motion sensors ----------
let listening = false;
let injected = false;    // the end-to-end test supplies samples instead of the phone
let sensorAt = -Infinity; // last sample with a gyro reading
let accelAt = -Infinity;
let sensorTimer;
let spareTimer;
let closeSpare = () => {};
let eventAt = -Infinity; // last motion event with a gyro reading
let busyUntil = 0;

// Must be called directly from a tap: phones only show their question then.
async function askForMotion() {
  const ask = (type) => (typeof type?.requestPermission === 'function' ? type.requestPermission() : null);
  // Chrome has one question for motion and orientation, so there a second request would only get in the way of the first.
  if (ANDROID) return askAndroid(typeof window.DeviceMotionEvent?.requestPermission === 'function' ? () => DeviceMotionEvent.requestPermission() : null, motionArrives);
  if (typeof window.DeviceMotionEvent?.requestPermission !== 'function') return 'missing';
  try {
    const motion = ask(DeviceMotionEvent);
    // Hunting points with the orientation sensor. Ask during the same tap; hunting still works with motion alone if this is refused.
    try { Promise.resolve(ask(window.DeviceOrientationEvent)).catch(() => {}); } catch { /* motion alone remains */ }
    if (await motion === 'granted') return 'granted';
  } catch { /* closed, or not allowed */ }
  return 'denied';
}

/** Whether the phone can be felt, either way, within this time. */
function motionArrives(ms) {
  return new Promise((resolve) => {
    let close = () => {};
    const end = (yes) => { clearTimeout(timer); removeEventListener('devicemotion', check); close(); resolve(yes); };
    const check = (e) => { if (Number.isFinite(e.rotationRate?.alpha) && Number.isFinite(e.accelerationIncludingGravity?.y)) end(true); };
    const timer = setTimeout(() => end(false), ms);
    addEventListener('devicemotion', check);
    close = openSensors((s) => { if (Number.isFinite(s.gy)) end(true); });
  });
}

function listen() {
  if (!listening) addEventListener('devicemotion', onMotion);
  listening = true;
  clearTimeout(sensorTimer);
  const asked = performance.now();
  // No motion events after a moment: read the sensors the other way, until the events come after all.
  clearTimeout(spareTimer);
  if (ANDROID) spareTimer = setTimeout(() => {
    if (sensorAt >= asked || injected) return;
    closeSpare();
    closeSpare = openSensors((s) => { if (performance.now() - eventAt > 500) onReading(s); });
  }, SPARE_WAIT_MS);
  sensorTimer = setTimeout(() => {
    if (sensorAt >= asked || document.visibilityState !== 'visible') return;
    problem(accelAt >= asked ? 'nogyro' : 'silent');
  }, SENSOR_WAIT_MS);
}

const gyroZero = new GyroZero();
function onMotion(e) {
  if (injected) return;
  const g = e.accelerationIncludingGravity;
  const r = e.rotationRate;
  if (Number.isFinite(r?.alpha)) eventAt = performance.now();
  else if (performance.now() - sensorAt < 500) return; // the spare sensors are doing the work
  onReading({ t: e.timeStamp || performance.now(), rx: r?.alpha, ry: r?.beta, rz: r?.gamma, gx: g?.x ?? null, gy: g?.y ?? null, gz: g?.z ?? null });
}
function onReading({ t, rx, ry, rz, gx, gy, gz }) {
  if (injected) return;
  // Android reports gravity the other way round. Everything after this uses the iPhone's way.
  if (ANDROID) [gx, gy, gz] = [gx, gy, gz].map((v) => (Number.isFinite(v) ? -v : v));
  if (Number.isFinite(gx) && Number.isFinite(gy) && Number.isFinite(gz)) {
    accelAt = performance.now();
  }
  // alpha, beta, gamma are the device's x, y, z axes here.
  handleSample(gyroZero.fix({ t, rx, ry, rz, gx, gy, gz }));
}

// Said when a swing did not count, so the player knows what to change.
const TIPS = {
  slow: 'Almost! Swing down faster, right through the ball.',
  offplane: 'Almost! Swing back down the way you went up.',
  timeout: 'Start again: hold still, then swing.',
  gap: 'Lost the motion signal for a moment. Try again.',
};
let tip = '';
let wasDetecting = false;
function handleSample(sample) {
  if (Number.isFinite(sample?.rx) && Number.isFinite(sample.ry) && Number.isFinite(sample.rz)) {
    sensorAt = performance.now();
    if (Math.hypot(sample.rx, sample.rz) > BUSY_RATE) busyUntil = Math.max(busyUntil, sensorAt + 700);
    // Pointing at the floor means it is being held as a club: any touch is the grip. (Down is +y on an iPhone.)
    const { gx, gy, gz } = sample;
    if (gy > 0.45 * Math.hypot(gx, gy, gz)) busyUntil = Math.max(busyUntil, sensorAt + 350);
    if (problemKind === 'silent' || problemKind === 'nogyro') clearProblem();
  }
  if (!$('settings').hidden) { if (Number.isFinite(sample?.rx) && Number.isFinite(sample.rz)) tryOut(sample); }
  followArm(sample);
  if (arcade.lining(sample)) return;
  if (arcade.on) { arcade.sample(sample); return; }
  if (drill) {
    if (drill.detector) {
      const e = drill.detector.push(sample);
      if (e) { if (e.sport === 'baseball') e.pitch = state?.drill?.pitch; send(e); }
      return;
    }
  }
  const on = detecting();
  if (on !== wasDetecting) {
    wasDetecting = on;
    detector.reset();
    paintGrip();
  }
  if (!on) return;
  const before = detector.state;
  const event = detector.push(sample);
  if (event?.type === 'armed') {
    navigator.vibrate?.(25);
    outcome = null;
    tone(880, 880, 0.06, 0.25);
    tone(1320, 1320, 0.09, 0.25, 0.09);
    tip = '';
  } else if (event?.type === 'swing') { tip = ''; onSwing(event); }
  else if (event?.type === 'reset') tip = TIPS[event.reason] ?? '';
  if (event || detector.state !== before) paintGrip();
  sendPose();
}

const PROBLEMS = {
  tap: ['You’re in! One last tap', 'Turn on motion so the game can feel your swings. Choose Allow if your phone asks.', []],
  denied: ['Motion is turned off', 'The game can’t feel your swing without it. Your iPhone remembers “Don’t Allow” until Safari is fully closed.', [
    'Swipe up from the bottom and pause, then flick Safari off the top of the screen.',
    'Scan the code again, tap to join, and choose Allow.',
    'Still not asked? Open Settings, find Safari, then Advanced, Website Data. Delete this site and try again.']],
  missing: ['Open this in Safari', 'This app’s built-in browser can’t feel your swing.', [
    'Look for a share, menu or compass button and choose Open in Safari.',
    'Or point the Camera app at the code on the big screen.',
    'If you are in Safari, check the address starts with https.']],
  silent: ['Can’t feel your phone move', 'Motion is on, but nothing is coming through.', [
    'If this page opened inside another app, open it in Safari instead.',
    'Lock and unlock your iPhone, then try again.',
    'If that doesn’t help, close Safari fully and scan the code again.']],
  nogyro: ['Can’t feel your phone turn', 'The swing needs your iPhone’s gyroscope, and it isn’t working right now.', [
    'Try again. It may just be slow to start.',
    'If that doesn’t help, restart your iPhone.']],
};
if (ANDROID) Object.assign(PROBLEMS, {
  denied: ['Motion is turned off', 'The game can’t feel your swing without it.', [
    'Tap Try again, and choose Allow if your browser asks about motion.',
    'Not asked? Tap the icon left of the address, then Permissions, then Reset permissions.',
    'Reload this page and join again.']],
  missing: ['Open this in Chrome', 'This app’s built-in browser can’t feel your swing.', [
    'Open the menu and choose Open in Chrome or Open in browser.',
    'Check that the address starts with https.']],
  silent: ['Can’t feel your phone move', 'Your browser is blocking the motion sensors.', [
    'In Chrome, open the menu, Settings, Site settings, Motion sensors, and allow them.',
    'If this page opened inside another app, open it in Chrome instead.',
    'Then tap Try again.']],
  nogyro: ['Can’t feel your phone turn', 'The swing needs a gyroscope. Some cheaper phones don’t have one.', [
    'Try again. It may just be slow to start.',
    'If that doesn’t help, this phone can’t be a controller. Try another phone.']],
});
let problemKind = null;
let other = ANDROID ? otherBrowser(navigator.userAgent) : null;
if (ANDROID) navigator.userAgentData?.getHighEntropyValues?.(['model']).then(({ model }) => { other = otherBrowser(navigator.userAgent, model); }).catch(() => {});
function problem(kind) {
  problemKind = kind;
  const [title, text, steps] = PROBLEMS[kind];
  $('problemTitle').textContent = title;
  $('problemText').textContent = text;
  $('problemSteps').replaceChildren(...steps.map((s) => Object.assign(document.createElement('li'), { textContent: s })));
  // One tap to the other browser, which has its own answer to the motion question.
  $('problemRetry').textContent = kind === 'tap' ? 'Turn on motion' : 'Try again';
  $('problemLater').hidden = !wanted; // in the room already: walking around works without it
  $('problemOther').hidden = !other || ['nogyro', 'tap'].includes(kind);
  if (other) { $('problemOther').textContent = `Open in ${other.name}`; $('problemOther').href = linkFor(location.href.split('?')[0] + ($('codeInput').value ? `?room=${encodeURIComponent($('codeInput').value)}` : ''), other); }
  $('problem').hidden = false;
}
function clearProblem() {
  problemKind = null;
  $('problem').hidden = true;
}

// ---------- connection ----------
let session = null;
let attempt = 0;         // callbacks from an older connection are ignored
let connected = false;
let synced = false;      // the big screen has told us where the game stands since we connected
let wanted = false;
let connectingSince = 0;
let retryTimer;
let failures = 0;

function connect() {
  clearTimeout(retryTimer);
  const mine = ++attempt;
  const old = session;
  session = null;
  old?.close();
  connected = synced = false;
  wanted = true;
  connectingSince = performance.now();
  setLink(state ? 'Getting you back in…' : 'Connecting…');
  const current = () => mine === attempt;
  try {
    session = joinAsPhone(room, {
      name: myName, id, avatar, handed: arcade.handed, color: myColor, at, open: openId, pass: link.get('pass') ?? '',
      onOpen() {
        if (!current()) return;
        connected = true;
        connectingSince = failures = shutSince = 0; lostWhy = '';
        avatarToSend = false; // it went along with the hello
        setLink('');
        if (!openId) voice.linked();
      },
      onMessage(msg) { if (current()) onMessage(msg); },
      onClose(reason) { if (current()) lost(reason); },
    });
  } catch { lost('error'); }
}

let shutSince = 0; // since when nobody is at that code
/** The room is over: stop trying it, and ask for the new code. */
function roomOver() {
  hangUp();
  const was = openId; shutSince = 0; room = ''; openId = ''; roomFromLink = false; openLook();
  $('codeInput').value = '';
  history.replaceState(null, '', 'phone.html');
  show('home'); paintHome();
  $('homeError').textContent = was ? 'This room closed. Scan the code on your big screen to play again.' : 'This room closed. Scan the new code to join.';
}

function lost(reason) {
  voice.unlinked();
  connected = synced = false;
  connectingSince = 0;
  session = null;
  if (!wanted) return;
  failures++; lostWhy = reason;
  shutSince = reason === 'not-found' ? shutSince || Date.now() : 0;
  if (shutSince && Date.now() - shutSince > 25000) return roomOver(); // a big screen that only refreshed is back long before this
  setLink(reason === 'not-found' ? `${openId ? 'This room' : `Room ${room}`} isn’t open. Still trying…` : 'Connection lost. Getting you back in…', reason === 'not-found');
  clearTimeout(retryTimer);
  // A hidden page stays quiet, so two tabs on one phone don't keep pushing each other out.
  retryTimer = setTimeout(() => { if (document.visibilityState === 'visible') connect(); }, Math.min(5000, 700 * failures));
}

// The part of the page you can really see. Browser bars (Safari, Chrome, in-app browsers) may lie over the rest.
function fit() {
  if (document.activeElement?.matches('input')) return; // the keyboard is up
  const page = pageSize(), flipped = page.h !== innerHeight, seen = flipped ? page.h : Math.round(window.visualViewport?.height ?? innerHeight);
  if (seen > 200) document.documentElement.style.setProperty('--seen', `${Math.min(seen, page.h)}px`);
  // With voice chat on, the whole page gets a little smaller, so everything keeps its place and Hold to talk has the bottom for itself.
  const strip = $('talk')?.offsetHeight ?? 0, high = Math.min(seen, page.h);
  if (seen > 200) document.documentElement.style.setProperty('--fit', strip ? ((high - strip) / high).toFixed(4) : '1');
  if (scrollY) scrollTo(0, 0);
}
fit();
for (const type of ['resize', 'orientationchange', 'pageshow', 'focusout']) addEventListener(type, () => { fit(); setTimeout(fit, 350); });
window.visualViewport?.addEventListener('resize', fit);
addEventListener('pocket-fit', fit);

// Menus, swinging and steering stay upright when the phone is turned. Only games with a stick and what is around a race turn along with it.
keepUpright({ hold: () => arcade.held === 'upright', changed() { fit(); dispatchEvent(new Event('resize')); } });
let locked = null;
/** Android can really lock it, in full screen only. */
function lockPage() {
  if (!ANDROID || !document.fullscreenElement) { locked = null; return; }
  const want = arcade.held === 'any' ? 'any' : 'portrait'; if (want === locked) return;
  locked = want;
  try { if (want === 'any') screenOrientation?.unlock(); else screenOrientation?.lock(want).catch(() => {}); } catch { /* this browser cannot */ }
}
setInterval(lockPage, 300);

// Locking the iPhone or switching apps freezes this page, and the link dies without a word.
let hiddenAt = 0;
function wakeUp() {
  if (document.visibilityState !== 'visible') { hiddenAt ||= Date.now(); return; }
  const away = hiddenAt ? Date.now() - hiddenAt : 0;
  hiddenAt = 0;
  stayAwake();
  if (audio && audio.state !== 'running') audio.resume().catch(() => {});
  if (listening && !injected) listen();
  const stuck = !connected && (!connectingSince || performance.now() - connectingSince > 5000);
  if (wanted && (stuck || away > 8000)) connect();
}
document.addEventListener('visibilitychange', wakeUp);
addEventListener('pageshow', wakeUp);
addEventListener('online', wakeUp);

function send(msg) { if (connected) session?.send(msg); }
const voice = startPhoneVoice({ getSession: () => session, send });
const joining = createJoinPhone({ send });
const sitOut = createPhoneSitOut({ send, refresh: () => refresh() });
function sendFast(msg) { if (connected) session?.sendFast(msg); }

function setLink(text, canChange = false) {
  $('link').hidden = !text;
  $('linkText').textContent = text;
  // Never been in: the controller must not look as if it works. Over the whole screen, with what is going on and one button.
  const out = Boolean(text) && !state, w = out ? joinWords({ room, tries: failures, why: lostWhy, online: navigator.onLine !== false, asked, open: Boolean(openId) }) : null;
  $('link').toggleAttribute('data-out', out);
  $('link').toggleAttribute('data-busy', out && (!w.button || asked));
  $('linkTitle').hidden = $('linkHelp').hidden = !out; $('linkText').hidden = out;
  if (out) { $('linkTitle').textContent = w.title; $('linkHelp').textContent = w.text; $('changeCode').textContent = w.button === 'retry' ? 'Change code' : w.label; }
  $('linkWhy').hidden = !out || !failures; $('linkWhy').textContent = `Version ${VERSION} · ${lostWhy || 'waiting'} · try ${failures}`;
  $('changeCode').hidden = out ? !['code', 'back'].includes(w.button) : !canChange;
  $('tryNow').hidden = !out || w.button !== 'retry';
}
let asked = false; // removed by the host, who has been asked to let us back in
let lostWhy = ''; // why the last try did not work

function hangUp() {
  asked = false;
  if (connected) session?.send({ t: 'leaveRoom' });
  voice.unlinked();
  wanted = false;
  attempt++;
  clearTimeout(retryTimer);
  session?.close();
  session = null;
  connected = synced = false;
  state = null;
  pending = null;
  waiting = null;
  arcade.reset();
  practice = false;
  $('motionOff').hidden = true;
}

// ---------- game state from the big screen ----------
let state = null;
let myName = '';
let localClub = 'driver';
let clubSentAt = -Infinity, clubPhase = '';

const text = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, 120) : '');

let removed = ''; // the room whose host removed us
let screenVersion = '';
function paintVersion() {
  const mismatch = screenVersion && screenVersion !== VERSION;
  for (const node of document.querySelectorAll('.version')) node.textContent = `Version ${VERSION}`;
  $('mismatch').hidden = !mismatch;
  const [mine, theirs] = [VERSION, screenVersion].map((v) => v.split('.').map(Number));
  const older = mismatch && (theirs[0] - mine[0] || theirs[1] - mine[1] || (theirs[2] ?? 0) - (mine[2] ?? 0)) > 0;
  $('mismatch').textContent = !mismatch ? '' : older ? 'There is a new version. Tap here to update.' : 'The big screen is out of date. Refresh the page there.';
  $('mismatch').onclick = older ? async () => {
    try { await fetch(location.href, { cache: 'reload' }); } finally { location.reload(); }
  } : null;
}

function onMessage(msg) {
  if (arcade.message(msg)) return;
  switch (msg.t) {
    case 'you':
      asked = false; removed = '';
      if (!state) joining.welcome(msg.in);
      if (/^#[0-9a-f]{3,8}$/i.test(msg.color)) document.documentElement.style.setProperty('--me', msg.color);
      $('myName').textContent = text(msg.name) || myName;
      screenVersion = text(msg.version) || 'old';
      paintVersion();
drawIcons(document);
      break;
    case 'near': session?.near(openId ? (msg.own === true && link.get('by')) || null : msg.to, msg.as); break; // the friend's computer we stand at
    case 'state': onState(msg); break;
    case 'swingAck':
      if (pending && msg.seq === pending.seq) { pending = null; clearInterval(resendTimer); }
      break;
    case 'impact':
      if (outcome) { outcome.quality = text(msg.quality); paintGrip(); }
      if (last) { last.need = Number.isFinite(msg.need) ? msg.need : null; last.shape = text(msg.shape); last.tip = text(msg.tip); paintLast(); }
      break;
    case 'name': $('myName').textContent = text(msg.name) || myName; break;
    case 'bump': tone(240, 120, 0.12, 0.2); break;
    case 'chat':
    case 'react': hear(msg); break;
    case 'room': { // the group moved to a new code: go along
      const next = cleanCode(msg.code);
      if (!next || next === room) break;
      room = next;
      roomFromLink = true;
      history.replaceState(null, '', `phone.html?room=${room}${at ? `&at=${at}` : ''}`);
      if (at) storedAt(room, at);
      $('heard').textContent = `New room code: ${room}`;
      clearTimeout(heardTimer);
      heardTimer = setTimeout(() => { $('heard').textContent = ''; }, 6000);
      connect();
      break;
    }
    case 'closed': // the big screen left or made a new room code. (This room closed. Scan the new code to join.)
      roomOver();
      break;
    case 'kicked':
      if (msg.asked) { asked = true; state = null; setLink('asked'); break; }
      hangUp();
      removed = room;
      show('home'); paintHome();
      $('homeError').textContent = msg.no ? 'The host said not now. You can ask again in a minute.' : 'The host removed you from this game.';
      break;
    case 'again': asked = false; connect(); break; // the host let us back in
    case 'full':
      hangUp();
      show('home');
      $('homeError').textContent = 'Eight players are already in this game. You can join when someone leaves.';
      break;
  }
}

let drill = null; // {sport, detector} while this phone practices a sport in the park
function onState(msg) {
  const want = msg.phase === 'lobby' && msg.drill?.can ? msg.drill.sport : null;
  if (want !== (drill?.sport ?? null)) drill = want ? { sport: want, detector: want === 'golf' ? null : createDrillDetector(createMoreDetector, want, isMorePractice(want) ? { handed: arcade.handed, strength: detector.fullRate / 800 } : undefined) } : null;
  const before = state;
  state = msg;
  arcade.state(msg);
  if (!synced && practice) send({ t: 'range', on: true }); // back after a dropped connection
  synced = true;
  // Practice never has to be switched off by hand: a game or a turn starting, or somebody else's practice, ends it.
  const began = before && ((before.phase === 'lobby' && msg.phase !== 'lobby') || (before.phase !== 'lobby' && before.yourTurn !== msg.yourTurn));
  if (practice && (began || msg.rangeTaken)) setPractice(false);
  if (waiting && !(myTurn() && msg.strokes === waiting.strokes)) { // the shot has been taken
    waiting = null;
    pending = null;
    clearInterval(resendTimer);
  }
  if (msg.phase === 'ready' && before?.phase !== 'ready' && !practice) outcome = null;
  if (typeof msg.club === 'string' && (performance.now() - clubSentAt > 600 || msg.phase !== clubPhase)) localClub = msg.club; // a new turn brings its own club
  detector.setClub(localClub);
  if (myTurn() && !(before?.phase === 'ready' && before.yourTurn)) {
    outcome = null;
    tone(660, 990, 0.16, 0.2);
  }
  if (avatarToSend && msg.phase !== 'flight') sendAvatar();
  refresh();
}

const canAim = () => myTurn() || (practice && state?.phase === 'lobby');
const myTurn = () => state?.phase === 'ready' && state.yourTurn === true;

// ---------- swinging ----------
let practice = false;
let outcome = null;      // the swing just made, shown large until the next address
let last = null;
let pending = null;      // swing not yet acknowledged
let waiting = null;      // swing sent; the big screen has not moved on yet
let resendTimer;
let seq = 0;
let poseAt = 0;

// The hand of the player's character goes where the phone goes, in the park and in every game but golf and karts, which have their own.
const ARM_MS = 12; // every reading
let armAt = 0, armWas = '';
const tracker = new ArmTracker();
function followArm(sample) {
  tracker.push(sample);
  const now = performance.now(), arm = now - armAt >= ARM_MS && !document.hidden && (state?.phase === 'lobby' || arcade.on) && !arcade.driving ? tracker.arm : null;
  if (!arm) return;
  const [x, y, f, turn] = [arm.x, arm.y, arm.f, arm.turn].map((v) => Math.round(v * 50) / 50), key = `${x},${y},${f},${turn}`;
  if (key === armWas && now - armAt < 500) return;
  armAt = now; armWas = key; sendFast({ t: 'arm', x, y, f, turn });
}

const canSwing = () => screen === 'play' && !(state?.sitting && (state.phase !== 'lobby' || state.starting)) && !problemKind && $('endConfirm').hidden && $('menu').hidden && $('settings').hidden && $('chat').hidden && !arcade.menuOpen;
function detecting() {
  if (arcade.on || !canSwing()) return false;
  return practice || (myTurn() && !waiting) || (drill?.sport === 'golf' && state?.phase === 'lobby');
}

function onSwing({ power, rate, faceDeg }) {
  if (drill?.sport === 'golf' && state?.phase === 'lobby' && !practice) { send({ t: 'drill', power }); return; }
  last = { power, faceDeg };
  outcome = { power, quality: '', practice };
  whack(power);
  paintLast();
  if (practice) {
    // Only for show: the big screen flies the ball without counting it.
    send({ t: 'practice', power, faceDeg });
    practiceAt = performance.now();
    return;
  }
  // Always higher than before, even after this page reloads.
  seq = Math.max(seq + 1, Date.now());
  const round = (v) => Math.round(v * 1000) / 1000;
  const swing = { t: 'swing', seq, power: round(power), rate: round(rate), faceDeg: round(faceDeg) };
  pending = swing;
  waiting = { strokes: state.strokes };
  const shot = waiting;
  let tries = 1;
  let idle = 0;
  send(swing);
  clearInterval(resendTimer);
  resendTimer = setInterval(() => {
    if (pending === swing && tries < RESEND_TRIES && idle < 12) {
      if (connected && synced) { send(swing); tries++; } else idle++;
      return;
    }
    clearInterval(resendTimer);
    if (pending !== swing) return;
    pending = null;
    if (waiting === shot) waiting = null;
    outcome = { failed: true };
    refresh();
  }, RESEND_MS);
  // Acknowledged but not used, for example because the turn had just ended: let them swing again.
  setTimeout(() => { if (waiting === shot && !pending) { waiting = null; refresh(); } }, 9000);
}

function sendPose() {
  const now = performance.now();
  if (!(myTurn() || (practice && state?.phase === 'lobby')) || waiting || now - poseAt < POSE_MS) return;
  poseAt = now;
  sendFast({ t: 'pose', angle: Math.round(detector.angle * 10) / 10, state: detector.state });
}

// ---------- painting ----------
function setText(el, value) { if (el.textContent !== value) el.textContent = value; }

function faceWords(deg) {
  const n = Math.round(Math.abs(deg));
  return n < 2 ? 'Straight' : `${n}° ${deg > 0 ? 'right' : 'left'}`;
}

function paintLast() {
  // Before a shot the bar shows how hard to swing; after it, how hard and how straight it was.
  const next = Number.isFinite(state?.need) && state.yourTurn && !waiting && !practice ? state.need : null, shown = next === null ? last : null;
  $('last').hidden = !shown && next === null;
  if ($('last').hidden) return;
  const mark = next ?? shown.need;
  $('last').toggleAttribute('data-next', next !== null);
  $('lastPower').textContent = next !== null ? swingWords(next) : `${Math.round(shown.power * 100)}%`;
  $('lastFace').textContent = next !== null ? `${Math.round(next * 100)}%` : shown.shape || faceWords(shown.faceDeg);
  $('meter').firstElementChild.style.transform = `scaleX(${shown ? Math.min(1, shown.power) : 0})`;
  $('meter').lastElementChild.hidden = mark == null;
  if (mark != null) $('meter').lastElementChild.style.left = `${Math.min(92, mark * 100)}%`;
  setText($('lastTip'), last?.tip ?? '');
  $('lastTip').hidden = !last?.tip;
}

function grip() {
  if (outcome?.failed) return ['idle', 'Swing again', 'That one didn’t reach the big screen.'];
  if (outcome && (detector.state === 'waiting' || !detecting())) {
    return ['hit', outcome.quality || (outcome.practice ? 'Practice' : 'Whack!'), outcome.practice ? 'Watch the big screen. That one didn’t count.' : ''];
  }
  if (detecting()) {
    const note = practice ? 'Practice: this won’t count' : '';
    if (detector.state === 'armed') return ['ready', 'READY', note || 'Swing any time'];
    if (detector.state !== 'waiting') return ['swing', 'Swing!', note];
    return ['idle', 'Hold still', tip || `Grip here and point the top of the phone at the ball.${practice ? ' Practice is on, so swings don’t count.' : ''}`];
  }
  if (!state) return ['idle', 'Connecting', 'You can practice while you wait.'];
  if (state.phase === 'lobby' && state.drill) return ['idle', state.drill.soon ? 'Coming soon' : `Practicing ${state.drill.name.toLowerCase()}`, practiceWords(state.drill)];
  if (state.phase === 'lobby') return ['idle', 'You’re in', state.tour ? 'Walk around until the next sport starts.' : arcade.hint() ?? 'Turn on Practice to hit a ball before the game starts.'];
  if (state.phase === 'flight') return ['idle', 'Watch it fly', 'Look at the big screen.'];
  if (state.phase === 'ready' && !state.yourTurn) return ['idle', 'Stand back', `${text(state.turnName) || 'Another player'} is swinging. Walk around while you wait!`];
  return ['idle', 'Good game', 'Look at the big screen.'];
}
function paintGrip() {
  const [look, status, hint] = grip();
  $('grip').dataset.look = look;
  setText($('status'), status);
  setText($('hint'), hint);
}

let confirming = null;
function paintSeats() {
  const all = Array.isArray(state?.seats) ? state.seats.filter(Boolean).slice(0, 8) : [], leading = Boolean(state?.leading);
  $('openPeople').hidden = !all.length;
  setText($('openPeople').lastElementChild, String(all.length));
  setText($('peopleTitle'), `In the room: ${all.length} of 8`);
  const gone = leading && Array.isArray(state.removed) ? state.removed.filter((p) => p && Number.isInteger(p.n)).slice(0, 8) : [];
  const key = JSON.stringify([all, confirming, leading, gone]);
  if ($('seats').dataset.key === key) return;
  $('seats').dataset.key = key;
  $('seats').replaceChildren(...all.map((s) => {
    const li = document.createElement('li'), who = document.createElement('span'), id = `${s.seat}/${s.name}`;
    if (/^#[0-9a-f]{3,8}$/i.test(s.color)) li.style.setProperty('--c', s.color);
    who.append(Object.assign(document.createElement('b'), { textContent: text(s.name) }), Object.assign(document.createElement('small'), { textContent: [s.host ? 'Host' : 'Player', s.me ? 'you' : '', s.here ? '' : 'phone away', s.out ? 'sitting out' : ''].filter(Boolean).join(' · ') }));
    li.append(who);
    for (const [action, label] of leading && !s.me ? [['promote', 'Make host'], ['kick', 'Remove']] : []) {
      if (action === 'promote' && (!s.here || s.guest)) continue; // someone nobody knows cannot be the host
      const which = `${action}/${id}`;
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: confirming === which ? 'Tap to confirm' : label });
      b.onclick = () => {
        if (confirming === which) { send({ t: action, seat: s.seat, name: s.name }); confirming = null; } else {
          confirming = which;
          setTimeout(() => { if (confirming === which) { confirming = null; paintSeats(); } }, 3500);
        }
        paintSeats();
      };
      li.append(b);
    }
    return li;
  }), ...gone.map((p) => {
    const li = Object.assign(document.createElement('li'), { className: 'out' }), who = document.createElement('span'), b = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Let back in' });
    who.append(Object.assign(document.createElement('b'), { textContent: text(p.name) }), Object.assign(document.createElement('small'), { textContent: 'removed' }));
    b.onclick = () => send({ t: 'letIn', n: p.n });
    li.append(who, b);
    return li;
  }));
}

/** The bag in the state, longest club first. */
const bag = () => (Array.isArray(state?.clubs) ? state.clubs : []).filter((c) => c && Number.isFinite(c.carry)).slice(0, 9);
function paintClubs() {
  const clubs = bag(), at = clubs.findIndex((c) => c.id === localClub), club = clubs[at];
  setText($('clubNow').firstElementChild, text(club?.name));
  setText($('clubNow').lastElementChild, !club ? '' : club.id === 'putter' ? 'for the green' : fliesWords(club.carry));
  for (const b of $('clubs').querySelectorAll('button')) b.disabled = !clubs[at + Number(b.dataset.step)];
}
/** The hole, how far it is, where a good shot lands and the wind: all for the one whose shot it is. */
function paintGolf(shown) {
  const m = state?.map, hole = shown ? holeFrom(m?.hole) : null, ok = hole && Number.isFinite(m.pos?.x) && Number.isFinite(m.pos?.z);
  $('golfView').hidden = !ok; $('play').toggleAttribute('data-golf', Boolean(ok));
  if (!ok) return;
  const [n, unit] = farParts(Math.hypot(hole.cup.x - m.pos.x, hole.cup.z - m.pos.z)), land = Number.isFinite(m.land?.x) && Number.isFinite(m.land?.z) ? m.land : null;
  const big = Array.isArray(state.contest?.big) ? state.contest.big.map(text) : null;
  setText($('distance').firstElementChild, big ? big[0] : String(n)); setText($('distance').lastElementChild, big ? big[1] : `${unit} to the flag`);
  setText($('lands'), text(state.slope) ? text(state.slope) : land ? stopsWords(Math.hypot(land.x - m.pos.x, land.z - m.pos.z)) : '');
  const w = m.wind ?? { x: 0, z: 0 }, speed = mph(Math.hypot(w.x, w.z)), view = holeView(hole, m.pos, 100, 100);
  $('wind').hidden = !speed;
  $('wind').firstElementChild.style.transform = `rotate(${Math.atan2(w.x, -w.z) - view.angle}rad)`; // the map turns, so the arrow turns with it
  setText($('wind').lastElementChild, `${speed} mph wind`);
  drawHole($('map'), { hole, pos: m.pos, land, color: /^#[0-9a-f]{6}$/i.test(m.color) ? m.color : undefined });
}

let endFor = '', menuFrom = null;
/** While the menu, the chat or the settings are open, a game against computers waits. The computer says what it believes, so a reloaded page puts it right. */
let pauseAsked = -Infinity;
function tellPause() {
  const want = pausing && ['endConfirm', 'settings', 'chat'].some((id) => !$(id).hidden), now = performance.now();
  if (!want) pausing = false;
  if (state?.phase !== 'sport' || Boolean(state.sport?.paused) === want || (want && !state.sport?.canPause)) { pauseAsked = -Infinity; return; }
  if (now - pauseAsked < 700) return;
  pauseAsked = now; send({ t: 'pause', on: want }); setTimeout(tellPause, 750);
}
let pausing = false;
function refresh() {
  const phase = state?.phase;
  const lobby = phase === 'lobby';
  const over = ['result', 'holeOver', 'gameOver'].includes(phase);
  const mine = myTurn();
  paintLast();
  const quick = !lobby && state?.contest ? state.contest : null; // closest to the pin or long drive
  $('holeLine').textContent = quick ? `${text(quick.title)}\n${text(quick.line)}` : state && !lobby ? `Hole ${text(state.hole)} · Par ${text(state.par)}\n${text(state.strokes)} ${state.strokes === 1 ? 'stroke' : 'strokes'}` : (openId ? 'An open room' : `Room ${room}`);
  $('turnLine').textContent = !state ? 'Joining…'
    : lobby ? 'Ready when you are'
      : mine ? 'Your shot'
        : phase === 'ready' ? `${text(state.turnName) || 'Next player'}’s shot`
          : phase === 'flight' ? 'In the air' : phase === 'gameOver' ? 'Final scores' : phase === 'holeOver' ? (quick ? 'That was the last shot' : 'Hole complete') : 'Shot done';
  paintGolf(mine && phase === 'ready');
  $('message').textContent = over ? text(state.message) : '';
  showLevel($('golfLevel'), golfLevels(phase === 'gameOver' && state.round ? { sport: 'golf', n: 0, won: state.round.won === true, stats: Array.isArray(state.round.stats) ? state.round.stats : null } : null));
  const clubsOn = mine || (practice && lobby);
  $('clubs').hidden = $('aim').hidden = !clubsOn;
  if (clubsOn) paintClubs();
  else stopAim();
  const strolling = lobby && !practice; // walking around the plaza
  $('play').toggleAttribute('data-lobby', strolling);
  $('emotes').hidden = !strolling;
  moves.invite(strolling ? state?.invite : null);
  if (strolling !== menuFrom) { menuFrom = strolling; $('menu').hidden = true; showEmotes(false); } // the park and a game have different menus
  $('howTo').hidden = !strolling;
  $('start').hidden = !lobby || !state?.leading;
  $('start').disabled = state?.action?.ready === false;
  const finished = phase === 'sport' ? Boolean(state?.sport?.over) : phase === 'gameOver';
  const endKey = phase === 'sport' ? 'sport' + state.sport?.n : 'golf';
  $('endGame').hidden = screen !== 'play' || !state?.leading || lobby || finished;
  $('openMenu').hidden = !$('endGame').hidden; // the host has End game in the same place
  $('kartEnd').hidden = $('endGame').hidden;
  const alone = phase === 'sport' && Boolean(state.sport?.canPause); // against computers the menu stops the clock
  for (const id of ['endGame', 'kartEnd', 'ppLeave', 'spLeave', 'rpLeave']) if ($(id)) setText($(id), alone && !$('endGame').hidden ? 'Pause' : 'Menu');
  setText($('endConfirmTitle'), alone ? 'Paused' : 'Menu'); setText($('endNo'), alone ? 'Keep playing' : 'Back to game');
  tellPause();
  $('kartLeave').hidden = !$('endGame').hidden;
  if ($('endGame').hidden || endFor !== endKey) $('endConfirm').hidden = true;
  $('newCode').hidden = !state?.leading || !lobby;
  setText($('roomNote'), state && !state.leading ? `${text(state.leader) || 'The host'} is the host.` : '');
  $('openRoom').hidden = $('openRoomNote').hidden = !state?.leading || !state.openRoom;
  if (state?.openRoom) {
    const { on, can, here } = state.openRoom; $('openRoom').disabled = !can; $('openRoom').setAttribute('aria-pressed', String(on));
    $('openRoom').textContent = `Open to anyone: ${on ? 'On' : 'Off'}`;
    setText($('openRoomNote'), on ? 'You say who comes in. Your names are hidden.' : here ? 'Nobody new can come in. Tap the people button to remove someone.' : can ? 'People you don’t know can ask to play.' : 'You can open the room when no game is running.');
  }
  $('settingsInvite').textContent = `Invite friends · Room ${room}`;
  $('phoneSound').textContent = `This phone: sound ${quiet ? 'off' : 'on'}`;
  $('screenSound').hidden = $('screenAnnouncer').hidden = !state?.leading;
  $('screenAnnouncer').textContent = `Announcer ${state?.announcer === false ? 'off' : 'on'}`;
  $('screenSound').textContent = `Big screen: sound ${state?.sound === 'muted' ? 'off' : 'on'}`;
  const boss = text(state?.leader);
  $('ledBy').textContent = lobby && !state.tour ? (state.leading ? 'Walk to a game to pick it, or tap Change.' : `Walk to the game you want.${boss ? ` ${boss} starts it.` : ''}`) : state && !state.leading && over && boss ? `${boss} moves on.` : '';
  if (state?.sound === 'waiting' && lobby && state.leading) $('ledBy').textContent = 'No music? Click once on the big screen.';
  $('skip').hidden = !state?.replay;
  $('park').hidden = phase !== 'gameOver' || !state?.leading || Boolean(state.tour);
  paintSeats();
  $('next').hidden = !over || state.replay || (quick && phase === 'holeOver') || !(state?.leading || phase === 'result');
  $('next').textContent = phase === 'gameOver' ? (state.tour ? 'Standings' : 'Play again') : phase === 'holeOver' ? 'Next hole' : 'Next';
  $('editCharacter').hidden = !lobby;
  $('settingsAvatar').hidden = $('settingsName').hidden = Boolean(state) && !lobby;
  $('social').hidden = !state || strolling || (mine && !practice); // keep the shot screen simple
  $('walk').hidden = !canWalk();
  $('play').toggleAttribute('data-walk', !$('walk').hidden);
  if ($('walk').hidden) dropStick();
  $('practice').setAttribute('aria-pressed', String(practice));
  $('makerDone').textContent = mine ? 'Done, it’s my shot' : 'Done';
  for (const b of $('strength').children) b.setAttribute('aria-pressed', String(Number(b.dataset.rate) === detector.fullRate));
  paintGrip();
  arcade.paint();
  sitOut.update(state);
  sitOut.paint(screen === 'play');
  joining.question(state?.ask, screen === 'play' && Boolean(state));
}

// ---------- the character ----------
const PARTS = { skin: 'Skin', hair: 'Hair', hairColor: 'Hair color', hat: 'Hat', face: 'Face', glasses: 'Glasses', shirt: 'Color', pants: 'Color', build: 'Size',
  beard: 'Beard', top: 'Style', bottom: 'Style', shoes: 'Shoes', extra: 'Extra', costume: 'Costume' };
// Your colour comes first: it is on your name, your score and your kart. The big screen decides who has which.
const ME = { id: 'me', name: 'Color', parts: [] }, TABS = [ME, ...CATEGORIES];
let category = ME;
const kindOf = {}; // which group of a tab is open: skin, face or beard
let myColor = COLORS.includes(store.get('color')) ? store.get('color') : '';
let makerFrom = 'home';
let preview = null;
let previewTicket = 0;
let avatarToSend = false;
const pictures = createPictures({ avatar: () => avatar, preview: () => preview, color: () => getComputedStyle(document.documentElement).getPropertyValue('--me').trim() || undefined });

function paintThumbs() {
  for (const el of document.querySelectorAll('.thumb')) el.replaceChildren(drawAvatar(avatar));
}

const myShirt = () => getComputedStyle(document.documentElement).getPropertyValue('--me').trim();
function paintAvatar() {
  pictures.refresh();
  if (preview) {
    try { preview.setAvatar(avatar, myShirt()); return; } catch { closePreview(); }
  }
  $('stage').replaceChildren(drawAvatar(avatar));
}

async function openPreview() {
  const ticket = ++previewTicket;
  let made;
  try {
    const { createAvatarPreview } = await import('./scene-character.js');
    if (ticket !== previewTicket) return;
    const canvas = document.createElement('canvas');
    canvas.style.visibility = 'hidden';
    $('stage').append(canvas);
    made = createAvatarPreview(canvas);
    made.setAvatar(avatar, myShirt());
    made.resize?.();
    canvas.style.visibility = '';
    $('stage').replaceChildren(canvas);
    preview = made; $('maker').toggleAttribute('data-pictures', true); pictures.refresh();
  } catch {
    try { made?.dispose(); } catch { /* half built */ }
    if (ticket === previewTicket) $('stage').replaceChildren(drawAvatar(avatar)); // the flat drawing does the job
  }
}
function closePreview() {
  previewTicket++;
  const old = preview;
  preview = null; pictures.forget();
  try { old?.dispose(); } catch { /* already gone */ }
  $('stage').replaceChildren();
}
addEventListener('resize', () => { try { preview?.resize?.(); } catch { /* next change redraws */ } });

function openMaker() {
  makerFrom = screen; category = ME;
  $('settings').hidden = true;
  show('maker');
  paintAvatar();
  paintMaker();
  openPreview();
}

function paintMaker() {
  for (const b of $('tabs').children) {
    const on = b.dataset.category === category.id;
    b.setAttribute('aria-selected', String(on));
    if (on) b.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  $('choices').scrollTop = 0;
  $('choices').setAttribute('aria-label', category.name);
  if (category === ME) return paintColors();
  // One group at a time, so every tab is the same height and the person above never changes size.
  const parts = category.parts, part = parts.includes(kindOf[category.id]) ? kindOf[category.id] : parts[0], colors = COLOR_PARTS.includes(part), all = [];
  if (parts.length > 1) {
    const kinds = Object.assign(document.createElement('div'), { className: 'kinds' });
    kinds.setAttribute('role', 'group'); kinds.setAttribute('aria-label', category.name);
    kinds.append(...parts.map((kind) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: PARTS[kind] });
      b.dataset.kind = kind; b.setAttribute('aria-pressed', String(kind === part));
      return b;
    }));
    all.push(kinds);
  }
  const box = Object.assign(document.createElement('div'), { className: colors ? 'swatches' : 'words pictures' });
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', PARTS[part]);
  if (!colors) pictures.fill(box, part, AVATAR_OPTIONS[part], { head: null });
  else box.append(...AVATAR_OPTIONS[part].map((option, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.part = part;
    b.dataset.option = option;
    b.style.setProperty('--c', option === 'mine' ? 'var(--me)' : option);
    b.setAttribute('aria-label', option === 'mine' ? 'Your color' : `${PARTS[part]} ${i + 1}`);
    b.setAttribute('aria-pressed', String(avatar[part] === option));
    return b;
  }));
  $('choices').replaceChildren(...all, box);
  paintWorn();
}
function paintColors() {
  const others = (state?.seats ?? []).filter((s) => s && !s.me).map((s) => s.color), now = (state?.seats ?? []).find((s) => s?.me)?.color ?? myColor;
  const box = Object.assign(document.createElement('div'), { className: 'swatches', id: 'myColors' });
  box.append(Object.assign(document.createElement('h3'), { textContent: 'Your color' }), ...COLORS.map((c, i) => {
    const gone = others.includes(c), b = Object.assign(document.createElement('button'), { type: 'button', textContent: gone ? 'Taken' : COLOR_NAMES[i], disabled: gone });
    b.dataset.color = c; b.style.setProperty('--c', c); b.setAttribute('aria-label', `${COLOR_NAMES[i]}${gone ? ', taken' : ''}`); b.setAttribute('aria-pressed', String(c === now));
    return b;
  }));
  $('choices').replaceChildren(box);
}
function paintWorn() {
  for (const b of $('choices').querySelectorAll('button[data-part]')) b.setAttribute('aria-pressed', String(avatar[b.dataset.part] === b.dataset.option));
}

function sendAvatar() {
  if (!connected || !synced || state?.phase === 'flight') return;
  avatarToSend = false;
  send({ t: 'avatar', avatar });
}

$('tabs').replaceChildren(...TABS.map(({ id: key, name }) => {
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: name });
  b.dataset.category = key;
  b.setAttribute('role', 'tab');
  return b;
}));
$('tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) { category = TABS.find((c) => c.id === b.dataset.category); paintMaker(); }
});
const UNDER_COSTUME = ['hair', 'hairColor', 'hat', 'top', 'shirt', 'bottom', 'pants', 'shoes', 'extra'];
$('choices').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || b.className === 'more') return;
  if (b.dataset.kind) { kindOf[category.id] = b.dataset.kind; paintMaker(); $('choices').querySelector('.kinds [aria-pressed=true]')?.focus({ preventScroll: true }); return; }
  if (b.dataset.color) {
    myColor = b.dataset.color; store.set('color', myColor);
    document.documentElement.style.setProperty('--me', myColor);
    send({ t: 'color', color: myColor }); paintAvatar();
    for (const q of $('choices').querySelectorAll('button')) q.setAttribute('aria-pressed', String(q === b));
    return;
  }
  avatar = { ...avatar, [b.dataset.part]: b.dataset.option };
  if (UNDER_COSTUME.includes(b.dataset.part)) avatar.costume = 'none'; // picking a hat takes the costume off
  paintWorn();
  paintAvatar();
});
$('randomize').onclick = () => { avatar = randomAvatar(Math.random, { full: true }); paintAvatar(); paintWorn(); };
$('makerDone').onclick = () => {
  if (makerFrom === 'home' && typed) {
    store.set('avatar', JSON.stringify(avatar));
    try { sessionStorage.setItem('pocket-come-in', '1'); } catch { /* one more tap then */ }
    return freshPage();
  }
  closePreview();
  const firstTime = !hasAvatar;
  hasAvatar = true;
  store.set('avatar', JSON.stringify(avatar));
  paintThumbs();
  if (wanted) { avatarToSend = true; sendAvatar(); }
  show(makerFrom);
  paintHome();
  if (makerFrom === 'home' && firstTime) join(); // this tap was for joining
};
for (const button of ['homeAvatar', 'editCharacter', 'settingsAvatar']) $(button).onclick = openMaker;

// ---------- home ----------
function paintHome() {
  $('codeRow').hidden = Boolean(room) && roomFromLink;
  $('bigTip').hidden = ANDROID || $('codeRow').hidden || navigator.standalone === true; // a code from the camera opens Safari anyway
  $('homeAvatar').hidden = !hasAvatar;
  $('join').textContent = removed && removed === room ? 'Ask to come back' : hasAvatar ? 'Tap to join' : 'Make your character';
}

function readHome() {
  const name = $('nameInput').value.replace(/\s+/g, ' ').trim().slice(0, 14);
  if (!$('codeRow').hidden) { const typed = cleanCode($('codeInput').value); if (typed !== room) { room = typed; at = storedAt(room); } }
  const missing = !room ? 'codeInput' : !name ? 'nameInput' : null;
  $('homeError').textContent = missing === 'codeInput' ? 'Enter the code shown on the big screen.' : missing ? 'Enter your name.' : '';
  if (missing) { $(missing).focus(); return false; }
  myName = name;
  store.set('name', name);
  return true;
}

// Swinging counts as "shake to undo" on an iPhone: after typing, it brings up an Undo Typing alert
// in the middle of the shot. A fresh page has nothing to undo, so typing is always followed by one.
let typed = false;
for (const id of ['nameInput', 'codeInput']) $(id).addEventListener('input', () => { typed = true; });
function freshPage() {
  store.set('name', $('nameInput').value.trim());
  location.replace(openId ? location.href : `phone.html?room=${encodeURIComponent(room)}${at ? `&at=${encodeURIComponent(at)}` : ''}`);
}

// Chat happens mid-game, where a reload would be rude. Edits made by script leave no undo history.
for (const id of ['chatInput', 'nameEdit']) $(id).addEventListener('beforeinput', (e) => {
  const input = e.target;
  if (!e.cancelable || e.isComposing) return;
  const { value } = input;
  let from = input.selectionStart, to = input.selectionEnd, added = '';
  if (e.inputType === 'insertText' || e.inputType === 'insertReplacementText' || e.inputType === 'insertFromPaste') {
    added = (e.data ?? e.dataTransfer?.getData('text/plain') ?? '').replace(/\s+/g, ' ');
    if (e.inputType === 'insertReplacementText' && from === to) from = value.slice(0, from).search(/\S*$/);
  } else if (e.inputType.startsWith('delete')) {
    if (from === to) {
      const before = value.slice(0, from);
      if (e.inputType === 'deleteContentBackward') from -= (Array.from(before).at(-1) ?? '').length;
      else if (e.inputType === 'deleteWordBackward') from = before.search(/\S*\s*$/);
      else if (/LineBackward$/.test(e.inputType)) from = 0;
      else return;
    }
  } else return;
  e.preventDefault();
  const next = value.slice(0, from) + added + value.slice(to);
  if (next.length > input.maxLength) return;
  input.value = next;
  input.setSelectionRange(from + added.length, from + added.length);
});

// Full screen keeps Android's edge swipe from leaving the game mid-swing, and lets the page stay upright.
// Going full screen closes Chrome's motion question, so this waits until that is answered.
async function holdUpright(again = true) {
  if (!ANDROID || document.fullscreenElement) return;
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    lockPage();
  } catch {
    // The answer took too long to still count as a tap: use the next one. The game works without it too.
    if (again && !document.fullscreenElement) addEventListener('click', () => holdUpright(false), { once: true });
  }
}

async function join() {
  if (!readHome()) return;
  if (!hasAvatar) { openMaker(); return; }
  if (typed) return freshPage();
  document.activeElement?.blur();
  const answer = askForMotion(); // first, while this still counts as the tap
  unlockAudio();
  enter(); // in the room whatever the answer: everybody sees who is here, and walking needs no motion
  const result = await answer;
  if (!wanted) return; // left again meanwhile
  if (result !== 'granted') { problem(result === 'missing' ? 'missing' : 'denied'); paintMotion(); return; }
  holdUpright();
  clearProblem();
  listen(); paintMotion();
}
function enter() {
  $('myName').textContent = myName;
  show('play');
  stayAwake();
  failures = 0;
  connect();
}
/** Straight in after making a character, without looking for another button. Only motion still needs a tap. */
async function comeIn() {
  if (!room || !hasAvatar || !readHome()) return;
  enter();
  if (ANDROID && await askForMotion().catch(() => 'denied') === 'granted') { if (wanted) listen(); } else if (wanted && !listening) problem('tap');
  paintMotion();
}
/** In the room, but the phone cannot be felt: said at the top until it can. */
function paintMotion() { $('motionOff').hidden = !wanted || listening; }
$('motionOff').onclick = () => problem('tap');
$('problemLater').onclick = () => { clearProblem(); paintMotion(); };
$('join').onclick = join;
$('joinForm').onsubmit = (e) => { e.preventDefault(); document.activeElement?.blur(); };

$('problemRetry').onclick = async () => {
  const answer = askForMotion();
  unlockAudio();
  const result = await answer;
  if (result !== 'granted') { problem(result === 'missing' ? 'missing' : 'denied'); return; }
  clearProblem();
  if (wanted) { holdUpright(); listen(); paintMotion(); }
  else join();
};

// ---------- play controls ----------
// Capture phase: while the club is moving, no button on this screen reacts.
for (const type of ['pointerdown', 'click']) {
  $('play').addEventListener(type, (e) => {
    if (arcade.on ? arcade.blocks(e) : !$('play').hasAttribute('data-lobby') && performance.now() < busyUntil) { e.stopPropagation(); e.preventDefault(); }
  }, true);
}
document.addEventListener('pointerdown', () => { if (audio) unlockAudio(); }); // iOS may only resume sound in a tap

$('clubs').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  const clubs = bag(), next = b && clubs[clubs.findIndex((c) => c.id === localClub) + Number(b.dataset.step)];
  if (!next || !canAim()) return;
  localClub = next.id;
  clubSentAt = performance.now(); clubPhase = state?.phase;
  detector.setClub(localClub);
  send({ t: 'club', club: localClub });
  paintClubs();
  paintGrip();
});

let aimTimer;
function stopAim() { clearInterval(aimTimer); }
for (const b of $('aim').querySelectorAll('button')) {
  const direction = Number(b.dataset.aim);
  const nudge = (size = 1) => { if (canAim()) send({ t: 'aim', delta: direction * AIM_STEP * size }); };
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { b.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    stopAim();
    nudge();
    let ticks = 0;
    aimTimer = setInterval(() => {
      if (performance.now() < busyUntil) { stopAim(); return; }
      if (++ticks > 3) nudge(ticks > 14 ? 2.5 : 1);
    }, 90);
  });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(end, stopAim);
  b.addEventListener('click', (e) => { if (e.detail === 0) nudge(); }); // keyboard or screen reader
}
addEventListener('blur', stopAim);

let practiceAt = 0; // last sign of somebody practicing
function setPractice(on) {
  practice = on;
  practiceAt = performance.now();
  send({ t: 'range', on });
  outcome = null;
  detector.reset();
  refresh();
}
$('practice').onclick = () => setPractice(!practice);
$('play').addEventListener('pointerdown', () => { practiceAt = performance.now(); });
setInterval(() => {
  if (['backswing', 'downswing'].includes(detector.state)) practiceAt = performance.now();
  if (!practice || performance.now() - practiceAt < (state?.phase === 'lobby' ? PRACTICE_IDLE_MS : PRACTICE_IDLE_TURN_MS)) return;
  if (myTurn()) { // a different sound, so nobody's real shot is a surprise
    tip = 'Practice is over. Your next swing counts!';
    tone(520, 390, 0.3, 0.3);
    navigator.vibrate?.([80, 60, 80]);
  }
  setPractice(false);
}, 1000);

// ---------- walking around between turns ----------
const canWalk = () => !practice && state?.phase === 'lobby' || !practice && ((state?.phase === 'ready' && !state.yourTurn) || state?.phase === 'flight' || state?.phase === 'result') && state.players > 1;
let stick = null; // {id, x, y}
let stickTimer;
function moveStick(e) {
  const box = pageBox($('stick')), at = pagePoint(e), reach = box.width / 2 - 24;
  let x = (at.x - box.left - box.width / 2) / reach, y = (at.y - box.top - box.height / 2) / reach;
  const k = 1 / Math.max(1, Math.hypot(x, y));
  x *= k; y *= k;
  stick = { id: e.pointerId, x, y: -y };
  $('stick').firstElementChild.style.transform = `translate(${x * reach}px, ${y * reach}px)`;
}
const sendStick = () => send({ t: 'move', x: Math.round((stick?.x ?? 0) * 100) / 100, y: Math.round((stick?.y ?? 0) * 100) / 100 });
function dropStick() {
  if (!stick) return;
  stick = null;
  clearInterval(stickTimer);
  $('stick').firstElementChild.style.transform = '';
  sendStick();
}
$('stick').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (stick) return;
  $('stick').setPointerCapture(e.pointerId);
  moveStick(e);
  sendStick();
  stickTimer = setInterval(sendStick, 33);
});
$('stick').addEventListener('pointermove', (e) => { if (stick?.id === e.pointerId) moveStick(e); });
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) $('stick').addEventListener(type, (e) => { if (stick?.id === e.pointerId) dropStick(); });
addEventListener('blur', dropStick);
$('jump').addEventListener('pointerdown', () => send({ t: 'jump' }));

const moves = createMoves({ box: $('emotes'), open: $('emoteOpen'), host: $('play'), send: (name) => send({ t: 'emote', name }), tone });
function showEmotes(on) { moves.show(on); }

// ---------- chat ----------
function hear({ t, name, color, text: raw }) {
  const body = cleanText(raw);
  if (!body) return;
  const who = text(name);
  const colour = /^#[0-9a-f]{3,8}$/i.test(color) ? color : 'inherit';
  $('heard').textContent = `${who}: ${body}`;
  clearTimeout(heardTimer);
  heardTimer = setTimeout(() => { $('heard').textContent = ''; }, 6000);
  if (t === 'react') return;
  const li = document.createElement('li');
  li.style.setProperty('--c', colour);
  li.append(Object.assign(document.createElement('b'), { textContent: who }), body);
  $('chatLog').append(li);
  while ($('chatLog').children.length > 40) $('chatLog').firstChild.remove();
  $('chatLog').scrollTop = $('chatLog').scrollHeight;
  if ($('chat').hidden) unread(true);
}
let heardTimer;
function closeChat() { $('chatInput').blur(); $('chat').hidden = true; refresh(); }
const chatButton = (label, onclick) => Object.assign(document.createElement('button'), { type: 'button', textContent: label, onclick });
$('reactions').append(...REACTIONS.map((r) => chatButton(r, () => send({ t: 'react', text: r }))));
$('quick').append(...QUICK.map((q) => chatButton(q, () => { send({ t: 'chat', text: q }); closeChat(); })));
function unread(on) { $('unread').hidden = $('menuUnread').hidden = !on; $('endGame').toggleAttribute('data-unread', on); }
$('openChat').onclick = () => { $('chat').hidden = false; unread(false); $('chatLog').scrollTop = $('chatLog').scrollHeight; refresh(); };
$('closeChat').onclick = closeChat;
$('chatForm').onsubmit = (e) => {
  e.preventDefault();
  const body = cleanText($('chatInput').value);
  if (body) send({ t: 'chat', text: body });
  $('chatInput').value = '';
};

paintVersion();
drawIcons(document);
watchForUpdates(() => screen === 'home' && !document.activeElement?.matches('input'));

$('start').onclick = () => send({ t: 'start' });
$('next').onclick = () => send({ t: 'next' });
$('skip').onclick = () => send({ t: 'skip' });
$('park').onclick = () => send({ t: 'end' });
$('phoneSound').onclick = () => { quiet = !quiet; store.set('quiet', quiet ? '1' : '0'); tone(660, 990, 0.12, 0.25); refresh(); };
$('screenSound').onclick = () => send({ t: 'mute', on: state?.sound !== 'muted' });
$('screenAnnouncer').onclick = () => send({ t: 'announcer', on: state?.announcer === false });
$('openMenu').onclick = () => {
  for (const b of $('menuTiles').children) b.hidden = !menuFrom && !['openPeople', 'openChat', 'invite', 'openSettings', 'voiceChat', 'sitOut'].includes(b.dataset.does) || !['parkGuide', 'rename', 'voiceChat', 'sitOut'].includes(b.dataset.does) && $(b.dataset.does).hidden;
  $('parkWords').hidden = true; $('menu').hidden = false; $('closeMenu').focus({ preventScroll: true });
};
// A new name without leaving the game: tap the name at the top, or Name in the menu.
$('rename').onclick = $('myName').onclick = () => { if (state?.phase !== 'lobby') return; // not in the middle of a game
  $('nameEdit').value = myName; $('nameSheet').hidden = false; $('nameEdit').focus(); };
$('settingsName').onclick = () => { $('settings').hidden = true; $('rename').click(); };
$('nameCancel').onclick = () => { $('nameSheet').hidden = true; $('nameEdit').blur(); };
$('nameForm').onsubmit = (e) => {
  e.preventDefault();
  const name = $('nameEdit').value.replace(/\s+/g, ' ').trim().slice(0, 14);
  if (!name) { $('nameEdit').focus(); return; }
  myName = name; store.set('name', name); $('nameInput').value = name; $('myName').textContent = name;
  send({ t: 'name', name });
  $('nameSheet').hidden = true; $('nameEdit').blur();
};
$('openPeople').onclick = () => { $('people').hidden = false; refresh(); $('closePeople').focus({ preventScroll: true }); };
$('closePeople').onclick = () => { $('people').hidden = true; };
$('peopleInvite').onclick = invite;
$('closeMenu').onclick = () => { $('menu').hidden = true; };
$('menuTiles').onclick = (e) => { // every tile presses the button it stands for
  const does = e.target.closest('button')?.dataset.does;
  if (!does) return;
  if (does === 'parkGuide') { $('parkWords').hidden = false; return; }
  if (does === 'voiceChat' || does === 'sitOut') return; // the Voice chat switch stays open so you can see it change
  $('menu').hidden = true; $(does).click();
};
$('openSettings').onclick = () => { $('settings').hidden = false; refresh(); $('closeSettings').focus({ preventScroll: true }); };
async function invite() {
  const url = new URL(`./?room=${room}${at ? `&at=${at}` : ''}`, location.href).href;
  try {
    if (navigator.share) await navigator.share({ title: document.title, text: `Play with me! Room code ${room}`, url });
    else { await navigator.clipboard.writeText(url); $('heard').textContent = 'Invite link copied'; }
  } catch { /* closed the share sheet */ }
}
$('invite').onclick = $('settingsInvite').onclick = invite;
$('openRoom').onclick = () => send({ t: 'openRoom', on: state?.openRoom?.on !== true });
$('howTo').onclick = () => arcade.review();
$('settingsHowTo').onclick = () => { $('settings').hidden = true; arcade.review(); };
$('newCode').onclick = () => { send({ t: 'newCode' }); $('settings').hidden = true; refresh(); };

// The first tap asks, the second does it.
for (const [id, label, act] of [
  ['leave', 'Leave game', () => { hangUp(); show('home'); paintHome(); }],
]) {
  let timer;
  $(id).onclick = () => {
    const sure = $(id).textContent !== label;
    clearTimeout(timer);
    $(id).textContent = sure ? label : 'Tap again to confirm';
    if (!sure) { timer = setTimeout(() => { $(id).textContent = label; }, 3500); return; }
    $('settings').hidden = true;
    act();
    refresh();
  };
}
$('endGame').onclick = $('kartEnd').onclick = () => {
  if ($('endGame').hidden || !state?.leading) return;
  endFor = state.phase === 'sport' ? 'sport' + state.sport?.n : 'golf';
  const pad = $('kartPad');
  $('endConfirm').dataset.side = pad && !pad.hidden ? (pad.dataset.side ?? 'flat') : 'flat';
  $('endMore').hidden = !$('kartPad') || $('kartPad').hidden; $('endPair').hidden = !$('endMore').hidden;
  $('restartGame').hidden = Boolean(state.tour) || Boolean(state.sport?.choosing);
  $('endConfirm').hidden = false; pausing = Boolean(state.sport?.canPause); pauseAsked = -Infinity;
  refresh();
  $('endNo').focus({ preventScroll: true });
};
$('endMore').onclick = () => { $('endConfirm').hidden = true; $('kartLeave').click(); refresh(); };
$('endChat').onclick = () => { $('endConfirm').hidden = true; $('openChat').click(); };
$('endSettings').onclick = () => { $('endConfirm').hidden = true; $('openSettings').click(); };
$('endNo').onclick = () => { $('endConfirm').hidden = true; pauseAsked = -Infinity; refresh(); };
for (const id of ['settings', 'chat']) new MutationObserver(() => tellPause()).observe($(id), { attributes: true, attributeFilter: ['hidden'] });
$('restartGame').onclick = () => {
  if ($('endConfirm').hidden) return;
  $('endConfirm').hidden = true;
  if (state?.leading && !$('endGame').hidden) send({ t: 'restart' });
  refresh();
};
$('endYes').onclick = () => {
  if ($('endConfirm').hidden) return;
  $('endConfirm').hidden = true;
  if (state?.leading && !$('endGame').hidden) send({ t: 'end' });
  refresh();
};

const TAB_KEY = 'settingsTab';
function showTab(name) {
  const tabs = [...$('setTabs').children], known = tabs.some((b) => b.dataset.tab === name) ? name : 'swing';
  for (const b of tabs) b.setAttribute('aria-selected', String(b.dataset.tab === known));
  for (const box of document.querySelectorAll('.set')) box.classList.toggle('off', box.dataset.tab !== known);
  store.set(TAB_KEY, known);
}
$('setTabs').onclick = (e) => { const b = e.target.closest('button'); if (b) showTab(b.dataset.tab); };
showTab(store.get(TAB_KEY));

// A swing while the settings are open is only measured, to find the right strength.
let tryPeak = 0, tryDone = false; // done: measured, and still slowing down
function tryOut(sample) {
  const rate = Math.hypot(sample.rx, sample.rz);
  if (tryDone) { if (rate < 100) tryDone = false; return; }
  if (rate > 150 && rate > tryPeak) tryPeak = rate;
  if (!tryPeak || rate > tryPeak * 0.6) return;
  const power = tryPeak / detector.fullRate, fit = tryPeak < 700 ? 600 : tryPeak < 1000 ? 800 : 1100, names = { 600: 'Easy', 800: 'Normal', 1100: 'Strong' };
  tryPeak = 0;
  tryDone = true;
  if (power < 0.25) return;
  $('tryBar').firstElementChild.style.transform = `scaleX(${Math.min(1, power)})`;
  setText($('tryWords'), `${Math.round(Math.min(1.1, power) * 100)}% power. ${fit === detector.fullRate ? 'This setting fits that swing.' : `If that was a full swing, ${names[fit]} fits you better.`}`);
}

$('closeSettings').onclick = () => { $('settings').hidden = true; refresh(); };
$('strength').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  detector.fullRate = Number(b.dataset.rate);
  store.set('fullRate', b.dataset.rate);
  refresh();
});
$('tryNow').onclick = () => connect();
addEventListener('offline', () => { if (wanted && !state) setLink('offline'); });
$('changeCode').onclick = () => {
  hangUp();
  roomFromLink = false;
  show('home');
  paintHome();
  $('codeInput').value = '';
  $('codeInput').focus();
};

// ---------- no zooming, no menus ----------
for (const type of ['gesturestart', 'dblclick', 'contextmenu']) {
  document.addEventListener(type, (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); }, { passive: false });
}

// For the end-to-end test: samples as SwingDetector.push takes them.
window.__phoneTest = { push(sample) {
  if (!injected) detector.gravitySign = 0; // tests may use either sign
  injected = true;
  handleSample(sample);
} };

for (const el of document.querySelectorAll(ANDROID ? '.ios' : '.android')) el.hidden = true;
$('nameInput').value = store.get('name') ?? '';
$('codeInput').value = room;
paintThumbs();
paintHome();
show('home');
try { if (sessionStorage.getItem('pocket-come-in')) { sessionStorage.removeItem('pocket-come-in'); comeIn(); } } catch { /* the button is there */ }
