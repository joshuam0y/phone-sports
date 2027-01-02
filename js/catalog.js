// The sports on the menu. Kept apart from the sport modules so that both pages can show the menu
// without loading a 3D scene. Pure data, no DOM. test/arcade.test.js checks it against the modules.
import { ARENAS } from './sports/sword-arenas.js';
import { hangIcons } from './mode-icons.js';

/** Where the net games are played. The first one is each game's own place. */
const courts = (home, more = [['roof', 'Neon rooftop'], ['pool', 'Palm pool']]) => [{ id: 'court', name: 'Court', ask: 'Where do you play?', any: true, choices: [['home', home], ...more].map(([id, name]) => ({ id, name })) }];
const RALLY = [
  { id: 'easy', name: 'Computer: easy' }, { id: 'normal', name: 'Computer: normal' }, { id: 'hard', name: 'Computer: hard' },
  { id: 'versus', name: '1 on 1' }, { id: 'doubles', name: 'Doubles' },
];

// crowd: the mode a sport starts with when more than four play, so that nobody waits for ages; or {from this many: mode}.
// inputs: the motion messages a sport accepts. file: loaded when a match starts; golf is built into the page.
/** The kart tracks: id, name, and two colours behind their picture. Every place that shows them uses this list. */
export const KART_TRACKS = [['park', 'Sunny Park', '#7cc242', '#8fd3ff'], ['city', 'Neon City', '#2a2150', '#ff4fd8'], ['volcano', 'Lava Beach', '#f2c879', '#ff6a2a'], ['candy', 'Candy Cosmos', '#f7a8d8', '#7a4fd8'],
  ['moon', 'Moon Station', '#c2c6d4', '#101a3a'], ['crater', 'Fire Mountain', '#ff5a14', '#3a1c2a'], ['castle', 'Spooky Castle', '#3d7350', '#3a2a66'], ['coaster', 'Coaster City', '#d8433a', '#9fe3e6']];
