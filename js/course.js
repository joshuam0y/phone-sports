// Course data and terrain queries. Pure: no DOM, no dependencies.
// Water, bunkers and greens are axis-aligned ellipses: {x, z, rx, rz} (centre and radii, metres).
// Extra fields beyond the contract: green, path (fairway centreline), width (fairway half-width),
// and water[].level (surface height).

const TEE_HALF = 3;

function smooth(a, b, v) {
  const t = v <= a ? 0 : v >= b ? 1 : (v - a) / (b - a);
  return t * t * (3 - 2 * t);
}

// Squared normalised distance: < 1 is inside the ellipse.
function ell2(e, x, z) {
  const dx = (x - e.x) / e.rx, dz = (z - e.z) / e.rz;
  return dx * dx + dz * dz;
}

/** Squared distance from (x,z) to the fairway centreline. */
function pathDist2(path, x, z) {
  let best = Infinity;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const ux = b.x - a.x, uz = b.z - a.z;
    const wx = x - a.x, wz = z - a.z;
    let t = (wx * ux + wz * uz) / (ux * ux + uz * uz);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dx = wx - t * ux, dz = wz - t * uz;
    const d = dx * dx + dz * dz;
    if (d < best) best = d;
  }
  return best;
}

/** The nearest point on the centreline of a path. */
export function onPath(path, x, z) {
  let best = Infinity, at = path[0];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], ux = path[i].x - a.x, uz = path[i].z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * ux + (z - a.z) * uz) / (ux * ux + uz * uz)));
    const p = { x: a.x + t * ux, z: a.z + t * uz }, d = Math.hypot(x - p.x, z - p.z);
    if (d < best) { best = d; at = p; }
  }
  return at;
}

/** Holes in the sea: metres past the edge of the land. Below 0 is land, up to sea.face is the cliff. */
export function offshore(hole, x, z) {
  const { strips = [], islands = [], wobble = 0 } = hole.sea;
  let d = Infinity;
  for (const s of strips) d = Math.min(d, Math.sqrt(pathDist2(s.path, x, z)) - s.width);
  for (const i of islands) d = Math.min(d, (Math.sqrt(ell2(i, x, z)) - 1) * Math.min(i.rx, i.rz));
  return d + wobble * (Math.sin(z * 0.11 + x * 0.05) + 0.6 * Math.sin(x * 0.17 - z * 0.07));
}

export function surfaceAt(hole, x, z) {
  if (hole.mini) return pathDist2(hole.path, x, z) < hole.width * hole.width ? 'green' : 'rough';
  if (hole.sea && offshore(hole, x, z) > hole.sea.face) return 'water';
  const b = hole.bounds;
  if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) return 'out';
  for (let i = 0; i < hole.water.length; i++) if (ell2(hole.water[i], x, z) < 1) return 'water';
  if (ell2(hole.green, x, z) < 1) return 'green';
  for (let i = 0; i < hole.bunkers.length; i++) if (ell2(hole.bunkers[i], x, z) < 1) return 'bunker';
  if (Math.abs(x - hole.tee.x) < TEE_HALF && Math.abs(z - hole.tee.z) < TEE_HALF) return 'tee';
  return pathDist2(hole.path, x, z) < hole.width * hole.width ? 'fairway' : 'rough';
}

