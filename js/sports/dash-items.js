// The gifts in Team Dash: run through a box and you hold one thing, USE plays it. Some help you, some are for whoever is in your way.
// Pure, no DOM. Nothing here takes anybody out of the run: a splash or a peel costs a moment and three coins, and those go to whoever sent it.
import { STEP } from './runner-core.js';
import { add } from '../tally.js';

/** use: the word on the button. id 0: empty hands. */
export const ITEMS = [null,
  { id: 'rocket', name: 'Rocket shoes', use: 'ZOOM!' },
  { id: 'magnet', name: 'Coin magnet', use: 'PULL COINS' },
  { id: 'balloon', name: 'Water balloon', use: 'THROW' },
  { id: 'peel', name: 'Banana peel', use: 'DROP' },
  { id: 'swap', name: 'Swap places', use: 'SWAP' },
];
const [, ROCKET, MAGNET, BALLOON, PEEL, SWAP] = ITEMS.keys();
export const FOR = { rocket: 2.4, magnet: 7, fly: 0.5, wet: 0.75, slip: 0.6, peel: 20, coins: 3 };
/** Water jets out of the floor: on for a while, then quiet, with a gurgle before. */
export const JET = { period: 3.2, on: 1.1, warn: 0.6, up: 13.5, tall: 2.4, half: 0.75 };
export const jetAt = (j, t) => { const u = ((t + j.phase * JET.period) % JET.period + JET.period) % JET.period; return u < JET.on ? 1 : u > JET.period - JET.warn ? 0.25 : 0; };
export const LIFTED = 128; // r.did: a jet took them up

/** Up with whoever stands on it. The same on every computer, because it only needs the clock. */
export function stepJets(r, jets, t) {
  for (const j of jets) if (Math.abs(r.z - j.z) < JET.half && r.y > j.y - 0.3 && r.y < j.y + JET.tall && r.vy < 4 && jetAt(j, t) === 1) { r.vy = JET.up; r.rise = 2; r.ground = -1; r.coyote = r.buffer = 0; r.did |= LIFTED; }
}

/** g: the match of dash-core.js. feel(r, kind, words): to a phone. here(r): are they in the room? */
export function createItems(g, { feel, here, random }) {
  const shots = [], peels = []; let turn = 0;
  const running = (r) => here(r) && !r.out && !r.done, others = (r) => g.runners.filter((q) => q !== r && running(q)), open = (q) => q.safe <= 0 && !q.star && !q.rocket;
  const pay = (from, to) => { const a = g.players[from.i], b = g.players[to.i], n = Math.min(FOR.coins, a.coins); a.coins -= n; b.coins += n; return n; }; // from one to the other, so that the sum stays right
  function draw(r) { // whoever is in front gets less to throw, whoever is behind gets more
    const rest = others(r); if (!rest.length) return random() < 0.5 ? ROCKET : MAGNET;
    const lead = Math.max(...rest.map((q) => q.z)) - r.z, bag = lead < 0 ? [MAGNET, PEEL, PEEL, BALLOON, ROCKET] : lead > 3 ? [ROCKET, SWAP, BALLOON, BALLOON, ROCKET] : [BALLOON, PEEL, MAGNET, ROCKET, SWAP];
    return bag[(Math.floor(random() * bag.length) + turn++) % bag.length];
  }
  function use(r) {
    const what = r.item, rest = others(r); if (!what || !running(r)) return; r.item = 0; add(g.players[r.i], 'gifts');
    if (what === ROCKET) { r.rocket = FOR.rocket; g.event('rocket', '', r.i); }
    if (what === MAGNET) { r.mag = FOR.magnet; g.event('magnet', '', r.i); }
    if (what === PEEL) { const floor = g.world.under(0, r.z - 0.9, r.y + 0.3, g.clock, -0.2) ?? g.world.under(0, r.z, r.y + 0.3, g.clock); if (!floor || floor.p.move || floor.p.tile) { r.item = PEEL; return; } peels.push({ z: r.z - 0.9, y: floor.y, by: r.i, t: 0 }); if (peels.length > 8) peels.shift(); g.event('drop', '', r.i); }
    if (what === BALLOON) { // the nearest one ahead, else the nearest one behind
      const to = rest.filter((q) => q.z > r.z).sort((a, b) => a.z - b.z)[0] ?? rest.sort((a, b) => b.z - a.z)[0]; if (!to) { r.item = BALLOON; feel(r, 'bad', 'Nobody to throw at yet'); return; }
      shots.push({ from: r, to, t: 0 }); g.event('throw', '', r.i);
    }
    if (what === SWAP) { const to = rest.sort((a, b) => b.z - a.z)[0]; if (!to || to.z < r.z) { r.item = 0; r.rocket = FOR.rocket; g.event('rocket', '', r.i); return; } // already in front: go
      for (const k of ['y', 'z', 'vy', 'vz', 'ground', 'last', 'rise']) [r[k], to[k]] = [to[k], r[k]]; for (const q of [r, to]) { q.pz = q.z; q.py = q.y; q.safe = Math.max(q.safe, 1); } g.event('swap', '', r.i); feel(to, 'bad', `${g.players[r.i].name} swapped with you!`); feel(r, 'good', 'Swapped!'); }
  }
  return {
    shots, peels,
    /** One runner, one step: boxes, the button, what they wear. */
    runner(r) {
      const n = g.players[r.i].inp.u ?? 0; if (n !== r.used) { r.used = n; use(r); }
      if (r.rocket > 0) { r.rocket = Math.max(0, r.rocket - STEP); r.safe = Math.max(r.safe, 0.1); if (!r.rocket) r.safe = 0.6; } r.mag = Math.max(0, r.mag - STEP);
      r.pace = r.rocket > 0 ? 1.45 : r.star > 0 ? 1.3 : 1;
      if (!r.item) g.level.boxes.forEach((b, i) => { if (r.item || r.box >= i || Math.abs(b.z - r.z) > 0.8 || b.y < r.y - 0.4 || b.y > r.y + 2) return; r.box = i; r.item = draw(r); g.event('box', '', r.i); feel(r, 'good', ITEMS[r.item].name); });
      for (let k = peels.length - 1; k >= 0; k--) { const p = peels[k]; if (p.by === r.i || r.ground < 0 || Math.abs(p.z - r.z) > 0.5 || Math.abs(p.y - r.y) > 0.4 || !open(r)) continue; peels.splice(k, 1); hurt(r, g.runners[p.by], 'slip', FOR.slip, 2); }
    },
    /** What flies and what lies about. */
    step() {
      for (let k = shots.length - 1; k >= 0; k--) { const s = shots[k]; s.t += STEP; if (s.t < FOR.fly) continue; shots.splice(k, 1); if (running(s.to) && open(s.to)) hurt(s.to, s.from, 'splat', FOR.wet, -1.5); else g.event('miss', '', s.to.i); }
      for (let k = peels.length - 1; k >= 0; k--) if ((peels[k].t += STEP) > FOR.peel || peels[k].z < g.wave) peels.splice(k, 1);
    },
  };
  function hurt(r, by, kind, still, vz) {
    const n = pay(r, by), who = g.players[by.i].name; r.stun = still; r.vz = vz; r.vy = 4; r.ground = -1; r.coyote = 0; r.rise = 2; r.safe = still + 1.2;
    g.event(kind, '', r.i); feel(r, 'bad', kind === 'slip' ? `${who}’s banana peel!` : `Splash from ${who}!`); feel(by, 'good', n ? `Got ${g.players[r.i].name}! +${n}` : `Got ${g.players[r.i].name}!`); add(g.players[by.i], 'pranks');
  }
}
