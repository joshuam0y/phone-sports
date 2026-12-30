// Who the host removed. They do not come back in by themselves: they can ask, and only the host lets them in again.
// Pure: no DOM. Phones name people here by a number, never by their real id.
const REST = 60000; // after "Not now" the same person cannot ask again for a minute

export function createDoor() {
  const out = new Map(); // real id -> {n, name, link, asks, quietUntil}
  let count = 0;
  const byNumber = (n) => [...out].find(([, p]) => p.n === n) ?? null;
  const put = (id, name) => { if (!out.has(id)) out.set(id, { n: ++count, name: String(name || 'Player').slice(0, 14), link: null, asks: false, quietUntil: 0 }); };
  return {
    remove: put,
    has: (id) => out.has(id),
    /** Their phone wants in: 'asked' (the host sees it) or 'no'. */
    knock(id, name, link, now) {
      const p = out.get(id); if (!p) return null;
      if (name) p.name = String(name).slice(0, 14);
      if (now < p.quietUntil) return 'no';
      p.link = link; p.asks = true;
      return 'asked';
    },
    /** Their phone hung up. True when the host was still being asked. */
    gone(id, link) { const p = out.get(id); if (!p?.asks || p.link !== link) return false; p.link = null; p.asks = false; return true; },
    letIn(n) { const found = byNumber(n); if (!found) return null; out.delete(found[0]); return { id: found[0], name: found[1].name, link: found[1].link }; },
    notNow(n, now) { const p = byNumber(n)?.[1]; if (!p) return null; const { link } = p; Object.assign(p, { asks: false, link: null, quietUntil: now + REST }); return { name: p.name, link }; },
    list: () => [...out.values()].map(({ n, name, asks }) => ({ n, name, asks })),
    clear() { out.clear(); },
    save: () => [...out].map(([id, p]) => [id, p.name]),
    restore(raw) { for (const e of Array.isArray(raw) ? raw : []) if (typeof e === 'string') put(e, 'Player'); else if (Array.isArray(e) && typeof e[0] === 'string') put(e[0], e[1]); },
  };
}

const and = (names) => (names.length < 2 ? names[0] ?? '' : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
/** The one question on the host's phone, or null. removed: door.list(). waiting: names. Somebody at the door comes first. */
export function hostQuestion({ removed = [], waiting = [], canRestart = false }) {
  const at = removed.find((p) => p.asks);
  if (at) return { kind: 'back', n: at.n, words: `${at.name} wants to come back in.`, yes: 'Let back in', no: 'Not now' };
  if (waiting.length && canRestart) return { kind: 'restart', words: `${and(waiting)} ${waiting.length > 1 ? 'are' : 'is'} waiting. Restart with them?`, yes: 'Restart', no: 'Not now' };
  return null;
}
