// The moves on the phone: four groups, six moving pictures at most, one tap. And the big button that answers somebody who waits.
import { EMOTES, MOVE_GROUPS } from './moves.js';
import { movePicture } from './move-picture.js';

const TITLE = { highfive: 'High five', duo: 'Dance', hug: 'Hug' };
/** box: where the Moves button lives. send(id): does a move, or 'join'. */
export function createMoves({ box, open, host, send, tone = () => {} }) {
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const button = (text, onclick, className = '') => el('button', { type: 'button', textContent: text, onclick, className });
  const tabs = el('div', { className: 'move-tabs' }), grid = el('div', { className: 'move-grid' }), hint = el('p', { className: 'move-hint' });
  const sheet = el('section', { id: 'moveSheet', hidden: true }, tabs, grid, hint, button('Close', () => show(false), 'big move-close'));
  sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-label', 'Moves'); tabs.setAttribute('role', 'tablist');
  const invite = button('', () => { invite.hidden = true; send('join'); tone(620, 760, 0.06, 0.12); }); invite.id = 'moveInvite'; invite.hidden = true;
  host.append(sheet); box.append(invite);
  let group = MOVE_GROUPS[0], pictures = [], timer = 0, began = 0, last = '';

  tabs.append(...MOVE_GROUPS.map((g) => { const b = button(g.name, () => { group = g; paint(); }); b.dataset.group = g.id; b.setAttribute('role', 'tab'); return b; }));
  function paint() {
    for (const b of tabs.children) b.setAttribute('aria-selected', String(b.dataset.group === group.id));
    pictures = group.moves.map((m) => { const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('aria-hidden', 'true'); return [m.id, svg]; });
    grid.replaceChildren(...group.moves.map((m, i) => { const b = button('', () => { show(false); send(m.id); tone(620, 760, 0.06, 0.12); }); b.dataset.emote = m.id; b.append(pictures[i][1], el('span', { textContent: m.name })); return b; }));
    hint.textContent = group.id === 'two' ? 'Tap one. A friend comes close and joins in.' : '';
    began = performance.now(); draw();
  }
  const still = matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function draw() { const t = still ? 0.8 : (performance.now() - began) / 1000 + 0.3; for (const [id, svg] of pictures) svg.innerHTML = movePicture(id, t); }
  function show(on) {
    if (on === !sheet.hidden) return;
    sheet.hidden = !on; open.setAttribute('aria-expanded', String(on)); clearInterval(timer);
    if (on) { paint(); if (!still) timer = setInterval(draw, 70); tabs.querySelector('[aria-selected=true]')?.focus({ preventScroll: true }); }
  }
  open.onclick = () => show(true);
  return {
    show,
    /** ask: {name, move} when somebody nearby waits, or null. */
    invite(ask) {
      const m = ask && EMOTES.find((e) => e.id === ask.move), key = m ? `${m.id} ${ask.name}` : '';
      if (key === last) return; last = key;
      open.hidden = Boolean(m); invite.hidden = !m; if (!m) return;
      invite.replaceChildren(el('b', { textContent: TITLE[m.id] ?? m.name }), el('span', { textContent: `with ${ask.name}` })); tone(520, 780, 0.12, 0.12);
    },
  };
}
