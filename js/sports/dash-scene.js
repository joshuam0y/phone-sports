// The side-scroller on the big screen: real 3D, seen from the side, one picture for everybody who sits here. Draws the plain frames of
// dash-core.js. The way ahead (z in the core) is x here, the lanes are z.
import { THREE, Stage, createCharacter, at, box, cyl, clamp, damp, mergeColored, roundedBox, pose, runPose, rng, FONT } from './baseball-kit.js';
import { paintSky, painted } from './scenery.js';
import { CSS } from './pane-ui.js';
import { R, VIEW, isTaken, laneOf, walkAt, worthOf } from './dash-core.js';
import { shift, TILE } from './runner-core.js';
import { JET, jetAt } from './dash-items.js';

const LOOK = {
  pier: { sky: [[0, '#3fa9d8'], [0.45, '#8fd8e6'], [0.62, '#ffd9cf'], [1, '#ffd9cf']], fog: 0xbfe3ea, light: { sky: 0xffffff, ground: 0xe6b8c8, ambient: 2.2, sun: 0xfff0d2, power: 2 }, floor: ['#ffe6cf', '#ffd0bd'], trim: '#25bcc0', under: '#a9769b', mover: '#7ee0d2', shelf: '#ffb3c8', tile: '#d9c6f5', spring: '#ff86b4', coin: '#ffc83d', boost: '#ff6fa9', wave: '#22b3c6' },
  roofs: { sky: [[0, '#140f38'], [0.4, '#3a1f6b'], [0.6, '#8c2f7e'], [0.7, '#e0608c'], [1, '#e0608c']], fog: 0x4a2470, light: { sky: 0xc9b8ff, ground: 0x7a3f8c, ambient: 1.9, sun: 0xff9fd0, power: 1.3 }, floor: ['#4a3f86', '#573f8a'], trim: '#ff5fae', under: '#2a2154', mover: '#2fc4c9', shelf: '#7a55c7', tile: '#9a7fe0', spring: '#ff86b4', coin: '#ffe07a', boost: '#22b8c4', wave: '#7a55e0' },
};
const LINE = `.dash-ui .sum{position:absolute;left:50%;top:20px;transform:translateX(-50%);display:flex;gap:26px;align-items:center;padding:8px 26px;border-radius:99px;background:#1c1530c0;font-size:clamp(24px,4.6vh,50px);white-space:nowrap} .dash-ui .sum i{display:inline-block;width:.8em;height:.8em;margin-right:.3em;border-radius:50%;background:#ffd36b;box-shadow:inset 0 0 0 .13em #fff3c4;vertical-align:-.08em} .dash-ui .each{position:absolute;left:18px;top:18px;display:grid;gap:5px;font-size:clamp(17px,2.7vh,30px)} .dash-ui .each span{display:flex;gap:.6em;justify-content:space-between;padding:.12em .8em;border-radius:99px;background:#1c1530c0;box-shadow:inset .4em 0 0 var(--c)} .dash-ui .hint{position:absolute;left:0;right:0;bottom:8%;text-align:center;font-size:clamp(26px,5vh,54px)}`;

