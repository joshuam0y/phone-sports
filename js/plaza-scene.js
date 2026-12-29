// Draws the sports park (js/plaza.js decides where everybody is). It borrows the golf view's renderer and canvas,
// so the page never needs a second WebGL context for it. Nearly everything that stands still is one merged mesh.
import * as THREE from '../vendor/three.module.js';
import { CATALOG } from './catalog.js';
import { PARK, WINGS } from './plaza-size.js';
import { HOODS, cameraGroup } from './plaza.js';
import { groundAt } from './playground.js';
import { buildYard, paintYard } from './playground-scene.js';
import { pieceFor } from './plaza-pieces.js';
import { Character } from './scene-character.js';
import { buildSky, HORIZON, pineGeometry, roundGeometry } from './scene-world.js';
import { Particles } from './scene-fx.js';
import { clamp, damp, disposeTree, mergeColored, rng, roundedBox, wrapAngle } from './scene-util.js';

const FOV = 38;
const MAX_DIST = 46; // the shared camera never pulls back further, so people never get tiny
const SUN = new THREE.Vector3(-0.45, 0.8, 0.4).normalize();
const MAP = { w: 66, d: 58, x: -33, z: -25, px: 28 }; // the painted part of the ground
export const CONFETTI = ['#ff4b3e', '#ffd23c', '#3ea8ff', '#52d869', '#ff7ad1', '#ffffff'];
// Podium places: [x, height, z]. Fourth place claps from the side.
const PODIUM = [[0, 1.25, 4.6], [-1.75, 0.85, 4.75], [1.75, 0.5, 4.75], [3.9, 0, 5.4], [-3.9, 0, 5.4], [5.1, 0, 5], [-5.1, 0, 5], [6.3, 0, 4.6]];
const FONT = '"Arial Rounded MT Bold","Nunito","Trebuchet MS",system-ui,sans-serif';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function paintGround(spots) {
  const canvas = document.createElement('canvas');
  canvas.width = MAP.w * MAP.px; canvas.height = MAP.d * MAP.px;
  const c = canvas.getContext('2d'), r = rng(4);
  c.scale(MAP.px, MAP.px); c.translate(-MAP.x, -MAP.z);
  c.fillStyle = '#74c657'; c.fillRect(MAP.x, MAP.z, MAP.w, MAP.d);
  for (let i = -20; i < 20; i++) { c.fillStyle = i % 2 ? '#7bcd5d' : '#70c153'; c.fillRect(i * 2, MAP.z, 2, MAP.d); } // mown stripes
  for (let i = 0; i < 900; i++) { c.fillStyle = r() < 0.5 ? '#5fb14740' : '#9be07a50'; c.beginPath(); c.ellipse(MAP.x + r() * MAP.w, MAP.z + r() * MAP.d, 0.1 + r() * 0.3, 0.05 + r() * 0.12, 0, 0, 7); c.fill(); }
  // paving: a straight path from the fountain to each neighbourhood, and a short path on to every spot
  const edge = '#c9ab7c', stone = '#f0dcb4';
  const centres = { rackets: [-13.5, 0], games: [13.5, 0], track: [0, -12], racing: [-11, 6.2] };
  const roads = (width, color) => {
    c.strokeStyle = color; c.lineCap = 'round'; c.lineWidth = width;
    for (const s of spots) { const [hx, hz] = centres[s.hood] ?? [0, 0]; c.beginPath(); c.moveTo(hx, hz); c.lineTo(s.x, s.z); c.stroke(); }
    c.lineWidth = width + 0.8;
    for (const [hx, hz] of Object.values(centres)) { c.beginPath(); c.moveTo(0, 0); c.lineTo(hx, hz); c.stroke(); }
    c.beginPath(); c.moveTo(0, 3); c.lineTo(0, 30); c.stroke();
    c.beginPath(); c.arc(0, 0, 3.1, 0, 7); c.lineWidth = width + 0.4; c.stroke();
  };
  roads(2.3, edge); roads(2, stone);
  // a soft patch of the neighbourhood colour under each area
  const tint = { rackets: '#c4501f22', games: '#e08a1e22', track: '#c2410c22', racing: '#b3246b22' };
  WINGS.slice(1).forEach(([x0, x1, z0, z1], i) => { c.fillStyle = Object.values(tint)[i]; c.beginPath(); c.roundRect(x0 + 0.6, z0 + 0.6, x1 - x0 - 1.2, z1 - z0 - 1.2, 3); c.fill(); });
  for (const s of spots) { c.save(); c.translate(s.x, s.z); c.rotate(-s.turn); pieceFor(s.id).paint(c, s.color); c.restore(); }
  paintYard(c);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  texture.onUpdate = () => { canvas.width = canvas.height = 1; texture.onUpdate = null; }; // the graphics card has it now
  return texture;
}

