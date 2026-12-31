// Martial Arts: everybody in the dojo at once, one move after the other, just as the master shows it. A ring closes; punch, chop, kick or
// block as it closes. At the end of a round a stack of boards. Pure, no DOM. Whoever is far away is judged by when they moved, not by when it arrived.
import { clamp, createMatch, num, round } from './match.js';
import { add, got, most, tallies } from '../tally.js';

export const MODES = [{ id: 'belts', name: 'Belt test' }, { id: 'last', name: 'Last one standing' }];
/** The moves. The phone tells a straight punch, a swing across and a swing up apart; on the screen the swing up is a kick. */
export const MOVES = ['', 'punch', 'chop', 'kick', 'block'], FROM = { jab: 1, hook: 2, upper: 3 };
export const BELTS = [{ name: 'White belt', color: '#fff6ec', gap: 2.1, n: 8, kinds: [1, 1, 2] }, { name: 'Pink belt', color: '#ff86b4', gap: 1.75, n: 10, kinds: [1, 2, 3, 4] }, { name: 'Black belt', color: '#2b1b4d', gap: 1.4, n: 12, kinds: [1, 2, 3, 4] }];
export const TIMES = { INTRO: 3, NAME: 2.2, LEAD: 1.7, READY: 3.2, SMASH: 2.2, SHOW: 2.6, REST: 1.2 }; // LEAD: how long a ring closes. READY: three, two, one before the boards. SMASH: the time to hit them
export const WINDOW = { great: 0.17, good: 0.42, shift: 0.05 }, HEARTS = 3, BOARDS = 8, FIELD = 4; // seconds round the right moment; shift: a hand is always a bit behind the eye
export const POINTS = { great: 100, good: 60, other: 30, board: 40, streak: 10 };
export const WORDS = ['', 'Great!', 'Good!', 'Other move', 'Missed'];
export const STRIKE = { hit: 0.14, end: 0.5 };
const NAMES = ['Mochi', 'Sunny', 'Bamboo', 'Pepper', 'Ziggy', 'Coco'], COLORS = ['#22b8c4', '#ffb46a', '#8a63d8', '#36c9a2'];
/** What a row of the frame says about somebody. */
export const K = { who: 1, points: 2, streak: 3, hearts: 4, move: 5, at: 6, guard: 7, said: 8, ago: 9, boards: 10, smash: 11, gain: 12 };