export function heightAt(hole, x, z) {
  // Rolling hills, faded out around the tee.
  let h = 0;
  if (hole.mini) {
    for (const b of hole.bumps) { const d = ell2(b, x, z); if (d < 1) h += b.h * (1 - d) * (1 - d); }
    return h;
  }
  if (hole.hills) {
    const tx = x - hole.tee.x, tz = z - hole.tee.z;
    h = hole.hills * smooth(6, 40, Math.sqrt(tx * tx + tz * tz)) *
      (Math.sin(x * 0.034 + hole.seed) + Math.sin(z * 0.027 + hole.seed * 2) +
        0.5 * Math.sin((x + z) * 0.05));
  }
  // A raised tee: the ground falls away toward the fairway.
  if (hole.lift) h += hole.lift.h * (1 - smooth(hole.lift.from, hole.lift.to, Math.hypot(x - hole.tee.x, z - hole.tee.z)));
  // Greens sit on a level pad with a barely visible tilt toward the tee.
  const g = hole.green, gd = ell2(g, x, z);
  if (gd < 4) {
    const pad = g.y + (g.tilt || 0) * (g.z - z);
    h = pad + (h - pad) * smooth(1.1, 2, Math.sqrt(gd));
  }
  for (let i = 0; i < hole.bunkers.length; i++) {
    const d = ell2(hole.bunkers[i], x, z);
    if (d < 1) h -= 0.6 * (1 - d) * (1 - d);
  }
  for (let i = 0; i < hole.water.length; i++) {
    const w = hole.water[i], d = ell2(w, x, z);
    if (d < 1) return w.level;
    if (d < 2.56) h = w.level + (h - w.level) * smooth(1, 1.6, Math.sqrt(d));
  }
  if (hole.sea) {
    const d = offshore(hole, x, z), { level, face } = hole.sea;
    if (d > 0) h = d >= face ? level : h + (level - h) * smooth(0, face, d);
  }
  return h;
}

// Deterministic tree scatter in the rough, clear of play areas.
function plant(hole, count) {
  let s = hole.seed * 7919;
  const rnd = () => (s = (s * 16807 + 11) % 2147483647) / 2147483647;
  const b = hole.bounds, trees = [];
  for (let tries = 0; trees.length < count && tries < 4000; tries++) {
    const x = b.minX + 3 + rnd() * (b.maxX - b.minX - 6);
    const z = b.minZ + 3 + rnd() * (b.maxZ - b.minZ - 6);
    const h = 6 + rnd() * 5;
    if (hole.sea && (offshore(hole, x, z) > -3 || pathDist2([hole.path.at(-1), hole.cup], x, z) < 240)) continue;
    const clear = hole.width + (hole.mini ? 3 : 6);
    if (pathDist2(hole.path, x, z) < clear * clear) continue;
    if (Math.hypot(x - hole.tee.x, z - hole.tee.z) < 12) continue;
    if (hole.path[0].z < -35 && pathDist2([hole.tee, hole.path[0]], x, z) < 100) continue; // nothing in the way of a tee shot
    if (ell2(hole.green, x, z) < 3.5) continue;
    if (hole.water.some((w) => ell2(w, x, z) < 1.5)) continue;
    if (hole.bunkers.some((w) => ell2(w, x, z) < 3)) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 7)) continue;
    trees.push({ x: +x.toFixed(1), z: +z.toFixed(1), h: +h.toFixed(1) });
  }
  hole.trees = trees;
  return hole;
}

