// "Sit out" switches on the phone, and the plain screen shown while watching.
import { NOBODY_PLAYING } from './sitout.js';
import { KART_TRACKS } from './catalog.js';
import { REACTIONS, FAN } from './chat.js';
import { waitWords } from './join-phone.js';

const $ = (id) => document.getElementById(id);

export function createPhoneSitOut({ send, refresh }) {
  const make = (tag, id, text = '', className = '') => {
    const node = document.createElement(tag);
    if (id) node.id = id;
    if (className) node.className = className;
    node.textContent = text;
    return node;
  };
  let state = null;

  const toggle = (id) => {
    const b = make('button', id, '', 'sitout-switch');
    b.type = 'button';
    b.setAttribute('role', 'switch');
    const label = make('span', '', 'Sit out');
    const value = make('b', '', 'Off');
    b.append(label, value);
    b.onclick = () => {
      if (!state) return;
      send({ t: 'sitOut', on: !state.sitOut });
    };
    return b;
  };

  const menuSwitch = toggle('menuSitOut');
  menuSwitch.dataset.does = 'sitOut';
  $('menuTiles').prepend(menuSwitch);

  const settingsSwitch = toggle('settingsSitOut');
  document.querySelector('#settings .set[data-tab="you"]').prepend(settingsSwitch);
  const settingsHint = make('p', 'settingsSitOutNote', 'Sit out to stay in the room and watch. You can join the next game any time.');
  settingsSwitch.after(settingsHint);

  // The leader's Menu during a game.
  const leaderSwitch = toggle('leaderSitOut');
  $('endYes').before(leaderSwitch);

  const panel = make('section', 'sitOutPanel');
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Sitting out');
  const words = make('h2', 'sitOutWords', "You're sitting out. Watching the game.");
  words.setAttribute('role', 'status');
  const detail = make('p', 'sitOutDetail');
  const join = make('button', 'sitOutJoin', 'Join next game', 'big');
  join.type = 'button';

  const controls = make('div', 'sitOutLeader');
  const button = (id, text, onClick, className = 'quiet') => {
    const b = make('button', id, text, className);
    b.type = 'button';
    b.onclick = onClick;
    controls.append(b);
    return b;
  };
  const trackBox = make('div', 'sitOutTracks');
  for (const [mode, name] of KART_TRACKS) {
    const b = make('button', '', name, 'quiet');
    b.type = 'button';
    b.dataset.mode = mode;
    b.style.backgroundImage = `linear-gradient(transparent 45%, rgba(20,17,43,.85)), url('assets/tracks/${mode}.jpg?v=${document.querySelector?.('meta[name="version"]')?.content ?? ''}')`;
    b.onclick = () => send({ t: 'pick', sport: 'karts', mode });
    trackBox.append(b);
  }
  controls.append(trackBox);

  const startRace = button('sitOutRace', 'Start race', () => send({ t: 'start' }), 'big');
  const startNow = button('sitOutStart', 'Start now', () => send({ t: 'start' }), 'big');
  const back = button('sitOutBack', 'Not yet', () => send({ t: 'notYet' }));
  const next = button('sitOutNext', 'Next', () => send({ t: 'next' }), 'big');
  const again = button('sitOutAgain', 'Play again', () => send({ t: 'next' }), 'big');
  const park = button('sitOutPark', 'Back to the park', () => send({ t: 'end' }), 'big');

  // While waiting: whom to follow, who wins, cheers, and a walk along the bottom of the big screen.
  const people = (id, label, onTap) => {
    const box = make('div', id), title = make('b', '', label), row = make('div', '', '', 'watch-row'); box.append(title, row); box.hidden = true;
    return { box, title, paint(seats, chosen, all = '', locked = false) {
      const key = JSON.stringify([seats, chosen, all, locked]); if (row.dataset.key === key) return; row.dataset.key = key;
      row.replaceChildren(...[...(all ? [{ seat: null, name: all }] : []), ...seats].map((p) => {
        const b = make('button', '', p.name); b.type = 'button'; b.setAttribute('aria-pressed', String(p.seat === chosen)); b.disabled = locked && p.seat !== chosen;
        if (/^#[0-9a-f]{3,8}$/i.test(p.color ?? '')) b.style.setProperty('--c', p.color);
        b.onclick = () => { if (!locked) onTap(p); }; return b;
      }));
    } };
  };
  const follow = people('watchWho', 'Watch', (p) => send({ t: 'watch', seat: p.seat, name: p.name }));
  const guess = people('watchGuess', 'Who will win?', (p) => send({ t: 'guess', seat: p.seat, name: p.name }));
  const cheer = make('div', 'watchCheer'); cheer.setAttribute('role', 'group'); cheer.setAttribute('aria-label', 'Cheer');
  for (const r of REACTIONS) { const b = make('button', '', r); b.type = 'button'; b.onclick = () => { send({ t: 'react', text: r }); for (const o of cheer.children) o.disabled = true; setTimeout(() => { for (const o of cheer.children) o.disabled = false; }, FAN.every); }; cheer.append(b); }
  const walk = make('div', 'watchWalk');
  for (const [text, label, x] of [['◀\uFE0E', 'Walk left', -1], ['Jump', 'Jump', 0], ['▶\uFE0E', 'Walk right', 1]]) {
    const b = make('button', '', text); b.type = 'button'; b.setAttribute('aria-label', label); walk.append(b);
    if (!x) { b.onpointerdown = () => send({ t: 'jump' }); continue; }
    b.onpointerdown = (e) => { b.setPointerCapture?.(e.pointerId); send({ t: 'move', x, y: 0 }); };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(type, () => send({ t: 'move', x: 0, y: 0 }));
  }
  let guessTimer = 0;
  function paintWatch(w, over) {
    for (const n of [cheer, walk]) n.hidden = !w;
    follow.box.hidden = !w?.canPick || over; guess.box.hidden = true; clearTimeout(guessTimer);
    if (!w) return;
    follow.paint(w.seats, w.pick, 'Everyone');
    const mine = w.guess, open = !mine && !over && w.left > 0 && w.seats.length > 1;
    guess.box.hidden = !open && !mine;
    guess.title.textContent = !mine ? 'Who will win?' : mine.right === null ? 'Your guess' : `${mine.right ? 'You guessed right!' : 'Not this time.'} ${w.points} right so far`;
    guess.paint(w.seats, mine ? mine.seat : -1, '', Boolean(mine));
    if (open) guessTimer = setTimeout(() => { guess.box.hidden = true; }, w.left * 1000);
  }
  panel.append(words, detail, follow.box, guess.box, cheer, walk, join, controls);
  $('menu').before(panel);

  join.onclick = () => send({ t: 'sitOut', on: false });

  const lobbyNote = make('p', 'sitOutLobby', '');
  lobbyNote.setAttribute('role', 'status');
  lobbyNote.hidden = true;
  const lobbyJoin = make('button', 'sitOutLobbyJoin', 'Join next game');
  lobbyJoin.type = 'button';
  lobbyJoin.hidden = true;
  lobbyJoin.onclick = () => send({ t: 'sitOut', on: false });
  $('ledBy').after(lobbyNote, lobbyJoin);

  return {
    update(nextState) { state = nextState; },
    paint(playing) {
      const on = Boolean(state?.sitOut);
      for (const b of [menuSwitch, settingsSwitch, leaderSwitch]) {
        b.setAttribute('aria-checked', String(on));
        b.classList.toggle('selected', on);
        b.lastElementChild.textContent = on ? 'On' : 'Off';
        b.disabled = !state;
      }
      const lobby = state?.phase === 'lobby';
      const briefing = Boolean(lobby && state?.sitOut && state?.starting);
      const show = Boolean(playing && state && ((!lobby && state.sitting) || briefing));
      panel.hidden = !show;

      const nobody = Boolean(state?.nobodyPlaying);
      const tour = state?.tour;
      const trophy = tour?.stage === 'trophy';
      const messages = [];
      if (nobody && !trophy) messages.push(NOBODY_PLAYING);
      else if (lobby && on) messages.push("You're sitting out. You stay in the room.");
      lobbyNote.textContent = messages.join(' ');
      lobbyNote.hidden = !lobby || !messages.length;
      lobbyJoin.hidden = !lobby || !on;

      if (!show) return;
      const sport = state.phase === 'sport' ? state.sport : null;
      const over = sport ? Boolean(sport.over) : state.phase === 'gameOver';
      words.textContent = state.sitOut
        ? (lobby ? "You're sitting out." : "You're watching")
        : over ? 'The game is over' : waitWords(sport?.wait)[0];
      paintWatch(lobby ? null : state.watch, over);
      let text = '';
      if (!state.sitOut) text = over ? 'You play in the next one.' : waitWords(sport?.wait)[1];
      else if (lobby) text = 'The others are getting ready.';
      else if (over) text = 'The game is over.';
      if (nobody && (over || lobby || sport?.choosing) && !trophy) text = NOBODY_PLAYING;
      detail.textContent = text;
      detail.hidden = !text;
      join.hidden = !state.sitOut;
      join.textContent = lobby ? 'Join the game' : 'Join next game';

      const leading = Boolean(state.leading);
      const choosing = Boolean(sport?.choosing);
      trackBox.hidden = !leading || !choosing;
      for (const b of trackBox.children) b.setAttribute('aria-pressed', String(b.dataset.mode === state.menu?.mode));
      startRace.hidden = !leading || !choosing;
      startRace.disabled = nobody;
      startNow.hidden = back.hidden = !leading || !lobby;
      startNow.disabled = nobody;
      next.hidden = !leading || Boolean(sport) || !['result', 'holeOver', 'gameOver'].includes(state.phase) || Boolean(state.replay);
      next.textContent = state.phase === 'gameOver' ? (tour ? 'Standings' : 'Play again') : state.phase === 'holeOver' ? 'Next hole' : 'Next';
      next.disabled = state.phase === 'gameOver' && !tour && nobody;
      again.hidden = !leading || !sport || !over || Boolean(tour);
      again.disabled = nobody;
      park.hidden = !leading || !over || (Boolean(tour) && !sport);
      park.textContent = tour ? 'Standings' : 'Back to the park';
    },
  };
}
