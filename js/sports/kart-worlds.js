// Four more kart worlds: Moon Station, Fire Mountain, Spooky Castle and Coaster City. How each one looks (WORLDS) and what moves
// on their roads (movingThings). kart-scenery.js builds the road and the land from these and calls build(). Our own design.
import { THREE, at, box, cyl, clamp, lerp, smooth, roundedBox, mergeColored, rng, FONT } from './baseball-kit.js';
import { painted } from './scenery.js';
import { TREES } from '../scene-trees.js';
import { hazardOff, fallAt, swingAngle, SWING, WARN } from './kart-core.js';

const TAU = Math.PI * 2, ball = (r, x, y, z, a = 12, b = 8) => at(new THREE.SphereGeometry(r, a, b), x, y, z), cone = (r, h, x, y, z, n = 10) => at(new THREE.ConeGeometry(r, h, n), x, y, z);
const half = (r, x, y, z, n = 18) => at(new THREE.SphereGeometry(r, n, 8, 0, TAU, 0, Math.PI / 2), x, y, z);
const flatDisc = (r, x, y, z, n = 24) => at(new THREE.CircleGeometry(r, n).rotateX(-Math.PI / 2), x, y, z);
const col = (c, k = 1) => new THREE.Color(c).multiplyScalar(k);
const sideLines = (g, w, h, color, at0 = 22, wide = 10) => { g.fillStyle = color; for (const x of [at0, w - at0 - wide]) g.fillRect(x, 0, wide, h); };
/** Metres from a place to the middle of the nearest road that lies on the land (not on a bridge). */
const toGround = ({ track, high }, x, z) => { let b = 1e9; track.points.forEach((p, i) => { if (!high[i]) b = Math.min(b, Math.hypot(p.x - x, p.z - z)); }); return b; };

