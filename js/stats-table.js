// The table of what everybody did, under the results on the big screen.
const el = (tag, text, className = '') => Object.assign(document.createElement(tag), { textContent: text, className });

/** stats: see js/tally.js, or null. who(id): { name, color }. */
export function paintStats(table, stats, who) {
  table.hidden = !stats;
  if (!stats) return;
  table.toggleAttribute('data-many', stats.labels.length > 5); // so many columns stand under the results, not squeezed in beside them
  const head = el('tr', '');
  head.append(el('th', ''), ...stats.labels.map((l) => el('th', l)));
  table.replaceChildren(head, ...stats.rows.map((r) => {
    const row = el('tr', ''), p = who(r.id);
    if (typeof p?.color === 'string') row.style.setProperty('--c', p.color);
    row.append(el('th', p?.name ?? ''), ...r.values.map((v) => el('td', v === '' ? '\u2013' : v)));
    return row;
  }));
}
