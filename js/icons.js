// Small drawings for the buttons, all one line thick, in the colour of the words next to them.
const DRAW = {
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21"/>',
  people: '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c0-4 3-6.500 6.500-6.500s6.500 2.500 6.500 6.500M16 5a3.500 3.500 0 0 1 0 6.500M18 14c2.300.900 3.500 3 3.500 6"/>',
  pen: '<path d="M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19z"/>',
  shirt: '<path d="M8 4L3 7.500l2 4 2.500-1V20h9v-9.500l2.500 1 2-4L16 4c-1 2-7 2-8 0z"/>',
  chat: '<path d="M4 5h16v11H11l-4.500 4v-4H4z"/>',
  invite: '<circle cx="9.500" cy="8" r="3.500"/><path d="M3 20c0-4 3-6.500 6.500-6.500S16 16 16 20M19 7v6M16 10h6"/>',
  cup: '<path d="M7 4h10v6a5 5 0 0 1-10 0zM7 6H3.500c0 3 1.500 4.500 3.700 4.500M17 6h3.500c0 3-1.500 4.500-3.700 4.500M12 15v4M8 20h8"/>',
  phone: '<rect x="7" y="2.500" width="10" height="19" rx="2.500"/><path d="M11 18.500h2"/>',
  flag: '<path d="M7 21V3l11 4.500L7 12"/>',
  settings: '<path d="M4 7h9m5 0h2M4 17h2m5 0h9"/><circle cx="15.500" cy="7" r="2.500"/><circle cx="8.500" cy="17" r="2.500"/>',
  ball: '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c-5 5-5 12 0 17M12 3.500c5 5 5 12 0 17"/>',
};
export const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${DRAW[name] ?? ''}</svg>`;
/** <b data-icon="chat"></b> in the page becomes the drawing. */
export function drawIcons(root) { for (const el of root.querySelectorAll('[data-icon]')) el.innerHTML = icon(el.dataset.icon); } // our own drawings
