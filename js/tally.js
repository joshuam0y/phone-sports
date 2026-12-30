// What everybody did in a match, counted while it is played and shown as a table under the results. Pure, no DOM.
// A sport counts with add and most on its own players, and gives `stats()` made by tallies. See docs/SPORTS.md.

/** One more (or n more) of something. */
export function add(p, key, n = 1) { if (p) (p.tally ??= {})[key] = (p.tally[key] ?? 0) + n; }
/** The most so far. */
export function most(p, key, v) { if (p && Number.isFinite(v)) (p.tally ??= {})[key] = Math.max(p.tally[key] ?? -Infinity, v); }
export const got = (p, key) => p.tally?.[key] ?? 0;
/** "7 of 9", or nothing when it was never tried. */
export const of = (a, b) => (b > 0 ? `${a} of ${b}` : '');
/** "75%", or nothing when it was never tried. */
export const percent = (a, b) => (b > 0 ? `${Math.round(100 * a / b)}%` : '');

const LIMIT = { columns: 10, people: 8, label: 18, value: 14 };
const nothing = (v) => v === '' || v === '0';

/**
 * columns: [name, key or (player) => value]. -> { labels: [...], rows: [{ id, values: [...] }] }
 * What nobody did at all is left out, so the table stays short.
 */
export function tallies(players, columns) {
  const all = columns.map(([label, what]) => [label, players.map((p) => String((typeof what === 'function' ? what(p) : got(p, what)) ?? ''))]).filter(([, values]) => !values.every(nothing));
  return { labels: all.map(([label]) => label), rows: players.map((p, i) => ({ id: p.id, values: all.map(([, values]) => values[i]) })) };
}

/** From another computer, or on its way to the page: the right shape, short texts, only people who are in this match. Null when there is nothing to show. */
export function cleanStats(raw, ids) {
  if (!raw || !Array.isArray(raw.labels) || !Array.isArray(raw.rows)) return null;
  const labels = raw.labels.slice(0, LIMIT.columns).map((l) => String(l).slice(0, LIMIT.label));
  const rows = raw.rows.filter((r) => r && ids.includes(r.id) && Array.isArray(r.values)).slice(0, LIMIT.people)
    .map((r) => ({ id: r.id, values: labels.map((_, i) => String(r.values[i] ?? '').slice(0, LIMIT.value)) }));
  return labels.length && rows.length ? { labels, rows } : null;
}
