// Who dropped out and who is back. A phone that only blinked away for a moment is never mentioned.

const list = (names) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
const owner = (names) => (names.length ? `${list(names)}\u2019s computer` : 'A friend\u2019s computer');

/** say(text, good). wait: how long somebody has to be gone before it is said, in ms. */
export function createComings(say, { wait = 2500, later = setTimeout, stop = clearTimeout } = {}) {
  const gone = new Map(), screens = []; // id -> { timer, told }; the friends' computers that dropped out
  const leave = (words) => { const g = { told: false, timer: later(() => { g.told = true; say(words, false); }, wait) }; return g; };
  return {
    /** A phone's line closed. on purpose: they tapped Leave. */
    left(id, name, onPurpose = false) {
      if (!name) return;
      stop(gone.get(id)?.timer); gone.delete(id);
      if (onPurpose) say(`${name} left the room`, false);
      else gone.set(id, leave(`${name}\u2019s phone lost connection`));
    },
    /** A phone said hello. 'back' after it was said that they had gone, 'blip' before that, null for somebody new. */
    back(id, name) {
      const g = gone.get(id); if (!g) return null;
      stop(g.timer); gone.delete(id);
      if (!g.told) return 'blip';
      say(`${name} is back`, true); return 'back';
    },
    screenLeft(names = []) { const g = leave(`${owner(names)} lost connection`); g.names = names; screens.push(g); },
    /** A friend's computer came in: the one that has been gone the longest, if any. */
    screenBack() {
      const g = screens.shift(); if (!g) return null;
      stop(g.timer); if (!g.told) return 'blip';
      say(`${owner(g.names)} is back`, true); return 'back';
    },
  };
}

/** The line itself: up to three at once, each for a few seconds. */
export function createNews(box, ms = 4500) {
  return {
    show(text, good) {
      if (!text || !box) return;
      const p = document.createElement('p'); p.textContent = text; p.toggleAttribute('data-good', Boolean(good));
      box.append(p); while (box.children.length > 3) box.firstChild.remove();
      setTimeout(() => p.remove(), ms);
    },
  };
}
