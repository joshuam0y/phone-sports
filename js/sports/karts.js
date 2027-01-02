// Kart racing: twelve karts, eight tracks, silly items. See docs/SPORTS.md.
import { createKarts, TEAMS, ITEMS, MODES, nth, TIMES, GARAGE, DRIFT, garageButtons } from './kart-core.js';
import { createKartScene } from './kart-scene.js';
import { createKartNear } from './kart-near.js';
import { playout } from '../playout.js';
import { createShell, tidy } from './shell.js';
import { createPoints, prixTracks, LEGS } from './kart-prix.js';
import { musicMood } from '../kart-music.js';

/** One line on the big screen while everybody waits for Go. */
const NOTE = { teams: 'Flamingos against Dolphins. Every place counts!', trial: 'Race the ghost of the best lap!', battle: 'Hit the others with items. Don’t lose your hearts!' };

export const SPORTS = [{ id: 'karts', name: 'Karts', controller: 'steer', minPlayers: 1, maxPlayers: 8, modes: MODES.map((m) => ({ ...m })) }];

export function createSport({ way = 'race', ...args }) {
  return way === 'prix' ? createPrix({ ...args, way }) : createRace({ ...args, way });
}

/** crew and note are for the races of a grand prix. */
function createRace({ mode, canvas, players, send = () => {}, toast = () => {}, sound, random = Math.random, watching = false, here = () => null, way = 'race', crew = null, note = NOTE[way], lead = () => 0 }) {
  const g = createKarts({ mode, players, random, way: way === 'prix' ? 'race' : way, crew }), { racers, track } = g, solo = g.players.length === 1, battle = g.way === 'battle', many = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const scene = createKartScene(canvas, { players: g.players, mode: g.mode, racers, way: g.way, note, next: crew ? note : '' });
  // Friends at other computers see their own kart there: this screen is only split for the people who sit at it.
  const view = { ...scene, get stage() { return scene.stage; }, render(f, dt) { const mine = here(), own = mine && f.view.filter((k) => mine.has(k)); scene.render(mine ? { ...f, view: own } : f, dt); } };
  const nearby = watching ? createKartNear({ g, lead }) : null; // the karts of people who stand here
  const tune = { over: 0 };
  const tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a), row = (n) => (n ? Math.floor(n) : 0);
  const person = (who) => row(who) < g.players.length && who !== null; // only what happens to people is heard, or it is one long din
  const shell = createShell({
    id: 'karts', g, view, watching, toast, sound, plain: ['t', 'left', 'k', 'ghosts'], lists: ['things'], whole: true, roll: { key: 'k', most: [6, 2, 6, 0.6] }, rows: { k: 24, ghosts: 5, things: 6, looks: 5, view: 0, own: 24 },
    near: (pid, msg) => nearby.tell(pid, msg, performance.now() - playout.lag + lead(pid) * 1000), ahead: (f, list, dt) => nearby.show(f, list, playout.time, dt),
    // 'good:Boost!' is a flash with words of its own
    send: (id, msg) => { const [kind, say] = msg.t === 'feel' ? String(msg.kind).split(':') : []; send(id, kind ? { ...msg, kind, ...(say && { say }) } : msg); },
    tick(f, dt) {
      if (!sound?.kartMusic) return;
      const on = f.ph !== 'over' || tune.over < 6;
      if (f.ph === 'over') tune.over += dt; else tune.over = 0;
      sound.kartMusic(on ? (battle ? 'candy' : g.mode) : null);
      const mood = musicMood(f, track.laps, tune);
      sound.kartMood?.(on ? mood.level : 0, mood.heat);
    },
    react(kind, text, who) {
      if (kind === 'count') tone(440, 0.22, { type: 'triangle', gain: 0.3 });
      if (kind === 'go') { tone(880, 0.6, { type: 'triangle', gain: 0.34 }); noise(0.7, 500, 0.3); }
      if (kind === 'last lap') { if (person(who)) [784, 784, 1047].forEach((f, i) => tone(f, 0.16, { type: 'triangle', gain: 0.2, delay: i * 0.13 })); }
      if (kind === 'over') [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, { type: 'triangle', gain: 0.2, delay: i * 0.1 }));
      if (!person(who)) return;
      if (kind === 'boost') { noise(0.5, 1500, 0.35); tone(220, 0.45, { type: 'sawtooth', to: 660, gain: 0.08 }); }
      if (kind === 'box') [660, 880, 1175].forEach((f, i) => tone(f, 0.09, { type: 'triangle', gain: 0.16, delay: i * 0.06 }));
      if (kind === 'use') { tone(500, 0.16, { type: 'triangle', to: 900, gain: 0.2 }); }
      if (kind === 'soda') noise(0.8, 2200, 0.4);
      if (kind === 'snack') tone(110, 0.5, { type: 'triangle', to: 220, gain: 0.35 });
      if (kind === 'scrape') { noise(0.3, 3200, 0.22); tone(180, 0.2, { type: 'sawtooth', to: 140, gain: 0.05 }); }
      if (kind === 'hit') { tone(620, 0.5, { type: 'triangle', to: 130, gain: 0.3 }); noise(0.18, 700, 0.6); }
      if (kind === 'bump') { tone(120, 0.1, { type: 'triangle', to: 60, gain: 0.35 }); noise(0.05, 600, 0.4); }
      if (kind === 'double') [620, 830, 1240].forEach((f, i) => tone(f, 0.16, { type: 'triangle', gain: 0.13, delay: i * 0.07 }));
      if (kind === 'flip') { tone(420, 0.22, { type: 'triangle', to: 900, gain: 0.16 }); }
      if (kind === 'hop' || kind === 'twist') tone(330, 0.12, { type: 'triangle', to: 560, gain: 0.14 });
      if (kind === 'land') { tone(100, 0.12, { type: 'triangle', to: 50, gain: 0.3 }); noise(0.07, 400, 0.4); }
      if (kind === 'shield') tone(700, 0.18, { to: 1400, gain: 0.14 });
      if (kind === 'ride') [784, 988, 1319, 988, 1319].forEach((f, i) => tone(f, 0.12, { type: 'triangle', gain: 0.16, delay: i * 0.08 }));
      if (kind === 'ducks' || kind === 'quack') for (const d of kind === 'ducks' ? [0, 0.12, 0.24] : [0]) tone(520, 0.1, { type: 'sawtooth', to: 330, gain: 0.09, delay: d });
      if (kind === 'gum') tone(180, 0.5, { type: 'triangle', to: 520, gain: 0.26 });
      if (kind === 'rod') { noise(0.35, 2600, 0.18); tone(300, 0.35, { type: 'triangle', to: 900, gain: 0.16 }); }
      if (kind === 'best') [784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.2, { type: 'triangle', gain: 0.18, delay: i * 0.09 }));
      if (kind === 'out') [523, 440, 349, 262].forEach((f, i) => tone(f, 0.2, { type: 'triangle', gain: 0.2, delay: i * 0.13 }));
      if (kind === 'pop') tone(1200, 0.18, { to: 300, gain: 0.14 });
      if (kind === 'lap') tone(988, 0.25, { type: 'triangle', gain: 0.18 });
      if (kind === 'finish') { [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.25, { type: 'triangle', gain: 0.2, delay: i * 0.09 })); sound?.cheer?.(0.8); }
    },
    hud: (f) => {
      const me = f.k[0] ?? [], ended = f.left >= 0 && f.ph === 'race' && !battle;
      return {
        title: track.name, info: battle ? '' : solo ? (f.ph === 'grid' ? `${track.laps} laps` : f.ph === 'race' && !me[16] ? g.show(f.t) : '') : `${track.laps} laps`,
        // Everybody's own pane shows lap, place and item already.
        scores: solo ? [] : g.players.map((p, i) => ({ name: p.name, color: p.color, text: nth(f.k[i]?.[15] ?? 1), active: false, off: !f.on[i] })),
        prompt: f.ph === 'garage' ? 'Make your kart on your phone' : f.ph === 'grid' ? 'Hold it sideways, like a steering wheel' : ended && f.left <= TIMES.LAST - 2 ? `Race ends in ${Math.ceil(f.left)}` : '',
      };
    },
    phoneState(p0) {
      const k = g.karts[g.slotOf(p0.id)], ready = g.charged(k), big = ready && k.charge > DRIFT.lots, hand = !g.players[g.slotOf(p0.id)].driftAuto, jump = k.air && !k.hop && !k.twist, drift = { id: 'drift', label: big && hand ? 'Big boost!' : ready ? 'Boost!' : jump ? 'Trick!' : 'Drift' };
      if (battle && g.phase === 'race') return { yourTurn: true, detect: 'steer', status: k.out ? 'Tiny kart' : many(k.hearts, 'heart'),
        prompt: k.gum > 0 ? 'Stuck in gum…' : k.item ? 'Tap Use to throw it!' : k.out ? 'You can still throw things!' : 'Drive into a box', buttons: [drift, { id: 'flip' }, ...(k.item ? [{ id: 'item', label: ITEMS[k.item].name, pic: k.item }] : [])] };
      if (k.done && g.way === 'trial') return { detect: 'steer', prompt: 'Nice driving!', status: 'All laps done' };
      if (k.done) return { detect: 'steer', prompt: `You came ${nth(k.place)}!`, status: k.team ? `Team ${TEAMS[k.team].name}` : nth(k.place) };
      if (g.phase === 'garage') {
        const p = g.players[g.slotOf(p0.id)], left = Math.max(0, Math.ceil(GARAGE - g.time)), waiting = g.players.filter((q) => !q.ready && q.connected !== false).length;
        return { yourTurn: true, detect: 'steer', garage: { look: { ...p.look }, driftAuto: p.driftAuto, ready: p.ready, left, taken: g.taken(p0.id), level: g.level }, prompt: p.ready ? `Waiting for ${waiting} more…` : 'Pick your kart, then tap Done', status: `Starts in ${left}`, buttons: garageButtons() };
      }
      if (g.phase === 'grid') return { yourTurn: true, detect: 'steer', stroke: 'lineup', prompt: 'Hold it sideways. Ready…', status: battle ? many(k.hearts, 'heart') : k.team ? `Team ${TEAMS[k.team].name}` : `${track.laps} laps`, buttons: [drift, { id: 'flip' }, ...(g.way === 'trial' ? [{ id: 'noitem' }] : [])] };
      return { yourTurn: true, detect: 'steer', status: g.way === 'trial' ? `Lap ${k.lap} of ${track.laps}` : `${nth(k.place)} · lap ${k.lap} of ${track.laps}`, prompt: k.ride > 0 ? 'The flamingo is driving!' : k.gum > 0 ? 'Stuck in gum…' : k.air && !k.hop && !k.flip ? 'Flick it toward you: flip!' : k.air && !k.hop && !k.twist ? 'Tap Trick: double!' : ready ? (hand && !big ? 'Keep turning: bigger boost…' : 'Now steer straight!') : k.drift ? 'Keep turning…' : !k.slid && k.lap === 1 && g.clock > 7 ? 'Next turn: tap Drift' : k.item ? `Tap Use: ${ITEMS[k.item].name}` : k.lap === track.laps ? 'Last lap!' : '', buttons: [drift, { id: 'flip' }, ...(g.way === 'trial' ? [{ id: 'noitem' }] : []), ...(k.item ? [{ id: 'item', label: ITEMS[k.item].name, pic: k.item }] : [])] };
    },
  });
  const dispose = shell.dispose;
  return { ...shell, dispose: () => { sound?.kartMusic?.(null); dispose(); } };
}

