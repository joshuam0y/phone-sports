// "Find an open room" on the big screen: large buttons with the game and how many people are there. Nothing else is known about them.
import { iconOf, sportById } from './catalog.js';

export function createFinder({ button, look, go }) {
  const box = document.createElement('section'); box.id = 'finder'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'finderTitle');
  box.innerHTML = '<div><h2 id="finderTitle">Open rooms</h2><p role="status"></p><ul></ul><button type="button">Close</button></div>'; // fixed markup
  document.body.append(box);
  const [, words, list, shut] = box.firstChild.children; let timer;
  const close = () => { box.hidden = true; clearInterval(timer); button.focus({ preventScroll: true }); button.blur(); };
  shut.onclick = close; box.onclick = (e) => { if (e.target === box) close(); }; addEventListener('keydown', (e) => { if (e.key === 'Escape' && !box.hidden) close(); });
  button.onclick = () => { words.textContent = 'Looking…'; list.replaceChildren(); box.hidden = false; shut.focus({ preventScroll: true }); look(); timer = setInterval(look, 8000); };
  return {
    show(known) { button.hidden = !known; if (!known && !box.hidden) close(); },
    rooms(rooms) {
      if (box.hidden || !rooms) return;
      const known = rooms.map((r) => ({ ...r, sport: sportById(r.game) })).filter((r) => r.sport);
      words.textContent = known.length ? 'Tap one to ask if you can play.' : 'No open rooms right now. Try again in a minute.';
      list.replaceChildren(...known.map((r) => {
        const li = document.createElement('li'), b = document.createElement('button'), pic = document.createElement('i'), text = document.createElement('b'), n = document.createElement('span');
        b.type = 'button'; pic.innerHTML = iconOf(r.sport); text.textContent = r.sport.name; n.textContent = r.people === 1 ? '1 person' : `${r.people} people`; // the picture is our own
        b.append(pic, text, n); b.onclick = () => go(r.id); li.append(b); return li;
      }));
    },
  };
}
