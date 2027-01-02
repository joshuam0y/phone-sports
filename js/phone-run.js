// The phone in games that are played with a stick and JUMP: the stick under the left thumb, JUMP under the right one. Held sideways or
// upright, the page turns with the phone and the two find their place (css/pad.css #runPad). Pressing slides over is fine, no aiming needed.
import { pageBox, pagePoint } from './upright.js';
const SEND_MS = 14, STILL_MS = 200, FULL = 52; // told while it moves, and now and then anyway; pixels to full speed

/** run(x, y, down, presses, used): tell the big screen; right and ahead, -1..1. menu(): opens the leader's End game when there is one. leave(): back to the usual page. */
export function createRunPad({ make, sound, run, menu, leave }) {
  const pad = make(`<section id="runPad" hidden aria-label="Run and jump"><header><b id="rpPlace"></b><button type="button" id="rpLeave">Menu</button></header><p id="rpWord" role="status"></p>
    <div id="rpStick"><i id="rpRing"><i id="rpKnob"></i></i><b>RUN</b></div><div id="rpJump" role="button" aria-label="Jump"><b>JUMP</b></div><button type="button" id="rpUse" hidden><small></small><b></b></button></section>`);
  document.body.append(pad);
  const q = (id) => pad.querySelector(id), stick = q('#rpStick'), ring = q('#rpRing'), knob = q('#rpKnob'), jump = q('#rpJump'), use = q('#rpUse'), set = (n, v) => { if (n.textContent !== v) n.textContent = v; }, text = (v) => String(v ?? '').slice(0, 40);
  let thumb = null, hop = null, cx = 0, cy = 0, x = 0, y = 0, n = 0, used = 0, sentAt = 0, told = '', timer = null, away = false, open = false, again = 0;
  function tell(now = performance.now(), force = false) {
    const key = `${x.toFixed(2)},${y.toFixed(2)},${hop !== null},${n},${used}`; if (!force && (now - sentAt < SEND_MS || key === told && now - sentAt < STILL_MS && !again)) return;
    if (again) again--; told = key; sentAt = now; run(x, y, hop !== null, n, used);
  }
  const place = () => { knob.style.transform = `translate(${x * 38}px,${-y * 38}px)`; };
  function move(e) { const at = pagePoint(e); let dx = (at.x - cx) / FULL, dy = (cy - at.y) / FULL; const size = Math.hypot(dx, dy); if (size > 1) { dx /= size; dy /= size; } x = dx; y = dy; place(); tell(); }
  // The stick starts under the thumb, wherever on its half that is.
  stick.addEventListener('pointerdown', (e) => {
    e.preventDefault(); if (thumb !== null) return; thumb = e.pointerId; try { stick.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    const at = pagePoint(e), r = pageBox(ring), mx = r.left + r.width / 2, my = r.top + r.height / 2; [cx, cy] = Math.hypot(at.x - mx, at.y - my) < r.width * 0.75 ? [mx, my] : [at.x, at.y];
    pad.dataset.stick = ''; move(e);
  });
  stick.addEventListener('pointermove', (e) => { if (e.pointerId === thumb) move(e); });
  const drop = () => { if (thumb === null) return; thumb = null; x = y = 0; place(); delete pad.dataset.stick; again = 2; tell(undefined, true); };
  jump.addEventListener('pointerdown', (e) => { e.preventDefault(); hop = e.pointerId; try { jump.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } n++; again = 3; jump.dataset.down = ''; tell(undefined, true); navigator.vibrate?.(12); });
  // One thing in the hand: a button for it, there only while there is something to use.
  use.addEventListener('pointerdown', (e) => { e.preventDefault(); if (use.hidden) return; used++; again = 3; tell(undefined, true); navigator.vibrate?.(20); });
  const up = () => { if (hop === null) return; hop = null; delete jump.dataset.down; again = 2; tell(undefined, true); };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) { stick.addEventListener(type, (e) => { if (e.pointerId === thumb) drop(); }); jump.addEventListener(type, (e) => { if (e.pointerId === hop) up(); }); }
  pad.addEventListener('touchstart', (e) => { if (!e.target.closest('#rpLeave')) e.preventDefault(); }, { passive: false });
  pad.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('blur', () => { drop(); up(); });
  function shut() { if (!open) return; drop(); up(); open = false; clearInterval(timer); pad.hidden = true; }
  q('#rpLeave').onclick = () => { drop(); up(); if (menu()) return; away = true; shut(); leave(); };
  return {
    get open() { return open; },
    /** p: {color, big, status, done, roll, item, use} from the big screen, or null. roll: a board game, where JUMP is ROLL and the stick rests (2: it is time to roll). playing: the match still runs. */
    paint(p, playing) {
      if (!playing) { away = false; n = used = 0; }
      if (!p || away) { shut(); return; }
      if (!open) { open = true; pad.hidden = false; clearInterval(timer); timer = setInterval(() => tell(), 40); sound.tone(520, 780, 0.12, 0.2); }
      pad.style.setProperty('--pad', /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : '#25bcc0'); pad.toggleAttribute('data-done', p.done === true);
      pad.toggleAttribute('data-roll', p.roll > 0); pad.toggleAttribute('data-now', p.roll === 2); set(jump.firstElementChild, p.roll > 0 ? 'ROLL' : 'JUMP'); jump.setAttribute('aria-label', p.roll > 0 ? 'Roll' : 'Jump'); set(q('#rpPlace'), text(p.status)); set(q('#rpWord'), text(p.big)); use.hidden = !p.use; if (p.use) { set(use.firstElementChild, text(p.item)); set(use.lastElementChild, text(p.use)); }
    },
    back() { away = false; },
  };
}
