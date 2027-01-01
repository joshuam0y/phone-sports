// The phone while somebody tries a move before the game: big words, what to change, the moving player when it does not work,
// and then a button to go on, so nobody gets stuck. Everybody tries it: there is no Skip. What counts as done is in try-moves.js.
import { browserTurn, pageBox, pagePoint, pageSize } from './upright.js';
import { iconOf, sportById } from './catalog.js';
import { clipOf, createTry } from './try-moves.js';

const PAD = { hold: ['Hold here', 'swing, then let go'], tap: ['Tap anywhere', ''], slide: ['Slide here', 'left and right'], hand: ['', ''] };
const TURN = '<svg class="turn" viewBox="0 0 64 64" aria-hidden="true"><rect x="20" y="7" width="24" height="50" rx="5" fill="#fffdf3"/><rect x="23" y="12" width="18" height="38" rx="2" fill="#22b8c4"/><circle cx="32" cy="53.5" r="1.8" fill="#3a2470"/></svg>'; // a phone that lies down
const HELD = { bowl: 'swing, then let go', dart: 'flick, then let go', bow: 'keep still, then let go' };
const SWINGING = 220, AFTER = 350; // deg/s and ms: a touch in the middle of a swing is the grip, not the finger

/** look(): this player's {avatar, color}. onMove(id): they are at this one. onPoint(x, y): where the phone points. prepare(detector): the middle it was lined up with. onDone(n). */
export function createTrySheet({ make, setText, look, sound, onMove, onPoint, prepare, onDone }) {
  const box = make(`<section id="tryIt" role="dialog" aria-modal="true" aria-labelledby="tryMoveWords" hidden><div>
    <header><b id="tryMoveCount"></b></header>
    <div id="tryMoveSay"><h2 id="tryMoveWords" role="status"></h2><p id="tryMoveHint" role="status"></p></div>
    <div id="tryMoveStage" aria-hidden="true"></div>
    <button type="button" id="tryMoveNext" class="big" hidden>Go on</button>
    <div id="tryMovePad"><b></b><small></small></div></div></section>`);
  document.body.append(box);
  const q = (id) => box.querySelector(id), words = q('#tryMoveWords'), hint = q('#tryMoveHint'), stage = q('#tryMoveStage'), pad = q('#tryMovePad');
  let go = null, game = null, timer = null, coach = null, ticket = 0, painted = '', showing = '', fastAt = -Infinity, finger = null, at = null, lying = 0, side = 'flat';
  const clock = () => performance.now(), busy = () => clock() - fastAt < AFTER;

  function stopCoach() { ticket++; try { coach?.dispose(); } catch { /* half built */ } coach = null; }
  async function player(id) {
    const clip = clipOf(id);
    if (coach) { try { coach.show(clip, game.handed === 'left'); return; } catch { /* a new one, then */ } }
    stopCoach(); const mine = ticket;
    try {
      const { createCoach } = await import('./coach.js'); if (mine !== ticket) return;
      const canvas = document.createElement('canvas'); stage.replaceChildren(canvas);
      coach = createCoach(canvas, look()); coach.show(clip, game.handed === 'left');
    } catch (err) { console.warn(err); if (mine === ticket) { stopCoach(); picture(); } } // no 3D on this phone
  }
  const picture = () => { stage.innerHTML = ['wide', 'roomy'].includes(go?.state.id) ? TURN : iconOf(sportById(game.sport), sportById(game.sport).modes.find((m) => m.id === game.mode)); }; // our own drawing

  function paint() {
    if (!go) return;
    const s = go.state; if (s.phase === 'done') { finish(); return; }
    const m = s.move, yes = s.phase === 'yes', key = [s.i, s.phase, s.hint, s.help, s.holding].join('|');
    if (key === painted) return;
    const before = painted.split('|'); painted = key;
    if (before[0] !== String(s.i)) { onMove(s.id); prepare(s.detector); }
    if (yes && before[1] !== 'yes') { navigator.vibrate?.(60); sound.tone(660, 990, 0.12, 0.3); sound.tone(990, 1320, 0.16, 0.26, 0.12); }
    else if (s.hint && before[2] !== s.hint) { navigator.vibrate?.([30, 50, 30]); sound.tone(300, 240, 0.12, 0.18); }
    box.dataset.yes = String(yes); box.dataset.down = String(s.holding);
    setText(q('#tryMoveCount'), s.total > 1 ? `Try it · ${s.i + 1} of ${s.total}` : 'Try it');
    setText(words, yes ? 'That’s it!' : m.say); setText(hint, yes ? '' : s.hint);
    q('#tryMoveNext').hidden = !(s.help || m.page) || yes; setText(q('#tryMoveNext'), m.page ? 'Keep it upright' : 'Go on');
    const kind = m.pad ?? 'hand', [big, small] = m.words ?? PAD[kind];
    pad.hidden = kind === 'hand'; pad.dataset.kind = kind; box.dataset.kind = kind;
    setText(pad.firstElementChild, s.holding ? 'Keep holding' : big); setText(pad.lastElementChild, HELD[m.detect] ?? small);
    const turn = s.id === 'wide' || m.page, want = turn ? 'turn' : (s.help && !yes) || (kind === 'hand' && m.detect !== 'steer') ? s.id : 'picture'; // a movement of the arm is shown at once, a button needs no player
    if (want !== showing) { showing = want; if (want === 'picture' || want === 'turn') { stopCoach(); picture(); } else player(want); }
  }
  /** A phone that keeps its page upright while it is held as a wheel: the words turn with it. */
  function lie(detector, now) {
    const { w, h } = pageSize(), tall = h > w;
    if (!tall || !detector || detector.kind !== 'steer' || !detector.sideways || !detector.seen) lying = now;
    const want = !tall ? 'flat' : now - lying > 700 ? (detector.side > 0 ? 'left' : 'right') : { 90: 'left', '-90': 'right' }[browserTurn()] ?? 'flat';
    if (want !== side) { side = want; box.dataset.side = want; coach?.resize(); }
  }
  function finish() { const { n } = game; close(); onDone(n); }
  function close() { if (!go) return; go.skip(); go = null; clearInterval(timer); stopCoach(); stage.replaceChildren(); finger = null; box.hidden = true; }

  const step = (what) => { if (!go) return; what(go, clock()); paint(); };
  q('#tryMoveNext').onclick = () => { if (!busy()) step((g, t) => g.next(t)); };
  box.addEventListener('pointerdown', (e) => {
    if (!go || finger !== null || e.target.closest('button')) return;
    const { pad: kind } = go.state.move ?? {};
    if (!kind || (kind === 'hold' && !e.target.closest('#tryMovePad'))) return;
    e.preventDefault(); finger = e.pointerId; at = pagePoint(e);
    try { box.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    step((g, t) => g.press(t));
  });
  box.addEventListener('pointermove', (e) => {
    if (e.pointerId !== finger || !at) return;
    const p = pagePoint(e), by = Math.hypot(p.x - at.x, p.y - at.y) / Math.max(1, pad.clientWidth || pageSize().w); at = p;
    pad.style.setProperty('--x', `${Math.max(0, Math.min(100, ((p.x - pageBox(pad).left) / Math.max(1, pad.clientWidth)) * 100))}%`);
    step((g, t) => g.slide(by, t));
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) box.addEventListener(type, (e) => { if (e.pointerId !== finger) return; finger = null; step((g, t) => g.release(t, type !== 'pointerup')); });
  // iOS would otherwise answer a long press with a magnifier or a menu.
  box.addEventListener('touchstart', (e) => { if (!e.target.closest('button')) e.preventDefault(); }, { passive: false });
  box.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('resize', () => { try { coach?.resize(); } catch { /* next time */ } });

  return {
    get open() { return go !== null; },
    get n() { return game?.n ?? null; },
    /** The movement they are at: a name from motion.js. null: this one is about turning the page. */
    get detect() { const m = go?.state.move; return !m || m.page ? null : m.detect ?? null; },
    close,
    /** next: {n, sport, mode, short, handed, strength} */
    start(next) {
      close(); game = next; painted = showing = ''; side = 'flat'; box.dataset.side = side; lying = clock();
      box.style.setProperty('--c', sportById(game.sport).color);
      go = createTry({ ...next, upright: pageSize().h > pageSize().w, now: clock() }); box.hidden = false; paint();
      timer = setInterval(() => step((g, t) => { if (pageSize().w > pageSize().h) g.turned(t); g.tick(t); }), 100);
    },
    push(sample) {
      if (!go) return;
      if (Math.hypot(sample?.rx, sample?.ry, sample?.rz) > SWINGING) fastAt = clock();
      const { detector } = go; if (detector?.kind === 'steer' && Number.isFinite(sample?.gx)) detector.seen = true;
      go.push(sample, clock());
      if (detector?.kind === 'hunt' && detector.point) onPoint(detector.point.x, detector.point.y);
      if (detector?.kind === 'steer') { lie(detector, clock()); if (showing === 'picture') stage.style.setProperty('--turn', `${Math.round(detector.steer * 60)}deg`); }
      paint();
    },
  };
}
