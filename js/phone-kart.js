// The phone while somebody drives a kart: a little wheel and two very big buttons, one under each thumb.
// The phone is held sideways. When the page does not turn along (rotation lock), the buttons and words turn instead.
const SEND_MS = 45, STILL_MS = 400; // steering is told when it changes, and now and then anyway

/** button(id): pressed. steer(x): tell the big screen. sound: {tone}. */
export function createKartPad({ make, button, steer, sound, leave }) {
  const pad = make(`<section id="kartPad" hidden aria-label="Kart controls">
    <button type="button" data-id="drift"><span><b>Drift</b><small>tap in a bend</small></span></button>
    <div id="kartMid"><div><i id="kartWheel" aria-hidden="true"></i><b id="kartPlace"></b><small id="kartTip"></small><button type="button" id="kartLeave">Menu</button><button type="button" id="kartEnd" hidden>Menu</button></div></div>
    <button type="button" data-id="item"><span><b>Item</b><small></small></span></button></section>`);
  document.body.append(pad);
  const [drift, , item] = pad.children, mid = pad.children[1], wheel = pad.querySelector('#kartWheel'), place = pad.querySelector('#kartPlace'), tip = pad.querySelector('#kartTip');
  const word = item.querySelector('b'), more = item.querySelector('small'), set = (n, v) => { if (n.textContent !== v) n.textContent = v; };
  const slide = drift.querySelector('b'), how = drift.querySelector('small'), buzz = (ms) => { try { navigator.vibrate?.(ms); } catch { /* iPhones have none */ } };
  /** A button lights up, with a sound of its own: there is no time to read while driving. */
  const light = (b, on, low, high) => { if ((b.dataset.ready === 'true') === on) return; b.dataset.ready = String(on); if (on) { sound.tone(low, high, 0.14, 0.3); buzz(40); } };
  let sentAt = 0, sent = 9, shown = 0, side = 0, away = false;
  for (const b of [drift, item]) {
    b.addEventListener('pointerdown', (e) => { // at once, and for both thumbs together: a click would come late
      e.preventDefault();
      if (b.dataset.off === 'true') return;
      button(b.dataset.id); b.dataset.down = 'true'; sound.tone(b === drift ? 420 : 700, b === drift ? 620 : 900, 0.06, 0.16);
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(type, () => { b.dataset.down = 'false'; });
    b.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  }
  pad.addEventListener('contextmenu', (e) => e.preventDefault());
  pad.querySelector('#kartLeave').onclick = () => { away = true; pad.hidden = true; leave(); };

  return {
    get open() { return !pad.hidden; },
    /** play: what the big screen says. on: the race wants this phone, and nothing lies on top. */
    paint(play, on) {
      if (!on) { away = away && Boolean(play); pad.hidden = true; return; }
      if (away) return; // the player looks at the menu
      pad.hidden = false;
      const held = play.buttons?.find((b) => b.id === 'item');
      item.dataset.off = String(!held); set(word, held ? 'Use' : 'Item'); set(more, held ? String(held.label).slice(0, 30) : 'drive into a box');
      const d = String(play.buttons?.find((b) => b.id === 'drift')?.label ?? 'Drift').slice(0, 12), now = d !== 'Drift';
      set(slide, d); set(how, d === 'Boost!' ? 'steer straight' : now ? 'tap now' : 'tap in a bend');
      light(item, Boolean(held), 660, 1320); light(drift, now, 520, 1040);
      set(place, String(play.status ?? '').slice(0, 40)); pad.dataset.tip = String(play.prompt ?? '').slice(0, 60);
    },
    back() { away = false; },
    /** After every reading of the motion sensors. */
    moved(wheelNow, now) {
      const x = Math.round(wheelNow.steer * 100) / 100;
      if ((now - sentAt >= SEND_MS && Math.abs(x - sent) >= 0.02) || now - sentAt >= STILL_MS) { sentAt = now; sent = x; steer(x); }
      if (pad.hidden || now - shown < 33) return;
      shown = now;
      // Does the page lie the same way as the phone? If it stands upright, turn what is on it.
      const tall = innerHeight > innerWidth, want = tall ? (wheelNow.side > 0 ? 'left' : 'right') : 'flat';
      if (want !== side) { side = want; pad.dataset.side = want; }
      wheel.style.transform = `rotate(${Math.round(x * 75)}deg)`;
      set(tip, wheelNow.sideways ? pad.dataset.tip ?? '' : 'Turn the phone sideways, like a wheel');
      mid.dataset.warn = String(!wheelNow.sideways);
    },
  };
}
