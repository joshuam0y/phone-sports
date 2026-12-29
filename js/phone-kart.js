import { BODIES, COLOURS, WHEEL_KINDS, EXTRAS } from './sports/kart-core.js';

const LOOK_KEY = 'pocket-kart-look';
const PARTS = [['body', 'Car', BODIES], ['colour', 'Colour', COLOURS.map((c) => c[0])], ['wheels', 'Wheels', WHEEL_KINDS], ['extra', 'Extra', EXTRAS]];
function savedLook() { try { return JSON.parse(localStorage.getItem(LOOK_KEY)) ?? {}; } catch { return {}; } }
function saveLook(v) { try { localStorage.setItem(LOOK_KEY, JSON.stringify(v)); } catch { /* private mode */ } }

// The phone while somebody drives a kart: a little wheel and two very big buttons, one under each thumb.
// The phone is held sideways. When the page does not turn along (rotation lock), the buttons and words turn instead.
const SEND_MS = 45, STILL_MS = 400; // steering is told when it changes, and now and then anyway

/** button(id): pressed. steer(x): tell the big screen. sound: {tone}. */
export function createKartPad({ make, button, steer, sound, leave }) {
  const pad = make(`<section id="kartPad" hidden aria-label="Kart controls">
    <button type="button" data-id="drift"><span><b>Drift</b><small>tap in a bend</small></span></button>
    <div id="kartMid"><div><i id="kartWheel" aria-hidden="true"></i><b id="kartPlace"></b><small id="kartTip"></small><small id="kartFlipHint">Flick phone toward you to flip!</small><button type="button" id="kartLeave">Menu</button><button type="button" id="kartEnd" hidden>Menu</button></div></div>
    <button type="button" data-id="item"><span><b>Item</b><small></small></span></button></section>`);
  document.body.append(pad);
  const [drift, , item] = pad.children, mid = pad.children[1], wheel = pad.querySelector('#kartWheel'), place = pad.querySelector('#kartPlace'), tip = pad.querySelector('#kartTip');
  const word = item.querySelector('b'), more = item.querySelector('small'), set = (n, v) => { if (n.textContent !== v) n.textContent = v; };
  const slide = drift.querySelector('b'), how = drift.querySelector('small'), buzz = (ms) => { try { navigator.vibrate?.(ms); } catch { /* iPhones have none */ } };
  /** A button lights up, with a sound of its own: there is no time to read while driving. */
  const light = (b, on, low, high) => { if ((b.dataset.ready === 'true') === on) return; b.dataset.ready = String(on); if (on) { sound.tone(low, high, 0.14, 0.3); buzz(40); } };
  let sentAt = 0, sent = 9, sentLean = 9, shown = 0, side = 0, away = false;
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


  // ---------- the garage: pick a kart before the race ----------
  const garage = make(`<section id="kartGarage" hidden aria-label="Make your kart"><h2>Make your kart</h2><p id="garageLeft"></p>
    <div id="garageParts">${PARTS.map(([part, name]) => `<div class="gRow" data-part="${part}"><button type="button" data-step="-1" aria-label="Previous ${name}">‹</button><span><small>${name}</small><b></b></span><button type="button" data-step="1" aria-label="Next ${name}">›</button></div>`).join('')}</div>
    <div id="garageModes"><button type="button" data-mode="steer"><small>Steering</small><b></b></button><button type="button" data-mode="drift"><small>Drift</small><b></b></button></div>
    <button type="button" id="garageDone">Done</button><p id="garageNote">Change anything until the race starts.</p></section>`);
  document.body.append(garage);
  const look = { body: 0, colour: -1, wheels: 0, extra: 0, auto: true, driftAuto: true, ...savedLook() };
  let inGarage = false, sentLook = false;
  const counts = { body: BODIES.length, colour: COLOURS.length, wheels: WHEEL_KINDS.length, extra: EXTRAS.length };
  function paintGarage() {
    for (const [part, , names] of PARTS) {
      const i = look[part], b = garage.querySelector(`.gRow[data-part="${part}"] b`);
      b.textContent = part === 'colour' && i < 0 ? 'My colour' : names[i] ?? names[0];
      b.style.color = part === 'colour' && i >= 0 ? COLOURS[i][1] : '';
    }
    garage.querySelector('[data-mode=steer] b').textContent = look.auto ? 'Automatic' : 'Manual';
    garage.querySelector('[data-mode=drift] b').textContent = look.driftAuto ? 'Automatic' : 'Manual';
  }
  const tell = () => { saveLook({ body: look.body, colour: look.colour, wheels: look.wheels, extra: look.extra, auto: look.auto, driftAuto: look.driftAuto }); };
  function sendLook() {
    for (const [part] of PARTS) if (look[part] >= 0) button(`look:${part}:${look[part]}`);
    button(look.auto ? 'steer:auto' : 'steer:manual'); button(look.driftAuto ? 'driftmode:auto' : 'driftmode:manual');
  }
  garage.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    sound.tone(520, 700, 0.05, 0.16);
    const row = b.closest('.gRow');
    if (row) { const part = row.dataset.part, n = counts[part], step = Number(b.dataset.step), from = look[part] < 0 ? (step > 0 ? -1 : 0) : look[part]; look[part] = ((from + step) % n + n) % n; button(`look:${part}:${look[part]}`); }
    else if (b.dataset.mode === 'steer') { look.auto = !look.auto; button(look.auto ? 'steer:auto' : 'steer:manual'); }
    else if (b.dataset.mode === 'drift') { look.driftAuto = !look.driftAuto; button(look.driftAuto ? 'driftmode:auto' : 'driftmode:manual'); }
    else if (b.id === 'garageDone') { button('done'); garage.dataset.done = 'true'; }
    tell(); paintGarage();
  });
  paintGarage();

  return {
    get open() { return !pad.hidden; },
    get shopping() { return inGarage && !garage.hidden; },
    /** play: what the big screen says. on: the race wants this phone, and nothing lies on top. */
    paint(play, on) {
      if (!on) { away = away && Boolean(play); pad.hidden = true; if (inGarage) { inGarage = false; garage.hidden = true; } return; }
      if (away) { garage.hidden = true; return; } // the player looks at the menu
      if (inGarage) garage.hidden = false;
      const shop = Boolean(play?.buttons?.some((b) => b.id === 'done'));
      if (shop !== inGarage) { inGarage = shop; garage.hidden = !shop; if (shop) { sentLook = false; garage.dataset.done = 'false'; } }
      if (shop) {
        pad.hidden = true;
        if (!sentLook) { sentLook = true; sendLook(); }
        const left = /\d+/.exec(play.status ?? '')?.[0];
        garage.querySelector('#garageLeft').textContent = garage.dataset.done === 'true' ? `Done! ${left ? `The race starts in ${left} seconds, or sooner` : 'The race starts soon'}` : `Pick what you like, then tap Done.${left ? ` Starts in ${left} seconds.` : ''}`;
        return;
      }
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
      const x = Math.round(wheelNow.steer * 100) / 100, lean = Math.round((wheelNow.lean ?? 0) * 100) / 100;
      if ((now - sentAt >= SEND_MS && (Math.abs(x - sent) >= 0.02 || Math.abs(lean - sentLean) >= 0.03)) || now - sentAt >= STILL_MS) { sentAt = now; sent = x; sentLean = lean; steer(x, lean); }
      if (wheelNow.pulled?.() && !inGarage) button('drift');
      if (wheelNow.flicked?.() && !inGarage) button('flip');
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
