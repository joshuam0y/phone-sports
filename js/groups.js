// The five kinds of games. The menu on the phone and the areas of the park use the same names, colours and games, so a sign and a button mean the same.
export const GROUPS = [
  { id: 'nets', name: 'Nets & rackets', color: '#0f8f96', sports: ['tennis', 'pickleball', 'badminton', 'tabletennis', 'volleyball'] },
  { id: 'aim', name: 'Aim & fight', color: '#7a4fd0', sports: ['boxing', 'karate', 'sword', 'archery', 'hunting', 'fishing'] },
  { id: 'run', name: 'Race & jump', color: '#2f7fd6', sports: ['track', 'snow', 'wake', 'karts', 'race', 'dash', 'tower'] },
  { id: 'party', name: 'Party fun', color: '#d8447f', sports: ['party', 'board', 'airhockey', 'darts', 'bowling'] },
  { id: 'ball', name: 'Ball games', color: '#e0703f', sports: ['basketball', 'golf', 'frisbee', 'baseball'] },
];
/** Games that are alike share one spot in the park, so that the park stays small. The first one stands there; friends vote on which one they play. */
export const FAMILIES = [
  { name: 'Racket Sports', sports: ['tennis', 'pickleball', 'badminton', 'tabletennis'] },
  { name: 'Fighting', sports: ['boxing', 'karate', 'sword'] },
  { name: 'Outdoors', sports: ['hunting', 'fishing'] },
  { name: 'Run & Jump', sports: ['track', 'race', 'dash', 'tower'] },
  { name: 'Party Games', sports: ['party', 'airhockey', 'darts'], also: ['board'] }, // the board game is the big one: a spot of its own, and still a card in this vote
  { name: 'Golf & Frisbee', sports: ['golf', 'frisbee'] },
];
export const familyOf = (id) => FAMILIES.find((f) => f.sports.includes(id)) ?? null;
/** What friends vote on at the spot of this game. */
export const kinOf = (id) => { const f = familyOf(id); return f ? [...f.sports, ...(f.also ?? [])] : []; };
/** The spot in the park where this game is: its own, or the one of its family. */
export const spotOf = (id) => familyOf(id)?.sports[0] ?? id;
/** What friends pick when they pick this game: the whole family. Alone it is the game itself. */
export const pickName = (sport, players = 1) => (players > 1 && familyOf(sport.id)?.name) || sport.name;
/** Where a game belongs; null for a new one that nobody has sorted yet. */
export const groupOf = (id) => GROUPS.find((g) => g.sports.includes(id)) ?? null;
