// Baseball: Home Run Derby, and a game of one, three or five innings. See docs/SPORTS.md.
import { lineFor } from '../announcer.js';
import { createBaseball, MODES, PITCHES, PERFECT, THROWS } from './baseball-core.js';
import { createBaseballScene } from './baseball-scene.js';
import { Mirror } from './baseball-kit.js';
import { createBat } from './court-near.js';

export const SPORTS = [{ id: 'baseball', name: 'Baseball', blurb: 'Pitch and bat, or just swing for home runs.', controller: 'bat', minPlayers: 1, maxPlayers: 8, modes: MODES.map((m) => ({ ...m })) }];

const count = (n, word, more = `${word}s`) => `${n} ${n === 1 ? word : more}`;

const SQUARES = ['High left', 'High', 'High right', 'Left', 'Middle', 'Right', 'Low left', 'Low', 'Low right'];
const nth = (n) => `${n}${['st', 'nd', 'rd'][n - 1] ?? 'th'}`;

/** Two small drawings over the game, made from the frame alone, so that every computer shows the same:
 * the bases with who stands on them, and how early or late the last swing was. */
function createBoard(g) {
  const hud = document.getElementById('arcadeHud'), home = hud?.querySelector('.ac-title'); if (!home) return { paint() {}, dispose() {} };
  const make = (cls, html) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d; }; // fixed markup; names only ever become text
  const at = [[122, 78], [82, 38], [42, 78]], words = [[142, 84, 'start'], [104, 30, 'start'], [4, 118, 'start']];
  const bases = make('ball-bases', `<svg viewBox="0 0 240 124" aria-hidden="true"><path d="M82 118 122 78 82 38 42 78Z" fill="none" stroke="#c9b98a" stroke-width="5"/>${at.map(([x, y]) => `<rect x="${x - 13}" y="${y - 13}" width="26" height="26" rx="4" transform="rotate(45 ${x} ${y})"/>`).join('')}<path d="M74 110h16v8l-8 6-8-6Z" fill="#fff" stroke="#8f8253" stroke-width="2"/>${words.map(([x, y, a]) => `<text x="${x}" y="${y}" text-anchor="${a}"></text>`).join('')}${'<circle r="9"/>'.repeat(4)}</svg>`);
  const timing = make('ball-timing', '<b></b><div><i></i></div><p><span>Early</span><span>On time</span><span>Late</span></p>'); timing.hidden = true;
  if (!g.derby) home.append(bases); hud.append(timing);
  const squares = [...bases.querySelectorAll('rect')], names = [...bases.querySelectorAll('text')], dots = [...bases.querySelectorAll('circle')]; let was = '', shown = '';
  return {
    paint(f) {
      // While the ball is in play everybody on the bases is a dot that runs along; in between the bases themselves light up.
      const live = !g.derby && (f.ph === 'play' || f.ph === 'result' && f.play), at = live ? [0, 0, 0] : f.bases, key = `${f.half}${at}`;
      if (!g.derby) dots.forEach((d, i) => { const r = live && f.run[i]; d.style.display = r ? '' : 'none'; if (r) { d.setAttribute('cx', 82 + r[1] * 2.065); d.setAttribute('cy', 118 + r[2] * 2.065); d.style.fill = r[5] >= 0 ? g.players[r[5]]?.color : g.teams[f.half].color; } });
      if (!g.derby && key !== was) {
        was = key;
        at.forEach((b, i) => {
          const p = g.players[b - 2], color = b ? p?.color ?? g.teams[f.half].color : '#fffdf3';
          squares[i].style.fill = color; squares[i].toggleAttribute('data-on', b > 0); names[i].textContent = b ? (p ? p.name.slice(0, 9) : ['1st', '2nd', '3rd'][i]) : ''; names[i].style.fill = b ? color : '';
        });
      }
      const s = f.swing, on = s && f.bat >= 0 && (f.ph === 'pitch' && !s[2] || f.ph === 'play' && f.t < 1.7 || f.ph === 'result' && !f.play), say = on ? `${s[3]}|${s[4]}` : '';
      if (say === shown) return; shown = say; timing.hidden = !on; if (!on) return;
      const err = s[3], perfect = Math.abs(err) < PERFECT;
      timing.dataset.how = perfect ? 'perfect' : s[2] ? 'good' : 'miss';
      timing.firstElementChild.textContent = `${perfect ? 'PERFECT!' : Math.abs(err) < 0.1 ? (err < 0 ? 'A little early' : 'A little late') : err < 0 ? 'Too early' : 'Too late'}${s[4] ? ` · ${s[4]} mph` : ''}`;
      timing.querySelector('i').style.left = `${50 + Math.max(-1, Math.min(1, err / 0.2)) * 48}%`;
    },
    dispose() { bases.remove(); timing.remove(); },
  };
}

