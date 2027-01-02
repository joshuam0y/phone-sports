// The phone during air hockey: your half of the table, seen as on the big screen, and your paddle under your thumb.
import { pageBox, pagePoint } from './upright.js';
const SEND_MS = 14, STILL_MS = 250; // told while it moves, and now and then anyway, so that a lost message does no harm

/** slide(on, x, y): tell the big screen, -1..1, right and away from you. menu(): opens the leader's End game when there is one. leave(): back to the usual page. */
export function createSlidePad({ make, sound, slide, menu, leave }) {
  const pad = make(`<section id="slidePad" hidden aria-label="Your paddle"><header><b id="spScore"></b><button type="button" id="spLeave">Menu</button></header>
    <div id="spRink"><i id="spLine"></i><i id="spGoal"></i><b id="spWord" role="status"></b><i id="spPaddle"></i></div><p>Lift your thumb to guard</p></section>`);
  document.body.append(pad);
  const q = (id) => pad.querySelector(id), rink = q('#spRink'), paddle = q('#spPaddle'), set = (n, v) => { if (n.textContent !== v) n.textContent = v; }, text = (v) => String(v ?? '').slice(0, 40);
  let finger = null, x = 0, y = 0, sentAt = 0, told = '', timer = null, away = false;
  const place = () => { paddle.style.left = `${(x + 1) * 50}%`; paddle.style.top = `${(1 - y) * 50}%`; };
  function tell(now = performance.now()) {
    const key = `${x.toFixed(3)},${y.toFixed(3)}`; if (now - sentAt < SEND_MS || (key === told && now - sentAt < STILL_MS)) return;
    told = key; sentAt = now; slide(true, x, y);
  }
  function move(e) {
    const r = pageBox(rink), p = pagePoint(e), half = paddle.offsetWidth / 2, at = (v, low, size) => Math.max(-1, Math.min(1, ((v - low - half) / Math.max(1, size - 2 * half)) * 2 - 1));
    x = at(p.x, r.left, r.width); y = -at(p.y, r.top, r.height); place(); tell();
  }
  function drop() { if (finger === null) return; finger = null; clearInterval(timer); pad.dataset.down = 'false'; slide(false, x, y); }
  // Anywhere on the page will do: a thumb that slips off the drawing still steers.
  pad.addEventListener('pointerdown', (e) => {
    if (e.target.closest('#spLeave')) return; e.preventDefault(); if (finger !== null) return;
    finger = e.pointerId; try { pad.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    pad.dataset.down = 'true'; told = ''; sentAt = 0; move(e); clearInterval(timer); timer = setInterval(() => tell(), 60);
  });
  pad.addEventListener('pointermove', (e) => { if (e.pointerId === finger) move(e); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(type, (e) => { if (e.pointerId === finger) drop(); });
  pad.addEventListener('touchstart', (e) => { if (!e.target.closest('#spLeave')) e.preventDefault(); }, { passive: false });
  pad.addEventListener('contextmenu', (e) => e.preventDefault());
  q('#spLeave').onclick = () => { drop(); if (menu()) return; away = true; pad.hidden = true; leave(); };
  return {
    get open() { return !pad.hidden; },
    /** p: {side, color, big, status} from the big screen, or null. playing: the match still runs. */
    paint(p, playing) {
      if (!playing) away = false;
      if (!p || away) { drop(); pad.hidden = true; return; }
      const side = p.side === 1 ? 1 : 0;
      if (pad.hidden || pad.dataset.side !== String(side)) { x = side ? 0.8 : -0.8; y = 0; pad.dataset.side = String(side); place(); sound.tone(520, 780, 0.12, 0.2); }
      pad.hidden = false; pad.style.setProperty('--pad', /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : '#ff5a36');
      set(q('#spScore'), text(p.status)); set(q('#spWord'), text(p.big));
    },
    back() { away = false; },
  };
}
