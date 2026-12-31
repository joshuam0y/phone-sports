// One enormous word over the whole phone for a moment: GO! and JUMP!. It never takes a touch.
export function createShout() {
  const el = document.createElement('div'); let timer;
  el.id = 'acShout'; el.hidden = true; el.setAttribute('aria-hidden', 'true'); document.body.append(el);
  return (word, color, ms) => {
    clearTimeout(timer); el.textContent = word; el.style.setProperty('--c', color); el.hidden = true; void el.offsetWidth; el.hidden = false;
    timer = setTimeout(() => { el.hidden = true; }, ms);
  };
}
/** What the big screen says to everybody at one moment: the word, its colour, how long, the buzz (Android only) and the sound [from, to, seconds, loudness]. */
export const SHOUTS = {
  go: ['GO!', '#12a594', 1100, 260, [1500, 260, 0.14, 0.4]],
  jump: ['JUMP!', '#e0408a', 600, 90, [880, 1320, 0.12, 0.3]],
};
