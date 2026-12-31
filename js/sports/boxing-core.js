// Boxing: three short rounds against the computer, or against each other (pure, no DOM). Cartoon rules: a knocked-down
// boxer sees stars while the count goes to ten; swinging or shaking the phone gets them up. Ten, or a third knock-down, is a
// knockout and wins the round at once. Otherwise the round runs its full time and points decide.
import { clamp, createMatch, num, round } from './match.js';
import { add, tallies } from '../tally.js';
import { createCup } from '../bracket.js';

export const MODES = [{ id: 'computer', name: 'Against the computer' }, { id: 'versus', name: 'Against each other' }];
export const PUNCH = { // seconds until it lands, until the glove is back, points of health
  jab: { hit: 0.13, end: 0.36, hurt: 5, tire: 0.07 },
  hook: { hit: 0.2, end: 0.5, hurt: 8, tire: 0.12 },
  upper: { hit: 0.24, end: 0.62, hurt: 10, tire: 0.15 },
};
/** How far into a punch it may start, for the way it has travelled: always a moment before it lands. */
export const landsIn = (kind) => PUNCH[kind].hit * 0.77;
export const KINDS = ['', 'jab', 'hook', 'upper'];
export const RIVALS = [
  { name: 'Snoozy Stan', tell: 0.95, gap: [1.5, 2.6], hurt: 0.7, guard: 0.25, look: 0, rises: [0.75, 0.2] },
  { name: 'Bouncy Bo', tell: 0.78, gap: [1.1, 2.1], hurt: 0.85, guard: 0.45, look: 1, rises: [0.9, 0.45] },
  { name: 'Champion Rex', tell: 0.62, gap: [0.8, 1.6], hurt: 1, guard: 0.6, look: 2, rises: [1, 0.7] },
];
const LONG = { computer: [40, 30, 22, 16], versus: [40, 40] }, CUP = { 3: 55, 4: 45, 5: 40, 6: 40 }, EXTRA = 10, COUNTER = 1.6, OPEN = 0.85, FLOOR = 10;
export const TIMES = { INTRO: 2.6, BREAK: 3, FALL: 0.55, COUNT: 0.6, RISE: 0.6 }; // FALL: until the referee says one; COUNT: from one number to the next
/** What the referee says after so many seconds on the floor: 0 (nothing yet) to 10. */
export const countAt = (s) => (s < TIMES.FALL ? 0 : Math.min(10, 1 + Math.floor((s - TIMES.FALL) / TIMES.COUNT)));
const OUT = TIMES.FALL + TIMES.COUNT * 10, SHAKES = [6, 9], AGAIN = [60, 45], KNOCKOUT = 20, GAP = 0.18; // how many swings it takes to get up, and the health after it; the first and the second time

