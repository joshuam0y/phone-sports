// The pitcher's phone: nine squares to lock the spot, and what each arm motion throws. Nobody else sees it.
const DRAW = { // the way the hand goes, for a right hand; a left hand sees it mirrored
  over: 'M9 40C8 16 24 6 41 20M41 20l-2-11M41 20l-11 0', side: 'M6 22C14 38 32 40 43 27M43 27l-11-1M43 27l-1 11',
  under: 'M7 10C8 36 26 46 41 28M41 28l-11 2M41 28l1 11', out: 'M25 44V24M12 26C10 4 40 4 38 24M38 24l-9-6M38 24l7-8', in: 'M25 44V24M38 26C40 4 10 4 12 24M12 24l9-6M12 24l-7-8',
};
/** node: a small chart; paint(list, left): list is [{ way, how, label, soft, on }], or nothing. Every word becomes text, never markup. */
export function createPitchChart(make) {
  const node = make('<ul class="ac-pitches" aria-label="How to throw each pitch" hidden></ul>'); let was = '';
  return {
    node,
    paint(list, left) {
      const rows = Array.isArray(list) ? list.filter((r) => Object.hasOwn(DRAW, r?.way ?? '')).slice(0, 6) : [], key = JSON.stringify([rows, left]);
      if (key === was) return; was = key; node.hidden = !rows.length; node.toggleAttribute('data-left', Boolean(left));
      node.replaceChildren(...rows.map((r) => {
        const li = make(`<li><svg viewBox="0 0 50 50" aria-hidden="true"><path d="${DRAW[r.way]}" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg><p><span></span><b></b><small></small></p></li>`);
        li.toggleAttribute('data-on', r.on === true);
        for (const [tag, words] of [['span', r.how], ['b', r.label], ['small', r.soft]]) li.querySelector(tag).textContent = typeof words === 'string' ? words : '';
        return li;
      }));
    },
  };
}
