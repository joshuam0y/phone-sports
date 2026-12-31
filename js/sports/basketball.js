// Basketball: the three point contest, 1 on 1 and 2 on 2. What the screen says, what each phone is asked to do, and the sounds. See docs/SPORTS.md.
import { BEAT, JUMP, MODES, TIPS, createBasketball, jumpHeight } from './basketball-core.js';
import { ACTS, DUNK, STEAL } from './basketball-game-core.js';
import { createBasketballScene } from './basketball-scene.js';
import { createHoopsScene } from './basketball-game-scene.js';
import { createShell } from './shell.js';
import { createJumps } from './court-near.js';

export const SPORTS = [{ id: 'basketball', name: 'Basketball', controller: 'shoot', minPlayers: 1, maxPlayers: 8, modes: MODES.map((m) => ({ ...m })) }];

/** A word about the last shot, or ''. aim: [flick, wanted, number of the tip] */
const coach = ([power, , tip]) => (power < 0 ? '' : TIPS[Math.round(tip)] || 'Lovely shot');
const RACKS = [1, 2, 3, 4, 5].map((n) => ({ id: `rack${n}`, label: `Rack ${n}` }));

/** The contest: words on the screen, and what a phone shows. */
function contest(g) {
  const solo = g.players.length === 1;
  return {
    hud: (f) => ({
      title: 'Three point contest', info: f.heats > 1 && f.ph !== 'pick' ? `Group ${f.heat + 1} of ${f.heats}` : 'A perfect score is 40', clock: f.ph === 'intro' || f.ph === 'play' ? f.left : null,
      scores: g.players.map((p, i) => ({ name: p.name, color: p.color, text: String(f.score[i]), active: f.ph === 'play' && p.heat === f.heat, off: !f.on[i], done: true })),
      prompt: f.ph === 'pick' ? 'Pick your money rack on your phone' : f.ph === 'intro' ? 'Flick up to jump, then flick forward' : f.ph === 'play' && solo && f.aim[0] ? coach(f.aim[0]) : '',
    }),
    phone(p) {
      const i = g.players.indexOf(p), waits = p.heat > g.heat, status = `${p.score} point${p.score === 1 ? '' : 's'}`;
      if (g.phase === 'pick' || (waits && !p.sure)) return { prompt: p.sure ? `Rack ${p.money + 1}: all money balls!` : 'Tap your money rack', status: 'Worth 2 each', buttons: RACKS, hoops: { rack: p.money + 1, sure: p.sure } };
      if (waits) return { prompt: 'You shoot in the next group', buttons: RACKS, hoops: { rack: p.money + 1, sure: true } };
      if (g.active(i)) {
        const up = g.clock - (p.leapAt ?? -9) < JUMP.air, s = g.stop(p), what = s.rack < 0 ? 'Far ball: 3 points' : g.worth(p) === 2 ? 'Money ball: 2 points' : '';
        return { yourTurn: true, detect: 'shoot', leap: p.state === 'ready' && !up, prompt: up ? 'Now flick forward!' : 'Flick up to jump', status, hoops: { icon: up ? 'flick' : 'up', now: up, hint: what } };
      }
      if (g.phase === 'intro' && p.heat === g.heat) return { detect: 'shoot', prompt: 'Get ready to shoot', status, hoops: { icon: 'ball', hint: 'Phone in front of your chest' } };
      return { prompt: 'Well done! Watch the others', status, hoops: { icon: 'wait' } };
    },
  };
}