/** What to play with karts: id, name, and one short line about it. The first one is the usual one. */
export const KART_WAYS = [['race', 'Race', 'Three laps. First to finish wins.'], ['battle', 'Battle', 'Hit the others. Don’t lose your hearts.'], ['trial', 'Time trial', 'Race the ghost of the best lap.'], ['teams', 'Teams', 'Two teams. Every place scores points.'], ['prix', 'Grand prix', 'Four tracks in a row. Most points wins.']];
/** Grand prix: two cups of four tracks, so that both together are all eight. id, name, tracks. */
export const KART_CUPS = [['sun', 'Sunshine Cup', ['park', 'volcano', 'candy', 'coaster']], ['night', 'Night Cup', ['city', 'moon', 'castle', 'crater']]];
/** The tracks of a grand prix, 'park-city-moon-candy' in this order, or 'random': four the big screen draws. Anything else is null. */
export function cleanTracks(raw) {
  if (raw === 'random') return raw;
  const ids = typeof raw === 'string' ? raw.split('-') : [];
  return ids.length === 4 && new Set(ids).size === 4 && ids.every((id) => KART_TRACKS.some((t) => t[0] === id)) ? raw : null;
}
/** Four tracks nobody knows before. */
export function drawTracks(random = Math.random) { const ids = KART_TRACKS.map(([id]) => id), out = []; while (out.length < 4) out.push(ids.splice(Math.floor(random() * ids.length), 1)[0]); return out.join('-'); }
export const CATALOG = [
  { id: 'golf', name: 'Golf', blurb: 'Seven courses, mini golf, closest to the pin and long drive.', color: '#12795f', file: null, inputs: [], crowd: 'one',
    modes: [{ id: 'any', name: 'Surprise course' }, { id: 'pin', name: 'Closest to the pin' }, { id: 'drive', name: 'Long drive' }, { id: 'mini', name: 'Mini golf' }, { id: 'lake', name: 'Lake course' }, { id: 'adventure', name: 'Adventure course' }, { id: 'canyon', name: 'Red Canyon' }, { id: 'snow', name: 'Snowy Peaks' }, { id: 'night', name: 'Neon Night' }, { id: 'keys', name: 'Flamingo Keys' }, { id: 'ocean', name: 'Ocean Drive' }, { id: 'one', name: 'One hole' }],
    icon: '<path d="M4 54q28-20 56 0v10H4z" fill="#8be06a"/><path d="M34 50V8l20 9-20 9" fill="#ff5a36" stroke="#fffdf3" stroke-width="4" stroke-linejoin="round"/><circle cx="19" cy="48" r="5" fill="#fffdf3"/>' },
  { id: 'tennis', name: 'Tennis', blurb: 'Full swings, by the sea. First to 2 games.', color: '#1f7f96', file: 'rally', inputs: ['racket'], crowd: 'versus', modes: RALLY, options: courts('Seaside stadium'),
    icon: '<circle cx="32" cy="32" r="25" fill="#dff53a"/><path d="M13 16q15 16 0 32M51 16q-15 16 0 32" fill="none" stroke="#fffdf3" stroke-width="5" stroke-linecap="round"/>' },
  { id: 'pickleball', name: 'Pickleball', blurb: 'Like tennis on a smaller court. First to 7.', color: '#2064bf', file: 'rally', inputs: ['racket'], crowd: 'versus', modes: RALLY, options: courts('Sunset park'),
    icon: '<path d="M24 38v18" stroke="#fffdf3" stroke-width="9" stroke-linecap="round"/><rect x="7" y="4" width="34" height="40" rx="13" fill="#ff8a3d"/><circle cx="46" cy="44" r="15" fill="#ffe81f"/><path d="M40 39h.1M51 38h.1M46 45h.1M39 49h.1M52 50h.1" stroke="#5a4a9a" stroke-width="5" stroke-linecap="round"/>' },
  { id: 'badminton', name: 'Badminton', blurb: 'Hit the shuttle before it lands. First to 7.', color: '#7434b3', file: 'rally', inputs: ['racket'], crowd: 'versus', modes: RALLY, options: courts('Evening hall'),
    icon: '<path d="M22 40L8 8h48L42 40z" fill="#fffdf3"/><path d="M24 40L20 8M32 40V8M40 40L44 8M13 21h38" stroke="#b99ad6" stroke-width="3"/><path d="M20 38h24v6a12 14 0 0 1-24 0z" fill="#ff5a36"/>' },
  { id: 'tabletennis', name: 'Table tennis', blurb: 'Small, quick swings. First to 7.', color: '#0b7371', file: 'rally', inputs: ['racket'], crowd: 'versus', modes: RALLY, options: courts('Rooftop party', [['pool', 'Palm pool'], ['pier', 'Moonlight pier']]),
    icon: '<path d="M38 40l13 16" stroke="#ffd3bd" stroke-width="10" stroke-linecap="round"/><circle cx="27" cy="27" r="21" fill="#e8432e"/><path d="M29 47q12-3 17-13" stroke="#fffdf3" stroke-width="4" fill="none"/><circle cx="53" cy="17" r="7" fill="#fffdf3"/>' },
  { id: 'volleyball', name: 'Sand Volleyball', blurb: 'Bump, set, spike on the beach. First to 7.', color: '#137f8a', file: 'volley', inputs: ['racket'], crowd: 'versus',
    modes: [{ id: 'easy', name: 'Same team: easy' }, { id: 'normal', name: 'Same team: normal' }, { id: 'hard', name: 'Same team: hard' }, { id: 'versus', name: 'Against each other' }],
    options: courts('Sunny beach', [['moon', 'Moonlight beach'], ['roof', 'Neon rooftop'], ['pool', 'Palm pool']]),
    icon: '<circle cx="32" cy="32" r="26" fill="#fffdf3"/><path d="M32 32Q18 24 20 9A26 26 0 0 0 7 25Q18 38 32 32z" fill="#ffd23f"/><path d="M32 32Q46 24 58 32A26 26 0 0 0 45 10Q30 14 32 32z" fill="#3b8de0"/><path d="M32 32Q32 48 19 54A26 26 0 0 0 41 56Q50 42 32 32z" fill="#ff5a36"/>' },
  { id: 'baseball', name: 'Baseball', blurb: 'Pitch and bat, or just swing for home runs.', color: '#17496f', file: 'baseball', inputs: ['bat', 'throw'],
    modes: [{ id: 'derby', name: 'Home Run Derby' }, { id: 'inning', name: 'One inning' }, { id: 'game', name: 'Quick game' }, { id: 'long', name: 'Five innings' }],
    icon: '<path d="M9 55L38 26" stroke="#ffd3bd" stroke-width="7" stroke-linecap="round"/><path d="M30 34L51 13" stroke="#ffd3bd" stroke-width="14" stroke-linecap="round"/><circle cx="20" cy="19" r="14" fill="#fffdf3"/><path d="M12 10q7 9 0 18M28 10q-7 9 0 18" fill="none" stroke="#e8432e" stroke-width="3"/>' },
  { id: 'bowling', name: 'Bowling', blurb: 'Swing your arm and let go. Ten frames or fewer.', color: '#3a2f7d', file: 'bowling', inputs: ['bowl'], crowd: { 3: 'quick', 4: 'quick', 5: 'short' },
    options: [{ id: 'guards', name: 'Gutter guards', ask: 'Gutter guards?', choices: [{ id: 'off', name: 'No guards' }, { id: 'on', name: 'Guards up' }] }],
    modes: [{ id: 'full', name: '10 frames' }, { id: 'quick', name: 'Quick 5' }, { id: 'short', name: 'Short game' }],
    icon: '<path d="M34 60q-7-14 1-27 4-6 1-13a9 9 0 1 1 16 0q-3 7 1 13 8 13 1 27z" fill="#fffdf3"/><path d="M36 25h16" stroke="#e8432e" stroke-width="5"/><circle cx="21" cy="44" r="17" fill="#ff5a36"/><path d="M16 37h.1M24 35h.1M21 43h.1" stroke="#3a2f7d" stroke-width="5" stroke-linecap="round"/>' },
  { id: 'basketball', name: 'Basketball', blurb: 'A three point contest, or a real game: 1 on 1 or 2 on 2.', color: '#6a48b8', file: 'basketball', inputs: ['shoot'],
    options: [
      { id: 'end', name: 'Game length', ask: 'How does the game end?', modes: ['one', 'two', 'mates'], choices: [{ id: '21', name: 'First to 21', target: 21, time: 180 }, { id: '11', name: 'First to 11', target: 11, time: 180 }, { id: '3min', name: '3 minutes', target: 0, time: 180 }, { id: '5min', name: '5 minutes', target: 0, time: 300 }] },
      { id: 'court', name: 'Court', ask: 'Which court?', any: true, choices: [{ id: 'sunset', name: 'Sunset street' }, { id: 'gym', name: 'The old gym' }, { id: 'beach', name: 'Beach court' }, { id: 'roof', name: 'Rooftop at night' }, { id: 'pool', name: 'Hotel pool' }] },
    ],
    modes: [{ id: 'racks', name: 'Three point contest' }, { id: 'one', name: '1 on 1' }, { id: 'two', name: '2 on 2' }, { id: 'mates', name: '2 on 2: together' }],
    icon: '<circle cx="32" cy="32" r="26" fill="#ff9a3d"/><path d="M6 32h52M32 6v52M13 14q15 18 0 36M51 14q-15 18 0 36" fill="none" stroke="#3a2152" stroke-width="4"/>' },
  { id: 'darts', name: 'Darts', blurb: 'Pop balloons and ducks, or play on a real board.', color: '#8a4a9c', file: 'darts', inputs: ['dart'], tour: 'party',
    modes: [{ id: 'party', name: 'Party targets' }, { id: 'high', name: 'High score' }, { id: '301', name: '301' }],
    icon: '<circle cx="28" cy="36" r="25" fill="#fffdf3"/><circle cx="28" cy="36" r="19" fill="#e8432e"/><circle cx="28" cy="36" r="13" fill="#fffdf3"/><circle cx="28" cy="36" r="6" fill="#1f7a3b"/><path d="M28 36L48 16" stroke="#26324a" stroke-width="5" stroke-linecap="round"/><path d="M44 20l2-13 6 5 5 6-13 2z" fill="#ffd23f"/>' },
  { id: 'boxing', name: 'Boxing', blurb: 'Three short rounds, against the computer or a friend.', color: '#5b2f8f', file: 'boxing', inputs: ['box'], crowd: { 2: 'versus' }, tour: { 2: 'versus', 3: 'versus', 4: 'versus' },
    modes: [{ id: 'computer', name: 'Against the computer' }, { id: 'versus', name: 'Against each other' }],
    icon: '<path d="M14 40V22Q14 6 32 6h6q17 0 17 18 0 10-9 16z" fill="#ff5a36"/><path d="M14 20q-9 0-9 9 0 10 13 10l12-6" fill="#ff7d5c" stroke="#4a1f5a" stroke-width="3"/><rect x="14" y="42" width="31" height="16" rx="5" fill="#fffdf3"/><path d="M22 50h15" stroke="#5b2f8f" stroke-width="4" stroke-linecap="round"/>' },
  { id: 'karate', name: 'Martial Arts', blurb: 'Follow the master: punch, chop, kick, block. Then break the boards. Everybody at once.', color: '#7a3f96', file: 'karate', inputs: ['box'],
    modes: [{ id: 'belts', name: 'Belt test' }, { id: 'last', name: 'Last one standing' }],
    icon: '<circle cx="33" cy="12" r="8" fill="#ffdfc4"/><path d="M27 22l12 2-3 16-12-3z" fill="#fffdf3"/><path d="M24 36l13 3-1 5-13-3z" fill="#2b1b4d"/><path d="M36 26L58 18" stroke="#fffdf3" stroke-width="6" stroke-linecap="round"/><path d="M27 25L12 32" stroke="#fffdf3" stroke-width="6" stroke-linecap="round"/><path d="M33 43l18 12M25 41L14 59" stroke="#ff86b4" stroke-width="7" stroke-linecap="round"/>' },
  { id: 'sword', name: 'Swordplay', blurb: 'Your phone is the sword. Swing to slash, hold still to block.', color: '#1f6f8b', file: 'sword', inputs: ['sword'], crowd: { 2: 'fight', 3: 'melee' }, tour: { 1: 'slice', 2: 'fight', 3: 'melee', 4: 'melee', 5: 'slice', 6: 'slice', 7: 'slice', 8: 'slice' },
    options: [{ id: 'arena', name: 'Arena', ask: 'Where do you fight?', any: true, modes: ['fight'], choices: ARENAS.map(({ id, name }) => ({ id, name })) }],
    modes: [{ id: 'duel', name: 'Splash duel' }, { id: 'fight', name: 'Fight' }, { id: 'crowd', name: 'Beat the crowd' }, { id: 'slice', name: 'Slice it' }, { id: 'melee', name: 'Free for all' }],
    icon: '<path d="M22 42L46 8l10-3-1 10-25 35z" fill="#fffdf3" stroke="#26324a" stroke-width="3" stroke-linejoin="round"/><path d="M27 43L49 12" stroke="#8fd6ea" stroke-width="4" stroke-linecap="round"/><path d="M14 34l22 17" stroke="#ffd23f" stroke-width="8" stroke-linecap="round"/><path d="M23 45L11 58" stroke="#ff5a36" stroke-width="9" stroke-linecap="round"/>' },
  { id: 'archery', name: 'Archery', blurb: 'Hold to draw, aim, then let go. Watch the wind.', color: '#2f6f9e', file: 'archery', inputs: ['bow'],
    modes: [{ id: 'six', name: 'One target' }, { id: 'three', name: 'Three targets' }],
    icon: '<path d="M18 5q34 8 34 27T18 59" fill="none" stroke="#a98bff" stroke-width="7" stroke-linecap="round"/><path d="M18 5L10 32l8 27" fill="none" stroke="#fffdf3" stroke-width="3"/><path d="M8 32h46" stroke="#fffdf3" stroke-width="4"/><path d="M50 24l12 8-12 8z" fill="#ffd23f"/><path d="M4 26l10 6-10 6z" fill="#ff5a36"/>' },
  { id: 'karts', name: 'Karts', blurb: 'Tilt your phone to steer. Eight tracks, twelve karts.', color: '#b3246b', file: 'karts', inputs: ['steer'],
    modes: KART_TRACKS.map(([id, name]) => ({ id, name })),
    options: [{ id: 'way', name: 'Play', ask: 'What do we play?', choices: KART_WAYS.map(([id, name]) => ({ id, name })) }],
    icon: '<path d="M8 40q2-10 14-11l6-9h11l4 10 13 3q5 2 4 9v3H8z" fill="#ffd23f"/><path d="M29 29l3-6h5l2 6z" fill="#7a1548"/><path d="M4 26h13" stroke="#fffdf3" stroke-width="5" stroke-linecap="round"/><path d="M3 34h8" stroke="#fffdf3" stroke-width="4" stroke-linecap="round"/><circle cx="19" cy="47" r="10" fill="#26324a"/><circle cx="19" cy="47" r="4" fill="#fffdf3"/><circle cx="48" cy="47" r="10" fill="#26324a"/><circle cx="48" cy="47" r="4" fill="#fffdf3"/>' },
  { id: 'snow', name: 'Ski & Snowboard', blurb: 'Tilt your phone to ride. Ramps and tricks on a snowboard, or a fast slalom on skis.', color: '#2f6fc0', file: 'snow', inputs: ['steer'],
    modes: [{ id: 'pine', name: 'Powder Peak' }, { id: 'neon', name: 'Neon Night' }],
    options: [{ id: 'gear', name: 'Ride', ask: 'Tricks on a board, or a slalom on skis?', always: true, choices: [{ id: 'board', name: 'Snowboard: tricks' }, { id: 'ski', name: 'Skis: slalom' }] }, { id: 'level', name: 'Computers', ask: 'How fast are the computers?', choices: [{ id: 'normal', name: 'Normal' }, { id: 'easy', name: 'Easy' }, { id: 'hard', name: 'Hard' }] }],
    icon: '<path d="M2 58L26 14l12 20 7-9 17 33z" fill="#fffdf3"/><path d="M26 14l-9 17 7 5 5-6 6 4 3 0z" fill="#9fd4f5"/><path d="M12 48q14 10 38-4" stroke="#ff86b4" stroke-width="7" fill="none" stroke-linecap="round"/><circle cx="51" cy="12" r="7" fill="#ffd23f"/>' },
  { id: 'wake', name: 'Wakeboard', blurb: 'A motorboat pulls you across the ocean. Jump off its wake and do tricks for points.', color: '#0f8296', file: 'wake', inputs: ['steer'],
    modes: [{ id: 'wake', name: 'Open Ocean' }],
    options: [{ id: 'level', name: 'Computers', ask: 'How good are the computers?', choices: [{ id: 'normal', name: 'Normal' }, { id: 'easy', name: 'Easy' }, { id: 'hard', name: 'Hard' }] }],
    icon: '<path d="M2 44q8-7 15 0t15 0 15 0 15 0v18H2z" fill="#6ff0e6"/><path d="M2 53q8-6 15 0t15 0 15 0 15 0v9H2z" fill="#25bcc0"/><path d="M10 40q20 9 44-10" stroke="#ff86b4" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M24 31l7-11 9 3M31 20l13-9" stroke="#fffdf3" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="27" cy="11" r="6" fill="#ffd23f"/><path d="M44 11h18" stroke="#fffdf3" stroke-width="3" stroke-linecap="round"/>' },
  { id: 'dash', name: 'Team Dash', blurb: 'Outrun the big wave! Grab coins, open gifts and throw water balloons at your friends.', color: '#8a3f9c', file: 'dash', inputs: ['run'],
    modes: [{ id: 'pier', name: 'Beach Pier' }, { id: 'roofs', name: 'Neon Rooftops' }],
    icon: '<path d="M3 48h26v12H3zM41 40h20v20H41z" fill="#ff86b4"/><path d="M3 48h26M41 40h20" stroke="#fffdf3" stroke-width="5"/><g fill="#ffd23f" stroke="#fffdf3" stroke-width="3"><circle cx="27" cy="22" r="6"/><circle cx="40" cy="14" r="6"/><circle cx="53" cy="20" r="6"/></g><circle cx="14" cy="31" r="8" fill="#3fd0cf"/><path d="M8 41h12" stroke="#3fd0cf" stroke-width="7" stroke-linecap="round"/>' },
  { id: 'race', name: 'Obstacle Race', blurb: 'Run, jump and dodge your way to the flag. An easy course and a hard one.', color: '#2a7f9c', file: 'race', inputs: ['run'],
    options: [{ id: 'level', name: 'Computers', ask: 'How fast are the computers?', choices: [{ id: 'normal', name: 'Normal' }, { id: 'easy', name: 'Easy' }, { id: 'hard', name: 'Hard' }] }],
    modes: [{ id: 'pier', name: 'Sunset Pier' }, { id: 'night', name: 'Midnight Marina' }],
    icon: '<path d="M3 50h22v10H3zM39 42h22v18H39z" fill="#ffb59d"/><path d="M3 50h22M39 42h22" stroke="#fffdf3" stroke-width="5"/><path d="M50 40V8l11 6-11 6" fill="#ff86b4" stroke="#fffdf3" stroke-width="3" stroke-linejoin="round"/><circle cx="29" cy="11" r="7" fill="#ffd23f"/><path d="M27 20l-3 13 9 4 4 9M24 33l-10 5M27 22l11 5M26 22l-10-3" stroke="#ffd23f" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' },
  { id: 'tower', name: 'Tower Climb', blurb: 'Jump up through the floors while the water comes up. Highest wins.', color: '#7a4bb8', file: 'tower', inputs: ['run'],
    options: [{ id: 'level', name: 'Speed', ask: 'How fast is the water?', choices: [{ id: 'normal', name: 'Normal' }, { id: 'easy', name: 'Easy' }, { id: 'hard', name: 'Hard' }] }, { id: 'rounds', name: 'Rounds', ask: 'How many rounds?', choices: [{ id: '3', name: 'Three rounds' }, { id: '1', name: 'One round' }] }],
    modes: [{ id: 'tower', name: 'Tower climb' }],
    icon: '<path d="M14 4h36v52H14z" fill="#f7b3c8"/><path d="M8 40h22M34 27h22M10 14h20" stroke="#fffdf3" stroke-width="6" stroke-linecap="round"/><circle cx="42" cy="9" r="5.5" fill="#ffd23f"/><path d="M42 14v8M42 16l-7-6M42 16l7-6M42 22l-4 5M42 22l5 4" stroke="#ffd23f" stroke-width="4.5" stroke-linecap="round"/><path d="M2 52q8-7 15 0t15 0 15 0 15 0v12H2z" fill="#25bcc0"/>' },
  { id: 'party', name: 'Party Games', blurb: 'Falling tiles, coin grab, tag and a hot ball. Four short games for everybody at once.', color: '#c2417c', file: 'party', inputs: ['run'],
    options: [{ id: 'level', name: 'Computers', ask: 'How good are the computers?', choices: [{ id: 'normal', name: 'Normal' }, { id: 'easy', name: 'Easy' }, { id: 'hard', name: 'Hard' }] }],
    modes: [{ id: 'all', name: 'All in a row' }, { id: 'tiles', name: 'Falling tiles' }, { id: 'coins', name: 'Coin grab' }, { id: 'tag', name: 'Tag' }, { id: 'potato', name: 'Hot ball' }],
    icon: '<rect x="5" y="5" width="25" height="25" rx="7" fill="#c9b2f2"/><rect x="34" y="5" width="25" height="25" rx="7" fill="#25bcc0"/><rect x="5" y="34" width="25" height="25" rx="7" fill="#ffb59d"/><rect x="34" y="34" width="25" height="25" rx="7" fill="#fffdf3"/><circle cx="46.5" cy="17.5" r="8" fill="#ffd23f"/><circle cx="46.5" cy="48" r="8" fill="#ff5a36"/><path d="M46 40l4-5" stroke="#43306e" stroke-width="3" stroke-linecap="round"/><circle cx="17.5" cy="41" r="4" fill="#43306e"/><path d="M17.5 46v5M17.5 47l-6-3M17.5 47l6-3M17.5 51l-4 5M17.5 51l5 4" stroke="#43306e" stroke-width="3.5" stroke-linecap="round"/><path d="M11 11l13 13M24 11L11 24" stroke="#fffdf3" stroke-width="4" stroke-linecap="round"/>' },
  { id: 'board', name: 'Treasure Walk', blurb: 'A board game: roll, walk, find the chest, and play a party game every round.', color: '#6f4bb8', file: 'board', inputs: ['run'],
    options: [{ id: 'rounds', name: 'Rounds', ask: 'How many rounds?', choices: [{ id: '3', name: 'Three rounds' }, { id: '5', name: 'Five rounds' }] }, { id: 'level', name: 'Computers', ask: 'How good are the computers?', choices: [{ id: 'normal', name: 'Normal' }, { id: 'easy', name: 'Easy' }, { id: 'hard', name: 'Hard' }] }],
    modes: [{ id: 'board', name: 'Treasure Walk' }],
    icon: '<path d="M4 34h13v13H4zM17 47h13v13H17zM30 47h13v13H30zM43 34h13v13H43z" fill="#9fe6dc" stroke="#fffdf3" stroke-width="3"/><path d="M17 34h26v13H17z" fill="#fffdf3" opacity=".25"/><rect x="8" y="4" width="25" height="25" rx="7" fill="#fffdf3" transform="rotate(-10 20 16)"/><circle cx="14.5" cy="12" r="3.2" fill="#ff3d8b"/><circle cx="21" cy="16.5" r="3.2" fill="#ff3d8b"/><circle cx="27.5" cy="21" r="3.2" fill="#ff3d8b"/><path d="M39 18q0-8 10.5-8T60 18v11H39z" fill="#c9a2ff"/><path d="M39 19h21" stroke="#ffd23f" stroke-width="3.5"/><rect x="46" y="16" width="7" height="7" rx="2" fill="#ffd23f"/>' },
  { id: 'airhockey', name: 'Air Hockey', blurb: 'Slide your thumb to hit the puck. First to 7.', color: '#24309c', file: 'airhockey', inputs: ['slide'], crowd: 'versus', tour: { 1: 'normal' },
    modes: [{ id: 'easy', name: 'Computer: easy' }, { id: 'normal', name: 'Computer: normal' }, { id: 'hard', name: 'Computer: hard' }, { id: 'versus', name: 'Against each other' }],
    icon: '<rect x="4" y="12" width="56" height="40" rx="12" fill="#eafaff"/><path d="M32 12v40" stroke="#6a35c9" stroke-width="4"/><path d="M4 24v16" stroke="#0e8fd0" stroke-width="7"/><path d="M60 24v16" stroke="#e02a88" stroke-width="7"/><circle cx="19" cy="36" r="10" fill="#0e8fd0"/><circle cx="19" cy="36" r="4.5" fill="#fffdf3"/><circle cx="43" cy="25" r="6.5" fill="#ff5a1f"/>' },
  { id: 'frisbee', name: 'Frisbee', blurb: 'Flick to throw, tilt to bend it. Rings in the park, or disc golf.', color: '#0f8a5f', file: 'frisbee', inputs: ['disc'],
    modes: [{ id: 'rings', name: 'Ring party' }, { id: 'course', name: 'Disc golf' }],
    icon: '<path d="M6 52Q30 58 56 30" stroke="#fffdf3" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 9" fill="none"/><ellipse cx="33" cy="28" rx="25" ry="13" fill="#c93a1c" transform="rotate(-14 33 30)"/><ellipse cx="32" cy="24" rx="25" ry="12" fill="#ff5a36" transform="rotate(-14 32 24)"/><ellipse cx="32" cy="23" rx="15" ry="6.5" fill="none" stroke="#fffdf3" stroke-width="3.5" transform="rotate(-14 32 23)"/>' },
  { id: 'fishing', name: 'Fishing', blurb: 'Cast, wait for a bite, then reel it in. There are 18 kinds of fish.', color: '#1f7f8c', file: 'outdoors', inputs: ['rod'],
    options: [{ id: 'water', name: 'Water', ask: 'Where do you fish?', any: true, choices: [{ id: 'lagoon', name: 'Sunny lagoon' }, { id: 'pier', name: 'Neon pier' }, { id: 'sea', name: 'The open sea' }] }],
    modes: [{ id: 'fish', name: 'Heaviest catch' }],
    icon: '<path d="M6 44q13-8 26 0t26 0v14H6z" fill="#3f8fc4"/><path d="M12 50L44 12" stroke="#a98bff" stroke-width="4" stroke-linecap="round"/><path d="M44 12q10 10 4 24" stroke="#fffdf3" stroke-width="2" fill="none"/><ellipse cx="46" cy="42" rx="9" ry="5" fill="#ffd23f"/><path d="M37 42l-6-5v10z" fill="#f2a33d"/>' },
  { id: 'hunting', name: 'Hunting', blurb: 'Shoot what pops up in the woods, then beat the Goose King.', color: '#4f3f8f', file: 'hunt', inputs: ['hunt'], tour: { 1: 'points', 2: 'points', 3: 'points', 4: 'points', 5: 'points', 6: 'points', 7: 'points', 8: 'points' },
    modes: [{ id: 'points', name: 'Most points' }, { id: 'team', name: 'Beat the boss together' }, { id: 'sides', name: 'Two teams' }, { id: 'hearts', name: 'Last one standing' }, { id: 'draw', name: 'Quick draw' }],
    icon: '<circle cx="32" cy="32" r="25" fill="#fffdf3"/><circle cx="32" cy="32" r="18" fill="#e8432e"/><circle cx="32" cy="32" r="10" fill="#fffdf3"/><path d="M32 2v18M32 44v18M2 32h18M44 32h18" stroke="#26324a" stroke-width="5" stroke-linecap="round"/><circle cx="32" cy="32" r="4" fill="#26324a"/>' },
  { id: 'track', name: 'Track & Field', blurb: 'Run, jump and throw. Pick one event or a whole meet.', color: '#8f4a94', file: 'track', inputs: ['track'],
    modes: [{ id: 'meet', name: 'Track meet' }, { id: 'hept', name: 'Heptathlon' }, { id: '100', name: '100 m' }, { id: '200', name: '200 m' }, { id: '400', name: '400 m' }, { id: 'relay', name: '4 x 100 relay' }, { id: 'hurdles', name: '110 m hurdles' }, { id: 'javelin', name: 'Javelin' }, { id: 'discus', name: 'Discus' }, { id: 'shot', name: 'Shot put' }, { id: 'long', name: 'Long jump' }, { id: 'high', name: 'High jump' }],
    icon: '<ellipse cx="32" cy="34" rx="27" ry="19" fill="none" stroke="#fffdf3" stroke-width="5"/><ellipse cx="32" cy="34" rx="17" ry="10" fill="none" stroke="#fffdf3" stroke-width="3"/><circle cx="44" cy="14" r="6" fill="#ffd23f"/><path d="M40 20l-8 12 8 4-4 12M32 32l-10 4" stroke="#ffd23f" stroke-width="4" fill="none" stroke-linecap="round"/>' },
];