export const HOLES = [
  plant({
    name: 'Sunny Start', par: 3, seed: 1, hills: 0.5,
    tee: { x: 0, z: 0 }, cup: { x: 3, z: -130 },
    bounds: { minX: -55, maxX: 55, minZ: -215, maxZ: 18 },
    path: [{ x: 0, z: -25 }, { x: 0, z: -125 }], width: 16,
    green: { x: 0, z: -130, rx: 15, rz: 13, y: 0.6, tilt: 0.006 },
    water: [],
    bunkers: [{ x: -22, z: -119, rx: 6, rz: 5 }],
  }, 30),
  plant({
    name: 'The Bend', par: 4, seed: 2, hills: 0.8,
    tee: { x: 0, z: 0 }, cup: { x: 42, z: -299 },
    bounds: { minX: -60, maxX: 95, minZ: -340, maxZ: 18 },
    path: [{ x: 0, z: -30 }, { x: 0, z: -190 }, { x: 14, z: -230 }, { x: 45, z: -295 }], width: 18,
    green: { x: 45, z: -297, rx: 14, rz: 13, y: 0.8, tilt: 0.008 },
    water: [],
    bunkers: [
      { x: -24, z: -214, rx: 7, rz: 10 },
      { x: 35, z: -205, rx: 6, rz: 8 },
      { x: 24, z: -287, rx: 5, rz: 6 },
      { x: 65, z: -286, rx: 5, rz: 5 },
    ],
  }, 48),
  plant({
    name: 'Splash Landing', par: 5, seed: 14, hills: 0.8,
    tee: { x: 0, z: 0 }, cup: { x: -17, z: -402 },
    bounds: { minX: -70, maxX: 65, minZ: -445, maxZ: 18 },
    path: [{ x: 0, z: -30 }, { x: 0, z: -235 }, { x: -18, z: -320 }, { x: -15, z: -395 }], width: 18,
    green: { x: -15, z: -400, rx: 14, rz: 13, y: 0.9, tilt: 0.008 },
    water: [
      { x: 0, z: -284, rx: 44, rz: 17, level: -1.6 },
      { x: 23, z: -385, rx: 12, rz: 17, level: -1 },
    ],
    bunkers: [{ x: -37, z: -390, rx: 6, rz: 6 }, { x: 25, z: -205, rx: 6, rz: 9 }],
  }, 50),
];

// The adventure course. mini: a lane with walls, putter only. sea: land surrounded by water.
// wind: slowest and fastest wind in m/s. drop: where a ball is placed after a second splash.
const ADVENTURE = [
  plant({
    name: 'Windmill Lane', par: 3, seed: 5, hills: 0, mini: true, wind: [0, 2],
    tee: { x: 0, z: 0 }, cup: { x: 11, z: -19.5 },
    bounds: { minX: -26, maxX: 36, minZ: -44, maxZ: 22 },
    path: [{ x: 0, z: 1 }, { x: 0, z: -19 }, { x: 11.5, z: -19.5 }], width: 2,
    green: { x: 11, z: -19.5, rx: 2, rz: 2, y: 0, tilt: 0 },
    water: [], bunkers: [],
    mill: true, posts: [{ x: -1.55, z: -10, r: 0.5 }, { x: 1.55, z: -10, r: 0.5 }], // the legs of the windmill
    bumps: [{ x: 5.8, z: -19.3, rx: 2.4, rz: 5, h: 0.16 }],
  }, 26),
  plant({
    name: 'Windy Cliffs', par: 4, seed: 9, hills: 0.6, wind: [4, 7],
    tee: { x: 0, z: 0 }, cup: { x: 53, z: -346 },
    bounds: { minX: -75, maxX: 125, minZ: -410, maxZ: 45 },
    path: [{ x: 0, z: -25 }, { x: 0, z: -150 }, { x: 26, z: -245 }], width: 19,
    green: { x: 55, z: -345, rx: 16, rz: 15, y: 1, tilt: 0.006 },
    water: [], bunkers: [{ x: -21, z: -196, rx: 6, rz: 8 }, { x: 77, z: -340, rx: 4.5, rz: 6 }],
    sea: { level: -15, face: 7, wobble: 2.2, strips: [{ path: [{ x: 0, z: 14 }, { x: 0, z: -150 }, { x: 26, z: -248 }], width: 34 }], islands: [{ x: 56, z: -346, rx: 37, rz: 33 }] },
  }, 24),
  plant({
    name: 'Island Green', par: 3, seed: 4, hills: 0, wind: [0, 3],
    tee: { x: 0, z: 0 }, cup: { x: 3, z: -89 },
    bounds: { minX: -70, maxX: 70, minZ: -150, maxZ: 40 },
    path: [{ x: 0, z: -4 }, { x: 0, z: -9 }], width: 7,
    green: { x: 0, z: -86, rx: 15, rz: 16, y: 0.5, tilt: 0.004 },
    water: [], bunkers: [], drop: { x: -4, z: -76 },
    sea: { level: -1.3, face: 2, wobble: 0.35, strips: [], islands: [{ x: 0, z: 2, rx: 24, rz: 17 }, { x: 0, z: -86, rx: 20, rz: 21 }] },
  }, 5),
];