export const WORLDS = {
  // ---------------------------------------------------------------- Moon Station: grey land in bright sun under a black sky, and a blue road of light high above it
  moon: {
    look: { sky: [0x101a3a, 0x070b1e, 0x02030a], sun: [-0.5, 0.55, 0.45], disc: 0xffffff, fog: [0x0b1024, 420, 1250], hemi: [0xb9cdf5, 0x59617c, 1.15], light: [0xfffbf0, 3], ground: [0x9298ac, 0xc2c6d4], cloud: [0, 0], dust: ['#c9cddb', '#eef0f7', '#9aa2b8'], road: 0xffffff, blob: 0.5, stars: 2 },
    deck: true, wide: true, gloss: 0x5a7ab8, lit: 0.3, glowKerb: true, glowRail: true, clouds: false, under: 0x3c4a7c, verge: 0x46568e, marks: 0x0a1024, paint: 0xcfe2ff,
    up: (t, s) => t.at(s).y > 1.3, tile: 16, fence: [6, 0.8, '#dfe7f7', '#59dcff'], board: ['#ff8a3c', '#fffdf3'], gate: ['#eef3ff', '#3f8dff'], words: ['#14224e', '#3fd0ff', '#ffffff'], lane: ['#2f4a8c', '#59dcff'], ramp: ['#e9eefb', '#ff8a3c'],
    skins: ['#8dff9a', '#7fe0ff', '#ffb0f0', '#ffe27a', '#c8a2ff'],
    grain: (g, r) => { for (let i = 0; i < 1300; i++) { g.fillStyle = r() < 0.5 ? '#dfe2ea' : '#fff'; g.fillRect(r() * 512, r() * 512, 3, 3); } for (let i = 0; i < 40; i++) { const x = r() * 512, y = r() * 512, q = 4 + r() * 14; g.fillStyle = '#d3d7e2'; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); g.fillStyle = '#f3f5fa'; g.beginPath(); g.arc(x + q * 0.2, y + q * 0.2, q * 0.75, 0, 7); g.fill(); } },
    shade: (c, x, y, z, steep) => c.lerp(MOON_LOW, smooth(0.02, 0.3, steep) * 0.55).lerp(MOON_LOW, smooth(-0.8, -4, y) * 0.5),
    surface(g, w, h, r, dots) {
      dots(900, ['#24366e', '#192650'], 3); g.strokeStyle = 'rgba(110,190,255,.2)'; g.lineWidth = 3; for (let y = 0; y < h; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.6})`; const q = 1 + r() * 2.4; g.fillRect(40 + r() * (w - 80), r() * h, q, q); }
      for (const [x, d] of [[0, 1], [w, -1]]) { const k = g.createLinearGradient(x, 0, x + d * 110, 0); k.addColorStop(0, 'rgba(80,220,255,.75)'); k.addColorStop(1, 'rgba(80,220,255,0)'); g.fillStyle = k; g.fillRect(Math.min(x, x + d * 110), 0, 110, h); }
      sideLines(g, w, h, '#f2fbff'); g.fillStyle = '#8fe9ff'; for (let y = 0; y < h; y += 256) g.fillRect(w / 2 - 7, y + 40, 14, 120);
    },
    post: (add, i, tall) => { add(box(0.2, tall, 0.2, 0, tall / 2, 0), '#dfe7f7'); },
    base({ clear, r, box0, mid, noise2 }) {
      const holes = []; for (let i = 0; i < 700 && holes.length < 34; i++) { const x = lerp(box0[0] - 100, box0[1] + 100, r()), z = lerp(box0[2] - 100, box0[3] + 100, r()), q = 8 + r() * 17; if (clear(x, z) < q * 1.35 + 2 || holes.some((h) => Math.hypot(h.x - x, h.z - z) < (h.q + q) * 1.2)) continue; holes.push({ x, z, q }); }
      return (x, z, d, road) => {
        const all = clear(x, z), out = Math.hypot(x - mid[0], z - mid[1]); let y = -0.2 + smooth(5, 60, all) * (noise2(x * 0.024 + 5, z * 0.024 + 2) * 9 - 2.5);
        for (const h of holes) { const q = Math.hypot(x - h.x, z - h.z) / h.q; if (q < 1.45) y += q < 1 ? lerp(-h.q * 0.24, h.q * 0.13, q ** 3) : h.q * 0.13 * (1 - smooth(1, 1.45, q)); }
        y -= Math.max(0, out - 150) ** 2 * 0.0035; // a small moon: the horizon is close and round
        return d < 0.6 ? road - (d < -3.4 ? 0.6 : 0.14) : lerp(road - 0.14, y, smooth(0.6, 9, d));
      };
    },
    build: moon,
  },
  // ---------------------------------------------------------------- Fire Mountain: black rock ridges in a sea of lava, up to the crater and over it
  crater: {
    look: { sky: [0xff7a3a, 0x7a2438, 0x1c0f22], sun: [0.5, 0.5, 0.4], disc: 0xffb070, fog: [0x8a3030, 120, 640], hemi: [0xffc9a8, 0xff6a30, 1.55], light: [0xffd0a8, 2], ground: [0x50464f, 0x685a60], cloud: [0x5a3440, 0x2c1420], dust: ['#6f5f66', '#94807f', '#ffb27a'], road: 0xffffff, blob: 0.5 },
    clouds: true, castLand: true, dark: true, deck: true, under: 0x3a3038, marks: 0x140c10, paint: 0xffc09a, gloss: 0x40302c,
    up: (t, s) => { const f = t.mod(s) / t.length; return f > 0.6 && f < 0.715; }, tile: 13, fence: [3.4, 0.9, '#7a6a70', '#ffb347'], board: ['#2a1c22', '#ffb347'], gate: ['#5a4a52', '#ff8a2e'], words: ['#2a171c', '#ff5a14', '#ffe9a8'], lane: ['#6c5c62', '#ffb347'], ramp: ['#7a3420', '#ffc65a'],
    grain: (g, r) => { for (let i = 0; i < 1500; i++) { g.fillStyle = r() < 0.5 ? '#cfc4c6' : '#fff6f2'; g.fillRect(r() * 512, r() * 512, 4, 4); } g.strokeStyle = '#b9a9ac'; g.lineWidth = 3; for (let i = 0; i < 26; i++) { let x = r() * 512, y = r() * 512; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) g.lineTo(x += (r() - 0.5) * 90, y += (r() - 0.5) * 90); g.stroke(); } },
    shade: (c, x, y, z, steep) => c.lerp(ROCK_DARK, smooth(0.08, 0.5, steep) * 0.8).lerp(EMBER, smooth(1.4, -1.6, y) * 0.75),
    surface(g, w, h, r, dots, pickOf) {
      dots(5000, ['#524750', '#443a42', '#5a4e56'], 4); g.strokeStyle = 'rgba(28,18,22,.6)'; g.lineWidth = 5; for (let i = 0; i < 30; i++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) g.lineTo(x += (r() - 0.5) * 120, y += 20 + r() * 50); g.stroke(); }
      for (let i = 0; i < 34; i++) { g.fillStyle = pickOf(['#ff8a2e', '#ff6a1f', '#ffc65a']); g.globalAlpha = 0.75; g.fillRect(r() * w, r() * h, 3 + r() * 5, 3 + r() * 5); } g.globalAlpha = 1; sideLines(g, w, h, '#ffd9a0'); for (let y = 0; y < h; y += 256) g.fillRect(w / 2 - 6, y + 40, 12, 110);
    },
    post: (add, i, tall) => { add(at(new THREE.CylinderGeometry(0.14, 0.2, tall + 0.3, 6), 0, tall / 2, 0, 0.05 * Math.sin(i * 3), 0, 0.08 * Math.sin(i * 5)), i % 2 ? '#7a6a70' : '#5f5158'); },
    base({ track, noise2 }) {
      const j = track.jumps[0], c = track.at(j.s + j.gap / 2), hole = j.gap / 2 - 1.5;
      return (x, z, d, road, i) => {
        const n = noise2(x * 0.06 + 3, z * 0.06 + 8), q = Math.hypot(x - c.x, z - c.z), tall = Math.max(0, road);
        let y = lerp(road - 0.1, -7, smooth(1.5, 9 + tall * 0.75, d + n * 5 - 2)); // the ridge under the road
        const rim = 18.4 + n * 3.4, hill = q < hole ? lerp(6, 15, smooth(hole * 0.6, hole, q)) : q < hole + 3 ? lerp(15, rim, smooth(hole, hole + 3, q)) : lerp(rim, -7, smooth(hole + 6, hole + 44, q + n * 6));
        y = Math.max(y, d > 0 ? lerp(road - 0.1, hill, smooth(0.5, 6, d)) : -9); void i;
        if (d < 1) y = q < hole + 2 ? hill : road - (d < -2.6 ? 0.9 : 0.14);
        return y;
      };
    },
    build: crater,
  },
  // ---------------------------------------------------------------- Spooky Castle: a friendly ghost story at night
  castle: {
    look: { sky: [0x3f8f7a, 0x243a6a, 0x0d1230], sun: [0.45, 0.6, 0.35], disc: 0xfff2c0, fog: [0x2c5a66, 60, 430], hemi: [0xa9c4ff, 0x3f7a5a, 1.75], light: [0xc3d4ff, 1.5], ground: [0x2c5a48, 0x3d7350], cloud: [0x3a4a7a, 0x16223c], dust: ['#8fb5a0', '#b9d6c4', '#6f8f88'], road: 0xffffff, blob: 0.5, stars: 1 },
    clouds: true, dark: true, under: 0x3a3a52, marks: 0x10101e, paint: 0xa8d8d0, tile: 16,
    fence: [3, 0.95, '#3a3550', '#6d5f92'], board: ['#3a2a66', '#ffb347'], gate: ['#4a3f78', '#ff9a3c'], words: ['#1c1638', '#7a4fd8', '#b8ff8a'], lane: ['#8a7f9e', '#ff9a3c'], ramp: ['#5a3a2a', '#ffb347'],
    grain: (g, r) => { for (let i = 0; i < 1400; i++) { g.fillStyle = r() < 0.5 ? '#c4d8c8' : '#f4fff6'; g.fillRect(r() * 512, r() * 512, 3, 9); } },
    shade: (c, x, y, z, steep) => c.lerp(MOSS, smooth(3, 13, y) * 0.5 + smooth(0.1, 0.4, steep) * 0.3),
    surface(g, w, h, r, dots, pickOf) { // big old paving stones
      for (let y = 0, k = 0; y < h; y += 64, k++) for (let x = -(k % 2) * 48; x < w; x += 96) { g.fillStyle = pickOf(['#5b5a74', '#626180', '#53526a', '#5f5e78']); g.beginPath(); g.roundRect(x + 3, y + 3, 90, 58, 10); g.fill(); } dots(1200, ['#6a698a', '#4c4b62'], 3);
      sideLines(g, w, h, '#d9ccff'); g.fillStyle = '#b8ff8a'; g.globalAlpha = 0.7; for (let y = 0; y < h; y += 256) g.fillRect(w / 2 - 6, y + 50, 12, 90); g.globalAlpha = 1;
    },
    post: (add, i, tall) => { add(box(0.22, tall + 0.2, 0.22, 0, tall / 2, 0), '#3a3550'); add(cone(0.22, 0.4, 0, tall + 0.4, 0, 4), '#8a7ab8'); },
    base({ track, noise2, box0, clear }) {
      const j = track.jumps[0], m = track.at(j.s + j.gap / 2); // the moat under the big jump
      return (x, z, d, road) => { const wet = 1 - smooth(0.8, 1.05, Math.hypot((z - m.z) / (j.gap / 2), (x - m.x) / 42)); if (wet > 0 && d > -1.5 && (Math.abs(x - m.x) < track.w + 6 || clear(x, z) > 3)) return lerp(road - 0.3, -4.5, wet); if (d < -2.6) return road - 0.9; if (d < 0) return road - 0.12; const out = Math.hypot(Math.max(box0[0] - x, 0, x - box0[1]), Math.max(box0[2] - z, 0, z - box0[3])); return lerp(road - 0.1, noise2(x * 0.02 + 4, z * 0.02 + 7) * 7 + road * 0.6 - 1.5 + smooth(24, 110, out) * (5 + noise2(x * 0.013, z * 0.013) * 26), smooth(1, 32, d)); };
    },
    build: castle,
  },
  // ---------------------------------------------------------------- Coaster City: a fair on a warm afternoon, the road is a roller coaster over the roofs
  coaster: {
    look: { sky: [0xffd0de, 0xa4e4ea, 0x3fb8d8], sun: [-0.55, 0.55, 0.35], disc: 0xfff2b8, fog: [0xf4e6c8, 170, 720], hemi: [0xf4fbff, 0xe0b890, 1.5], light: [0xffe9bf, 2.5], ground: [0xf0dcb8, 0xfbeed2], cloud: [0xffffff, 0xd9b8a0], dust: ['#f0dcb8', '#ffffff', '#e6c79a'], road: 0xffffff, blob: 0.42 },
    clouds: true, deck: true, under: 0xfff6e6, verge: 0xfff1d6, marks: 0x5a2c22, paint: 0xfff2dc, tile: 12, gloss: 0x3a2a22,
    up: (t, s) => t.at(s).y > 1, fence: [4, 0.85, '#ffffff', ['#19b5b1', '#fffaf0']], board: ['#19b5b1', '#fffaf0'], gate: ['#19b5b1', '#fffaf0'], words: ['#d8433a', '#6a1c2a', '#fff3c9'], lane: ['#f2b8a0', '#d8433a'], ramp: ['#d8433a', '#fff3c9'],
    grain: (g) => { g.strokeStyle = '#e4cdb0'; g.lineWidth = 5; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 512); g.moveTo(0, i * 64); g.lineTo(512, i * 64); g.stroke(); } for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if ((x + y) % 2) { g.fillStyle = '#ffe6d6'; g.fillRect(x * 64 + 3, y * 64 + 3, 58, 58); } },
    shade: (c) => c,
    surface(g, w, h, r, dots, pickOf) { // planks between two rails
      for (let y = 0; y < h; y += 32) { g.fillStyle = pickOf(['#b9694e', '#b0604a', '#c17253', '#aa5b45']); g.fillRect(0, y + 2, w, 28); g.fillStyle = 'rgba(70,24,16,.35)'; g.fillRect(0, y, w, 3); } dots(700, ['#c98065', '#9c523e'], 3);
      for (const x of [92, w - 122]) { g.fillStyle = '#fff3d9'; g.fillRect(x, 0, 30, h); g.fillStyle = '#e8cfa4'; g.fillRect(x + 22, 0, 8, h); } sideLines(g, w, h, '#fffaf0');
    },
    post: (add, i, tall) => { add(cyl(0.1, 0.1, tall, 0, tall / 2, 0, 7), '#ffffff'); if (i % 2) add(ball(0.24, 0, tall + 0.14, 0, 8, 6), ['#d8433a', '#ffd23f', '#19b5b1'][(i >> 1) % 3]); },
    base: ({ clear, noise2 }) => (x, z, d, road) => { const y = -0.1 + smooth(60, 160, clear(x, z)) * noise2(x * 0.012, z * 0.012) * 8; return d < 0.6 ? road - (d < -3.4 ? 0.6 : 0.14) : lerp(road - 0.14, y, smooth(0.6, 7, d)); },
    build: coaster,
  },
};
const MOON_LOW = new THREE.Color(0x565d78), ROCK_DARK = new THREE.Color(0x2c2228), EMBER = new THREE.Color(0xb8401c), MOSS = new THREE.Color(0x24485a);

// ---------------------------------------------------------------- shared
/** Places under the free standing road where a support fits: calls back with (s, how high). */
function under(c, gap, make) {
  const { track, up, isGap, high, side, EDGE } = c, low = track.points.filter((p, i) => !high[i]);
  for (let s = 0; s < track.length; s += gap) { const t = track.at(s); if (!up(s) || isGap(s - 3, s + 3)) continue; const fits = (p) => low.every((q) => q.y > p[1] - 5 || Math.hypot(q.x - p[0], q.z - p[2]) > EDGE + 1.4); make(s, t, fits, side); }
}
/** The striped launch pad of a big jump, the ends of the road at the gap, and a gate over the lip that says so. */
function jumpGate(c, [dark, light], dots) {
  const { track, scene, keep, side, EDGE, quads, solid, kit, glow } = c;
  const art = keep(painted(256, 256, (g) => { g.fillStyle = dark; g.fillRect(0, 0, 256, 256); g.strokeStyle = light; g.lineWidth = 30; for (const y of [50, 135, 220]) { g.beginPath(); g.moveTo(20, y + 32); g.lineTo(128, y - 30); g.lineTo(236, y + 32); g.stroke(); } }));
  const words = keep(painted(1024, 192, (g, w, h) => { g.fillStyle = dark; g.fillRect(0, 0, w, h); g.fillStyle = light; g.font = `800 130px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BIG JUMP!', w / 2, h / 2 + 6); }));
  for (const j of track.jumps) {
    const n = 14, pos = [], uv = [], idx = [], run = 12; // the pad follows the curl of the road
    for (let i = 0; i <= n; i++) for (const k of [-1, 0, 1]) { const p = side(j.s - run + run * i / n - 0.01, k * track.w, 0.06); pos.push(...p); uv.push((k + 1) / 2, i / n * 1.4); if (i < n && k < 1) { const a = i * 3 + k + 1; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); art.wrapT = THREE.RepeatWrapping; scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: art, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })));
    const ends = [], e = EDGE + 0.5; for (const [s, turn] of [[j.s - 0.02, 1], [j.s + j.gap + 0.02, -1]]) for (const [y0, y1, color] of [[0.05, -0.5, light], [-0.5, -2, dark]]) ends.push(turn > 0 ? [side(s, e, y1), side(s, -e, y1), side(s, e, y0), side(s, -e, y0), color] : [side(s, -e, y1), side(s, e, y1), side(s, -e, y0), side(s, e, y0), color]);
    quads(ends, solid);
    const o = track.at(j.s - run - 2), add = kit(o.x, o.y, o.z, -o.dir), H = 7.4, q = EDGE + 1.2; for (const k of [-1, 1]) { add(cyl(0.35, 0.45, H + 1, k * q, H / 2, 0, 10), dark); for (let i = 0; i < 4; i++) add(ball(0.32, k * q, 1.6 + i * 1.9, 0.42, 8, 6), light, glow); } add(at(roundedBox(q * 2 + 1.4, 2.4, 0.6, 0.25), 0, H + 0.6, 0), dark);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 2), new THREE.MeshBasicMaterial({ map: words })); sign.position.set(o.x - Math.sin(o.dir) * 0.34, o.y + H + 0.6, o.z + Math.cos(o.dir) * 0.34); sign.rotation.y = -o.dir; scene.add(sign); void dots;
  }
}
/** A ring of boxes or balls round the road, to drive or fly through. */
const hoop = (add, R, y, n, geo, color, material) => { for (let i = 0; i < n; i++) { const a = i / n * TAU; add(geo(a).translate(Math.cos(a) * R, y + Math.sin(a) * R, 0), color(i), material); } };

