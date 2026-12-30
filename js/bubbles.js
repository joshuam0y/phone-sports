// What people type, in a bubble over their head. Where a head is on screen comes from whoever draws the picture.
import { liftTags } from './plaza.js';

const SHOW = 6000;

/** box: the element the bubbles go in. */
export function createBubbles(box) {
  const all = new Map(); // id -> {el, until, size}
  const drop = (id) => { all.get(id)?.el.remove(); all.delete(id); };
  return {
    say(id, text, color, now, big = false) {
      drop(id);
      const node = document.createElement('div'); node.className = big ? 'bubble big' : 'bubble'; node.textContent = text; node.style.setProperty('--c', color); node.style.visibility = 'hidden';
      box.append(node); all.set(id, { el: node, until: now + (big ? 2600 : SHOW), size: null });
    },
    /** heads: id -> {x, y, up} as shares of the picture and pixels, or null when out of view. */
    frame(now, headOf) {
      if (!all.size) return;
      const shown = [];
      for (const [id, b] of [...all]) {
        if (now > b.until) { drop(id); continue; }
        const at = headOf(id); b.el.style.visibility = at ? '' : 'hidden'; if (!at) continue;
        b.size ??= [b.el.offsetWidth, b.el.offsetHeight];
        const [w, h] = b.size;
        shown.push({ el: b.el, w, h, x: Math.max(w / 2 + 6, Math.min(innerWidth - w / 2 - 6, at.x * innerWidth)), y: Math.max(h + 6, at.y * innerHeight - (at.up ?? 0)) });
      }
      liftTags(shown).forEach((up, i) => { const { el, x, y } = shown[i]; el.style.transform = `translate(${x.toFixed(1)}px, ${(y - up).toFixed(1)}px) translate(-50%, -100%)`; });
    },
    clear() { for (const id of [...all.keys()]) drop(id); },
  };
}