// lift: a raised tee, h metres up, coming down between `from` and `to` metres away.
const CANYON = [
  plant({
    name: 'Mesa Drop', par: 3, seed: 21, hills: 0.5, wind: [0, 3], lift: { h: 9, from: 7, to: 60 },
    tee: { x: 0, z: 0 }, cup: { x: -4, z: -141 },
    bounds: { minX: -60, maxX: 60, minZ: -205, maxZ: 20 },
    path: [{ x: 0, z: -70 }, { x: -2, z: -132 }], width: 14,
    green: { x: -2, z: -140, rx: 15, rz: 13, y: 0.7, tilt: 0.006 },
    water: [{ x: 23, z: -116, rx: 11, rz: 9, level: -0.9 }], bunkers: [{ x: -26, z: -128, rx: 7, rz: 6 }],
  }, 22),
  plant({
    name: 'Canyon Leap', par: 4, seed: 23, hills: 0.6, wind: [1, 5],
    tee: { x: 0, z: 0 }, cup: { x: -22, z: -300 },
    bounds: { minX: -85, maxX: 70, minZ: -365, maxZ: 40 },
    path: [{ x: 0, z: -25 }, { x: 0, z: -158 }, { x: -8, z: -190 }], width: 19,
    green: { x: -20, z: -298, rx: 17, rz: 15, y: 1, tilt: 0.006 },
    water: [], bunkers: [{ x: 21, z: -176, rx: 6, rz: 8 }, { x: -46, z: -296, rx: 6, rz: 7 }],
    sea: { level: -24, face: 6, wobble: 2.6, strips: [{ path: [{ x: 0, z: 14 }, { x: 0, z: -158 }, { x: -8, z: -192 }], width: 36 }], islands: [{ x: -20, z: -300, rx: 42, rz: 36 }] },
  }, 18),
  plant({
    name: 'Rattlesnake Bend', par: 4, seed: 27, hills: 1, wind: [0, 4],
    tee: { x: 0, z: 0 }, cup: { x: -47, z: -292 },
    bounds: { minX: -110, maxX: 60, minZ: -350, maxZ: 18 },
    path: [{ x: 0, z: -30 }, { x: 4, z: -165 }, { x: -14, z: -222 }, { x: -44, z: -284 }], width: 18,
    green: { x: -45, z: -290, rx: 15, rz: 14, y: 0.9, tilt: 0.007 },
    water: [{ x: -52, z: -238, rx: 13, rz: 11, level: -1.2 }],
    bunkers: [{ x: -26, z: -170, rx: 9, rz: 14 }, { x: 28, z: -205, rx: 7, rz: 12 }, { x: -22, z: -291, rx: 5, rz: 7 }],
  }, 34),
];