const TROPHY_ICON = '<circle cx="32" cy="32" r="24" fill="#ffc928"/>';
/** Name boards for every sport, in one texture and one mesh. */
function buildSigns(spots) {
  const W = 320, H = 200, cols = 4, rows = Math.ceil(spots.length / cols), canvas = document.createElement('canvas');
  canvas.width = W * cols; canvas.height = H * rows;
  const c = canvas.getContext('2d'), texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  const pos = [], uv = [], idx = [], posts = [];
  spots.forEach((s, i) => {
    const x0 = i % cols * W, y0 = Math.floor(i / cols) * H, name = s.name;
    c.save(); c.translate(x0, y0); c.beginPath(); c.roundRect(4, 4, W - 8, H - 8, 34); c.fillStyle = '#fffdf3'; c.fill();
    c.beginPath(); c.roundRect(14, 14, W - 28, H - 28, 26); c.fillStyle = s.color; c.fill();
    c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `800 ${name.length > 10 ? 40 : 48}px ${FONT}`; c.fillText(name, W / 2, H - 46, W - 44); if (s.soon) { c.font = `800 30px ${FONT}`; c.fillText('Coming soon', W / 2, H - 150, W - 44); } c.restore();
    const icon = new Image();
    icon.onload = () => { c.drawImage(icon, x0 + W / 2 - 54, y0 + 20, 108, 108); texture.needsUpdate = true; };
    icon.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="108" height="108" viewBox="0 0 64 64">${s.icon}</svg>`)}`;
    // Boards at the back stand tall and those at the front stay low, so none of them hides a player.
    const d = Math.hypot(s.x, s.z), out = 3.6, w = 2.8, h = w * H / W, y = 3.3, tip = -0.12;
    const x = s.x + s.x / d * out, z = s.z + s.z / d * out, n = pos.length / 3;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x + u * w / 2, y + v * h / 2 * Math.cos(tip), z + v * h / 2 * Math.sin(tip)); uv.push((x0 + (u + 1) / 2 * W) / canvas.width, 1 - (y0 + (1 - v) / 2 * H) / canvas.height); }
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    for (const k of [-1, 1]) posts.push([new THREE.BoxGeometry(0.1, y, 0.1).translate(x + k * w * 0.32, y / 2, z - 0.09), '#8a5a34']);
    s.board = { x, y: y + h / 2, z };
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide }); m.userData.textures = [texture];
  return { mesh: new THREE.Mesh(g, m), posts };
}