// ---------------------------------------------------------------- Moon Station
function moon(c) {
  const { r, kit, put, scatter, scene, track, land, clear, side, box0, mid, spots, updates, glow, soft, solid, pickOf, EDGE, up } = c;
  // stones, near the road the small ones only
  const stones = []; for (let i = 0; i < 900 && stones.length < 260; i++) { const x = lerp(box0[0] - 70, box0[1] + 70, r()), z = lerp(box0[2] - 70, box0[3] + 70, r()), d = clear(x, z); if (d < 1.5 && track.at(track.near(x, z).s).y < 6) continue; stones.push([x, land(x, z) + 0.1, z, 0.4 + r() * Math.min(2.6, 0.5 + Math.max(0, d) * 0.08), r() * 6, pickOf([0x9aa0b4, 0xb9bece, 0x7d849c])]); }
  scatter(new THREE.IcosahedronGeometry(1, 0).scale(1.2, 0.75, 1), stones, { material: new THREE.MeshLambertMaterial({ flatShading: true }), stretch: 0.5 });
  // slim pylons with a ring of light
  under(c, 22, (s, t, fits) => { const p = side(s, 0, 0); if (!fits(p)) return; const y = land(p[0], p[2]); put(p[0], p[2], cyl(0.55, 1.5, p[1] - 1 - y, p[0], (p[1] - 1 + y) / 2, p[2], 10), '#8f9cc4'); put(p[0], p[2], at(new THREE.TorusGeometry(1.35, 0.14, 6, 18).rotateX(Math.PI / 2), p[0], lerp(y, p[1], 0.62), p[2]), '#59dcff', glow); put(p[0], p[2], cyl(4, 0.8, 1.6, p[0], p[1] - 1.8, p[2], 10), '#5a6a9c'); });
  // rings of light where gravity is low, and a sign of what is coming
  const lit = track.low.flatMap((z) => [0.04, 0.24, 0.44, 0.64, 0.84].map((u) => z.s0 + z.len * u)), rings = new THREE.InstancedMesh(new THREE.TorusGeometry(EDGE + 1.6, 0.28, 8, 44), new THREE.MeshBasicMaterial({ fog: false }), lit.length), o = new THREE.Object3D(), tint = new THREE.Color();
  lit.forEach((s, i) => { const t = track.at(s); o.position.set(t.x, t.y + 3.6, t.z); o.rotation.set(0, -t.dir, 0); o.updateMatrix(); rings.setMatrixAt(i, o.matrix); rings.setColorAt(i, tint.set('#59dcff')); }); rings.frustumCulled = false; scene.add(rings);
  updates.push((dt, t) => { for (let i = 0; i < lit.length; i++) rings.setColorAt(i, tint.setHSL(0.53 + 0.3 * Math.max(0, Math.sin(t * 3 - i * 0.9)), 0.95, 0.6)); rings.instanceColor.needsUpdate = true; });
  // the base: domes with lit windows, tubes between them, a rocket on its pad
  const dome = (x, z, q, i) => { const y = land(x, z) - 0.4, a = kit(x, y, z, i * 1.3); a(cyl(q * 1.06, q * 1.12, 1.6, 0, 0.8, 0, 24), '#5a6a9c'); a(half(q, 0, 1.5, 0, 24), i % 3 ? '#eef3ff' : '#8fd6ff'); a(at(new THREE.TorusGeometry(q * 1.02, 0.22, 6, 28).rotateX(Math.PI / 2), 0, 1.6, 0), ['#ff8a3c', '#59dcff', '#ffd23f'][i % 3], glow); for (let k = 0; k < 9; k++) { const u = k / 9 * TAU; a(at(new THREE.SphereGeometry(q * 0.12, 8, 6), Math.cos(u) * q * 0.87, 1.5 + q * 0.42, Math.sin(u) * q * 0.87), '#ffe9a0', glow); } a(cyl(0.1, 0.1, 3.4, 0, q + 3, 0, 6), '#c9d4ee'); a(ball(0.34, 0, q + 4.8, 0, 8, 6), '#ff4f6a', glow); };
  let n = 0; for (const q of spots.slice(0, 14)) { if (land(q.x, q.z) < -3) continue; if (n === 1 && q.r > 9) { const y = land(q.x, q.z) - 0.2, a = kit(q.x, y, q.z); a(cyl(6, 6.4, 0.8, 0, 0.4, 0, 28), '#5a6a9c'); a(at(new THREE.TorusGeometry(5.4, 0.18, 6, 36).rotateX(Math.PI / 2), 0, 0.85, 0), '#ff8a3c', glow); a(cyl(1.9, 2.2, 9, 0, 6.6, 0, 18), '#f7f9ff'); a(cone(1.9, 4.2, 0, 13.2, 0, 18), '#ff5a4a'); a(cyl(2.12, 2.16, 1, 0, 7.4, 0, 18), '#ff5a4a'); a(at(new THREE.SphereGeometry(0.8, 14, 10).scale(1, 1, 0.5), 0, 9.6, 1.75), '#59dcff', glow); for (let k = 0; k < 3; k++) { const u = k * TAU / 3; a(at(roundedBox(0.4, 4, 2.6, 0.15), 0, 3, 2.8).rotateY(u), '#ff5a4a'); } a(cyl(1.2, 1.7, 1.4, 0, 1.6, 0, 14), '#3c4668'); n++; continue; }
    dome(q.x, q.z, clamp(q.r * 0.4, 3.4, 8), n); if (q.r > 12) dome(q.x + q.r * 0.62, q.z + q.r * 0.3, clamp(q.r * 0.2, 2, 4), n + 1); n++; }
  for (let i = 0; i < 9; i++) { const s = track.length * (i + 0.4) / 9; if (up(s)) continue; const k = i % 2 ? 1 : -1, p = side(s, k * (c.rim(s, k) + 4)), a = kit(p[0], land(p[0], p[2]), p[2], i); a(cyl(0.16, 0.24, 3.4, 0, 1.7, 0, 7), '#c9d4ee'); a(at(new THREE.SphereGeometry(1.7, 14, 6, 0, TAU, 0, 1.1).rotateX(2.2), 0, 4.2, 0.8), '#eef3ff'); a(ball(0.24, 0, 4.4, 1.6, 8, 6), '#ff8a3c', glow); }
  // far away: a blue and green planet, one with rings, and the wheel of the station that turns
  const far = (parts, x, y, z, q, spin, tip = 0.3) => { const m = new THREE.Mesh(mergeColored(parts, false), new THREE.MeshLambertMaterial({ vertexColors: true, fog: false })); m.position.set(mid[0] + x, y, mid[1] + z); m.scale.setScalar(q); m.rotation.set(tip, 0, tip); scene.add(m); if (spin) updates.push((dt) => m.rotateY(dt * spin)); return m; };
  const land0 = Array.from({ length: 16 }, (_, i) => { const v = new THREE.Vector3(r() - 0.5, (r() - 0.5) * 0.9, r() - 0.5).normalize(), q = 0.2 + r() * 0.24; return [new THREE.SphereGeometry(q, 10, 8).scale(1, 1, 0.4).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), v)).translate(v.x * 0.93, v.y * 0.93, v.z * 0.93), i % 5 ? '#59c46a' : '#ffffff']; });
  far([[new THREE.SphereGeometry(1, 36, 24), '#2f86e8'], ...land0, [half(0.42, 0, 0.93, 0).scale(1, 1, 1), '#ffffff']], -90, 190, -560, 105, 0.02);
  far([...[0, 1, 2, 3, 4, 5].map((i) => [new THREE.SphereGeometry(1, 32, 3, 0, TAU, i * Math.PI / 6, Math.PI / 6), ['#ffb060', '#ff8a5c', '#ffd08a'][i % 3]]), ...[[1.35, 1.6, '#ffe2b0'], [1.65, 1.95, '#c98fd8']].flatMap(([a, b, k]) => [-1, 1].map((d) => [new THREE.RingGeometry(a, b, 56).rotateX(d * Math.PI / 2), k]))], 480, 130, 130, 56, 0.03, 0.35);
  far([[new THREE.IcosahedronGeometry(1, 2), '#c8b0f0'], [ball(0.3, 0.5, 0.5, 0.62), '#a88ad8'], [ball(0.22, -0.4, 0.1, 0.84), '#a88ad8']], -430, 160, 260, 24, 0.05);
  const wheel = [[new THREE.TorusGeometry(1, 0.09, 10, 48), '#e8eefc'], [new THREE.TorusGeometry(1, 0.1, 6, 48).scale(0.93, 0.93, 0.6), '#59dcff'], [new THREE.CylinderGeometry(0.16, 0.16, 0.6, 16).rotateX(Math.PI / 2), '#ff8a3c']]; for (let i = 0; i < 4; i++) wheel.push([new THREE.BoxGeometry(0.06, 2, 0.06).rotateZ(i * Math.PI / 4), '#aab6d8']); for (let i = 0; i < 12; i++) wheel.push([roundedBox(0.2, 0.2, 0.24, 0.04, 2).rotateZ(i * TAU / 12).translate(Math.cos(i * TAU / 12), Math.sin(i * TAU / 12), 0), i % 3 ? '#ffffff' : '#ff8a3c']);
  const st = new THREE.Mesh(mergeColored(wheel, false), new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: 0x18203c })); st.position.set(mid[0] + 40, 105, mid[1] - 190); st.scale.setScalar(44); st.rotation.set(0.25, -0.3, 0); scene.add(st); updates.push((dt) => { st.rotateZ(dt * 0.12); });
  // a shooting star now and then
  const star = new THREE.Mesh(new THREE.ConeGeometry(0.9, 34, 6).rotateZ(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, fog: false, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(star); updates.push((dt, t) => { const u = (t % 7) / 1.1; star.visible = u < 1; const k = Math.floor(t / 7) % 3; star.position.set(mid[0] - 260 + u * 420 + k * 60, 210 - u * 70, mid[1] - 330 + k * 160); star.rotation.z = -0.17; });
  void soft; void solid;
}

// ---------------------------------------------------------------- Fire Mountain
function crater(c) {
  const { r, kit, put, scatter, scene, track, land, clear, side, box0, mid, updates, glow, pickOf, keep, EDGE, tools } = c;
  const lava = keep(painted(512, 512, (g) => { g.fillStyle = '#ff5210'; g.fillRect(0, 0, 512, 512); const spots = []; for (let i = 0; i < 120; i++) spots.push([r() * 512, r() * 512, 12 + r() * 40, pickOf(['#ff7a18', '#ff9a24', '#ffc93e', '#ff6a12'])]); for (let i = 0; i < 46; i++) spots.push([r() * 512, r() * 512, 10 + r() * 30, pickOf(['#a82a10', '#7a1e12', '#c8380f'])]);
    for (const [x, y, q, k] of spots) { g.fillStyle = k; for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) { g.beginPath(); g.ellipse(x + dx, y + dy, q, q * 0.55, 0.4, 0, 7); g.fill(); } } })); lava.wrapS = lava.wrapT = THREE.RepeatWrapping;
  const hot = new THREE.MeshBasicMaterial({ map: lava, side: THREE.DoubleSide }), j = track.jumps[0], C = track.at(j.s + j.gap / 2);
  const sea = new THREE.PlaneGeometry(1300, 1300).rotateX(-Math.PI / 2); for (let i = 0; i < 4; i++) sea.attributes.uv.setXY(i, sea.attributes.uv.getX(i) * 34, sea.attributes.uv.getY(i) * 34); const m = new THREE.Mesh(sea, hot); m.position.set(mid[0], -1.3, mid[1]); scene.add(m);
  const lake = new THREE.CircleGeometry(j.gap / 2 + 1, 36).rotateX(-Math.PI / 2); for (let i = 0; i < lake.attributes.uv.count; i++) lake.attributes.uv.setXY(i, lake.attributes.uv.getX(i) * 0.8, lake.attributes.uv.getY(i) * 0.8); const pool = new THREE.Mesh(lake, hot); pool.position.set(C.x, 14.6, C.z); scene.add(pool);
  // streams down the sides of the crater
  { const pos = [], uv = []; for (const [a0, w] of [[1.1, 5], [1.9, 3.6], [2.5, 4.6], [4, 5], [4.75, 3.6], [5.4, 4.8]]) { let prev = null; for (let i = 0; i <= 16; i++) { const q = j.gap / 2 - 1 + i / 16 * 46, a = a0 + Math.sin(i * 0.5) * 0.07, x = C.x + Math.cos(a) * q, z = C.z + Math.sin(a) * q, ww = w * 0.5, nx = -Math.sin(a) * ww, nz = Math.cos(a) * ww; if (clear(x, z) < 2.4) break; const y = Math.max(land(x + nx, z + nz), land(x - nx, z - nz), land(x, z)) + 0.45, A = [x + nx, y, z + nz], B = [x - nx, y, z - nz]; if (prev) for (const [p, u, v] of [[prev[0], 0, i - 1], [prev[1], 1, i - 1], [A, 0, i], [prev[1], 1, i - 1], [B, 1, i], [A, 0, i]]) { pos.push(...p); uv.push(u * 0.25, -v * 0.13); } prev = [A, B]; } }
    if (pos.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); scene.add(new THREE.Mesh(g, hot)); } }
  updates.push((dt, t) => { lava.offset.y += dt * 0.035; lava.offset.x = Math.sin(t * 0.15) * 0.05; });
  // rocks: spires out of the lava, stones on the ridges
  const spires = []; for (let i = 0; i < 700 && spires.length < 110; i++) { const x = lerp(box0[0] - 120, box0[1] + 120, r()), z = lerp(box0[2] - 120, box0[3] + 120, r()), d = clear(x, z); if (d < 9 || land(x, z) > 1) continue; spires.push([x, -3, z, 4 + r() * Math.min(17, d * 0.5), r() * 6, pickOf([0x4a3c44, 0x5c4a50, 0x3a2e36])]); }
  scatter(new THREE.CylinderGeometry(0.07, 0.32, 1, 6, 2).translate(0, 0.5, 0), spires, { material: new THREE.MeshLambertMaterial({ flatShading: true }), stretch: 0.7 });
  scatter(new THREE.IcosahedronGeometry(1, 0).scale(1.2, 0.8, 1), tools.tinted(tools.sow(c, 150, 1.6, 20, [0.5, 1.8], { near: 12, low: -0.5 }), r, [0x5c4a50, 0x6f5b60, 0x463840]), { material: new THREE.MeshLambertMaterial({ flatShading: true }), stretch: 0.5 });
  const pad = []; for (let i = 0; i < 900 && pad.length < 90; i++) { const x = lerp(box0[0] - 60, box0[1] + 60, r()), z = lerp(box0[2] - 60, box0[3] + 60, r()); if (land(x, z) < -2.4) pad.push([x, -1.24, z, 1.5 + r() * 4.5, r() * 6, pickOf([0x3a2a30, 0x4a3438])]); } scatter(new THREE.CylinderGeometry(1, 0.9, 0.22, 7), pad, { cast: false, small: true });
  // stone pillars under the bridge, torches along the high road
  under(c, 15, (s, t, fits) => { for (const k of [-1, 1]) { const p = side(s, k * (EDGE - 2)); if (!fits(p)) continue; const y = Math.max(-3, land(p[0], p[2]) - 1); put(p[0], p[2], at(new THREE.CylinderGeometry(1.1, 1.9, p[1] - 0.9 - y, 7), p[0], (p[1] - 0.9 + y) / 2, p[2]), '#5f5158'); } });
  for (let s = 0; s < track.length; s += 22) { if (track.at(s).y < 1 || c.isGap(s)) continue; for (const k of [-1, 1]) { const p = side(s, k * (c.rim(s, k) + 0.6)); put(p[0], p[2], cyl(0.14, 0.2, 2.8, p[0], p[1] + 1.4, p[2], 6), '#4a3a3a'); put(p[0], p[2], cone(0.4, 1.2, p[0], p[1] + 3.3, p[2], 7), '#ff9a2e', glow); put(p[0], p[2], cone(0.22, 0.7, p[0], p[1] + 3.15, p[2], 7), '#fff2a0', glow); } }
  // red warning tape where rocks fall: two posts with a stone on them
  for (const h of track.falls) for (const k of [-1, 1]) { const p = side(h.s - 16, k * (EDGE + 1.2)), a = kit(p[0], p[1], p[2], -track.at(h.s - 16).dir); a(cyl(0.12, 0.12, 2.6, 0, 1.3, 0, 6), '#e8dcd0'); a(at(new THREE.CylinderGeometry(1.15, 1.15, 0.16, 3).rotateX(Math.PI / 2), 0, 3, 0), '#ffd23f', glow); a(at(new THREE.IcosahedronGeometry(0.4, 0), 0, 2.85, 0.12), '#3a2430', glow); }
  // sparks rising from the lava, smoke over the crater
  const N = 70, sparks = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.22), new THREE.MeshBasicMaterial({ color: 0xffb347 }), N), o = new THREE.Object3D(), seeds = Array.from({ length: N }, (_, i) => { const near = i % 3 === 0, s = r() * track.length, p = near ? [C.x + (r() - 0.5) * 22, 0, C.z + (r() - 0.5) * 22] : side(s, (r() < 0.5 ? -1 : 1) * (EDGE + 4 + r() * 20)); return [p[0], near ? 14 : -1, p[2], r(), 0.1 + r() * 0.12]; }); sparks.frustumCulled = false; scene.add(sparks);
  updates.push((dt, t) => { for (let i = 0; i < N; i++) { const q = seeds[i], u = (t * q[4] + q[3]) % 1; o.position.set(q[0] + Math.sin(t + i) * 1.5, q[1] + u * 26, q[2] + Math.cos(t * 0.8 + i) * 1.5); o.scale.setScalar(1.6 * (1 - u)); o.rotation.set(t * 2 + i, t + i, 0); o.updateMatrix(); sparks.setMatrixAt(i, o.matrix); } sparks.instanceMatrix.needsUpdate = true; });
  const K = 14, smoke = new THREE.InstancedMesh(tools.puff(), new THREE.MeshLambertMaterial({ color: 0x5a4650, emissive: 0x50201c }), K); smoke.frustumCulled = false; scene.add(smoke); updates.push((dt, t) => { for (let i = 0; i < K; i++) { const u = (t * 0.03 + i / K) % 1; o.position.set(C.x + Math.sin(i * 2.4) * 5 + u * 60, 44 + u * 80, C.z - 34 + Math.cos(i * 1.7) * 5 - u * 40); o.scale.setScalar((5 + u * 20) * smooth(0, 0.12, u) * (1 - smooth(0.7, 1, u))); o.rotation.set(0, i, 0); o.updateMatrix(); smoke.setMatrixAt(i, o.matrix); } smoke.instanceMatrix.needsUpdate = true; });
  jumpGate(c, ['#3a1c1c', '#ffc65a']); tools.bunting(c, [0.035, 0.93], ['#ff6a1f', '#ffd23f', '#8a2a3a']);
}

