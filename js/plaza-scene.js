// Draws the sports park (js/plaza.js decides where everybody is). It borrows the golf view's renderer and canvas,
// so the page never needs a second WebGL context for it. Nearly everything that stands still is one merged mesh.
import * as THREE from '../vendor/three.module.js';
import { CATALOG } from './catalog.js';
import { PARK, WINGS } from './plaza-size.js';
import { HOODS, HOOD_GATES, BENCHES, LAMPS, areasNear, cameraGroup } from './plaza.js';
import { CLAPS, isPair } from './moves.js';
import { BLOCKS, FLOOR, PITCH, SPLASH, groundAt } from './playground.js';
import { buildYard, paintYard } from './playground-scene.js';
import { pieceFor, buildBowlingPins } from './plaza-pieces.js';
import { AREA_COLOR, buildSigns, buildHoodSigns } from './plaza-signs.js';
import { createDrillScene } from './plaza-drills-scene.js';
import { Character } from './scene-character.js';
import { buildHill, hillOf } from './plaza-snow.js';
import { buildSky, HORIZON, roundGeometry } from './scene-world.js';
import { Particles } from './scene-fx.js';
import { dayLook, sunTimes } from './daytime.js';
import { buildNeon } from './plaza-neon.js';
import { buildRain, buildShore, palmGeometry, rainAt } from './plaza-shore.js';
import { clamp, damp, disposeTree, mergeColored, rng, roundedBox, wrapAngle } from './scene-util.js';