export function createDashScene(canvas, { players, level, world }) {
  const L = LOOK[level.id], night = level.id === 'roofs', st = new Stage(canvas, { fov: 34, far: 320, sky: L.fog }), { scene, renderer, camera } = st, r = rng(77), sky = paintSky(st, L.sky), END = level.end, water = world.sea + 1.6;
  renderer.shadowMap.enabled = false; scene.fog = new THREE.Fog(L.fog, 70, 260); st.light({ ...L.light, from: [-10, 26, 24], map: 16 }); st.sun.castShadow = false;
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true }), Q = { x: 0, y: 0, z: 0 };

  // ---- the level: what stands still is merged in stretches
  const chunks = new Map(), still = (z, list, lit = false) => { const k = `${Math.floor(z / 40)}/${lit}`; if (!chunks.has(k)) chunks.set(k, { list: [], lit }); chunks.get(k).list.push(...list); };
  const slab = (p) => { const top = p.look === 'floor' ? L.floor[p.id % 2] : L[p.look], b = [[roundedBox(p.d, p.h, p.w, Math.min(0.14, p.h / 3), 2).translate(0, -p.h / 2, 0), top]];
    if (p.look === 'mover') b.push([box(p.d - 0.4, 0.12, 0.1, 0, -p.h / 2, p.w / 2), '#ffffff'], [box(p.d * 0.5, 0.3, p.w * 0.5, 0, -p.h - 0.1, 0), L.under]);
    if (p.look === 'tile') b.push([box(p.d * 0.6, 0.04, p.w * 0.6, 0, 0.012, 0), '#f4ecff']);
    if (p.look === 'boost') for (let x = -p.d / 2 + 0.7; x < p.d / 2 - 0.4; x += 1.2) for (const s of [-1, 1]) b.push([box(1, 0.05, 0.3, 0, 0, 0).rotateY(s * 0.75).translate(x, 0.03, s * 0.36), '#fff6d8']);
    if (p.look === 'spring') b.push([cyl(0.8, 0.95, 0.24, 0, 0, 0, 22), '#fff0f6'], [cyl(0.55, 0.55, 0.08, 0, 0.13, 0, 22), '#ff5f8f']);
    return b; };
  const moving = [], tiles = [];
  for (const p of level.pieces) {
    if (p.move || p.tile) { const m = st.solid(slab(p)); m.position.set(p.z, p.y, 0); (p.tile ? tiles : moving).push({ p, m }); continue; }
    still(p.z, slab(p).map(([g, c]) => [g.translate(p.z, p.y, 0), c])); if (p.look !== 'floor') continue;
    const a = p.z - p.d / 2, front = p.w / 2;
    still(p.z, [[box(p.d - 0.1, 0.16, 0.08, p.z, p.y - 0.12, front + 0.02), L.trim]], night);
    if (night) { // a house, its windows on
      const deep = 22; still(p.z, [[box(p.d - 0.5, deep, p.w - 0.4, p.z, p.y - 1 - deep / 2, 0), L.under]]);
      for (let x = a + 1.2; x < a + p.d - 1; x += 1.7) for (let k = 0; k < 6; k++) if (r() > 0.45) still(p.z, [[box(0.8, 1.05, 0.05, x, p.y - 2.4 - k * 2, front - 0.17), ['#ffd08a', '#ff8fc0', '#7fe3e0'][Math.floor(r() * 3)]]], true);
      if (r() > 0.4) still(p.z, [[box(1.6, 1.1, 1, p.z + 2, p.y + 0.55, -4.2 + 2.2), '#6a5aa8'], [cyl(0.4, 0.4, 0.1, p.z + 2, p.y + 1.15, -2, 14), '#b9a8f0']]);
    } else { // posts, a rail behind, a sunshade here and there
      for (let x = a + 1; x < a + p.d; x += 4.5) for (const s of [-1, 1]) still(p.z, [[cyl(0.17, 0.22, 12, x, p.y - 7, s * (front - 0.5), 8), L.under]]);
      for (let x = a + 0.3; x < a + p.d; x += 2.2) still(p.z, [[cyl(0.06, 0.06, 0.9, x, p.y + 0.45, -front + 0.15, 6), '#fffaf3']]); still(p.z, [[box(p.d - 0.4, 0.09, 0.09, p.z, p.y + 0.92, -front + 0.15), '#fffaf3']]);
      if (p.d > 11 && r() > 0.35) { const x = p.z + (r() - 0.5) * p.d * 0.4, c = r() > 0.5 ? '#ff8fb8' : '#36c9c4'; still(p.z, [[cyl(0.05, 0.05, 3, x, p.y + 1.5, -front - 1.4, 6), '#fffaf3'], [new THREE.ConeGeometry(1.7, 0.8, 10).translate(x, p.y + 3.1, -front - 1.4), c]]); }
    }
  }
  // flags to start again at, and the gate at the end
  const flags = level.checks.map((c, i) => { still(c.z, [[cyl(0.08, 0.1, 3.2, c.z, c.y + 1.6, -1.9, 8), '#fffaf3']]); const m = st.solid([[at(new THREE.ConeGeometry(0.42, 1.1, 3), 0.55, 0, 0, 0, 0, -Math.PI / 2), '#ffffff']], { material: new THREE.MeshLambertMaterial({ vertexColors: true, color: '#9d94b8' }) }); m.position.set(c.z, c.y + 2.8, -1.9); return { m, i }; });
  { const y = level.last.y, x = level.flag; still(x, [...[-1, 1].map((s) => [cyl(0.2, 0.26, 5, x, y + 2.5, s * 2.2, 12), '#ff7fb0']), [box(0.4, 0.4, 5, x, y + 5, 0), '#25bcc0'], ...Array.from({ length: 12 }, (_, i) => [box(0.6, 0.05, 0.8, x + (i % 2 ? 0.3 : -0.3), y + 0.03, -2 + Math.floor(i / 2) * 0.8), (i + Math.floor(i / 2)) % 2 ? '#2f2154' : '#ffffff'])]);
    const map = painted(512, 160, (g) => { g.fillStyle = '#43306e'; g.beginPath(); g.roundRect(4, 4, 504, 152, 40); g.fill(); g.fillStyle = '#fff'; g.font = `800 96px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('FINISH', 256, 86); }), mat = new THREE.MeshBasicMaterial({ map, transparent: true }); mat.userData.textures = [map]; const m = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.4), mat); m.position.set(x, y + 6.1, 0); scene.add(m); }
  // ---- far behind: a sea with hotels along it, or a town at night. They go by more slowly because they are far away.
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(END + 700, 500).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: night ? '#2b1d5c' : '#3fb6c6', emissive: night ? '#2a1450' : '#1c6f86', emissiveIntensity: 0.4 })); sea.position.set(END / 2, night ? water - 16 : water, -200); scene.add(sea);
  const orb = new THREE.Mesh(new THREE.CircleGeometry(night ? 9 : 11, 40), new THREE.MeshBasicMaterial({ color: night ? '#ffc4dc' : '#fff6d6', fog: false, depthWrite: false })); orb.renderOrder = -5; scene.add(orb);
  for (let x = -60; x < END + 90; x += night ? 9 : 17) {
    const w = 6 + r() * 7, h = (night ? 22 : 9) + r() * (night ? 26 : 15), z = -(night ? 26 : 74) - r() * 40, y = night ? water - 14 : water, c = night ? ['#33286b', '#42307c', '#2b2160'][Math.floor(r() * 3)] : ['#ffc7b3', '#f7b3cb', '#a6e2da', '#cdbcf2', '#ffe3c8'][Math.floor(r() * 5)];
    still(x, [[box(w, h, 8, x, y + h / 2, z), c], [box(w + 0.7, 0.6, 8.6, x, y + h, z), night ? '#5a4496' : '#fff5ee']]);
    if (night) { for (let k = 0; k < 14; k++) still(x, [[box(0.7, 0.9, 0.1, x + (Math.floor(r() * 5) - 2) * w * 0.18, y + h - 1.8 - Math.floor(r() * 12) * 1.7, z + 4.05), r() > 0.5 ? '#ffcf8f' : '#ff86c0']], true); if (r() > 0.5) still(x, [[box(w + 0.8, 0.22, 0.1, x, y + h + 0.05, z + 4.4), r() > 0.5 ? '#3fe0e0' : '#ff5fae']], true); }
    else for (let k = 2; k < h - 1; k += 2.6) still(x, [[box(w * 0.8, 0.9, 0.1, x, y + k, z + 4.05), '#7fb9cf']]);
  }
  if (!night) for (let x = -20; x < END + 40; x += 15) { const z = -9 - r() * 8, h = 8 + r() * 3, parts = [[cyl(2.6, 3.4, 1.6, x, water + 0.2, z, 14), '#ffe6cf'], [at(cyl(0.18, 0.27, h, 0, 0, 0, 7), x, water + h / 2, z, 0, 0, 0.05), '#c79ab0']]; for (let i = 0; i < 7; i++) parts.push([new THREE.ConeGeometry(0.5, 3.3, 4).scale(1, 1, 0.25).translate(0, 1.65, 0).rotateX(1.95).rotateY(i / 7 * 6.28).translate(x - h * 0.025, water + h, z), i % 2 ? '#2fae9e' : '#4fcab4']); still(x, parts); }
  for (const { list, lit } of chunks.values()) st.solid(list, lit ? { material: glow } : {});

  // ---- coins, creatures
  const O = new THREE.Object3D(), coins = new THREE.InstancedMesh(mergeColored([[at(cyl(0.34, 0.34, 0.1, 0, 0, 0, 20), 0, 0, 0, Math.PI / 2), L.coin], [at(cyl(0.2, 0.2, 0.13, 0, 0, 0, 16), 0, 0, 0, Math.PI / 2), '#fff3c4']]), night ? glow : st.paint, level.coins.length); coins.frustumCulled = false; scene.add(coins);
  const shine = new THREE.Shape(); for (let i = 0; i < 10; i++) { const q = i % 2 ? 0.34 : 0.78, a = i * Math.PI / 5; shine[i ? 'lineTo' : 'moveTo'](Math.sin(a) * q, Math.cos(a) * q); } shine.closePath();
  const stars = level.stars.map((c) => { const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shine, { depth: 0.18, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 }).translate(0, 0, -0.09), new THREE.MeshBasicMaterial({ color: '#ffd93d' })); m.position.set(c.z, c.y, 0.4); scene.add(m); return m; });
  // the wave: a tall curl with foam on its lip, water behind it
  const curl = new THREE.Shape(); curl.moveTo(-60, -14); curl.lineTo(-60, 5.4); curl.lineTo(-6, 5.6); curl.bezierCurveTo(-3.4, 6.2, -0.6, 7, 1.5, 5); curl.bezierCurveTo(2.3, 4.2, 2.2, 3.4, 1.7, 3); curl.bezierCurveTo(1.4, 4.2, -0.4, 4.9, -1.6, 3.4); curl.bezierCurveTo(-2.7, 1.8, -1.6, -2, 0.4, -3.4); curl.lineTo(0.4, -14);
  const foam = []; for (let k = 0; k < 40; k++) { const u = k / 39, x = u < 0.55 ? -9 + u / 0.55 * 9 : 0 + Math.sin((u - 0.55) * 3.4) * 1.9, y = u < 0.55 ? 5.6 + u * 1.4 : 6.2 - (u - 0.55) ** 2 * 15; for (const z of [-3.5, -1.2, 1.2, 3.6]) foam.push([new THREE.IcosahedronGeometry(0.34 + r() * 0.36, 1).translate(x + r() * 0.4, y + r() * 0.3, z + (r() - 0.5) * 2), r() > 0.3 ? '#ffffff' : '#d5f6fa']); }
  const wave = new THREE.Group(); wave.add(new THREE.Mesh(new THREE.ExtrudeGeometry(curl, { depth: 9, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -5), new THREE.MeshPhongMaterial({ color: L.wave, emissive: L.wave, emissiveIntensity: 0.28, transparent: true, opacity: 0.93, shininess: 90, side: THREE.DoubleSide })), new THREE.Mesh(mergeColored(foam), night ? glow : st.paint)); wave.visible = false; scene.add(wave);
  const body = night ? [[roundedBox(1.35, 0.8, 0.7, 0.16, 3).translate(0, 0.62, 0), '#ff6fa9'], ...[-1, 1].flatMap((s) => [[at(cyl(0.25, 0.25, 0.08, 0, 0, 0, 18), s * 0.36, 0.62, 0.36, Math.PI / 2), '#2a2154'], [at(cyl(0.1, 0.1, 0.12, 0, 0, 0, 12), s * 0.36, 0.62, 0.38, Math.PI / 2), '#7ff0ea'], [box(0.3, 0.2, 0.44, s * 0.34, 0.1, 0.04), '#ffd36b']]), [box(0.9, 0.08, 0.1, 0, 1.16, 0), '#ffd36b']] // a loudspeaker out for a walk
    : [[new THREE.SphereGeometry(0.6, 20, 14).scale(1, 0.85, 1).translate(0, 0.62, 0), '#ff9f7a'], [new THREE.SphereGeometry(0.42, 16, 10).scale(1, 0.5, 1).translate(0, 1.02, 0), '#ffe0b8'], ...[-1, 1].flatMap((s) => [[box(0.36, 0.2, 0.1, s * 0.22, 0.72, 0.56), '#2f2154'], [new THREE.SphereGeometry(0.17, 10, 8).scale(1.4, 0.8, 1.2).translate(s * 0.28, 0.12, 0.1), '#25bcc0']]), [box(0.14, 0.06, 0.1, 0, 0.75, 0.58), '#2f2154']]; // a peach with sunglasses
  const walkers = level.walkers.map((w) => { const m = st.solid(body.map(([g, c]) => [g.clone(), c])); m.position.set(w.z, w.y, 0.3); return { w, m, flat: 0 }; }); body.forEach(([g]) => g.dispose());

  // ---- gifts, water jets, peels and balloons
  const gift = (k) => [[roundedBox(0.86 * k, 0.8 * k, 0.86 * k, 0.09 * k, 2), night ? '#ff6fb5' : '#ff7fb0'], [box(0.2 * k, 0.84 * k, 0.9 * k, 0, 0, 0), '#fff3c4'], [box(0.9 * k, 0.84 * k, 0.2 * k, 0, 0, 0), '#fff3c4'], ...[-1, 1].map((s) => [at(new THREE.TorusGeometry(0.17 * k, 0.06 * k, 8, 14), s * 0.17 * k, 0.54 * k, 0, 0, 0, s * 0.5), '#ffd93d'])];
  const gifts = level.boxes.map((b) => { const m = st.solid(gift(1)); m.position.set(b.z, b.y, 0.4); return { b, m, gone: 0 }; });
  const water3 = new THREE.MeshBasicMaterial({ color: night ? '#9fe9ff' : '#e6fbff', transparent: true, opacity: 0.72, depthWrite: false }), jets = level.jets.map((j) => { st.solid([[cyl(0.78, 0.86, 0.1, j.z, j.y + 0.04, 0.2, 22), '#8d7bd0'], [cyl(0.56, 0.56, 0.05, j.z, j.y + 0.1, 0.2, 20), '#2c2458']]); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.42, 1, 14, 1).translate(0, 0.5, 0), water3); m.position.set(j.z, j.y + 0.1, 0.2); scene.add(m); return { j, m, h: 0 }; });
  const skin = () => { const m = st.solid([0, 1, 2, 3].map((i) => [new THREE.SphereGeometry(0.3, 10, 6).scale(1.5, 0.28, 0.5).translate(0.32, 0.06, 0).rotateY(i * Math.PI / 2 + 0.4), i % 2 ? '#ffe14d' : '#ffd21f']).concat([[cyl(0.08, 0.12, 0.3, 0, 0.2, 0, 8), '#ffe14d']])); m.visible = false; return m; }, skins = Array.from({ length: 8 }, skin);
  const flying = Array.from({ length: 6 }, () => { const m = st.solid([[new THREE.SphereGeometry(0.34, 16, 12), '#39c6ff'], [new THREE.ConeGeometry(0.12, 0.16, 8).translate(0, 0.38, 0), '#1f9fe0']]); m.visible = false; return m; });

  // ---- the people
  const shade = new THREE.CircleGeometry(0.46, 20).rotateX(-Math.PI / 2), ball = new THREE.SphereGeometry(1.25, 24, 16);
  const tag = (name, color) => { const map = painted(256, 64, (g) => { g.font = `800 38px ${FONT}`; const w = Math.min(244, g.measureText(name).width + 34); g.fillStyle = '#1c1530d0'; g.beginPath(); g.roundRect(128 - w / 2, 4, w, 56, 28); g.fill(); g.lineWidth = 5; g.strokeStyle = color; g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 128, 34, 226); }), mat = new THREE.SpriteMaterial({ map, depthTest: false, transparent: true }); mat.userData.textures = [map]; const s = new THREE.Sprite(mat); s.renderOrder = 40; s.scale.set(2.5, 0.62, 1); scene.add(s); return s; };
  const cast = players.map((p, i) => {
    const c = createCharacter(p.avatar, p.color); scene.add(c.group); const flatMat = (o) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, ...o });
    const under = new THREE.Mesh(shade, flatMat({ color: '#2a1a4a', opacity: 0.4, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8 })), bubble = new THREE.Mesh(ball, flatMat({ color: '#d9f7ff', opacity: 0.32 })), rim = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.3, 36), flatMat({ color: p.color, opacity: 0.95 })); scene.add(under, bubble, rim); bubble.renderOrder = 20; rim.renderOrder = 21;
    return { i, c, under, bubble, rim, tag: tag(p.name.slice(0, 14), p.color), held: st.solid(gift(0.42)), look: JSON.stringify(p.avatar), turn: 1.2, leg: r() * 6, squash: 0, row: null, x: 0, y: 0 };
  });
  function person(m, row, t, dt) {
    const { c } = m, x = m.x = row[R.z], y = m.y = row[R.y], z = laneOf(m.i), v = row[R.vz], out = row[R.out] > 0.5; m.row = row;
    const look = JSON.stringify(players[m.i].avatar); if (look !== m.look) { m.look = look; c.setAvatar(players[m.i].avatar); }
    const want = row[R.done] || out ? 0 : v > 0.4 ? 1.25 : v < -0.4 ? -1.25 : m.turn > 0 ? 0.9 : -0.9; m.turn += (want - m.turn) * damp(12, dt); m.squash = Math.max(0, m.squash - dt * 5);
    c.group.position.set(x, y, z); c.group.rotation.set(0, m.turn, 0); c.group.scale.set(1 + m.squash * 0.12, 1 - m.squash * 0.16, 1 + m.squash * 0.12); const star = row[R.star] > 0.5, wear = Math.round(row[R.wear]), fast = wear % 2 === 1, pull = wear > 1; c.group.visible = !(row[R.safe] > 0.5 && !out && !star && !fast && Math.sin(st.time * 26) > 0.5);
    if (row[R.done]) pose(c, { right: [-0.5, 1.5 + Math.sin(t * 9) * 0.12, 0.1], left: [0.5, 1.5 - Math.sin(t * 9) * 0.12, 0.1], lift: Math.abs(Math.sin(t * 5)) * 0.25, head: [-0.12, 0] });
    else if (out) pose(c, { right: [-0.6, 1.3, 0.2], left: [0.6, 1.3, 0.2], legs: [[0.4, -0.2], [-0.2, 0.2]], drop: 0 });
    else if (row[R.air] > 0.5) { const up = row[R.vy] > 0; pose(c, { lean: 0.12, right: up ? [-0.42, 1.45, 0.3] : [-0.62, 1.2, 0.1], left: up ? [0.42, 1.2, 0.25] : [0.62, 1.2, 0.1], legs: up ? [[0.95, -0.05], [-0.45, 0.05]] : [[0.45, -0.1], [-0.15, 0.1]], drop: 0, head: [-0.1, 0] }); }
    else if (Math.abs(v) > 0.5) { m.leg += dt * clamp(Math.abs(v) / 6.4, 0.45, 1.25); runPose(c, m.leg, 1); }
    else pose(c, { lean: 0.05 + Math.sin(t * 2 + m.i) * 0.02, right: [-0.44, 0.66, 0.14], left: [0.44, 0.66, 0.14] });
    m.held.visible = row[R.item] > 0.5 && !out && !row[R.done]; m.held.position.set(x - 0.75, y + 1.75 + Math.sin(t * 4 + m.i) * 0.06, z + 0.3); m.held.rotation.y = t * 2;
    m.bubble.visible = out; m.rim.visible = out || star || pull; m.rim.scale.setScalar(pull && !star && !out ? 1.15 + Math.sin(t * 8) * 0.12 : 1); if (fast && Math.random() < dt * 60) st.fx.emit(1, { x: x - 0.3, y: y + 0.15, z }, { colors: ['#ffd36b', '#ff7a5c', '#fff3c4'], speed: 1.4, up: 0.4, size: 0.24, life: 0.4, gravity: -1 }); m.rim.material.color.set(star ? ['#ffd93d', '#ff5aa5', '#39f0e2', '#b98bff'][Math.floor(t * 9 + m.i) % 4] : players[m.i].color); if (star && Math.random() < dt * 40) st.fx.emit(1, { x: x - 0.4, y: y + 0.3 + Math.random() * 1.2, z }, { colors: ['#ffd93d', '#ff86b4', '#9fe6dc', '#fff'], speed: 0.6, up: 1, size: 0.2, life: 0.6, gravity: 0 }); m.bubble.position.set(x, y + 0.9, z); m.rim.position.set(x, y + 0.9, z + 0.1); m.tag.position.set(x, y + (out ? 2.7 : 2.4) + (m.i % 3) * 0.12, z);
  }

  // ---- words, camera
  const ui = document.createElement('div'); ui.className = 'kart-ui dash-ui'; const css = document.createElement('style'); css.textContent = CSS + LINE; ui.append(css); canvas.after(ui);
  const el = (cls, parent = ui, name = 'div') => { const e = document.createElement(name); e.className = cls; parent.append(e); return e; }, count = el('count t'), late = el('late t'), hint = el('hint t'), sum = el('sum'), clock = el('', sum, 'span'), all = el('', sum, 'span'), icon = el('', all, 'i'), many = el('', all, 'b'), each = el('each'), big = el('big t'); icon.ariaHidden = 'true';
  const rows = players.length > 1 ? players.map((p) => { const e = el('', each, 'span'), b = document.createElement('b'), n = document.createElement('b'); b.textContent = p.name.slice(0, 14); e.style.setProperty('--c', p.color); e.append(b, n); return n; }) : [];
  const say = (e, v) => { if (e.textContent !== v) e.textContent = v; }, flash = (v) => { big.textContent = v; big.classList.remove('go'); void big.offsetWidth; big.classList.add('go'); };
  const total = level.coins.reduce((n, c) => n + worthOf(c), 0); let cam = null, H = 1, W = 1;
  function resize() { st.resize(); W = canvas.clientWidth || canvas.width || 1280; H = canvas.clientHeight || canvas.height || 720; ui.style.cssText = `left:${canvas.offsetLeft}px;top:${canvas.offsetTop}px;right:auto;bottom:auto;width:${W}px;height:${H}px;--u:${clamp(Math.min(H / 760, W / 900), 0.42, 1.25)}px`; const own = getComputedStyle(canvas); if (own.position === 'fixed') ui.style.position = 'fixed'; if (own.zIndex !== 'auto') ui.style.zIndex = own.zIndex; }
  resize();
  function follow(f, dt, mine) {
    const list = f.r.filter((row) => (!mine || mine.has(Math.round(row[0]))) && !row[R.out] && f.on[Math.round(row[0])]), going = list.filter((row) => !row[R.done]), use = going.length ? going : list;
    // At a friend's computer the picture stays with the people who sit there.
    let x = f.focus, y = cam?.y ?? 1; if (use.length) { const front = use.reduce((a, b) => (b[R.z] > a[R.z] ? b : a)); if (mine || !going.length) x = front[R.z] + 1; if (front[R.air] < 0.5 || Math.abs(front[R.y] - y) > 2.6) y = front[R.y]; }
    if (!cam || Math.abs(cam.x - x) > 25) cam = { x, y }; cam.x += (x - cam.x) * damp(8, dt); cam.y += (y - cam.y) * damp(3.2, dt);
    const half = VIEW.back - 1.5, tan = Math.tan(17 * Math.PI / 180), far = Math.max(half / (tan * W / H), 17); camera.position.set(cam.x + 1.5, cam.y + 5.2, far); camera.lookAt(cam.x + 1.5, cam.y + 2.1, 0); camera.fov = 34; camera.aspect = W / H; camera.updateProjectionMatrix(); orb.position.set(camera.position.x + (night ? 38 : -36), camera.position.y + (night ? 12 : 14), -200);
  }
  const point = (m, up = 0) => ({ x: m.x, y: m.y + up, z: laneOf(m.i) });
  return {
    stage: st,
    event(kind, text, who) {
      if (kind === 'go') flash('GO!'); if (kind === 'check') flash('Checkpoint!'); const m = cast[who]; if (!m) return;
      if (kind === 'coin') st.fx.emit(5, point(m, 1.1), { colors: ['#fff3c4', L.coin], speed: 2, up: 2.4, size: 0.13, life: 0.4 });
      if (kind === 'big') { st.fx.emit(16, point(m, 1.3), { colors: ['#fff3c4', L.coin, '#fff'], speed: 4, up: 4, size: 0.18, life: 0.6 }); flash('+5'); }
      if (kind === 'star') { flash('Super star!'); st.fx.emit(40, point(m, 1.3), { colors: ['#ffd93d', '#ff5aa5', '#39f0e2', '#fff'], speed: 6, up: 5, size: 0.22, life: 1, gravity: 5 }); }
      if (kind === 'bounce' || kind === 'boing') { m.squash = 1; st.fx.ring(point(m), 2, '#fff0f6', 0.4); if (kind === 'boing') { const w = walkers.reduce((a, b) => (Math.abs(b.m.position.x - m.x) < Math.abs(a.m.position.x - m.x) ? b : a)); w.flat = 1; } }
      if (kind === 'box') { const q = gifts.reduce((a, b) => (Math.abs(b.b.z - m.x) < Math.abs(a.b.z - m.x) ? b : a)); q.gone = 0.55; st.fx.emit(18, { x: q.b.z, y: q.b.y, z: 0.4 }, { colors: ['#ff7fb0', '#fff3c4', '#ffd93d', '#9fe6dc'], speed: 4, up: 3, size: 0.17, life: 0.6 }); }
      if (kind === 'splat') st.fx.emit(34, point(m, 1.1), { colors: ['#39c6ff', '#e6fbff', '#9fe9ff'], speed: 5, up: 4, size: 0.24, life: 0.8, gravity: 12 });
      if (kind === 'slip') st.fx.emit(12, point(m, 0.3), { colors: ['#ffe14d', '#fff'], speed: 4, up: 3, size: 0.16, life: 0.5 });
      if (kind === 'swap') { for (const q of cast) if (q.row && !q.row[R.out]) st.fx.ring(point(q), 2.2, '#b98bff', 0.5); flash('Swap!'); }
      if (kind === 'jet') { m.squash = 1; st.fx.emit(16, point(m), { colors: ['#e6fbff', '#9fe9ff'], speed: 3, up: 7, size: 0.2, life: 0.6, gravity: 12 }); }
      if (kind === 'hit') st.fx.emit(12, point(m, 0.9), { colors: ['#ffd36b', '#fff', '#ff8f7a'], speed: 4, up: 4, size: 0.16, life: 0.5 });
      if (kind === 'splash') st.fx.emit(20, point(m, 1), { colors: ['#e8fbff', '#9fe6dc', '#7fdbe6'], speed: 3, up: 7, size: 0.24, life: 0.8, gravity: 14 });
      if (kind === 'pop') st.fx.emit(16, point(m, 0.9), { colors: ['#ffffff', '#d9f7ff'], speed: 4, up: 1.5, size: 0.14, life: 0.45 });
      if (kind === 'home') { for (const s of [-1, 1]) st.fx.emit(26, { x: m.x + s * 2, y: m.y + 3, z: 0 }, { colors: ['#ff86b4', '#ffd36b', '#9fe6dc', '#fff', '#c9b2f2'], speed: 3, up: 6, size: 0.16, life: 2, gravity: 4, drag: 1.2, flat: 0.3 }); flash('You made it!'); }
    },
    /** mine: the seats of the people at this computer, or null for one picture of everybody. */
    render(f, dt, mine = null) {
      st.time += dt; st.fx.update(dt, { x: 0, y: 0 }); if (st.tune()) resize(); const T = st.time;
      for (const { p, m } of moving) { shift(p, f.t, Q); m.position.set(p.z + Q.z, p.y + Q.y, 0); }
      const down = new Map(f.tiles); for (const { p, m } of tiles) { const a = down.has(p.id) ? f.t - down.get(p.id) : 99, fall = a > TILE.shake && a < TILE.back; m.visible = !fall || a < TILE.shake + 1; m.position.set(p.z + (a < TILE.shake ? Math.sin(a * 70) * 0.05 : 0), p.y - (fall ? (a - TILE.shake) ** 2 * 14 : 0), 0); }
      for (const q of walkers) { const x = walkAt(q.w, f.t), way = walkAt(q.w, f.t + 0.05) > x ? 1 : -1; q.flat = Math.max(0, q.flat - dt * 2.4); q.m.position.set(x, q.w.y + Math.abs(Math.sin(T * 7)) * 0.07, 0.3); q.m.rotation.set(0, way * 0.5, Math.sin(T * 7) * 0.07); q.m.scale.set(1 + q.flat * 0.3, 1 - q.flat * 0.55, 1 + q.flat * 0.3); }
      level.coins.forEach((c, n) => { O.position.set(c.z, c.y + Math.sin(T * 3 + n) * 0.06, 0.4); O.rotation.set(0, T * 2.6 + n * 0.4, 0); O.scale.setScalar(isTaken(f.coins, n) ? 0 : c.big ? 1.9 : 1); O.updateMatrix(); coins.setMatrixAt(n, O.matrix); }); coins.instanceMatrix.needsUpdate = true;
      stars.forEach((m, n) => { m.visible = Math.floor(f.stars / 2 ** n) % 2 === 0; m.rotation.y = T * 2.4; m.scale.setScalar(1 + Math.sin(T * 5) * 0.08); });
      for (const q of gifts) { q.gone = Math.max(0, q.gone - dt); q.m.visible = !q.gone; q.m.position.y = q.b.y + Math.sin(T * 2.6 + q.b.z) * 0.1; q.m.rotation.y = T * 1.3 + q.b.z; }
      for (const q of jets) { const want = jetAt(q.j, f.t) * JET.tall * 1.25; q.h += (want - q.h) * damp(want > q.h ? 16 : 9, dt); q.m.visible = q.h > 0.08; q.m.scale.set(1 + Math.sin(T * 23) * 0.06, Math.max(0.05, q.h), 1); if (want > 2 && Math.abs(q.j.z - (cam?.x ?? 0)) < 20 && Math.random() < dt * 30) st.fx.emit(1, { x: q.j.z, y: q.j.y + q.h, z: 0.3 }, { colors: ['#ffffff', '#c9f3ff'], speed: 2.4, up: 2.4, size: 0.2, life: 0.5, gravity: 12 }); }
      skins.forEach((m, i) => { const p = f.peels[i]; m.visible = Boolean(p); if (p) { m.position.set(p[0], p[1], 0.5); m.rotation.y = i; } });
      flying.forEach((m, i) => { const s = f.shots[i], a = s && f.r[Math.round(s[0])], b = s && f.r[Math.round(s[1])]; m.visible = Boolean(a && b); if (m.visible) { const u = clamp(s[2], 0, 1); m.position.set(a[R.z] + (b[R.z] - a[R.z]) * u, a[R.y] + 1.6 + (b[R.y] - a[R.y] - 0.5) * u + Math.sin(u * Math.PI) * 1.8, 0.8); m.rotation.z = u * 8; } });
      wave.visible = f.ph !== 'intro' && f.t > 1; wave.position.set(f.wave - 1.6 + Math.sin(T * 2.1) * 0.25, (cam?.y ?? 0) - 1.6 + Math.sin(T * 1.7) * 0.25, 0); wave.rotation.z = Math.sin(T * 1.3) * 0.02;
      let best = -1; for (const row of f.r) { const m = cast[Math.round(row[0])]; if (!m) continue; best = Math.max(best, row[R.cp]); person(m, row, T, dt); const on = f.on[m.i] || row[R.done]; if (!on) m.c.group.visible = m.bubble.visible = m.rim.visible = m.held.visible = false; m.tag.visible = m.c.group.visible && cast.length > 1; const y = row[R.out] > 0.5 || !on ? null : world.under(0, m.x, m.y + 0.45, f.t); m.under.visible = Boolean(y); if (y) m.under.position.set(m.x, y.y + 0.03, laneOf(m.i)); }
      for (const q of flags) q.m.material.color.set(q.i <= best ? '#ff6fa9' : '#9d94b8');
      follow(f, dt, mine); renderer.render(scene, camera);
      const s = Math.max(0, Math.floor(f.t)), n = level.coins.reduce((a, c, i) => a + (isTaken(f.coins, i) ? worthOf(c) : 0), 0); say(clock, `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`); say(many, `${n} of ${total}`); rows.forEach((e, i) => say(e, String(f.r[i]?.[R.coins] ?? 0)));
      say(count, f.ph === 'intro' && f.count > 0 && f.count <= 3 ? String(f.count) : ''); say(hint, f.ph === 'intro' ? 'Run from the wave! Boxes hold surprises' : ''); say(late, f.ph === 'race' && f.left >= 0 && f.left < 23 && f.r.some((row) => !row[R.done] && f.on[Math.round(row[0])]) ? `${Math.ceil(f.left)} seconds left` : '');
    },
    resize,
    dispose() { ui.remove(); cast.forEach((m) => m.c.dispose()); coins.dispose(); glow.dispose(); sky(); st.dispose(); },
  };
}
