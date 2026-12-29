// How a golf course looks: sky, light, ground colours, trees and the land around it. Pure data: no DOM, no Three.js.
// land: the shape of the country outside the hole. trees: [kind, kind], see scene-trees.js. prop: scenery beyond the green.
const BASE = {
  horizon: 0xcdeeff, sky: [0x7fd0ff, 0x2f8df0], glow: 0xffe699, moon: 0, stars: 0, fog: [160, 860],
  ambient: [0xe4f4ff, 0x9dbd7c, 1.55], sun: [0xfff3d6, 2.25], cloud: [0xffffff, 0x9db6cc], shade: 0.17,
  rough: [0x3f9a35, 0x5cb544], wild: [0x3b8a3a, 0x67a848], cut: 0x5cb544, fairway: [0x66c443, 0x86dc55],
  green: [0x86e46a, 0xa6f584], collar: 0x68c74a, tee: [0x74d052, 0x90e468], lip: 0x4da23a,
  sand: [0xc99f5c, 0xf7e2a4], rock: [0x8f7f6c, 0xc9b796], bank: 0xc9ab72, water: [0x52d3e8, 0x1f8fdc, 0xb5e6ff], edge: null,
  land: 'hills', trees: ['pine', 'round'], prop: 'club', blades: [0x63b848, 0x52a53d], blooms: [0xffffff, 0xffe14d, 0xff8fc0], bloomShare: 0.12,
  air: ['#ffffff', '#ffd9ea', '#fff2a8', '#ffb9d6'], falling: 0, chips: ['#4fae3c', '#8fe06a', '#3c8f33'], leaves: ['#4fb445', '#33974c', '#8fdc62'],
};

export const THEMES = {
  lake: BASE,
  canyon: { ...BASE,
    horizon: 0xffe0b8, sky: [0x8fd3ee, 0x2c86cf], glow: 0xffd27a, fog: [200, 980],
    ambient: [0xfff0dc, 0xc98a5a, 1.5], sun: [0xffe6b8, 2.45], cloud: [0xfff6ea, 0xc9a68c],
    rough: [0xd08a4e, 0xe3a868], wild: [0xc67a45, 0xdf9d62], cut: 0xa9b052, fairway: [0x7dbb48, 0x9bd25c], collar: 0x7fc24e, tee: [0x86c64f, 0xa3dc66], lip: 0xb5733c,
    sand: [0xcf9a5a, 0xffeec2], rock: [0xa8472c, 0xe08a52], bank: 0xd9a066, water: [0x46d6cf, 0x1593a8, 0xc4f5ee],
    land: 'mesa', trees: ['cactus', 'palm'], prop: 'arch', blades: [0xb9a24a, 0x9a8a3c], blooms: [0xff6f91, 0xffd23f, 0xff9a3d],
    air: ['#ffe2b0', '#f3c58a', '#ffffff', '#e6a96a'], chips: ['#d9985a', '#f0bf86', '#8fc254'], leaves: ['#5f9a4a', '#7fb85c', '#ffd23f'] },
  snow: { ...BASE,
    horizon: 0xe9e6fb, sky: [0xa9cdf7, 0x4b86d9], glow: 0xffd9c4, fog: [170, 1000],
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
};
export const themeOf = (hole) => THEMES[hole?.theme] ?? BASE;
