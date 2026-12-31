// Who plays with whom. In every sport with two teams the seats take turns: first, third, ... are one team, second, fourth, ... the other.
// So the teams are nothing but an order of the players, and swapping two people is swapping their places. Pure, no DOM.

const NETS = ['tennis', 'pickleball', 'badminton', 'tabletennis'];
/** Does this game have two teams that this many people can choose? */
export function hasTeams({ sport, mode, options } = {}, people = 0) {
  if (people < 3) return false; // two people: the choice is only together or against each other
  if (NETS.includes(sport)) return mode === 'doubles' && people <= 4;
  if (sport === 'karts') return options?.way === 'teams';
  return { volleyball: ['versus'], airhockey: ['versus'], basketball: ['two', 'one'], hunting: ['sides'] }[sport]?.includes(mode) ?? false;
}
/** The people in the order somebody chose; new ones at the end. */
export function inOrder(people, order) {
  const at = (p) => { const i = order.indexOf(p.id); return i < 0 ? Infinity : i; };
  return people.map((p, i) => [p, at(p), i]).sort((a, b) => (a[1] === b[1] ? a[2] - b[2] : a[1] - b[1])).map(([p]) => p);
}
export const teamsOf = (people) => [people.filter((_, i) => i % 2 === 0), people.filter((_, i) => i % 2 === 1)];
/** a and b change places: the new order, or null when they are not on different teams. */
export function swapped(people, a, b) {
  const ids = people.map((p) => p.id), i = ids.indexOf(a), k = ids.indexOf(b);
  if (i < 0 || k < 0 || i % 2 === k % 2) return null;
  [ids[i], ids[k]] = [ids[k], ids[i]];
  return ids;
}