hangIcons(CATALOG); // a picture for every way to play, map and choice

export const sportById = (id) => CATALOG.find((s) => s.id === id);
/** What a way to play is called: against the computer alone, together with friends. */
const WITH_FRIENDS = { 'Computer: normal': 'Together', 'Same team: normal': 'Together', '1 on 1': 'Against: 1 on 1', Doubles: 'Against: 2 on 2', '2 on 2': 'Against: 2 on 2', '2 on 2: together': 'Together: 2 on 2' };
export const nameOf = (mode, players = 1) => (players > 1 && WITH_FRIENDS[mode?.name]) || mode?.name;
export const modeOf = (sport, mode, players = 1) => nameOf(sport.modes.find((m) => m.id === mode) ?? firstMode(sport), players);
/** pick: a mode or a choice that has a drawing of its own. */
export const iconOf = (sport, pick = null) => `<svg viewBox="0 0 64 64" aria-hidden="true">${pick?.icon ?? sport.icon}</svg>`;

/** The short mode for this many people, or null when the sport needs none. */
export function crowdMode(sport, players) {
  if (typeof sport.crowd === 'string') return players > 4 ? sport.crowd : null;
  const from = Object.keys(sport.crowd ?? {}).map(Number).filter((n) => n <= players);
  return from.length ? sport.crowd[Math.max(...from)] : null;
}
/** Without a choice: normal wherever there is a difficulty, otherwise the first one. */
const firstMode = (sport) => sport.modes.find((m) => m.id === 'normal') ?? sport.modes[0];
/** The mode nobody had to choose: normal for rackets, otherwise the first one, or a shorter one for a crowd. */
export const usualMode = (sportId, players) => { const s = sportById(sportId); return crowdMode(s, players) ?? firstMode(s)?.id ?? null; };

