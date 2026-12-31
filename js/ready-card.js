// The big screen just before a game: what is next, a player showing how to hold the phone, a tip and who is ready.
import { clockText } from './clock.js';
import { iconOf, modeOf } from './catalog.js';
import { LESSONS, lessonsFor } from './lessons.js';
import { pressFor } from './tips.js';
import { clipOf, moveOf } from './try-moves.js';

const make = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });

/** player(): whose character shows it. people(id): the one who is trying. */
export function createReadyCard(box, { player, people = () => null }) {
  let shown = null, coach = null, ticket = 0, parts = null;

  function stop() {
    ticket++;
    try { coach?.dispose(); } catch { /* half built */ }
    coach = null;
  }
  async function demo(stage, lesson, who = player()) {
    const mine = ++ticket;
    try {
      const { createCoach } = await import('./coach.js');
      if (mine !== ticket) return;
      const canvas = document.createElement('canvas');
      stage.replaceChildren(canvas);
      coach = createCoach(canvas, { avatar: who?.avatar, color: who?.color });
      coach.show(lesson, who?.handed === 'left');
    } catch (err) { console.warn(err); if (mine === ticket) { stop(); stage.replaceChildren(); } } // the picture is enough
  }
  addEventListener('resize', () => { try { coach?.resize(); } catch { /* next time */ } });

  // Everybody's phone points at the big screen: one dot each, over everything.
  const dots = new Map(), sky = make('div', 'rc-dots');
  document.body.append(sky);
  const clean = (v) => Math.min(1, Math.max(-1, Number(v) || 0));

  return {
    /** Where a phone points: -1..1, right and up of the middle. */
    dot(p, x, y) {
      if (shown === null || !p) return;
      let d = dots.get(p.id);
      if (!d) { d = make('div', 'rc-dot'); d.append(make('i'), make('b', '', p.name)); d.style.setProperty('--c', p.color); dots.set(p.id, d); sky.append(d); }
      d.style.transform = `translate(${(50 + clean(x) * 46).toFixed(2)}vw,${(50 - clean(y) * 44).toFixed(2)}vh)`;
    },
    /** here(id): this player looks at this screen. What they are trying is shown large. */
    show(sport, b, here = () => true) {
      if (shown !== b.n) {
        stop();
        shown = b.n;
        box.style.setProperty('--c', sport.color);
        const left = make('div', 'rc-show'), stage = make('div', 'rc-stage'), words = make('div', 'rc-words');
        left.innerHTML = iconOf(sport, sport.modes?.find((m) => m.id === b.mode)); // our own drawing
        left.append(stage, make('b', 'rc-press', pressFor(sport.id, b.mode)));
        parts = { who: make('div', 'rc-who'), left: make('p', 'rc-left'), stage, now: make('div', 'rc-now'), move: '' };
        parts.now.append(make('small'), make('b'));
        words.append(make('small', '', `Up next · ${modeOf(sport, b.mode, b.list?.length)}`), make('h2', '', sport.name), make('p', '', sport.blurb), make('p', 'rc-tip', `Tip: ${String(b.tip ?? '').slice(0, 90)}`), parts.now, parts.who, parts.left);
        box.replaceChildren(left, words);
        const kind = lessonsFor(sport.id, b.mode)[0];
        if (kind) demo(stage, LESSONS[kind]);
      }
      const list = Array.isArray(b.list) ? b.list : [], busy = list.find((p) => !p.done && !p.tried && moveOf(p.move) && here(p.id)), move = busy ? moveOf(busy.move) : null, key = busy ? `${busy.id}/${busy.move}` : '';
      box.toggleAttribute('data-try', Boolean(move));
      if (move) { parts.now.firstChild.textContent = `${busy.name}, try it`; parts.now.lastChild.textContent = move.say; }
      if (key && key !== parts.move) { parts.move = key; stop(); demo(parts.stage, clipOf(busy.move), people(busy.id) ?? player()); }
      const crew = list.slice(0, 8), chipOf = (p) => {
        const chip = make('span', p.done ? 'done' : '', p.done ? `✓ ${p.name}: ready` : p.tried ? `${p.name}: tried it` : moveOf(p.move) ? `${p.name}: try ${moveOf(p.move).to}` : p.name);
        chip.style.setProperty('--c', p.color);
        return chip;
      }, teams = Array.isArray(b.teams) ? b.teams.map((t) => t.map((q) => crew.find((p) => p.id === q.id)).filter(Boolean)) : null;
      parts.who.toggleAttribute('data-teams', Boolean(teams));
      parts.who.replaceChildren(...(teams ? [...teams[0].map(chipOf), make('b', '', 'against'), ...teams[1].map(chipOf)] : crew.map(chipOf)));
      for (const [id, d] of dots) if (!b.list?.some((p) => p.id === id)) { d.remove(); dots.delete(id); }
      parts.left.textContent = Number.isFinite(b.left) ? `Starts in ${clockText(b.left)}` : list.some((p) => p.tried) ? 'It starts when everybody has tried it' : 'Look at your phone. Everybody tries it first';
    },
    hide() { if (shown === null) return; sky.replaceChildren(); dots.clear(); stop(); shown = null; box.replaceChildren(); },
  };
}
