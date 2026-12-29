// A small knockout cup for 3 to 8 people in sports for two: who meets whom, byes, the final, a place for everybody.
// Pure: no DOM, no three.js. People are slot numbers (0..n-1).
import { createWaiting, waitingButtons } from './waiting.js';

const SEEDS = { 4: [0, 3, 1, 2], 8: [0, 7, 3, 4, 1, 6, 2, 5] };
const mixed = (n, random) => { const a = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/**
 * matches: [{name, round, a, b, winner, score:[a, b], walk}] in playing order. a and b are {seed}, {win: i} or {lose: i}.
 * With 3 the loser of the first match gets a second chance; with 4 there is a match for third place; from 5 the first
 * round has byes. order: which slot has which seed.
 */
export function createBracket(n, random = Math.random, order = mixed(n, random)) {
  const m = [], add = (name, round, a, b) => m.push({ name, round, a, b, winner: -1, score: [0, 0], walk: false }) - 1;
  const seed = (i) => ({ seed: i }), win = (i) => ({ win: i }), lose = (i) => ({ lose: i });
  if (n === 2) add('Final', 0, seed(0), seed(1));
  else if (n === 3) { const a = add('First match', 0, seed(0), seed(1)), b = add('Second chance', 1, lose(a), seed(2)); add('Final', 2, win(a), win(b)); }
  else {
    let line = SEEDS[n > 4 ? 8 : 4].map((i) => (i < n ? seed(i) : null));
    for (let round = 0; line.length > 1; round++) {
      const next = [], name = line.length === 2 ? 'Final' : line.length === 4 ? 'Semi-final' : 'First round';
      if (n === 4 && line.length === 2) add('For 3rd place', round, lose(0), lose(1));
      for (let i = 0; i < line.length; i += 2) next.push(line[i] && line[i + 1] ? win(add(name, round, line[i], line[i + 1])) : line[i] ?? line[i + 1]);
      line = next;
    }
  }
  return { n, order, matches: m };
}
/** The slot in one place of the bracket, -1 while it is not known. */
export function who(br, side) {
  if (side.seed !== undefined) return br.order[side.seed];
  const m = br.matches[side.win ?? side.lose];
  if (m.winner < 0) return -1;
  return side.win !== undefined ? m.winner : who(br, m.a) === m.winner ? who(br, m.b) : who(br, m.a);
}
export const pairOf = (br, i) => [who(br, br.matches[i].a), who(br, br.matches[i].b)];
export const nextMatch = (br) => br.matches.findIndex((m) => m.winner < 0);
/** May this slot still play in match i? */
function mayPlay(br, i, s) {
  const reach = (side) => {
    const now = who(br, side), m = br.matches[side.win ?? side.lose];
    return now >= 0 ? now === s : reach(m.a) || reach(m.b);
  };
  return br.matches[i].winner < 0 && (reach(br.matches[i].a) || reach(br.matches[i].b));
}

/** Everybody from first to last: [{slot, place}]. Out in the same round: more right guesses first, then the closer match. */
export function placesOf(br, bonus = []) {
  const last = new Map();
  br.matches.forEach((m, i) => { for (const s of pairOf(br, i)) if (s >= 0) last.set(s, i); });
  const list = br.order.map((slot) => {
    const i = last.get(slot) ?? -1, m = br.matches[i], sum = m ? m.score[0] + m.score[1] : 0, third = m?.name === 'For 3rd place';
    return {
      slot, first: Number(m?.winner === slot && !third), depth: !m ? -9 : third ? (m.winner === slot ? 1.5 : 1) - 1 : m.round,
      bonus: bonus[slot] ?? 0, close: sum && !m.walk ? m.score[who(br, m.a) === slot ? 0 : 1] / sum : -1,
    };
  });
  const by = (a, b) => b.first - a.first || b.depth - a.depth || b.bonus - a.bonus || b.close - a.close;
  list.sort((a, b) => by(a, b) || a.slot - b.slot);
  return list.map((p) => ({ slot: p.slot, place: 1 + list.filter((q) => by(q, p) < 0).length }));
}
export const nth = (i) => `${i}${(i % 100 > 10 && i % 100 < 14) || i % 10 > 3 ? 'th' : ['th', 'st', 'nd', 'rd'][i % 10]}`;

export const SHOW = { first: 8, next: 7, walk: 3 }; // seconds the bracket is on the big screen
const QUICK = 5;  // enough when everybody who waits has guessed
const HOPE = 6;   // seconds more for somebody whose phone is away when the match should start
const GONE = 8;   // seconds away in the middle of a match, then the other one goes through
const CALM = 0.6; // no buttons just after a match: the last swing may still touch the screen
const BLINK = 3;  // a phone that is away for less than this counts as here

/**
 * The flow of a cup. The sport calls tick(dt) all the time and plays pair() after 'start'; it calls finish(side, score)
 * at the end of a match. tick also answers 'forfeit' (call finish(ahead(score), score, true)) and 'walkover' (already
 * dealt with). phase: 'show' | 'play' | 'done'. players: [{name, color, connected}]. news: [slot, right?] of guesses, for the phones.
 */
export function createCup({ players, random = Math.random }) {
  const n = players.length, br = createBracket(n, random), wait = createWaiting({ n, random });
  const c = { n, players, bracket: br, waiting: wait, index: 0, phase: 'show', t: 0, show: SHOW.first, missing: -1, left: 0, news: [] };
  const on = players.map((p) => p.connected !== false), away = on.map((yes) => (yes ? 0 : 99));
  const here = (s) => on[s] || away[s] < BLINK;
  c.pair = () => pairOf(br, c.index);
  c.match = () => br.matches[c.index];
  c.playing = (s) => c.phase !== 'done' && c.pair().includes(s);
  c.isOn = (s) => on[s];
  c.setHere = (s, yes) => { if (s in on && on[s] !== Boolean(yes)) { on[s] = Boolean(yes); away[s] = 0; } };
  /** The side that goes through when a match cannot go on. */
  c.ahead = (score = [0, 0]) => { const [a, b] = c.pair(); return on[a] !== on[b] ? (on[a] ? 0 : 1) : score[1] > score[0] ? 1 : 0; };
  c.finish = (side, score = [0, 0], walk = false) => {
    if (c.phase === 'done') return;
    const m = c.match(), played = c.phase === 'play';
    m.winner = c.pair()[side]; m.score = score.map((v) => Math.max(0, Math.round(v) || 0)); m.walk = walk;
    if (played) c.news.push(...wait.settle(m.winner)); else wait.forget();
    const next = nextMatch(br);
    c.t = 0; c.missing = -1; c.show = walk && !played ? SHOW.walk : SHOW.next;
    if (next < 0) c.phase = 'done'; else { c.index = next; c.phase = 'show'; }
  };
  c.tick = (dt) => {
    wait.tick(dt); c.t += dt; c.missing = -1;
    on.forEach((yes, i) => { away[i] = yes ? 0 : away[i] + dt; });
    if (c.phase === 'done') return null;
    const pair = c.pair(), gone = pair.filter((s) => !here(s)).sort((a, b) => away[b] - away[a])[0];
    if (c.phase === 'show') {
      if (allGuessed()) c.show = Math.min(c.show, c.t);
      if (c.t < c.show) return null;
      if (gone === undefined) { c.phase = 'play'; c.t = 0; return 'start'; }
      c.missing = gone; c.left = c.show + HOPE - c.t;
      if (c.left > 0 && away[gone] < 20 && on.some(Boolean)) return null;
      c.finish(c.ahead(), [0, 0], true);
      return 'walkover';
    }
    if (gone !== undefined) { c.missing = gone; c.left = GONE - away[gone]; if (c.left <= 0) return 'forfeit'; }
    return null;
  };
  const allGuessed = () => c.t >= QUICK && on.every((yes, s) => !yes || c.playing(s) || wait.guess[s] >= 0);
  c.guessing = () => c.phase === 'show';
  c.buttons = (s) => (c.phase === 'done' || c.playing(s) || (c.phase === 'show' && c.t < CALM) ? []
    : waitingButtons(c.guessing() && wait.guess[s] < 0 ? c.pair().map((q) => [q, players[q].name, players[q].color]) : null));
  /** A button on the phone of somebody who waits. */
  c.input = (s, id) => {
    if (!c.buttons(s).some((b) => b.id === id)) return false;
    return id.startsWith('guess:') ? wait.pick(s, Number(id.slice(6))) : wait.act(s, id);
  };
  /** What the phone of somebody says who is not in the middle of a match: {prompt, status}. */
  c.words = (s) => {
    const [a, b] = c.pair(), bonus = wait.bonus[s], g = wait.guess[s], me = c.playing(s);
    const next = br.matches.findIndex((m, i) => i > c.index && mayPlay(br, i, s));
    // The place itself is only certain at the end: others still have to play, and guesses count.
    const lost = br.matches.findLast((m, i) => m.winner >= 0 && pairOf(br, i).includes(s));
    const place = me || next >= 0 ? '' : lost?.name === 'For 3rd place' ? `You are ${lost.winner === s ? '3rd' : '4th'}` : n === 3 ? 'You are 3rd' : `Out in the ${lost?.name.toLowerCase()}${n > 4 ? '. Good guesses lift you up!' : ''}`;
    return {
      prompt: me ? `You play ${players[a === s ? b : a].name} next. Get ready!` : c.guessing() && g < 0 ? 'Who will win?' : g >= 0 ? `Go ${players[g].name}!` : `${players[a].name} v ${players[b].name}`,
      status: me ? c.match().name : [place || (next === c.index + 1 ? 'You may be next' : 'You play later'), bonus ? guesses(bonus) : ''].filter(Boolean).join(' · '),
    };
  };
  c.result = () => {
    if (c.phase !== 'done') return null;
    const list = placesOf(br, wait.bonus), groups = [];
    for (const p of list) (groups[p.place] ??= []).push(p.slot);
    return {
      title: `${players[list[0].slot].name} wins the cup!`,
      rows: list.map((p) => ({ name: players[p.slot].name, text: nth(p.place) + (wait.bonus[p.slot] ? ` · ${guesses(wait.bonus[p.slot])}` : ''), winner: p.place === 1 })),
      groups: groups.filter(Boolean), // the slots by place
    };
  };
  c.frame = () => ({ ph: c.phase, t: Math.round(c.t * 100) / 100, show: c.show, i: c.index, out: c.missing, left: Math.ceil(c.left), o: [...br.order], m: br.matches.map((m) => [m.winner, ...m.score, m.walk ? 1 : 0]), w: wait.frame() });
  /** On a watching screen, from another computer. False, and nothing changes, when it makes no sense. */
  c.apply = (raw) => {
    if (!raw || !['show', 'play', 'done'].includes(raw.ph) || !Array.isArray(raw.o) || raw.o.length !== n || new Set(raw.o).size !== n || !raw.o.every((s) => Number.isInteger(s) && s >= 0 && s < n)
      || !Array.isArray(raw.m) || raw.m.length !== br.matches.length || !br.matches[raw.i]) return false;
    const next = createBracket(n, random, [...raw.o]);
    for (const [i, m] of next.matches.entries()) {
      const [w, a, b, walk] = Array.isArray(raw.m[i]) ? raw.m[i] : [];
      if (!(w >= 0)) continue;
      if (!pairOf(next, i).includes(w)) return false;
      Object.assign(m, { winner: w, score: [Number(a) || 0, Number(b) || 0], walk: walk === 1 });
    }
    if (pairOf(next, raw.i).some((s) => s < 0)) return false;
    Object.assign(br, next);
    const n0 = (v, d) => (Number.isFinite(v) ? v : d);
    c.index = raw.i; c.phase = raw.ph; c.t = n0(raw.t, 0); c.show = n0(raw.show, SHOW.next); c.left = n0(raw.left, 0); c.missing = c.pair().includes(raw.out) ? raw.out : -1;
    wait.apply(raw.w);
    return true;
  };
  return c;
}
const guesses = (k) => `${k} right guess${k > 1 ? 'es' : ''}`;
