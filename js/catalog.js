// The sports on the menu. Kept apart from the sport modules so that both pages can show the menu
// without loading a 3D scene. Pure data, no DOM. test/arcade.test.js checks it against the modules.
const RALLY = [
  { id: 'easy', name: 'Computer: easy' }, { id: 'normal', name: 'Computer: normal' }, { id: 'hard', name: 'Computer: hard' },
  { id: 'versus', name: '1 against 1' }, { id: 'doubles', name: 'Doubles' },
];

// inputs: the motion messages a sport accepts. file: loaded when a match starts; golf is built into the page.
export const CATALOG = [
  { id: 'golf', name: 'Golf', blurb: 'Three holes by the lake, or mini golf, cliffs and an island.', color: '#1f7a3b', file: null, inputs: [],
    modes: [{ id: 'lake', name: 'Lake course' }, { id: 'adventure', name: 'Adventure course' }],
    icon: '<path d="M4 54q28-20 56 0v10H4z" fill="#8be06a"/><path d="M34 50V8l20 9-20 9" fill="#ff5a36" stroke="#fffdf3" stroke-width="4" stroke-linejoin="round"/><circle cx="19" cy="48" r="5" fill="#fffdf3"/>' },
  { id: 'tennis', name: 'Tennis', blurb: 'Big swings by the sea. First to 3 games.', color: '#c4501f', file: 'rally', inputs: ['racket'], modes: RALLY,
    icon: '<circle cx="32" cy="32" r="25" fill="#dff53a"/><path d="M13 16q15 16 0 32M51 16q-15 16 0 32" fill="none" stroke="#fffdf3" stroke-width="5" stroke-linecap="round"/>' },
  { id: 'pickleball', name: 'Pickleball', blurb: 'Paddles in the park. First to 11.', color: '#2064bf', file: 'rally', inputs: ['racket'], modes: RALLY,
    icon: '<path d="M24 38v18" stroke="#fffdf3" stroke-width="9" stroke-linecap="round"/><rect x="7" y="4" width="34" height="40" rx="13" fill="#ff8a3d"/><circle cx="46" cy="44" r="15" fill="#ffe81f"/><path d="M40 39h.1M51 38h.1M46 45h.1M39 49h.1M52 50h.1" stroke="#7d6a00" stroke-width="5" stroke-linecap="round"/>' },
  { id: 'badminton', name: 'Badminton', blurb: 'Smash the shuttle in the big hall. First to 11.', color: '#7434b3', file: 'rally', inputs: ['racket'], modes: RALLY,
    icon: '<path d="M22 40L8 8h48L42 40z" fill="#fffdf3"/><path d="M24 40L20 8M32 40V8M40 40L44 8M13 21h38" stroke="#b99ad6" stroke-width="3"/><path d="M20 38h24v6a12 14 0 0 1-24 0z" fill="#ff5a36"/>' },
  { id: 'tabletennis', name: 'Table tennis', blurb: 'Quick hands on the rooftop. First to 11.', color: '#0b7371', file: 'rally', inputs: ['racket'], modes: RALLY,
    icon: '<path d="M38 40l13 16" stroke="#f2c886" stroke-width="10" stroke-linecap="round"/><circle cx="27" cy="27" r="21" fill="#e8432e"/><path d="M29 47q12-3 17-13" stroke="#fffdf3" stroke-width="4" fill="none"/><circle cx="53" cy="17" r="7" fill="#fffdf3"/>' },
  { id: 'baseball', name: 'Baseball', blurb: 'Swing for the lighthouse at Harbour Park.', color: '#17496f', file: 'baseball', inputs: ['bat', 'throw'],
    modes: [{ id: 'derby', name: 'Home Run Derby' }, { id: 'game', name: 'Quick Game' }],
    icon: '<path d="M9 55L38 26" stroke="#f2c886" stroke-width="7" stroke-linecap="round"/><path d="M30 34L51 13" stroke="#f2c886" stroke-width="14" stroke-linecap="round"/><circle cx="20" cy="19" r="14" fill="#fffdf3"/><path d="M12 10q7 9 0 18M28 10q-7 9 0 18" fill="none" stroke="#e8432e" stroke-width="3"/>' },
  { id: 'bowling', name: 'Bowling', blurb: 'Roll under the paper moon at Moonbeam Lanes.', color: '#3a2f7d', file: 'bowling', inputs: ['bowl'],
    modes: [{ id: 'full', name: '10 frames' }, { id: 'quick', name: 'Quick 5' }],
    icon: '<path d="M34 60q-7-14 1-27 4-6 1-13a9 9 0 1 1 16 0q-3 7 1 13 8 13 1 27z" fill="#fffdf3"/><path d="M36 25h16" stroke="#e8432e" stroke-width="5"/><circle cx="21" cy="44" r="17" fill="#ff5a36"/><path d="M16 37h.1M24 35h.1M21 43h.1" stroke="#3a2f7d" stroke-width="5" stroke-linecap="round"/>' },
];

export const sportById = (id) => CATALOG.find((s) => s.id === id);
export const iconOf = (sport) => `<svg viewBox="0 0 64 64" aria-hidden="true">${sport.icon}</svg>`;

/** A menu choice that is certain to exist, or null for an unknown sport. */
export function cleanChoice(sportId, mode) {
  const sport = typeof sportId === 'string' && sportById(sportId);
  if (!sport) return null;
  const known = sport.modes.find((m) => m.id === mode) ?? sport.modes[0];
  return { sport: sport.id, mode: known?.id ?? null };
}

// How to hold the phone, by what the game listens for.
export const HOLD = {
  golf: 'Hold it by the bottom edge, top pointing at the floor, like a golf club.',
  racket: 'Hold it by the bottom edge, like a racket handle, with the top pointing up. Swing through the ball when the ring closes.',
  bat: 'Both hands round the bottom edge, top pointing up by your back shoulder, like a bat. Swing level, right across.',
  throw: 'Hold it by the bottom edge with the top pointing up. Throw forward with a quick flick, and keep hold of it!',
  bowl: 'Lay it along your palm, top pointing at the screen, thumb on the button. Swing your arm back, then forward, and lift your thumb at the bottom.',
};
export const holdFor = (sport) => HOLD[sport?.inputs[0] ?? 'golf'];
