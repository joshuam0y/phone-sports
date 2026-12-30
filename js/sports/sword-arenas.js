// Where a fight can take place. Plain data, so that a vote or a menu can read it: createSport({ arena: id }) fixes one,
// without it every fight is somewhere else. land: what a loser drops into beside the ring. The pictures are in sword-arenas-scene.js.
export const ARENAS = [
  { id: 'water', name: 'Over the water', land: 'splash' },
  { id: 'castle', name: 'Castle roof', land: 'hay' },
  { id: 'volcano', name: 'Volcano', land: 'hot' },
  { id: 'city', name: 'City rooftop', land: 'splash' },
];
/** The number of an arena, or -1. */
export const arenaAt = (id) => ARENAS.findIndex((a) => a.id === id);
