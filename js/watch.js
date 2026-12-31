// People who wait while the others play: they walk along the bottom edge of the big screen, pick whom their computer follows,
// and guess who wins. The host's computer keeps all of it; pure, no DOM.
const SPEED = 0.16, UP = 1.5, PULL = 4.2; // shares of the screen width a second; jumps in body heights
export const GUESS_TIME = 60; // seconds after the start of a game

export function createWatch() {
  const fans = new Map(); // id -> {x, go, h, up, face}
  let picks = {}, guesses = {}, round = null, opened = 0;
  const points = new Map();
  return {
    /** Who is waiting right now, in the order of the room. */
    sync(ids) {
      for (const id of [...fans.keys()]) if (!ids.includes(id)) fans.delete(id);
      ids.forEach((id) => { if (!fans.has(id)) fans.set(id, { x: 0.42 + 0.07 * (fans.size % 5), go: 0, h: 0, up: 0, face: 1 }); });
      for (const id of Object.keys(picks)) if (!ids.includes(id)) delete picks[id];
    },
    move(id, x) { const f = fans.get(id); if (f && Number.isFinite(x)) { f.go = Math.max(-1, Math.min(1, x)); if (f.go) f.face = Math.sign(f.go); } },
    jump(id) { const f = fans.get(id); if (f && !f.h) { f.up = UP; f.h = 0.001; } },
    frame(dt) {
      for (const f of fans.values()) {
        f.x = Math.max(0.02, Math.min(0.98, f.x + f.go * SPEED * dt));
        if (f.h) { f.h += f.up * dt; f.up -= PULL * dt; if (f.h <= 0) f.h = f.up = 0; }
      }
    },
    /** The computer of this person follows somebody; null is everybody again. */
    pick(id, who) { if (!fans.has(id)) return; if (who) picks[id] = who; else delete picks[id]; },
    picked: (id) => picks[id] ?? null,
    /** Whom a computer with only these people at it follows: the first one who picked decides. */
    follow(ids) { for (const id of ids) if (picks[id]) return picks[id]; return null; },
    /** A new game: everybody may guess again. */
    round(n, now) { if (n !== round) { round = n; opened = now; guesses = {}; } },
    left: (now) => (round === null ? 0 : Math.max(0, GUESS_TIME - (now - opened) / 1000)),
    guess(id, who, now) { if (!fans.has(id) || guesses[id] || this.left(now) <= 0) return false; guesses[id] = { who, right: null }; return true; },
    /** The game is over: who was right gets a point, just for fun. Returns them. */
    settle(winners) {
      const right = Object.keys(guesses).filter((id) => guesses[id].right === null && (guesses[id].right = winners.includes(guesses[id].who)));
      for (const id of right) points.set(id, (points.get(id) ?? 0) + 1);
      return right;
    },
    guessed: (id) => (guesses[id] ? { ...guesses[id], points: points.get(id) ?? 0 } : null),
    points: (id) => points.get(id) ?? 0,
    fans: () => [...fans].map(([id, f]) => [id, f.x, f.h, f.face]),
    snapshot: (alias) => ({ fans: [...fans].map(([id, f]) => [alias(id), Math.round(f.x * 1000) / 1000, Math.round(f.h * 100) / 100, f.face]), picks: Object.fromEntries(Object.entries(picks).map(([a, b]) => [alias(a), alias(b)])) }),
    /** On a friend's computer. Nothing is taken on trust. */
    apply(raw) {
      const ok = (id) => /^p[0-7]$/.test(id), seen = new Set();
      for (const f of Array.isArray(raw?.fans) ? raw.fans.slice(0, 8) : []) {
        if (!Array.isArray(f) || !ok(f[0]) || !Number.isFinite(f[1]) || !Number.isFinite(f[2])) continue;
        seen.add(f[0]); fans.set(f[0], { x: Math.max(0, Math.min(1, f[1])), h: Math.max(0, Math.min(2, f[2])), go: 0, up: 0, face: f[3] < 0 ? -1 : 1 });
      }
      for (const id of [...fans.keys()]) if (!seen.has(id)) fans.delete(id);
      picks = Object.fromEntries(Object.entries(raw?.picks && typeof raw.picks === 'object' ? raw.picks : {}).slice(0, 8).filter(([a, b]) => ok(a) && ok(b)));
    },
  };
}

/** Draws them in `box`: a small figure with its name. place(id): the player. draw(avatar): an svg. */
export function createFanRow(box, { player, draw }) {
  const all = new Map(); // id -> {el, key}
  return {
    paint(list) {
      for (const [id, f] of all) if (!list.some((l) => l[0] === id)) { f.el.remove(); all.delete(id); }
      for (const [id, x, h, face] of list) {
        const p = player(id); if (!p) continue;
        const key = JSON.stringify([p.name, p.color, p.avatar]); let f = all.get(id);
        if (f?.key !== key) {
          f?.el.remove();
          const el = document.createElement('div'), body = draw(p.avatar, p.color), name = Object.assign(document.createElement('b'), { textContent: p.name });
          el.className = 'fan'; el.style.setProperty('--c', p.color); el.append(name, body); box.append(el); all.set(id, f = { el, key, body });
        }
        f.el.style.transform = `translate(${(x * innerWidth).toFixed(1)}px, ${(-h * 9).toFixed(2)}vh) translateX(-50%)`;
        f.body.style.transform = face < 0 ? 'scaleX(-1)' : '';
      }
    },
    /** Where a head is, for the bubbles. */
    above(id, list) { const f = list.find((l) => l[0] === id); return f && all.has(id) ? { x: f[1], y: 1 - (0.125 + f[2] * 0.09), up: 0 } : null; },
  };
}