/** With friends (2 or more) nobody picks the mode: the sport's standard one.
 * Head-to-head sports play against each other, otherwise what the catalog picks for a crowd, otherwise the usual mode.
 * Karts choose a track, not a mode, so their pick stays. */
export function groupMode(sportId, players) {
  const s = sportById(sportId);
  if (!s || players < 2 || sportId === 'karts') return null;
  const tour = typeof s.tour === 'object' ? s.tour[players] ?? s.tour[String(players)] : null;
  const head = s.modes.find((m) => m.id === 'versus' || m.id === 'duel')?.id;
  return tour ?? crowdMode(s, players) ?? head ?? usualMode(sportId, players);
}

/** Sports where friends may pick too: every mode is a different place or event that works for everybody. Without a choice it is groupMode. */
export const friendsPick = (sportId) => ['golf', 'hunting', 'track', 'volleyball', 'sword', 'airhockey', 'basketball', 'baseball', 'frisbee', 'dash', 'snow', 'wake', 'tennis', 'pickleball', 'badminton', 'tabletennis', 'boxing', 'karate'].includes(sportId);

// What a group may vote on. A sport may say `fit` itself: { least, most: how many people a mode is fun with (not named: everybody), together: modes with all on one side, so nobody can win a tournament round }.
const LEVELS = ['easy', 'normal', 'hard']; // against the computer, with everybody on one side
const RALLY_FIT = { most: { easy: 2, normal: 2, hard: 2, doubles: 4 }, together: ['easy', 'normal', 'hard'] };
const FIT = { tennis: RALLY_FIT, pickleball: RALLY_FIT, badminton: RALLY_FIT, tabletennis: RALLY_FIT, volleyball: { most: { easy: 4, normal: 4, hard: 4 }, together: ['easy', 'normal', 'hard'] }, bowling: { most: { full: 4 } }, boxing: { together: ['computer'] }, basketball: { least: { mates: 2 }, most: { mates: 4 }, together: ['mates'] }, hunting: { together: ['team'] } };
/** The modes of a sport that fit this many people; contest: only those with a winner among them. A new mode fits everybody until FIT says otherwise. */
export function modesFor(sport, players, contest = false) {
  const { least = {}, most = {}, together = LEVELS } = sport.fit ?? FIT[sport.id] ?? {};
  const level = players > 1 && sport.modes.some((m) => m.id === 'normal'); // with friends the computer is always normal, and nobody can change it
  return sport.modes.filter((m) => !(level && (m.id === 'easy' || m.id === 'hard')) && players >= (least[m.id] ?? 1) && players <= (most[m.id] ?? Infinity) && !(contest && together.includes(m.id)));
}

