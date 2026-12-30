// The cup on the big screen: the bracket between matches, and a line of cheers and countdowns while people play.
// Plain HTML over the canvas of the sport; styles in css/arcade.css (.cup-). Names only ever become text.
import { clockText } from './clock.js';
import { pairOf, placesOf } from './bracket.js';

function el(tag, className = '', text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Small lines at the top while people play. forWhom(slot): a name to cheer for. line: for one message of the sport. */
export function createCheers(canvas, players, forWhom = () => '') {
  const side = el('div', 'cup-side'), line = el('p', 'cup-hold'), cheers = el('div', 'cup-cheers');
  side.append(line, cheers); canvas.after(side);
  return {
    line,
    /** Goes away by itself. One line for each person, three at most. */
    add(slot) {
      const p = players[slot], name = forWhom(slot), key = String(slot);
      cheers.querySelector(`[data-by="${key}"]`)?.remove();
      while (cheers.children.length >= 3) cheers.firstChild.remove();
      const one = el('p', '', `${p.name}: ${name ? `Go ${name}!` : 'Hooray!'}`);
      one.dataset.by = key; one.style.setProperty('--c', p.color);
      one.onanimationend = () => one.remove();
      cheers.append(one);
    },
    dispose() { side.remove(); },
  };
}

/** rule: how a match is won, in a few words. line: where a countdown goes while people play (createCheers). */
export function createCupBoard(canvas, cup, { rule = '', line = el('p') } = {}) {
  const { players } = cup, board = el('section', 'cup-board');
  const head = el('header'), title = el('h2'), info = el('p'), clock = el('b', 'cup-clock clock'), grid = el('div', 'cup-grid'), foot = el('footer');
  head.append(title, info, clock); board.append(head, grid, foot);
  canvas.after(board);
  let shown = '', before = '';

  function person(slot, m, i, k) {
    const row = el('li', slot < 0 ? 'open' : m.winner < 0 ? '' : m.winner === slot ? 'won' : 'lost'), p = players[slot];
    const from = m[k ? 'b' : 'a'], wait = from.win ?? from.lose;
    row.style.setProperty('--c', p?.color ?? '#b9b59f');
    row.append(el('span', '', p ? p.name : `${from.win !== undefined ? 'Winner' : 'Loser'} of match ${wait + 1}`));
    if (m.winner >= 0) row.append(el('b', '', m.walk ? (m.winner === slot ? 'through' : 'away') : String(m.score[k])));
    return row;
  }
  function draw() {
    const { bracket: br, waiting } = cup, live = cup.index, names = cup.pair().map((s) => players[s].name);
    title.textContent = `${cup.match().name}: ${names.join(' v ')}`;
    const left = br.matches.filter((m) => m.winner < 0).length;
    info.textContent = [left === 1 ? 'The last match' : `${left} matches left`, rule].filter(Boolean).join(' · ');
    const rounds = [];
    br.matches.forEach((m, i) => {
      const box = el('div', `cup-match${i === live ? ' live' : ''}${m.winner >= 0 ? ' done' : ''}`), list = el('ol');
      const pair = pairOf(br, i); list.append(...pair.map((s, k) => person(s, m, i, k)));
      box.append(el('h3', '', `${i + 1} · ${m.name}`), list);
      (rounds[m.round] ??= []).push(box);
    });
    grid.replaceChildren(...rounds.map((list) => { const col = el('div', 'cup-round'); col.append(...(list.length === 2 && br.n === 4 && list[1].textContent.includes('Final') ? list.reverse() : list)); return col; }));
    // What the others think, and who has guessed well so far.
    const votes = cup.pair().map((s) => waiting.guess.filter((g) => g === s).length), good = placesOf(br, waiting.bonus).map((p) => p.slot).filter((s) => waiting.bonus[s]).sort((a, b) => waiting.bonus[b] - waiting.bonus[a]);
    const poll = el('p', 'cup-poll'), stars = el('p', 'cup-stars');
    poll.append(el('span', '', votes[0] + votes[1] ? 'Who will win?' : 'Not playing? Guess the winner on your phone!'), ...(votes[0] + votes[1] ? cup.pair().map((s, k) => { const b = el('b', '', `${players[s].name} ${votes[k]}`); b.style.setProperty('--c', players[s].color); return b; }) : []));
    if (good.length) stars.append(el('span', '', br.n > 4 ? 'Right guesses (they break ties)' : 'Right guesses'), ...good.map((s) => { const b = el('b', '', `${players[s].name} +${waiting.bonus[s]}`); b.style.setProperty('--c', players[s].color); return b; }));
    foot.replaceChildren(poll, stars);
  }
  return {
    update() {
      const { waiting } = cup, on = cup.phase === 'show', away = cup.missing >= 0 ? players[cup.missing].name : '';
      board.toggleAttribute('data-on', on);
      if (on) {
        const key = JSON.stringify([cup.index, cup.bracket.matches.map((m) => m.winner), waiting.guess, waiting.bonus, cup.bracket.order]);
        if (key !== shown) { shown = key; draw(); }
        const s = Math.max(0, Math.ceil(cup.show - cup.t));
        const words = away ? `Waiting for ${away}… ${clockText(cup.left)}` : clockText(s);
        if (words !== before) clock.textContent = before = words;
      }
      const says = !on && away && cup.phase === 'play' ? `Waiting for ${away}… ${clockText(cup.left)}` : '';
      if (line.textContent !== says) line.textContent = says;
    },
    dispose() { board.remove(); },
  };
}
