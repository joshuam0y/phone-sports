// Keeps the page the same way up as the phone while somebody swings or steers, also where a page may not stop the phone from turning it (iPhone).
// The browser turned the page one way: this turns it back. The styles then have to look at the phone as it is held, not at the turned page,
// so they are read again with width and height swapped. Nothing here happens while the page stands upright.
// Not done with a frame: iPhones with iOS 26 give a frame no motion at all (WebKit bug 301294).

const SWAP = { width: 'height', height: 'width', landscape: 'portrait', portrait: 'landscape' };
/** A style sheet for the page turned back. `base`: where the sheet came from, for its pictures. */
export function swapped(css, base) {
  return css
    .replace(/@media[^{]*/g, (rule) => rule
      .replace(/(min|max)-(device-)?(width|height)/g, (_, edge, device = '', side) => `${edge}-${device}${SWAP[side]}`)
      .replace(/orientation\s*:\s*(landscape|portrait)/g, (_, way) => `orientation:${SWAP[way]}`)
      .replace(/(min|max)-aspect-ratio\s*:\s*(\d+)\s*\/\s*(\d+)/g, (_, edge, a, b) => `${edge === 'min' ? 'max' : 'min'}-aspect-ratio:${b}/${a}`))
    .replace(/(\d)([dsl]?)v([wh])\b/g, (_, n, kind, side) => `${n}${kind}v${side === 'w' ? 'h' : 'w'}`)
    .replace(/env\(\s*safe-area-inset-(top|right|bottom|left)\s*(?:,[^()]*)?\)/g, 'var(--edge-$1)')
    .replace(/url\(\s*(['"]?)(?!data:|#|https?:|\/)([^'")]+)\1\s*\)/g, (_, q, path) => `url("${new URL(path, base).href}")`);
}

/** How the browser turned the page: 90 when the top of the phone points left, -90 when it points right, 0 upright. */
export function turnOf({ wide, orientation, angle }) {
  if (!wide) return 0;
  const a = Number.isFinite(orientation) ? orientation : Number.isFinite(angle) ? angle : 90;
  if (a % 180 === 0) return 0; // wide by itself: an opened folding phone, or a keyboard that takes half of the page
  return a === -90 || a === 270 ? -90 : 90;
}

/** A point of the glass, as the page sees it once it is turned back. w, h: the size of the glass as the browser has it. */
export const pointIn = (turn, x, y, w, h) => (turn === 90 ? { x: h - y, y: x } : turn === -90 ? { x: y, y: w - x } : { x, y });
export function boxIn(turn, { left, top, width, height }, w, h) {
  if (!turn) return { left, top, width, height };
  const p = turn === 90 ? pointIn(turn, left, top + height, w, h) : pointIn(turn, left + width, top, w, h);
  return { left: p.x, top: p.y, width: height, height: width };
}

let turned = 0;
/** What the browser did to the page just now, whether or not it was turned back. */
export const browserTurn = () => turnOf({ wide: innerWidth > innerHeight, orientation: window.orientation, angle: window.screen?.orientation?.angle });
/** The size of the page as people see it. */
export const pageSize = () => (turned ? { w: innerHeight, h: innerWidth } : { w: innerWidth, h: innerHeight });
export const pagePoint = (e) => pointIn(turned, e.clientX, e.clientY, innerWidth, innerHeight);
export const pageBox = (el) => boxIn(turned, el.getBoundingClientRect(), innerWidth, innerHeight);

/** hold(): should the page stay upright now? changed(): it was turned, or is as the browser has it again. */
export function keepUpright({ hold, changed }) {
  const root = document.documentElement;
  let pairs = null; // [the page's own sheet, the same one for a turned page]
  const typing = () => Boolean(document.activeElement?.matches('input,textarea')); // the keyboard comes up the browser's way
  async function prepare() {
    const links = [...document.querySelectorAll('link[rel=stylesheet]:not([href*="upright.css"])')];
    const made = await Promise.all(links.map(async (link) => {
      const answer = await fetch(link.href); if (!answer.ok) throw new Error(`No ${link.href}`);
      const own = await answer.text(), css = swapped(own, link.href); if (css === own) return null;
      const style = document.createElement('style'); style.media = 'not all'; style.textContent = css; link.after(style);
      return [link, style];
    }));
    pairs = made.filter(Boolean);
  }
  function paint() {
    const turn = pairs && hold() && !typing() ? browserTurn() : 0;
    if (turn) {
      const { style } = root, move = turn === 90 ? `translate(0,${innerHeight}px) rotate(-90deg)` : `translate(${innerWidth}px,0) rotate(90deg)`;
      style.setProperty('--page-w', `${innerHeight}px`); style.setProperty('--page-h', `${innerWidth}px`); style.setProperty('--page-turn', move);
    }
    if (turn === turned) return;
    turned = turn;
    // Off with "not all" and not with disabled, which makes Safari fetch a sheet again.
    for (const [link, style] of pairs) { link.media = turn ? 'not all' : 'all'; style.media = turn ? 'all' : 'not all'; }
    if (turn) root.dataset.turned = String(turn); else delete root.dataset.turned;
    changed();
  }
  const look = () => { try { paint(); } catch (err) { console.warn(err); } };
  for (const type of ['resize', 'orientationchange', 'pageshow', 'focusin', 'focusout']) addEventListener(type, () => { look(); setTimeout(look, 60); });
  setInterval(look, 200); // a game begins or ends
  prepare().then(look, (err) => { pairs = null; console.warn(err); }); // without them the page turns with the phone, as before
  return look;
}