const SIDED = ['tennis', 'pickleball', 'badminton', 'tabletennis', 'volleyball', 'airhockey', 'basketball', 'hunting'];
export const SIDE_ASK = 'Together or against each other?';
/** Where friends can be one team or play against each other: {together, against}, lists of modes that fit this many people. Otherwise null. */
export function sidesOf(sport, players) {
  if (players < 2 || !SIDED.includes(sport.id)) return null;
  const { together: ours = LEVELS } = FIT[sport.id] ?? {}, fit = modesFor(sport, players).map((m) => m.id);
  const together = fit.filter((id) => ours.includes(id)), against = fit.filter((id) => !ours.includes(id));
  return together.length && against.length ? { together, against } : null;
}
/**
 * What kind of game a group feels like: 'together' = all on one side against the computer, 'teams' = team against team, 'solo' = everybody for themselves.
 * {modes, options} of a sport for that, or null when it has nothing like it for this many people.
 */
export const KINDS = ['together', 'teams', 'solo'];
const TEAMS = { tennis: ['doubles'], pickleball: ['doubles'], badminton: ['doubles'], tabletennis: ['doubles'], volleyball: ['versus'], basketball: ['two'], airhockey: ['versus'], hunting: ['sides'], baseball: ['inning', 'game', 'long'] };
export function kindOf(sport, kind, players) {
  const fit = modesFor(sport, players).map((m) => m.id), ours = sidesOf(sport, players)?.together ?? [];
  if (sport.id === 'karts') return kind === 'solo' ? { modes: fit } : kind === 'teams' && players > 2 ? { modes: fit, options: { way: 'teams' } } : null;
  if (sport.id === 'dash') return kind === 'together' ? { modes: fit } : null; // one level, everybody helps
  const teams = (TEAMS[sport.id] ?? []).filter((id) => fit.includes(id) && (!['airhockey', 'hunting'].includes(sport.id) || players > 2));
  const modes = kind === 'together' ? ours : kind === 'teams' ? teams : fit.filter((id) => !ours.includes(id) && !teams.includes(id));
  return modes.length ? { modes } : null;
}
/** With friends the group votes on how to play, wherever there is more than one way. */
export const groupVotes = (sport, players) => players > 1 && modesFor(sport, players).length > 1;
/** The mode somebody chose before, if it is still good for this many friends. */
export const fitting = (sportId, mode, players) => (mode && (players < 2 || modesFor(sportById(sportId), players).some((m) => m.id === mode)) ? mode : null);