// ---------------------------------------------------------------- Spooky Castle
function castle(c) {
  const { r, kit, put, scatter, scene, track, land, clear, side, mid, spots, updates, glow, soft, solid, pickOf, EDGE, quads, tools } = c, cut = track.cut, wall = track.split, STONE = ['#6d6a8c', '#77749a', '#646184'], ROOF = '#5a3f9a';
  // trees: bare ones with crooked arms, dark pines
  const arm = (l, a, y, turn, q) => at(new THREE.CylinderGeometry(q * 0.35, q, l, 5).translate(0, l / 2, 0).rotateZ(a), 0, y, 0, 0, turn), bare = mergeColored([[at(new THREE.CylinderGeometry(0.035, 0.075, 0.6, 6), 0, 0.3, 0), '#4a3f5c'], ...[[0.42, 0.75, 0.42, 0, 0.032], [0.36, -0.8, 0.5, 0.5, 0.03], [0.34, 0.6, 0.56, 2, 0.028], [0.4, -0.3, 0.58, 1.2, 0.03], [0.3, 0.95, 0.5, 3.6, 0.026]].map(([l, a, y, t, q]) => [arm(l, a, y, t, q), '#54486a'])], false);
  scatter(bare, tools.sow(c, 80, 2.6, 60, [6, 11], { near: 24 }), { stretch: 0.3 }); scatter(TREES.pine(), tools.tinted(tools.sow(c, 170, 8, 100, [8, 16], {}), r, [0x7fb0c0, 0x6a9ab8, 0x8ac0a8]), { stretch: 0.25 });
  // pumpkins with a friendly face, alone and in heaps
  const pumpkin = mergeColored([...[0, 1, 2, 3, 4, 5].map((i) => [at(new THREE.SphereGeometry(0.42, 7, 6).scale(1, 1.05, 1), Math.cos(i * TAU / 6) * 0.3, 0.42, Math.sin(i * TAU / 6) * 0.3), i % 2 ? '#ff8a2e' : '#f27a1e']), [cyl(0.06, 0.1, 0.3, 0, 0.95, 0, 5), '#5a8a3a']], false), face = mergeColored([[at(new THREE.CircleGeometry(0.11, 3).rotateZ(Math.PI / 2), -0.2, 0.56, 0.71), '#ffe96b'], [at(new THREE.CircleGeometry(0.11, 3).rotateZ(Math.PI / 2), 0.2, 0.56, 0.71), '#ffe96b'], [at(new THREE.CircleGeometry(0.26, 12, Math.PI, Math.PI), 0, 0.4, 0.73), '#ffe96b']], false);
  const heads = []; for (let s = 10; s < track.length; s += 9) { if (c.isGap(s - 4, s + 4)) continue; const k = r() < 0.5 ? -1 : 1, o = side(s, k * (EDGE + 1.3 + r() * 1.6)), y = land(o[0], o[2]); if (wall && k === cut.side && track.mod(s - cut.s0 + 6) < cut.len + 12 || [-4, 0, 4].some((d) => c.rim(s + d, k) > EDGE)) continue; const n = r() < 0.3 ? 3 : 1; for (let i = 0; i < n; i++) heads.push([o[0] + i * 0.9 * (r() - 0.3), y - 0.05, o[2] + i * 0.9 * (r() - 0.3), 1 + r() * 1, -track.at(s).dir - k * 1.1 + (r() - 0.5) * 0.6]); }
  scatter(pumpkin, heads, { cast: false }); scatter(face, heads, { material: glow, cast: false });
  // lanterns along the road with a pool of light
  for (let s = 12, i = 0; s < track.length - 6; s += 20, i++) { const k = i % 2 ? 1 : -1; if (c.isGap(s - 5, s + 5) || k === cut.side && track.mod(s - cut.s0 + 4) < cut.len + 8) continue; const p = side(s, k * (EDGE + 0.8)), a = kit(p[0], p[1], p[2], -track.at(s).dir + (k > 0 ? Math.PI : 0)), n = i % 3 ? '#ffb347' : '#a8ff7a'; a(cyl(0.1, 0.18, 5.4, 0, 2.7, 0, 6), '#2f2a44'); a(at(new THREE.TorusGeometry(0.8, 0.08, 5, 10, Math.PI), 0.8, 5.3, 0), '#2f2a44'); a(at(new THREE.CylinderGeometry(0.42, 0.3, 0.9, 6), 1.6, 4.6, 0), n, glow); a(cone(0.55, 0.5, 1.6, 5.3, 0, 6), '#2f2a44'); a(flatDisc(3.8, 2.4, 0.14, 0, 18), col(n, 0.07), soft); }
  // towers with pointed roofs and warm windows
  const tower = (x, y, z, q, h, i) => { const a = kit(x, y, z, i); a(cyl(q, q * 1.12, h, 0, h / 2, 0, 14), STONE[i % 3]); a(cyl(q * 1.2, q * 1.02, 1.2, 0, h, 0, 14), STONE[(i + 1) % 3]); for (let k = 0; k < 8; k++) { const u = k / 8 * TAU; a(box(q * 0.42, 0.9, 0.5, 0, 0, q * 1.1).rotateY(u).translate(0, h + 1, 0), STONE[(i + 1) % 3]); } a(cone(q * 1.2, q * 2.7, 0, h + 0.8 + q * 1.35, 0, 14), ROOF); a(cyl(0.07, 0.07, 2, 0, h + q * 2.7 + 1.4, 0, 5), '#2f2a44'); a(at(new THREE.PlaneGeometry(1.7, 0.9), 0.9, h + q * 2.7 + 1.9, 0), ['#ff9a3c', '#a8ff7a', '#ff6ab0'][i % 3], glow); a(at(new THREE.PlaneGeometry(1.7, 0.9).rotateY(Math.PI), 0.9, h + q * 2.7 + 1.9, 0), ['#ff9a3c', '#a8ff7a', '#ff6ab0'][i % 3], glow);
    for (let k = 0; k < 6; k++) for (let v = 0.35; v < 0.95; v += 0.28) if (r() < 0.75) a(at(roundedBox(0.7, 1.3, 0.2, 0.09, 2), 0, h * v, q * (1.12 - 0.12 * v) + 0.02).rotateY(k / 6 * TAU + v), '#ffd06a', glow); };
  // the castle stands on the inside of the long bend; the shortcut goes right through its hall
  const inner = (u, off) => side(wall.s0 + wall.len * u, cut.side * off), W0 = track.w + 0.6, W1 = track.w + cut.extra + track.verge + 0.15, H = 7.2, n = Math.round(wall.len / 2), a0 = wall.s0, step = wall.len / n;
  { const q = [], w = 0.55, P = (i, off, y) => side(a0 + i * step, cut.side * off, y), face4 = (A, B, C, D, color) => { q.push(cut.side < 0 ? [A, B, C, D, color] : [B, A, D, C, color]); };
    for (let i = 0; i < n; i++) { const lowOne = 1.15, color = STONE[(i >> 1) % 3], other = STONE[(i + 1) % 3];
      for (const [off, d] of [[W0 - w, 1], [W0 + w, -1]]) face4(P(d > 0 ? i + 1 : i, off, -0.2), P(d > 0 ? i : i + 1, off, -0.2), P(d > 0 ? i + 1 : i, off, lowOne), P(d > 0 ? i : i + 1, off, lowOne), color); // the wall between: low, so both sides see each other
      face4(P(i + 1, W0 - w, lowOne), P(i, W0 - w, lowOne), P(i + 1, W0 + w, lowOne), P(i, W0 + w, lowOne), '#8f8cb0');
      face4(P(i + 1, W1, -0.6), P(i, W1, -0.6), P(i + 1, W1, H), P(i, W1, H), i % 4 === 2 ? '#8f8cb0' : other); face4(P(i, W1 + 1.6, -0.6), P(i + 1, W1 + 1.6, -0.6), P(i, W1 + 1.6, H + 1), P(i + 1, W1 + 1.6, H + 1), color); // outer wall
      face4(P(i, W0 - w - 0.4, H), P(i + 1, W0 - w - 0.4, H), P(i, W1 + 1.6, H), P(i + 1, W1 + 1.6, H), i % 2 ? '#4a4568' : '#544f74'); face4(P(i + 1, W0 - w - 0.4, H + 1), P(i, W0 - w - 0.4, H + 1), P(i + 1, W1 + 1.6, H + 1), P(i, W1 + 1.6, H + 1), '#5f5c80'); // ceiling and roof
      face4(P(i + 1, W0 - w - 0.4, H - 0.6), P(i, W0 - w - 0.4, H - 0.6), P(i + 1, W0 - w - 0.4, H + 1), P(i, W0 - w - 0.4, H + 1), color); if (i % 2) face4(P(i + 1, W0 - w - 0.4, H + 1), P(i, W0 - w - 0.4, H + 1), P(i + 1, W0 - w - 0.4, H + 1.9), P(i, W0 - w - 0.4, H + 1.9), other); }
    for (const [i, d] of [[0, 1], [n, -1]]) { const ends = (off0, off1, y0, y1, k) => face4(P(i, d > 0 ? off0 : off1, y0), P(i, d > 0 ? off1 : off0, y0), P(i, d > 0 ? off0 : off1, y1), P(i, d > 0 ? off1 : off0, y1), k); ends(W1, W1 + 1.6, -0.6, H + 1, '#8f8cb0'); ends(W0 - w - 0.4, W1 + 1.6, H, H + 1, '#8f8cb0'); }
    const m = quads(q, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.castShadow = false;
    for (let i = 0; i <= n; i += 3) { const t = track.at(a0 + i * step), p = P(i, W0, 0), a = kit(p[0], p[1], p[2], -t.dir); a(at(roundedBox(1, H, 1, 0.12, 2), 0, H / 2, 0), '#9a97bc'); a(at(roundedBox(1.4, 0.6, 1.4, 0.12, 2), 0, H - 0.6, 0), '#b0aed0'); a(at(roundedBox(1.3, 1.5, 1.3, 0.12, 2), 0, 0.6, 0), '#8f8cb0');
      const o = P(i + 1.5, W1 - 0.1, 3.6), b = kit(o[0], o[1], o[2], -t.dir - cut.side * Math.PI / 2 + Math.PI); if (i < n) { b(at(roundedBox(1.6, 2.6, 0.24, 0.3, 2), 0, 0, 0), pickOf(['#ffb347', '#b06aff', '#7affc0', '#ff6ab0']), glow); b(box(0.14, 2.6, 0.3, 0, 0, 0), '#3a3550'); b(box(1.6, 0.14, 0.3, 0, 0, 0), '#3a3550'); } // coloured glass
      const f = P(i + 1.5, (W0 + W1) / 2, 0.12), l = P(i + 1.5, (W0 + W1) / 2, H - 1.3), e = kit(f[0], f[1], f[2], 0); if (i < n) { e(flatDisc(3.4, 0, 0, 0, 18), col('#ffb347', 0.12), soft); put(l[0], l[2], at(new THREE.TorusGeometry(0.9, 0.09, 5, 16).rotateX(Math.PI / 2), ...l), '#c9a040'); for (let k = 0; k < 6; k++) put(l[0], l[2], cone(0.12, 0.42, l[0] + Math.cos(k * TAU / 6) * 0.9, l[1] + 0.3, l[2] + Math.sin(k * TAU / 6) * 0.9, 5), '#ffd06a', glow); } }
    // a cushion in front of the wall, and towers at both ends
    for (const e of [0, 1]) for (const [d, q] of [[1, 0.55], [2.4, 0.3]]) { const p = inner(e ? 1 + d / wall.len : -d / wall.len, W0), a = kit(p[0], p[1], p[2], 0); a(at(new THREE.SphereGeometry(1, 12, 9).scale(q, q * 1.3, q), 0, q * 1.1, 0), e ? '#b06aff' : '#ff8a2e'); }
    for (const [u, off, q, h] of [[-0.02, W1 + 3.6, 2.9, 15], [0.33, W1 + 5, 3.4, 21], [0.66, W1 + 5, 3, 18], [1.02, W1 + 3.6, 2.9, 14]]) { const p = inner(u, off); tower(p[0], Math.min(p[1], land(p[0], p[2])) - 1, p[2], q, h, Math.round(u * 10 + 3) % 6); } }
  { const p = inner(0.5, W1 + 17), y = land(p[0], p[2]) - 1, a = kit(p[0], y, p[2], -track.at(a0 + wall.len / 2).dir); a(at(roundedBox(17, 15, 22, 0.3, 2), 0, 7.5, 0), STONE[0]); for (let i = -4; i <= 4; i++) for (const k of [-1, 1]) a(box(1.3, 1.5, 1.2, k * 8.2, 15.6, i * 2.5), STONE[1]); a(at(new THREE.ConeGeometry(10.5, 9, 4).rotateY(Math.PI / 4).scale(1, 1, 1.25), 0, 19.5, 0), ROOF); for (let i = -3; i <= 3; i++) for (const k of [-1, 1]) for (const v of [5, 10.4]) a(at(roundedBox(0.24, 2.2, 1.2, 0.1, 2), k * 8.55, v, i * 3), r() < 0.8 ? '#ffd06a' : '#3a3560', glow);
    for (const [x, z, q, h] of [[8.5, 11, 3, 25], [-8.5, 11, 3, 23], [8.5, -11, 3, 22], [-8.5, -11, 3.6, 30]]) { const v = new THREE.Vector3(x, 0, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), -track.at(a0 + wall.len / 2).dir); tower(p[0] + v.x, y, p[2] + v.z, q, h, Math.abs(Math.round(x + z)) % 6); } }
  // arches that hold the pendulums
  for (const h of track.swings) { const t = track.at(h.s), a = kit(t.x, t.y, t.z, -t.dir), R = EDGE + 1.3; for (const k of [-1, 1]) { a(at(roundedBox(1.6, 11, 1.6, 0.15, 2), k * R, 5, 0), STONE[1]); a(cone(1.3, 2.2, k * R, 12.4, 0, 4), ROOF); a(at(new THREE.CylinderGeometry(0.42, 0.3, 0.9, 6), k * (R - 1.1), 4, 0.3), '#ffb347', glow); } a(at(roundedBox(R * 2, 1.5, 1.4, 0.15, 2), 0, SWING.high + 0.9, 0), STONE[2]); for (let i = -4; i <= 4; i += 2) a(box(1.1, 0.9, 1.4, i * 2, SWING.high + 2, 0), STONE[1]); a(flatDisc(EDGE - 2, 0, 0.12, 0, 22), col('#ffb347', 0.05), soft); }
  // friendly ghosts that float beside the road and wave, and a very big moon
  const ghosts = []; for (let i = 0; i < 16; i++) { const s = (i + 0.5) / 16 * track.length, k = i % 2 ? 1 : -1; if (k === cut.side && track.mod(s - cut.s0 + 10) < cut.len + 20) continue; const p = side(s, k * (EDGE + 5 + r() * 5)); ghosts.push([p[0], land(p[0], p[2]) + 2.6, p[2], -track.at(s).dir - k * 1.2, r() * 7]); }
  const wisps = new THREE.InstancedMesh(ghostShape(), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x5a8a80, emissiveIntensity: 0.6 }), ghosts.length), o = new THREE.Object3D(); wisps.frustumCulled = false; scene.add(wisps); updates.push((dt, t) => { ghosts.forEach(([x, y, z, turn, p], i) => { o.position.set(x + Math.sin(t * 0.5 + p) * 1.6, y + Math.sin(t * 1.3 + p) * 0.8, z + Math.cos(t * 0.4 + p) * 1.6); o.rotation.set(0, turn + Math.sin(t * 0.7 + p) * 0.4, Math.sin(t * 1.1 + p) * 0.12); o.scale.setScalar(1.25); o.updateMatrix(); wisps.setMatrixAt(i, o.matrix); }); wisps.instanceMatrix.needsUpdate = true; });
  const big = new THREE.Mesh(mergeColored([[new THREE.SphereGeometry(1, 32, 20), '#fff3c4'], ...[[0.4, 0.3, 0.2], [-0.3, 0.42, 0.26], [0.1, -0.4, 0.22], [-0.5, -0.2, 0.16]].map(([x, y, q]) => [at(new THREE.SphereGeometry(q, 12, 8), x * 0.82, y * 0.82, Math.sqrt(1 - x * x - y * y) * 0.9), '#f2dc9a'])], false), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); big.scale.setScalar(58); big.position.set(mid[0] + 300, 290, mid[1] - 620); big.lookAt(mid[0], 0, mid[1]); scene.add(big);
  // mist that lies low between the trees
  { const g = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), t = c.keep(painted(128, 128, (q) => { const k = q.createRadialGradient(64, 64, 0, 64, 64, 64); k.addColorStop(0, 'rgba(170,255,214,.5)'); k.addColorStop(1, 'rgba(170,255,214,0)'); q.fillStyle = k; q.fillRect(0, 0, 128, 128); })), list = []; for (let i = 0; i < 26; i++) { const s = r() * track.length, p = side(s, (r() < 0.5 ? -1 : 1) * (EDGE + 12 + r() * 10)); if (clear(p[0], p[2]) > 8) list.push([p[0], land(p[0], p[2]) + 0.9, p[2], 9 + r() * 5, 0]); } const fogs = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false, opacity: 0.6 }), Math.max(1, list.length)); list.forEach(([x, y, z, q], i) => { o.position.set(x, y, z); o.rotation.set(0, 0, 0); o.scale.setScalar(q); o.updateMatrix(); fogs.setMatrixAt(i, o.matrix); }); fogs.count = list.length; fogs.renderOrder = 3; scene.add(fogs); }
  // bats: two wings each, in one draw
  const B = 18, bats = new THREE.InstancedMesh(mergeColored([[at(new THREE.ConeGeometry(0.5, 1.5, 3).rotateZ(Math.PI / 2).scale(1, 0.12, 1), 0.7, 0, 0), '#2a2244'], [ball(0.24, 0, 0, 0, 6, 5), '#2a2244']], false), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), B * 2), home = inner(0.5, W1 + 12); bats.frustumCulled = false; scene.add(bats); updates.push((dt, t) => { for (let i = 0; i < B; i++) { const a = t * (0.3 + (i % 5) * 0.05) + i * 2.1, q = 16 + (i % 6) * 6; for (const k of [0, 1]) { o.position.set(home[0] + Math.cos(a) * q, 24 + (i % 4) * 4 + Math.sin(t * 1.4 + i) * 2, home[2] + Math.sin(a) * q); o.rotation.set(0, -a + (k ? Math.PI : 0), Math.sin(t * 12 + i) * 0.7, 'YXZ'); o.scale.setScalar(1.3); o.updateMatrix(); bats.setMatrixAt(i * 2 + k, o.matrix); } } bats.instanceMatrix.needsUpdate = true; });
  { const j = track.jumps[0], m = track.at(j.s + j.gap / 2), water = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2).scale(44, 1, j.gap / 2 + 1.5), new THREE.MeshPhongMaterial({ color: 0x2f8f8a, emissive: 0x0f4a4c, specular: 0xd8fff0, shininess: 80 })); water.position.set(m.x, -1.6, m.z); scene.add(water); jumpGate(c, ['#3a2a66', '#b8ff8a']); }
  tools.bunting(c, [0.03, 0.75, 0.94], ['#ff8a2e', '#7a4fd8', '#a8ff7a']); void spots; void solid;
}
function ghostShape() {
  const p = [[at(new THREE.SphereGeometry(0.95, 14, 8, 0, TAU, 0, Math.PI / 2), 0, 1.1, 0), '#f2fffb'], [at(new THREE.CylinderGeometry(0.95, 1.12, 1.4, 14, 1, true), 0, 0.4, 0), '#e4fbf6']]; for (let i = 0; i < 7; i++) p.push([at(new THREE.SphereGeometry(0.34, 7, 5), Math.cos(i * TAU / 7) * 0.84, -0.32, Math.sin(i * TAU / 7) * 0.84), '#d6f5ee']);
  for (const k of [-1, 1]) p.push([at(new THREE.SphereGeometry(0.15, 8, 6).scale(1, 1.4, 0.5), k * 0.32, 1.25, 0.87), '#2a2244'], [at(new THREE.SphereGeometry(0.13, 7, 5).scale(1.2, 0.7, 0.4), k * 0.56, 0.98, 0.79), '#ffb0c8'], [at(new THREE.SphereGeometry(0.3, 8, 6).scale(1, 0.7, 0.7), k * 1.1, 0.75, 0.25), '#f2fffb']);
  p.push([at(new THREE.SphereGeometry(0.16, 8, 6).scale(1.3, 0.8, 0.4), 0, 0.92, 0.94), '#2a2244']); return mergeColored(p, false);
}

