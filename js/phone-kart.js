import { showClock } from './clock.js';
import { browserTurn, pageSize } from './upright.js';
import { ART } from './sports/kart-items.js';
import { BODIES, COLOURS, WHEEL_KINDS, EXTRAS } from './sports/kart-core.js';

const LOOK_KEY = 'pocket-kart-look';
const LEVELS = ['easy', 'normal', 'hard'];
const PARTS = [['body', 'Car', BODIES], ['colour', 'Color', COLOURS.map((c) => c[0])], ['wheels', 'Wheels', WHEEL_KINDS], ['extra', 'Extra', EXTRAS]];
function savedLook() { try { return JSON.parse(localStorage.getItem(LOOK_KEY)) ?? {}; } catch { return {}; } }
function saveLook(v) { try { localStorage.setItem(LOOK_KEY, JSON.stringify(v)); } catch { /* private mode */ } }

// The phone while somebody drives a kart: a little wheel and two very big buttons, one under each thumb.
// The phone is held sideways. When the page does not turn along (rotation lock), the buttons and words turn instead.
const SEND_MS = 14, STILL_MS = 400; // steering is told when it changes, and now and then anyway

/** button(id): pressed. steer(x): tell the big screen. sound: {tone}. who(): the player's {avatar, color}. */
export function createKartPad({ make, button: tell1, steer: turn1, ride, sound, leave, who, leads }) {
  // On snow and water there is one big field instead of the two buttons. A tap and a flick are two different things there, each with one meaning,
  // and both are counted, so that a lost message is no lost jump.
  let slope = false, jumps = 0, flicks = 0, leaning = 0;
  const button = (id) => { if (!slope) return tell1(id); if (id === 'drift') jumps++; else if (id === 'flip') flicks++; else return; ride(leaning, jumps, flicks); };
  const steer = (x, lean, up) => { leaning = x; if (slope) ride(x, jumps, flicks); else turn1(x, lean, up); };
  const pad = make(`<section id="kartPad" hidden aria-label="Kart controls">
    <div id="kartTurn" role="status"><svg viewBox="0 0 120 90" aria-hidden="true"><rect x="8" y="10" width="34" height="62" rx="7" fill="none" stroke="currentColor" stroke-width="5" opacity=".45"/><path d="M50 20q26-10 36 12m0 0l2-13m-2 13l-12-5" fill="none" stroke="#ffc36b" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><rect x="52" y="46" width="62" height="34" rx="7" fill="#0f7f86" stroke="currentColor" stroke-width="5"/></svg><b>Turn your phone sideways</b><small>Hold it like a steering wheel</small></div>
    <button type="button" data-id="drift"><span><b>Drift</b><small>tap in a turn</small></span></button>
    <div id="kartMid"><div><i id="kartWheel" aria-hidden="true"></i><b id="kartPlace"></b><small id="kartTip"></small><small id="kartFlipHint">Flick phone toward you to flip!</small><button type="button" id="kartLeave">Menu</button><button type="button" id="kartEnd" hidden>Menu</button></div></div>
    <button type="button" data-id="item"><span><i class="kartPic" aria-hidden="true"></i><b>Item</b><small></small></span></button></section>`);
  document.body.append(pad);
  const [, drift, mid, item] = pad.children, wheel = pad.querySelector('#kartWheel'), place = pad.querySelector('#kartPlace'), tip = pad.querySelector('#kartTip');
  const word = item.querySelector('b'), more = item.querySelector('small'), pic = item.querySelector('.kartPic'), set = (n, v) => { if (n.textContent !== v) n.textContent = v; };
  const slide = drift.querySelector('b'), how = drift.querySelector('small'), buzz = (ms) => { try { navigator.vibrate?.(ms); } catch { /* iPhones have none */ } };
  /** A button lights up, with a sound of its own: there is no time to read while driving. */
  const light = (b, on, low, high) => { if ((b.dataset.ready === 'true') === on) return; b.dataset.ready = String(on); if (on) { sound.tone(low, high, 0.14, 0.3); buzz(40); } };
  let sentAt = 0, sent = 9, sentLean = 9, sentUp = false, shown = 0, side = '', lying = 0, away = false;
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


  // ---------- the garage: see your kart, tap what you like ----------
  const garage = make(`<section id="kartGarage" hidden aria-label="Make your kart">
    <header><h2>Make your kart</h2><p id="garageLeft" class="clock"></p></header>
    <div id="garageStage" aria-hidden="true"></div>
    <div id="garageTabs" role="group" aria-label="What to change">${PARTS.map(([part, name]) => `<button type="button" data-tab="${part}">${name}</button>`).join('')}<button type="button" data-tab="race">Race</button></div>
    <div id="garageParts">${PARTS.map(([part, name, names]) => `<div class="gTiles" data-part="${part}" role="group" aria-label="${name}" hidden>${part === 'colour'
    ? [['My color', 'var(--mine)'], ...COLOURS].map(([word, c], i) => `<button type="button" data-value="${i - 1}"><i style="--c:${c}">${i ? '' : '\u2605'}</i><b>${word}</b></button>`).join('')
    : names.map((word, i) => `<button type="button" data-value="${i}"><canvas width="8" height="8" aria-hidden="true"></canvas><b>${word}</b></button>`).join('')}</div>`).join('')}
    <div id="garageRace" hidden><button type="button" id="garageDrift" role="switch"><span><b></b><small></small></span><i aria-hidden="true"></i></button>
    <div id="garageLevel" role="group" aria-label="How good the computers are" hidden><b>Computers</b>${LEVELS.map((l) => `<button type="button" data-level="${l}">${l[0].toUpperCase()}${l.slice(1)}</button>`).join('')}</div></div></div>
    <button type="button" id="garageDone">Done</button></section>`);
  document.body.append(garage);
  const old = savedLook(), known = (v, n, low) => (Number.isInteger(v) && v >= low && v < n ? v : low);
  const look = { ...Object.fromEntries(PARTS.map(([part, , names]) => [part, known(old[part], names.length, part === 'colour' ? -1 : 0)])), driftAuto: old.driftAuto !== false, level: LEVELS.includes(old.level) ? old.level : 'normal' };
  const stage = garage.querySelector('#garageStage'), autoDrift = garage.querySelector('#garageDrift'), done = garage.querySelector('#garageDone');
  let taken = []; // paints other people have
  let inGarage = false, sentLook = false, tab = 'body', preview = null, opened = false, ticket = 0, drawn = '';
  const mine = () => { const c = who?.().color; return /^#[0-9a-f]{3,8}$/i.test(c ?? '') ? c : '#ff5a36'; };
  const carColour = () => COLOURS[look.colour]?.[1] ?? mine();
  const tell = () => saveLook(look);
  function sendLook() {
    for (const [part] of PARTS) button(`look:${part}:${look[part] >= 0 ? look[part] : 'none'}`);
    button(look.driftAuto ? 'driftmode:auto' : 'driftmode:manual');
    if (leads?.()) button(`level:${look.level}`); // the host says how good the computers are
  }
  function paintGarage() {
    garage.style.setProperty('--mine', mine()); garage.style.setProperty('--car', carColour());
    for (const b of garage.querySelectorAll('[data-tab]')) b.setAttribute('aria-pressed', String(b.dataset.tab === tab));
    for (const row of garage.querySelectorAll('.gTiles')) {
      row.hidden = row.dataset.part !== tab;
      for (const b of row.children) b.setAttribute('aria-pressed', String(Number(b.dataset.value) === look[row.dataset.part]));
    }
    for (const b of garage.querySelectorAll('[data-part="colour"] button')) { // one kart in each paint
      const gone = taken.includes(Number(b.dataset.value)); b.dataset.taken = String(gone); b.setAttribute('aria-disabled', String(gone));
      b.dataset.name ??= b.querySelector('b').textContent; set(b.querySelector('b'), gone ? 'Taken' : b.dataset.name);
    }
    garage.querySelector('#garageRace').hidden = tab !== 'race';
    garage.querySelector('#garageLevel').hidden = !leads?.();
    for (const b of garage.querySelectorAll('[data-level]')) b.setAttribute('aria-pressed', String(b.dataset.level === look.level));
    autoDrift.setAttribute('aria-checked', String(look.driftAuto)); set(autoDrift.querySelector('b'), `Auto drift: ${look.driftAuto ? 'On' : 'Off'}`);
    set(autoDrift.querySelector('small'), look.driftAuto ? 'The kart drifts by itself in turns' : 'You tap Drift in the turns');
    const ready = garage.dataset.done === 'true';
    set(done, ready ? 'Ready!' : 'Done');
    if (!preview) return;
    try { preview.set(look, carColour(), who?.().avatar); preview.cheer(ready); drawTiles(); } catch { plain(); }
  }
  /** The pictures of the open tab first, then the others. Only again when they would look different. */
  function drawTiles() {
    const color = carColour(), key = `${color}|${look.body}|${look.wheels}`;
    if (key === drawn) return;
    drawn = key;
    preview.pictures([...garage.querySelectorAll('.gTiles canvas')].map((canvas) => ({ canvas, part: canvas.closest('.gTiles').dataset.part, value: Number(canvas.parentElement.dataset.value), look: { ...look }, color }))
      .sort((a, b) => (b.part === tab) - (a.part === tab)));
  }
  /** Without 3D: a flat car in the right colour, and the words on the buttons. */
  function plain() {
    const broken = preview; preview = null; ticket++; drawn = '';
    try { broken?.dispose(); } catch { /* half built */ }
    garage.dataset.flat = 'true';
    stage.innerHTML = '<svg viewBox="0 0 200 110"><path d="M18 78V60q0-10 14-12l34-4 18-20h40l14 22 34 6q12 3 12 14v12z" fill="var(--car)"/><path d="M92 30h28l10 16H80z" fill="#fff6e3"/><circle cx="54" cy="80" r="19" fill="#15171d"/><circle cx="54" cy="80" r="8" fill="#dfe6ee"/><circle cx="150" cy="80" r="19" fill="#15171d"/><circle cx="150" cy="80" r="8" fill="#dfe6ee"/></svg>';
  }
  async function openStage() {
    opened = true;
    const turn = ++ticket; let made;
    try {
      const { createKartPreview } = await import('./kart-preview.js');
      if (turn !== ticket) return;
      const canvas = document.createElement('canvas');
      stage.replaceChildren(canvas);
      made = createKartPreview(canvas, () => { if (preview === made) plain(); });
      made.set(look, carColour(), who?.().avatar);
      preview = made; garage.dataset.flat = 'false'; paintGarage();
    } catch {
      try { made?.dispose(); } catch { /* half built */ }
      if (turn === ticket) plain();
    }
  }
  function closeStage() {
    opened = false; ticket++; drawn = '';
    const was = preview; preview = null;
    try { was?.dispose(); } catch { /* already gone */ }
    stage.replaceChildren();
  }
  /** The 3D picture lives exactly as long as the garage is on the screen. */
  const follow = () => { const open = inGarage && !garage.hidden; if (open && !opened) openStage(); else if (!open && opened) closeStage(); };
  new ResizeObserver(() => { try { preview?.resize(); } catch { /* next change redraws */ } }).observe(stage);
  garage.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    sound.tone(520, 700, 0.05, 0.16);
    if (b.dataset.tab) tab = b.dataset.tab;
    else if (b.dataset.level) { look.level = b.dataset.level; button(`level:${look.level}`); }
    else if (b.dataset.value) { const part = b.parentElement.dataset.part; if (b.dataset.taken === 'true') return; look[part] = Number(b.dataset.value); button(`look:${part}:${look[part] >= 0 ? look[part] : 'none'}`); }
    else if (b === autoDrift) { look.driftAuto = !look.driftAuto; button(look.driftAuto ? 'driftmode:auto' : 'driftmode:manual'); }
    else if (b === done) { button('done'); garage.dataset.done = 'true'; }
    tell(); paintGarage();
  });
  paintGarage();

  return {
    get open() { return !pad.hidden; },
    get shopping() { return inGarage && !garage.hidden; },
    /** play: what the big screen says. on: the race wants this phone, and nothing lies on top. */
    paint(play, on) { this.show(play, on); follow(); },
    show(play, on) {
      slope = Boolean(on && play?.slope); // before anything else: with the meaning of the last game, the garage would say nothing at all
      if (!on) { away = away && Boolean(play); pad.hidden = true; if (inGarage) { inGarage = false; garage.hidden = true; } return; }
      if (away) { garage.hidden = true; return; } // the player looks at the menu
      if (inGarage) garage.hidden = false;
      const shop = Boolean(play?.buttons?.some((b) => b.id === 'done'));
      if (shop !== inGarage) { inGarage = shop; garage.hidden = !shop; if (shop) { sentLook = false; garage.dataset.done = 'false'; tab = 'body'; } }
      if (shop) {
        pad.hidden = true;
        taken = Array.isArray(play.garage?.taken) ? play.garage.taken : [];
        if (taken.includes(look.colour)) look.colour = -1; // somebody was first: back to your own colour
        if (!sentLook) { sentLook = true; sendLook(); }
        const left = /\d+/.exec(play.status ?? '')?.[0];
        showClock(garage.querySelector('#garageLeft'), left ? Number(left) : null);
        paintGarage();
        return;
      }
      pad.dataset.slope = String(slope);
      if (pad.hidden) lying = performance.now();
      pad.hidden = false;
      const held = play.buttons?.find((b) => b.id === 'item');
      item.style.display = play.buttons?.some((b) => b.id === 'noitem') ? 'none' : ''; // a time trial has none
      item.dataset.off = String(!held); set(word, held ? 'Use' : 'Item'); set(more, held ? String(held.label).slice(0, 30) : 'drive into a box');
      const n = held && ART[held.pic] ? held.pic : 0; if (pic.dataset.n !== String(n)) { pic.dataset.n = String(n); pic.innerHTML = n ? `<svg viewBox="0 0 64 64">${ART[n]}</svg>` : ''; } // our own drawing
      const big = play.buttons?.find((b) => b.id === 'drift'), d = String(big?.label ?? 'Drift').slice(0, 12), now = slope ? Boolean(big?.now) : d !== 'Drift';
      set(slide, d); set(how, slope ? String(big?.how ?? 'tap anywhere').slice(0, 40) : d === 'Boost!' || d === 'Big boost!' ? 'steer straight' : now ? 'tap now' : 'tap in a turn');
      light(item, Boolean(held), 660, 1320); light(drift, now, 520, 1040);
      set(place, String(play.status ?? '').slice(0, 40)); pad.dataset.tip = String(play.prompt ?? '').slice(0, 60);
    },
    back() { away = false; },
    /** After every reading of the motion sensors. */
    moved(wheelNow, now) {
      const x = Math.round(wheelNow.steer * 100) / 100, lean = Math.round((wheelNow.lean ?? 0) * 100) / 100;
      const up = Boolean(wheelNow.standing) && !slope; // a kart needs a wheel; upright it waits
      if (up !== sentUp || (now - sentAt >= SEND_MS && (Math.abs(x - sent) >= 0.02 || Math.abs(lean - sentLean) >= 0.03)) || now - sentAt >= STILL_MS) { sentAt = now; sent = x; sentLean = lean; sentUp = up; steer(x, lean, up); }
      if (wheelNow.pulled?.() && !inGarage && !slope) button('drift');
      if ((slope ? wheelNow.flickedAnyhow ?? wheelNow.flicked : wheelNow.flicked)?.call(wheelNow) && !inGarage) button('flip');
      if (pad.hidden || now - shown < 33) return;
      shown = now;
      // Does the page lie the same way as the phone? If it stands upright, turn what is on it.
      // Gravity says which way, once it was held like that for a moment. Before that: how the browser turned the page, where it does.
      const { w, h } = pageSize(), tall = h > w;
      if (!tall || !wheelNow.sideways) lying = now;
      if (pad.dataset.upright !== String(up)) pad.dataset.upright = String(up);
      const want = up || !tall ? 'flat' : now - lying > 700 ? (wheelNow.side > 0 ? 'left' : 'right') : { 90: 'left', '-90': 'right' }[browserTurn()] ?? (side || 'flat');
      if (want !== side) { side = want; pad.dataset.side = want; }
      wheel.style.transform = `rotate(${Math.round(x * 75)}deg)`;
      set(tip, wheelNow.sideways ? pad.dataset.tip ?? '' : 'Turn the phone sideways, like a wheel');
      mid.dataset.warn = String(!wheelNow.sideways);
    },
  };
}