/**
 * More to choose than the mode: maps, courts, arenas, how long, how it ends. A sport lists them as
 * options: [{ id: 'court', name: 'Court', ask: 'Which court?', modes: ['one'] (only for these; left out: all), choices: [{ id, name, picture (a file, may be left out) }] }].
 * always: true: asked before every game, also when the host has set it. The first choice is the usual one; with any: true it is a different one each game until somebody chooses. The group votes on each list, the host can pick from it, and createSport gets options: { court: 'beach' }.
 */
/** One list of a sport, by name. */
export const choicesOf = (sportId, id) => sportById(sportId).options.find((o) => o.id === id).choices;
/** What somebody alone may choose from: not the ways that need a friend. */
export const soloModes = (sport) => modesFor(sport, 1).filter((m) => !['versus', 'sides'].includes(m.id));
export const optionsFor = (sport, mode) => (sport?.options ?? []).filter((o) => o.choices?.length && (!o.modes || o.modes.includes(mode)));
/** One known choice for every list, or null for a sport without any. */
export function cleanOptions(sport, mode, raw) {
  const lists = optionsFor(sport, mode), tracks = sport?.id === 'karts' && raw?.way === 'prix' ? cleanTracks(raw.tracks) : null;
  return lists.length ? Object.fromEntries(lists.map((o) => [o.id, (o.choices.find((c) => c.id === raw?.[o.id]) ?? (o.any ? null : o.choices[0]))?.id]).filter(([, id]) => id).concat(tracks ? [['tracks', tracks]] : [])) : null;
}