const SNOW = [
  plant({
    name: 'First Snow', par: 3, seed: 31, hills: 0.6, wind: [0, 3],
    tee: { x: 0, z: 0 }, cup: { x: 4, z: -118 },
    bounds: { minX: -55, maxX: 55, minZ: -185, maxZ: 18 },
    path: [{ x: 0, z: -40 }, { x: 0, z: -112 }], width: 14,
    green: { x: 2, z: -118, rx: 15, rz: 13, y: 0.6, tilt: 0.006 },
    water: [{ x: -24, z: -96, rx: 12, rz: 15, level: -0.9 }], bunkers: [{ x: 26, z: -112, rx: 6, rz: 6 }],
  }, 34),
  plant({
    name: 'Ski Run', par: 4, seed: 33, hills: 0.7, wind: [0, 4], lift: { h: 16, from: 8, to: 150 },
    tee: { x: 0, z: 0 }, cup: { x: 28, z: -318 },
    bounds: { minX: -65, maxX: 85, minZ: -375, maxZ: 18 },
    path: [{ x: 0, z: -35 }, { x: 0, z: -200 }, { x: 28, z: -308 }], width: 20,
    green: { x: 27, z: -316, rx: 15, rz: 14, y: 0.8, tilt: 0.007 },
    water: [], bunkers: [{ x: -26, z: -212, rx: 7, rz: 11 }, { x: 35, z: -226, rx: 7, rz: 9 }, { x: 5, z: -312, rx: 5, rz: 6 }],
  }, 46),
  plant({
    name: 'Frozen Lake', par: 4, seed: 37, hills: 0.6, wind: [1, 4],
    tee: { x: 0, z: 0 }, cup: { x: -9, z: -292 },
    bounds: { minX: -75, maxX: 75, minZ: -350, maxZ: 18 },
    path: [{ x: 0, z: -30 }, { x: 0, z: -190 }], width: 19,
    green: { x: -7, z: -291, rx: 16, rz: 14, y: 0.9, tilt: 0.006 },
    water: [{ x: 4, z: -240, rx: 46, rz: 24, level: -1.3 }], bunkers: [{ x: 19, z: -296, rx: 6, rz: 7 }],
  }, 40),
];

const NIGHT = [
  plant({
    name: 'Glow Lane', par: 3, seed: 41, hills: 0.3, wind: [0, 2],
    tee: { x: 0, z: 0 }, cup: { x: -3, z: -108 },
    bounds: { minX: -50, maxX: 50, minZ: -170, maxZ: 18 },
    path: [{ x: 0, z: -22 }, { x: 0, z: -102 }], width: 13,
    green: { x: 0, z: -108, rx: 16, rz: 14, y: 0.5, tilt: 0.005 },
    water: [{ x: 26, z: -92, rx: 11, rz: 18, level: -0.9 }], bunkers: [{ x: -24, z: -99, rx: 5, rz: 6 }],
  }, 26),
  plant({
    name: 'Zigzag Bay', par: 4, seed: 43, hills: 0.2, wind: [0, 4],
    tee: { x: 0, z: 0 }, cup: { x: 50, z: -278 },
    bounds: { minX: -70, maxX: 115, minZ: -340, maxZ: 40 },
    path: [{ x: 0, z: -20 }, { x: 0, z: -176 }], width: 18,
    green: { x: 48, z: -277, rx: 17, rz: 16, y: 0.6, tilt: 0.005 },
    water: [], bunkers: [{ x: -19, z: -168, rx: 6, rz: 8 }], drop: { x: 46, z: -268 },
    sea: { level: -2, face: 2.2, wobble: 1.2, strips: [{ path: [{ x: 0, z: 10 }, { x: 0, z: -180 }], width: 30 }], islands: [{ x: 48, z: -278, rx: 34, rz: 32 }] },
  }, 14),
  plant({
    name: 'Moonlight Mile', par: 5, seed: 47, hills: 0.5, wind: [0, 3],
    tee: { x: 0, z: 0 }, cup: { x: 21, z: -398 },
    bounds: { minX: -75, maxX: 85, minZ: -455, maxZ: 18 },
    path: [{ x: 0, z: -30 }, { x: -6, z: -190 }, { x: 18, z: -300 }, { x: 20, z: -390 }], width: 19,
    green: { x: 20, z: -396, rx: 16, rz: 14, y: 0.8, tilt: 0.006 },
    water: [{ x: -34, z: -285, rx: 22, rz: 34, level: -1.2 }, { x: 52, z: -372, rx: 14, rz: 22, level: -1 }],
    bunkers: [{ x: 24, z: -188, rx: 7, rz: 11 }, { x: -8, z: -388, rx: 6, rz: 7 }],
  }, 44),
];

