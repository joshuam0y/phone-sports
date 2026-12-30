// Boxing: three short rounds against the computer, or against each other (pure, no DOM). Cartoon rules: knocked-down
// boxers see stars and get up again; every round runs its full time and points decide.
import { clamp, createMatch, num, round } from './match.js';
import { add, tallies } from '../tally.js';
import { createCup } from '../bracket.js';

export const MODES = [{ id: 'computer', name: 'Vs computer' }, { id: 'versus', name: 'Vs each other' }];
export const PUNCH = { // seconds until it lands, until the glove is back, points of health
  jab: { hit: 0.13, end: 0.36, hurt: 5, tire: 0.07 },
  hook: { hit: 0.2, end: 0.5, hurt: 8, tire: 0.12 },
  upper: { hit: 0.24, end: 0.62, hurt: 10, tire: 0.15 },
};
export const KINDS = ['', 'jab', 'hook', 'upper'];
export const RIVALS = [
  { name: 'Snoozy Stan', tell: 0.95, gap: [1.5, 2.6], hurt: 0.7, guard: 0.25, look: 0 },
  { name: 'Bouncy Bo', tell: 0.78, gap: [1.1, 2.1], hurt: 0.85, guard: 0.45, look: 1 },
  { name: 'Champion Rex', tell: 0.62, gap: [0.8, 1.6], hurt: 1, guard: 0.6, look: 2 },
];
const LONG = { computer: [40, 30, 22, 18], versus: [40, 40] }, CUP = { 3: 55, 4: 45, 5: 40, 6: 40 }, EXTRA = 10, DOWN = 3.2, COUNTER = 1.6, OPEN = 0.85, FLOOR = 10;
export const TIMES = { INTRO: 2.6, BREAK: 3, DOWN };