/** Big signs where each path leaves the fountain, naming the neighbourhood. */
function buildHoodSigns() {
  const places = [['rackets', -7.2, 0, Math.PI / 2], ['games', 7.2, 0, -Math.PI / 2], ['track', 0, -7.2, 0], ['racing', -5.6, 4.2, Math.PI * 0.75]];
  const group = new THREE.Group(), colors = { rackets: '#c4501f', games: '#d97706', track: '#c2410c', racing: '#b3246b' };
  for (const [id, x, z, turn] of places) {
    const hood = HOODS.find((h) => h.id === id), canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 128;
    const c = canvas.getContext('2d');
    c.beginPath(); c.roundRect(4, 4, 504, 120, 30); c.fillStyle = '#fffdf3'; c.fill();
    c.beginPath(); c.roundRect(12, 12, 488, 104, 24); c.fillStyle = colors[id]; c.fill();
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 58px ${FONT}`; c.fillText(hood.name, 256, 66, 470);
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }));
    board.position.set(x, 3.4, z); board.rotation.y = turn; group.add(board);
    for (const k of [-1, 1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.4, 0.12), new THREE.MeshLambertMaterial({ color: '#8a5a34' })); post.position.set(x + Math.cos(turn) * k * 1.7, 1.7, z - Math.sin(turn) * k * 1.7); group.add(post); }
  }
  return group;
}

/** `view` is what js/scene.js returns. plaza: from js/plaza.js, for the spots. */
export function createPlazaScene(view, plazaSpots) {
  const spots = plazaSpots.map((s) => { const sport = CATALOG.find((q) => q.id === s.id); return sport ? { ...s, name: sport.name, color: sport.color, icon: sport.icon } : { ...s, icon: s.icon ?? TROPHY_ICON }; });
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(HORIZON, 60, 420);
  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.5, 1500);
  scene.add(new THREE.HemisphereLight(0xeaf6ff, 0x9dbd7c, 1.6));
  const sun = new THREE.DirectionalLight(0xfff1d2, 2.3);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.035; sun.shadow.radius = 2.5;
  Object.assign(sun.shadow.camera, { left: -27, right: 27, top: 27, bottom: -27, near: 5, far: 120 });
  sun.target.position.set(0, 0, 8); sun.position.copy(SUN).multiplyScalar(60).add(sun.target.position);
  scene.add(sun, sun.target);
  const sky = buildSky(SUN); scene.add(sky);
  const fx = new Particles(scene);

  // ---- ground
  const texture = paintGround(spots), ground = new THREE.MeshLambertMaterial({ map: texture });
  ground.userData.textures = [texture];
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(MAP.w, MAP.d).rotateX(-Math.PI / 2).translate(MAP.x + MAP.w / 2, 0, MAP.z + MAP.d / 2), ground);
  lawn.receiveShadow = true; scene.add(lawn);
  const paint = new THREE.MeshLambertMaterial({ vertexColors: true });
  const solid = (parts, cast = true, flat = true) => { const m = new THREE.Mesh(mergeColored(parts, flat), paint); m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m; };

  const r = rng(11), far = [[new THREE.CircleGeometry(420, 40).rotateX(-Math.PI / 2).translate(0, -0.05, 0), '#74c657']];
  for (let i = 0; i < 15; i++) { const a = -Math.PI * 0.98 + i / 14 * Math.PI * 1.96 - Math.PI / 2, d = 95 + r() * 60, s = 26 + r() * 26; far.push([new THREE.SphereGeometry(1, 18, 9).scale(s * 1.5, 7 + r() * 13, s).translate(Math.cos(a) * d, -2, Math.sin(a) * d), ['#66b84e', '#5aab55', '#7cc862'][i % 3]]); }
  solid(far, false, false);

  // ---- set pieces, benches, lamps, bunting: one mesh
  const parts = [], add = (g, c) => parts.push([g, c]);
  const matrix = new THREE.Matrix4();
  for (const s of spots) {
    matrix.makeRotationY(s.turn).setPosition(s.x, 0, s.z);
    pieceFor(s.id).build((g, c) => add(g.applyMatrix4(matrix), c), s.color);
  }
  // hedge round the outside of each neighbourhood
  for (const [x0, x1, z0, z1] of WINGS) {
    for (let x = x0; x <= x1; x += 1.5) for (const z of [z0 - 0.8, z1 + 0.8]) {
      if (WINGS.some((b) => b !== undefined && x > b[0] - 0.5 && x < b[1] + 0.5 && z > b[2] - 0.5 && z < b[3] + 0.5)) continue;
      if (z > 8 && Math.abs(x) < 4) continue;
      add(roundedBox(1.55, 0.75 + r() * 0.12, 0.8, 0.2, 2).translate(x, 0.36, z), r() < 0.5 ? '#3f9b46' : '#48a84d');
    }
    for (let z = z0; z <= z1; z += 1.5) for (const x of [x0 - 0.8, x1 + 0.8]) {
      if (WINGS.some((b) => x > b[0] - 0.5 && x < b[1] + 0.5 && z > b[2] - 0.5 && z < b[3] + 0.5)) continue;
      add(roundedBox(0.8, 0.75 + r() * 0.12, 1.55, 0.2, 2).translate(x, 0.36, z), r() < 0.5 ? '#3f9b46' : '#48a84d');
    }
  }
  const bench = (x, z, turn) => { const g = [[new THREE.BoxGeometry(1.7, 0.09, 0.5).translate(0, 0.48, 0), '#c98a4b'], [new THREE.BoxGeometry(1.7, 0.4, 0.08).rotateX(-0.18).translate(0, 0.82, -0.25), '#c98a4b'], [new THREE.BoxGeometry(0.1, 0.48, 0.46).translate(-0.7, 0.24, 0), '#5b6577'], [new THREE.BoxGeometry(0.1, 0.48, 0.46).translate(0.7, 0.24, 0), '#5b6577']]; matrix.makeRotationY(turn).setPosition(x, 0, z); for (const [q, c] of g) add(q.applyMatrix4(matrix), c); };
  bench(-5.4, -11.6, 0); bench(5.4, -11.6, 0); 
  const lamps = [[-6.1, -2.9], [6.1, -2.9], [-6.1, 2.9], [6.1, 2.9]];
  for (const [x, z] of lamps) { add(new THREE.CylinderGeometry(0.05, 0.08, 3, 8).translate(x, 1.5, z), '#3b4a5e'); add(new THREE.CylinderGeometry(0.16, 0.22, 0.12, 10).translate(x, 0.06, z), '#3b4a5e'); add(new THREE.SphereGeometry(0.21, 12, 9).translate(x, 3.12, z), '#fff3c4'); }
  // bunting between the lamps
  const flags = [], from = V(), to = V(), p = V();
  for (const [a, b] of [[0, 1], [0, 2], [1, 3]]) for (let i = 0; i < 14; i++) {
    from.set(lamps[a][0], 2.95, lamps[a][1]); to.set(lamps[b][0], 2.95, lamps[b][1]);
    const t = (i + 0.5) / 14; p.lerpVectors(from, to, t); p.y -= Math.sin(t * Math.PI) * 0.6;
    const g = new THREE.BufferGeometry(), turn = Math.atan2(to.z - from.z, to.x - from.x), w = 0.17;
    g.setAttribute('position', new THREE.Float32BufferAttribute([p.x - Math.cos(turn) * w, p.y, p.z - Math.sin(turn) * w, p.x, p.y - 0.42, p.z, p.x + Math.cos(turn) * w, p.y, p.z + Math.sin(turn) * w], 3));
    flags.push([g, CONFETTI[i % 5]]);
  }
  const bunting = new THREE.Mesh(mergeColored(flags), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); scene.add(bunting);
  // fountain
  const stone = '#efe6d2', shade = '#cfc3a8';
  const lathe = (list, n = 40) => new THREE.LatheGeometry(list.map(([x, y]) => new THREE.Vector2(x, y)), n);
  add(lathe([[0, 0.1], [2.05, 0.1], [2.05, 0.62], [2.42, 0.62], [2.5, 0.52], [2.44, 0.1], [2.56, 0]]), stone);
  add(lathe([[0.001, 0.1], [0.42, 0.1], [0.26, 0.5], [0.24, 1.15], [1.1, 1.5], [1.18, 1.62], [1.02, 1.6], [0.001, 1.4]], 30), stone);
  add(lathe([[0.18, 1.4], [0.12, 1.95], [0.52, 2.2], [0.56, 2.28], [0.46, 2.27], [0.001, 2.15]], 24), shade);
  solid(parts);
  const yard = buildYard(scene, solid);
  const water = new THREE.MeshPhongMaterial({ color: '#59c3ee', specular: 0xffffff, shininess: 80, emissive: 0x0c4a66 });
  const pools = [[2.07, 0.47], [1.05, 1.56], [0.48, 2.25]].map(([q, y]) => { const m = new THREE.Mesh(new THREE.CircleGeometry(q, 36).rotateX(-Math.PI / 2).translate(0, y, 0), water); scene.add(m); return m; });
  const DROPS = 96, drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.055, 0), new THREE.MeshBasicMaterial({ color: '#e4f8ff' }), DROPS);
  drops.frustumCulled = false; scene.add(drops);
  const jets = Array.from({ length: DROPS }, (_, i) => ({ ring: i % 3, a: r() * 6.283, off: r(), k: 0.9 + r() * 0.2 }));

  // ---- signs
  const signs = buildSigns(spots); scene.add(signs.mesh); solid(signs.posts);
  scene.add(buildHoodSigns());

  // ---- trees, bushes and flowers: instanced
  const o = new THREE.Object3D(), color = new THREE.Color();
  const scatter = (geo, list, cast) => {
    const m = new THREE.InstancedMesh(geo, paint, list.length); m.castShadow = cast; m.frustumCulled = false;
    list.forEach(([x, z, h, w = h, y = 0], i) => { o.position.set(x, y, z); o.rotation.set(0, r() * 6.283, 0); o.scale.set(w, h, w); o.updateMatrix(); m.setMatrixAt(i, o.matrix); const v = 0.88 + r() * 0.24; m.setColorAt(i, color.setRGB(v * 1.02, v, v * 0.94)); });
    scene.add(m); return m;
  };
  const near = [[], []], wood = [[], []];
  for (let i = 0; i < 46; i++) { const a = -Math.PI / 2 + (i / 45 - 0.5) * 4.3, q = 1.24 + r() * 0.28; near[i % 3 ? 1 : 0].push([Math.cos(a) * PARK.rx * q, Math.sin(a) * PARK.rz * (q + 0.16), 4.6 + r() * 2.4]); }
  for (let i = 0; i < 190; i++) { const a = r() * 6.283, d = 38 + r() * 60; if (Math.sin(a) > 0.55) continue; wood[r() < 0.5 ? 0 : 1].push([Math.cos(a) * d * 1.15, Math.sin(a) * d, 6 + r() * 6]); }
  const pine = pineGeometry(), round = roundGeometry();
  scatter(pine, near[0], true); scatter(round, near[1], true); scatter(pine, wood[0], false); scatter(round, wood[1], false);
  const bloom = [[new THREE.IcosahedronGeometry(0.07, 0).translate(0, 0.32, 0), '#ffc21a'], [new THREE.CylinderGeometry(0.012, 0.016, 0.3, 4).translate(0, 0.15, 0), '#3f8f35']];
  for (let i = 0; i < 5; i++) bloom.push([new THREE.IcosahedronGeometry(0.075, 0).scale(1, 0.5, 1).translate(Math.cos(i * 1.257) * 0.1, 0.31, Math.sin(i * 1.257) * 0.1), '#ffffff']);
  const beds = [];
  for (const [cx, cz, n, q] of [[-3.9, -4.6, 26, 1], [3.9, -4.6, 26, 1], [-4.4, 4.7, 20, 0.8], [4.4, 4.7, 20, 0.8], [-13, -12.4, 30, 1.7], [13, -12.4, 30, 1.7]]) for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()); beds.push([cx + Math.cos(a) * d * q * 1.4, cz + Math.sin(a) * d * q * 0.7, 0.8 + r() * 0.5]); }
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

  // ---- people
  const people = new Map();
  let time = 0, partyFor = 0, dead = false, first = true;
  function person(p) {
    let c = people.get(p.id);
    if (!c) { c = new Character(p.avatar, p.color); c.ring.visible = true; c.spin = 0; c.group.rotation.y = 0; people.set(p.id, c); scene.add(c.group); } else { c.setColor(p.color); c.setAvatar(p.avatar); }
    c.used = true;
    return c;
  }
  function walk(p, dt) {
    const c = person(p), g = c.group, jumped = Math.hypot(g.position.x - p.x, g.position.z - p.z) > 3;
    g.position.set(p.x, p.h, p.z); c.ring.position.y = 0.05 + groundAt(p.x, p.z, p.h) - p.h;
    // Heading 0 is away from the camera; nobody to look at means looking at the camera.
    const to = p.emote ? 0 : Number.isFinite(p.face) ? Math.PI - p.face : Math.atan2(camera.position.x - p.x, camera.position.z - p.z);
    if (p.emote === 'dance') c.spin += dt; else c.spin = 0;
    const turn = c.spin % 3.4 > 2.6 ? (c.spin % 3.4 - 2.6) / 0.8 * Math.PI * 2 : 0; // a pirouette now and then
    c.heading = (c.heading ?? to) + wrapAngle(to - (c.heading ?? to)) * (jumped ? 1 : damp(11, dt));
    g.rotation.y = c.heading + turn;
    c.animate(p.emote ?? 'idle', time, dt);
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
    let x0, x1, z0, z1, pitch, head = 2.6;
    if (ceremony) { const wide = Math.max(0, ceremony.length - 4) * 0.6; [x0, x1, z0, z1, pitch] = [-4.6 - wide, 4.9 + wide, 3.4, 5.6, 0.2]; }
    else if (!list.length) { const a = Math.sin(time * 0.12) * 2; [x0, x1, z0, z1, pitch] = [-13 + a, 13 + a, -8, 15, 0.56]; } else {
      const framed = cameraGroup(list).map((i) => list[i]);
      const xs = framed.map((p) => p.x), zs = framed.map((p) => p.z), wide = free.w / free.h > 1.1 ? 9.5 : 7;
      x0 = Math.min(...xs) - 4; x1 = Math.max(...xs) + 4; z0 = Math.min(...zs) - 4; z1 = Math.max(...zs) + 1.6;
      const mx = clamp((x0 + x1) / 2, -20, 20), mz = clamp((z0 + z1) / 2, -14, 21), tall = Math.max(0, ...list.map((p) => p.h));
      head = Math.max(2.6, tall + 2.2);
      x0 = Math.min(x0, mx - wide); x1 = Math.max(x1, mx + wide); z0 = Math.min(z0, mz - 4); z1 = Math.max(z1, mz + 3);
      pitch = 0.44;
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
    const shiftX = (left + right) / 2 * W / 2 - (insets.left + free.w / 2 - W / 2), shiftY = -(low + high) / 2 * H / 2 - (insets.top + free.h / 2 - H / 2);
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

  const wind = { x: 0.7, y: 0.2 };
  /** people: [{id, name, color, avatar, x, z, h, face, speed, emote}]; ceremony: null or [{id, place}] from first to last. */
  function update({ people: list, selected, insets = { left: 0, right: 0, top: 0, bottom: 0 }, ceremony = null, dt, relaxed = false, look = null }) {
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
      o.position.set(Math.cos(j.a) * x, y, Math.sin(j.a) * x); o.rotation.set(0, 0, 0); o.scale.setScalar(1.1 - u * 0.3); o.updateMatrix(); drops.setMatrixAt(i, o.matrix);
    }
    drops.instanceMatrix.needsUpdate = true;
    yard.update(look, list, time, dt);
    for (const b of balloons) b.position.y = b.userData.y + Math.sin(time * 0.35 + b.position.x) * 1.2;
    sky.userData.update(dt, wind); fx.update(dt, wind);

    frameView(list, insets, ceremony, dt);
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
    if (e.t === 'goal') for (const z of [16.8, 21]) fx.emit(45, { x: e.side ? -4.4 : -17.6, y: 0.4, z }, { colors: CONFETTI, speed: 3, up: 9, size: 0.14, life: 2.4, gravity: 5, drag: 1.1, flat: 0.25 });
    else if (e.t === 'bell') { yard.ring(); fx.emit(70, { x: 9.3, y: 5, z: 16.4 }, { colors: CONFETTI, speed: 3, up: 7, size: 0.13, life: 2.6, gravity: 5, drag: 1.1, flat: 0.25 }); } else if (e.t === 'bounce' && p) yard.dip(p.x, p.z);
    else if (e.t === 'over') burst(0.8);
  }
  return { update, above, burst, event, dispose, debug: { scene, camera, people } };
}
