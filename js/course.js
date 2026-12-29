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

export function surfaceAt(hole, x, z) {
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
  if (hole.hills) {
    const tx = x - hole.tee.x, tz = z - hole.tee.z;
    h = hole.hills * smooth(6, 40, Math.sqrt(tx * tx + tz * tz)) *
      (Math.sin(x * 0.034 + hole.seed) + Math.sin(z * 0.027 + hole.seed * 2) +
        0.5 * Math.sin((x + z) * 0.05));
  }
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
    const clear = hole.width + 6;
    if (pathDist2(hole.path, x, z) < clear * clear) continue;
    if (Math.hypot(x - hole.tee.x, z - hole.tee.z) < 12) continue;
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
    bounds: { minX: -55, maxX: 55, minZ: -170, maxZ: 18 },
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
