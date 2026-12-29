// People who do not play right now: what they throw and cheer, on the screen of any sport (js/waiting.js has the limits).
// withCup turns a sport for two into a cup for 3 to 8; withWaiting gives the four buttons to a sport with turns.
// Both wrap the sport object of docs/SPORTS.md.
import { createCupBoard, createCheers } from './cup-board.js';
import { createThrows } from './waiting-scene.js';
import { createWaiting, waitingButtons } from './waiting.js';

/** Shows new acts of `waiting`: things fly from from(u, v) to land(u, v, kind), both [x, y, z]; cheers become a line. wall: they hit a wall. */
function createSideline({ waiting, players, canvas, root, size, wall = false, land, from, sound, watching, forWhom }) {
  const tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a);
  let quiet = 0, seen = null;
  const landed = (kind) => { // quiet, and never two at once
    if (quiet > 0) return; quiet = 0.12;
    if (kind === 'duck') { tone(900, 0.07, { type: 'triangle', to: 1500, gain: 0.1 }); tone(1350, 0.09, { type: 'triangle', to: 800, gain: 0.08, delay: 0.08 }); }
    if (kind === 'tomato') noise(0.1, 420, 0.28);
    if (kind === 'confetti') noise(0.06, 2600, 0.3);
  };
  const things = createThrows(root, { size, wall, landed }), cheers = createCheers(canvas, players, forWhom);
  return {
    things, line: cheers.line,
    update(dt) {
      quiet -= dt;
      const last = waiting.acts.at(-1)?.[0] ?? 0;
      if (seen === null || last < seen) seen = watching ? last : 0; // joined late: not everything at once
      for (const [id, what, slot, u, v] of waiting.acts) if (id > seen) {
        seen = id;
        if (what === 'cheer') { cheers.add(slot); sound?.cheer?.(0.22, 0.9); } else things.add({ kind: what, from: from(u, v), to: land(u, v, what), seed: u + v * 7 });
      }
      things.update(dt);
    },
    dispose() { cheers.dispose(); things.dispose(); },
  };
}
const step = (dt) => Math.min(Math.max(Number(dt) || 0, 0), 0.1);

/** Cheer and throw while others have their turn. place: {root, size, wall, land, from}, see createSideline. Whoever has something to do keeps the buttons of the sport. */
export function withWaiting(sport, { players, canvas, sound, watching, random = Math.random, ...place }) {
  if (players.length < 2) return sport;
  const waiting = createWaiting({ n: players.length, random }), side = createSideline({ ...place, waiting, players, canvas, sound, watching }), slotOf = (pid) => players.findIndex((p) => p.id === pid);
  // Not the one whose turn it is either, even while the ball rolls: the next tap could be meant for the game.
  const free = (pid, state) => sport.debug?.current?.id !== pid && !state.yourTurn && !state.detect && !state.buttons.length && !sport.result();
  return {
    ...sport,
    update(dt) { sport.update(dt); if (!watching) waiting.tick(step(dt)); side.update(step(dt)); },
    input(pid, msg, lag) {
      if (msg?.t === 'button' && !watching && free(pid, sport.phoneState(pid))) waiting.act(slotOf(pid), msg.id); else sport.input(pid, msg, lag);
    },
    phoneState(pid) { const s = sport.phoneState(pid); return slotOf(pid) >= 0 && free(pid, s) ? { ...s, buttons: waitingButtons(null) } : s; },
    snapshot: () => ({ ...sport.snapshot(), waiting: waiting.frame() }),
    applySnapshot(s) { if (watching) waiting.apply(s?.waiting); sport.applySnapshot(s); },
    dispose() { side.dispose(); sport.dispose(); },
  };
}

/**
 * players: everybody, as given to createSport (index = slot). root: the three.js scene. detect: what a phone about to play listens for.
 * land(u, v, kind) and from(u, v): [x, y, z] of a free place beside the play, and of where it is thrown from.
 */
export function withCup(sport, { cup, players, canvas, root, size, land, from, detect, rule, sound, send, watching }) {
  const slotOf = (pid) => players.findIndex((p) => p.id === pid);
  const side = createSideline({ waiting: cup.waiting, players, canvas, root, size, land, from, sound, watching, forWhom: (slot) => players[cup.waiting.guess[slot]]?.name });
  const board = createCupBoard(canvas, cup, { rule, line: side.line });

  return {
    ...sport,
    cup,
    update(dt) {
      sport.update(dt); side.update(step(dt)); board.update();
      if (!watching) for (const [slot, right] of cup.news.splice(0)) send(players[slot].id, { t: 'feel', kind: right ? 'good' : 'bad', say: right ? 'You guessed right! +1' : 'Wrong guess' });
    },
    input(pid, msg, lag) {
      if (watching) return;
      if (msg?.t === 'button') cup.input(slotOf(pid), msg.id); else sport.input(pid, msg, lag);
    },
    setConnected(pid, on) { cup.setHere(slotOf(pid), on); sport.setConnected(pid, on); },
    phoneState(pid) {
      const s = slotOf(pid);
      if (cup.phase === 'play' && cup.playing(s)) return sport.phoneState(pid);
      const out = { yourTurn: false, detect: null, prompt: 'Watch the big screen', status: '', buttons: [] };
      if (s < 0) return out;
      if (cup.phase === 'done') { const row = cup.result().rows.find((_, i) => cup.result().groups.flat()[i] === s); return { ...out, prompt: row.winner ? 'You won the cup!' : `You are ${row.text.split(' · ')[0]}`, status: row.text }; }
      return { ...out, ...cup.words(s), detect: cup.playing(s) ? detect : null, buttons: cup.buttons(s) };
    },
    result() {
      const r = cup.result();
      return r && { title: r.title, rows: r.rows, places: r.groups.map((g) => g.map((s) => players[s].id)) };
    },
    snapshot: () => ({ ...sport.snapshot(), cup: cup.frame() }),
    applySnapshot(s) { if (!watching || !s) return; cup.apply(s.cup); sport.applySnapshot(s); },
    dispose() { board.dispose(); side.dispose(); sport.dispose(); },
  };
}