export function createBoxing(options) {
  const only = options.players.length < 2;
  const g = createMatch({ ...options, mode: options.mode === 'versus' && !only ? 'versus' : 'computer' }, () => ({ score: 0, card: 0, landed: 0, downs: 0, kos: 0, wins: 0, fought: 0, guarding: false }));
  const { players, random } = g, n = players.length, versus = g.mode === 'versus';
  const cup = g.cup = versus && n > 2 ? createCup({ players, random }) : null; // more than two: a knockout cup, one bout each
  g.length = cup ? CUP[n] ?? 30 : LONG[g.mode][n - 1] ?? 25; // five and more: one round each against the computer
  g.bouts = []; // [player, player or -1, round 0..2]
  if (!versus) for (const r of n > 4 ? [1] : [0, 1, 2]) players.forEach((p, i) => g.bouts.push([i, -1, r]));
  else if (n === 2) for (let r = 0; r < 3; r++) g.bouts.push([0, 1, r]);
  else g.bouts.push([...cup.pair(), 1]);
  g.bout = 0; g.left = g.length; g.note = '';

  const boxer = (who, level) => ({
    who, level, hp: 100, wind: 1, guard: false, shield: 1, punch: '', power: 0, at: 0, told: false, stun: 0, down: 0, rise: 0, rising: 0, falls: 0, said: 0, shook: 0, up: 0, points: 0, fresh: 0,
    // the computer's plan
    wait: 1.6, plan: '', tell: 0, open: 0, cover: 0, hits: 0,
  });
  const human = (f) => f.who >= 0 && g.here(players[f.who]);
  const rival = (f) => RIVALS[f.level] ?? RIVALS[0];
  const named = (f) => (f.who >= 0 ? players[f.who].name : rival(f).name);
  g.name = (slot) => named(g.box[slot]);
  function enter() { const [a, b, r] = g.bouts[g.bout]; g.turn = a; g.box = [boxer(a, r), boxer(b, r)]; g.left = g.length; g.note = ''; g.golden = false; g.ko = 0; }
  function start() {
    enter(); const r = g.bouts[g.bout][2];
    g.event('round', `${cup ? cup.match().name : `Round ${r + 1}`}: ${named(g.box[0])} v ${named(g.box[1])}`); g.go('intro');
  }

  function throwPunch(f, kind, power, lag = 0) {
    f.punch = kind; f.power = power; f.at = lag; f.told = false; f.guard = false; f.plan = '';
    g.event('swing', '', g.box.indexOf(f)); add(players[f.who], 'thrown');
  }
  function land(f, foe) {
    const p = PUNCH[f.punch], slot = g.box.indexOf(foe), tired = 0.55 + 0.45 * f.wind;
    f.wind = Math.max(0, f.wind - p.tire);
    if (foe.down || f.down) return;
    let hurt = p.hurt * (0.7 + 0.45 * f.power) * tired * (f.who < 0 ? rival(f).hurt : 1);
    const early = foe.plan && foe.tell > 0, counter = early || foe.open > 0;
    if (foe.guard && foe.shield > 0.05) {
      foe.shield -= f.punch === 'upper' ? 0.5 : 0.17;
      const broke = f.punch === 'upper' || foe.shield <= 0.05;
      hurt *= broke ? 0.6 : 0.12;
      add(players[(broke ? f : foe).who], broke ? 'breaks' : 'blocks');
      if (broke) { foe.stun = 0.45; foe.guard = false; foe.cover = 0; foe.shield = Math.min(foe.shield, 0.3); }
      g.event(broke ? 'break' : 'block', broke ? 'Guard broken!' : '', slot);
      if (foe.who >= 0) g.event('feel', broke ? 'bad' : 'good', players[foe.who].id);
      if (f.who >= 0) g.event('feel', broke ? 'hit' : 'miss', players[f.who].id);
    } else {
      if (counter) { hurt *= COUNTER; foe.plan = ''; foe.tell = 0; foe.open = 0; foe.wait = 0.9; }
      if (foe.punch && !foe.told) foe.punch = ''; // caught in the middle of it
      foe.stun = Math.max(foe.stun, f.punch === 'jab' ? 0.18 : 0.32); foe.hits++; foe.fresh = 1.4;
      add(players[f.who], 'clean'); add(players[foe.who], 'taken'); if (counter) add(players[f.who], 'counters'); if (f.punch === 'upper') add(players[f.who], 'uppers');
      g.event(f.punch === 'jab' && !counter ? 'hit' : 'heavy', counter && f.who >= 0 ? 'Counter punch!' : '', slot);
      if (f.who >= 0) g.event('feel', 'hit', players[f.who].id);
      if (foe.who >= 0) g.event('feel', 'bad', players[foe.who].id);
    }
    foe.hp = Math.max(0, foe.hp - hurt);
    const earned = Math.max(1, Math.round(hurt)); f.points += earned;
    if (f.who >= 0) { players[f.who].score += earned; players[f.who].landed++; }
    if (foe.hp <= 0) {
      foe.down = 0.001; foe.rise = foe.said = foe.shook = 0; foe.falls++; foe.punch = '';
      foe.up = foe.who >= 0 ? 0 : random() < (rival(foe).rises[foe.falls - 1] ?? 0) ? 5 + Math.floor(random() * 4) : 99; // at which count a computer gets up
      foe.guard = false; foe.plan = ''; foe.tell = 0; f.points += FLOOR; f.punch = '';
      if (f.who >= 0) { players[f.who].score += FLOOR; players[f.who].downs++; }
      g.event('down', 'Knockdown!', slot); f.stun = 0; f.guard = false; f.plan = ''; f.tell = f.open = f.cover = 0; f.wait = 1.4;
      if (foe.who >= 0) g.event('feel', 'bad|Shake to get up!', players[foe.who].id);
    }
  }

  function think(f, foe, dt) { // the computer boxes
    const r = rival(f), like = f.like ??= { jab: 0.35 + random() * 0.3, hook: 0.5 + random() * 0.4, quick: 0.12 + random() * 0.14 }; // what this one likes in this round
    if (f.stun > 0 || f.punch) return;
    if (f.hits >= 3) { f.hits = 0; if (random() < r.guard) { f.cover = 0.9 + random() * 0.7; f.plan = ''; f.tell = 0; } }
    if (f.cover > 0) { f.cover -= dt; f.guard = f.shield > 0.05; if (f.cover <= 0) f.guard = false; return; }
    if (f.open > 0) { f.open -= dt; return; }
    // Now and then a second punch comes right after, now and then a long look first.
    if (f.plan) { f.tell -= dt; if (f.tell <= 0) { const k = f.plan; throwPunch(f, k, 0.6); f.wait = random() < like.quick ? r.gap[0] * 0.45 : r.gap[0] * 0.9 + random() ** 1.3 * (r.gap[1] - r.gap[0]) * 1.35; } return; }
    f.wait -= dt;
    if (f.wait <= 0 && !foe.down) { f.plan = random() < like.jab ? 'jab' : random() < like.hook ? 'hook' : 'upper'; f.tell = r.tell * (f.plan === 'jab' ? 0.9 : 1.1) + (players[foe.who]?.far ?? 0); g.event('tell', '', g.box.indexOf(f)); }
  }

  /** Somebody is on the floor: the clock stands still, the referee counts, everybody else waits. */
  function count(f, foe, dt) {
    const slot = g.box.indexOf(f), before = f.down;
    if (f.rising) { // on the way up
      f.rising = Math.max(0, f.rising - dt);
      if (!f.rising) { f.down = f.rise = 0; f.hp = AGAIN[Math.min(f.falls, 2) - 1]; f.shield = f.wind = 1; f.wait = 1.4; f.stun = f.hits = 0; g.event('up', 'Box!', slot); }
      return;
    }
    f.down += before < 0.4 ? dt * 0.4 : dt; // the fall itself is slow motion
    const n = countAt(f.down);
    if (n > f.said) { f.said = n; g.event('count', '', n); }
    if (f.falls > 2 && f.down > TIMES.FALL || f.down >= OUT) { knockout(f, foe); return; }
    if (f.who < 0 && f.up < 99) f.rise = clamp((f.down - TIMES.FALL) / (TIMES.COUNT * (f.up - 1)), 0, 1);
    if (f.rise >= 1) { f.rising = TIMES.RISE; if (f.who >= 0) g.event('feel', 'good|You’re up!', players[f.who].id); }
  }
  function knockout(f, foe) {
    f.rise = 0; foe.points = Math.max(foe.points, f.points) + KNOCKOUT; g.ko = g.box.indexOf(f) + 1;
    if (foe.who >= 0) { players[foe.who].score += KNOCKOUT; players[foe.who].kos++; g.event('feel', 'good|Knockout!', players[foe.who].id); }
    g.event('ko', 'Knockout!', g.ko - 1); finish();
  }
  /** The cup goes on: the next two, or it is over. */
  function advance() {
    if (cup.phase === 'done') {
      const top = g.box.find((f) => f.who === cup.match().winner), low = g.box.find((f) => f !== top);
      if (top.points <= low.points) top.points = low.points + 1; // the final was never boxed
      g.event('over'); g.go('over'); return; }
    g.bouts.push([...cup.pair(), 1]); g.bout = g.bouts.length - 1; enter(); g.go('draw');
  }
  /** Somebody stays away: the other one goes through. */
  function forfeit() {
    const side = cup.ahead(g.box.map((f) => f.points)), [a, b] = g.box.map((f) => f.points);
    g.box[side].points++; g.box[1 - side].points = 0; cup.finish(side, [a, b], true); g.event('bell', `${named(g.box[side])} goes through`); advance();
  }
  function finish() {
    if (cup && g.box[0].points === g.box[1].points) { // a cup needs a winner: the next hit counts, and in the end the fitter one
      if (!g.golden) { g.golden = true; g.left = EXTRA; g.event('bell', 'Even! Next hit wins'); return; }
      g.box[g.box[1].hp > g.box[0].hp ? 1 : 0].points++;
    }
    const [a, b] = g.box, dead = a.points === b.points;
    for (const f of g.box) { // as the judges of a real fight count: 10 for the round, 9 for the other one, and one less for every time on the floor
      f.card = dead || f.points > (f === a ? b : a).points ? 10 : Math.max(7, 9 - f.falls);
      if (f.who >= 0) { players[f.who].card += f.card; players[f.who].fought++; }
    }
    if (!dead) { const w = a.points > b.points ? a : b; if (w.who >= 0) players[w.who].wins++; }
    if (g.ko) { g.note = `${named(g.box[2 - g.ko])} wins by knockout!`; g.go('break'); return; }
    g.note = dead ? 'An even round: 10 each' : `${named(a.points > b.points ? a : b)} wins the round, 10 to ${Math.min(a.card, b.card)}`;
    g.event('bell', g.note); g.go('break');
  }

  const slotOf = (id) => g.box.findIndex((f) => f.who >= 0 && players[f.who].id === id);
  g.slotOf = slotOf;
  g.input = (id, msg, lag = 0) => {
    const p = players.find((q) => q.id === id), f = g.box[slotOf(id)];
    if (p && msg?.t === 'guard') { p.guarding = Boolean(msg.on); return true; } // told only when it changes, so remembered between rounds
    if (!f || !msg || g.phase !== 'fight') return false;
    if (msg.t !== 'box' || !Object.hasOwn(PUNCH, msg.punch)) return false;
    if (f.down) { // any swing helps to get up
      if (f.falls > 2 || f.rising || f.down < 0.3 || f.down - f.shook < GAP) return false;
      f.shook = f.down; f.rise = Math.min(1, f.rise + (0.75 + 0.5 * clamp(num(msg.power, 0.5), 0, 1)) / SHAKES[Math.min(f.falls, 2) - 1]); return true;
    }
    if (f.stun > 0.2 || g.box.some((b) => b.down)) return false;
    if (f.punch && f.at < PUNCH[f.punch].end - 0.12) return false;
    throwPunch(f, msg.punch, clamp(num(msg.power, 0.5), 0, 1), clamp(num(lag, 0), 0, landsIn(msg.punch)));
    return true;
  };
  g.update = (dt) => {
    dt = g.tick(dt);
    if (cup && g.phase !== 'over') {
      const what = cup.tick(dt);
      if (what === 'start') start(); else if (what === 'walkover') advance(); else if (what === 'forfeit' && g.phase !== 'break') forfeit();
      if (g.phase === 'draw' || what) return;
    }
    if (g.phase === 'intro') { if (g.time >= TIMES.INTRO) { g.go('fight'); g.event('bell', 'Box!'); } return; }
    if (g.phase === 'break') {
      if (g.time < TIMES.BREAK) return;
      if (cup) { const [a, b] = g.box; cup.finish(b.points > a.points ? 1 : 0, [a.card, b.card]); advance(); return; }
      g.bout++;
      if (!versus) while (g.bout < g.bouts.length && !g.here(players[g.bouts[g.bout][0]]) && players.some(g.here)) g.bout++;
      if (g.bout >= g.bouts.length) { g.bout = g.bouts.length - 1; g.go('over'); g.event('over', n > 1 ? g.result().title : ''); } else start();
      return;
    }
    if (g.phase !== 'fight') return;
    const low = g.box.findIndex((f) => f.down);
    if (low >= 0) { count(g.box[low], g.box[1 - low], dt); return; }
    const before = Math.ceil(g.left);
    g.left = Math.max(0, g.left - dt);
    if (Math.ceil(g.left) < before && g.left > 0 && g.left <= 5) g.event('tick');
    g.box.forEach((f, i) => {
      const foe = g.box[1 - i];
      f.stun = Math.max(0, f.stun - dt); f.fresh = Math.max(0, f.fresh - dt);
      if (!f.fresh) f.hits = 0;
      f.wind = Math.min(1, f.wind + dt * (f.punch ? 0.05 : 0.22));
      if (!f.guard) f.shield = Math.min(1, f.shield + dt * 0.25);
      if (human(f)) f.guard = players[f.who].guarding && !f.punch && f.shield > 0.05 && f.stun < 0.2; else think(f, foe, dt);
      if (f.punch) {
        const p = PUNCH[f.punch]; f.at += dt;
        if (!f.told && f.at >= p.hit) { f.told = true; land(f, foe); }
        if (f.punch && f.at >= p.end) { f.punch = ''; if (!human(f)) f.open = OPEN; }
      }
    });
    if (g.left <= 0 || (g.golden && g.box[0].points !== g.box[1].points) || (!versus && !human(g.box[0]) && players.some(g.here))) finish();
  };
  g.soloScore = () => players[0].card;
  g.show = (s) => `${s}`;
  g.stats = () => tallies(players, [['Punches', 'thrown'], ['Landed', 'clean'], ['Blocks', 'blocks'], ['Counters', 'counters'], ['Uppercuts', 'uppers'], ['Guards broken', 'breaks'], ['Knock-downs', (p) => p.downs], ['Knockouts', (p) => p.kos], ['Hits taken', 'taken']]);
  const rank = (p) => p.card * 1e5 + p.score; // with the same points the one who landed more
  const level = (p) => (players.some((q) => q !== p && q.card === p.card) ? `, ${Math.round(p.score)} for punches` : ''); // says who is ahead with the same points
  g.result = () => (g.phase !== 'over' ? null : versus
    ? g.table(rank, (p) => `${p.card} points, ${p.wins} round${p.wins === 1 ? '' : 's'} won${level(p)}`, () => '')
    : g.table(rank, (p) => `${p.card} points, ${p.downs} knockdown${p.downs === 1 ? '' : 's'}, ${p.wins} round${p.wins === 1 ? '' : 's'} won${level(p)}`, () => `${players[0].card} of ${players[0].fought * 10} points`));
  g.frame = () => ({
    ...g.common(), bout: g.bout, left: round(g.left), note: g.note, ko: g.ko, score: players.map((p) => p.card),
    // who (-1 is the computer), level, health, breath, guard, shield, punch, seconds into it, plan, seconds until it comes, stunned, seconds on the floor, points, how far up again, seconds left of getting up
    box: g.box.map((f) => [f.who, f.level, round(f.hp), round(f.wind), f.guard ? 1 : 0, round(f.shield), KINDS.indexOf(f.punch), round(f.at), KINDS.indexOf(f.plan), round(f.tell), round(f.stun), round(f.down), f.points, round(f.rise), round(f.rising)]),
  });
  if (cup) { enter(); g.go('draw'); } else start();
  return g;
}
