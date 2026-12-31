// A room that its host has opened to people nobody here knows. It is private until then, and the host says yes or no to each of them.
// Nobody learns a real name, the room code or an address: strangers come through the relay only (it marks them, see relay.js), and as long as
// the room is open everybody in it has the name of an animal. Pure: no DOM, the time is handed in.
export const NAMES = ['Turtle', 'Parrot', 'Pelican', 'Starfish', 'Seahorse', 'Otter', 'Penguin', 'Gecko', 'Koala', 'Panda', 'Tiger', 'Rabbit'];
export const isOpenId = (v) => typeof v === 'string' && /^[a-z0-9]{16}$/.test(v);
const TELL = 60000, REST = 60000, ALONE = 60000, CALM = 3000, MOST_ASK = 3; // ms: say again that it is open; no asking again after a no; strangers may not stay without anybody of the house

/** say(text): to the relay. pass(): a new secret word. */
export function createOpening({ say, pass = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('') }) {
  let known = false, on = false, told = '', toldAt = -Infinity, count = 0, alone = null, away = null, full = false, rooms = null;
  const guests = new Map(), names = new Map(), real = new Map(); // 's:key' or 'p:id' -> guest; player -> animal; player -> their own name
  const put = (key, kind) => { if (!guests.has(key)) guests.set(key, { key, kind, n: ++count, in: false, barred: false, asks: false, quiet: 0, link: null, pass: '', used: false }); return guests.get(key); };
  const inside = () => [...guests.values()].some((g) => g.in || g.asks);
  function come(g, link, now) {
    if (g.in) { g.link = link; return 'in'; }
    if (!on) return 'closed';
    if (now < g.quiet || (!g.asks && [...guests.values()].filter((q) => q.asks).length >= MOST_ASK)) return 'no';
    g.link = link; g.asks = true; return 'asked';
  }
  const self = {
    /** Does the relay know about open rooms? Until it says so, nothing about them is shown. */
    get known() { return known; },
    get on() { return on; },
    get full() { return full; },
    /** Everybody has an animal's name now. */
    get masked() { return on || inside() || real.size > 0; },
    /** All of them are gone and it is private again: names can be names again. */
    get over() { return !on && !inside() && real.size > 0; },
    get rooms() { return rooms; },
    /** The line to the relay is there (again). */
    linked() { known = false; told = ''; say('open?'); },
    /** A line from the relay that is not from somebody in the room. True when something changed. */
    word(text) {
      if (text === 'open!') { const was = known; known = true; return !was; }
      if (text === 'open no') { if (!on) return false; on = false; full = true; told = ''; return true; }
      if (!text.startsWith('rooms ')) return false;
      let list; try { list = JSON.parse(text.slice(6)); } catch { return false; }
      rooms = (Array.isArray(list) ? list : []).filter((r) => isOpenId(r?.id) && /^[a-z]{2,16}$/.test(r.game) && Number.isInteger(r.people) && r.people >= 0 && r.people <= 8).slice(0, 12); return true;
    },
    look() { rooms = null; if (known) say('list'); },
    set(yes) { if (yes && !known) return false; on = Boolean(yes); full = false; if (!on) for (const g of guests.values()) if (g.asks) { g.asks = false; g.link?.send({ t: 'closed' }); } return true; },
    /** Every second. home: is anybody of the house here? 'alone': it has been too long, everybody out. */
    tick({ game, people, home, here }, now) {
      if (on || here || !guests.size) away = null; else { away ??= now; if (now - away > ALONE) guests.clear(); } // they may only have lost the line
      if (known && (on || told || inside())) {
        const line = `open ${JSON.stringify({ on, game, people })}`;
        if (told.slice(0, 12) !== line.slice(0, 12) || (line !== told && now - toldAt > CALM) || now - toldAt > TELL) { say(line); told = on || inside() ? line : ''; toldAt = now; } // while strangers are in, the relay still has to find the room for them
      }
      if (home || !self.masked) { alone = null; return ''; }
      alone ??= now; return now - alone > ALONE ? 'alone' : '';
    },
    /** A stranger's computer. w.screen: its key; w.pass: what it was given when it was let in. 'in', 'asked', 'no' or 'closed'. */
    screen(w, now) {
      const g = guests.get(`s:${w.screen}`);
      if (g?.barred || (g?.in && w.pass !== g.pass)) return 'closed'; // removed, or somebody else with the same key
      return come(put(`s:${w.screen}`, 'screen'), w, now);
    },
    /** A stranger's phone, that stands at a computer which was let in. The first one with its word comes along with it. */
    phone(id, link, at, now) {
      const s = guests.get(`s:${at}`); if (!s?.in) return 'closed';
      const g = put(`p:${id}`, 'phone'); if (!g.in && link.pass === s.pass && !s.used) { s.used = true; g.in = true; g.asks = false; }
      return come(g, link, now);
    },
    question() { const g = [...guests.values()].find((q) => q.asks); return g ? { kind: 'guest', n: g.n, words: g.kind === 'screen' ? 'Somebody wants to play with you.' : 'One more person wants to play.', yes: 'Let in', no: 'Not now' } : null; },
    answer(n, yes, now) {
      const g = [...guests.values()].find((q) => q.n === n && q.asks); if (!g) return null;
      g.asks = false; if (!yes) { g.quiet = now + REST; const { link } = g; g.link = null; return { kind: g.kind, yes: false, link }; }
      g.in = true; if (g.kind === 'screen') g.pass = pass(); return { kind: g.kind, yes: true, link: g.link, pass: g.pass };
    },
    /** A line closed. True when the host was still being asked. */
    gone(link) { for (const g of guests.values()) if (g.link === link) { g.link = null; if (g.asks) { g.asks = false; return true; } } return false; },
    /** The host removed this phone: the computer it stands at goes too, and does not come back. */
    out(id, at) { guests.delete(`p:${id}`); const s = guests.get(`s:${at}`); if (s) Object.assign(s, { in: false, asks: false, barred: true, link: null }); },
    passOf: (screen) => guests.get(`s:${screen}`)?.pass ?? '',
    own(id, name) { real.set(id, name); },
    hides: (id) => real.has(id),
    nameFor(id) { if (!names.has(id)) { const used = new Set(names.values()); names.set(id, NAMES.find((n) => !used.has(n)) ?? `Player ${names.size + 1}`); } return names.get(id); },
    /** The names people came with, once; empty when nobody was renamed. */
    unmask() { const list = [...real]; real.clear(); names.clear(); return list; },
    close() { on = false; if (known && told) say(`open ${told.slice(5).replace('"on":true', '"on":false')}`); told = ''; guests.clear(); },
    save: () => ({ on, real: [...real], names: [...names], in: [...guests.values()].filter((g) => g.in).map(({ key, kind, pass: p, used }) => [key, kind, p, used]) }),
    restore(raw) {
      if (!raw || typeof raw !== 'object') return; on = raw.on === true;
      for (const [k, v] of raw.real ?? []) real.set(String(k), String(v)); for (const [k, v] of raw.names ?? []) names.set(String(k), String(v));
      for (const [key, kind, p, used] of raw.in ?? []) Object.assign(put(String(key), kind), { in: true, pass: String(p ?? ''), used: Boolean(used) });
    },
  };
  return self;
}

/** What a stranger's screen may see of a picture: no records of the house, no name on a ghost. */
export const forStrangers = (snap) => ({ ...snap, records: null, ...(snap.arcade?.snap?.ghost && { arcade: { ...snap.arcade, snap: { ...snap.arcade.snap, ghost: '' } } }) });
