// What people do on their phones while two others play: guess the winner, cheer, throw harmless things.
// Pure: no DOM, no three.js. People are slot numbers. Everything is rate limited here, on the big screen.
export const THINGS = ['confetti', 'tomato', 'duck'];
const EACH = { most: 3, every: 1.1 };   // one person: three quick ones, then one every 1.1 s
const ALL = { most: 7, every: 0.3 };    // everybody together, so that a full room cannot bury the court
const KEEP = 10;                        // recent ones told to watching screens

const whole = (v, max) => (Number.isInteger(v) && v >= 0 && v <= max ? v : 0);

export function createWaiting({ n, random = Math.random }) {
  const w = { bonus: Array(n).fill(0), guess: Array(n).fill(-1), acts: [], id: 0 };
  const full = Array(n).fill(EACH.most), known = (s) => Number.isInteger(s) && s >= 0 && s < n, part = () => Math.round(random() * 1000) / 1000;
  let room = ALL.most;

  w.tick = (dt) => {
    for (let i = 0; i < n; i++) full[i] = Math.min(EACH.most, full[i] + dt / EACH.every);
    room = Math.min(ALL.most, room + dt / ALL.every);
  };
  /** what: one of THINGS, or 'cheer'. False when it was too soon. The two numbers 0..1 say where in the free space it lands. */
  w.act = (slot, what) => {
    if (!known(slot) || (what !== 'cheer' && !THINGS.includes(what)) || full[slot] < 1 || room < 1) return false;
    full[slot]--; room--;
    w.acts.push([++w.id, what, slot, part(), part()]);
    if (w.acts.length > KEEP) w.acts.shift();
    return true;
  };
  /** One guess for each match; the first one counts. */
  w.pick = (slot, who) => { if (!known(slot) || w.guess[slot] >= 0) return false; w.guess[slot] = who; return true; };
  /** The match is decided: a point for everybody who saw it coming. Returns [slot, right?] for each guess. */
  w.settle = (winner) => {
    const told = [];
    w.guess.forEach((g, i) => { if (g < 0) return; if (g === winner) w.bonus[i]++; told.push([i, g === winner]); });
    w.guess.fill(-1);
    return told;
  };
  /** A match that was never played: nobody was right or wrong. */
  w.forget = () => w.guess.fill(-1);
  w.frame = () => ({ b: [...w.bonus], g: [...w.guess], a: w.acts.map((a) => [...a]) });
  /** On a watching screen, from another computer. */
  w.apply = (raw) => {
    if (Array.isArray(raw?.b)) w.bonus = w.bonus.map((_, i) => whole(raw.b[i], 20));
    if (Array.isArray(raw?.g)) w.guess = w.guess.map((_, i) => (known(raw.g[i]) ? raw.g[i] : -1));
    if (Array.isArray(raw?.a)) w.acts = raw.a.slice(-KEEP).filter((a) => Array.isArray(a) && Number.isInteger(a[0]) && (a[1] === 'cheer' || THINGS.includes(a[1])) && known(a[2]) && a[3] >= 0 && a[3] <= 1 && a[4] >= 0 && a[4] <= 1);
  };
  return w;
}

/** The buttons of somebody who waits. pair: [[slot, name, color], ...] while a guess is still to be made, then the things to throw. */
export const waitingButtons = (pair) => (pair ? pair.map(([slot, name, color]) => ({ id: `guess:${slot}`, label: name, group: 'guess', color }))
  : [['cheer', '📣 Cheer'], ['confetti', '🎉 Confetti'], ['tomato', '🍅 Tomato'], ['duck', '🦆 Duck']].map(([id, label]) => ({ id, label, group: 'fun' })));
