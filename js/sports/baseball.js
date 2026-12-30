// Baseball: Home Run Derby and a three-inning Quick Game. See docs/SPORTS.md.
import { createBaseball, MODES, PITCHES } from './baseball-core.js';
import { createBaseballScene } from './baseball-scene.js';
import { Mirror } from './baseball-kit.js';

export const SPORTS = [{ id: 'baseball', name: 'Baseball', blurb: 'Swing for the lighthouse at Harbour Park.', controller: 'bat', minPlayers: 1, maxPlayers: 8, modes: MODES.map((m) => ({ ...m })) }];

const PLACE_X = ['far left', 'left', 'middle', 'right', 'far right'], PLACE_Y = ['very low', 'low', 'middle', 'high', 'very high'];

export function createSport({ mode = 'derby', canvas, players, send = () => {}, toast = () => {}, sound, random = Math.random, watching = false }) {
  const g = createBaseball({ mode, players, random }), derby = g.derby;
  const view = createBaseballScene(canvas, { derby, each: g.each, players: g.players, teams: g.teams });
  const mirror = watching ? new Mirror(['ball', 'clock', 't', 'swing'], ['field', 'run']) : null;
  const tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a);
  let frame = g.frame(), seen = 0, final = null, started = false;

  const cheer = (v) => { noise(1.6, 1400, 0.3 * v); noise(1.1, 2600, 0.2 * v); };
  function onEvent([, kind, text]) {
    view.event(kind, frame);
    if (kind.startsWith('feel-')) { if (!watching) send(text, { t: 'feel', kind: kind.slice(5), say: g.tip }); return; }
    if (kind === 'pitch') { noise(0.2, 700, 0.25); if (derby) tone(160, 0.14, { type: 'triangle', to: 70, gain: 0.3 }); }
    if (kind === 'crack') { noise(0.07, 2300, 1); tone(980, 0.13, { type: 'triangle', to: 240, gain: 0.45 }); }
    if (kind === 'tap') { noise(0.06, 1200, 0.6); tone(420, 0.09, { type: 'triangle', to: 180, gain: 0.3 }); }
    if (kind === 'whoosh') noise(0.22, 900, 0.4);
    if (kind === 'strike' || kind === 'ball' || kind === 'strikeout') noise(0.06, 500, 0.7);
    if (kind === 'homer') { cheer(1); [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.35, { type: 'triangle', gain: 0.2, delay: i * 0.11 })); }
    if (kind === 'hit') { cheer(0.6); tone(660, 0.2, { type: 'triangle', gain: 0.15, to: 880 }); }
    if (kind === 'out' || kind === 'strikeout') tone(330, 0.3, { type: 'triangle', gain: 0.15, to: 200, delay: 0.1 });
    if (kind === 'over') cheer(1);
    if (text) toast(text, kind === 'homer' ? 2300 : kind === 'change' ? 2200 : kind === 'ball' || kind === 'strike' || kind === 'foul' ? 1000 : 1600);
    if (!watching && kind === 'homer' && g.batter) send(g.batter.id, { t: 'feel', kind: 'good' });
    if (!watching && kind === 'strikeout' && g.batter) send(g.batter.id, { t: 'feel', kind: 'bad' });
  }

  const batName = (f) => (f.bat >= 0 ? g.players[f.bat].name : 'Computer');
  return {
    update(dt) {
      dt = Math.min(Math.max(Number(dt) || 0, 0), 0.1);
      if (watching) { mirror.tick(dt); frame = mirror.now() || frame; } else { g.update(dt); frame = g.frame(); }
      for (const e of frame.ev) if (e[0] > seen) { seen = e[0]; onEvent(e); }
      view.render(frame, dt);
    },
    input(id, msg, lag = 0) { if (!watching) g.input(id, msg, lag); },
    setConnected(id, on) { g.setConnected(id, on); },
    setLate(id, s) { const p = g.players.find((q) => q.id === id); if (p) p.far = Math.min(0.5, Math.max(0, s)); }, // the catcher waits that much longer for them
    setHanded(id, handed) { g.setHanded(id, handed); },
    hud() {
      const f = frame, prompt = f.ph === 'ready' || f.ph === 'windup' ? (g.seat.pitch >= 0 && !watching && f.ph === 'ready' ? `${g.players[g.seat.pitch].name} pitches to ${batName(f)}` : `${batName(f)}, watch the ring`) : f.ph === 'pitch' ? 'Swing when the ring closes!' : !watching && f.bat >= 0 && (f.ph === 'play' || f.ph === 'result') ? g.tip ?? '' : '';
      if (derby) return {
        title: 'Home Run Derby', info: f.bat >= 0 && f.derby ? `Pitch ${Math.min(g.each, f.derby[f.bat][0] + (f.ph === 'result' ? 0 : 1))} of ${g.each}` : '',
        scores: g.players.map((p, i) => ({ name: p.name, color: p.color, text: `${f.derby[i][1]} HR`, active: i === f.bat, off: !f.on[i] })), prompt,
      };
      const on = f.bases.map((b, i) => (b ? ['1st', '2nd', '3rd'][i] : '')).filter(Boolean).join(' and ');
      return {
        title: `${f.half ? 'Bottom' : 'Top'} of inning ${f.inn}`, info: `${f.b} balls, ${f.s} strikes, ${f.outs} out${on ? ` · runner${on.includes('and') ? 's' : ''} on ${on}` : ''}`,
        scores: g.teams.map((t, i) => ({ name: t.short, color: t.color, text: String(f.runs[i]), active: i === f.half, off: t.members.length > 0 && t.members.every((k) => !f.on[k]) })), prompt,
      };
    },
    phoneState(id) {
      const p = g.players.find((q) => q.id === id), out = { yourTurn: false, detect: null, prompt: 'Watch the big screen', status: '', buttons: [] };
      if (!p) return out;
      const i = g.players.indexOf(p); out.handed = p.side > 0 ? 'right' : 'left';
      out.status = derby ? `${p.homers} home run${p.homers === 1 ? '' : 's'}, ${g.each - p.pitches} pitches left` : g.teams.map((t) => `${t.short} ${t.runs}`).join(' : ');
      if (g.phase === 'over') { out.prompt = 'Game over'; return out; }
      if (g.seat.bat === i) {
        Object.assign(out, { yourTurn: true, detect: 'bat', prompt: g.phase === 'change' || g.phase === 'intro' ? 'You are up! Hold the phone like a bat' : 'Swing when the ring closes' });
        if (!derby) out.status = `${g.balls} balls, ${g.strikes} strikes, ${g.outs} out`;
        out.buttons = [{ id: 'side', label: p.side > 0 ? 'Bat left-handed' : 'Bat right-handed' }];
      } else if (g.seat.pitch === i) {
        Object.assign(out, { yourTurn: g.phase === 'ready', detect: 'throw', prompt: g.phase === 'ready' ? 'Pick a pitch, then throw' : 'Get ready to pitch' });
        out.status = `${PITCHES[p.choice].name}, ${p.spot[0] || p.spot[1] ? [PLACE_Y[p.spot[1] + 2], PLACE_X[p.spot[0] + 2]].filter((v) => v !== 'middle').join(' and ') : 'down the middle'}`;
        out.buttons = [...Object.entries(PITCHES).map(([k, v]) => ({ id: k, label: v.name })), { id: 'left', label: 'Left' }, { id: 'right', label: 'Right' }, { id: 'high', label: 'Higher' }, { id: 'low', label: 'Lower' }];
      } else if (!derby) out.prompt = g.teams[g.half].members.includes(i) ? 'Your team bats: you are next' : 'Your team is in the field';
      return out;
    },
    result: () => (watching ? final : g.result()),
    stats: () => (watching ? null : g.stats()),
    snapshot: () => ({ ...g.frame(), res: g.result() }),
    applySnapshot(s) {
      if (!watching || !s?.ev) return;
      const last = s.ev.at(-1)?.[0] || 0;
      if (!started || last < seen) { seen = last; started = true; }    // joined late, or the host started again
      final = s.res || null; g.seat.bat = s.bat; g.seat.pitch = s.pit; mirror.push(s);
    },
    resize: () => view.resize(), dispose: () => view.dispose(), debug: g, view,
  };
}
