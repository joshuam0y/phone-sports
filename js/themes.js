// How a golf course looks: sky, light, ground colours, trees and the land around it. Pure data: no DOM, no Three.js.
// land: the shape of the country outside the hole. trees: [kind, kind], see scene-trees.js. prop: scenery beyond the green.
const BASE = {
  horizon: 0xffd8e2, sky: [0xa4e4ea, 0x3fb8d8], glow: 0xffe699, moon: 0, stars: 0, fog: [160, 860],
  ambient: [0xe4f4ff, 0x9dbd7c, 1.55], sun: [0xfff3d6, 2.25], cloud: [0xffffff, 0x9db6cc], shade: 0.17,
  rough: [0x2f9c7c, 0x4cb797], wild: [0x2b8c74, 0x4ba98c], cut: 0x4cb797, fairway: [0x52c69e, 0x78dcb6],
  green: [0x7ce8c4, 0xa2f6d9], collar: 0x5accaa, tee: [0x62d2ad, 0x88e6c5], lip: 0x3aa384,
  sand: [0xc99f5c, 0xf7e2a4], rock: [0x8f7f6c, 0xc9b796], bank: 0xc9ab72, water: [0x52d3e8, 0x1f8fdc, 0xb5e6ff], edge: null,
  land: 'hills', trees: ['pine', 'round'], prop: 'club', blades: [0x63b848, 0x52a53d], blooms: [0xffffff, 0xffe14d, 0xff8fc0], bloomShare: 0.12,
  air: ['#ffffff', '#ffd9ea', '#fff2a8', '#ffb9d6'], falling: 0, chips: ['#4fae3c', '#8fe06a', '#3c8f33'], leaves: ['#4fb445', '#33974c', '#8fdc62'],
};

