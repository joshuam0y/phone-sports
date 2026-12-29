// The big screen just before a game: what is next, a player showing how to hold the phone, a tip and who is ready.
import { iconOf, modeOf } from './catalog.js';
import { LESSONS, lessonsFor } from './lessons.js';
import { pressFor } from './tips.js';

const make = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });

/** player(): whose character shows it. */
export function createReadyCard(box, { player }) {
  let shown = null, coach = null, ticket = 0, parts = null;

  function stop() {
    ticket++;
    try { coach?.dispose(); } catch { /* half built */ }
    coach = null;
  }
  async function demo(stage, lesson) {
    const mine = ++ticket;
    try {
      const { createCoach } = await import('./coach.js');
      if (mine !== ticket) return;
      const canvas = document.createElement('canvas'), who = player();
      stage.replaceChildren(canvas);
      coach = createCoach(canvas, { avatar: who?.avatar, color: who?.color });
      coach.show(lesson, who?.handed === 'left');
    } catch (err) { console.warn(err); if (mine === ticket) { stop(); stage.replaceChildren(); } } // the picture is enough
  }
  addEventListener('resize', () => { try { coach?.resize(); } catch { /* next time */ } });

  return {
    show(sport, b) {
      if (shown !== b.n) {
        stop();
        shown = b.n;
        box.style.setProperty('--c', sport.color);
        const left = make('div', 'rc-show'), stage = make('div', 'rc-stage'), words = make('div', 'rc-words');
        left.innerHTML = iconOf(sport); // our own drawing
        left.append(stage, make('b', 'rc-press', pressFor(sport.id, b.mode)));
        parts = { who: make('div', 'rc-who'), left: make('p', 'rc-left') };
        words.append(make('small', '', `Up next · ${modeOf(sport, b.mode)}`), make('h2', '', sport.name), make('p', '', sport.blurb), make('p', 'rc-tip', `Tip: ${String(b.tip ?? '').slice(0, 90)}`), parts.who, parts.left);
        box.replaceChildren(left, words);
        const kind = lessonsFor(sport.id, b.mode)[0];
        if (kind) demo(stage, LESSONS[kind]);
      }
      parts.who.replaceChildren(...(Array.isArray(b.list) ? b.list.slice(0, 8) : []).map((p) => {
        const chip = make('span', p.done ? 'done' : '', `${p.done ? '✓ ' : ''}${p.name}`);
        chip.style.setProperty('--c', p.color);
        return chip;
      }));
      parts.left.textContent = Number.isFinite(b.left) ? `Tap Ready on your phone. Starting in ${b.left} s` : 'Tap Ready on your phone';
    },
    hide() { if (shown === null) return; stop(); shown = null; box.replaceChildren(); },
  };
}
