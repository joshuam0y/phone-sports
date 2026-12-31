// The vote on the big screen: the question, the clock, big cards, a name on every card somebody voted for and a dot for every phone that points.
import { showClock } from './clock.js';
import { cardOf, columnsOf, questionOf, wordsOf } from './vote.js';

const el = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });

/** One card, on the big screen and on the phones. tag: 'div' or 'button'. */
export function drawCard(v, i, tag) {
  const c = cardOf(v, i), card = el(tag, 'vote-card'), art = el('i'), words = el('span');
  card.style.setProperty('--c', c.color);
  art.innerHTML = c.icon; // our own drawing
  if (c.picture) {
    const img = el('img'); img.alt = ''; img.src = c.picture; img.onerror = () => img.remove(); // the colour and the drawing stay
    card.append(img); card.dataset.picture = '';
  }
  words.append(el('b', '', c.name)); if (c.small) words.append(el('small', '', c.small));
  card.append(art, words);
  return card;
}

/** player(alias): { name, color }. */
export function createVoteBoard({ player, sound }) {
  let box = null, parts = null, key = '', chips = '', lit = -1, phase = '';
  const dots = new Map();

  function build() {
    box = el('section'); box.id = 'vote'; box.setAttribute('role', 'status');
    parts = { title: el('h2'), words: el('p'), clock: el('b', 'clock'), grid: el('div', 'vote-grid'), sky: el('div', 'vote-sky'), area: el('div', 'vote-area') };
    const head = el('header'), text = el('div'); text.append(parts.title, parts.words); head.append(text, parts.clock);
    parts.area.append(parts.grid, parts.sky); box.append(head, parts.area);
    document.getElementById('lobby').append(box);
  }
  function hide() {
    if (!box || box.hidden) return;
    box.hidden = true; key = chips = phase = ''; lit = -1; dots.clear(); parts.sky.replaceChildren(); parts.grid.replaceChildren();
  }
  return {
    /** v: a frame of vote.js, or null. */
    paint(v) {
      if (!v) { hide(); return; }
      if (!box) build();
      box.hidden = false;
      const now = `${v.n}/${v.cards.join()}`;
      if (now !== key) {
        key = now; chips = phase = ''; lit = -1;
        parts.title.textContent = questionOf(v);
        parts.grid.style.setProperty('--columns', columnsOf(v.cards.length)); parts.grid.dataset.count = v.cards.length;
        parts.grid.replaceChildren(...v.cards.map((_, i) => { const card = drawCard(v, i, 'div'); card.append(el('div', 'vote-names')); return card; }));
      }
      const words = wordsOf(v); if (parts.words.textContent !== words) parts.words.textContent = words;
      showClock(parts.clock, v.phase === 'vote' && !v.lining ? v.left : null);
      const votes = JSON.stringify(v.votes);
      if (votes !== chips) {
        chips = votes;
        [...parts.grid.children].forEach((card, i) => card.querySelector('.vote-names').replaceChildren(...v.votes.filter(([, c]) => c === i).map(([id]) => {
          const p = player(id), chip = el('b', '', p?.name ?? ''); chip.style.setProperty('--c', p?.color ?? '#5b6470'); return chip;
        })));
      }
      if (v.lit !== lit || v.phase !== phase) {
        [...parts.grid.children].forEach((card, i) => { card.toggleAttribute('data-lit', i === v.lit); card.toggleAttribute('data-out', v.phase === 'won' ? i !== v.lit : v.phase === 'tie' && !v.tied.includes(i)); });
        box.dataset.phase = v.phase;
        if (v.phase === 'won' && phase !== 'won') sound.event('goal'); else if (v.phase === 'tie') sound.tone?.(520 + 90 * v.lit, 0.07, { type: 'triangle', gain: 0.18 });
        lit = v.lit; phase = v.phase;
      }
      for (const [id, d] of dots) if (!v.dots.some((r) => r[0] === id)) { d.remove(); dots.delete(id); }
      for (const [id, x, y, held] of v.dots) {
        let d = dots.get(id);
        if (!d) { const p = player(id); d = el('div', 'vote-dot'); d.append(el('i'), el('b', '', p?.name ?? '')); d.style.setProperty('--c', p?.color ?? '#5b6470'); dots.set(id, d); parts.sky.append(d); }
        d.style.left = `${((x + 1) * 50).toFixed(1)}%`; d.style.top = `${((1 - y) * 50).toFixed(1)}%`; d.style.setProperty('--held', `${Math.round(held * 360)}deg`);
      }
    },
  };
}