// ---------------------------------------------------------------- Coaster City
function coaster(c) {
  const { r, kit, put, scatter, scene, track, land, clear, side, box0, mid, spots, updates, pickOf, keep, solid, EDGE, tools } = c, PAINT = ['#ffd9c2', '#fff3d9', '#bfe8df', '#ffe08a', '#f7b9b0', '#cfe3f7'], TILE = ['#d8634a', '#c9553f', '#e07a55'];
  const j = track.jumps[0], onRoof = (s) => { const u = track.mod(s - j.s + 40), v = track.mod(s - j.s - j.gap); return u <= 40 || v <= 38; };
  // white lattice under the road, as under an old wooden coaster
  const span = 7.5; let prev = null, prevS = -99; under(c, span, (s, t, fits) => { if (onRoof(s)) { prev = null; return; } const A = side(s, -EDGE + 0.6), B = side(s, EDGE - 0.6); if (!fits(A) || !fits(B)) { prev = null; return; } const rod = (p, q, w, color = '#fffaf0') => { const d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]), l = d.length(), g = new THREE.BoxGeometry(w, l, w).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2); put(A[0], A[2], g, color); };
    const a0 = [A[0], -0.3, A[2]], b0 = [B[0], -0.3, B[2]], a1 = [A[0], A[1] - 0.8, A[2]], b1 = [B[0], B[1] - 0.8, B[2]]; rod(a0, a1, 0.42); rod(b0, b1, 0.42); if (Math.min(a1[1], b1[1]) > 3) { rod(a0, b1, 0.24, '#f0e4cc'); rod(b0, a1, 0.24, '#f0e4cc'); }
    if (prev && s - prevS < span + 0.1) for (const [p, q] of [[prev[0], A], [prev[1], B]]) for (let y = 4; y < Math.min(p[1], q[1]) - 1.5; y += 5) rod([p[0], y, p[2]], [q[0], y, q[2]], 0.26); prev = [A, B]; prevS = s; });
  // houses: walls with windows from one picture, roofs of tiles
  const windows = keep(painted(512, 512, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const X = x * 128, Y = y * 128; g.fillStyle = '#e9e2d6'; g.fillRect(X, Y + 118, 128, 6); g.fillStyle = '#ffffff'; g.fillRect(X + 30, Y + 18, 68, 88); g.fillStyle = r() < 0.3 ? '#ffe9a8' : '#6fa8c4'; g.fillRect(X + 37, Y + 25, 54, 74); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(X + 37, Y + 25, 54, 20); g.fillStyle = '#fff'; g.fillRect(X + 61, Y + 25, 6, 74); g.fillRect(X + 37, Y + 58, 54, 6); g.fillStyle = pickOf(['#d8634a', '#4fae6a', '#ffb347']); g.fillRect(X + 30, Y + 104, 68, 12); } })); windows.wrapS = windows.wrapT = THREE.RepeatWrapping;
  const pos = [], uv = [], cl = [], tint = new THREE.Color(), wallAt = (x0, z0, x1, z1, y0, y1, color) => { const w = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 3.4)) / 4, h = Math.max(1, Math.round((y1 - y0) / 3.6)) / 4; tint.set(color); for (const [x, y, z, u, v] of [[x0, y0, z0, 0, 0], [x1, y0, z1, w, 0], [x0, y1, z0, 0, h], [x1, y0, z1, w, 0], [x1, y1, z1, w, h], [x0, y1, z0, 0, h]]) { pos.push(x, y, z); uv.push(u, v); cl.push(tint.r, tint.g, tint.b); } };
  const done = [], house = (x, z, w, d, h, turn, i, roof = true) => { done.push([x, z, Math.max(w, d) * 0.72]); const co = Math.cos(turn), sn = Math.sin(turn), P = (a, b) => [x + a * co + b * sn, z - a * sn + b * co], q = [P(-w / 2, d / 2), P(w / 2, d / 2), P(w / 2, -d / 2), P(-w / 2, -d / 2)]; for (let k = 0; k < 4; k++) wallAt(...q[k], ...q[(k + 1) % 4], -0.4, h, PAINT[i % 6]); const a = kit(x, 0, z, turn);
    if (roof) { a(at(new THREE.CylinderGeometry(0.02, 0.72, 1, 4, 1).rotateY(Math.PI / 4).scale(w * 1.12, Math.min(w, d) * 0.42, d * 1.12), 0, h + Math.min(w, d) * 0.21, 0), TILE[i % 3]); if (i % 2) a(box(0.9, 2.4, 0.9, w * 0.24, h + 1.5, d * 0.12), '#c98f78'); } else a(box(w + 0.9, 0.7, d + 0.9, 0, h - 0.2, 0), '#fffaf0'); a(box(w + 0.5, 0.5, d + 0.5, 0, 3.4, 0), '#fffaf0'); };
  // the blocks the road drives over: lip and landing of the big jump
  for (const [from, to] of [[j.s - 40, j.s - 0.3], [j.s + j.gap + 0.3, j.s + j.gap + 38]]) { const parts = 3; for (let i = 0; i < parts; i++) { const s = lerp(from, to, (i + 0.5) / parts), t = track.at(s), l = (to - from) / parts, top = Math.min(...[-0.5, -0.2, 0.2, 0.5].flatMap((u) => [side(s + u * l * 0.96, -EDGE)[1], side(s + u * l * 0.96, EDGE)[1]])) - 0.9; house(t.x, t.z, EDGE * 2 + 3.4, l + 0.1, top, -t.dir, i + (from < j.s ? 0 : 3), false);
      for (const k of [-1, 1]) { const p = side(s, k * (EDGE + 1.1)); for (let q = -1; q <= 1; q++) { const o = [p[0] + Math.sin(t.dir) * q * 3, p[2] - Math.cos(t.dir) * q * 3]; put(o[0], o[1], ball(0.7, o[0], top + 0.9, o[1], 7, 5), pickOf(['#5fb85a', '#4fa850'])); put(o[0], o[1], box(1.2, 0.8, 1.2, o[0], top + 0.4, o[1]), '#d8634a'); } } } }
  // the fair: big wheel, tents, a merry go round
  const free = spots.filter((q) => q.r > 8), wheel = free.shift(); if (wheel) done.push([wheel.x, wheel.z, Math.min(wheel.r, 19)]);
  if (wheel) { const g = new THREE.Group(), R = clamp(wheel.r - 1, 10, 18), parts = []; for (const z of [-1, 1]) parts.push([new THREE.TorusGeometry(R, 0.26, 6, 44).translate(0, 0, z), '#d8433a'], [new THREE.TorusGeometry(R * 0.6, 0.18, 6, 36).translate(0, 0, z), '#fffaf0']); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; for (const z of [-1, 1]) parts.push([new THREE.BoxGeometry(0.2, R, 0.2).translate(0, R / 2, z).rotateZ(a), i % 2 ? '#fffaf0' : '#19b5b1']); } parts.push([new THREE.CylinderGeometry(1.2, 1.2, 3, 16).rotateX(Math.PI / 2), '#ffd23f']); const rim = new THREE.Mesh(mergeColored(parts, false), solid); g.add(rim); g.position.set(wheel.x, R + 3.4, wheel.z); g.rotation.y = 0.5; scene.add(g);
    const pod = new THREE.InstancedMesh(mergeColored([[at(roundedBox(2, 1.1, 1.7, 0.3, 2), 0, -1.5, 0), '#ffffff'], [at(new THREE.SphereGeometry(1.25, 10, 5, 0, TAU, 0, Math.PI / 2).scale(1, 0.6, 1), 0, -0.2, 0), '#ffffff'], [box(0.1, 1.2, 0.1, 0.8, -0.7, 0), '#8a8f9c'], [box(0.1, 1.2, 0.1, -0.8, -0.7, 0), '#8a8f9c']], false), new THREE.MeshLambertMaterial({ vertexColors: true }), 12), o = new THREE.Object3D(); for (let i = 0; i < 12; i++) pod.setColorAt(i, tint.set(['#d8433a', '#ffd23f', '#19b5b1', '#f27ab0'][i % 4])); pod.frustumCulled = false; g.add(pod);
    updates.push((dt, t) => { rim.rotation.z = t * 0.14; for (let i = 0; i < 12; i++) { const a = t * 0.14 + i / 12 * TAU; o.position.set(-Math.sin(a) * R, Math.cos(a) * R, 0); o.updateMatrix(); pod.setMatrixAt(i, o.matrix); } pod.instanceMatrix.needsUpdate = true; }); const a = kit(wheel.x, 0, wheel.z, 0.5); for (const k of [-1, 1]) for (const q of [-1, 1]) a(at(new THREE.CylinderGeometry(0.34, 0.46, R + 4.6, 8), q * 3.6, (R + 3.4) / 2, k * 2.1, 0, 0, q * 0.36), '#fffaf0'); }
  const tent = (x, z, q, i) => { const y = land(x, z), a = kit(x, y, z, i), n = 12, A = ['#d8433a', '#19b5b1', '#ffb020', '#7a5fd0'][i % 4]; for (let k = 0; k < n; k++) { a(at(new THREE.CylinderGeometry(q, q * 1.04, q * 0.62, 2, 1, true, k * TAU / n, TAU / n), 0, q * 0.31, 0), k % 2 ? '#fffaf0' : A); a(at(new THREE.CylinderGeometry(q * 0.05, q * 1.16, q * 0.8, 2, 1, true, k * TAU / n, TAU / n), 0, q * 1.02, 0), k % 2 ? '#fffaf0' : A); } a(cyl(0.08, 0.08, 2.2, 0, q * 1.4 + 1, 0, 5), '#ffffff'); a(at(new THREE.CylinderGeometry(0.02, 0.6, 1.4, 3).rotateZ(-Math.PI / 2), 0.8, q * 1.4 + 1.7, 0), '#ffd23f'); done.push([x, z, q * 1.2]); };
  free.slice(0, 9).forEach((q, i) => tent(q.x, q.z, clamp(q.r * 0.5, 3.4, 7.5), i));
  // a toy coaster with its own train that loops over the fair
  { const R = Math.max(box0[1] - box0[0], box0[3] - box0[2]) / 2 + 34, pts = Array.from({ length: 26 }, (_, i) => { const a = i / 26 * TAU; return new THREE.Vector3(mid[0] + Math.cos(a) * R, 14 + 11 * Math.sin(a * 5) + 5 * Math.sin(a * 2 + 1), mid[1] + Math.sin(a) * R); }), way = new THREE.CatmullRomCurve3(pts, true), rail = new THREE.Mesh(new THREE.TubeGeometry(way, 260, 0.42, 5, true), new THREE.MeshLambertMaterial({ color: 0xd8433a })); scene.add(rail); for (let i = 0; i < 52; i++) { const p = way.getPointAt(i / 52); put(p.x, p.z, cyl(0.26, 0.36, p.y + 1, p.x, (p.y - 1) / 2, p.z, 6), '#fffaf0', solid, false); }
    const cars = new THREE.InstancedMesh(mergeColored([[at(roundedBox(1.7, 1.1, 2.9, 0.3, 2), 0, 1, 0), '#ffffff'], [ball(0.34, -0.36, 1.9, 0.1, 7, 5), '#f0c08d'], [ball(0.34, 0.36, 1.9, 0.1, 7, 5), '#b97a4b']], false), new THREE.MeshLambertMaterial({ vertexColors: true }), 7), o = new THREE.Object3D(), a = new THREE.Vector3(), b = new THREE.Vector3(); for (let i = 0; i < 7; i++) cars.setColorAt(i, tint.set(i ? ['#ffd23f', '#19b5b1'][i % 2] : '#d8433a')); cars.frustumCulled = false; scene.add(cars); updates.push((dt, t) => { for (let i = 0; i < 7; i++) { const u = (t * 0.022 + 1 - i * 3.4 / 1000) % 1; way.getPointAt(u, a); way.getPointAt((u + 0.004) % 1, b); o.position.copy(a); o.lookAt(b); o.updateMatrix(); cars.setMatrixAt(i, o.matrix); } cars.instanceMatrix.needsUpdate = true; }); }
  // streets of houses beside the low road, then more behind
  for (let s = 40; s < track.length - 30; s += 8) for (const k of [-1, 1]) { const w = 7 + r() * 4, o = side(s, k * (EDGE + 3.6 + w / 2)), rad = w * 0.72; if (clear(o[0], o[2]) < w / 2 + 1.6 || done.some((q) => Math.hypot(q[0] - o[0], q[1] - o[2]) < q[2] + rad)) continue; house(o[0], o[2], w, w, 6 + r() * 7, -track.at(s).dir, Math.floor(r() * 6)); }
  for (let i = 0; i < 900 && done.length < 120; i++) { const x = lerp(box0[0] - 62, box0[1] + 62, r()), z = lerp(box0[2] - 62, box0[3] + 62, r()), w = 8 + r() * 6; if (clear(x, z) < w * 0.72 + 2 || done.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2] + w * 0.8)) continue; house(x, z, w, w * (0.8 + r() * 0.5), 6 + r() * 9, Math.round(r() * 3) * Math.PI / 2 + 0.1, Math.floor(r() * 6)); }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: windows, vertexColors: true, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; scene.add(m); }
  scatter(TREES.round(), tools.tinted(tools.sow(c, 110, 2.4, 60, [4, 7], { near: 30, avoid: done.map(([x, z, q]) => ({ x, z, r: q })) }), r, [0xffffff, 0xf4ffd8, 0xffd9e6]), { stretch: 0.3 });
  tools.balloons(c, 6, 46, 70); tools.bunting(c, [0.04, 0.45, 0.72, 0.95], ['#d8433a', '#ffd23f', '#19b5b1', '#fffaf0', '#f27ab0']); jumpGate(c, ['#d8433a', '#fff3c9']);
}

