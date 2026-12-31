// The five kinds of games. The menu on the phone and the areas of the park use the same names, colours and games, so a sign and a button mean the same.
export const GROUPS = [
  { id: 'nets', name: 'Nets & rackets', color: '#0f8f96', sports: ['badminton', 'tabletennis', 'volleyball', 'tennis', 'pickleball'] },
  { id: 'aim', name: 'Aim & fight', color: '#7a4fd0', sports: ['boxing', 'archery', 'hunting', 'darts', 'sword'] },
  { id: 'run', name: 'Race & jump', color: '#2f7fd6', sports: ['track', 'dash', 'karts', 'tower', 'race'] },
  { id: 'party', name: 'Party fun', color: '#d8447f', sports: ['donkey', 'party', 'board', 'airhockey', 'fishing'] },
  { id: 'ball', name: 'Ball games', color: '#e0703f', sports: ['basketball', 'golf', 'baseball', 'frisbee', 'bowling'] },
];
/** Where a game belongs; null for a new one that nobody has sorted yet. */
export const groupOf = (id) => GROUPS.find((g) => g.sports.includes(id)) ?? null;
