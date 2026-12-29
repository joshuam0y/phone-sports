// The look of a player's character. Plain data: it is stored on the phone and sent to the big screen.
export const AVATAR_OPTIONS = {
  skin: ['#ffdfc4', '#f0c08d', '#d99e6a', '#b97a4b', '#8d5524', '#5c3a21', '#7ec8f0', '#8bd17c'],
  hair: ['none', 'short', 'spiky', 'long', 'bun', 'afro'],
  hairColor: ['#1d1a1a', '#4e2f1c', '#8a5a2b', '#d9b45b', '#b3402a', '#9a9a9a', '#e85aad', '#3d7ff0'],
  hat: ['none', 'cap', 'visor', 'bucket', 'crown'],
  face: ['smile', 'cool', 'determined', 'surprised'],
  glasses: ['none', 'round', 'shades'],
  shirt: ['#e8432e', '#2878e0', '#e39a00', '#8a44cf', '#1f9d55', '#f27ab0', '#f5f5ee', '#22262e', '#19b5b1', '#ff8a3c'],
  pants: ['#2d3a55', '#c8b48a', '#22262e', '#f5f5ee', '#7a3b2e', '#2f6b3f', '#8d95a3', '#d94f70'],
  build: ['small', 'regular', 'tall'],
};
export const COLOR_PARTS = ['skin', 'hairColor', 'shirt', 'pants'];

export function randomAvatar(random = Math.random) {
  return Object.fromEntries(Object.entries(AVATAR_OPTIONS)
    .map(([part, options]) => [part, options[Math.floor(random() * options.length)]]));
}

// Anything unknown is replaced, so data from another device can be trusted afterwards.
export function cleanAvatar(raw) {
  return Object.fromEntries(Object.entries(AVATAR_OPTIONS)
    .map(([part, options]) => [part, options.includes(raw?.[part]) ? raw[part] : options[part === 'build' ? 1 : 0]]));
}
