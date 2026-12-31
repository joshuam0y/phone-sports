// Ocean Drive: what makes the park a night out by the sea. A dance floor round the fountain that lights up under people's feet, neon along the
// ways, strings of lights, the big striped sun over the water, an airship with the name on it, and fireworks when it is dark.
import * as THREE from '../vendor/three.module.js';
import { FONT } from './fonts.js';
import { mergeColored } from './scene-util.js';
import { PITCH, SPLASH } from './playground.js';

const PINK = '#ff5aa5', AQUA = '#39f0e2', PEACH = '#ffb46a', VIOLET = '#b98bff', TUBES = [PINK, AQUA, PEACH, VIOLET];
/** The floor: rings of tiles between the fountain and the pool's edge, round SPLASH. [radius, tiles] */
const RINGS = [[3.1, 26], [3.85, 32], [4.6, 38]], DEEP = 0.7;
export const TILES = RINGS.flatMap(([q, n], ring) => Array.from({ length: n }, (_, k) => { const a = (k + (ring % 2) / 2) / n * Math.PI * 2; return { ring, a, x: Math.sin(a) * q, z: Math.cos(a) * q, w: Math.PI * 2 * q / n - 0.07 }; }));
/** How bright a tile is, 0..1: a slow wave goes round, and it is full on under a foot. */
export function glowOf(tile, time, people) {
  let near = 9; for (const p of people) if (!(p.h > 1.2)) near = Math.min(near, Math.hypot(p.x - tile.x, p.z - tile.z));
  return Math.max(0.3 + 0.4 * (0.5 + 0.5 * Math.sin(tile.a * 3 - time * 1.5 + tile.ring * 1.1)), Math.min(1, Math.max(0, 1.5 - near / 0.85)));
}

