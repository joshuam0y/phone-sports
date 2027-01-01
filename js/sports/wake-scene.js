// Wakeboard on the big screen: the open sea, a motorboat in front of everybody, its wake as two waves behind it. One pane for each rider who sits here; every pane
// has a sea of its own, so nobody is in anybody's way. Draws the plain frames of wake-core.js. Across the sea is -z here and +z in the core.
import { THREE, Stage, createCharacter, at, box, cyl, clamp, damp, roundedBox, pose, rng, randomAvatar, FONT } from './baseball-kit.js';
import { paintSky, painted } from './scenery.js';
import { CSS } from './pane-ui.js';
import { LINE } from './race-scene.js';
import { R, SEA, TRICKS } from './wake-core.js';

const PLUM = '#43306e', TEAL = '#25bcc0', MINT = '#9fe6dc', PINK = '#ff86b4', CORAL = '#ff8f7a', GOLD = '#ffd36b', LILAC = '#c9b2f2', CREAM = '#fff6ec';
const MORE = `.wake-ui .place{font-size:max(44px,calc(var(--u)*76))} .wake-ui .place small{font-size:.36em;margin-left:.25em} .wake-ui .row{position:absolute;left:50%;transform:translateX(-50%);top:calc(var(--u)*62);font-size:max(20px,calc(var(--u)*30));color:${MINT}} .wake-ui .rank span+b{margin-left:auto;padding-left:14px}`;

