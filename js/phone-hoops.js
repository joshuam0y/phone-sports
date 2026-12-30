// The phone in basketball, under its little screen: five racks to pick the money rack from, or one big picture of the move
// that is right now, with a pass button when there is a teammate. The player on the screen runs by itself.
const S = (inner) => `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const BALL = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/><path d="M${x - r} ${y}h${2 * r}M${x} ${y - r}v${2 * r}" stroke-width="5"/>`;
const ICONS = {
  pump: S(`<path d="M50 8v34M34 28l16 16 16-16" stroke-width="11"/>${BALL(50, 74, 18)}`),
  up: S('<path d="M50 88V16M22 44l28-30 28 30" stroke-width="14"/>'),
  flick: S(`<path d="M12 84Q16 34 62 28" stroke-width="12"/><path d="M46 12l20 16-16 20" stroke-width="12"/>${BALL(84, 66, 11)}`),
  swipe: S('<path d="M12 50h76M32 28L10 50l22 22M68 28l22 22-22 22" stroke-width="12"/>'),
  guard: S('<circle cx="50" cy="22" r="11" fill="currentColor"/><path d="M50 36v26M50 42L18 30M50 42l32-12M50 62L34 90M50 62l16 28" stroke-width="10"/>'),
  open: S('<path d="M50 90V52M50 52L30 26M50 52l20-26" stroke-width="11"/><path d="M14 20l8 8M86 20l-8 8M50 8v12"/>'),
  wait: S('<path d="M28 12h44M28 88h44M34 12q0 26 16 38-16 12-16 38M66 12q0 26-16 38 16 12 16 38"/>'),
  ball: S(BALL(50, 50, 38)),
};

/** press(id): a button. */
export function createHoopsPad({ make, sound, press }) {
  const box = make(`<div id="acHoops" hidden>
    <div id="hpRacks" role="group" aria-label="Your money rack" hidden>${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-id="rack${n}" aria-label="Rack ${n}"><i>${'<u></u>'.repeat(5)}</i><b>${n}</b></button>`).join('')}<span aria-hidden="true">${S('<path d="M30 14h40v30H30zM36 52l5 26h18l5-26M34 52h32"/>')}</span></div>
    <div id="hpMove" hidden><div id="hpLens"><i></i></div><p id="hpHint"></p></div>
    <button type="button" id="hpPass" hidden></button></div>`);
  const q = (id) => box.querySelector(id), racks = q('#hpRacks'), move = q('#hpMove'), lens = q('#hpLens'), icon = lens.firstElementChild, hint = q('#hpHint'), pass = q('#hpPass');
  const set = (n, v) => { if (n.textContent !== v) n.textContent = v; };
  racks.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { press(b.dataset.id); sound.tone(660, 990, 0.12, 0.25); } });
  pass.addEventListener('pointerdown', (e) => { e.preventDefault(); press('pass'); sound.tone(520, 700, 0.07, 0.2); }); // at once: a click comes late
  box.addEventListener('contextmenu', (e) => e.preventDefault());
  return {
    node: box,
    /** h: {rack: 1..5, sure} while the money rack is picked, or {icon, hint, now, pass}; null for every other moment. */
    paint(h) {
      box.hidden = !h; if (!h) return;
      const picking = Number.isFinite(h.rack); racks.hidden = !picking; move.hidden = picking;
      if (picking) for (const b of racks.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.id === `rack${h.rack}`));
      else {
        const name = Object.hasOwn(ICONS, h.icon ?? '') ? h.icon : 'ball'; if (icon.dataset.name !== name) { icon.dataset.name = name; icon.innerHTML = ICONS[name]; } // our own drawings
        lens.dataset.now = String(h.now === true); set(hint, String(h.hint ?? '').slice(0, 60));
      }
      const label = typeof h.pass === 'string' ? h.pass.slice(0, 24) : ''; pass.hidden = !label; set(pass, label);
    },
    has: (node) => box.contains(node),
  };
}
