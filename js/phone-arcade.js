// The phone's side of every sport except golf: choosing a sport, and the play screen that listens for
// swings, throws and rolls. phone.js owns the connection, the character and golf; it calls in here.
import { createLevels, showLevel } from './levels.js';
import { createShout, SHOUTS } from './phone-shout.js';
import { HOLD, KART_CUPS, KART_TRACKS, KART_WAYS, cleanChoice, groupVotes, nameOf, optionsFor, holdFor, iconOf, sportById } from './catalog.js';
import { TUNING, createDetector } from './motion-more.js';
import { cleanView } from './tournament.js';
import { createLessonSheet } from './lesson-sheet.js';
import { pickName } from './groups.js';
import { colorOf, createGameMenu, createGrid, pageBefore } from './phone-menu.js';
import { createTrySheet } from './try-sheet.js';
import { movesFor } from './try-moves.js';
import { createLineUp } from './line-up.js';
import { HOLD_PICTURES, pictureFor } from './hold-picture.js';
import { createKartPad } from './phone-kart.js';
import { createPartyPad } from './phone-party.js';
import { createPhoneVote } from './phone-vote.js';
import { createSlidePad } from './phone-slide.js';
import { createRunPad } from './phone-run.js';
import { createHoopsPad } from './phone-hoops.js';
import { createPitchChart } from './phone-pitch.js';

const ANY_WAY = ['run', 'hunt']; // games that are fine with the phone upright and sideways
const BUSY_RATE = 220;   // deg/s; faster than this the hand is swinging and a touch is the grip slipping
const BUSY_MS = 350;
const RESEND_MS = 700;
const RESEND_TRIES = 5;
const NORMAL_RATE = 800; // the "Normal" swing strength in Settings

const AIM_MS = 30, POINT_MS = 14; // pointing has to feel attached to the hand
// Shots that wait for the player; everything else is over by the time a repeat would arrive.
const AIMS = ['hunt', 'throw', 'dart', 'bow']; // these point with the compass too, when the phone has one, from the middle that was lined up
const PATIENT = ['bowl', 'throw', 'dart', 'bow', 'cast', 'disc'];
const PARTY = { throw: 'Here it comes!', disc: 'Fly!', cast: 'Out it goes!', jerk: 'Pull!', hunt: 'Pop!' };
const PUNCHES = { jab: 'Jab!', hook: 'Hook!', upper: 'Uppercut!' };
// The big button: before, while it is held, and after a hold that was not a shot.
const HOLDING = {
  bowl: { idle: ['Hold', 'swing, then let go'], held: ['Swing!', 'let go at the bottom'], again: 'let go as your arm swings forward' },
  dart: { idle: ['Hold to aim', 'the ring goes where you point'], held: ['Aim, then flick', 'let go as you flick'], again: 'flick forward, then lift your thumb' },
  bow: { idle: ['Hold to draw', 'the ring goes where you point'], held: ['Aim…', 'let go to shoot'], again: 'hold a little longer' },
};

const FEEL = {
  hit: ['Contact!', '#2f9a4e'], good: ['Great!', '#ffd23f'], miss: ['Missed', '#8a44cf'], bad: ['Unlucky', '#5b6470'],
};

const DUEL = { hit: 'Hit!', good: 'Blocked!', miss: 'Stopped!', bad: 'Ouch!' }; // the same in words of the sword

/**
 * open(): the play screen is showing with nothing on top of it. fullRate(): the swing strength setting.
 * sound: {tone, whack}. stopPractice(): leave golf's driving range.
 */