const FOV = 38;
const MAX_DIST = 150; // far enough to fit people at opposite ends of the park
const SUN = new THREE.Vector3(-0.45, 0.8, 0.4).normalize();
const MAP = { w: 96, d: 84, x: -48, z: -52, px: 28 }; // the painted part of the ground
export const CONFETTI = ['#ff4b3e', '#ffd23c', '#3ea8ff', '#52d869', '#ff7ad1', '#ffffff'];
// Podium places: [x, height, z]. Fourth place claps from the side.
const PODIUM = [[0, 1.25, 4.6], [-1.75, 0.85, 4.75], [1.75, 0.5, 4.75], [3.9, 0, 5.4], [-3.9, 0, 5.4], [5.1, 0, 5], [-5.1, 0, 5], [6.3, 0, 4.6]];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function paintGround(spots) {
  const canvas = document.createElement('canvas');
  canvas.width = MAP.w * MAP.px; canvas.height = MAP.d * MAP.px;
  const c = canvas.getContext('2d'), r = rng(4);
  c.scale(MAP.px, MAP.px); c.translate(-MAP.x, -MAP.z);
  c.fillStyle = '#fbd9cd'; c.fillRect(MAP.x, MAP.z, MAP.w, MAP.d); // pink sand, raked
  c.lineWidth = 0.1; c.strokeStyle = '#f6c9bd'; for (let z = MAP.z; z < MAP.z + MAP.d; z += 0.7) { c.beginPath(); for (let x = MAP.x; x <= MAP.x + MAP.w; x += 1) c.lineTo(x, z + Math.sin(x * 0.55 + z * 0.3) * 0.22); c.stroke(); }
  for (let i = 0; i < 1500; i++) { c.fillStyle = r() < 0.5 ? '#ffb3c440' : '#ffe6ea70'; c.beginPath(); c.ellipse(MAP.x + r() * MAP.w, MAP.z + r() * MAP.d, 0.1 + r() * 0.3, 0.05 + r() * 0.12, 0, 0, 7); c.fill(); }
  // the lawn: mint, with darker mown stripes and a soft edge into the sand
  c.save(); c.beginPath(); for (let i = 0; i <= 120; i++) { const a = i / 120 * Math.PI * 2, k = 1 + Math.sin(a * 7) * 0.018 + Math.sin(a * 11 + 1) * 0.012, e = (v) => Math.sign(v) * Math.abs(v) ** 0.62; c.lineTo(e(Math.cos(a)) * 27.4 * k, -8 + e(Math.sin(a)) * 18.4 * k); } c.closePath(); c.fillStyle = '#a4e3cd'; c.fill(); c.lineWidth = 0.5; c.strokeStyle = '#fff6ee'; c.stroke(); c.clip();
  c.fillStyle = '#96dbc4'; for (let x = -34; x < 40; x += 4.4) { c.beginPath(); c.moveTo(x, 12); c.lineTo(x + 2.2, 12); c.lineTo(x + 8.2, -30); c.lineTo(x + 6, -30); c.fill(); } c.restore();
  // paving: four wide paths from the pitch, a promenade, and a short path to every sport
  const edge = '#e9b9a4', stone = '#fff3e8', WAVE = '#86d3cd';
  const roads = (width, color) => {
    c.strokeStyle = color; c.fillStyle = color; c.lineCap = 'round'; c.lineJoin = 'round';
    c.lineWidth = width;
    for (const h of HOODS) { // one wide way to every area, a round floor there, and a short path to each game
      const [x, z] = h.at;
      c.lineWidth = width + 0.8; c.beginPath(); c.moveTo(0, 0); c.lineTo(x, z); c.stroke();
      c.lineWidth = width - 0.4; for (const sp of spots) if (sp.hood === h.id) { c.beginPath(); c.moveTo(x, z); c.lineTo(sp.x, sp.z); c.stroke(); }
      c.beginPath(); c.arc(x, z, 2.6 + (width - 3) / 2, 0, Math.PI * 2); c.fill();
    }
    c.lineWidth = width + 1.4;
    c.beginPath(); c.moveTo(0, 3); c.lineTo(0, 30); c.stroke();
    c.beginPath(); c.arc(0, 0, 4.5 + (width - 3) / 2, 0, Math.PI * 2); c.fill();
  };
  { const [x, z] = HOODS.find((h) => h.id === 'nets').at; c.fillStyle = '#ffeadb'; c.beginPath(); c.arc(x, z, 8.6, 0, Math.PI * 2); c.fill(); } // lighter sand under the beach
  roads(3.3, edge); roads(3, stone);
  // The walks are laid in waves, two stones, as on a sea front.
  const waves = (x0, z0, x1, z1, half) => {
    const len = Math.hypot(x1 - x0, z1 - z0); c.save(); c.translate(x0, z0); c.rotate(Math.atan2(z1 - z0, x1 - x0)); c.beginPath(); c.rect(0, -half, len, half * 2); c.clip(); c.fillStyle = WAVE;
    for (let q = -half - 1; q < half + 1; q += 1.05) { c.beginPath(); for (let u = 0; u <= len; u += 0.2) c.lineTo(u, q + Math.sin(u * 1.55) * 0.3); for (let u = len; u >= 0; u -= 0.2) c.lineTo(u, q + 0.46 + Math.sin(u * 1.55 + 0.35) * 0.3); c.fill(); }
    c.restore();
  };
  for (const h of HOODS) { const d = Math.hypot(...h.at), k = (d - 2.6) / d; waves(h.at[0] * 5 / d, h.at[1] * 5 / d, h.at[0] * k, h.at[1] * k, 1.75); }
  for (const h of HOODS) { // a compass in the colour of the area where its ways meet
    const [x, z] = h.at, color = AREA_COLOR[h.id]; c.fillStyle = stone; c.beginPath(); c.arc(x, z, 2.5, 0, Math.PI * 2); c.fill();
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, R = i % 2 ? 1.45 : 2.15; c.fillStyle = i % 2 ? '#ffc9a8' : color; c.beginPath(); c.moveTo(x, z); c.lineTo(x + Math.cos(a - 0.2) * R * 0.5, z + Math.sin(a - 0.2) * R * 0.5); c.lineTo(x + Math.cos(a) * R, z + Math.sin(a) * R); c.lineTo(x + Math.cos(a + 0.2) * R * 0.5, z + Math.sin(a + 0.2) * R * 0.5); c.fill(); }
    c.strokeStyle = color; c.lineWidth = 0.14; c.beginPath(); c.arc(x, z, 2.3, 0, Math.PI * 2); c.stroke();
    for (const s of spots) if (s.hood === h.id) { c.fillStyle = stone; c.beginPath(); c.arc(s.x, s.z, 2.75, 0, Math.PI * 2); c.fill(); c.strokeStyle = color; c.lineWidth = 0.14; c.beginPath(); c.arc(s.x, s.z, 2.62, 0, Math.PI * 2); c.stroke(); }
  }
  for (const s of spots) { c.save(); c.translate(s.x, s.z); c.rotate(-s.turn); pieceFor(s.id).paint(c, s.color); c.restore(); }
  paintYard(c); waves(0, 5, 0, 27, 2.05);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  texture.onUpdate = () => { canvas.width = canvas.height = 1; texture.onUpdate = null; }; // the graphics card has it now
  return texture;
}