// Flamingo Keys: pink sand islands in a shallow sea. Hop from one to the next, or be brave and fly over one.
const KEYS = [
  plant({
    name: 'Pink Sands', par: 3, seed: 103, hills: 0.2, wind: [0, 3],
    tee: { x: 0, z: 0 }, cup: { x: -3, z: -116 },
    bounds: { minX: -75, maxX: 75, minZ: -185, maxZ: 45 },
    path: [{ x: 0, z: -4 }, { x: 0, z: -9 }], width: 7,
    green: { x: -2, z: -115, rx: 17, rz: 15, y: 0.6, tilt: 0.005 },
    water: [], bunkers: [{ x: 21, z: -110, rx: 4.5, rz: 6 }], drop: { x: -2, z: -106 },
    sea: { level: -1.3, face: 2.2, wobble: 0.6, strips: [], islands: [{ x: 0, z: 4, rx: 27, rz: 21 }, { x: 19, z: -62, rx: 14, rz: 11 }, { x: 0, z: -116, rx: 35, rz: 28 }] },
  }, 12),
  plant({
    name: 'Island Hop', par: 4, seed: 107, hills: 0.3, wind: [0, 4],
    tee: { x: 0, z: 0 }, cup: { x: 27, z: -288 },
    bounds: { minX: -85, maxX: 95, minZ: -355, maxZ: 45 },
    path: [{ x: 0, z: -128 }, { x: -2, z: -196 }], width: 20,
    green: { x: 26, z: -287, rx: 17, rz: 16, y: 0.7, tilt: 0.005 },
    water: [], bunkers: [{ x: -23, z: -172, rx: 5, rz: 9 }, { x: 4, z: -284, rx: 4, rz: 6 }], drop: { x: 25, z: -278 },
    sea: { level: -1.4, face: 2.2, wobble: 0.8, strips: [], islands: [{ x: 0, z: 4, rx: 27, rz: 21 }, { x: -1, z: -162, rx: 38, rz: 54 }, { x: 24, z: -288, rx: 36, rz: 33 }] },
  }, 18),
  plant({
    name: 'Turtle Bay', par: 5, seed: 109, hills: 0.4, wind: [0, 4],
    tee: { x: 0, z: 0 }, cup: { x: 2, z: -396 },
    bounds: { minX: -125, maxX: 75, minZ: -460, maxZ: 45 },
    path: [{ x: 0, z: -25 }, { x: 0, z: -175 }, { x: -52, z: -245 }, { x: -50, z: -318 }, { x: -4, z: -388 }], width: 18,
    green: { x: 0, z: -394, rx: 17, rz: 15, y: 0.8, tilt: 0.006 },
    water: [], bunkers: [{ x: 21, z: -172, rx: 5, rz: 9 }, { x: -25, z: -392, rx: 5, rz: 6 }], drop: { x: 0, z: -385 },
    sea: { level: -1.4, face: 2.2, wobble: 0.9, strips: [{ path: [{ x: 0, z: 10 }, { x: 0, z: -177 }, { x: -52, z: -245 }, { x: -50, z: -318 }, { x: -6, z: -385 }], width: 32 }], islands: [{ x: 0, z: -396, rx: 38, rz: 32 }] },
  }, 20),
];