export const THEMES = {
  lake: BASE,
  mini: { ...BASE, // the putting park by the sea: pink terrazzo, turquoise lanes, palms
    rough: [0xf9b3cd, 0xffcfe0], wild: [0x59cdb6, 0x86e3cf], cut: 0xffe3ec, green: [0x35c9c4, 0x55dcd4], collar: 0xffffff, shade: 0.08,
    land: 'flat', trees: ['palm', 'palm'], blades: [0xff8fbd, 0x4fc9b4], blooms: [0xffffff, 0xff5fa8, 0xffe14d], bloomShare: 0.2 },
  canyon: { ...BASE,
    horizon: 0xffc9a0, sky: [0xff7fb6, 0x5a4fc8], glow: 0xffd27a, fog: [200, 980],
    ambient: [0xfff0dc, 0xc98a5a, 1.5], sun: [0xffe6b8, 2.45], cloud: [0xfff6ea, 0xc9a68c],
    rough: [0xee9fb0, 0xf8bcc6], wild: [0xe58fa4, 0xf3aebb], cut: 0x8fd3b4, fairway: [0x4fc49b, 0x7bdcb6], collar: 0x58c9a2, tee: [0x5fcda6, 0x86e2bf], lip: 0xd9849b,
    sand: [0xcf9a5a, 0xffeec2], rock: [0xa8472c, 0xe08a52], bank: 0xd9a066, water: [0x46d6cf, 0x1593a8, 0xc4f5ee],
    land: 'mesa', trees: ['cactus', 'palm'], prop: 'arch', blades: [0xb9a24a, 0x9a8a3c], blooms: [0xff6f91, 0xffd23f, 0xff9a3d],
    air: ['#ffe2b0', '#f3c58a', '#ffffff', '#e6a96a'], chips: ['#d9985a', '#f0bf86', '#8fc254'], leaves: ['#5f9a4a', '#7fb85c', '#ffd23f'] },
  snow: { ...BASE,
    horizon: 0xffdce8, sky: [0xb9d3f7, 0x6a78d8], glow: 0xffd9c4, fog: [170, 1000],
    ambient: [0xe8efff, 0xb9c6e6, 1.5], sun: [0xffeedd, 1.9], cloud: [0xffffff, 0xb3b9da], shade: 0.12,
    rough: [0xdfe9f8, 0xf7fbff], wild: [0xd3e0f4, 0xf3f8ff], cut: 0xb9dcc4, fairway: [0x7cc48f, 0x98d8a4], green: [0x74dba0, 0x95f0b8], collar: 0x9fdcb4, tee: [0x86cf9a, 0xa4e4b4], lip: 0xc4d6ee,
    sand: [0xb39a78, 0xefdcb6], rock: [0x4d5876, 0x8791b0], bank: 0xcfe2f4, water: [0x9fe3f7, 0x4fa8dc, 0xe6f8ff],
    land: 'peaks', trees: ['snowpine', 'snowpine'], prop: 'chalets', blades: [0xc2d6ea, 0xa9c4de], blooms: [0xffffff, 0xbfe3ff, 0xd9c9ff], bloomShare: 0.05,
    air: ['#ffffff', '#f2f8ff', '#e4f0ff', '#ffffff'], falling: 1, chips: ['#ffffff', '#dcebfb', '#c4daf2'], leaves: ['#ffffff', '#dcebfb', '#3f8a62'] },
  night: { ...BASE,
    horizon: 0x5a3a9a, sky: [0x33247c, 0x0f1040], glow: 0x000000, moon: 1, stars: 1, fog: [150, 900],
    ambient: [0xd6c8ff, 0x7a5a9a, 1.6], sun: [0xffe6d2, 1.6], cloud: [0x7a62c4, 0x33246e], shade: 0,
    rough: [0x24376e, 0x2f4a86], wild: [0x232c66, 0x33407f], cut: 0x2c6a86, fairway: [0x1f8a86, 0x2aa595], green: [0x2fd6a0, 0x54f0b8], collar: 0x24b08e, tee: [0x2aa8a0, 0x3cc4b4], lip: 0x5a4aa8,
    sand: [0x8d5fae, 0xe2b6ee], rock: [0x3a2f7a, 0x6a55b8], bank: 0x7a4ac0, water: [0x3a5ae6, 0x201a7a, 0x9a7bff], edge: 0x35f0e0,
    land: 'flat', trees: ['crystal', 'lantern'], prop: 'city', blades: [0x3a6fae, 0x2f5a9a], blooms: [0x5cf5ff, 0xff7ae6, 0xffe96b], bloomShare: 0.22,
    air: ['#8ff7ff', '#ff9df0', '#fff2a0', '#b9a4ff'], chips: ['#2aa595', '#54f0b8', '#5cf5ff'], leaves: ['#5cf5ff', '#ff7ae6', '#b9a4ff'] },
  keys: { ...BASE, // pink sand and a shallow turquoise sea at noon
    horizon: 0xffe3ec, sky: [0x9ff0ee, 0x35b4e0], fog: [220, 1050],
    ambient: [0xf2fbff, 0xe8b9b4, 1.5], sun: [0xfff6e0, 2.2], shade: 0.1,
    rough: [0xf9b4c8, 0xffd3de], wild: [0xf5a9c0, 0xffcad8], cut: 0x8fe0c4, fairway: [0x55cda6, 0x7ee2bf], lip: 0xf1a3ba, tee: [0x66d6b2, 0x8be9ca],
    sand: [0xf3d9b4, 0xfffaf0], rock: [0xf3b3a6, 0xffd9c8], bank: 0xffe6d6, water: [0x5ff0e2, 0x1fb2d8, 0xe2fffb],
    land: 'flat', trees: ['palm', 'palm'], prop: 'stilts', blades: [0x4fc9b4, 0xff8fbd], blooms: [0xffffff, 0xff5fa8, 0xffb37a], bloomShare: 0.16,
    chips: ['#ffb9d0', '#ffe0ea', '#6fdcba'], leaves: ['#4fc9a4', '#7fe0c0', '#ffd23f'] },
  ocean: { ...BASE, // the beach front when the sun goes down and the hotels switch on their lights
    horizon: 0xffb7a0, sky: [0xff9ac6, 0x7a6fe0], glow: 0xffc27a, fog: [190, 980],
    ambient: [0xffeaf4, 0xd99ab8, 1.5], sun: [0xffdcc0, 2.1], cloud: [0xffe3ee, 0xc78fd0], shade: 0.12,
    rough: [0x58c6b2, 0x86dfcc], wild: [0xf4b6b4, 0xffd3c6], cut: 0x86dfcc, fairway: [0x66d9b8, 0x97f0d4], collar: 0x5acdb4, tee: [0x66d4bd, 0x8be6d4], lip: 0xf3b4c0,
    sand: [0xf6cdb4, 0xfff3e4], rock: [0xe79ab0, 0xffcfc4], bank: 0xffffff, water: [0x4fe6ea, 0x1f9fe0, 0xe4fdff],
    land: 'flat', trees: ['palm', 'palm'], prop: 'hotels', blades: [0x66d2bc, 0x8fe4d0], blooms: [0xff5fa8, 0xffffff, 0xffb37a], bloomShare: 0.16,
    air: ['#ffe0ec', '#ffd0b0', '#ffffff', '#d9c2ff'], chips: ['#4fc4a8', '#8fe8d0', '#ffd8c4'], leaves: ['#4fc4a8', '#7fe0c8', '#ff9ac6'] },
};
export const themeOf = (hole) => THEMES[hole?.theme] ?? BASE;
