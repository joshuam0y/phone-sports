// The look of a player's character. Plain data: it is stored on the phone and sent to the big screen.
// Saved characters must keep loading: only ever ADD options or parts, and let the first option of a new
// part be what characters looked like before that part existed.
export const AVATAR_OPTIONS = {
  skin: ['#ffdfc4', '#f0c08d', '#d99e6a', '#b97a4b', '#8d5524', '#5c3a21', '#7ec8f0', '#8bd17c', '#f7c9b0', '#a5673f', '#c7a2f2', '#ff9d8a'],
  hair: ['none', 'short', 'spiky', 'long', 'bun', 'afro', 'buzz', 'side', 'bob', 'ponytail', 'pigtails', 'curly', 'mohawk', 'dreads', 'braids', 'waves', 'space buns', 'quiff', 'fringe', 'puffs', 'side braid', 'flat top', 'thin'],
  hairColor: ['#1d1a1a', '#4e2f1c', '#8a5a2b', '#d9b45b', '#b3402a', '#9a9a9a', '#e85aad', '#3d7ff0', '#f3ead6', '#7a45c9', '#2fae74', '#ff8a3c'],
  hat: ['none', 'cap', 'visor', 'bucket', 'crown', 'beanie', 'cowboy', 'top hat', 'headband', 'helmet', 'party', 'chef', 'wizard', 'straw', 'propeller', 'pirate', 'viking', 'cat ears', 'bunny ears', 'flowers', 'halo', 'sun hat', 'backwards cap', 'beret', 'captain', 'bandana', 'bow', 'earmuffs', 'swim cap'],
  face: ['smile', 'cool', 'determined', 'surprised', 'wink', 'grin', 'tongue', 'sleepy', 'lashes', 'freckles', 'laughing', 'shy', 'kiss', 'proud'],
  glasses: ['none', 'round', 'shades', 'square', 'star', 'heart', 'goggles', 'sport', 'eye patch', 'monocle', 'cat eye', 'big round', 'reading', 'stripes', 'snorkel'],
  shirt: ['#e8432e', '#2878e0', '#e39a00', '#8a44cf', '#1f9d55', '#f27ab0', '#f5f5ee', '#22262e', '#19b5b1', '#ff8a3c', '#9fd8ff', '#c9ee5a', '#7b1f3a', '#ffd84a', '#8d95a3', '#173f8a', 'mine'], // mine: the colour of the player's own name
  pants: ['#2d3a55', '#c8b48a', '#22262e', '#f5f5ee', '#7a3b2e', '#2f6b3f', '#8d95a3', '#d94f70', '#3f7fd1', '#6d3fa8', '#e8a020', '#d8472f'],
  build: ['small', 'regular', 'tall'],
  beard: ['none', 'mustache', 'goatee', 'beard', 'long beard'],
  top: ['tee', 'stripes', 'jersey', 'polo', 'hoodie', 'tank', 'jacket', 'vest', 'overalls', 'tuxedo', 'basketball', 'soccer', 'baseball', 'sash', 'holiday', 'sweater', 'dress'],
  bottom: ['pants', 'shorts', 'track', 'skirt', 'cargo'],
  shoes: ['sneakers', 'white', 'black', 'high tops', 'boots', 'gold', 'sandals', 'bunny', 'stripes', 'rain boots', 'slippers', 'roller skates', 'ballet'],
  extra: ['none', 'scarf', 'bow tie', 'medal', 'headphones', 'backpack', 'cape', 'wings', 'guitar'],
  costume: ['none', 'astronaut', 'dino', 'robot', 'panda', 'hero', 'ninja', 'bee', 'knight'],
};
export const COLOR_PARTS = ['skin', 'hairColor', 'shirt', 'pants'];

// How the character maker groups the parts.
export const CATEGORIES = [
  { id: 'costume', name: 'Costumes', parts: ['costume'] },
  { id: 'face', name: 'Face', parts: ['skin', 'face', 'beard'] },
  { id: 'hair', name: 'Hair', parts: ['hair', 'hairColor'] },
  { id: 'hat', name: 'Hats', parts: ['hat'] },
  { id: 'glasses', name: 'Glasses', parts: ['glasses'] },
  { id: 'top', name: 'Tops', parts: ['top', 'shirt'] },
  { id: 'bottom', name: 'Bottoms', parts: ['bottom', 'pants'] },
  { id: 'shoes', name: 'Shoes', parts: ['shoes'] },
  { id: 'extra', name: 'Extras', parts: ['extra'] },
  { id: 'build', name: 'Size', parts: ['build'] },
];

const STANDARD = { build: 1, shirt: AVATAR_OPTIONS.shirt.indexOf('mine') };
/** The look with the player's own colour filled in, ready to draw. */
export const dressed = (avatar, color) => (avatar.shirt === 'mine' ? { ...avatar, shirt: color } : avatar);
const RARE = { beard: 0.3, glasses: 0.45, extra: 0.5, costume: 0.12 }; // otherwise everybody wears everything at once
const CLOTHES = ['top', 'bottom', 'shoes', 'extra', 'costume'];
const pick = (options, random) => options[Math.min(options.length - 1, Math.floor(random() * options.length))];

/** `full` also shuffles the clothes; without it the result can still be put into a team uniform. */
export function randomAvatar(random = Math.random, { full = false } = {}) {
  return Object.fromEntries(Object.entries(AVATAR_OPTIONS).map(([part, options]) => {
    if (!full && CLOTHES.includes(part)) return [part, options[0]];
    if (part in RARE && random() > RARE[part]) return [part, options[0]];
    return [part, pick(options, random)];
  }));
}

// Anything unknown is replaced, so data from another device can be trusted afterwards.
export function cleanAvatar(raw) {
  return Object.fromEntries(Object.entries(AVATAR_OPTIONS)
    .map(([part, options]) => [part, options.includes(raw?.[part]) ? raw[part] : options[STANDARD[part] ?? 0]]));
}