// Ocean Drive: off the roof of a hotel, down to the beach. Wide sand on both sides, swimming pools on the way.
const OCEAN = [
  plant({
    name: 'Rooftop Tee', par: 3, seed: 113, hills: 0.3, wind: [0, 3], lift: { h: 14, from: 7, to: 78 },
    tee: { x: 0, z: 0 }, cup: { x: 4, z: -148 },
    bounds: { minX: -65, maxX: 65, minZ: -215, maxZ: 18 },
    path: [{ x: 0, z: -84 }, { x: 2, z: -140 }], width: 15,
    green: { x: 2, z: -147, rx: 17, rz: 15, y: 0.6, tilt: 0.005 },
    water: [{ x: -27, z: -108, rx: 9, rz: 13, level: -0.7 }], bunkers: [{ x: 31, z: -134, rx: 10, rz: 24 }, { x: -29, z: -150, rx: 9, rz: 14 }],
  }, 26),
  plant({
    name: 'Beach Boulevard', par: 4, seed: 127, hills: 0.4, wind: [0, 4],
    tee: { x: 0, z: 0 }, cup: { x: -3, z: -306 },
    bounds: { minX: -70, maxX: 70, minZ: -370, maxZ: 18 },
    path: [{ x: 0, z: -28 }, { x: 0, z: -298 }], width: 19,
    green: { x: -2, z: -305, rx: 17, rz: 15, y: 0.7, tilt: 0.006 },
    water: [], bunkers: [{ x: -31, z: -120, rx: 10, rz: 42 }, { x: 31, z: -208, rx: 10, rz: 44 }, { x: -28, z: -292, rx: 8, rz: 18 }],
  }, 36),
  plant({
    name: 'Pool Party', par: 5, seed: 131, hills: 0.4, wind: [0, 4], lift: { h: 8, from: 7, to: 70 },
    tee: { x: 0, z: 0 }, cup: { x: 33, z: -402 },
    bounds: { minX: -75, maxX: 100, minZ: -465, maxZ: 18 },
    path: [{ x: 0, z: -40 }, { x: 0, z: -205 }, { x: 24, z: -300 }, { x: 32, z: -394 }], width: 20,
    green: { x: 32, z: -401, rx: 17, rz: 15, y: 0.8, tilt: 0.006 },
    water: [{ x: -17, z: -250, rx: 12, rz: 10, level: -0.7 }, { x: 34, z: -262, rx: 12, rz: 10, level: -0.7 }, { x: 7, z: -346, rx: 12, rz: 11, level: -0.7 }],
    bunkers: [{ x: 31, z: -170, rx: 9, rz: 32 }, { x: -30, z: -140, rx: 8, rz: 26 }, { x: 60, z: -386, rx: 8, rz: 20 }],
  }, 42),
];

// The quick games. only: the one club there is. rings: circles round the flag, in metres. boards: distance signs, in yards. noFlag: nothing to aim at but far away.
const PIN = [plant({
  name: 'Flamingo Green', par: 3, seed: 61, hills: 0.3, wind: [0, 3], theme: 'lake', rings: [3, 6, 10],
  tee: { x: 0, z: 0 }, cup: { x: 0, z: -118 },
  bounds: { minX: -60, maxX: 60, minZ: -185, maxZ: 18 },
  path: [{ x: 0, z: -24 }, { x: 0, z: -112 }], width: 16,
  green: { x: 0, z: -118, rx: 19, rz: 17, y: 0.6, tilt: 0 },
  water: [{ x: -34, z: -92, rx: 12, rz: 16, level: -0.9 }], bunkers: [{ x: 27, z: -108, rx: 6, rz: 6 }],
}, 26)];
const DRIVE = [plant({
  name: 'Sunset Mile', par: 5, seed: 67, hills: 0, wind: [0, 1], theme: 'canyon', only: 'driver', noFlag: true, boards: [50, 100, 150, 200, 250, 300],
  tee: { x: 0, z: 0 }, cup: { x: 0, z: -395 },
  bounds: { minX: -95, maxX: 95, minZ: -430, maxZ: 18 },
  path: [{ x: 0, z: -20 }, { x: 0, z: -395 }], width: 38,
  green: { x: 0, z: -400, rx: 6, rz: 6, y: 0, tilt: 0 },
  water: [], bunkers: [],
}, 34)];