/** 1 on 1 and 2 on 2: always exactly one thing to do. */
function hoops(g) {
  const ends = g.end.name, say = (icon, prompt, hint = '', now = false, more = {}) => ({ prompt, hoops: { icon, hint, now, ...more } });
  function move(p) {
    const h = g.handler(), s = g.ball, by = g.bodies[s.by], mate = g.mates(p)[0];
    if (s.mode === 'dunk') return s.by === p.k ? say('flick', 'Slam it! Flick!', '', true) : by.team !== p.team ? say('up', 'Flick up to block!', '', true) : say('ball', 'Up it goes!');
    if (s.mode === 'pass') return s.to !== p.k ? say(g.poss === p.team ? 'open' : 'guard', g.poss === p.team ? 'Nice pass' : 'Guard them') : s.lob ? say('up', 'Flick up! Alley-oop!', '', true) : say('ball', 'Here it comes!');
    if (s.mode === 'shot' || s.mode === 'loose') return s.mode === 'shot' && by.team !== p.team && g.clock - s.at < 0.3 ? say('up', 'Flick up to block!', '', true) : say('up', 'Jump for the ball!', 'If it misses, flick up');
    if (h === p) {
      const oop = mate && g.canLob(p, mate), more = mate ? { pass: oop ? 'Alley-oop!' : `Pass to ${mate.cpu ? 'teammate' : mate.name}` } : {}, foe = g.nearest(p), free = !foe || g.far(foe, p) > 1.65 || foe.stun > 0;
      if (g.air(p) < JUMP.air) return say('flick', 'Now flick forward!', '', true, more);
      if (!g.cleared) return say('pump', 'Take it out!', 'Pump to run faster', false, more);
      if (g.expose > 0) return say('swipe', 'Swipe! Save the ball', 'To any side', true, more);
      if (g.out(p) < DUNK.from) return say('up', 'Flick up to dunk!', '', true, more);
      if (g.shot < 4.5) return say('up', 'Shoot now! Flick up', '', true, more);
      return free && g.out(p) < 7.6 && g.clock - p.handAt > 0.8 ? say('up', 'Open! Flick up to shoot', 'Or pump to run to the hoop', true, more) : say('pump', 'Pump to run', 'Swipe to get past them', false, more);
    }
    if (g.poss === p.team) return say('open', 'Get the ball', 'Tap the button, or flick up', false, { pass: 'Pass to me!' });
    if (h && g.air(h) < JUMP.air && g.far(h, p) < 2.4) return say('up', 'Flick up to block!', '', true);
    if (h && g.expose > 0 && g.far(h, p) < STEAL.reach + 0.2) return say('swipe', 'Swipe now!', 'Steal the ball', true);
    return say('guard', 'Guard them', 'Swipe when the ball glows');
  }
  return {
    ends,
    hud: (f) => ({
      title: g.size === 2 ? '2 on 2' : '1 on 1', info: f.sudden ? 'Next basket wins' : ends, clock: f.left,
      scores: g.teams.map((t, i) => ({ name: t.people.length > 1 ? t.people.join(', ') : t.short, color: t.color, text: String(f.score[i]), active: i === f.poss, off: t.members.every((k) => !g.bodies[k].cpu && !f.on[k]) })),
      to: f.ph === 'play' ? f.ball[4] : null,
      prompt: f.ph === 'intro' ? 'Pump to run. Flick up, then forward, to shoot' : f.ph === 'play' && f.ball[3] === 0 && f.shot < 5 && f.shot > 0 ? `Shoot! ${Math.ceil(f.shot)}` : '',
    }),
    phone(p) {
      const status = `${g.score[p.team]} : ${g.score[1 - p.team]}`, base = { detect: 'hoops', status };
      if (!g.isOn(p.k)) return { ...base, prompt: 'You are next!', hoops: { icon: 'wait', hint: 'You come on after the next basket' } };
      if (g.phase === 'intro' || g.phase === 'set') return { ...base, ...(g.poss !== p.team ? say('guard', 'Get ready to defend') : g.ball.by === p.k ? say('ball', 'Your ball!') : say('open', 'Your team has the ball')) };
      if (g.phase === 'score') return { ...base, ...say('ball', g.last && g.bodies[g.last.by].team === p.team ? 'Yes! What a basket' : 'Your ball next') };
      const it = move(p); return { ...base, ...it, yourTurn: true, leap: true, buttons: it.hoops.pass ? [{ id: 'pass', label: it.hoops.pass }] : [] };
    },
  };
}