const TROPHY_ICON = '<circle cx="32" cy="32" r="24" fill="#ffc928"/>';
/** `view` is what js/scene.js returns. plaza: from js/plaza.js, for the spots. */
export function createPlazaScene(view, plazaSpots) {
  const spots = plazaSpots.map((s) => { const sport = CATALOG.find((q) => q.id === s.id); return sport ? { ...s, name: s.name ?? sport.name, color: sport.color, icon: sport.icon } : { ...s, icon: s.icon ?? TROPHY_ICON }; });
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(HORIZON, 60, 420);
  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.5, 1500);
  const hemi = new THREE.HemisphereLight(0xeaf6ff, 0x9dbd7c, 1.6); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1d2, 2.3);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.035; sun.shadow.radius = 2.5;
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 43, bottom: -43, near: 5, far: 200 });
  sun.target.position.set(0, 0, -2); sun.position.copy(SUN).multiplyScalar(90).add(sun.target.position);
  scene.add(sun, sun.target);
  const sky = buildSky(SUN); scene.add(sky);
  const fx = new Particles(scene);

  // ---- ground
  const texture = paintGround(spots), ground = new THREE.MeshPhongMaterial({ map: texture, specular: 0x000000, shininess: 38 });
  ground.userData.textures = [texture];
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(MAP.w, MAP.d).rotateX(-Math.PI / 2).translate(MAP.x + MAP.w / 2, 0, MAP.z + MAP.d / 2), ground);
  lawn.receiveShadow = true; scene.add(lawn);
  const paint = new THREE.MeshLambertMaterial({ vertexColors: true });
  const solid = (parts, cast = true, flat = true) => { const m = new THREE.Mesh(mergeColored(parts, flat), paint); m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m; };

  const r = rng(11), far = [[new THREE.PlaneGeometry(900, 420).rotateX(-Math.PI / 2).translate(0, -0.05, 160), '#fbd9cd']];
  const sand = paint.clone(), beyond = new THREE.Mesh(mergeColored(far, false), sand); beyond.receiveShadow = true; scene.add(beyond); const shore = buildShore(scene, rng(21)), rain = buildRain(scene, rng(5)), luck = Math.random();

  // ---- set pieces, benches, lamps, bunting: one mesh
  const parts = [], add = (g, c) => parts.push([g, c]);
  let bowlingPinParts = null;
  const matrix = new THREE.Matrix4();
  for (const s of spots) {
    matrix.makeRotationY(s.turn).setPosition(s.x, 0, s.z);
    pieceFor(s.id).build((g, c) => add(g.applyMatrix4(matrix), c), s.color, s.id === 'bowling');
    if (s.id === 'bowling') { bowlingPinParts = []; buildBowlingPins((g, c) => bowlingPinParts.push([g.applyMatrix4(matrix), c])); }
  }
  // hedge round the outside of each neighbourhood
  for (const [x0, x1, z0, z1] of WINGS) {
    for (let x = x0; x <= x1; x += 1.5) for (const z of [z0 - 0.8, z1 + 0.8]) {
      if (WINGS.some((b) => b !== undefined && x > b[0] - 0.5 && x < b[1] + 0.5 && z > b[2] - 0.5 && z < b[3] + 0.5)) continue;
      if (z > 8 && Math.abs(x) < 4) continue;
      add(roundedBox(1.55, 0.75 + r() * 0.12, 0.8, 0.2, 2).translate(x, 0.36, z), r() < 0.5 ? '#ffe3ee' : '#bdf1ee');
    }
    for (let z = z0; z <= z1; z += 1.5) for (const x of [x0 - 0.8, x1 + 0.8]) {
      if (WINGS.some((b) => x > b[0] - 0.5 && x < b[1] + 0.5 && z > b[2] - 0.5 && z < b[3] + 0.5)) continue;
      add(roundedBox(0.8, 0.75 + r() * 0.12, 1.55, 0.2, 2).translate(x, 0.36, z), r() < 0.5 ? '#ffe3ee' : '#bdf1ee');
    }
  }
  const bench = (x, z, turn) => { const g = [[new THREE.BoxGeometry(1.7, 0.09, 0.5).translate(0, 0.48, 0), '#ff8fb8'], [new THREE.BoxGeometry(1.7, 0.4, 0.08).rotateX(-0.18).translate(0, 0.82, -0.25), '#c98a4b'], [new THREE.BoxGeometry(0.1, 0.48, 0.46).translate(-0.7, 0.24, 0), '#5b6577'], [new THREE.BoxGeometry(0.1, 0.48, 0.46).translate(0.7, 0.24, 0), '#5b6577']]; matrix.makeRotationY(turn).setPosition(x, 0, z); for (const [q, c] of g) add(q.applyMatrix4(matrix), c); };
  for (const [x, z] of BENCHES) bench(x, z, 0);
  const lamps = LAMPS;
  for (const [x, z] of lamps) { add(new THREE.CylinderGeometry(0.05, 0.08, 3, 10).translate(x, 1.5, z), '#fff4f8'); add(new THREE.CylinderGeometry(0.16, 0.22, 0.12, 14).translate(x, 0.06, z), '#ff8fb8'); }
  const bulbs = new THREE.Mesh(mergeColored(lamps.map(([x, z], i) => [new THREE.SphereGeometry(0.24, 14, 10).translate(x, 3.14, z), '#ffe2b8'])), new THREE.MeshBasicMaterial({ vertexColors: true })); scene.add(bulbs);
  // At night every lamp and every sign throws a pool of colour on the ground.
  const pool = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), k = g.createRadialGradient(32, 32, 0, 32, 32, 32); for (let i = 0; i <= 8; i++) { const v = Math.round(255 * (1 - i / 8) ** 2.4); k.addColorStop(i / 8, `rgb(${v},${v},${v})`); } g.fillStyle = k; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const pools = [...lamps.map(([x, z], i) => [x, z, 5.5, '#ffc58a']), ...spots.map((s) => [s.x * 1.04, s.z * 1.04, 3.6, '#ffb98a'])];
  const halos = new THREE.Mesh(mergeColored(pools.map(([x, z, q, c]) => [new THREE.PlaneGeometry(q * 2, q * 2).rotateX(-Math.PI / 2).translate(x, 0.02, z), c])), new THREE.MeshBasicMaterial({ vertexColors: true, map: pool, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
  halos.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(pools.flatMap(() => [0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 1, 1]), 2)); halos.material.userData.textures = [pool]; halos.renderOrder = 1; scene.add(halos);
  // fountain
  const stone = '#efe6d2', shade = '#cfc3a8';
  const lathe = (list, n = 40) => new THREE.LatheGeometry(list.map(([x, y]) => new THREE.Vector2(x, y)), n);
  add(lathe([[0, 0.1], [2.05, 0.1], [2.05, 0.62], [2.42, 0.62], [2.5, 0.52], [2.44, 0.1], [2.56, 0]]).translate(SPLASH.x, 0, SPLASH.z), stone);
  add(lathe([[0.001, 0.1], [0.42, 0.1], [0.26, 0.5], [0.24, 1.15], [1.1, 1.5], [1.18, 1.62], [1.02, 1.6], [0.001, 1.4]], 30).translate(SPLASH.x, 0, SPLASH.z), stone);
  add(lathe([[0.18, 1.4], [0.12, 1.95], [0.52, 2.2], [0.56, 2.28], [0.46, 2.27], [0.001, 2.15]], 24).translate(SPLASH.x, 0, SPLASH.z), shade);
  solid(parts);
  const bowlingPins = bowlingPinParts ? solid(bowlingPinParts) : null;
  const drills = createDrillScene(scene, spots, (hide) => { if (bowlingPins) bowlingPins.visible = !hide; });
  const yard = buildYard(scene, solid), hill = buildHill(scene, spots), hillAt = hillOf(spots);
  const neon = buildNeon(scene, { lamps: LAMPS, r: rng(9) }), day = new THREE.Color(1.16, 1.15, 1.2), dusk = new THREE.Color('#9fa6e0');
  const water = new THREE.MeshPhongMaterial({ color: '#59c3ee', specular: 0xffffff, shininess: 80, emissive: 0x0c4a66 });
  const basins = [[2.07, 0.47], [1.05, 1.56], [0.48, 2.25]].map(([q, y]) => { const m = new THREE.Mesh(new THREE.CircleGeometry(q, 36).rotateX(-Math.PI / 2).translate(SPLASH.x, y, SPLASH.z), water); scene.add(m); return m; });
  const DROPS = 96, drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.055, 0), new THREE.MeshBasicMaterial({ color: '#e4f8ff' }), DROPS);
  drops.frustumCulled = false; scene.add(drops);
  const jets = Array.from({ length: DROPS }, (_, i) => ({ ring: i % 3, a: r() * 6.283, off: r(), k: 0.9 + r() * 0.2 }));

  // ---- signs
  const signs = buildSigns(spots); scene.add(signs.mesh);
  const hoodSigns = buildHoodSigns(spots); scene.add(hoodSigns.group);

  // ---- trees, bushes and flowers: instanced
  const o = new THREE.Object3D(), color = new THREE.Color();
  const scatter = (geo, list, cast) => {
    const m = new THREE.InstancedMesh(geo, paint, list.length); m.castShadow = cast; m.frustumCulled = false;
    list.forEach(([x, z, h, w = h, y = 0], i) => { o.position.set(x, y, z); o.rotation.set(0, r() * 6.283, 0); o.scale.set(w, h, w); o.updateMatrix(); m.setMatrixAt(i, o.matrix); const v = 0.88 + r() * 0.24; m.setColorAt(i, color.setRGB(v * 1.02, v, v * 0.94)); });
    scene.add(m); return m;
  };
  const near = [[], []], wood = [[], []];
  for (let i = 0; i < 46; i++) { const a = -Math.PI / 2 + (i / 45 - 0.5) * 4.3, q = 1.24 + r() * 0.28; near[i % 3 === 1 && Math.abs(i - 22) > 9 ? 1 : 0].push([Math.cos(a) * 30 * q, Math.max(-46, Math.sin(a) * 26 * (q + 0.16)), i % 3 ? 4.2 + r() * 1.6 : 8 + r() * 3]); }
  for (let i = 0; i < 190; i++) { const a = r() * 6.283, d = 65 + r() * 55; if (Math.sin(a) > 0.55 || Math.sin(a) * d < -44) continue; wood[r() < 0.5 ? 0 : 1].push([Math.cos(a) * d * 1.15, Math.sin(a) * d, 6 + r() * 6]); }
  for (const list of near) for (let i = list.length - 1; i >= 0; i--) if (HOODS.some((h) => Math.hypot(list[i][0] - h.at[0], list[i][1] - h.at[1]) < 11) || hillAt && (Math.hypot(list[i][0] - hillAt.x, list[i][1] - hillAt.z) < 13 || Math.abs(list[i][0] - hillAt.x) < 7 && list[i][1] > hillAt.z && list[i][1] < 0)) list.splice(i, 1); // none in the middle of an area, on the snow mountain or in front of it
  const pine = palmGeometry(), round = roundGeometry();
  scatter(pine, near[0], true); scatter(round, near[1], true); scatter(pine, wood[0], false); scatter(round, wood[1], false);
  const bloom = [[new THREE.IcosahedronGeometry(0.07, 0).translate(0, 0.32, 0), '#ffc21a'], [new THREE.CylinderGeometry(0.012, 0.016, 0.3, 4).translate(0, 0.15, 0), '#3f8f35']];
  for (let i = 0; i < 5; i++) bloom.push([new THREE.IcosahedronGeometry(0.075, 0).scale(1, 0.5, 1).translate(Math.cos(i * 1.257) * 0.1, 0.31, Math.sin(i * 1.257) * 0.1), '#ffffff']);
  const beds = [];
  for (const [cx, cz, n, q] of [[-12.99, -0.54, 22, 1], [-11.41, -6.22, 22, 1], [-7.02, -10.94, 22, 1], [3.82, -12.43, 22, 1], [7.1, -10.89, 22, 1], [12.55, -3.39, 22, 1]]) for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()); beds.push([cx + Math.cos(a) * d * q * 1.4, cz + Math.sin(a) * d * q * 0.7, 0.8 + r() * 0.5]); }
  const onPath = (x, z) => { // flowers grow beside the ways, not on them
    const by = (ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
    return HOODS.some((h) => by(0, 0, h.at[0], h.at[1]) < 2.6 || Math.hypot(x - h.at[0], z - h.at[1]) < 3.4) || spots.some((s) => Math.hypot(x - s.x, z - s.z) < 3.2) || HOODS.some((h) => spots.some((s) => s.hood === h.id && by(h.at[0], h.at[1], s.x, s.z) < 2));
  };
  for (let i = beds.length - 1; i >= 0; i--) if (onPath(beds[i][0], beds[i][1])) beds.splice(i, 1);
  const flowers = scatter(mergeColored(bloom), beds, false), tints = ['#ffffff', '#ff9fc6', '#ffe14d', '#ff7a5c', '#c9a2ff'].map((c) => new THREE.Color(c));
  beds.forEach((_, i) => flowers.setColorAt(i, tints[(i * 7 + (i >> 3)) % 5]));

  // hot-air balloons
  const balloons = [[-34, 25, -58, '#ff5a36'], [30, 31, -75, '#8a44cf'], [62, 20, -60, '#ffb52e']].map(([x, y, z, c]) => {
    const g = []; for (let i = 0; i < 10; i++) g.push([new THREE.SphereGeometry(4, 4, 12, i * Math.PI / 5, Math.PI / 5).scale(1, 1.12, 1), i % 2 ? c : '#fffdf3']); g.push([new THREE.ConeGeometry(2.6, 3, 14, 1, true).rotateX(Math.PI).translate(0, -4.6, 0), c], [new THREE.BoxGeometry(1.3, 1, 1.3).translate(0, -7.2, 0), '#a8672f']);
    const m = new THREE.Mesh(mergeColored(g, false), paint); m.position.set(x, y, z); m.userData.y = y; scene.add(m); return m;
  });

  // ---- marker over the chosen sport, and the podium
  const glow = new THREE.Mesh(new THREE.RingGeometry(1.45, 1.72, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }));
  glow.position.y = 0.03; glow.visible = false; glow.renderOrder = 2; scene.add(glow);
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.55, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ffd23f' })); arrow.visible = false; scene.add(arrow);
  const steps = [];
  [['#ffc928', '1'], ['#cfd7e2', '2'], ['#d08a4c', '3']].forEach(([c], i) => { const [x, h, z] = PODIUM[i]; steps.push([new THREE.BoxGeometry(1.7, h, 1.5).translate(x, h / 2, z), '#fffdf3'], [new THREE.BoxGeometry(1.76, 0.1, 1.56).translate(x, h - 0.04, z), c], [new THREE.CylinderGeometry(0.27, 0.27, 0.05, 24).rotateX(Math.PI / 2).translate(x, h - 0.32 > 0.25 ? h - 0.38 : h / 2, z + 0.76), c]); });
  const podium = solid(steps); podium.visible = false;

  // ---- the time of day: looked up now and then, everything glides
  let nextLook = 0;
  function daylight() {
    // Ocean Drive has two times of day: the sun goes down, or the neon is on.
    const now = view.clock?.() ?? new Date(), real = dayLook(now), down = new Date(now), set = sunTimes(now).set; down.setHours(Math.floor(set), Math.round(set % 1 * 60), 0, 0);
    const L = real.lit < 0.6 ? dayLook(down) : real, num = (c) => parseInt(c.slice(1), 16);
    sky.userData.theme({ horizon: num(L.sky[0]), sky: [num(L.sky[1]), num(L.sky[2])], glow: num(L.glow), stars: L.stars, cloud: L.cloud.map(num) });
    scene.fog.color.set(L.fog); hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hemi[2]; sun.color.set(L.sun[0]); sun.intensity = L.sun[1];
    shore.lights(L.lit); neon.lights(L.lit); ground.color.copy(day).lerp(dusk, L.lit); sand.color.copy(ground.color); bulbs.material.color.setScalar(0.8 + L.lit * 0.6); halos.material.opacity = L.lit * 0.42; halos.visible = L.lit > 0.05;
  }
  // ---- people
  const people = new Map();
  let time = 0, partyFor = 0, dead = false, first = true;
  function person(p) {
    let c = people.get(p.id);
    if (!c) { c = new Character(p.avatar, p.color); c.ring.visible = true; c.spin = 0; c.group.rotation.y = 0; people.set(p.id, c); scene.add(c.group); } else { c.setColor(p.color); c.setAvatar(p.avatar); }
    c.used = true; c.who = p.id; c.handed = p.handed === 'left' ? -1 : 1;
    return c;
  }
  function walk(p, dt) {
    const c = person(p), g = c.group, jumped = Math.hypot(g.position.x - p.x, g.position.z - p.z) > 3;
    g.position.set(p.x, p.h, p.z); c.ring.position.y = 0.05 + groundAt(p.x, p.z, p.h) - p.h;
    // Heading 0 is away from the camera; nobody to look at means looking at the camera.
    const to = p.emote && !isPair(p.emote) ? 0 : Number.isFinite(p.face) ? Math.PI - p.face : Math.atan2(camera.position.x - p.x, camera.position.z - p.z);
    if (p.emote === 'dance') c.spin += dt; else c.spin = 0;
    const turn = c.spin % 3.4 > 2.6 ? (c.spin % 3.4 - 2.6) / 0.8 * Math.PI * 2 : 0; // a pirouette now and then
    c.heading = (c.heading ?? to) + wrapAngle(to - (c.heading ?? to)) * (jumped ? 1 : damp(11, dt));
    g.rotation.y = c.heading + turn;
    c.animate(p.emote ?? 'idle', time, dt);
    // The hands of a high five meet: a few sparks between the two.
    if (p.emote === 'highfive-a') { const u = c.emoteFor ?? 0; for (const at of CLAPS) if (u >= at && (c.clapped ?? 0) < at) fx.emit(14, { x: p.x + 0.56, y: p.h + 1.75, z: p.z + 0.1 }, { colors: ['#ffd9a8', '#5fd3cf', '#b79ae8', '#ffffff'], speed: 2.2, up: 1.6, size: 0.09, life: 0.7, gravity: 3, drag: 2 }); c.clapped = u; } else c.clapped = 0;
    if (p.speed > 0.05 && !p.emote) c.stride(time * 1.15, p.speed);
    if (p.air) for (const [i, l] of c.m.legs.entries()) l.rotation.x = i ? 0.5 : -0.5;
  }
  function onPodium(p, place, rank, dt) {
    const c = person(p), [x, h, z] = PODIUM[Math.min(rank, 7)], hop = place === 1 ? Math.abs(Math.sin(time * 3.7)) * 0.06 : 0;
    c.group.position.set(x, h + hop, z); c.ring.position.y = 0.05; c.group.rotation.y = c.heading = 0;
    c.animate(place === 1 ? 'dance' : place === 2 ? 'cheer' : 'wave', time, place === 2 ? Math.min(dt, c.cheerFor > 2.3 ? 0 : dt) : dt);
  }

  // ---- camera: keep everybody inside the part of the screen no panel covers
  const cam = { x: 0, z: 0.5, dist: 40, shiftX: 0, shiftY: 0 }, eye = V(), target = V(), q = V();
  function frameView(list, insets, ceremony, dt) {
    const el = view.canvas, W = el.clientWidth || innerWidth, H = el.clientHeight || innerHeight;
    const free = { w: Math.max(200, W - insets.left - insets.right), h: Math.max(160, H - insets.top - insets.bottom) };
    let x0, x1, z0, z1, pitch, head = 2.6, show = 0, yard0 = 0;
    if (ceremony) { const wide = Math.max(0, ceremony.length - 4) * 0.6; [x0, x1, z0, z1, pitch] = [-4.6 - wide, 4.9 + wide, 3.4, 5.6, 0.2]; }
    else if (!list.length) { const a = Math.sin(time * 0.12) * 2; [x0, x1, z0, z1, pitch] = [-13 + a, 13 + a, -8, 15, 0.56]; } else {
      const framed = cameraGroup(list).map((i) => list[i]);
      const xs = framed.map((p) => p.x), zs = framed.map((p) => p.z), wide = free.w / free.h > 1.1 ? 11.8 : 7;
      x0 = Math.min(...xs) - 4; x1 = Math.max(...xs) + 4; z0 = Math.min(...zs) - 4; z1 = Math.max(...zs) + 1.6;
      const mx = clamp((x0 + x1) / 2, -38, 38), mz = clamp((z0 + z1) / 2, -29, 21), tall = Math.max(0, ...list.map((p) => p.h));
      head = Math.max(2.6, tall + 2.2);
      // Around the pitch the games behind count too: people stand low in the picture and all the areas with their signs fit. In the playground, or among the games, only people count.
      show = clamp((mz + 9) / 7, 0, 1) * clamp((13 - mz) / 6, 0, 1) * (wide > 10 ? 1 : 0.5);
      yard0 = clamp((mz - 13) / 4, 0, 1); // in the yard: people low in the picture, the park behind them, no empty sand in front
      x0 = Math.min(x0, mx * (1 - 0.6 * show) - wide - 10.6 * show); x1 = Math.max(x1, mx * (1 - 0.6 * show) + wide + 8.4 * show); z0 = Math.min(z0, mz - 4 - 12 * show); z1 = Math.max(z1, mz + 3 - 0.6 * show); head += 2.4 * show;
      pitch = 0.2 + 0.12 * show; // low enough to see the beach and the sky behind the park
    }
    if (free.w / free.h < 1) pitch += ceremony ? 0 : 0.14;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, k = first ? 1 : damp(ceremony ? 2.4 : 2.2, dt), t = Math.tan(FOV * Math.PI / 360), aspect = W / H;
    // Smallest distance at which the four corners, and heads above them, fit the free area.
    let dist = 8, low = 0, high = 0, left = 0, right = 0;
    for (let i = 0; i < 26; i++) {
      low = left = Infinity; high = right = -Infinity;
      const s = Math.sin(pitch), c = Math.cos(pitch);
      for (const [x, z, y] of [[x0, z0, ceremony ? 3.6 : head], [x1, z0, ceremony ? 3.6 : head], [x0, z1, 0], [x1, z1, 0]]) {
        const dx = x - cx, dy = y - 1, dz = z - cz, depth = dist - (dy * s + dz * c), vy = (dy * c - dz * s) / depth / t, vx = dx / depth / t / aspect;
        low = Math.min(low, vy); high = Math.max(high, vy); left = Math.min(left, vx); right = Math.max(right, vx);
      }
      const need = Math.max((right - left) / 2 / (free.w / W), (high - low) / 2 / (free.h / H));
      if (Math.abs(need - 1) < 0.01) break;
      dist = clamp(dist * need, 6, ceremony ? 90 : MAX_DIST);
    }
    const shiftX = (left + right) / 2 * W / 2 - (insets.left + free.w / 2 - W / 2), slack = Math.max(0, free.h - (high - low) * H / 2 - 24) / 2;
    const shiftY = -(low + high) / 2 * H / 2 - (insets.top + free.h / 2 - H / 2) - slack * 0.85 * Math.max(show, yard0); // what is left over shows sky, not the grass in front
    cam.x += (cx - cam.x) * k; cam.z += (cz - cam.z) * k; cam.dist += (dist - cam.dist) * k; cam.pitch = (cam.pitch ?? pitch) + (pitch - (cam.pitch ?? pitch)) * k;
    cam.shiftX += (shiftX - cam.shiftX) * k; cam.shiftY += (shiftY - cam.shiftY) * k;
    first = false;
    target.set(cam.x, 1, cam.z); eye.set(0, Math.sin(cam.pitch), Math.cos(cam.pitch)).multiplyScalar(cam.dist).add(target);
    camera.position.copy(eye); camera.lookAt(target);
    camera.aspect = aspect; camera.fov = FOV;
    camera.setViewOffset(W, H, Math.round(cam.shiftX), Math.round(cam.shiftY), W, H); // also updates the projection
  }

  function burst(n = 1) {
    for (const s of [-1, 1]) fx.emit(Math.round(60 * n), { x: s * 3.4, y: 0.2, z: 4.4 }, { colors: CONFETTI, speed: 2.6, up: 9, size: 0.13, life: 3, gravity: 4.6, drag: 1.1, flat: 0.25, delay: 0.3 });
  }

  const wind = { x: 0.7, y: 0.2 }, tossed = new Set();
  /** people: [{id, name, color, avatar, x, z, h, face, speed, emote}]; ceremony: null or [{id, place}] from first to last. */
  function update({ people: list, selected, insets = { left: 0, right: 0, top: 0, bottom: 0 }, ceremony = null, dt, relaxed = false, look = null, practice = [] }) {
    if (dead) return;
    dt = clamp(dt || 0, 0, 0.1); time += dt;
    for (const c of people.values()) c.used = false;
    podium.visible = Boolean(ceremony);
    for (const p of list) {
      const rank = ceremony ? ceremony.findIndex((c) => c.id === p.id) : -1;
      if (rank >= 0) onPodium(p, ceremony[rank].place, rank, dt); else walk(p, dt);
    }
    for (const [id, c] of people) if (!c.used) { c.dispose(); people.delete(id); }
    if (ceremony && (partyFor -= dt) <= 0) { burst(0.7); partyFor = 1.6; }

    const s = !ceremony && spots.find((b) => b.id === selected);
    glow.visible = arrow.visible = Boolean(s);
    if (s) { glow.position.x = s.x; glow.position.z = s.z; glow.scale.setScalar(1 + Math.sin(time * 3.4) * 0.05); arrow.position.set(s.board.x, s.board.y + 0.55 + Math.abs(Math.sin(time * 2.8)) * 0.3, s.board.z); arrow.rotation.y = time * 1.6; }

    for (let i = 0; i < DROPS; i++) {
      const j = jets[i], u = (time * 0.9 * j.k + j.off) % 1; let x, y;
      if (j.ring === 0) { x = u * 0.42; y = 2.3 + 3.4 * u * 0.62 - 4.9 * u * u * 0.62; } // up from the top bowl
      else if (j.ring === 1) { x = 0.5 + u * 0.36; y = 2.26 - u * u * 0.75; } else { x = 1.12 + u * 0.5; y = 1.6 - u * u * 1.12; }
      o.position.set(SPLASH.x + Math.cos(j.a) * x, y, SPLASH.z + Math.sin(j.a) * x); o.rotation.set(0, 0, 0); o.scale.setScalar(1.1 - u * 0.3); o.updateMatrix(); drops.setMatrixAt(i, o.matrix);
    }
    drops.instanceMatrix.needsUpdate = true;
    yard.update(look, list, time, dt); neon.update(time, dt, list, Boolean(ceremony)); hill.update(time);
    drills.update(practice, dt || 0, Boolean(ceremony));
    for (const p of list) { // the Confetti move
      if (p.emote === 'cheer' && !tossed.has(p.id)) { tossed.add(p.id); if (!ceremony) fx.emit(70, { x: p.x, y: (p.h || 0) + 2, z: p.z }, { colors: CONFETTI, speed: 2.2, up: 6, size: 0.12, life: 2.6, gravity: 4.6, drag: 1.1, flat: 0.25, delay: 0.25 }); }
      else if (p.emote !== 'cheer') tossed.delete(p.id);
    }
    for (const b of balloons) b.position.y = b.userData.y + Math.sin(time * 0.35 + b.position.x) * 1.2;
    if (time >= nextLook) { nextLook = time + 5; daylight(); }
    const wet = ceremony ? 0 : rainAt(time, luck); rain(time, wet, cam.x, cam.z); ground.specular.setScalar(wet * 0.5); shore.update(dt);
    sky.userData.update(dt, wind); fx.update(dt, wind);

    frameView(list, insets, ceremony, dt);
    const near = areasNear(list);
    signs.update(camera.position, null, dt); hoodSigns.update(camera.position, near, dt);
    sky.position.set(camera.position.x, 0, camera.position.z);
    view.draw(scene, camera, relaxed);
  }

  /** Where the name of a person goes, as shares of the picture; null when they are out of view. */
  function above(id) {
    const c = people.get(id);
    if (!c) return null;
    q.copy(c.group.position); q.y += 2.35 * c.size * (c.emoteName === 'sit' && c.mood > 0.5 ? 0.72 : 1) + 0.1; q.project(camera);
    return q.z < 1 && Math.abs(q.x) < 1 && Math.abs(q.y) < 1 ? { x: (q.x + 1) / 2, y: (1 - q.y) / 2 } : null;
  }

  /** Where the count of a game's spot goes: on the ground, just in front of it. */
  function spotAt(id) {
    const s = spots.find((b) => b.id === id);
    if (!s) return null;
    q.set(s.x, 0, s.z + 1.5); q.project(camera);
    return q.z < 1 && Math.abs(q.x) < 1 && Math.abs(q.y) < 1 ? { x: (q.x + 1) / 2, y: (1 - q.y) / 2 } : null;
  }

  function dispose() {
    if (dead) return; dead = true;
    for (const c of people.values()) c.dispose();
    people.clear();
    sun.shadow.map?.dispose(); sun.dispose();
    disposeTree(scene);
  }
  /** Something happened in the playground: show it. */
  function event(e) {
    const c = people.get(e.by), p = c?.group.position;
    if (e.t === 'goal') for (const k of [-2.2, 2.2]) fx.emit(45, { x: e.side ? PITCH.x1 : PITCH.x0, y: 0.4, z: (PITCH.z0 + PITCH.z1) / 2 + k }, { colors: CONFETTI, speed: 3, up: 9, size: 0.14, life: 2.4, gravity: 5, drag: 1.1, flat: 0.25 });
    else if (e.t === 'bell') { const t = BLOCKS.at(-1); yard.ring(); fx.emit(70, { x: (t.x0 + t.x1) / 2, y: 5, z: 16.4 }, { colors: CONFETTI, speed: 3, up: 7, size: 0.13, life: 2.6, gravity: 5, drag: 1.1, flat: 0.25 }); } else if (e.t === 'bounce' && p) yard.dip(p.x, p.z);
    else if (e.t === 'painted') fx.emit(90, { x: FLOOR.x0 + FLOOR.n * FLOOR.s / 2, y: 0.4, z: FLOOR.z0 + FLOOR.m * FLOOR.s / 2 }, { colors: CONFETTI, speed: 4, up: 8, size: 0.14, life: 2.4, gravity: 5, drag: 1.1, flat: 0.25 });
    else if (e.t === 'over') burst(0.8);
  }
  return { update, above, spotAt, burst, event, dispose, debug: { scene, camera, people } };
}