// Mini golf: lanes with walls, putter only. bumps: hills, or bowls where h is below 0. mill: the first two posts carry a windmill, the other posts are bumpers.
// loops: { x, z, dir, r }: a ball that comes past here towards dir (a compass angle) runs round a loop. decor: things beside the lane.
const lane = (hole) => plant({ hills: 0, mini: true, theme: 'mini', wind: [0, 0], width: 1.7, tee: { x: 0, z: 0 }, water: [], bunkers: [], posts: [], bumps: [], loops: [], decor: [], green: { ...hole.cup, rx: 1.7, rz: 1.7, y: 0, tilt: 0 }, ...hole }, 12);
const MINI = [
  lane({
    name: 'Sunrise Hill', par: 2, seed: 71, cup: { x: 0, z: -12.5 },
    bounds: { minX: -24, maxX: 24, minZ: -36, maxZ: 18 },
    path: [{ x: 0, z: 1 }, { x: 0, z: -13 }],
    bumps: [{ x: 0, z: -6, rx: 7, rz: 2.6, h: 0.32 }],
    decor: [{ kind: 'parasol', x: -4.2, z: -5 }, { kind: 'flamingo', x: 3.6, z: -11 }, { kind: 'parasol', x: 5.4, z: -14.5 }],
  }),
  lane({
    name: 'Bumper Bend', par: 3, seed: 73, cup: { x: -8.6, z: -11 },
    bounds: { minX: -34, maxX: 22, minZ: -34, maxZ: 18 },
    path: [{ x: 0, z: 1 }, { x: 0, z: -11 }, { x: -9, z: -11 }],
    posts: [{ x: -0.85, z: -6, r: 0.3 }, { x: -4.6, z: -9.9, r: 0.32 }, { x: -5.6, z: -12.1, r: 0.32 }],
    decor: [{ kind: 'flamingo', x: -3.8, z: -6.6 }, { kind: 'flamingo', x: -5, z: -7.4 }, { kind: 'parasol', x: 4.2, z: -10 }],
  }),
  lane({
    name: 'Flamingo Loop', par: 2, seed: 79, cup: { x: 0, z: -17 },
    bounds: { minX: -24, maxX: 24, minZ: -41, maxZ: 18 },
    path: [{ x: 0, z: 1 }, { x: 0, z: -17.5 }],
    loops: [{ x: 0, z: -7, dir: 0, r: 1.15 }],
    bumps: [{ x: 0, z: -17, rx: 3, rz: 3, h: -0.26 }],
    decor: [{ kind: 'flamingo', x: -3.4, z: -9.5 }, { kind: 'flamingo', x: 3.4, z: -9.5 }, { kind: 'parasol', x: 4.6, z: -17 }],
  }),
  lane({
    name: 'Seaside Windmill', par: 3, seed: 83, width: 2, cup: { x: 7.2, z: -16.6 }, mill: true,
    bounds: { minX: -24, maxX: 32, minZ: -41, maxZ: 18 },
    path: [{ x: 0, z: 1 }, { x: 0, z: -11 }, { x: 7.5, z: -17 }],
    posts: [{ x: -1.55, z: -7, r: 0.5 }, { x: 1.55, z: -7, r: 0.5 }, { x: 4.4, z: -13.2, r: 0.32 }],
    bumps: [{ x: 7.2, z: -16.6, rx: 3, rz: 3, h: -0.22 }],
    decor: [{ kind: 'parasol', x: -4.6, z: -11 }, { kind: 'flamingo', x: 3.4, z: -9 }, { kind: 'parasol', x: 12, z: -15 }],
  }),
];

export const COURSES = { lake: HOLES, adventure: ADVENTURE, canyon: CANYON, snow: SNOW, night: NIGHT, keys: KEYS, ocean: OCEAN };
for (const [theme, holes] of Object.entries(COURSES)) for (const h of holes) h.theme = theme; // see themes.js
/** With mini golf and the quick games, which are no round of golf and never come up as a surprise. */
export const ALL_COURSES = { ...COURSES, mini: MINI, pin: PIN, drive: DRIVE };