/** A menu choice that is certain to exist, or null for an unknown sport. */
export function cleanChoice(sportId, mode) {
  const sport = typeof sportId === 'string' && sportById(sportId);
  if (!sport) return null;
  const known = sport.modes.find((m) => m.id === mode) ?? firstMode(sport);
  return { sport: sport.id, mode: known?.id ?? null };
}

// How to hold the phone, by what the game listens for.
export const HOLD = {
  golf: 'Hold it by the bottom edge, top pointing at the floor, like a golf club.',
  racket: 'Hold it by the bottom edge, like a racket handle, with the top pointing up. Swing through the ball when the ring closes.',
  volley: 'Hold it by the bottom edge, top pointing up. Scoop up to bump, push up to set. Flick up to jump, then swing down to spike. Don’t let go!',
  bat: 'Both hands around the bottom edge, top pointing up by your back shoulder, like a bat. Swing level, right across.',
  throw: 'Hold it by the bottom edge, top pointing up. Point it at your spot, then throw forward with a quick flick. Don’t let go!',
  bowl: 'Lay it along your palm, top pointing at the screen, thumb on the button. Swing your arm back, then forward, and lift your thumb at the bottom.',
  shoot: 'Hold it by the bottom edge in front of your chest, screen toward you. Flick up to jump. At the top, flick forward toward the hoop. Don’t let go!',
  hoops: 'Hold it by the bottom edge in front of your chest, screen toward you. Pump it to run. Flick up, then forward, to shoot. Don’t let go!',
  dart: 'Hold it like a TV remote, top pointing at the board, thumb on the button. Hold the button: the ring goes where you point. Then flick forward and lift your thumb. Don’t let go!',
  bow: 'Hold it like a TV remote, top pointing at the target. Hold the button to draw the bow. The ring goes where you point. Keep still, then lift your thumb.',
  sword: 'Hold the bottom edge like a sword, top toward the screen. Make sure you have two big steps of space and don’t let go!',
  track: 'Hold it in one hand, like a relay baton, top pointing up. Pump your arm as if you were running. Flick up to jump or throw. Don’t let go!',
  steer: 'Hold it sideways in both hands, like a steering wheel, screen facing you. Tilt left and right to steer. The kart drives by itself.',
  karate: 'Hold tight! Use a strap or a grippy case and make sure you have two big steps of space all around. Stand the phone up in your fist, like a flashlight. Forward is a punch, across is a chop, up is a kick. Keep still to block.',
  snow: 'Hold it sideways in both hands, like a steering wheel, screen facing you. Tilt left and right to ride. Tap to jump.',
  wake: 'Hold it sideways in both hands, like a steering wheel, screen facing you. Tilt to ride. Flick it toward you on the wave to jump.',
  disc: 'Hold it flat, screen up, top pointing at the screen, like a frisbee. Tilt it left or right to bend your line, then flick it sideways. Don’t let go!',
  slide: 'Lay your phone flat in your hand, screen up. Slide your thumb to move your paddle. Lift it, and the paddle guards your goal.',
  dash: 'Hold your phone sideways or upright, as you like. Push the stick right to run, right thumb on JUMP.',
  run: 'Hold your phone sideways or upright, as you like. Left thumb on the stick to run, right thumb on JUMP.',
  point: 'Hold it like a TV remote, top pointing at the screen. Your pin goes where you point. Tap the phone to pin it.',
  rod: 'Hold it by the bottom edge, top pointing up, like a fishing rod. Flick forward to cast. You don’t press anything.',
  hunt: 'Point your phone at the screen. Tap it to shoot.',
  box: 'Hold tight! Use a strap or a grippy case and make sure you have two big steps of space all around. Stand the phone up in your fist, like a flashlight, in front of your chest. Keep still to guard. Punch forward, sideways or up.',
};
export const holdFor = (sport) => HOLD[['snow', 'wake', 'karate'].includes(sport?.id) ? sport.id : sport?.id === 'volleyball' ? 'volley' : sport?.inputs[0] ?? 'golf'];