/** end, court: one id of each list in `options` of the catalog. Without them: the first end, any court. */
export function createSport({ mode, canvas, players, end, court, send = () => {}, toast = () => {}, sound, random = Math.random, watching = false, started, lead = () => 0, game }) {
  const g = game ?? createBasketball({ mode, players, random, end, court, jump: true, started }), real = g.mode !== 'racks', parts = real ? hoops(g) : contest(g);
  const view = real ? createHoopsScene(canvas, { bodies: g.bodies, teams: g.teams, ends: parts.ends, place: g.court }) : createBasketballScene(canvas, { players: g.players, heats: g.heats, place: g.court });
  const tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a); let steps = 0, beat = 0, slams = 0;
  // On a friend's computer: whoever stands here jumps at once, see court-near.js. The ball leaves when the host says.
  const jumps = createJumps({ air: JUMP.air, back: real ? 0.12 : 0.15 }); let shown = null, clock = 0;
  const rowOf = (f, pid) => { const i = (real ? g.bodies : g.players).findIndex((p) => p.id === pid); return (real ? f.k : f.p)?.find((r) => r[0] === i); };
  function near(pid, msg) {
    const late = lead(pid), f = shown, q = late && msg.t === 'leap' && f?.ph === 'play' ? rowOf(f, pid) : null; if (!q || jumps.busy(pid, clock)) return;
    if (real ? !q[7] || [ACTS.indexOf('dunk'), ACTS.indexOf('fall'), ACTS.indexOf('stumble')].includes(q[4]) || (f.ball[3] === 0 && f.ball[4] === q[0] && Math.hypot(q[1], q[2]) < DUNK.from) : q[3] !== 2 || q[8] > 0) return; // a dunk is the host's
    jumps.tell(pid, clock, late);
  }
  function ahead(f, _list, dt) {
    clock += dt; shown = f; if (f.ph !== 'play') return f;
    const turn = (row) => {
      const pid = (real ? g.bodies : g.players)[row[0]]?.id; if (!pid || !lead(pid) || !jumps.busy(pid, clock)) return row;
      const air = clock - jumps.at(pid, 0, clock), out = [...row];
      if (real) { if (['dunk', 'fall', 'stumble', 'follow'].includes(ACTS[row[4]])) return row; out[6] = jumpHeight(air); out[8] = air; out[4] = ACTS.indexOf(f.ball[3] === 0 && f.ball[4] === row[0] ? 'rise' : 'reach'); }
      else { if (row[3] !== 2) return row; out[8] = jumpHeight(air); out[7] = (JUMP.up - air) * BEAT / JUMP.up; }
      return out;
    };
    return real ? { ...f, k: f.k.map(turn) } : { ...f, p: f.p.map(turn) };
  }
  return createShell({
    near, ahead, id: 'basketball', g, view, watching, send, toast, sound, whole: true,
    plain: ['t', 'left', 'shot', 'ball'], lists: ['p', 'balls', 'k'], rows: { p: 11, balls: 6, aim: 3, k: 9 },
    great: (kind) => real && (kind === 'winner' || (kind === 'dunk' && slams++ % 4 === 0)), // not after every dunk: people want to play
    react(kind) {
      if (kind === 'shot' || kind === 'pass' || kind === 'lob' || kind === 'rise') noise(0.12, kind === 'pass' ? 1500 : 900, 0.22);
      if (kind === 'rim' || kind === 'dunk') { tone(410, 0.22, { type: 'triangle', to: 380, gain: 0.22 }); tone(1130, 0.12, { to: 1090, gain: 0.08 }); }
      if (kind === 'dunk') { tone(90, 0.35, { type: 'triangle', to: 45, gain: 0.5 }); noise(0.3, 700, 0.6); }
      if (kind === 'board') tone(170, 0.12, { type: 'triangle', to: 110, gain: 0.35 });
      if (kind === 'floor') tone(105, 0.09, { to: 60, gain: 0.3 });
      if (kind === 'swish' || kind === 'gold') noise(0.22, 3600, 0.7);
      if (kind === 'in' || kind === 'swish') { tone(660, 0.12, { type: 'triangle', gain: 0.16 }); tone(880, 0.18, { type: 'triangle', gain: 0.16, delay: 0.08 }); }
      if (kind === 'gold' || kind === 'winner') [784, 988, 1175].forEach((f, i) => tone(f, 0.25, { type: 'triangle', gain: 0.18, delay: i * 0.08 }));
      if (kind === 'block') { noise(0.1, 1800, 0.8); tone(240, 0.16, { type: 'triangle', to: 120, gain: 0.35 }); }
      if (kind === 'steal' || kind === 'ankles') [880, 1320].forEach((f, i) => tone(f, 0.1, { type: 'triangle', gain: 0.16, delay: i * 0.07 }));
      if (kind === 'cross' || kind === 'swipe') noise(0.08, 2600, 0.25);
      if (kind === 'picked') tone(740, 0.1, { type: 'triangle', to: 990, gain: 0.14 });
      if (kind === 'tick') tone(880, 0.06, { gain: 0.15 });
      if (kind === 'go') tone(988, 0.3, { type: 'square', gain: 0.06 });
      if (kind === 'horn' || kind === 'late') { tone(196, 0.7, { type: 'sawtooth', gain: 0.12 }); tone(247, 0.7, { type: 'sawtooth', gain: 0.1 }); }
      if (kind === 'over') [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, { type: 'triangle', gain: 0.2, delay: i * 0.1 }));
      if (real && ['in', 'swish', 'dunk', 'block', 'ankles'].includes(kind)) sound?.cheer?.(kind === 'dunk' ? 1 : 0.6);
    },
    tick(f, dt) { // the ball on the floor
      if (!real || f.ph !== 'play' || f.ball[3] !== 0) return;
      const does = f.k[f.ball[4]]?.[4]; steps += dt * (does === 3 ? 2.9 : 2.1); if (Math.floor(steps) !== beat) { beat = Math.floor(steps); if (does !== 4) tone(96, 0.07, { to: 58, gain: 0.16 }); }
    },
    hud: parts.hud, phoneState: parts.phone,
  });
}

/** A dunk or the last basket once more, from beside the hoop. See js/replay.js. */
export const replay = {
  on: (kind) => kind === 'encore', from: (kind) => kind === 'shot' || kind === 'rise', lead: 0.35, tail: 1.5, speed: (s) => (s < 0.2 ? 0.8 : 0.45),
  camera: (f, s) => { const [x, y, z] = f.ball ?? [0, 3, 1]; return { eye: [2.7, 1.5 + Math.min(1.5, Math.max(0, s)), Math.max(2.4, z * 0.7 + 1.8)], look: [x * 0.6, Math.max(1.6, y * 0.85), z * 0.6], fov: 48, cut: s < 0 }; },
};
