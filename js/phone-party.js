import { HOLD_PICTURES } from './hold-picture.js';
// The phone during a party game: one picture, one very big word, one colour. Nothing else to look at.
const S = (inner) => `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const ICONS = {
  ...HOLD_PICTURES,
  eye: S('<path d="M8 50q42-54 84 0q-42 54-84 0z"/><circle cx="50" cy="50" r="13" fill="currentColor"/>'),
  blind: S('<circle cx="50" cy="52" r="36"/><path d="M14 44h72v16H14z" fill="currentColor"/><path d="M86 46l10-10M86 58l10 6"/>'),
  pin: S('<circle cx="50" cy="28" r="17" fill="currentColor"/><path d="M50 46v44"/>'),
  disc: S('<ellipse cx="52" cy="40" rx="38" ry="19" fill="currentColor" transform="rotate(-12 52 40)"/><path d="M10 74q26 16 56 2M66 76l-13-10M66 76l-9 14"/>'),
  still: S('<path d="M30 54V28a7 7 0 0 1 14 0v16V18a7 7 0 0 1 14 0v26V24a7 7 0 0 1 14 0v34q0 32-24 32-14 0-22-13L12 58q8-10 18-4z"/>'),
  cast: S('<path d="M16 88L70 20"/><path d="M70 20q22 6 16 44"/><circle cx="86" cy="72" r="6" fill="currentColor"/><path d="M22 30q10-16 28-18M22 30l-3-13M22 30l13-3"/>'),
  wait: S('<path d="M36 46a14 14 0 0 1 28 0z" fill="currentColor"/><path d="M36 46a14 14 0 0 0 28 0M50 12v20M6 62q11-9 22 0t22 0 22 0 22 0M14 80q9-7 18 0t18 0 18 0 18 0"/>'),
  up: S('<path d="M50 90V14M20 44l30-32 30 32" stroke-width="15"/>'),
  reel: S('<path d="M84 50a34 34 0 1 1-12-26"/><path d="M76 6l-2 20-20-3"/><circle cx="50" cy="50" r="9" fill="currentColor"/>'),
  stop: S('<path d="M33 10h34l23 23v34L67 90H33L10 67V33z" fill="currentColor"/>'),
  fish: S('<path d="M8 50q30-36 62 0q-32 36-62 0z" fill="currentColor"/><path d="M70 50l22-18v36z" fill="currentColor"/>'),
  sight: S('<circle cx="50" cy="50" r="32"/><path d="M50 6v22M50 72v22M6 50h22M72 50h22"/><circle cx="50" cy="50" r="4" fill="currentColor"/>'),
  left: S('<path d="M86 50H16M46 20L16 50l30 30" stroke-width="14"/>'),
  right: S('<path d="M14 50h70M54 20l30 30-30 30" stroke-width="14"/>'),
  boot: S('<path d="M30 12h30v43l23 12q8 5 5 19H26z"/>'),
  star: S('<path d="M50 10l12 27 29 3-22 20 6 29-25-15-25 15 6-29L9 40l29-3z" fill="currentColor"/>'),
};
const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch { /* iPhones have none */ } };
const dark = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) < 150; };

export function createPartyPad({ make, sound, leave, menu, fire = () => {} }) {
  const pad = make(`<section id="partyPad" hidden aria-label="Game controls"><button type="button" id="ppLeave">Menu</button>
    <div id="ppRing"><i aria-hidden="true"></i></div><b id="ppBig" role="status"></b><p id="ppSmall"></p><div id="ppLine" hidden><span>Line tension</span><div><i></i></div></div><div id="ppTap"></div></section>`);
  document.body.append(pad);
  const q = (id) => pad.querySelector(id), ring = q('#ppRing'), icon = ring.firstElementChild, big = q('#ppBig'), small = q('#ppSmall'), tapLine = q('#ppTap');
  const lineBar = q('#ppLine');
  const set = (n, v) => { if (n.textContent !== v) n.textContent = v; }, say = (v, n) => String(v ?? '').slice(0, n);
  let away = false, beat = 0;
  const TUNES = {
    up: () => { sound.tone(520, 780, 0.14, 0.3); buzz(30); }, down: () => { sound.tone(330, 210, 0.18, 0.22); }, hot: () => { sound.tone(880, 1320, 0.12, 0.34); sound.tone(1320, 1320, 0.12, 0.26, 0.13); buzz([30, 40, 30]); },
    nibble: () => { sound.tone(300, 260, 0.06, 0.22); buzz(25); }, bite: () => { for (let i = 0; i < 4; i++) sound.tone(700, 1400, 0.09, 0.5, i * 0.12); buzz([120, 40, 120, 40, 120]); },
    tug: () => { sound.tone(440, 520, 0.1, 0.2); buzz([70, 40, 70]); },
    junk: () => { sound.tone(420, 300, 0.16, 0.25); sound.tone(300, 130, 0.32, 0.25, 0.17); buzz(100); },
    red: () => { sound.tone(240, 200, 0.2, 0.34); buzz(180); }, go: () => { sound.tone(600, 900, 0.12, 0.28); buzz(40); }, win: () => { [660, 880, 1175].forEach((f, i) => sound.tone(f, f, 0.16, 0.3, i * 0.1)); buzz([60, 40, 90]); }, no: () => { sound.tone(280, 150, 0.3, 0.26); buzz(120); },
  };
  pad.addEventListener('touchstart', (e) => { if (!e.target.closest('#ppLeave')) e.preventDefault(); }, { passive: false });
  // The whole pad is one big button in games that say so. Holding it down keeps shooting.
  let rate = 0, thumb = null, again = 0;
  const lift = () => { thumb = null; clearInterval(again); pad.dataset.down = 'false'; };
  const press = () => { if (!rate || pad.hidden) { lift(); return; } fire(); buzz(12); };
  pad.addEventListener('pointerdown', (e) => {
    if (!rate || e.target.closest('#ppLeave')) return;
    clearInterval(again); thumb = e.pointerId; pad.dataset.down = 'true'; press(); again = setInterval(press, rate);
  });
  for (const t of ['pointerup', 'pointercancel']) globalThis.addEventListener?.(t, (e) => { if (e.pointerId === thumb) lift(); });
  pad.addEventListener('contextmenu', (e) => e.preventDefault());
  q('#ppLeave').onclick = () => {
    // The leader goes straight to End game. Closing that brings the party controls back.
    if (menu?.()) return;
    away = true; pad.hidden = true; leave();
  };
  return {
    get open() { return !pad.hidden; },
    /** p: {icon, big, small, color, fill 0..1, hint, spin, beat: [n, tune]} from the big screen, or null. playing: the match still runs. */
    paint(p, playing) {
      if (!playing) away = false;
      const next = p && !away ? (p.fire === 2 ? 130 : p.fire ? 280 : 0) : 0; if (next !== rate) { rate = next; if (thumb !== null) { clearInterval(again); if (rate) again = setInterval(press, rate); else lift(); } pad.toggleAttribute('data-fire', rate > 0); }
      if (!p || away) { pad.hidden = true; return; }
      pad.hidden = false;
      const color = /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : '#3a2f7d', name = Object.hasOwn(ICONS, p.icon ?? '') ? p.icon : 'star';
      pad.style.setProperty('--c', color); pad.style.setProperty('--on', dark(color) ? '#fffdf3' : '#1b1330');
      if (icon.dataset.name !== name) { icon.dataset.name = name; icon.innerHTML = ICONS[name]; } // our own drawings
      icon.dataset.move = p.spin === true ? 'spin' : name === 'up' ? 'jump' : '';
      const fill = Number.isFinite(p.fill) ? Math.max(0, Math.min(1, p.fill)) : -1;
      ring.dataset.on = String(fill >= 0); ring.style.setProperty('--f', `${Math.round(Math.max(0, fill) * 360)}deg`);
      const tension = Number.isFinite(p.tension);
      lineBar.hidden = !tension;
      if (tension) { lineBar.querySelector('i').style.width = Math.round(Math.max(0, Math.min(1, p.tension)) * 100) + '%'; lineBar.dataset.red = String(p.tension >= 0.72); }
      set(big, say(p.big, 40)); big.dataset.long = String(big.textContent.length > 12); set(small, say(p.small, 90)); set(tapLine, say(p.hint, 70));
      const [n, tune] = Array.isArray(p.beat) ? p.beat : [0, ''];
      if (n !== beat) { beat = n; if (n && Object.hasOwn(TUNES, tune)) TUNES[tune](); }
    },
    back() { away = false; },
  };
}
