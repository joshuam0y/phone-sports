// Keeps a screen from dimming and going to sleep: the big screen while phones are in the room, and a phone while it plays.
// The browser's own lock comes first. It is lost whenever the page is hidden, and refused on a low battery or by an old browser:
// then a tiny silent film that goes round and round does the same.
const AGAIN = 10000;

/** wanted(): should this screen stay on now? film: made for the tests. */
export function createAwake({ wanted, nav = navigator, doc = document, film = makeFilm }) {
  let lock = null, asking = false, video = null, refused = false;
  const on = () => doc.visibilityState === 'visible' && wanted();
  async function look() {
    if (!on()) { if (!wanted()) rest(); return; }
    if (asking || (lock && !lock.released)) return;
    asking = true;
    try {
      if (!nav.wakeLock) throw new Error('no wake lock');
      lock = await nav.wakeLock.request('screen'); refused = false; video?.pause();
      const mine = lock; mine.addEventListener?.('release', () => { if (lock === mine) lock = null; });
    } catch { lock = null; refused = true; }
    asking = false;
  }
  function rest() { const old = lock; lock = null; old?.release?.().catch?.(() => {}); video?.pause(); }
  /** Browsers only start a film from a tap. */
  function tapped() {
    look();
    if (!refused || !on()) return;
    try { video ??= film(doc); if (video.paused) video.play()?.catch?.(() => {}); } catch { /* it only dims */ }
  }
  for (const type of ['pointerup', 'click', 'keydown']) doc.addEventListener(type, tapped, { passive: true, capture: true });
  doc.addEventListener('visibilitychange', look);
  const timer = setInterval(look, AGAIN); timer.unref?.();
  return { look, tapped, get held() { return Boolean(lock && !lock.released); }, get filming() { return Boolean(video && !video.paused); } };
}
function makeFilm(doc) {
  const v = doc.createElement('video');
  v.src = 'assets/awake.mp4'; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.disableRemotePlayback = true;
  v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1; v.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:.01;pointer-events:none';
  doc.body.append(v); return v;
}