export function createKarate({ mode, players, random = Math.random }) {
  const g = createMatch({ mode: mode === 'last' ? 'last' : 'belts', players, random }, () => ({ guarding: false, still: -9 })), last = g.mode === 'last', solo = g.players.length === 1;
  const count = Math.max(FIELD, g.players.length), spare = COLORS.filter((c) => !g.players.some((p) => p.color === c));
  g.people = Array.from({ length: count }, (_, i) => { const p = g.players[i], n = i - g.players.length; return { i, who: p ? i : -1, get name() { return p ? p.name : NAMES[n % NAMES.length]; }, color: p ? p.color : spare[n % spare.length], points: 0, streak: 0, hearts: last ? HEARTS : 0, move: 0, at: 0, guard: false, said: 0, ago: 9, gain: 0, boards: -1, smash: 0, fell: 0, skill: 0.55 + random() * 0.38, plan: null }; });
  g.belt = 0; g.notes = []; g.sent = 0; g.left = -1; g.beat = -1; let next = 0, id = 0, made = 0, before = 0, seen = [];
  const human = (f) => f.who >= 0 && g.here(g.players[f.who]), alive = (f) => !last || f.hearts > 0;
  const feel = (f, kind, say) => { if (f.who >= 0) g.event('feel', say ? `${kind}|${say}` : kind, g.players[f.who].id); };
  const pace = () => (last ? Math.max(1.05, 2 - made * 0.03) : BELTS[g.belt].gap);
  const start = () => { g.notes = []; made = last ? made : 0; before = 0; next = g.clock + TIMES.LEAD + 0.3; g.go('play'); g.event('go'); };
  g.event('belt', last ? 'Three hearts each' : BELTS[0].name);

  /** The next move, never twice the same more than once; a block needs a calm hand, so it gets some more time. */
  function another() {
    const kinds = last ? (made < 4 ? [1, 2] : [1, 2, 3, 4]) : BELTS[g.belt].kinds; let kind = kinds[Math.floor(random() * kinds.length)];
    if (seen[0] === kind && (seen[1] === kind || kind === 4)) { const others = kinds.filter((k) => k !== kind); kind = others[Math.floor(random() * others.length)]; }
    seen = [kind, seen[0]];
    if (kind === 4) next += 0.45;
    g.notes.push({ id: ++id, at: next, kind, done: {} }); made++; next += pace();
    for (const f of g.people) if (f.who < 0 || !human(f)) f.plan = null;
  }
  function judge(f, note, grade, way = 0) { // grade: 1 great, 2 good, 3 another move in time, 4 missed
    note.done[f.i] = grade; f.said = grade; f.ago = 0; const p = g.players[f.who];
    if (grade <= 2) { f.streak++; f.gain = (grade === 1 ? POINTS.great : POINTS.good) + Math.min(5, f.streak - 1) * POINTS.streak; add(p, 'clean'); if (grade === 1) add(p, 'great'); if (note.kind === 4) add(p, 'blocks'); most(p, 'row', f.streak); feel(f, grade === 1 ? 'hit' : 'good', WORDS[grade]); }
    else { f.streak = 0; f.gain = grade === 3 ? POINTS.other : 0; if (grade === 4) add(p, 'missed'); feel(f, grade === 3 ? 'miss' : 'bad', grade === 3 ? `That was a ${MOVES[way]}` : 'Missed'); if (last && (grade === 4 || made > 12)) { f.hearts--; g.event('heart', '', f.i); if (f.hearts <= 0) { f.fell = g.clock; g.event('out', `${f.name} is out`, f.i); } } }
    f.points += f.gain; g.event(['', 'great', 'good', 'other', 'miss'][grade], '', f.i);
  }
  const open = (f, t) => g.notes.filter((n) => !n.done[f.i] && Math.abs(t - n.at - WINDOW.shift) <= WINDOW.good).sort((a, b) => Math.abs(t - a.at) - Math.abs(t - b.at))[0];
  function strike(f, move, power, lag) {
    f.move = move; f.at = Math.min(lag, STRIKE.hit * 0.77); f.guard = false; g.event('swing', '', f.i); add(g.players[f.who], 'thrown');
    if (g.phase === 'smash') { if (f.boards < 0) { f.smash = 0.0001; f.boards = clamp(Math.round(1 + clamp(power, 0, 1) * (BOARDS - 1)), 1, BOARDS); f.gain = f.boards * POINTS.board; f.points += f.gain; add(g.players[f.who], 'boards', f.boards); most(g.players[f.who], 'most', f.boards); g.event('crack', '', f.i); feel(f, 'hit', f.boards === 1 ? '1 board!' : `${f.boards} boards!`); } return true; }
    const t = g.clock - lag, note = g.phase === 'play' && alive(f) ? open(f, t) : null; if (!note) return true;
    if (note.kind === 4) return true; // hitting instead of blocking: the block itself is judged when it is over
    judge(f, note, note.kind !== move ? 3 : Math.abs(t - note.at - WINDOW.shift) <= WINDOW.great ? 1 : 2, move); return true;
  }
  g.input = (id0, msg, lag = 0) => {
    const i = g.players.findIndex((p) => p.id === id0), p = g.players[i], f = g.people[i]; if (!p || !msg) return false; lag = clamp(num(lag, 0), 0, 0.6);
    if (msg.t === 'guard') { p.guarding = msg.on === true; if (p.guarding) p.still = g.clock - lag; else p.moved = g.clock - lag; return true; }
    if (msg.t !== 'box' || !Object.hasOwn(FROM, msg.punch) || !['play', 'smash', 'ready'].includes(g.phase)) return false;
    if (f.move && f.at < STRIKE.end - 0.2) return false;
    return strike(f, FROM[msg.punch], num(msg.power, 0.5), lag);
  };
  /** Students of the computer, and people whose phone is gone: mostly right, never perfect. */
  function bot(f) {
    const note = g.notes.find((n) => !n.done[f.i]); if (!note) return; f.plan ??= {};
    const plan = f.plan[note.id] ??= { when: note.at + (random() + random() - 1) * 0.42, skip: random() > f.skill + 0.16, wrong: random() > f.skill + 0.2 };
    if (g.clock < plan.when || plan.skip) return;
    if (note.kind === 4) { f.guard = !plan.wrong; if (g.clock > note.at) judge(f, note, plan.wrong ? 4 : Math.abs(plan.when - note.at) < 0.2 ? 1 : 2); }
    else if (!f.move || f.at > 0.3) strike(f, plan.wrong ? note.kind % 3 + 1 : note.kind, 0.5, 0);
  }
  const wait = (f) => WINDOW.good + WINDOW.shift + (human(f) ? clamp(num(g.players[f.who].far, 0), 0, 0.6) + 0.06 : 0);
  function play() {
    while (g.notes.filter((n) => n.at > g.clock).length < 2 && (last || made < BELTS[g.belt].n)) another();
    for (const f of g.people) {
      if (!alive(f)) continue; if (!human(f)) bot(f);
      for (const n of g.notes) { if (n.done[f.i]) continue; const p = g.players[f.who], late = human(f) ? wait(f) - WINDOW.good - WINDOW.shift : 0;
        if (n.kind === 4 && human(f) && g.clock > n.at + 0.12 + late) { const held = p.guarding ? p.still : p.moved > n.at - 0.1 ? p.still : 99; if (held < n.at + 0.34) { judge(f, n, held < n.at + 0.05 ? 1 : 2); continue; } }
        if (g.clock > n.at + wait(f)) judge(f, n, 4); }
    }
    for (const n of g.notes) if (!n.told && g.clock >= n.at) { n.told = true; g.beat = n.kind; g.event('master'); }
    g.notes = g.notes.filter((n) => g.clock < n.at + 1.4);
    if (last) { const up = g.people.filter(alive), folk = up.filter((f) => f.who >= 0); if (up.length <= 1 || !folk.length || g.clock > 150) { g.go('rest'); g.done = true; } return; }
    if (made >= BELTS[g.belt].n && g.notes.every((n) => g.people.every((f) => n.done[f.i]))) { g.go('ready'); before = 0; for (const f of g.people) { f.boards = -1; f.smash = 0; f.move = 0; f.plan = null; } g.event('boards', 'Break the boards!'); }
  }
  g.update = (dt) => {
    dt = g.tick(dt); if (g.phase === 'over') return;
    for (const f of g.people) { f.ago += dt; if (f.smash) f.smash += dt; if (f.move) { f.at += dt; if (f.at >= STRIKE.end) f.move = 0; } if (human(f)) f.guard = g.players[f.who].guarding && !f.move; else if (f.guard && f.ago > 0.4 && f.ago < 1) f.guard = false; }
    if (g.phase === 'intro' && g.time >= TIMES.INTRO) start();
    else if (g.phase === 'name' && g.time >= TIMES.NAME) start();
    else if (g.phase === 'play') play();
    else if (g.phase === 'ready') { const n = Math.ceil(TIMES.READY - g.time); if (n !== before && n <= 3 && n > 0) { before = n; g.event('count', '', n); } if (g.time >= TIMES.READY) { g.go('smash'); g.event('now', 'Now!'); } }
    else if (g.phase === 'smash') { for (const f of g.people) if (!human(f) && f.boards < 0 && g.time > 0.25 + f.i * 0.07) strike(f, 2, 0.25 + f.skill * random(), 0); if (g.time >= TIMES.SMASH || g.people.every((f) => f.boards >= 0) && g.time > 0.6) { for (const f of g.people) f.boards = Math.max(0, f.boards); g.go('show'); } }
    else if (g.phase === 'show' && g.time >= TIMES.SHOW) { if (++g.belt >= BELTS.length) { g.belt = BELTS.length - 1; end(); } else { for (const f of g.people) { f.boards = -1; f.smash = 0; f.streak = 0; } g.event('belt', BELTS[g.belt].name); g.go('name'); } }
    else if (g.phase === 'rest' && g.time >= TIMES.REST) end();
  };
  function end() { g.go('over'); g.event('over', solo ? '' : g.result().title); }
  g.standing = () => [...g.people].sort((a, b) => (last ? b.hearts - a.hearts || b.fell - a.fell : 0) || b.points - a.points || a.i - b.i);
  const words = (f) => (last ? `${f.hearts > 0 ? 'Still standing' : `Out after ${Math.round(f.fell)} s`}, ` : '') + `${f.points} points`; // the last ones standing are not always those with the most points
  g.result = () => {
    if (g.phase !== 'over') return null; const rows = g.standing(), top = rows[0], me = g.people[0], tie = !last && rows[1]?.points === top.points;
    return { headline: true, title: solo ? (last ? (top === me ? 'Last one standing!' : `${me.points} points!`) : `${me.points} points!`) : tie ? 'It’s a tie!' : `${top.name} wins!`,
      rows: rows.map((f) => ({ name: f.name, text: words(f), winner: f === top || (tie && f.points === top.points), cpu: f.who < 0, color: f.color })) };
  };
  g.soloScore = () => g.people[0].points;
  g.stats = () => tallies(g.players, [['Great', (p) => String(got(p, 'great'))], ['On time', (p) => String(got(p, 'clean'))], ['Best streak', 'row'], ['Blocks', 'blocks'], ['Boards', 'boards'], ['Most at once', 'most'], ['Missed', (p) => String(got(p, 'missed'))]]);
  g.frame = () => ({ ...g.common(), belt: g.belt, clock: round(g.clock), beat: g.beat, notes: g.notes.map((n) => [n.id, round(n.at), n.kind]),
    f: g.people.map((f) => [f.i, f.who, f.points, f.streak, f.hearts, f.move, round(f.at), f.guard ? 1 : 0, f.said, round(Math.min(9, f.ago)), f.boards, round(f.smash), f.gain]) });
  return g;
}
