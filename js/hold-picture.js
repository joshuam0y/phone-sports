// How to hold the phone, as one small drawing: you see your own hand from behind, or the phone from the side with the TV. Our own drawings.
const S = (inner) => `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const TV = '<rect x="70" y="16" width="20" height="46" rx="5" fill="currentColor" fill-opacity=".25"/>';
export const HOLD_PICTURES = {
  // Like a remote: the top looks at the TV.
  remote: S(`${TV}<rect x="6" y="58" width="38" height="13" rx="5" fill="currentColor" transform="rotate(-20 25 64)"/><path d="M50 50l9-4" stroke-dasharray="1 9"/><path d="M12 84q12 8 24-6"/>`),
  // Standing up in the hand, the screen toward you; it turns to the left and to the right.
  upright: S('<rect x="35" y="12" width="30" height="54" rx="7" fill="currentColor" fill-opacity=".25"/><path d="M44 21h12"/><path d="M34 62q-6 24 16 26t16-26"/><path d="M20 28L8 40l12 12M80 28l12 12-12 12"/>'),
  // Flat like a plate, tipped to a side.
  flat: S('<path d="M30 34h40l14 26H16z" fill="currentColor" fill-opacity=".25"/><path d="M42 42h16"/><path d="M8 66q2 16 18 18M26 84l-9-7M26 84l-8 7M92 66q-2 16-18 18M74 84l9-7M74 84l8 7"/>'),
};
/** Which drawing belongs to what the game listens for. */
export const pictureFor = (detect) => ({ dart: 'remote', bow: 'remote', hunt: 'remote', throw: 'upright', rod: 'upright', disc: 'flat' })[detect] ?? null;