export function createWakeScene(canvas, { players, racers, course }) {
  const st = new Stage(canvas, { far: 900, fov: 54 }), { scene, camera, renderer } = st, r = rng(91), sky = paintSky(st, [[0, '#3f7fd8'], [0.28, '#6fb4ee'], [0.44, '#b9c9f2'], [0.52, '#ffc9cf'], [0.6, '#ffe6cf'], [1, '#ffe6cf']]);
  scene.fog = new THREE.Fog(0xdcd0ea, 110, 420); st.light({ sky: 0xffffff, ground: 0x7fb6d8, ambient: 2, sun: 0xfff0d2, power: 1.8, from: [-26, 34, 14], map: 16 }); st.sun.castShadow = false;

  // ---- the sea: it goes along with whoever is shown; swells and glitter stay where they are
  const deep = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1500).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#1f9fbd' })); deep.position.y = -0.04; scene.add(deep);
  const many1 = (n, geo, color, opacity, put) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }), n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { put(o, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.frustumCulled = false; scene.add(m); return m; };
  const flat = (w, h) => new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), END = course.flag + 260, along = () => -40 + r() * (END + 40);
  many1(900, flat(3, 0.16), '#dffbff', 0.5, (o) => { const z = along(); o.position.set(course.mid(z) + (r() - 0.5) * 150, 0.012, -z); o.scale.set(0.4 + r() * 1.6, 1, 1); });
  many1(260, new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), '#39bccd', 0.4, (o) => { const z = along(); o.position.set(course.mid(z) + (r() - 0.5) * 170, 0.004, -z); o.scale.set(5 + r() * 14, 1, 1.4 + r() * 2.2); });
  many1(200, new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), '#167f9f', 0.3, (o) => { const z = along(); o.position.set(course.mid(z) + (r() - 0.5) * 190, 0.002, -z); o.scale.set(8 + r() * 16, 1, 1.6 + r() * 3); });

  // ---- floating ramps, buoys, and far out sailing boats, a lighthouse and little islands
  const chunks = new Map(), still = (z, list) => { const k = Math.floor(z / 90); if (!chunks.has(k)) chunks.set(k, []); chunks.get(k).push(...list); };
  const wedge = (j) => { const n = 7, p = [], put = (q) => p.push(q[0], q[1], -q[2]), top = (x, i) => [x, j.h * (i / n) ** 1.4 + 0.04, j.z + j.len * i / n], low = (x, i) => [x, -0.3, j.z + j.len * i / n], a = j.x - j.w / 2, b = j.x + j.w / 2, quad = (q, s, t, u) => [q, s, t, q, t, u].forEach(put);
    for (let i = 0; i < n; i++) { quad(top(a, i), top(b, i), top(b, i + 1), top(a, i + 1)); quad(low(a, i), top(a, i), top(a, i + 1), low(a, i + 1)); quad(top(b, i), low(b, i), low(b, i + 1), top(b, i + 1)); } quad(low(b, n), low(a, n), top(a, n), top(b, n));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; };
  const deck = new THREE.MeshLambertMaterial({ color: '#fff1e2', side: THREE.DoubleSide }), arrow = new THREE.MeshBasicMaterial({ color: CORAL, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  for (const j of course.ramps) {
    scene.add(new THREE.Mesh(wedge(j), deck)); const y = (z) => j.h * clamp((z - j.z) / j.len, 0, 1) ** 1.4;
    for (const u of [0.25, 0.58]) { const s = new THREE.Shape(); s.moveTo(-0.95, 0); s.lineTo(0, 0.8); s.lineTo(0.95, 0); s.lineTo(0.95, 0.5); s.lineTo(0, 1.3); s.lineTo(-0.95, 0.5); const z = j.z + j.len * u, m = new THREE.Mesh(new THREE.ShapeGeometry(s), arrow); m.position.set(j.x, y(z) + 0.09, -z); m.rotation.x = -Math.PI / 2 + Math.atan(y(z + 0.9) - y(z)); scene.add(m); }
    still(j.z, [[box(j.w, 0.26, 0.26, j.x, j.h - 0.05, -j.z - j.len), TEAL], ...[-1, 1].flatMap((s) => [[cyl(0.34, 0.34, j.len + 0.6, 0, 0, 0, 12).rotateX(Math.PI / 2).translate(j.x + s * (j.w / 2 + 0.1), 0.08, -j.z - j.len / 2), PINK], [cyl(0.07, 0.07, 1.6, j.x + s * (j.w / 2), 0.8, -j.z, 8), '#ffffff'], [new THREE.SphereGeometry(0.2, 12, 9).translate(j.x + s * (j.w / 2), 1.7, -j.z), GOLD]])]);
  }
  for (const b of course.buoys) still(b.z, [[at(new THREE.TorusGeometry(0.7, 0.32, 10, 22).rotateX(Math.PI / 2), b.x, 0.18, -b.z), CORAL], [new THREE.ConeGeometry(0.62, 2.1, 16).translate(b.x, 1.2, -b.z), '#ffffff'], [cyl(0.33, 0.46, 0.46, b.x, 1.15, -b.z, 16), PINK], [new THREE.SphereGeometry(0.22, 12, 9).translate(b.x, 2.35, -b.z), GOLD]]);
  for (let z = 60, i = 0; z < END; z += 85, i++) { const s = i % 2 ? 1 : -1, x = course.mid(z) + s * (52 + r() * 60), c = [PINK, GOLD, '#ffffff', LILAC][i % 4];
    if (i % 5 === 2) { const k = 1 + r(); still(z, [[cyl(9 * k, 12 * k, 1.6, x + s * 30, 0.2, -z, 22), '#ffe6cf'], [new THREE.SphereGeometry(6 * k, 16, 10, 0, 6.3, 0, 1.57).scale(1, 0.55, 1).translate(x + s * 32, 0.6, -z), '#4fcab4'], ...[0, 1, 2].flatMap((q) => { const px = x + s * 30 + (q - 1) * 4.6, h = 6 + q; return [[at(cyl(0.22, 0.34, h, 0, 0, 0, 7), px, 0.8 + h / 2, -z + 5, 0, 0, 0.1 * (q - 1)), LILAC], ...Array.from({ length: 6 }, (_, e) => [new THREE.ConeGeometry(0.55, 3.4, 4).scale(1, 1, 0.25).translate(0, 1.7, 0).rotateX(1.95).rotateY(e / 6 * 6.28).translate(px - 0.05 * h * (q - 1), 0.8 + h, -z + 5), '#2fae9e'])]; })]); }
    else if (i % 5 === 4) still(z, [[cyl(4, 5.4, 2, x + s * 34, 0.4, -z, 16), LILAC], ...[0, 1, 2, 3].map((q) => [cyl(1.9 - q * 0.22, 2.12 - q * 0.22, 4, x + s * 34, 3.2 + q * 4, -z, 18), q % 2 ? PINK : '#ffffff']), [cyl(2, 2, 0.4, x + s * 34, 17.4, -z, 18), PLUM], [cyl(1.1, 1.1, 1.8, x + s * 34, 18.5, -z, 14), '#fff3b8'], [new THREE.ConeGeometry(1.6, 1.6, 16).translate(x + s * 34, 20.2, -z), CORAL]]);
    else still(z, [[new THREE.SphereGeometry(1, 14, 8, 0, 6.3, 1.57, 1.57).scale(1.5, 1.2, 4.4).translate(x, 0.9, -z), '#ffffff'], [cyl(0.1, 0.12, 10, x, 5.6, -z, 8), PLUM], [new THREE.ConeGeometry(3, 8.4, 3).scale(1, 1, 0.12).rotateY(Math.PI / 2).translate(x, 5.6, -z + 1.7), c], [new THREE.ConeGeometry(1.7, 6, 3).scale(1, 1, 0.12).rotateY(Math.PI / 2).translate(x, 4.4, -z - 2), CREAM]]); }
  const word = (text, w, h, back) => { const map = painted(512, Math.round(512 * h / w), (g, a, b) => { g.fillStyle = back; g.beginPath(); g.roundRect(4, 4, a - 8, b - 8, b * 0.3); g.fill(); g.fillStyle = '#fff'; g.font = `800 ${b * 0.62}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, a / 2, b * 0.54, a * 0.9); }), mat = new THREE.MeshBasicMaterial({ map, transparent: true }); mat.userData.textures = [map]; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); scene.add(m); return m; };
  { const z = course.flag + SEA.rope, m = course.mid(z); still(z, [...[-1, 1].flatMap((s) => [[cyl(0.5, 0.6, 9, m + s * 13, 4.2, -z, 14), CORAL], [cyl(1.6, 1.9, 0.9, m + s * 13, 0.2, -z, 18), CREAM]]), [box(27, 0.6, 0.7, m, 8.6, -z), PLUM]]); word('FINISH', 11, 2.2, PLUM).position.set(m, 7.1, -z + 0.5); }
  for (const list of chunks.values()) st.solid(list);
  const back = new THREE.Group(); { const hills = []; for (let i = 0; i < 9; i++) { const x = -420 + i * 105 + (r() - 0.5) * 50, h = 26 + r() * 34; hills.push([new THREE.SphereGeometry(1, 18, 9, 0, 6.3, 0, 1.57).scale(50 + r() * 40, h, 26).translate(x, -3, -640), i % 2 ? '#a9a5e2' : '#c6b4ec']); } const paint = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false }), m = st.solid(hills, { material: paint, parent: back, flat: true }); m.frustumCulled = false; const sun = new THREE.Mesh(new THREE.CircleGeometry(30, 40), new THREE.MeshBasicMaterial({ color: '#fff2cc', fog: false })); sun.position.set(130, 96, -700); back.add(sun); } scene.add(back);
  // gulls that fly along
  const gulls = [0, 1, 2, 3].map((i) => { const g = new THREE.Group(), wings = [-1, 1].map((s) => { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.32).rotateX(-Math.PI / 2).translate(s * 0.55, 0, 0), new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide })); g.add(w); return w; }); scene.add(g); return { g, wings, x: -13 + i * 8 + r() * 4, y: 7 + r() * 5, d: 24 + i * 6 }; });

  // ---- the boat that pulls, with somebody at the wheel, and the wake behind it
  const boat = new THREE.Group(); scene.add(boat);
  st.solid([[roundedBox(2.5, 0.8, 5.2, 0.3, 3).translate(0, 0.55, 0.3), '#ffffff'], [new THREE.SphereGeometry(1, 18, 10).scale(1.25, 0.5, 2.3).translate(0, 0.52, -2.4), '#ffffff'], [roundedBox(2.56, 0.26, 5.1, 0.1, 2).translate(0, 0.62, 0.3), PINK], [roundedBox(1.9, 0.3, 3, 0.1, 2).translate(0, 0.98, 0.9), LILAC], [roundedBox(2, 0.5, 0.5, 0.15, 2).translate(0, 1.2, 2.2), CORAL],
    [at(roundedBox(1.9, 0.75, 0.1, 0.05, 2), 0, 1.45, -1.05, -0.5), TEAL], [roundedBox(1.7, 0.4, 0.6, 0.1, 2).translate(0, 1.15, -0.7), PLUM], ...[-1, 1].map((s) => [at(cyl(0.07, 0.07, 1.9, 0, 0, 0, 8), s * 1.02, 1.85, 1.1, 0, 0, s * 0.12), PLUM]), [box(1.95, 0.12, 0.12, 0, 2.78, 1.1), PLUM], [roundedBox(0.7, 0.8, 0.5, 0.15, 2).translate(0, 0.7, 3.05), PLUM]], { parent: boat });
  const driver = createCharacter({ ...randomAvatar(r, { full: true }), shirt: TEAL }, TEAL); driver.group.position.set(0, 0.62, 0.15); driver.group.rotation.y = Math.PI; driver.group.scale.setScalar(0.86); boat.add(driver.group); pose(driver, { right: [-0.26, 0.98, 0.42], left: [0.26, 0.98, 0.42], legs: [[0.5, -0.05], [0.5, 0.05]], drop: 0.14 });
  const LEN = 30, wakePos = new Float32Array(LEN * 2 * 4 * 3), wakeCol = new Float32Array(LEN * 2 * 4 * 3), wakeIdx = []; { const c = ['#2fb3c8', '#ffffff', '#c9f4fa', '#2aa8c2'].map((v) => new THREE.Color(v)); for (let s = 0; s < 2; s++) for (let i = 0; i < LEN; i++) for (let q = 0; q < 4; q++) { const n = (s * LEN * 4 + i * 4 + q) * 3; [c[q].r, c[q].g, c[q].b].forEach((v, e) => { wakeCol[n + e] = v; }); if (i < LEN - 1 && q < 3) { const a = s * LEN * 4 + i * 4 + q; wakeIdx.push(a, a + 1, a + 4, a + 1, a + 5, a + 4); } } }
  const wakeGeo = new THREE.BufferGeometry(); wakeGeo.setAttribute('position', new THREE.BufferAttribute(wakePos, 3)); wakeGeo.setAttribute('color', new THREE.BufferAttribute(wakeCol, 3)); wakeGeo.setIndex(wakeIdx); const wakeMesh = new THREE.Mesh(wakeGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); wakeMesh.frustumCulled = false; scene.add(wakeMesh);
  const churn = many1(70, new THREE.CircleGeometry(0.5, 10).rotateX(-Math.PI / 2), '#f4feff', 0.65, (o) => o.position.set(0, -5, 0)), dot = new THREE.Object3D(), seeds = Array.from({ length: 70 }, () => [r(), r() - 0.5, r()]);
  const HALF = SEA.wave, gapAt = (d) => (d < SEA.rope ? 1 + (HALF - 1) * d / SEA.rope : HALF + (d - SEA.rope) * 0.17); // how far from the middle the wave is, d metres behind the boat
  /** The boat and its wake in front of one rider. */
  function tow(z, t, dt) {
    const bz = z + SEA.rope, turn = Math.atan(course.turn(bz)); boat.position.set(course.mid(bz), 0.05 + Math.sin(t * 3.1) * 0.07, -bz - 2.6); boat.rotation.set(-0.09 + Math.sin(t * 2.3) * 0.02, -turn, -turn * 0.4);
    for (let s = 0; s < 2; s++) for (let i = 0; i < LEN; i++) { const d = i * 1.05, pz = bz - d, m = course.mid(pz), g = gapAt(d), side = s ? 1 : -1, high = SEA.high * clamp(d / 5, 0, 1) * (d > SEA.rope + 3 ? clamp(1 - (d - SEA.rope - 3) / 15, 0.15, 1) : 1) * (1 + Math.sin(t * 5 + i * 1.7) * 0.07), prof = [[-0.95, 0.02], [0, high], [0.3, high * 0.72], [1.15, 0.02]];
      prof.forEach(([o, y], q) => { const n = (s * LEN * 4 + i * 4 + q) * 3; wakePos[n] = m + side * (g + o * clamp(d / 4, 0.35, 1)); wakePos[n + 1] = y; wakePos[n + 2] = -pz; }); } wakeGeo.attributes.position.needsUpdate = true;
    seeds.forEach(([a, b, c], i) => { const d = ((a * 26 + t * 13) % 26), k = (0.5 + c) * (1 - d / 30); dot.position.set(course.mid(bz - d) + b * (0.9 + d * 0.12) * 1.6, 0.03, -bz + d); dot.scale.setScalar(k); dot.updateMatrix(); churn.setMatrixAt(i, dot.matrix); }); churn.instanceMatrix.needsUpdate = true;
    if (dt) st.fx.emit(1, { x: boat.position.x + (r() - 0.5) * 2, y: 0.2, z: boat.position.z + 3 }, { colors: ['#fff', '#dffbff'], speed: 2.4, up: 2.6, size: 0.13, life: 0.5, gravity: 7 });
  }

  // ---- the riders
  const shade = new THREE.CircleGeometry(0.6, 22).rotateX(-Math.PI / 2), hoop = new THREE.RingGeometry(0.66, 0.84, 26).rotateX(-Math.PI / 2);
  const cast = racers.map((a) => {
    if (a.who < 0) return { a, row: null };
    const c = createCharacter(players[a.who].avatar, a.color), all = new THREE.Group(), tilt = new THREE.Group(), body = new THREE.Group(); all.rotation.order = 'YXZ'; body.position.y = 0.8; tilt.position.y = -0.8; body.add(tilt); all.add(body); tilt.add(c.group);
    st.solid([[roundedBox(0.44, 0.07, 1.5, 0.035, 2).translate(0, 0.04, 0), a.color], ...[-1, 1].map((s) => [at(roundedBox(0.44, 0.07, 0.42, 0.035, 2), 0, 0.12, s * 0.9, -s * 0.45), a.color]), ...[-1, 1].map((s) => [roundedBox(0.34, 0.14, 0.2, 0.05, 2).translate(0, 0.12, s * 0.3), '#ffffff'])], { parent: tilt }); c.group.position.set(0, 0.07, 0); c.group.rotation.y = 1.15; scene.add(all);
    const film = (geo, color, opacity) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8 })); scene.add(m); return m; }, under = film(shade, '#124a6a', 0.4), ring = film(hoop, a.color, 0.95), rope = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1, 5).translate(0, 0.5, 0).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff6ec' })); scene.add(rope);
    return { a, c, all, body, tilt, under, ring, rope, look: JSON.stringify(players[a.who].avatar), x: 0, y: 0, z: 0, row: null, squash: 0, spray: 0, tumble: 0, spin: 0, side: 1 };
  });
  function rider(m, row, t, dt) {
    m.row = row; if (!m.c) return; const { c } = m, x = row[R.x], y = row[R.y], z = -row[R.z], air = row[R.air] > 0.5, stun = row[R.stun] > 0.5, home = row[R.done] > 0.5, side = row[R.vx] - course.turn(-z) * row[R.vz], k = TRICKS[Math.round(row[R.trick])] ?? TRICKS[0]; m.x = x; m.y = y; m.z = z;
    const look = JSON.stringify(players[m.a.who].avatar); if (look !== m.look) { m.look = look; c.setAvatar(players[m.a.who].avatar); }
    if (!air) m.side = side >= 0 ? 1 : -1; m.tumble = stun ? m.tumble + dt : 0; m.squash = Math.max(0, m.squash - dt * 4); const u = air ? clamp(row[R.turn], 0, 1) : 0, e = u * u * (3 - 2 * u), sink = stun ? Math.min(0.75, m.tumble * 3) : 0;
    m.all.position.set(x, y - sink, z); m.all.rotation.set(air ? clamp(-row[R.vy] * 0.025, -0.25, 0.3) : -0.06, Math.PI - clamp(side * 0.075, -0.75, 0.75) + e * (k.turns ?? 0) * Math.PI * 2 * m.side, 0); m.body.rotation.x = -e * (k.flips ?? 0) * Math.PI * 2; m.tilt.rotation.z = stun ? Math.sin(t * 7) * 0.3 : row[R.lean] * (air ? 0.35 : 0.55); m.all.scale.set(1 + m.squash * 0.1, 1 - m.squash * 0.16, 1 + m.squash * 0.1);
    m.pulled = !stun && !home; if (m.pulled) { const tx = boat.position.x; m.rope.position.set(x, y + 1.02, z - 0.5); m.rope.lookAt(tx, 2.75, -(-z + SEA.rope) - 1.4); m.rope.scale.z = Math.hypot(tx - x, 2.75 - y - 1.02, SEA.rope + 0.9); }
    const q = -0.75, bend = air && u > 0 && k !== TRICKS[0] ? [[0.95, -0.3], [0.95, 0.3]] : [[0.24, -0.34], [0.24, 0.34]];
    if (home || stun) pose(c, { right: [-0.5, 1.5 + Math.sin(t * 9) * 0.12, 0.1], left: [0.5, 1.5 - Math.sin(t * 9) * 0.12, 0.1], lift: 0, drop: 0, head: [-0.12, 0] });
    else if (air && u > 0.08 && u < 0.92 && k.name !== 'Little hop') pose(c, { lean: 0.45, turn: q, right: [-0.05, 0.42, 0.42], left: [0.5, 1.35, 0.1], legs: bend, drop: 0.3, head: [-0.3, q * 0.4] }); // one hand on the board
    else { const h = air ? 1.2 : 1.02; pose(c, { lean: -0.22 - Math.abs(row[R.lean]) * 0.12, turn: q, right: [-0.05, h, 0.52], left: [0.24, h, 0.5], legs: bend, drop: 0.14, head: [0, q * 0.4] }); }
    m.spray -= dt; if (!air && !stun && !home && row[R.vz] > 5 && m.spray < 0) { m.spray = 0.04; const w = Math.abs(side); st.fx.emit(w > 4 ? 3 : 1, { x: x - Math.sign(side) * 0.2, y: y + 0.08, z: z + 0.6 }, { colors: ['#fff', '#dffbff', '#a5ecf5'], speed: 1.6 + w * 0.25, up: 1.6 + w * 0.2, size: 0.11, life: 0.5, gravity: 7 }); }
  }

  // ---- the panes
  const ui = document.createElement('div'); ui.className = 'kart-ui race-ui wake-ui'; const css = document.createElement('style'); css.textContent = CSS + LINE + MORE; ui.append(css); canvas.after(ui);
  const el = (cls, parent = ui, tagName = 'div') => { const e = document.createElement(tagName); e.className = cls; parent.append(e); return e; }, count = el('count t'), late = el('late t'), rank = el('rank', ui, 'ul');
  let ranked = '', panes = [], shown = '', W = 1, H1 = 1, lastCount = -1, frames = 0;
  const say = (e, text) => { if (e.textContent !== text) e.textContent = text; };
  function layout(view) {
    const old = new Map(panes.map((p) => [p.k, p.cam])); for (const p of panes) p.el.remove(); const n = view.length, [cols, rows] = n <= 1 ? [1, 1] : n === 2 ? (W > H1 * 1.1 ? [2, 1] : [1, 2]) : n <= 4 ? [2, 2] : n <= 6 ? [3, 2] : [4, 2];
    panes = view.map((k, i) => {
      const w = W / cols, h = H1 / rows, x = (i % cols) * w, y = Math.floor(i / cols) * h, e = el(cols > 1 && i % cols >= cols / 2 ? 'pane r' : 'pane'), u = clamp(Math.min(h / 760, w / 900), 0.42, 1.25); if (y + h > H1 - 4 && x + w > W - 480) e.classList.add('low');
      e.style.cssText = `--me:${racers[k].color};left:${x}px;top:${y}px;width:${w}px;height:${h}px;--u:${u}px`; const top = el('lap', e), who = el('who', top); who.textContent = racers[k].name.slice(0, 14); who.style.display = n > 1 ? '' : 'none';
      const way = el('way', e), dot1 = el('me', way, 'i'); dot1.style.setProperty('--c', racers[k].color); el('t', way, 'b').textContent = '⚑';
      return { k, x, y, w, h, el: e, place: el('place t', e), row: el('row t', e), big: el('big t', e), dot: dot1, cam: old.get(k) ?? null };
    });
    const spot = cols * rows > n, one = n === 1; rank.style.display = spot || one ? '' : 'none'; ranked = ''; const room = one ? H1 * 0.34 : H1 / rows - 90, z = clamp(room / 190, 0.7, 1.7); rank.style.zoom = z; rank.style.width = `${Math.min(270, W / cols * 0.7 / z)}px`;
    if (one) { rank.style.left = 'auto'; rank.style.right = `${22 / z}px`; rank.style.top = `${Math.max(64, H1 * 0.085) / z}px`; } else { rank.style.right = 'auto'; rank.style.left = `${(W - W / cols / 2) / z - Math.min(270, W / cols * 0.7 / z) / 2}px`; rank.style.top = `${(H1 - H1 / rows + 14) / z}px`; }
    ui.classList.toggle('many', n > 1); shown = view.join() + `/${W}x${H1}`; if (n > 3) resize();
  }
  /** The camera behind one rider. In half a screen it stays closer to the side the rider is on, or they would leave the picture. */
  function follow(p, dt, f) {
    const m = cast[p.k]; if (!p.cam || Math.abs(m.z - p.cam.z) > 30) p.cam = { x: m.x, y: 0, z: m.z }; const c = p.cam, mid = course.mid(-m.z), slim = p.w / p.h < 1.4; c.x += (mid + (m.x - mid) * (slim ? 0.84 : 0.62) - c.x) * damp(5, dt); c.z = m.z; c.y += (m.y * 0.55 - c.y) * damp(6, dt);
    const tall = p.w / p.h < 1 ? 1.25 : 1, s = (p.shake = Math.max(0, (p.shake ?? 0) - dt * 2.4)) ** 2 * 0.25, b = 7.8 * tall; camera.position.set(c.x + Math.sin(f.t * 60) * s, 2.9 + c.y + Math.cos(f.t * 47) * s, c.z + b); camera.lookAt(slim ? c.x * 0.8 + mid * 0.2 : c.x * 0.6 + mid * 0.4, 1.1 + c.y * 0.9, c.z - 9);
    camera.aspect = p.w / p.h; camera.fov = 56 * (tall > 1 ? 1.15 : 1); camera.updateProjectionMatrix(); back.position.set(camera.position.x, 0, camera.position.z); deep.position.x = camera.position.x; deep.position.z = camera.position.z - 300;
    for (const g of gulls) { g.g.position.set(camera.position.x + g.x + Math.sin(st.time * 0.5 + g.d) * 3, g.y + Math.sin(st.time * 0.9 + g.x) * 0.6, camera.position.z - g.d); g.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * Math.sin(st.time * 7 + g.d) * 0.5; }); }
  }
  const flash = (k, text, color = GOLD) => { const p = panes.find((q) => q.k === k); if (!p) return; p.big.textContent = text; p.big.style.color = color; p.big.classList.remove('go'); void p.big.offsetWidth; p.big.classList.add('go'); };
  function resize() { st.resize(); if (panes.length > 3) renderer.setPixelRatio(renderer.getPixelRatio() * (panes.length > 4 ? 0.8 : 0.88)); W = canvas.clientWidth || canvas.width || 1280; H1 = canvas.clientHeight || canvas.height || 720; ui.style.cssText = `left:${canvas.offsetLeft}px;top:${canvas.offsetTop}px;right:auto;bottom:auto;width:${W}px;height:${H1}px`; const own = getComputedStyle(canvas); if (own.position === 'fixed') ui.style.position = 'fixed'; if (own.zIndex !== 'auto') ui.style.zIndex = own.zIndex; }
  resize();
  const burst = (m, n, how) => st.fx.emit(n, { x: m.x, y: m.y + 0.2, z: m.z }, { colors: ['#fff', '#dffbff', '#8fe3f0'], size: 0.17, life: 0.7, gravity: 8, ...how });
  return {
    stage: st,
    event(kind, text, who) {
      const m = cast[who]; if (kind === 'go') for (const p of panes) flash(p.k, 'GO!', MINT); if (!m?.c) return; const shake = (v) => { const p = panes.find((q) => q.k === who); if (p) p.shake = v; };
      if (kind === 'pop') burst(m, 16, { speed: 3, up: 4 });
      if (kind === 'land') { const [n, won, fine] = text.split(':').map(Number); m.squash = 1; burst(m, 22, { speed: 4, up: 3.4 }); flash(who, n ? `${TRICKS[n]?.name ?? ''}! +${won}` : `+${won}`, fine ? MINT : GOLD); if (n) st.fx.ring({ x: m.x, y: 0.2, z: m.z }, 2.4 + n * 0.3, fine ? MINT : GOLD, 0.6); }
      if (kind === 'splash') { shake(1); burst(m, 46, { speed: 5, up: 7, size: 0.22, life: 0.9 }); flash(who, 'Splash!', CORAL); }
      if (kind === 'side') { shake(0.6); burst(m, 12, { speed: 3, up: 2 }); }
      if (kind === 'home') for (const s of [-1, 1]) st.fx.emit(26, { x: m.x + s * 3, y: 2.5, z: m.z }, { colors: [PINK, GOLD, MINT, '#fff', LILAC], speed: 3, up: 6, size: 0.16, life: 2.2, gravity: 4, drag: 1.2, flat: 0.3 });
    },
    render(f, dt) {
      frames++; if (shown !== f.view.join() + `/${W}x${H1}`) layout(f.view); st.time += dt; st.fx.update(dt, { x: 0, y: 0 }); if (st.tune()) resize(); const z0 = f.r[0]?.[R.z] ?? 0; tow(z0, st.time, dt);
      for (const row of f.r) { const m = cast[Math.round(row[0])]; if (m) rider(m, row, st.time, dt); }
      for (const m of cast) if (m.c && m.row) { const g = course.ground(m.x, -m.z), high = clamp((m.y - g) / 4, 0, 1); for (const q of [m.under, m.ring]) { q.position.set(m.x, g + 0.05, m.z); q.scale.set(1 + high * 0.4, 1, 1 + high * 0.4); } m.air = high > 0.1; }
      const many = panes.length > 1; renderer.setScissorTest(many); if (panes.length % 2 && many) { renderer.setViewport(0, 0, W, H1); renderer.setScissor(0, 0, W, H1); renderer.setClearColor(0x3a2a66, 1); renderer.clear(); }
      for (const p of panes) {
        follow(p, dt, f); if (Math.abs(-cast[p.k].z - z0) > 0.02) tow(-cast[p.k].z, st.time, 0); const y = H1 - p.y - p.h; renderer.setViewport(p.x, y, p.w, p.h); if (many) renderer.setScissor(p.x, y, p.w, p.h);
        for (const m of cast) if (m.c) { const own = m.a.i === p.k; m.all.visible = own && !(m.row[R.safe] > 0.5 && m.row[R.stun] < 0.5 && Math.sin(st.time * 26) > 0.5); m.under.visible = own && m.row[R.stun] < 0.5; m.rope.visible = own && m.pulled; m.ring.visible = own && m.air; }
        renderer.render(scene, camera);
        if (frames % 3 === 0) { const row = cast[p.k].row, s = String(Math.round(row[R.score])); if (p.said !== s + f.ph) { p.said = s + f.ph; p.place.innerHTML = f.ph === 'intro' ? '' : `${s}<small>points</small>`; } say(p.row, row[R.streak] > 1.5 && f.ph === 'race' ? `${Math.round(row[R.streak])} in a row` : ''); p.dot.style.left = `${(clamp(row[R.z] / course.flag, 0, 1) * 100).toFixed(1)}%`; }
      }
      if (rank.style.display !== 'none' && frames % 10 === 0) { const all = cast.filter((m) => m.row).sort((a, b) => b.row[R.score] - a.row[R.score] || a.a.i - b.a.i), key = all.map((m) => m.a.i + ':' + m.row[R.score]).join() + f.ph; if (key !== ranked && f.ph !== 'intro') { ranked = key; rank.replaceChildren(...all.map((m, i) => { const li = document.createElement('li'), dot2 = document.createElement('i'), name = document.createElement('span'), pts = document.createElement('b'); li.className = m.a.who >= 0 ? 'real' : 'cpu'; li.style.setProperty('--c', m.a.color); dot2.style.background = m.a.color; name.textContent = m.a.name.slice(0, 12); pts.textContent = String(Math.round(m.row[R.score])); li.append(String(i + 1), dot2, name, pts); return li; })); } }
      if (f.count !== lastCount) { lastCount = f.count; say(count, f.ph === 'intro' && f.count <= 3 && f.count > 0 ? String(f.count) : ''); }
      say(late, f.ph === 'race' && f.left >= 0 ? f.left > 0.05 ? `${Math.ceil(f.left)} seconds left` : '' : '');
    },
    resize() { resize(); shown = ''; },
    dispose() { ui.remove(); driver.dispose(); cast.forEach((m) => m.c?.dispose()); sky(); st.dispose(); },
  };
}