/** The first sentences only: the lesson before the game has already said the rest. */
const brief = (words) => { let out = ''; for (const part of words.match(/[^.!]+[.!]+\s*/g) ?? [words]) { if (out && out.length + part.length > 84) break; out += part; } return out.trim(); };
export function createPhoneArcade({ send, stream = send, store, sound, open, fullRate, refresh, stopPractice, look, aligned = () => {} }) {
  const $ = (id) => document.getElementById(id);
  const make = (html) => {
    const t = document.createElement('template');
    t.innerHTML = html.trim(); // fixed markup from this file; names from the network only ever become text
    return t.content.firstElementChild;
  };
  const text = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, 120) : '');
  const setText = (node, value) => { if (node.textContent !== value) node.textContent = value; };

  let menu = { sport: 'golf', mode: 'any' };
  let state = null;       // the last full state message
  let sport = null;       // state.sport while a match runs
  let play = null;        // what the sport wants from this phone
  const levels = createLevels(store);
  let hand = store.get('handed') === 'left' ? 'left' : 'right';
  let last = '';          // the outcome of the last swing, in words
  let lastAt = -Infinity;

  // ---------- markup ----------
  const card = make('<button type="button" id="sportCard"><i></i><span><b></b><small></small></span><em>Change</em></button>');
  $('ledBy').before(card);
  const panel = make(`<section id="arcade" hidden>
    <div id="acWords"><p id="acPrompt" role="status"></p><p id="acStatus"></p><p id="acNote"></p></div>
    <div id="acButtons" role="group" aria-label="Choices"></div>
    <button type="button" id="acSkip" class="quiet" hidden>Skip replay</button>
    <div id="acOver" hidden><p id="acLevel" class="level" hidden></p><button type="button" id="acMenu" class="big">Back to the park</button><button type="button" id="acAgain" class="quiet">Play again</button><p id="acWait"></p><dl id="acStats" hidden></dl></div>
    <button type="button" id="acHold" hidden><b>Hold</b><i aria-hidden="true"></i><small>swing, then let go</small></button>
    <div id="acGrip"><div><i id="acIcon" aria-hidden="true"></i><p id="acLast"></p><p id="acHow"></p></div></div></section>`);
  $('board').after(panel);
  let wayAsked = false; // karts: what to play was answered in the menu, so it is not asked again before the race
  const picker = createGameMenu({ make, setText, choose, closed: () => refresh(),
    option(list, choice) { if (state) state.options = { ...state.options, [list]: choice }; send({ t: 'pick', sport: menu.sport, options: { [list]: choice } }); paintOptions(); paintPicker(); },
    play() { wayAsked = menu.sport === 'karts'; send({ t: 'start' }); } });
  const sheet = picker.sheet;
  $('settings').before(sheet);
  const tourSheet = make(`<section id="tourSheet" class="sheet page" role="dialog" aria-modal="true" aria-labelledby="tourTitle" hidden><div>
    <h2 id="tourTitle">Tournament</h2><p id="tourWords"></p><div id="tourTiles" role="group" aria-label="Games"></div>
    <button type="button" id="tourSurprise">Surprise me</button><footer><button type="button" id="tourCancel" class="quiet">Back</button><button type="button" id="tourStart" class="big"></button></footer></div></section>`);
  $('settings').before(tourSheet);
  const lesson = createLessonSheet({ make, setText, look, refresh, onReady: (n) => tryIt(n), onStart: () => send({ t: 'start' }), onBack: () => send({ t: 'notYet' }), onHand: (h) => chooseHand(h), onSwap: (n, a, b) => send({ t: 'swap', n, a, b }) });
  const vote = createPhoneVote({ make, setText, send, sound, refresh, centre: () => { if (!voteLiner) return; lined = null; voteLiner.lined = null; voteLiner.expect(`centre${++lines}`); navigator.vibrate?.(30); sound.tone(660, 990, 0.12, 0.25); } });
  // After the card they do it once; then the card asks again whether they are ready to play.
  const trying = createTrySheet({ make, setText, look, sound,
    onMove: (move) => send({ t: 'try', n: trying.n, move }), onDone: (n) => { send({ t: 'tried', n }); if (state?.brief?.n === n) { state.brief.tried = true; lesson.follow(state.brief, { leading: state.leading, hand }); } refresh(); },
    prepare(detector) { if (detector?.kind !== 'hunt') return; detector.lined = lined; detector.expect(`centre${++lines}`); },
    onPoint(x, y) { if (performance.now() - lineAt < POINT_MS) return; lineAt = performance.now(); stream({ t: 'line', x: round(x), y: round(y) }); } });
  function tryIt(n) {
    const b = state?.brief;
    if (lineUp.open || (trying.open && trying.n === n)) return; // one thing at a time
    if (b?.n !== n || b.tried || !movesFor(b.sport, b.mode).length) { send({ t: 'ready', n }); return; }
    lesson.rest(); trying.start({ n, sport: b.sport, mode: b.mode, gear: b.gear, short: Boolean(b.short), handed: hand, strength: fullRate() / NORMAL_RATE });
  }
  /** The lesson of what is on now, whenever somebody asks for it. */
  const review = () => lesson.review(sport ? { sport: sport.id, mode: menu.mode } : state?.phase === 'lobby' ? menu : { sport: 'golf' }, hand);
  const tourBox = make('<div id="tourBox" hidden><b></b><ol></ol></div>');
  card.before(tourBox);
  const hands = make(`<div id="hands"><h2 id="handsTitle">Swinging hand</h2><div role="group" aria-labelledby="handsTitle">
    <button type="button" data-hand="left">Left</button><button type="button" data-hand="right">Right</button></div></div>`);
  document.querySelector('.set[data-tab=you]').append(hands);
  const flash = make('<div id="acFlash" aria-hidden="true"></div>');
  document.body.append(flash); const shout = createShout();

  // ---------- choosing ----------
  function choose(id, mode) {
    menu = cleanChoice(id, mode) ?? menu; // shown at once; the big screen confirms
    send({ t: 'pick', sport: menu.sport, ...(mode && { mode: menu.mode }) }); // no mode: the big screen knows the usual one
    paintMenu(); paintOptions(); paintPicker();
  }
  const paintPicker = () => picker.paint(menu, state);
  $('setModes').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) choose(menu.sport, b.dataset.mode); });
  $('setSport').onclick = () => { $('settings').hidden = true; $('sportCard').click(); };
  card.onclick = () => { if (state?.leading) { picker.open(); refresh(); } };
  const plan = (act, sport) => send({ t: 'tour', act, sport });
  $('tourButton').onclick = () => vote.choose();
  const tourGrid = createGrid($('tourTiles'), { onSport: (id) => plan('toggle', id) });
  $('tourSurprise').onclick = () => plan('surprise');
  $('tourCancel').onclick = () => { const to = pageBefore(tourGrid.page); if (to) tourGrid.show(to); else plan('stop'); };
  $('tourStart').onclick = () => send({ t: 'start' });

  function paintTour(lobby) {
    const tour = cleanView(state?.tour), planning = lobby && tour?.stage === 'plan', action = state?.action;
    tourSheet.hidden = !planning || !state.leading;
    $('tourButton').hidden = !lobby || !state.leading || Boolean(tour);
    tourBox.hidden = !lobby || !tour || planning;
    if (!planning && tourGrid.page !== 'front') tourGrid.show('front');
    if (planning) {
      setText($('tourWords'), 'Pick 3 to 5 games.');
      tourGrid.mark(tour.sports, true);
      setText($('tourStart'), text(action?.label));
      $('tourStart').disabled = !action?.ready;
    }
    if (!tourBox.hidden) {
      setText(tourBox.firstElementChild, tour.award ? `${tour.award.name}: ${tour.award.title}!` : tour.stage === 'trophy' ? (tour.solo ? 'Tournament over!' : 'Final standings') : `Tournament: ${tour.stage === 'play' ? tour.index : tour.index + 1} of ${tour.total} done`);
      tourBox.dataset.help = tour.help ? `${tour.help} gets 1 extra point to catch up` : '';
      tourBox.lastElementChild.replaceChildren(...(tour.solo ? [] : tour.list.slice(0, 8)).map((p) => {
        const li = document.createElement('li');
        li.style.setProperty('--c', p.color);
        li.append(Object.assign(document.createElement('span'), { textContent: `${p.place}. ${p.name}` }), Object.assign(document.createElement('b'), { textContent: String(p.total) }));
        return li;
      }));
    }
    return tour;
  }
  /** A button with the drawing of what it picks. */
  function pictured(what, name) {
    const b = Object.assign(document.createElement('button'), { type: 'button' });
    if (what.icon) b.innerHTML = iconOf(what); // our own drawing
    b.append(Object.assign(document.createElement('span'), { textContent: name }));
    return b;
  }
  /** Courts, maps, how long: a row of buttons for every list of the sport. */
  function paintOptions() {
    const lists = optionsFor(sportById(menu.sport), menu.mode).filter((o) => o.choices.length > 1), box = $('pickOptions'), key = lists.map((o) => `${menu.sport}/${o.id}`).join();
    box.hidden = !lists.length;
    if (box.dataset.key !== key) {
      box.dataset.key = key;
      box.replaceChildren(...lists.map((o) => {
        const row = document.createElement('div'), name = Object.assign(document.createElement('b'), { textContent: o.name });
        row.dataset.list = o.id; row.append(name, ...o.choices.map((c) => { const b = pictured(c, c.name); b.dataset.list = o.id; b.dataset.choice = c.id; return b; }));
        return row;
      }));
    }
    for (const b of box.querySelectorAll('button')) b.setAttribute('aria-pressed', String((state?.options?.[b.dataset.list] ?? '') === b.dataset.choice));
  }
  function paintMenu() {
    const s = sportById(menu.sport), mode = s.modes.find((m) => m.id === menu.mode);
    const lobby = state?.phase === 'lobby';
    const tour = paintTour(lobby);
    card.hidden = !lobby || Boolean(tour);
    if (!lobby || !state.leading) sheet.hidden = true;
    if (card.dataset.sport !== s.id) {
      card.dataset.sport = s.id;
      card.style.setProperty('--c', `color-mix(in srgb, ${colorOf(s)} 74%, #2b1b4d)`);
      card.firstElementChild.innerHTML = iconOf(s);
    }
    card.disabled = !state?.leading;
    card.lastElementChild.hidden = !state?.leading;
    setText(card.querySelector('b'), pickName(s, state?.players));
    setText(card.querySelector('small'), groupVotes(s, state?.players) ? 'Everybody votes how to play' : nameOf(mode, state?.players) ?? s.blurb);
    if ($('pickModes').dataset.sport !== s.id) {
      $('pickModes').dataset.sport = s.id;
      $('pickModes').replaceChildren(...s.modes.map((m) => {
        const b = pictured(m, m.name);
        b.dataset.mode = m.id;
        return b;
      }));
    }
    for (const b of $('pickModes').children) b.setAttribute('aria-pressed', String(b.dataset.mode === menu.mode));
    // The same choice in the settings, so that changing the level never needs the sport list.
    const free = Boolean(state?.leading) && state.phase === 'lobby' && !state.tour;
    setText($('setGame'), pickName(s, state?.players) !== s.name || groupVotes(s, state?.players) ? pickName(s, state?.players) : `${s.name}: ${nameOf(mode, state?.players) ?? ''}`);
    if ($('setModes').dataset.sport !== s.id) { $('setModes').dataset.sport = s.id; $('setModes').replaceChildren(...[...$('pickModes').children].map((b) => b.cloneNode(true))); }
    for (const b of $('setModes').children) b.setAttribute('aria-pressed', String(b.dataset.mode === menu.mode));
    // With friends everybody votes on how to play.
    const alone = !(state?.players >= 2) || s.id === 'karts';
    $('setModes').hidden = !free || !alone || s.id === 'karts';
    $('setSport').hidden = !free || s.id === 'karts';
    $('pickModes').hidden = !alone;
    setText($('setGameNote'), free ? '' : state?.phase !== 'lobby' ? 'You can change this between games.' : state?.tour ? 'The tournament picks the games.' : `${text(state?.leader) || 'The host'} picks the sport.`);
    $('start').textContent = text(state?.action?.label) || `Play ${pickName(s, state?.players).toLowerCase()}`;
    $('practice').hidden = !lobby ? $('practice').getAttribute('aria-pressed') !== 'true' : s.id !== 'golf' || Boolean(tour); // the driving range is golf's
  }

  // ---------- hands ----------
  function chooseHand(next) {
    hand = next === 'left' ? 'left' : 'right';
    store.set('handed', hand);
    if (state) send({ t: 'hand', handed: hand }); // before joining, the greeting says it
    paintHands();
    refresh();
  }
  function paintHands() { for (const b of document.querySelectorAll('[data-hand]')) b.setAttribute('aria-pressed', String(b.dataset.hand === hand)); }
  for (const group of [hands, $('homeHand')]) group.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) chooseHand(b.dataset.hand); });
  paintHands();

  // ---------- motion ----------
  let detector = null;
  let detectorKey = '';
  let busyUntil = 0;
  let holding = null; // pointer id of the thumb on the hold button

  const wanted = () => (!state?.sitting && sport && play && !sport.over && open() && Object.hasOwn(TUNING, play.detect ?? '') && HOLD[play.detect] ? play.detect : null);
  function ready() {
    const kind = wanted();
    const handed = play?.handed === 'left' ? 'left' : play?.handed === 'right' ? 'right' : hand;
    const key = kind ? `${kind}/${sport.id}/${handed}/${fullRate()}` : '';
    if (key !== detectorKey) {
      detectorKey = key;
      guard(false);
      detector = kind ? createDetector({ kind, sport: sport.id, handed, strength: fullRate() / NORMAL_RATE }) : null;
      wandered = 0;
      if (AIMS.includes(kind)) detector.lined = lined;
      dropHold();
    }
    if (kind === 'hunt') detector.tap = Boolean(play?.pad && 'fire' in play.pad) || sport.id === 'hunting'; // a thumb shoots, not a flick
    // A new match centres the hunting pointer again, even when it is the same sport.
    const word = AIMS.includes(kind) && typeof play?.stroke === 'string' && play.stroke.startsWith('centre') ? play.stroke + '/' + sport.n : play?.stroke;
    detector?.expect(word, play.side);
    return detector;
  }

  let orientation = null;
  if (typeof window !== 'undefined') {
    window.addEventListener('deviceorientation', (e) => {
      if (Number.isFinite(e.alpha) && Number.isFinite(e.beta)) orientation = { alpha: e.alpha, beta: e.beta, gamma: Number.isFinite(e.gamma) ? e.gamma : 0 };
      else if (e.alpha === null && e.beta === null) orientation = null;
    });
  }

  // Lining up, once a visit (line-up.js): what is remembered is the middle for everything that points.
  let liner = null, voteLiner = null, lineAt = 0, lines = 0, lined = null, asked = false, linedFor = 0, linedGame = 0, fresh = false, wandered = 0;
  const newLiner = () => { liner = createDetector({ kind: 'hunt', sport: 'hunting', handed: hand, strength: 1 }); };
  const lineUp = createLineUp({
    make, tell: (on) => send({ t: 'line', on }),
    onDone() { voteLiner = null; liner.expect(`centre${++lines}`); lined = liner.pointer.lined ?? lined; aligned(); if (AIMS.includes(detector?.kind)) detectorKey = ''; },
    onClose() { liner = null; wandered = 0; refresh(); },
    buzz() { navigator.vibrate?.(60); sound.tone(660, 990, 0.12, 0.25); },
  });
  function startLine() { asked = true; $('settings').hidden = true; lineHint.hidden = true; dropHold(); newLiner(); lineUp.start(); }
  const lineButton = make('<button type="button" id="settingsLine" class="quiet">Line up</button>');
  $('settingsHowTo').after(lineButton); lineButton.onclick = startLine;
  // Only on the phone of the one it is about.
  const lineHint = make('<button type="button" id="lineHint" hidden>Pointing is off. Tap here to line up</button>');
  document.body.append(lineHint); lineHint.onclick = startLine;
  function drifted() { // twice in a game somebody held still beside the screen
    const p = detector?.pointer; if (!p) { wandered = 0; lineHint.hidden = true; return; }
    if (p.recentred + p.lost >= wandered + 2) { wandered = p.recentred + p.lost; lineHint.hidden = false; }
  }
  /** True while the phone is being lined up: nothing else listens then. */
  function lining(s) {
    if (!lineUp.open) {
      if (trying.open) { trying.push(orientation ? { ...s, orientation } : s); return true; }
      if (!vote.voting) { voteLiner = null; return lesson.waitingFor !== null; }
      // Voting by pointing: the middle is where it was lined up, or where the phone points when the vote opens.
      if (!voteLiner) { voteLiner = createDetector({ kind: 'hunt', sport: 'hunting', handed: hand, strength: 1 }); voteLiner.lined = lined; voteLiner.expect(`centre${++lines}`); }
      voteLiner.push(orientation ? { ...s, orientation } : s);
      if (vote.pointing && performance.now() - lineAt >= POINT_MS) { lineAt = performance.now(); const { x, y } = voteLiner.point; stream({ t: 'line', x: round(x), y: round(y) }); }
      return true;
    }
    const now = orientation ? { ...s, orientation } : s;
    liner?.push(now); lineUp.push(s);
    return true;
  }

  function sample(s) {
    if (Math.hypot(s?.rx, s?.ry, s?.rz) > BUSY_RATE) busyUntil = performance.now() + BUSY_MS;
    const active = ready();
    const event = active?.push(AIMS.includes(active?.kind) && orientation ? { ...s, orientation } : s);
    if (event && holding !== null) { holding = null; paintHold(); } // threw it with the thumb still down
    const up = active?.leapt?.();
    if (up === 'soft' && play?.leap) send({ t: 'leap', soft: true }); // a jump only if the ball is near, which the big screen knows
    else if (up && play?.leap) { send({ t: 'leap' }); say(play.stroke === 'under' ? 'Up!' : 'Jump!'); navigator.vibrate?.(20); }
    if (event) swung(event);
    drifted();
    if (detector?.kind === 'steer') pad.moved(detector, performance.now());
    if (detector?.point && !play?.pitches && performance.now() - aimAt >= POINT_MS) { aimAt = performance.now(); const p = detector.point, key = p.x.toFixed(3) + p.y.toFixed(3); if (key !== pointed || aimAt - pointedAt > 500) { pointed = key; pointedAt = aimAt; stream({ t: 'aim', on: true, x: round(p.x), y: round(p.y) }); } }
    if (detector?.kind === 'rod') reeling(detector.reel, detector.tilt);
    if (detector?.kind === 'box') guard(detector.guard);
    if (detector?.kind === 'sword') blade(detector.blade);
    if (holding !== null && detector?.aim && performance.now() - aimAt >= AIM_MS) { aimAt = performance.now(); aiming(detector.aim); }
  }

  // What the big screen shows while the hand moves: the aim, and the guard.
  let aimAt = 0, aimed = false, guarded = false;
  function aiming(aim) {
    if (!aim && !aimed) return;
    aimed = Boolean(aim);
    send({ t: 'aim', on: aimed, ...(aim && { x: round(aim.x), y: round(aim.y), draw: round(aim.draw), steady: round(aim.steady) }) });
  }
  let pointed = '', pointedAt = 0, reeled = 0, reelAt = 0, tilted = 0;
  function reeling(v, tilt = 0) { // how fast the hand goes round, when it changes and now and then anyway
    const now = performance.now(); v = Math.round(v * 20) / 20; tilt = Math.round(tilt * 20) / 20;
    if (now - reelAt < (v === 0 && reeled ? 0 : AIM_MS) || (v === reeled && tilt === tilted && now - reelAt < 500)) return;
    reeled = v; tilted = tilt; reelAt = now; send({ t: 'reel', v, tilt });
  }
  function guard(on) {
    if (on === guarded) return;
    guarded = on;
    send({ t: 'guard', on });
  }

  let bladeAt = 0, bladeWas = '', bladeOn = false;
  function blade(b) { // where the sword points, 20 times a second while it moves; a block at once
    const now = performance.now(), key = [b.x, b.y, b.f].map((v) => v.toFixed(2)).join() + b.on;
    if (key === bladeWas ? now - bladeAt < 500 : b.on === bladeOn && now - bladeAt < AIM_MS) return;
    bladeWas = key; bladeOn = b.on; bladeAt = now;
    send({ t: 'blade', x: round(b.x), y: round(b.y), f: round(b.f), on: b.on });
  }

  let seq = 0;
  let pending = null;
  let resendTimer;
  // Always higher than before, even after this page reloads.
  const nextSeq = () => { seq = Math.max(seq + 1, Date.now()); return seq; };
  const round = (v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);

  function swung(event) {
    if (event.t !== 'racket' && event.t !== 'bat' && !play?.yourTurn) { aiming(null); return; } // warming up
    aimed = false; // the shot ends the aim
    const msg = { ...Object.fromEntries(Object.entries(event).map(([k, v]) => [k, round(v)])), ...(event.t === 'racket' && detector?.ago > 0 && { ago: Math.round(detector.ago) }), seq: nextSeq() };
    if (play?.pitches) { delete msg.x; delete msg.y; } // the square on the phone is the spot, not where the hand happened to point
    send(msg);
    if (event.setup) return; // only getting ready on the other side
    const power = event.power ?? 0.6;
    if (event.t === 'hoops') { if (event.kind === 'pump') sound.tone(118, 62, 0.09, 0.4); else sound.tone(420, 760, 0.1, 0.16); return; } // a pump sounds like the ball on the floor
    say(event.t === 'track' ? (event.kind === 'pump' ? '' : 'Nice!') : PARTY[event.t] ?? (event.t === 'bow' ? 'Loose!' : event.t === 'box' ? (play?.stroke === 'shake' ? 'Get up!' : PUNCHES[event.punch]) : event.t === 'sword' ? 'Slash!' : `${Math.round(power * 100)}% power`));
    sound.tone(320, 140, 0.16, 0.12 + 0.2 * Math.min(1, power));
    clearInterval(resendTimer);
    // A late stroke or bat swing is a miss, so only shots that wait for the player are repeated.
    if (!PATIENT.includes(event.t)) return;
    pending = msg.seq;
    let tries = 1;
    resendTimer = setInterval(() => {
      if (pending !== msg.seq || tries++ >= RESEND_TRIES) { clearInterval(resendTimer); return; }
      send(msg);
    }, RESEND_MS);
  }

  function say(words) {
    last = words;
    lastAt = performance.now();
    setText($('acLast'), last);
  }

  // ---------- the wheel of a kart ----------
  const pad = createKartPad({ make, sound, who: look, leads: () => Boolean(state?.leading), steer: (x, p, up) => stream({ t: 'steer', x, p, ...(up && { u: 1 }) }), ride: (x, k, f) => stream({ t: 'steer', x, k, f }), button: (id) => send({ t: 'button', id, seq: nextSeq() }), leave: () => paint() });
  const driving = () => Boolean(sport && !sport.over && play?.detect === 'steer' && play.yourTurn && open());
  $('acButtons').after(make('<button type="button" id="acDrive" class="big" hidden>Back to the wheel</button>'));
  $('acDrive').onclick = () => { pad.back(); paint(); };
  // ---------- karts: pick a track before the race ----------
  const release = document.querySelector('meta[name="version"]')?.content ?? '';
  const trackPick = make(`<section id="kartTracks" hidden aria-label="Pick a track"><h2>Pick a track</h2><div>${KART_TRACKS.map(([id, name, a, b]) => `<button type="button" data-mode="${id}"><i style="background:url('assets/tracks/${id}.jpg?v=${release}') center/cover, linear-gradient(160deg, ${b}, ${a})"><video muted loop playsinline preload="none" tabindex="-1" aria-hidden="true" src="assets/tracks/${id}.mp4?v=${release}"></video></i><b>${name}</b></button>`).join('')}</div><button type="button" id="kartTracksNext" class="big">Next</button><p id="kartTracksWait"></p></section>`);
  document.body.append(trackPick);
  const luck = Object.assign(document.createElement('button'), { type: 'button', id: 'kartTracksLuck', textContent: 'Surprise me' }); trackPick.querySelector('div').after(luck);
  let lucky = false; // the track stays a secret until the race
  // First what to play, then the track: one question at a time.
  const wayPick = make(`<section id="kartWays" hidden aria-label="What do we play?"><h2>What do we play?</h2><div>${KART_WAYS.map(([id, name, how]) => `<button type="button" data-way="${id}"><b>${name}</b><small>${how}</small></button>`).join('')}</div><button type="button" id="kartWaysNext" class="big">Next</button></section>`);
  document.body.append(wayPick);
  let wayFor = null; // the race this question was answered for
  const wayNow = () => state?.options?.way ?? 'race';
  wayPick.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || !state?.leading) return;
    if (b.dataset.way) { state.options = { ...state.options, way: b.dataset.way }; send({ t: 'pick', sport: 'karts', options: { way: b.dataset.way } }); paint(); }
    else if (wayNow() === 'battle') send({ t: 'start' }); // it has a place of its own
    else { wayFor = sport?.n; paint(); }
  });
  // A grand prix: a cup, four surprises, or four tracks of your own, tapped in the order they are raced.
  const pics = (ids) => `<span class="cupPics" aria-hidden="true">${ids.map((id) => `<i style="background-image:url('assets/tracks/${id}.jpg?v=${release}')"></i>`).join('')}</span>`, trackName = (id) => KART_TRACKS.find((t) => t[0] === id)[1];
  const cupPick = make(`<section id="kartCups" hidden aria-label="Which four tracks?"><h2>Which four tracks?</h2><div>${KART_CUPS.map(([id, name, ids]) => `<button type="button" data-way="${id}"><b>${name}</b>${pics(ids)}<small>${ids.map(trackName).join(', ')}</small></button>`).join('')}<button type="button" data-way="random"><b>Surprise me</b><small>Four random tracks</small></button><button type="button" data-way="own"><b>Pick my own</b><small>Tap four tracks</small></button></div><button type="button" id="kartCupsNext" class="big">Next</button></section>`);
  document.body.append(cupPick);
  const backToCups = Object.assign(document.createElement('button'), { type: 'button', id: 'kartTracksBack', textContent: 'Back' }); luck.after(backToCups);
  let cup = KART_CUPS[0][0], picking = false, own = [], cupTold = 0; // picking: on the page with all tracks. cupTold: the game whose cup the big screen knows
  const cupTracks = () => (cup === 'random' ? cup : cup === 'own' ? own.join('-') : KART_CUPS.find(([id]) => id === cup)[2].join('-')), tellTracks = () => send({ t: 'pick', sport: 'karts', options: { way: 'prix', tracks: cupTracks() } });
  cupPick.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || !state?.leading) return;
    if (b.dataset.way) { cup = b.dataset.way; tellTracks(); paint(); }
    else if (cup === 'own') { picking = true; paint(); }
    else { tellTracks(); send({ t: 'start' }); }
  });
  // The chosen track plays a short silent film of itself, over its picture. Without a film the picture stays.
  const films = [...trackPick.querySelectorAll('video')];
  for (const v of films) {
    v.muted = true; // the attribute alone does not count for a page made in script, and only silent films may start by themselves
    v.onplaying = () => { if (!v.paused) v.classList.add('runs'); };
    v.onerror = () => v.classList.remove('runs');
  }
  function showFilm(mode) {
    for (const v of films) {
      if (mode && !document.hidden && v.closest('[data-mode]').dataset.mode === mode) { if (v.paused) v.play()?.catch(() => {}); }
      else if (!v.paused || v.currentTime) { v.pause(); v.classList.remove('runs'); v.currentTime = 0; }
    }
  }
  document.addEventListener('visibilitychange', () => showFilm(trackPick.hidden ? null : menu.mode));
  trackPick.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || !state?.leading) return;
    if (b === backToCups) { picking = false; paint(); return; }
    if (picking) { // a second tap takes a track out again
      if (b.dataset.mode) { const id = b.dataset.mode; if (own.includes(id)) own = own.filter((q) => q !== id); else if (own.length < 4) own = [...own, id]; tellTracks(); paint(); }
      else if (b.id === 'kartTracksNext' && own.length === 4) { tellTracks(); send({ t: 'start' }); }
      return;
    }
    if (b === luck) { lucky = true; paint(); }
    else if (b.id === 'kartTracksNext') {
      if (lucky) { const others = KART_TRACKS.map(([id]) => id).filter((id) => id !== menu.mode); send({ t: 'pick', sport: 'karts', mode: others[Math.floor(Math.random() * others.length)] }); lucky = false; }
      send({ t: 'start' });
    }
    else if (b.dataset.mode) { lucky = false; menu = cleanChoice('karts', b.dataset.mode) ?? menu; showFilm(b.dataset.mode); send({ t: 'pick', sport: 'karts', mode: b.dataset.mode }); } // the tap itself starts the film: some phones allow it no other way
  });

  // ---------- one big picture for the party games ----------
  const endMenu = () => {
    const end = $('endGame');
    if (!state?.leading || !end || end.hidden) return false;
    end.click();
    return true;
  };
  const party = createPartyPad({ make, sound, fire: () => { const q = detector?.kind === 'hunt' ? detector.steady : null; if (q) swung({ t: 'hunt', x: q.x, y: q.y }); }, leave: () => paint(), menu: endMenu });
  $('acButtons').after(make('<button type="button" id="acParty" class="big" hidden>Back to the game</button>'));
  $('acParty').onclick = () => { party.back(); paint(); };

  // ---------- air hockey: a paddle under the thumb ----------
  const table = createSlidePad({ make, sound, leave: () => paint(), menu: endMenu, slide: (on, x, y) => stream({ t: 'slide', on, x: round(x), y: round(y) }) });
  $('acButtons').after(make('<button type="button" id="acTable" class="big" hidden>Back to the table</button>'));
  $('acTable').onclick = () => { table.back(); paint(); };

  // ---------- obstacle race: a stick and JUMP ----------
  const runner = createRunPad({ make, sound, leave: () => paint(), menu: endMenu, run: (x, y, j, k, u) => stream({ t: 'run', x: round(x), y: round(y), j, k, ...(u && { u }) }) });
  $('acButtons').after(make('<button type="button" id="acRun" class="big" hidden>Back to the race</button>'));
  $('acRun').onclick = () => { runner.back(); paint(); };

  // ---------- basketball: the money rack, the move of the moment ----------
  const hoops = createHoopsPad({ make, sound, press: (id) => send({ t: 'button', id, seq: nextSeq() }) });
  $('acGrip').before(hoops.node);

  // ---------- hold to bowl, or to aim ----------
  let early = false; // let go before the turn: the button says to wait, until the turn comes
  function paintHold(words, more) {
    early = Boolean(words) && !play?.yourTurn;
    const kind = HOLDING[play?.detect] ?? HOLDING.bowl;
    const how = pictureFor(play?.detect) ?? '', drawn = $('acHold').children[1];
    if (drawn.dataset.how !== how) { drawn.dataset.how = how; drawn.innerHTML = HOLD_PICTURES[how] ?? ''; }
    $('acHold').dataset.kind = play?.detect ?? '';
    $('acHold').dataset.on = String(holding !== null);
    setText($('acHold').firstElementChild, holding !== null ? kind.held[0] : words ?? kind.idle[0]);
    setText($('acHold').lastElementChild, holding !== null ? kind.held[1] : more ?? kind.idle[1]);
  }
  function dropHold() {
    if (holding === null) return;
    holding = null;
    aiming(null);
    paintHold();
  }
  $('acHold').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (holding !== null || !ready() || !Object.hasOwn(HOLDING, play.detect)) return;
    holding = e.pointerId;
    try { $('acHold').setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    detector.holdStart();
    sound.tone(520, 520, 0.05, 0.2);
    paintHold();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    $('acHold').addEventListener(type, (e) => {
      if (holding !== e.pointerId) return;
      holding = null;
      const event = ready()?.holdEnd();
      if (type === 'pointerup' && event && play.yourTurn) { swung(event); paintHold(); return; }
      aiming(null);
      paintHold(play?.yourTurn ? 'Try again' : 'Wait', play?.yourTurn ? (HOLDING[play.detect] ?? HOLDING.bowl).again : play?.detect === 'bowl' ? 'wait for the pins, then hold' : 'until this says Hold');
      sound.tone(200, 150, 0.12, 0.2);
    });
  }
  // iOS would otherwise answer a long press with a magnifier or a menu.
  $('acHold').addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

  // ---------- buttons ----------
  $('acButtons').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) { send({ t: 'button', id: b.dataset.id, seq: nextSeq() }); sound.tone(700, 700, 0.03, 0.12); }
  });
  $('acSkip').onclick = () => send({ t: 'skip' });
  $('acAgain').onclick = () => send({ t: 'next' });
  $('acMenu').onclick = () => send({ t: 'end' });

  const chart = createPitchChart(make); $('acButtons').after(chart.node);
  function paintButtons() {
    chart.paint(sport.over ? null : play?.pitches, hand === 'left');
    const list = (Array.isArray(play?.buttons) && !sport.over && play.detect !== 'steer' && !play.hoops ? play.buttons : []).slice(0, 12);
    const box = $('acButtons'), key = JSON.stringify(list);
    if (box.dataset.key === key) return; // rebuilt only when they change, so a press is never lost
    box.dataset.key = key;
    box.hidden = !list.length;
    box.dataset.count = list.length;
    box.dataset.group = text(list[0]?.group);
    box.replaceChildren(...list.map((item) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text(item?.label) });
      b.dataset.id = text(item?.id);
      if (item?.zone === true) { b.dataset.zone = ''; b.setAttribute('aria-label', b.textContent); b.textContent = ''; }
      if (item?.how) { b.dataset.how = ''; b.append(Object.assign(document.createElement('small'), { textContent: text(item.how) })); }
      if (typeof item?.on === 'boolean') b.setAttribute('aria-pressed', String(item.on));
      if (item?.group) b.dataset.group = text(item.group); // js/waiting.js
      if (/^#[0-9a-f]{3,8}$/i.test(item?.color)) b.style.setProperty('--c', item.color);
      return b;
    }));
  }

  function paint() {
    paintMenu();
    paintOptions();
    paintPicker();
    if (state) lesson.follow(state.phase === 'lobby' ? state.brief : null, { leading: state.leading, hand });
    if (trying.open && (state?.phase !== 'lobby' || state.brief?.n !== trying.n || state.brief.tried || state.brief.done || state.sitting)) trying.close(); // the game starts, or somebody went back
    if (state?.phase === 'lobby') { // before every game, and before the first vote of a visit
      const b = state.brief, soon = b?.x && !b.done && linedFor !== b.n && !['steer', 'slide', 'run'].includes(sportById(b.sport)?.inputs[0]); // a kart finds its middle in the countdown, a paddle has none
      if (soon) { linedFor = b.n; fresh = true; startLine(); } else if (!asked && vote.pointing) startLine();
    }
    // Started again, or came in while it runs: there was no screen before it, so now.
    if (sport && !sport.over && !sport.choosing && play && !state?.sitting && linedGame !== sport.n) { linedGame = sport.n; const kind = sportById(sport.id)?.inputs[0]; if (!fresh && !['steer', 'slide', 'run'].includes(kind)) startLine(); fresh = false; }
    paintHands();
    pad.paint(sport && !sport.over ? play : null, driving());
    const choosing = Boolean(sport?.choosing);
    if (choosing && wayAsked) { wayAsked = false; if (state?.leading) { wayFor = sport.n; if (wayNow() === 'battle') send({ t: 'start' }); } }
    const asking = choosing && Boolean(state?.leading) && wayFor !== sport.n;
    wayPick.hidden = !asking; for (const b of wayPick.querySelectorAll('[data-way]')) b.setAttribute('aria-pressed', String(b.dataset.way === wayNow()));
    const many = wayNow() === 'prix', cups = choosing && !asking && Boolean(state?.leading) && many && !picking;
    if (!choosing || asking) { picking = false; own = []; }
    if (cups && cupTold !== sport.n) { cupTold = sport.n; tellTracks(); }
    cupPick.hidden = !cups; for (const b of cupPick.querySelectorAll('[data-way]')) b.setAttribute('aria-pressed', String(b.dataset.way === cup));
    trackPick.hidden = !choosing || asking || cups;
    if (!choosing) lucky = false;
    showFilm(choosing && !asking && !lucky && !many ? menu.mode : null);
    if (choosing) {
      const mode = menu.mode;
      for (const b of trackPick.querySelectorAll('[data-mode]')) { const at = !many ? -1 : (picking ? own : String(state?.options?.tracks ?? '').split('-')).indexOf(b.dataset.mode); b.setAttribute('aria-pressed', String(many ? at >= 0 : !lucky && b.dataset.mode === mode)); b.disabled = !state?.leading; if (at >= 0) b.dataset.n = at + 1; else delete b.dataset.n; }
      setText(trackPick.querySelector('h2'), !many ? 'Pick a track' : picking ? 'Tap four tracks' : 'Grand prix'); trackPick.querySelector('#kartTracksNext').disabled = picking && own.length < 4;
      backToCups.hidden = !picking; luck.hidden = !state?.leading || many; luck.setAttribute('aria-pressed', String(lucky));
      trackPick.querySelector('#kartTracksNext').hidden = !state?.leading;
      trackPick.querySelector('#kartTracksWait').textContent = state?.leading ? (!many ? 'Tap a track, then Next' : own.length < 4 ? `Pick ${4 - own.length} more` : 'Ready! Tap Next') : (state?.leader || 'The host') + (wayNow() === 'battle' ? ' is starting a battle' : many ? ' is picking the tracks' : ' is picking the track');
    }
    $('acDrive').hidden = !driving() || pad.open || pad.shopping;
    const partying = Boolean(sport && !sport.over && play?.pad && open());
    party.paint(partying ? play.pad : null, Boolean(sport && !sport.over));
    $('acParty').hidden = !partying || party.open;
    const sliding = Boolean(sport && !sport.over && play?.rink && open());
    table.paint(sliding ? play.rink : null, Boolean(sport && !sport.over));
    $('acTable').hidden = !sliding || table.open;
    const running = Boolean(sport && !sport.over && play?.run && open());
    runner.paint(running ? play.run : null, Boolean(sport && !sport.over));
    $('acRun').hidden = !running || runner.open;
    panel.hidden = !sport;
    $('play').toggleAttribute('data-sport', Boolean(sport));
    $('play').toggleAttribute('data-turn', Boolean(sport && (play?.yourTurn || play?.pitches) && !sport.over && !play?.replay)); // the reactions make room
    if (!sport) { ready(); return; }
    const def = sportById(sport.id);
    const hold = !sport.over && pictureFor(play?.detect), drawn = def && `${def.id}/${hold || ''}`; // how to hold it, where the angle counts
    if (def && $('acIcon').dataset.sport !== drawn) {
      $('acIcon').dataset.sport = drawn;
      $('acIcon').innerHTML = hold ? HOLD_PICTURES[hold] : iconOf(def); // our own drawings
      panel.style.setProperty('--c', def.color);
    }
    $('holeLine').textContent = def?.name ?? '';
    const prompt = sport.loading ? 'Getting ready…' : !sport.playing ? 'You’re in the next game' : sport.over && !play ? 'Game over' : text(play?.prompt);
    setText($('acPrompt'), prompt);
    setText($('acStatus'), sport.over ? text(sport.title) : sport.playing ? text(play?.status) : 'You play in the next game. Watch the big screen.');
    setText($('acNote'), sport.playing && !sport.over ? text(play?.note) : '');
    panel.dataset.cue = /^(Backhand|Forehand|Overhead)/.exec(prompt)?.[1] ?? ''; // told in colour too, there is little time to read
    panel.dataset.turn = String(Boolean(play?.yourTurn && !sport.over));
    paintButtons();
    const court = !sport.over && sport.playing && play?.hoops && open() ? play.hoops : null;
    hoops.paint(court); panel.toggleAttribute('data-hoops', Boolean(court));
    $('acOver').hidden = !sport.over;
    paintStats(sport.over ? sport.stats : null);
    showLevel($('acLevel'), levels(sport.over && sport.playing ? { sport: sport.id, n: sport.n, won: sport.won === true, stats: Array.isArray(sport.stats) ? sport.stats : null } : null));
    $('acSkip').hidden = sport.over || !play?.replay;
    $('acMenu').hidden = !state?.leading;
    $('acAgain').hidden = !state?.leading || Boolean(state.tour);
    setText($('acMenu'), state?.tour ? 'Standings' : 'Back to the park');
    $('acWait').textContent = state?.leading ? '' : `${text(state?.leader) || 'The host'} picks what’s next.`;
    const button = !sport.over && Object.hasOwn(HOLDING, play?.detect ?? '');
    if (button && holding === null && ($('acHold').hidden || $('acHold').dataset.kind !== play.detect || (early && play.yourTurn))) paintHold();
    $('acHold').hidden = !button;
    if (performance.now() - lastAt > 4000) setText($('acLast'), last = '');
    const waits = !sport.over && Boolean(play?.buttons?.[0]?.group);
    panel.toggleAttribute('data-waits', waits);
    setText($('acHow'), waits ? 'You’re up soon. Watch the big screen!' : sport.over ? 'The results are on the big screen.' : brief(HOLD[play?.detect] ?? holdFor(def)));
    ready();
  }

  /** Your own numbers after a match. */
  function paintStats(list) {
    const rows = Array.isArray(list) ? list.filter((r) => Array.isArray(r) && r.length === 2 && r[1] !== '').slice(0, 10).map((r) => r.map((v) => String(v).slice(0, 20))) : [], key = JSON.stringify(rows), box = $('acStats');
    box.hidden = !rows.length; panel.toggleAttribute('data-stats', rows.length > 0);
    if (box.dataset.key === key) return;
    box.dataset.key = key;
    box.replaceChildren(...rows.map(([label, value]) => { const d = document.createElement('div'), t = document.createElement('dt'), v = document.createElement('dd'); t.textContent = label; v.textContent = value; d.append(t, v); return d; }));
  }

  // ---------- from the big screen ----------
  function feel(kind, advice, row = 0) {
    if (Object.hasOwn(SHOUTS, kind)) { const [word, color, ms, buzz, note] = SHOUTS[kind]; shout(word, color, ms); navigator.vibrate?.(buzz); sound.tone(...note); return; }
    if (kind === 'warn') { navigator.vibrate?.([60, 60, 60]); sound.tone(420, 330, 0.25, 0.2); return; } // the words are on the screen already
    if (!Object.hasOwn(FEEL, kind)) return;
    const [words, color] = FEEL[kind];
    say(typeof advice === 'string' && advice ? advice.slice(0, 90) : kind === 'hit' && play?.detect === 'bowl' ? 'Good roll!' : play?.detect === 'sword' ? DUEL[kind] : words);
    if (play?.detect === 'sword') navigator.vibrate?.(kind === 'hit' ? 40 : kind === 'good' ? [30, 40, 60] : kind === 'miss' ? [90, 50, 90] : 160); // Android only
    if (kind === 'hit') sound.whack(0.7);
    if (row > 1) navigator.vibrate?.(Array.from({ length: Math.min(row, 5) * 2 - 1 }, (_, i) => (i % 2 ? 40 : 35))); // good timing in a row: one buzz for each
    if (kind === 'good') { sound.tone(660, 990, 0.14, 0.3); sound.tone(990, 1320, 0.2, 0.25, 0.12); }
    if (kind === 'miss') sound.tone(260, 130, 0.18, 0.25);
    if (kind === 'bad') sound.tone(300, 180, 0.3, 0.2);
    flash.style.setProperty('--c', color);
    flash.classList.remove('on');
    void flash.offsetWidth; // restarts the animation
    flash.classList.add('on');
  }

  return {
    lining,
    get on() { return Boolean(sport); },
    /** Whether the page may turn with the phone: 'any' with a stick, to point with, and around a race, where the phone is sideways already.
     *  'upright' for the rest. That is also a wheel: its buttons turn by themselves, and a hard turn must not turn the page. */
    get held() {
      const on = trying.open ? trying.detect ?? 'run' : sport && play ? play.detect ?? 'run' : 'menu';
      return ANY_WAY.includes(on) || (on === 'steer' && !trying.open && (sport.over || !pad.open)) ? 'any' : 'upright';
    },
    get driving() { return play?.detect === 'steer'; },
    get menuOpen() { return !sheet.hidden || !tourSheet.hidden || lesson.open || trying.open || vote.open || lineUp.open; },
    get handed() { return hand; },
    /** Before golf reads a state message. */
    state(msg) {
      state = msg;
      menu = cleanChoice(msg.menu?.sport, msg.menu?.mode) ?? menu;
      const was = sport;
      sport = msg.phase === 'sport' && msg.sport ? msg.sport : null;
      play = sport?.play ?? null;
      vote.state(msg);
      if (sport?.n !== was?.n) { last = ''; pending = null; clearInterval(resendTimer); busyUntil = 0; setText($('acLast'), ''); }
      if (sport || menu.sport !== 'golf') stopPractice();
    },
    /** True when the message was for this file. */
    message(msg) {
      switch (msg.t) {
        case 'echo': send({ t: 'echo', at: msg.at }); return true;
        case 'feel': if (sport) feel(msg.kind, msg.say, Number(msg.row) || 0); return true;
        case 'sport': {
          if (!sport) return true;
          const mine = play?.yourTurn;
          play = msg.play;
          // Turns that wait for the player get a call; in a rally the ball is the call.
          if (play?.yourTurn && !mine && play.detect !== 'racket') sound.tone(660, 990, 0.16, 0.2);
          paint();
          return true;
        }
        case 'swingAck': if (msg.seq === pending) { pending = null; clearInterval(resendTimer); } return false;
        default: return false;
      }
    },
    sample, paint,
    /** Should this touch on the play screen be ignored? */
    blocks(e) {
      if (play?.detect === 'steer' || play?.pad || play?.rink || play?.run) return false; // steering is not swinging
      if ($('acHold').contains(e.target) || hoops.has(e.target)) return false; // its press and release are the shot
      return holding !== null || performance.now() < busyUntil;
    },
    hint: () => (menu.sport === 'golf' ? null : holdFor(sportById(menu.sport))),
    reset() { state = sport = play = pending = null; clearInterval(resendTimer); sheet.hidden = true; lesson.close(); trying.close(); vote.close(); lineUp.close(); lineHint.hidden = true; paint(); },
    review,
  };
}