// ---------------------------------------------------------------- what moves on the road
const SHAPES = {
  // a small round robot on one wheel, with a smile
  robot: () => mergeColored([[ball(1.05, 0, 1.75, 0, 18, 12), '#f7f9ff'], [at(new THREE.CylinderGeometry(0.62, 0.62, 0.7, 16).rotateZ(Math.PI / 2), 0, 0.6, 0), '#3c4668'], [at(new THREE.SphereGeometry(0.86, 14, 8, 0, TAU, 0, 1).rotateX(1.45), 0, 1.85, 0.3), '#1c2a56'], [ball(0.17, -0.3, 2, 1.1, 8, 6), '#59dcff'], [ball(0.17, 0.3, 2, 1.1, 8, 6), '#59dcff'], [at(new THREE.TorusGeometry(0.22, 0.05, 5, 10, Math.PI).rotateZ(Math.PI), 0, 1.72, 1.14), '#59dcff'], [cyl(0.05, 0.05, 0.8, 0, 3, 0, 5), '#aab6d8'], [ball(0.2, 0, 3.45, 0, 8, 6), '#ff8a3c'], [ball(0.28, -1.15, 1.6, 0.1, 8, 6), '#ff8a3c'], [ball(0.28, 1.15, 1.6, 0.1, 8, 6), '#ff8a3c']], false),
  ghost: () => ghostShape().translate(0, 0.75, 0),
  // a glowing lump of rock
  rock: () => mergeColored([[new THREE.IcosahedronGeometry(1.4, 1), '#4a3a40'], ...[[1, 0.2, 0.3], [-0.6, 0.9, 0.4], [0.2, -0.8, 0.9], [-0.7, -0.4, -0.9], [0.5, 0.7, -0.9], [0, 0.3, 1.1]].map(([x, y, z]) => { const v = new THREE.Vector3(x, y, z).normalize(); return [new THREE.IcosahedronGeometry(0.42, 0).translate(v.x * 1.12, v.y * 1.12, v.z * 1.12), '#ff8a2e']; })], false),
  // a tea cup from the fair, turning on its saucer
  cup: () => mergeColored([[cyl(1.55, 1.3, 0.2, 0, 0.2, 0, 22), '#fffaf0'], [at(new THREE.CylinderGeometry(1.25, 0.8, 1.3, 20, 1), 0, 0.95, 0), '#d8433a'], [at(new THREE.TorusGeometry(1.24, 0.1, 6, 22).rotateX(Math.PI / 2), 0, 1.6, 0), '#ffd23f'], [at(new THREE.TorusGeometry(0.42, 0.12, 6, 12), 1.35, 1, 0), '#ffd23f'], ...[0, 1, 2, 3, 4].map((i) => [ball(0.17, Math.cos(i * TAU / 5) * 1.08, 1, Math.sin(i * TAU / 5) * 1.08, 7, 5), '#fffaf0']), [ball(0.34, 0, 1.95, -0.3, 8, 6), '#f0c08d'], [at(new THREE.CylinderGeometry(0.28, 0.4, 0.6, 8), 0, 1.5, -0.3), '#19b5b1']], false),
  // the weight of the pendulum: a sleepy golden moon on a chain; the point it hangs from is 0, 0, 0
  swing() { const L = SWING.rope, p = [[at(new THREE.CylinderGeometry(SWING.size, SWING.size, 0.55, 28).rotateX(Math.PI / 2), 0, -L, 0), '#ffcf4a'], [at(new THREE.TorusGeometry(SWING.size, 0.16, 7, 28), 0, -L, 0), '#e09a2a']]; for (const d of [-1, 1]) p.push([at(new THREE.TorusGeometry(0.2, 0.055, 5, 9, Math.PI).rotateZ(Math.PI), -0.42, -L + 0.22, d * 0.3), '#5a3a1a'], [at(new THREE.TorusGeometry(0.2, 0.055, 5, 9, Math.PI).rotateZ(Math.PI), 0.42, -L + 0.22, d * 0.3), '#5a3a1a'], [at(new THREE.TorusGeometry(0.42, 0.07, 5, 12, Math.PI).rotateZ(Math.PI), 0, -L - 0.18, d * 0.3), '#5a3a1a'], [at(new THREE.CircleGeometry(0.17, 10).rotateY(d < 0 ? Math.PI : 0), -0.76, -L - 0.12, d * 0.29), '#ff9a6a'], [at(new THREE.CircleGeometry(0.17, 10).rotateY(d < 0 ? Math.PI : 0), 0.76, -L - 0.12, d * 0.29), '#ff9a6a']);
    for (let i = 0; i < 14; i++) p.push([new THREE.TorusGeometry(0.26, 0.075, 5, 9).scale(0.7, 1, 1).rotateY(i % 2 ? Math.PI / 2 : 0).translate(0, -0.2 - i * (L - SWING.size - 0.2) / 13.6, 0), '#c9cde0']); return mergeColored(p, false); },
};
/** Everything that moves across the road of the new tracks, placed by the race time alone, so every screen shows the same. splash(p): a rock landed there. */
export function movingThings(scene, track, paint, { splash }) {
  const lit = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x333333 }), shapes = new Map(), shape = (kind) => { if (!shapes.has(kind)) shapes.set(kind, SHAPES[kind]()); return shapes.get(kind); };
  const slides = track.blocks.map((h) => { const m = new THREE.Mesh(shape(h.kind), lit); m.castShadow = false; scene.add(m); return { h, m, t: track.at(h.s) }; }), F = track.falls, o = new THREE.Object3D(), tint = new THREE.Color(), was = F.map(() => null);
  const mark = F.length && new THREE.InstancedMesh(mergeColored([[new THREE.RingGeometry(0.86, 1, 30).rotateX(-Math.PI / 2), '#ffffff'], [new THREE.RingGeometry(0, 0.8, 24).rotateX(-Math.PI / 2), '#6a6a6a']], false), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }), F.length), rocks = F.length && new THREE.InstancedMesh(shape('rock'), lit, F.length);
  if (F.length) { mark.frustumCulled = rocks.frustumCulled = false; mark.renderOrder = 2; F.forEach((_, i) => mark.setColorAt(i, tint.set('#ff5a2a'))); scene.add(mark, rocks); }
  const UP = new THREE.Vector3(0, 1, 0), N = new THREE.Vector3(), put = (mesh, i) => { o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); };
  return { move(time) {
    for (const { h, m, t } of slides) {
      const off = hazardOff(track, h, time);
      if (h.kind === 'swing') { m.position.set(t.x, t.y + SWING.high, t.z); m.rotation.set(0, -t.dir, swingAngle(h, time), 'YXZ'); continue; }
      const p = track.spot(h.s, off), way = Math.cos(time * 0.9 + h.phase); m.position.set(p.x, p.y, p.z);
      if (h.kind === 'rock') { m.position.y += 1.35; m.rotation.set(0, -t.dir, -off / 1.35, 'YXZ'); } else if (h.kind === 'cup') m.rotation.set(0, time * 2.2, 0); else { m.position.y += h.kind === 'ghost' ? Math.sin(time * 2 + h.phase) * 0.2 : 0; m.rotation.set(0, -t.dir + way * 0.5 * (h.phase ? -1 : 1), way * -0.12, 'YXZ'); }
    }
    if (!F.length) return;
    F.forEach((h, i) => {
      const f = fallAt(track, h, time), p = track.spot(h.s, f.off), t = track.at(h.s), warn = f.left > 0;
      if (was[i] !== null && was[i] > 0 && f.left <= 0 && f.left > -0.5) splash({ x: p.x, y: p.y + 0.6, z: p.z }); was[i] = f.left;
      N.set(-Math.cos(t.dir) * Math.sin(t.bank) * -1, Math.cos(t.bank), Math.sin(t.dir) * Math.sin(t.bank)); o.quaternion.setFromUnitVectors(UP, N); o.position.set(p.x, p.y + 0.12, p.z); const beat = 1 + Math.sin(time * 14) * 0.05; o.scale.setScalar(warn ? lerp(2.6, 4.4, clamp(f.left / WARN, 0, 1)) * beat : 0.0001); put(mark, i);
      const fall = clamp(1 - f.left / 0.9, 0, 1); o.position.set(p.x, p.y + 1.1 + (1 - fall * fall) * 46, p.z); o.rotation.set(time * 5 + i, i, time * 3); o.scale.setScalar(warn && f.left < 0.9 ? 1.05 : 0.0001); put(rocks, i);
    }); mark.instanceMatrix.needsUpdate = rocks.instanceMatrix.needsUpdate = true;
  } };
}
