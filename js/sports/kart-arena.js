// Flamingo Bay: the look of the battle arena, a round beach road between palms at sunset. kart-scenery.js builds it like the other worlds. Our own design.
import { THREE, at, cyl, lerp, smooth } from './baseball-kit.js';
import { TREES } from '../scene-trees.js';
import { WORLDS } from './kart-worlds.js';

const ball = (r, x, y, z, a = 12, b = 8) => at(new THREE.SphereGeometry(r, a, b), x, y, z), TOYS = ['#ff7fb2', '#19b5b1', '#ffc9b0', '#ffffff', '#b79bff'];
const sides = (g, w, h, color) => { g.fillStyle = color; for (const x of [18, w - 34]) g.fillRect(x, 0, 16, h); };

WORLDS.arena = {
  look: { sky: [0xffd9c4, 0xff9fc4, 0x7fb8f0], sun: [-0.55, 0.5, 0.35], disc: 0xfff2d8, fog: [0xffcfc8, 170, 760], hemi: [0xfff0f4, 0xffd0b8, 1.65], light: [0xffe6cf, 2.2], ground: [0xffe0c8, 0xfff0e0], cloud: [0xffffff, 0xffb8cc], dust: ['#ffe0c8', '#ffffff', '#ffd0dc'], road: 0xffffff, blob: 0.4 },
  clouds: true, under: 0xffd0b8, verge: 0xfff0e4, marks: 0xb0506e, paint: 0xffe6f0, tile: 14,
  fence: [3.4, 0.95, '#ffffff', ['#19b5b1', '#ffffff', '#ff7fb2', '#ffffff']], board: ['#19b5b1', '#ffffff'], gate: ['#ff7fb2', '#ffffff'], words: ['#0f8f8c', '#ff7fb2', '#ffffff'], lane: ['#ffffff', '#19b5b1'], ramp: ['#8f7bf0', '#ffffff'],
  grain: (g, r) => { for (let i = 0; i < 1200; i++) { g.fillStyle = r() < 0.5 ? '#fff6ee' : '#ffe9dc'; g.fillRect(r() * 512, r() * 512, 3, 3); } },
  shade: (c) => c,
  surface(g, w, h, r, dots) { // smooth pink ground with wide pale waves
    dots(1600, ['#ffc2a8', '#ffd2bc'], 4); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 26;
    for (let y = -64; y < h + 64; y += 128) { g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x / w * Math.PI * 4) * 22); g.stroke(); }
    sides(g, w, h, '#ffffff');
  },
  post: (add, i, tall) => { add(cyl(0.11, 0.11, tall, 0, tall / 2, 0, 8), '#ffffff'); if (i % 2) add(ball(0.24, 0, tall + 0.12, 0, 8, 6), TOYS[(i >> 1) % 5]); },
  base: ({ clear, noise2 }) => (x, z, d, road) => lerp(road - (d < -3 ? 0.6 : 0.14), -0.1 + smooth(40, 120, clear(x, z)) * noise2(x * 0.014, z * 0.014) * 6, d < 0.6 ? 0 : smooth(0.6, 7, d)),
  build(c) {
    const { scatter, r, tools, kit, mid } = c;
    scatter(TREES.palm(), tools.sow(c, 90, 2.4, 90, [6, 10], { near: 12 }), { stretch: 0.3 });
    // big beach balls and swim rings on the sand
    const toys = tools.sow(c, 26, 3, 40, [1.2, 2.6], { near: 6 });
    toys.forEach((p, i) => { const [x, y, z, q] = p, add = kit(x, y, z, r() * 6); if (i % 2) add(at(new THREE.TorusGeometry(q, q * 0.36, 10, 22).rotateX(Math.PI / 2 - 0.25), 0, q * 0.42, 0), TOYS[i % 5]); else { add(ball(q, 0, q * 0.95, 0, 16, 12), TOYS[i % 5]); add(at(new THREE.TorusGeometry(q * 1.005, q * 0.09, 6, 24), 0, q * 0.95, 0, 0.4, i, 0), '#ffffff'); } });
    // a great flamingo in the middle, so everybody always knows where they are
    const put = kit(mid[0], 0, mid[1], 0.6, 3.4), P = '#ff7fb2';
    put(cyl(2.5, 2.7, 0.3, 0, 0.15, 0, 28), '#ffffff'); put(cyl(2.2, 2.2, 0.34, 0, 0.2, 0, 28), '#19b5b1');
    for (const k of [-1, 1]) put(cyl(0.09, 0.09, 2.2, k * 0.28, 1.3, 0, 8), '#e8568f');
    put(at(new THREE.SphereGeometry(1, 20, 14).scale(0.85, 0.75, 1.3), 0, 2.8, 0), P); put(at(new THREE.SphereGeometry(0.7, 16, 10).scale(1.35, 0.6, 1.1), 0, 3.05, -0.3), '#ffb3d1');
    put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 3, 1], [0, 3.7, 1.75], [0, 4.5, 1.2], [0, 5.2, 1.5]].map((p) => new THREE.Vector3(...p))), 20, 0.2, 9), P);
    put(ball(0.4, 0, 5.3, 1.62, 16, 12), P); put(at(new THREE.ConeGeometry(0.18, 0.7, 12), 0, 5.12, 2.12, 2, 0, 0), '#ffffff'); for (const k of [-1, 1]) put(ball(0.07, k * 0.32, 5.4, 1.8), '#2b2f3a');
  },
};