export function createBoxing(options) {
  const only = options.players.length < 2;
  const g = createMatch({ ...options, mode: options.mode === 'versus' && !only ? 'versus' : 'computer' }, () => ({ score: 0, landed: 0, downs: 0, wins: 0, guarding: false }));
  const { players, random } = g, n = players.length, versus = g.mode === 'versus';
  const cup = g.cup = versus && n > 2 ? createCup({ players, random }) : null; // more than two: a knockout cup, one bout each
  g.length = cup ? CUP[n] ?? 30 : LONG[g.mode][n - 1] ?? 25; // five and more: one round each against the computer
  g.bouts = []; // [player, player or -1, round 0..2]
  if (!versus) for (const r of n > 4 ? [1] : [0, 1, 2]) players.forEach((p, i) => g.bouts.push([i, -1, r]));
  else if (n === 2) for (let r = 0; r < 3; r++) g.bouts.push([0, 1, r]);
  else g.bouts.push([...cup.pair(), 1]);
  g.bout = 0; g.left = g.length; g.note = '';

  const boxer = (who, level) => ({
    who, level, hp: 100, wind: 1, guard: false, shield: 1, punch: '', power: 0, at: 0, told: false, stun: 0, down: 0, points: 0, fresh: 0,
    // the computer's plan
    wait: 1.6, plan: '', tell: 0, open: 0, cover: 0, hits: 0,
  });
  const human = (f) => f.who >= 0 && g.here(players[f.who]);
  const rival = (f) => RIVALS[f.level] ?? RIVALS[0];
  const named = (f) => (f.who >= 0 ? players[f.who].name : rival(f).name);
  g.name = (slot) => named(g.box[slot]);
  function enter() { const [a, b, r] = g.bouts[g.bout]; g.turn = a; g.box = [boxer(a, r), boxer(b, r)]; g.left = g.length; g.note = ''; g.golden = false; }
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
      foe.down = DOWN; foe.punch = ''; foe.guard = false; foe.plan = ''; foe.tell = 0; f.points += FLOOR; f.punch = '';
      if (f.who >= 0) { players[f.who].score += FLOOR; players[f.who].downs++; }
      g.event('down', f.who >= 0 ? `Knock-down! +${FLOOR}` : `${named(foe)} is down!`, slot);
    }
  }

  function think(f, foe, dt) { // the computer boxes
    const r = rival(f);
    if (f.stun > 0 || f.punch) return;
    if (f.hits >= 3) { f.hits = 0; if (random() < r.guard) { f.cover = 0.9 + random() * 0.7; f.plan = ''; f.tell = 0; } }
    if (f.cover > 0) { f.cover -= dt; f.guard = f.shield > 0.05; if (f.cover <= 0) f.guard = false; return; }
    if (f.open > 0) { f.open -= dt; return; }
    if (f.plan) { f.tell -= dt; if (f.tell <= 0) { const k = f.plan; throwPunch(f, k, 0.6); f.wait = r.gap[0] + random() * (r.gap[1] - r.gap[0]); } return; }
    f.wait -= dt;
    if (f.wait <= 0 && !foe.down) { const k = random(); f.plan = k < 0.5 ? 'jab' : k < 0.82 ? 'hook' : 'upper'; f.tell = r.tell * (f.plan === 'jab' ? 0.9 : 1.1); g.event('tell', '', g.box.indexOf(f)); }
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
    if (!dead) { const w = a.points > b.points ? a : b; if (w.who >= 0) players[w.who].wins++; }
    g.note = dead ? 'An even round' : `${named(a.points > b.points ? a : b)} takes it, ${Math.max(a.points, b.points)} to ${Math.min(a.points, b.points)}`;
    g.event('bell', g.note); g.go('break');
  }

  const slotOf = (id) => g.box.findIndex((f) => f.who >= 0 && players[f.who].id === id);
  g.slotOf = slotOf;
  g.input = (id, msg, lag = 0) => {
    const p = players.find((q) => q.id === id), f = g.box[slotOf(id)];
    if (p && msg?.t === 'guard') { p.guarding = Boolean(msg.on); return true; } // told only when it changes, so remembered between rounds
    if (!f || !msg || g.phase !== 'fight') return false;
    if (msg.t !== 'box' || !Object.hasOwn(PUNCH, msg.punch) || f.down || f.stun > 0.2) return false;
    if (f.punch && f.at < PUNCH[f.punch].end - 0.12) return false;
    throwPunch(f, msg.punch, clamp(num(msg.power, 0.5), 0, 1), clamp(num(lag, 0), 0, 0.1));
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
      if (cup) { const [a, b] = g.box.map((f) => f.points); cup.finish(b > a ? 1 : 0, [a, b]); advance(); return; }
      g.bout++;
      if (!versus) while (g.bout < g.bouts.length && !g.here(players[g.bouts[g.bout][0]]) && players.some(g.here)) g.bout++;
      if (g.bout >= g.bouts.length) { g.bout = g.bouts.length - 1; g.event('over'); g.go('over'); } else start();
      return;
    }
    if (g.phase !== 'fight') return;
    const before = Math.ceil(g.left);
    g.left = Math.max(0, g.left - dt);
    if (Math.ceil(g.left) < before && g.left > 0 && g.left <= 5) g.event('tick');
    g.box.forEach((f, i) => {
      const foe = g.box[1 - i];
      f.stun = Math.max(0, f.stun - dt); f.fresh = Math.max(0, f.fresh - dt);
      if (!f.fresh) f.hits = 0;
      if (f.down) { f.down = Math.max(0, f.down - dt); if (!f.down) { f.hp = 60; f.shield = 1; f.wind = 1; f.wait = 1.4; g.event('up', '', i); } return; }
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
  g.soloScore = () => players[0].score;
  g.show = (s) => `${s}`;
  g.stats = () => tallies(players, [['Punches', 'thrown'], ['Landed', 'clean'], ['Blocks', 'blocks'], ['Counters', 'counters'], ['Uppercuts', 'uppers'], ['Guards broken', 'breaks'], ['Knock-downs', (p) => p.downs], ['Hits taken', 'taken']]);
  g.result = () => (g.phase !== 'over' ? null : versus
    ? g.table((p) => p.wins * 10000 + p.score, (p) => `${p.wins} round${p.wins === 1 ? '' : 's'} won, ${p.score} points`, () => '')
    : g.table((p) => p.score, (p) => `${p.score} points, ${p.downs} knock-down${p.downs === 1 ? '' : 's'}, ${p.wins} round${p.wins === 1 ? '' : 's'} won`, (s) => `${s} points`));
  g.frame = () => ({
    ...g.common(), bout: g.bout, left: round(g.left), note: g.note, score: players.map((p) => p.score),
    // who (-1 is the computer), level, health, breath, guard, shield, punch, seconds into it, plan, seconds until it comes, stunned, down, points
    box: g.box.map((f) => [f.who, f.level, round(f.hp), round(f.wind), f.guard ? 1 : 0, round(f.shield), KINDS.indexOf(f.punch), round(f.at), KINDS.indexOf(f.plan), round(f.tell), round(f.stun), round(f.down), f.points]),
  });
  if (cup) { enter(); g.go('draw'); } else start();
  return g;
}