export function createSport({ mode = 'derby', canvas, players, send = () => {}, toast = () => {}, sound, random = Math.random, watching = false, started: first, here = () => null, lead = () => 0, game }) {
  const g = game ?? createBaseball({ mode, players, random, started: first }), derby = g.derby;
  const view = createBaseballScene(canvas, { derby, each: g.each, innings: g.innings, players: g.players, teams: g.teams });
  const mirror = watching ? new Mirror(['ball', 'clock', 't', 'swing', 'field', 'aim'], ['run']) : null;
  const tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a);
  const board = createBoard(g);
  // On a friend's computer: whoever bats here swings at once, see court-near.js.
  const bat = createBat();
  function near(pid, msg) { const late = lead(pid), f = frame; if (late && msg.t === 'bat' && f.ph === 'pitch' && f.pitch && !f.swing && !bat.busy && g.players[f.bat]?.id === pid) bat.tell(Math.max(late + 0.07, f.pitch[3] - 0.05 - f.clock)); }
  let frame = g.frame(), ticks = 9, seen = g.joined ? g.eventId : 0, final = null, started = false;

  const cheer = (v) => { noise(1.6, 1400, 0.3 * v); noise(1.1, 2600, 0.2 * v); };
  function onEvent([, kind, text]) {
    view.event(kind, frame);
    sound?.announce?.(lineFor('baseball', kind, text));
    if (kind.startsWith('feel-')) { if (!watching) send(text, { t: 'feel', kind: kind.slice(5), say: g.tip }); return; }
    if (kind === 'call') { tone(text === 'SAFE!' ? 880 : 300, 0.25, { type: 'triangle', gain: 0.25, to: text === 'SAFE!' ? 1100 : 180 }); cheer(0.7); }
    if (kind === 'moment') { cheer(0.45); for (let i = 0; i < 6; i++) noise(0.05, 1500, i % 3 ? 0.35 : 0.5); }
    if (kind === 'pitch') { ticks = 0; noise(0.2, 700, 0.25); if (derby) tone(160, 0.14, { type: 'triangle', to: 70, gain: 0.3 }); }
    if (kind === 'crack') { noise(0.07, 2300, 1); tone(980, 0.13, { type: 'triangle', to: 240, gain: 0.45 }); if (Math.abs(frame.swing?.[3] ?? 1) < PERFECT) { noise(0.12, 900, 1); tone(150, 0.22, { to: 60, gain: 0.5 }); } }
    if (kind === 'tap') { noise(0.06, 1200, 0.6); tone(420, 0.09, { type: 'triangle', to: 180, gain: 0.3 }); }
    if (kind === 'whoosh') noise(0.22, 900, 0.4);
    if (kind === 'strike' || kind === 'ball' || kind === 'strikeout') noise(0.06, 500, 0.7);
    if (kind === 'homer') { cheer(1); [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.35, { type: 'triangle', gain: 0.2, delay: i * 0.11 })); }
    if (kind === 'hit') { cheer(0.6); tone(660, 0.2, { type: 'triangle', gain: 0.15, to: 880 }); }
    if (kind === 'out' || kind === 'strikeout') tone(330, 0.3, { type: 'triangle', gain: 0.15, to: 200, delay: 0.1 });
    if (kind === 'over') cheer(1);
    if (text) toast(text, frame.off ? 3800 : kind === 'homer' ? 2300 : kind === 'change' ? 2000 : kind === 'say' || kind === 'call' || kind === 'moment' ? 1100 : kind === 'ball' || kind === 'strike' || kind === 'foul' ? 1000 : 1600);
    if (!watching && kind === 'homer' && g.batter) send(g.batter.id, { t: 'feel', kind: 'good' });
    if (!watching && kind === 'strikeout' && g.batter) send(g.batter.id, { t: 'feel', kind: 'bad', say: 'Struck out' });
    if (!watching && g.pitcher && (kind === 'strikeout' || kind === 'strike' || kind === 'homer')) send(g.pitcher.id, { t: 'feel', kind: kind === 'homer' ? 'bad' : 'good', say: kind === 'homer' ? 'They got that one' : kind === 'strikeout' ? 'You struck them out!' : `Strike! ${frame.pitch?.[4] ?? g.pitch?.mph} mph` });
  }

  /** Two soft ticks and a higher one as the pitch arrives: a swing has a rhythm, also for who does not see the ring well. */
  function rhythm(f) {
    if (f.ph !== 'pitch' || !f.pitch || f.bat < 0 || f.swing) return;
    const left = f.pitch[3] - f.clock, due = left < 0.03 ? 3 : left < 0.27 ? 2 : left < 0.51 ? 1 : 0;
    if (due > ticks) { ticks = due; tone(due === 3 ? 880 : 560, 0.06, { type: 'triangle', gain: due === 3 ? 0.16 : 0.1 }); }
  }
  const batName = (f) => (f.bat >= 0 ? g.players[f.bat].name : 'Computer');
  const speed = (f) => (f.pitch ? `${PITCHES[f.pitch[0]].name}, ${f.pitch[4]} mph` : '');
  /** On a friend's screen places glide between two frames, but what somebody does, and who it is, is the newest. */
  function settle() {
    const b = mirror.b; if (!b || frame === b) return;
    if (frame.field && b.field) frame.field = frame.field.map((r, i) => [r[0], r[1], b.field[i][2]]);
    frame.run = frame.run.map((r, i) => [b.run[i][0], r[1], r[2], ...b.run[i].slice(3)]);
  }
  return {
    join: (player) => g.join(player), game: g,
    update(dt) {
      dt = Math.min(Math.max(Number(dt) || 0, 0), 0.1);
      if (watching) { mirror.tick(dt); frame = mirror.now() || frame; settle(); } else { g.update(dt); frame = g.frame(); }
      for (const e of frame.ev) if (e[0] > seen) { seen = e[0]; onEvent(e); }
      g.shown = watching && bat.busy ? { ...frame, swing: bat.at(frame.swing, frame.ph === 'pitch', dt) } : frame; rhythm(frame); view.render(g.shown, dt); board.paint(frame);
    },
    input(id, msg, lag = 0) { if (!watching) g.input(id, msg, lag); },
    ...(watching && { near }),
    setConnected(id, on) { g.setConnected(id, on); },
    setLate(id, s) { const p = g.players.find((q) => q.id === id); if (p) p.far = Math.min(0.5, Math.max(0, s)); }, // the catcher waits that much longer for them
    setHanded(id, handed) { g.setHanded(id, handed); },
    hud() {
      const f = frame, at = here(), ours = (i) => i >= 0 && (!at || at.has(i)), early = f.ph === 'ready' || f.ph === 'windup', result = f.ph === 'result' && !f.play;
      const prompt = early ? (ours(f.bat) ? `${batName(f)}, watch the ring` : ours(f.pit) && f.ph === 'ready' ? `${g.players[f.pit].name}, tap a square on your phone, then throw` : 'Here comes the pitch')
        : f.ph === 'pitch' ? (ours(f.bat) ? 'Swing when the ring closes!' : f.bat >= 0 ? '' : speed(f)) : !result ? '' : !watching && ours(f.bat) && f.swing && g.tip ? g.tip : derby ? '' : speed(f);
      if (derby) return {
        title: 'Home Run Derby', info: f.bat >= 0 && f.derby ? `Pitch ${Math.min(g.each, f.derby[f.bat][0] + (f.ph === 'result' ? 0 : 1))} of ${g.each}` : '',
        scores: g.players.map((p, i) => ({ name: p.name, color: p.color, text: count(f.derby[i][1], 'home run'), active: i === f.bat, off: !f.on[i], done: f.derby[i][0] >= g.each })), prompt,
      };
      return {
        title: `${f.half ? 'Bottom' : 'Top'} of the ${nth(f.inn)}`, info: `${count(f.b, 'ball')}, ${count(f.s, 'strike')}, ${f.outs} out`,
        scores: g.teams.map((t, i) => ({ name: t.short, color: t.color, text: String(f.runs[i]), active: i === f.half, off: t.members.length > 0 && t.members.every((k) => !f.on[k]) })), prompt,
      };
    },
    phoneState(id) {
      const p = g.players.find((q) => q.id === id), out = { yourTurn: false, detect: null, prompt: 'Watch the big screen', status: '', buttons: [] };
      if (!p) return out;
      const i = g.players.indexOf(p); out.handed = p.side > 0 ? 'right' : 'left';
      out.status = derby ? `${count(p.homers, 'home run')}, ${count(g.each - p.pitches, 'pitch', 'pitches')} left` : g.teams.map((t) => `${t.short} ${t.runs}`).join(' : ');
      if (g.phase === 'over') { out.prompt = 'Game over'; return out; }
      if (g.seat.bat === i) {
        Object.assign(out, { yourTurn: true, detect: 'bat', prompt: g.phase === 'change' || g.phase === 'intro' ? 'You’re up! Hold the phone like a bat' : 'Swing when the ring closes' });
        if (!derby) out.status = `${count(g.balls, 'ball')}, ${count(g.strikes, 'strike')}, ${g.outs} out`;
        out.buttons = [{ id: 'side', label: p.side > 0 ? 'Bat left-handed' : 'Bat right-handed' }];
      } else if (g.seat.pitch === i) {
        Object.assign(out, { yourTurn: g.phase === 'ready', detect: 'throw', prompt: g.phase === 'ready' ? 'Tap a square, then throw' : ['windup', 'pitch'].includes(g.phase) && p.threw && g.pitch ? `${PITCHES[g.pitch.type].name}, ${g.pitch.mph} mph` : 'Get ready to pitch' });
        out.status = `${count(g.balls, 'ball')}, ${count(g.strikes, 'strike')}, ${g.outs} out`;
        // Only this phone knows the spot and the pitch: whoever bats looks at the same big screen.
        out.buttons = SQUARES.map((label, n) => ({ id: `z${n}`, label, zone: true, on: !p.aim && p.spot[0] === n % 3 - 1 && p.spot[1] === 1 - Math.floor(n / 3) }));
        out.pitches = Object.entries(THROWS).map(([way, w]) => ({ way, how: w.how, label: PITCHES[w.hard].name, ...(w.soft && { soft: `gently: ${PITCHES[w.soft].name}` }), on: p.way === way }));
      } else if (!derby) out.prompt = g.teams[g.half].members.includes(i) ? 'Your team bats: you’re next' : 'Your team is in the field';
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
    resize: () => view.resize(), dispose() { board.dispose(); view.dispose(); }, debug: g, view,
  };
}
