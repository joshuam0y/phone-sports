// A flat drawing: used on buttons, and in the maker until (or instead of) the 3D one.
const LIKE = { hair: { waves: 'long', 'space buns': 'bun', quiff: 'short', fringe: 'bob', puffs: 'curly', 'side braid': 'braids', 'flat top': 'short', thin: 'none' }, hat: { 'sun hat': 'straw', 'backwards cap': 'beanie', beret: 'beanie', captain: 'pirate', bandana: 'headband', bow: 'flowers', earmuffs: 'headband', 'swim cap': 'beanie' },
  glasses: { 'big round': 'round', 'cat eye': 'round', reading: 'round', stripes: 'shades', snorkel: 'shades' }, face: { laughing: 'smile', proud: 'determined', kiss: 'surprised' }, top: { sweater: 'hoodie', dress: 'tee' } };
export function drawAvatar(a, color = 'var(--me, #7a4fc0)') {
  if (a.shirt === 'mine') a = { ...a, shirt: color };
  if (a.top === 'dress') a = { ...a, bottom: 'skirt' };
  a = { ...a, ...Object.fromEntries(Object.entries(LIKE).filter(([p, map]) => Object.hasOwn(map, a[p] ?? '')).map(([p, map]) => [p, map[a[p]]])) }; // the newer pieces look like an older one in this small drawing
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 130');
  const scale = { small: 0.86, regular: 0.94, tall: 1 }[a.build] ?? 0.94;
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('transform', `translate(50 128) scale(${scale}) translate(-50 -128)`);
  svg.append(g);
  const path = (d, fill, stroke) => {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    p.setAttribute('fill', fill);
    if (stroke) { p.setAttribute('stroke', stroke); p.setAttribute('stroke-width', '3'); p.setAttribute('stroke-linecap', 'round'); }
    g.append(p);
  };
  const box = (x, y, w, h, fill) => path(`M${x} ${y}h${w}v${h}h${-w}z`, fill);
  const suit = { astronaut: '#f4f6fa', dino: '#4fb553', robot: '#b9c4d2', panda: '#fbfaf4', hero: '#ff5a36', ninja: '#262a36', bee: '#ffce2e', knight: '#b9c2cf' }[a.costume];
  if (suit) a = { ...a, hair: 'none', hat: 'none', shirt: suit, pants: a.costume === 'bee' || a.costume === 'panda' ? '#23262f' : suit, top: 'hoodie', bottom: 'pants' };
  if (['long', 'bob', 'dreads', 'braids', 'pigtails'].includes(a.hair)) box(24, 18, 52, a.hair === 'bob' ? 38 : 50, a.hairColor);
  if (a.hair === 'curly') path('M50 6a26 24 0 1 0 .1 0z', a.hairColor);
  if (a.hair === 'ponytail') path('M74 22q18 16 4 40l-10-8z', a.hairColor);
  if (suit) path('M50 8q28 0 28 28v26H22V36q0-28 28-28z', suit);
  if (a.hair === 'afro') path('M50 2a29 29 0 1 0 .1 0z', a.hairColor);
  box(32, 94, 16, 34, a.pants); box(52, 94, 16, 34, a.pants);
  if (a.bottom === 'shorts' || a.bottom === 'skirt') { box(32, 108, 16, 14, a.skin); box(52, 108, 16, 14, a.skin); }
  const sleeve = ['hoodie', 'jacket', 'tuxedo', 'vest'].includes(a.top) ? a.shirt : a.skin;
  box(17, 60, 11, 34, sleeve); box(72, 60, 11, 34, sleeve);
  box(17, 60, 66, 14, a.shirt); box(30, 60, 40, 36, a.shirt);
  box(30, 20, 40, 40, a.skin);
  if (a.hair !== 'none') box(28, 14, 44, 12, a.hairColor);
  if (a.hair === 'bun') path('M50 0a9 9 0 1 0 .1 0z', a.hairColor);
  if (a.hair === 'spiky') path('M28 16l4-12 8 8 6-11 8 11 9-9 9 13z', a.hairColor);
  if (a.hat === 'cap') { box(28, 8, 44, 13, '#ff5a36'); box(28, 20, 54, 5, '#c23a1b'); }
  if (a.hat === 'visor') { box(28, 17, 44, 6, '#fffdf3'); box(26, 22, 52, 5, '#ff5a36'); }
  if (a.hat === 'bucket') path('M33 6h34l4 12 9 9H20l9-9z', '#f2e2ac');
  const tall = { beanie: '#ff5a36', cowboy: '#a8672f', 'top hat': '#23262f', chef: '#fffdf3', wizard: '#5a46c4', straw: '#e9c46a', helmet: '#ff5a36', pirate: '#23262f', viking: '#b9c2cf', propeller: '#ffd23f' }[a.hat];
  if (tall) path(a.hat === 'wizard' ? 'M50 -8L74 18h10v6H16v-6h10z' : ['beanie', 'helmet', 'viking', 'propeller'].includes(a.hat) ? 'M26 23q0-22 24-22t24 22z' : 'M33 2h34v15h15v6H18v-6h15z', tall);
  if (a.hat === 'headband') box(28, 18, 44, 6, '#ff5a36');
  if (a.hat === 'party') path('M50 -6L62 16H38z', '#ffd23f');
  if (a.hat === 'cat ears' || a.hat === 'bunny ears') path(a.hat === 'cat ears' ? 'M30 16V2l12 12zM70 16V2L58 14z' : 'M36 14V-8h8v22zM56 14V-8h8v22z', '#fffdf3');
  if (a.hat === 'flowers') for (let x = 32; x < 70; x += 9) path(`M${x} 14a4 4 0 1 0 .1 0z`, '#ff7fae');
  if (a.hat === 'halo') path('M34 4h32', 'none', '#ffd23f');
  if (a.hat === 'crown') path('M29 21V3l10 9L50 0l11 12 10-9v18z', '#ffc21a');
  const ink = '#1a1f1c';
  if (a.glasses === 'shades') { box(32, 32, 36, 4, ink); box(33, 32, 14, 10, ink); box(53, 32, 14, 10, ink); } else {
    box(38, 34, 5, 7, ink); box(57, 34, 5, 7, ink);
    if (a.glasses === 'round') path('M40 30a7 7 0 1 0 .1 0zM60 30a7 7 0 1 0 .1 0zM47 37h6', 'none', ink);
  }
  if (a.face === 'determined') path('M36 29l8 3M64 29l-8 3', 'none', ink);
  if (a.face === 'surprised') path('M50 46a4 4 0 1 0 .1 0z', ink);
  else path({ smile: 'M42 48q8 7 16 0', cool: 'M44 50q8 2 13-3', determined: 'M43 51h14', sleepy: 'M47 51h6', wink: 'M44 50q8 2 13-3' }[a.face] ?? 'M42 48q8 7 16 0', 'none', ink);
  return svg;
}
