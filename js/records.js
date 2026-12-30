// The leaderboard of this room: who has won how often, and the best numbers so far. Kept in memory only, so every new page starts at zero. Pure but for the board at the end.
import { sportById } from './catalog.js';
import { valueOf } from './awards.js';

// Columns of the statistics (js/tally.js) that are a record; true: the lowest is the best.
const RECORD = { 'Longest shot': false, 'Longest rally': false, 'Longest hit': false, 'Best streak': false, 'Best turn': false, 'Best run': false, 'Best lap': true, 'Biggest fish': false, 'Top speed': false, 'Strikes in a row': false, 'Best pin': false };
const SHOWN = 3;

export function createRecords() {
  const people = new Map(), best = new Map(); // id -> {name, color, wins, trophies, games}; sport/column -> {id, value, text, at}
  let at = 0;
  const know = (p) => { const k = people.get(p.id) ?? { wins: 0, trophies: 0, games: 0 }; people.set(p.id, Object.assign(k, { name: p.name, color: p.color })); return k; };
  return {
    /** A game is over. players: [{id, name, color}] who played. winners: ids; alone there is nobody to beat. stats: with real ids, or null. */
    game(sport, players, winners, stats = null) {
      for (const p of players) { const k = know(p); k.games++; if (players.length > 1 && winners.includes(p.id)) k.wins++; }
      (stats?.labels ?? []).forEach((label, i) => {
        if (!Object.hasOwn(RECORD, label)) return;
        for (const r of stats.rows) {
          const value = valueOf(r.values[i]), key = `${sport}/${label}`, old = best.get(key);
          if (!people.has(r.id) || value === null || value <= 0 || (old && !(RECORD[label] ? value < old.value : value > old.value))) continue;
          best.set(key, { id: r.id, sport, label, value, text: r.values[i], at: ++at });
        }
      });
    },
    trophy(players, winners) { for (const p of players) if (winners.includes(p.id)) know(p).trophies++; },
    /** What the big screens show, without real ids; null before the first game. */
    view() {
      if (!people.size) return null;
      const list = [...people.values()].sort((a, b) => b.trophies - a.trophies || b.wins - a.wins || a.games - b.games).slice(0, 8).map(({ name, color, wins, trophies }) => ({ name, color, wins, trophies }));
      return { list, best: [...best.values()].sort((a, b) => b.at - a.at).slice(0, SHOWN).map((b) => ({ sport: b.sport, label: b.label, text: b.text, name: people.get(b.id).name })) };
    },
  };
}

/** The same, received from another computer. */
export function cleanRecords(raw) {
  if (!raw || !Array.isArray(raw.list)) return null;
  const words = (v) => (typeof v === 'string' ? v.slice(0, 20) : ''), n = (v) => (Number.isFinite(v) ? Math.max(0, Math.min(999, Math.round(v))) : 0);
  return {
    list: raw.list.slice(0, 8).filter((p) => p && typeof p === 'object').map((p) => ({ name: words(p.name), color: /^#[0-9a-f]{3,8}$/i.test(p.color) ? p.color : '#1f7a3b', wins: n(p.wins), trophies: n(p.trophies) })),
    best: (Array.isArray(raw.best) ? raw.best : []).slice(0, SHOWN).filter((b) => b && sportById(b.sport)).map((b) => ({ sport: b.sport, label: words(b.label), text: words(b.text), name: words(b.name) })),
  };
}

/** Draws it in the park, below the names. */
export function createRecordBoard(host) {
  const el = (tag, className, text = '') => Object.assign(document.createElement(tag), { className, textContent: text }), box = el('section', 'records');
  box.hidden = true; host.append(box);
  let shown = 'null';
  return (v) => {
    const key = JSON.stringify(v ?? null);
    if (key === shown) return;
    shown = key; box.hidden = !v;
    if (!v) return;
    const list = el('ol', '');
    list.append(...v.list.map((p) => { const li = el('li', ''); li.style.setProperty('--c', p.color); li.append(el('span', '', p.name), ...(p.trophies ? [el('em', '', p.trophies === 1 ? '1 trophy' : `${p.trophies} trophies`)] : []), el('b', '', p.wins === 1 ? '1 win' : `${p.wins} wins`)); return li; }));
    box.replaceChildren(el('h2', '', 'Room leaderboard'), list, ...v.best.map((b) => el('p', '', `${sportById(b.sport).name}, ${b.label.toLowerCase()}: ${b.text}, ${b.name}`)));
  };
}
