// The character maker's choices as pictures: the person themselves with each hat, haircut or pair of shoes. Two rows at a time; Back and More under them turn the page.
// The 3D preview draws them one after another, so the phone never stops for it. Without 3D there are words, as before.
const EACH = 6; // two rows, so nobody has to scroll to find Back and More
const BARE = ['hair', 'hat', 'top', 'bottom', 'shoes', 'extra', 'glasses', 'beard']; // shown without the costume

export function createPictures({ avatar, preview, color }) {
  let jobs = [], raf = 0; const page = {}, shown = new Set();
  const say = (option) => option[0].toUpperCase() + option.slice(1);
  const lookOf = (part, option) => ({ ...avatar(), ...(BARE.includes(part) && { costume: 'none' }), ...(part === 'extra' && { hat: 'none' }), [part]: option });
  function step() {
    raf = 0; const p = preview();
    while (p && jobs.length) {
      const { canvas, part, option } = jobs.shift(); if (!canvas.isConnected) continue;
      const look = lookOf(part, option), key = JSON.stringify(look) + color(); if (canvas.key === key) continue;
      try { p.picture(look, part, canvas, color()); canvas.key = key; canvas.hidden = false; } catch { jobs = []; }
      break;
    }
    if (p && jobs.length) raf = requestAnimationFrame(step);
  }
  /** Draws again what changed: after a new skin colour, or when the preview is ready. */
  function refresh() {
    jobs = []; for (const c of shown) { if (!c.canvas.isConnected) shown.delete(c); else jobs.push(c); }
    if (jobs.length && !raf) raf = requestAnimationFrame(step);
  }
  /** box: an empty group element. Fills it with the options of one part. */
  function fill(box, part, options, { head }) {
    const size = EACH, all = options.length <= size, pages = all ? 1 : Math.ceil(options.length / size);
    page[part] ??= Math.floor(Math.max(0, options.indexOf(avatar()[part])) / size);
    const paint = () => {
      const from = all ? 0 : page[part] % pages * size, list = all ? options : options.slice(from, from + size);
      const tiles = list.map((option) => {
        const b = Object.assign(document.createElement('button'), { type: 'button' }), canvas = Object.assign(document.createElement('canvas'), { width: 176, height: 176, hidden: true });
        b.dataset.part = part; b.dataset.option = option; b.setAttribute('aria-pressed', String(avatar()[part] === option)); b.append(canvas, Object.assign(document.createElement('span'), { textContent: say(option) }));
        shown.add({ canvas, part, option }); return b;
      });
      if (!all) {
        const at = page[part] % pages, turn = (text, to) => {
          const b = Object.assign(document.createElement('button'), { type: 'button', className: 'more', textContent: text, disabled: to < 0 || to >= pages });
          b.onclick = (e) => { e.stopPropagation(); page[part] = to; paint(); (box.querySelector(`.more:${to > at ? 'last' : 'first'}-of-type:not(:disabled)`) ?? box.querySelector('.more:not(:disabled)'))?.focus({ preventScroll: true }); }; return b;
        };
        const nav = Object.assign(document.createElement('div'), { className: 'pages' }); nav.append(turn('‹ Back', at - 1), Object.assign(document.createElement('small'), { textContent: `${at + 1} of ${pages}` }), turn('More ›', at + 1)); tiles.push(nav);
      }
      box.replaceChildren(...(head ? [head] : []), ...tiles); requestAnimationFrame(refresh);
    };
    paint();
  }
  return { fill, refresh, /** Next time a group opens on the page with what is worn. */ forget() { for (const k of Object.keys(page)) delete page[k]; shown.clear(); jobs = []; } };
}