// ---------- grand prix ----------
const SHOW = 9, LEAST = 2.5; // seconds the table of points stays, and before a phone may skip it
/** Four races one after the other. Every race is a sport of its own on a canvas of its own; this holds them together. */
function createPrix(args) {
  const { watching, send = () => {} } = args, tracks = prixTracks(args.mode, args.tracks), name = (n) => MODES.find((m) => m.id === tracks[n]).name, board = createBoard(args.canvas);
  let leg = 0, canvas = args.canvas, race = null, points = null, left = -1, final = null, crew = null, table = null;
  const note = (n) => `Race ${n + 1} of ${LEGS}: ${name(n)}`, people = () => race.debug.players;
  function open(n) {
    const before = race?.debug.players;
    if (race) {
      crew = race.debug.crew(); race.dispose();
      const next = canvas.cloneNode(false), old = canvas; old.after(next); canvas = next; old.remove();
      try { old.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* it had none */ } // a page may only have a few of them
    }
    leg = n; left = -1;
    const players = before ? args.players.map((p, i) => ({ ...p, connected: before[i].connected, handed: before[i].left ? 'left' : 'right', tally: before[i].tally })) : args.players;
    race = createRace({ ...args, mode: tracks[n], canvas, players, send, crew, note: note(n) });
    points ??= createPoints(race.debug.racers);
  }
  open(0);
  const showing = () => left >= 0 && !final, paint = () => board.show(table && !final ? table : null, leg, leg + 1 < LEGS ? name(leg + 1) : '');
  return {
    get view() { return race.view; }, get debug() { return race.debug; },
    update(dt) {
      race.update(dt);
      if (watching || final) return;
      if (left < 0) {
        if (!race.result()) return;
        points.add(race.debug.standing);
        if (leg === LEGS - 1) { final = points.result(people().map((p) => p.id)); return; }
        left = SHOW; table = points.table(); paint(); return;
      }
      left -= dt; if (left <= 0) { open(leg + 1); table = null; paint(); }
    },
    input(pid, msg, lag) { if (watching) return; if (showing()) { if (msg?.t === 'button' && msg.id === 'next' && left < SHOW - LEAST) left = 0; return; } race.input(pid, msg, lag); },
    ...(watching && { near: (pid, msg) => race.near(pid, msg) }), setLate: (...late) => race.setLate(...late),
    setConnected: (pid, on) => race.setConnected(pid, on), setHanded: (pid, handed) => race.setHanded(pid, handed),
    hud: () => race.hud(),
    phoneState(pid) {
      if (final || !showing()) return race.phoneState(pid);
      const i = race.debug.slotOf(pid); if (i < 0) return race.phoneState(pid);
      return { yourTurn: true, detect: null, prompt: `You have ${points.of(i)} points. You’re ${nth(points.place(i))}.`, status: `Next: ${name(leg + 1)}`, handed: people()[i].left ? 'left' : 'right', buttons: left < SHOW - LEAST ? [{ id: 'next', label: 'Next race' }] : [] };
    },
    result: () => (watching ? race.result() : final), stats: () => race.stats(),
    snapshot: () => ({ ...race.snapshot(), res: final, prix: { leg, table } }),
    applySnapshot(raw) {
      if (!watching || !raw) return;
      const p = tidy(raw.prix) ?? {}, n = Number.isInteger(p.leg) ? Math.max(0, Math.min(LEGS - 1, p.leg)) : 0;
      if (n !== leg) open(n);
      const rows = Array.isArray(p.table) ? p.table.filter((r) => Array.isArray(r) && typeof r[0] === 'string' && typeof r[1] === 'number').slice(0, 12) : null;
      if (JSON.stringify(rows) !== JSON.stringify(table)) { table = rows; paint(); }
      race.applySnapshot(raw);
    },
    resize: () => race.resize(), dispose() { board.dispose(); race.dispose(); canvas.remove(); },
  };
}
/** The table of points between two races. */
function createBoard(canvas) {
  const box = document.createElement('div'), el = (tag, text, css) => { const e = document.createElement(tag); e.textContent = text; e.style.cssText = css; return e; };
  box.style.cssText = 'position:fixed;inset:0;z-index:7;display:none;place-items:center;align-content:center;gap:2vh;color:#4a2a5c;background:linear-gradient(#ffd3e2ee,#c9f4f0ee);font-weight:800;text-align:center'; canvas.after(box);
  return {
    show(rows, leg, next) {
      box.style.display = rows ? 'grid' : 'none'; if (!rows) return;
      const list = el('div', '', 'display:grid;gap:.7vh;width:min(720px,86vw)'), many = rows.length;
      rows.forEach(([name, sum, gain, person, color], i) => {
        const row = el('div', '', `display:grid;grid-template-columns:2em 1.2em 1fr auto 3.4em;align-items:center;gap:.5em;padding:.1em .9em;border-radius:99px;font-size:clamp(15px,${many > 8 ? 3.1 : 4}vh,40px);text-align:left;background:${person ? '#ffffff' : '#ffffff80'};${person ? 'box-shadow:0 0 0 4px #ff7fb2' : ''}`);
        const dot = el('i', '', 'width:.8em;height:.8em;border-radius:50%;box-shadow:0 0 0 2px #fff'); dot.style.background = color;
        row.append(el('span', `${i + 1}`, ''), dot, el('span', String(name).slice(0, 14), ''), el('span', `+${gain}`, 'color:#0f8f8c'), el('span', `${sum}`, 'text-align:right')); list.append(row);
      });
      box.replaceChildren(el('div', `After race ${leg + 1} of ${LEGS}`, 'font-size:clamp(26px,6.4vh,70px)'), list, el('div', `Next: ${next}`, 'font-size:clamp(20px,4.4vh,48px)'));
    },
    dispose() { box.remove(); },
  };
}