function paper(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const flat = (g) => g.rotateX(-Math.PI / 2);

export function buildNeon(scene, { lamps, r }) {
  // two tubes along the promenade and one round the dance floor
  const tubes = [], bar = (x0, z0, x1, z1, c) => { const len = Math.hypot(x1 - x0, z1 - z0); tubes.push([new THREE.BoxGeometry(len, 0.05, 0.1).rotateY(Math.atan2(-(z1 - z0), x1 - x0)).translate((x0 + x1) / 2, 0.04, (z0 + z1) / 2), c]); };
  const side = (dx, dz, from, to, half, c) => { for (const s of [-1, 1]) bar(dx * from - dz * half * s, dz * from + dx * half * s, dx * to - dz * half * s, dz * to + dx * half * s, c); };
  side(0, 1, 5.6, 26, 2.32, AQUA); tubes.push([flat(new THREE.RingGeometry(5.02, 5.14, 72)).translate(SPLASH.x, 0.036, SPLASH.z), PINK]);
  { const { x0, x1, z0, z1 } = PITCH, m = (x0 + x1) / 2; for (const [a, b, c] of [[x0, m, PINK], [m, x1, AQUA]]) for (const z of [z0 - 0.35, z1 + 0.35]) bar(a, z, b, z, c); }
  // strings of lights from lamp to lamp round the pitch, open to the front
  for (const [a, b] of [[2, 0], [0, 1], [1, 3]]) { const [x0, z0] = lamps[a], [x1, z1] = lamps[b], n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.7); for (let i = 1; i < n; i++) { const u = i / n; tubes.push([new THREE.SphereGeometry(0.085, 8, 6).translate(x0 + (x1 - x0) * u, 3.1 - Math.sin(u * Math.PI) * 0.7, z0 + (z1 - z0) * u), TUBES[i % 4]]); } }
  const neon = new THREE.Mesh(mergeColored(tubes, false), new THREE.MeshBasicMaterial({ vertexColors: true })); scene.add(neon);

  // the dance floor
  const floor = new THREE.InstancedMesh(flat(new THREE.PlaneGeometry(1, 1)), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.88, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), TILES.length);
  const o = new THREE.Object3D(), color = new THREE.Color(), dark = new THREE.Color('#2b1b5a'), hues = [PINK, AQUA, VIOLET, '#5a8bff'].map((c) => new THREE.Color(c)); floor.frustumCulled = false; floor.renderOrder = 1;
  TILES.forEach((t, i) => { o.position.set(SPLASH.x + t.x, 0.03, SPLASH.z + t.z); o.rotation.set(0, t.a, 0); o.scale.set(t.w, 1, DEEP); o.updateMatrix(); floor.setMatrixAt(i, o.matrix); floor.setColorAt(i, dark); }); scene.add(floor);

  // the sun that never quite goes down
  const face = paper(256, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#ffe27a'); g.addColorStop(0.45, '#ff9a6a'); g.addColorStop(0.8, '#ff4f98'); c.fillStyle = g; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill();
    c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 6; i++) c.fillRect(0, 84 + i * 17, 256, 2 + i * 1.5);
  });
  const sun = new THREE.Mesh(new THREE.PlaneGeometry(74, 74), new THREE.MeshBasicMaterial({ map: face, transparent: true, fog: false, depthWrite: false })); sun.position.set(64, 17, -420); sun.renderOrder = -9; scene.add(sun);

  // the airship, with the name in lights
  const name = paper(1024, 192, (c) => { c.font = `900 112px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 16; c.lineJoin = 'round'; c.strokeStyle = '#3a1f6b'; c.strokeText('POCKET SPORTS', 512, 100); c.fillStyle = '#fff6fb'; c.fillText('POCKET SPORTS', 512, 100); });
  const hull = [[new THREE.SphereGeometry(1, 28, 18).scale(8.6, 2.5, 2.5), '#ff86b4'], [new THREE.SphereGeometry(1, 28, 10, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.38).scale(8.7, 2.56, 2.56), AQUA], [new THREE.BoxGeometry(2.6, 0.8, 1).translate(0, -2.75, 0), '#fff6fb']];
  for (const s of [-1, 1]) hull.push([new THREE.BoxGeometry(2, 2, 0.2).translate(-7.6, s * 1.6, 0), AQUA], [new THREE.BoxGeometry(2, 0.2, 2).translate(-7.6, 0, s * 1.6), AQUA]);
  const ship = new THREE.Group(); ship.add(new THREE.Mesh(mergeColored(hull, false), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#5a2a6a', emissiveIntensity: 0.6 })));
  const words = new THREE.Mesh(new THREE.PlaneGeometry(12.4, 2.3), new THREE.MeshBasicMaterial({ map: name, transparent: true })); words.position.z = 2.62; ship.add(words); scene.add(ship);

  // fireworks: four shells of sparks, each a ball of light that opens, hangs and falls
  const EACH = 90, SHELLS = 4, dot = paper(32, 32, (c) => { const g = c.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(0.35, '#ffffffc0'); g.addColorStop(1, '#ffffff00'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); });
  const rays = Array.from({ length: EACH }, (_, i) => { const y = 1 - 2 * (i + 0.5) / EACH, q = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * q, y, Math.sin(a) * q, 0.8 + (i % 5) * 0.05]; });
  const shells = Array.from({ length: SHELLS }, () => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(EACH * 3), 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ size: 2.5, map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.visible = false; m.frustumCulled = false; scene.add(m); return { m, t: 9, size: 1 };
  });
  const fire = (x, y, z, c, size) => { const s = shells.reduce((a, b) => (b.t > a.t ? b : a)); s.t = 0; s.size = size; s.m.position.set(x, y, z); s.m.material.color.set(c); s.m.visible = true; };
  function sparks(dt) {
    for (const s of shells) {
      if (!s.m.visible) continue; s.t += dt; if (s.t > 2.1) { s.m.visible = false; continue; }
      const at = s.m.geometry.attributes.position, q = s.size * (1 - Math.exp(-s.t * 3.4)), fall = s.t * s.t * 0.85;
      rays.forEach(([x, y, z, k], i) => at.setXYZ(i, x * q * k, y * q * k - fall, z * q * k)); at.needsUpdate = true; s.m.material.opacity = Math.min(1, (2.1 - s.t) * 1.1);
    }
  }

  let lit = 0, next = 3, burst = 0, beat = 0;
  return {
    /** k: 0 day, 1 night. */
    lights(k) { lit = k; neon.material.color.setScalar(0.78 + k * 0.42); sun.material.opacity = 0.45 + k * 0.55; },
    update(time, dt, people, quiet = false) {
      if ((beat -= dt) <= 0) { beat = 0.05; const near = people.map((p) => ({ x: p.x - SPLASH.x, z: p.z - SPLASH.z, h: p.h })); TILES.forEach((t, i) => { color.copy(dark).lerp(hues[(i + t.ring + Math.floor(time * 0.5)) % 4], glowOf(t, time, near)); floor.setColorAt(i, color); }); floor.instanceColor.needsUpdate = true; }
      ship.position.set(-46 + (time * 1.5 + 30) % 100, 14.5 + Math.sin(time * 0.4) * 0.5, -66); ship.rotation.z = Math.sin(time * 0.3) * 0.03;
      sparks(dt); if (quiet || lit < 0.4) return;
      if ((next -= dt) <= 0) { burst = (burst + 1) % 3; next = burst ? 0.5 : 4 + r() * 4; fire(-34 + r() * 84, 14 + r() * 6, -84, TUBES[Math.floor(r() * 4)], 7 + r() * 3); } // three in a row, then a rest
    },
  };
}
