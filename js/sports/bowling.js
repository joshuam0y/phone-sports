// Bowling: ten frames, a quick five, or one ball a turn for many people. See docs/SPORTS.md.
import { lineFor } from '../announcer.js';
import { cardFor, createBowling, MODES } from './bowling-core.js';
import { createBowlingScene } from './bowling-scene.js';
import { Mirror } from './baseball-kit.js';
import { withWaiting } from '../cup-stage.js';

export const SPORTS = [{ id: 'bowling', name: 'Bowling', blurb: 'Swing your arm and let go. Ten frames or fewer.', controller: 'bowl', minPlayers: 1, maxPlayers: 8, modes: MODES.map((m) => ({ ...m })) }];
const BUTTONS = [{ id: 'left', label: 'Step left' }, { id: 'right', label: 'Step right' }, { id: 'aimLeft', label: 'Aim left' }, { id: 'aimRight', label: 'Aim right' }];

export function createSport({ mode = 'full', canvas, players, send = () => {}, toast = () => {}, sound, random = Math.random, watching = false, guards = 'off', started: first, game }) {
  const g = game ?? createBowling({ mode, players, random, guards: guards === 'on', started: first }), card = cardFor(mode), short = mode === 'short';
  const view = createBowlingScene(canvas, { players: g.players, frames: g.frames, card, short });
  const mirror = watching ? new Mirror(['ball', 't', 'aim'], ['pins']) : null;
  const tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a);
  let frame = g.frame(), seen = g.joined ? g.eventId : 0, final = null, started = false, rumble = 0;

  function onEvent([, kind, text]) {
    view.event(kind);
    sound?.announce?.(lineFor('bowling', kind, text));
    if (kind === 'release') { tone(95, 0.18, { to: 50, gain: 0.35 }); noise(0.2, 300, 0.5); }
    if (kind === 'crash') { noise(0.35, 1500, 1); [900, 1180, 760, 1020].forEach((f, i) => tone(f, 0.08, { type: 'triangle', to: f * 0.5, gain: 0.25, delay: i * 0.035 })); }
    if (kind === 'pin') tone(700 + (seen % 5) * 110, 0.06, { type: 'triangle', to: 380, gain: 0.12 });
    if (kind === 'gutter' && !text) noise(0.4, 220, 0.7);
    if (kind === 'rail') { tone(180, 0.1, { type: 'triangle', to: 120, gain: 0.3 }); noise(0.05, 700, 0.4); }
    if (kind === 'strike') ({ parade: [392, 494, 392, 494, 587, 494], flamingo: [330, 440, 554, 440, 659, 554], hop: [220, 220, 330, 880, 330, 220], spin: [523, 587, 659, 740, 831, 932] }[frame.last?.[2]] ?? []).forEach((f, i) => tone(f, 0.14, { type: 'square', gain: 0.05, delay: 1.2 + i * 0.17 }));
    if (kind === 'pit') noise(0.25, 160, 0.8);
    if (kind === 'strike' || kind === 'spare' || kind === 'over') { [523, 659, 784, 1047].slice(kind === 'spare' ? 1 : 0).forEach((f, i) => tone(f, 0.32, { type: 'triangle', gain: 0.2, delay: i * 0.1 })); noise(1.3, 1500, 0.3); noise(0.8, 2700, 0.18); }
    if (kind === 'split') tone(300, 0.35, { type: 'triangle', to: 220, gain: 0.15 });
    if (text) {
      toast(text, kind === 'strike' ? 2200 : 1600);
      const p = g.players[frame.turn]; if (!watching && p) send(p.id, { t: 'feel', kind: kind === 'strike' || kind === 'spare' ? 'good' : kind === 'gutter' ? 'bad' : 'hit' });
    }
  }
  const sport = {
    join: (player) => g.join(player), game: g,
    update(dt) {
      dt = Math.min(Math.max(Number(dt) || 0, 0), 0.1);
      if (watching) { mirror.tick(dt); frame = mirror.now() || frame; } else { g.update(dt); frame = g.frame(); }
      for (const e of frame.ev) if (e[0] > seen) { seen = e[0]; onEvent(e); }
      if (frame.ph === 'roll' && !frame.hit && frame.ball && !frame.ball[4]) { rumble -= dt; if (rumble <= 0) { rumble = 0.12; noise(0.2, 130, 0.35); } }
      view.render(frame, dt);
    },
    input(id, msg) { if (!watching && g.input(id, msg) && msg.t === 'bowl') send(id, { t: 'feel', kind: 'hit' }); },
    setConnected(id, on) { g.setConnected(id, on); },
    setHanded(id, handed) { g.setHanded(id, handed); },
    hud() {
      const f = frame, p = g.players[f.turn], c = card(f.rolls[f.turn], g.frames), wait = Math.ceil(75 - f.t);
      return {
        title: `${short ? 'Ball' : 'Frame'} ${(f.ph === 'result' ? card(f.rolls[f.turn].slice(0, -1), g.frames) : c).index + 1} of ${g.frames}`, info: f.ph === 'result' && f.last ? f.last[1] : c.fresh ? 'All ten pins' : `${f.pins.length} pin${f.pins.length === 1 ? '' : 's'} left`,
        scores: g.players.map((q, i) => ({ name: q.name, color: q.color, text: String(card(f.rolls[i], g.frames).soFar), active: i === f.turn, off: !f.on[i], done: card(f.rolls[i], g.frames).done })),
        to: f.turn, away: f.ph === 'ready' ? `${p.name} is bowling` : f.ph === 'intro' ? `${p.name} is up` : '',
        prompt: f.ph === 'ready' ? (wait <= 15 ? `${p.name}, bowl within ${wait} seconds` : `${p.name}, aim and swing`) : f.ph === 'intro' ? `${p.name} is up` : '',
      };
    },
    phoneState(id) {
      const p = g.players.find((q) => q.id === id), out = { yourTurn: false, detect: null, prompt: 'Watch the big screen', status: '', buttons: [] };
      if (!p) return out;
      out.status = `${g.card(p).soFar} points`;
      if (g.phase === 'over') { out.prompt = 'Game over'; return out; }
      if (p !== g.current) { out.prompt = `${g.current.name} is bowling`; return out; }
      const ready = g.phase === 'ready';
      return { ...out, yourTurn: ready, detect: ready || g.phase === 'intro' ? 'bowl' : null, prompt: ready ? 'Hold the button, swing, let go' : g.phase === 'intro' ? 'You’re up' : g.last?.text || 'Rolling', buttons: ready || g.phase === 'intro' ? BUTTONS.map((b) => ({ ...b })) : [] };
    },
    result: () => (watching ? final : g.result()),
    stats: () => (watching ? null : g.stats()),
    snapshot: () => ({ ...g.frame(), res: g.result() }),
    applySnapshot(s) {
      if (!watching || !s?.ev) return;
      const last = s.ev.at(-1)?.[0] || 0;
      if (!started || last < seen) { seen = last; started = true; }    // joined late, or the host started again
      final = s.res || null; mirror.push(s);
    },
    resize: () => view.resize(), dispose: () => view.dispose(), debug: g, view,
  };
  // Beside the lane, never on it.
  const beside = (u, v) => [(u < 0.5 ? -1 : 1) * (1.05 + ((u * 2) % 1) * 0.5), 0.02, -2 - v * 5];
  return withWaiting(sport, { players: g.players, canvas, sound, watching, root: view.stage.scene, size: 0.5, land: beside, from: (u, v) => { const [x, , z] = beside(u, v); return [x * 3, 1.5, z + 1]; } });
}
