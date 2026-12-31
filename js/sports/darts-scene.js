// The Treehouse: a dartboard on a plank wall high in the leaves. Draws the plain frames made by darts-core.js.
import { THREE, Stage, sign, text, pose, flip, at, box, cyl, clamp, lerp, smooth, roundedBox, rng } from './baseball-kit.js';
import { ORDER, RING, TIMES, scoreAt, strike } from './darts-core.js';
import { createCast, fromBody, merged, painted, DAY, paintSky, withMap } from './scenery.js';

const R = 0.62, MID = [0, 1.95], CREAM = '#fff3da', RED = '#e0452f', GREEN = '#2f9358', INK = '#2b2233', GOLD = '#ffd23f';
const STAND = 2.75;

export function createDartsScene(canvas, { players, mode, from = 301 }) {
  const st = new Stage(canvas, { fov: 40, far: 80 }), { scene } = st;
  const sky = paintSky(st, DAY);
  st.light({ sky: 0xfff0d8, ground: 0x7a6a9a, ambient: 2.1, sun: 0xffe6bc, power: 2.7, from: [-3.4, 5.6, 7], area: 5, map: 2048 });

  // ---- the room: planks in plum, a round window full of leaves, shelves, a rug
  const r = rng(6), wood = [], tint = (base, k) => `hsl(${Math.round(262 + r() * 8)}, ${base - 14}%, ${Math.round(k - 9 + r() * 5)}%)`;
  for (let i = 0; i < 15; i++) wood.push([box(0.62, 5.2, 0.12, -4.4 + i * 0.63, 2.2, -0.16), tint(48, 44)]);
  for (let i = 0; i < 14; i++) wood.push([box(9.6, 0.1, 0.6, 0, -0.05, -0.1 + i * 0.62), tint(46, 52)]);
  for (const s of [-1, 1]) for (let i = 0; i < 11; i++) if (!(s < 0 && i > 2 && i < 6)) wood.push([box(0.12, 5.2, 0.62, s * 4.5, 2.2, 0.1 + i * 0.63), tint(44, 38)]); else wood.push([box(0.12, 1.3, 0.62, -4.5, 0.6, 0.1 + i * 0.63), tint(44, 38)], [box(0.12, 1.4, 0.62, -4.5, 4.1, 0.1 + i * 0.63), tint(44, 38)]);
  for (let i = 0; i < 4; i++) wood.push([box(9.4, 0.22, 0.24, 0, 4.25, 0.4 + i * 1.7), '#33244f']);
  wood.push([box(9.4, 0.3, 0.16, 0, 0.12, -0.04), '#2f2149'], [box(9.4, 0.1, 9, 0, 4.7, 3.5), '#3f2e62']);
  wood.push([at(new THREE.CylinderGeometry(0.42, 0.55, 5.2, 9), 3.7, 2.3, 0.35), '#54407c'], [at(new THREE.CylinderGeometry(0.13, 0.2, 1.7, 7), 3.1, 3.7, 0.4, 0, 0, 0.9), '#54407c']); // the tree comes through the floor
  wood.push([box(9.6, 5.4, 0.06, 0, 2.3, -0.26), '#33244f'], [box(9.6, 0.06, 9, 0, -0.14, 3.6), '#33244f']);
  st.solid(wood);
  const bits = [], leaf = (x, y, z, q, c) => bits.push([at(new THREE.IcosahedronGeometry(q, 1), x, y, z), c]);
  leaf(2.45, 4.15, 0.45, 0.42, '#4fa25a'); leaf(2.85, 4.3, 0.7, 0.36, '#66b85f'); leaf(4.1, 4.25, 0.7, 0.55, '#3f8f52');
  for (let i = 0; i < 9; i++) leaf(-6.4 - r() * 2, 1.2 + r() * 2.6, 0.8 + i * 0.6, 0.7 + r() * 0.4, ['#4fa25a', '#66b85f', '#3f8f52', '#8acb6a'][i % 4]);
  // shelf with books, a cup and a plant
  const shelf = (x, y) => { bits.push([box(1.5, 0.07, 0.34, x, y, 0.08), '#4b3a7c']); for (const s of [-0.6, 0.6]) bits.push([box(0.06, 0.2, 0.26, x + s, y - 0.12, 0.06), '#33244f']); };
  shelf(-2.55, 2.75); shelf(-2.55, 1.75);
  ['#e0452f', '#2f7fb0', GOLD, '#6b4c9a', '#2f9358', '#ff8a5c'].forEach((c, i) => bits.push([box(0.1, 0.36 + (i % 3) * 0.05, 0.24, -3.1 + i * 0.115, 2.97 + (i % 3) * 0.025, 0.08, 0), c]));
  bits.push([cyl(0.1, 0.06, 0.16, -2.15, 2.87, 0.1), GOLD], [cyl(0.03, 0.05, 0.1, -2.15, 2.82, 0.1), GOLD], [at(new THREE.SphereGeometry(0.15, 12, 9), -2.15, 3.02, 0.1), GOLD]);
  bits.push([cyl(0.15, 0.11, 0.22, -2.85, 1.9, 0.1), '#2f9fa6']); for (let i = 0; i < 6; i++) leaf(-2.85 + Math.cos(i) * 0.12, 2.1 + (i % 3) * 0.07, 0.1 + Math.sin(i) * 0.08, 0.1, i % 2 ? '#66b85f' : '#4fa25a');
  bits.push([at(roundedBox(0.34, 0.3, 0.26, 0.06), -2.25, 1.94, 0.1), '#7fc4d6'], [box(0.2, 0.1, 0.02, -2.25, 1.97, 0.24), CREAM]);
  // stool with a sleeping cat
  bits.push([cyl(0.3, 0.3, 0.07, 2.55, 0.55, 0.75), '#2f9fa6']); for (const a of [0.5, 2.6, 4.7]) bits.push([at(new THREE.CylinderGeometry(0.035, 0.045, 0.55, 7), 2.55 + Math.cos(a) * 0.2, 0.27, 0.75 + Math.sin(a) * 0.2), '#4b3a7c']);
  const cat = []; cat.push([at(new THREE.SphereGeometry(0.24, 14, 10).scale(1.15, 0.6, 0.85), 0, 0.12, 0), '#f0a04b'], [at(new THREE.SphereGeometry(0.13, 12, 9), 0.2, 0.14, 0.13), '#f0a04b'], [at(new THREE.ConeGeometry(0.045, 0.09, 4), 0.14, 0.27, 0.13), '#f0a04b'], [at(new THREE.ConeGeometry(0.045, 0.09, 4), 0.27, 0.26, 0.12), '#f0a04b'], [at(new THREE.TorusGeometry(0.2, 0.04, 7, 14, 2.6), 0, 0.06, 0.05, Math.PI / 2), CREAM]);
  st.solid(bits); const sleeper = st.solid(cat, { flat: false }); sleeper.position.set(2.55, 0.58, 0.75);
  const rug = painted(512, 512, (g) => { for (const [q, c] of [[250, '#7a4fb8'], [215, CREAM], [195, '#2f7f86'], [130, GOLD], [105, '#7a4fb8'], [50, CREAM]]) { g.fillStyle = c; g.beginPath(); g.arc(256, 256, q, 0, 7); g.fill(); } });
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2), withMap(new THREE.MeshLambertMaterial({ transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), rug)); mat.position.set(0, 0.012, STAND + 0.1); mat.receiveShadow = true; scene.add(mat);
  st.solid([[box(1.5, 0.03, 0.07, 0, 0.02, STAND - 0.55), CREAM]], { cast: false });
  // string of lights
  const bulbs = [], shine = new THREE.MeshBasicMaterial({ vertexColors: true });
  for (let i = 0; i <= 26; i++) { const u = i / 26, x = lerp(-4.3, 3.2, u), y = 3.32 - Math.abs(Math.sin(u * Math.PI * 3)) * 0.2; bulbs.push([at(new THREE.SphereGeometry(0.05, 9, 7), x, y, 0.1), ['#ffe28a', '#ff9f7a', '#9fe6c8'][i % 3]]); }
  st.solid(bulbs, { cast: false, receive: false, material: shine });

  // little flags above the lights, and a warm pool of lamp light on the wall
  st.solid(Array.from({ length: 19 }, (_, i) => [new THREE.CircleGeometry(0.13, 3).rotateZ(-Math.PI / 2).scale(0.9, 1.25, 1).translate(-3.9 + i * 0.41, 3.44 - Math.abs(Math.sin(i * 0.7)) * 0.06, 0.02), [RED, GOLD, '#2f9fb0', CREAM, GREEN][i % 5]]), { cast: false });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 4.4), withMap(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), painted(128, 128, (g) => { const k = g.createRadialGradient(64, 64, 6, 64, 64, 64); k.addColorStop(0, '#ffdc96a0'); k.addColorStop(0.55, '#ffc87838'); k.addColorStop(1, '#ffc87800'); g.fillStyle = k; g.fillRect(0, 0, 128, 128); }))); pool.position.set(0, 2, -0.09); scene.add(pool);

  // ---- the board, painted once
  const board = painted(1024, 1024, (g, w) => {
    const c = w / 2, k = w / 2 / 1.24, arc = (a, b, q0, q1, color) => { g.fillStyle = color; g.beginPath(); g.arc(c, c, q1 * k, a, b); g.arc(c, c, q0 * k, b, a, true); g.fill(); };
    g.fillStyle = INK; g.beginPath(); g.arc(c, c, 1.22 * k, 0, 7); g.fill();
    ORDER.forEach((n, i) => {
      const a = (i - 0.5) * Math.PI / 10 - Math.PI / 2, b = a + Math.PI / 10, dark = i % 2 === 0;
      arc(a, b, 0, 1, dark ? '#3a3042' : '#f6e3b8'); for (const q of [RING.treble, RING.double]) arc(a, b, q[0], q[1], dark ? RED : GREEN);
      const m = (a + b) / 2; text(g, String(n), c + Math.cos(m) * 1.11 * k, c + Math.sin(m) * 1.11 * k, 62, CREAM);
    });
    g.strokeStyle = '#d8d2c4'; g.lineWidth = 2.5;
    for (let i = 0; i < 20; i++) { const a = (i - 0.5) * Math.PI / 10; g.beginPath(); g.moveTo(c + Math.cos(a) * RING.outer * k, c + Math.sin(a) * RING.outer * k); g.lineTo(c + Math.cos(a) * k, c + Math.sin(a) * k); g.stroke(); }
    arc(0, 7, 0, RING.outer, GREEN); arc(0, 7, 0, RING.bull, RED);
    for (const q of [RING.bull, RING.outer, ...RING.treble, ...RING.double]) { g.beginPath(); g.arc(c, c, q * k, 0, 7); g.stroke(); }
  });
  const real = new THREE.Group(); scene.add(real); real.visible = mode !== 'party';
  const face = new THREE.Mesh(new THREE.CircleGeometry(R * 1.23, 64), withMap(new THREE.MeshLambertMaterial(), board)); face.position.set(...MID, 0.072); face.receiveShadow = true; real.add(face);
  st.solid([[at(new THREE.CylinderGeometry(R * 1.3, R * 1.3, 0.15, 48).rotateX(Math.PI / 2), ...MID, -0.01), '#2f2149'], [at(new THREE.CylinderGeometry(R * 1.42, R * 1.42, 0.06, 48).rotateX(Math.PI / 2), ...MID, -0.06), '#1f8f98']], { parent: real });
  const lucky = new THREE.Mesh(new THREE.RingGeometry(RING.outer * R, R, 10, 1, Math.PI / 2 - Math.PI / 20, Math.PI / 10), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, depthWrite: false })); lucky.position.set(...MID, 0.076); real.add(lucky);

  // ---- the fairground booth of the party mode, and its targets
  const booth = new THREE.Group(); scene.add(booth); booth.visible = mode === 'party';
  const rails = new THREE.Group(); booth.add(rails); let goals = [], big = null, goalAt = new Map();
  if (mode === 'party') {
    const back = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), withMap(new THREE.MeshLambertMaterial(), painted(768, 768, (g, w) => {
      const c = w / 2; g.fillStyle = '#2b4f9e'; g.fillRect(0, 0, w, w); g.fillStyle = '#3b67bd'; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(c, c); g.arc(c, c, w, i * Math.PI / 6, i * Math.PI / 6 + Math.PI / 12); g.fill(); }
      const q = rng(8); g.fillStyle = '#ffffff50'; for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(q() * w, q() * w, 2 + q() * 4, 0, 7); g.fill(); }
    }))); back.position.set(...MID, 0.03); back.receiveShadow = true; booth.add(back);
    const drape = []; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) drape.push([cyl(0.045, 0.055, 2.12, s * (0.9 + i * 0.055), MID[1], 0.27, 10), i % 2 ? '#fff3da' : '#1f8f98']);
    for (let i = 0; i < 14; i++) drape.push([at(new THREE.CylinderGeometry(0.084, 0.084, 0.34, 12).scale(1, 1, 0.45), -1.09 + i * 0.168, MID[1] + 1.02, 0.29), i % 2 ? '#fff3da' : '#1f8f98'], [at(new THREE.SphereGeometry(0.084, 12, 8).scale(1, 1, 0.45), -1.09 + i * 0.168, MID[1] + 0.85, 0.29), i % 2 ? '#fff3da' : '#1f8f98']);
    drape.push([box(2.36, 0.12, 0.42, 0, MID[1] - 1.1, 0.16), '#4b3a7c'], [box(2.42, 0.09, 0.44, 0, MID[1] + 1.22, 0.16), '#4b3a7c']); st.solid(drape, { parent: booth, flat: false });
    st.solid([-0.62, 0.02, 0.66].map((y, i) => [box(1.9, 0.05, 0.05, 0, MID[1] + (y - 0.17) * R, 0.1), ['#7fe3d4', GOLD, '#ff8fb0'][i]]), { parent: rails });
    const shiny = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#3a2a2a' }), balloon = (c) => merged([[new THREE.SphereGeometry(1, 22, 16).scale(0.94, 1.08, 0.7), c], [at(new THREE.ConeGeometry(0.14, 0.18, 8), 0, -1.13, 0), c], [at(new THREE.SphereGeometry(0.17, 10, 8).scale(0.7, 1.2, 0.4), -0.42, 0.5, 0.55), '#ffffff']]);
    const looks = [balloon('#ff5f56'), balloon('#38b6e8'), balloon('#a86bea'), balloon(GOLD), merged([[at(new THREE.SphereGeometry(0.8, 18, 12).scale(1.05, 0.72, 0.6), 0, -0.3, 0), '#ffd23f'], [at(new THREE.SphereGeometry(0.46, 16, 12), 0.42, 0.45, 0.05), '#ffdc5e'], [at(new THREE.ConeGeometry(0.2, 0.42, 8).rotateZ(-Math.PI / 2), 0.98, 0.4, 0.05), '#ff8a3d'], [at(new THREE.SphereGeometry(0.08, 8, 8), 0.56, 0.6, 0.42), INK], [at(new THREE.SphereGeometry(0.4, 12, 8).scale(1.2, 0.6, 0.4), -0.2, -0.25, 0.42), '#f5b72e'], [at(new THREE.ConeGeometry(0.3, 0.5, 8).rotateZ(0.9), -0.82, 0.02, 0), '#ffd23f']])];
    const tags = new Map([10, 20, 30, 50].map((n) => [n, painted(128, 128, (g) => { text(g, String(n), 64, 70, 84, '#1c153060', 'center'); text(g, String(n), 64, 66, 84, '#ffffff', 'center'); })]));
    goals = Array.from({ length: 9 }, () => { const m = new THREE.Mesh(looks[0], shiny), tag = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.25), new THREE.MeshBasicMaterial({ transparent: true, map: tags.get(10), depthWrite: false })); tag.position.set(0, -0.02, 0.74); m.castShadow = true; m.add(tag); m.visible = false; booth.add(m); return { m, tag }; });
    goals.looks = looks; goals.tags = tags; goals.color = ['#ff5f56', '#38b6e8', '#a86bea', GOLD, GOLD];
    big = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.12, 56).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#4b3a7c' })); big.castShadow = true;
    const paper = new THREE.Mesh(new THREE.CircleGeometry(0.97, 56), withMap(new THREE.MeshLambertMaterial({ emissive: '#2a2622' }), painted(512, 512, (g) => { for (const [q, c] of [[256, RED], [205, '#fffaf0'], [159, '#2f9fb0'], [110, '#fffaf0'], [69, GOLD]]) { g.fillStyle = c; g.beginPath(); g.arc(256, 256, q, 0, 7); g.fill(); } text(g, '50', 256, 260, 62, INK); text(g, '30', 256, 122, 44, '#ffffff'); text(g, '10', 256, 28, 40, '#ffffff'); }))); paper.position.z = 0.07; big.add(paper); booth.add(big);
  }

  // ---- blackboard
  const slate = sign(st, 1.55, 1.75, 640, () => {}, { emissive: false }); slate.scale.setScalar(0.82); slate.position.set(1.84, 1.98, 0.06);
  st.solid([[at(roundedBox(1.42, 1.58, 0.08, 0.04), 1.84, 1.98, -0.01), '#4b3a7c']]);
  function chalk(f) {
    const key = JSON.stringify([f.score, f.turn, f.taken, f.round, f.ph === 'intro']); if (slate.userData.k === key) return; slate.userData.k = key;
    const tex = slate.material.map, g = tex.image.getContext('2d'), W = tex.image.width, H = tex.image.height; g.fillStyle = '#2a1d49'; g.fillRect(0, 0, W, H);
    text(g, mode === '301' ? String(from) : mode === 'party' ? 'Party targets' : 'High score', W / 2, 62, 66, GOLD); g.fillStyle = '#ffffff40'; g.fillRect(40, 108, W - 80, 5);
    const row = Math.min(128, (H - 215) / players.length); players.forEach((p, i) => { const y = 170 + i * row; if (i === f.turn) { g.fillStyle = '#ffffff1c'; g.fillRect(24, y - row / 2 + 4, W - 48, row - 8); } g.fillStyle = p.color; g.beginPath(); g.arc(62, y, Math.min(17, row * 0.3), 0, 7); g.fill(); text(g, p.name, 98, y, Math.min(48, row * 0.75), CREAM, 'left', W * 0.45); text(g, String(f.score[i]), W - 46, y, Math.min(74, row), '#ffffff', 'right'); });
    text(g, f.taken ? `This turn ${f.taken}` : `Round ${f.round}`, W / 2, H - 52, 46, '#a9e6e2'); tex.needsUpdate = true;
  }

  // ---- darts: the tip is at the origin, the flight behind it (+z)
  const dart = (color) => { const m = st.solid([[at(new THREE.ConeGeometry(0.007, 0.07, 6).rotateX(-Math.PI / 2), 0, 0, 0.03), '#dfe5ea'], [at(new THREE.CylinderGeometry(0.018, 0.013, 0.15, 9).rotateX(Math.PI / 2), 0, 0, 0.135), '#8b98a5'], [at(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 6).rotateX(Math.PI / 2), 0, 0, 0.26), INK], [box(0.13, 0.006, 0.12, 0, 0, 0.35), color], [box(0.006, 0.13, 0.12, 0, 0, 0.35), color]], { flat: false }); m.visible = false; return m; };
  const sets = players.map((p) => Array.from({ length: 4 }, () => dart(p.color)));
  // ---- the aim
  const flat = (color) => new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false }), aim = new THREE.Group(), halo = new THREE.Mesh(new THREE.RingGeometry(0.075, 0.093, 40), flat('#ffffff')), rim = new THREE.Mesh(new THREE.RingGeometry(0.093, 0.105, 40), flat(INK)), spot = new THREE.Mesh(new THREE.CircleGeometry(0.018, 18), flat(GOLD));
  aim.add(halo, rim, spot); aim.children.forEach((m) => { m.renderOrder = 50; }); aim.position.z = mode === 'party' ? 0.32 : 0.1; scene.add(aim);
  // What the ring is on, in words right above it.
  const tag = sign(st, 0.62, 0.15, 512, () => {}), tagTex = tag.material.map; tag.material.transparent = true; tag.material.depthTest = false; tag.renderOrder = 51; let tagged = '';
  const called = (f) => { if (mode === 'party') { const s = strike(f.goal, ...f.aim); return s ? `+${s.points}` : ''; } const s = scoreAt(...f.aim); return s.points ? `${s.text}${s.n === f.lucky ? ' x2' : ''}` : ''; };

  const cast = createCast(st, players), v = new THREE.Vector3(), w = new THREE.Vector3(), hand = new THREE.Vector3();
  let last = '', first = true;
  function render(f, dt) {
    const t = st.time, enter = f.ph !== last; last = f.ph;
    if (mode === 'party') {
      rails.visible = f.stage === 2; const old = goalAt; goalAt = new Map(); big.visible = false; goals.forEach((q) => { q.m.visible = false; });
      for (const [id, look, x, y, size, points] of f.ph === 'over' ? [] : f.goal) {
        const px = MID[0] + x * R, py = MID[1] + y * R, k = look === 5 ? 5 : clamp(Math.round(look), 0, 4); goalAt.set(id, [px, py, k]);
        const grow = f.ph === 'intro' ? smooth(0.1 + (id % 9) * 0.05, 0.45 + (id % 9) * 0.05, f.t) : 1, side = 1 - smooth(1.2, 1.42, Math.abs(x)) * 0.999, tall = k < 4 && f.stage === 3 ? 1 - smooth(1.15, 1.42, Math.abs(y)) * 0.999 : 1;
        if (k === 5) { big.visible = true; big.position.set(px, py, 0.12); big.scale.setScalar(size * R * Math.max(0.01, grow)); continue; }
        const q = goals[id]; if (!q) continue; q.m.visible = true; q.m.geometry = goals.looks[k]; q.tag.material.map = goals.tags.get(points) ?? goals.tags.get(10); q.m.position.set(px, py, 0.16); q.m.scale.setScalar(size * R * Math.max(0.01, grow * tall * (k === 4 ? side : 1)));
        q.m.rotation.set(0, 0, k === 4 ? Math.sin(t * 5 + id) * 0.1 : Math.sin(t * 1.7 + id) * 0.08); const flipX = k === 4 && Math.floor(id / 3) % 2 ? -1 : 1; q.m.scale.x *= flipX; q.tag.scale.x = flipX * (k === 4 ? 0.8 : 1); q.tag.scale.y = k === 4 ? 0.8 : 1; q.tag.position.y = k === 4 ? -0.28 : -0.02;
      }
      if (f.ph === 'stick') for (const [id, [x, y, k]] of old) if (!goalAt.has(id) && k < 5) st.fx.emit(26, { x, y, z: 0.25 }, { colors: [goals.color[k], '#ffffff', goals.color[k]], speed: 1.5, up: 0.9, size: 0.045, life: 0.7, gravity: 3.2 });
    } else { lucky.visible = f.lucky > 0; if (lucky.visible) { lucky.rotation.z = -ORDER.indexOf(f.lucky) * Math.PI / 10; lucky.material.opacity = 0.42 + Math.sin(t * 4) * 0.16; } }
    let slot = 0;
    cast.list.forEach((c, i) => {
      cast.keep(i);
      if (i !== f.turn || f.ph === 'over') {
        const x = f.ph === 'over' ? (i - (players.length - 1) / 2) * 0.95 : -2.15 - (slot % 4) * 0.12 - (slot >> 2) * 0.9, z = f.ph === 'over' ? 1.5 : 1.35 + (slot % 4) * 0.95 + (slot >> 2) * 0.4; slot++;
        c.group.position.set(x, 0, z); c.group.rotation.y = f.ph === 'over' ? 0 : 1.9;
        const win = mode === '301' ? Math.min(...f.score) : Math.max(...f.score); c.animate(f.ph === 'over' ? (f.score[i] === win ? 'cheer' : 'idle') : f.note && f.taken >= 60 ? 'cheer' : 'idle', t, dt); return;
      }
      const lefty = f.lefty[i], m = lefty ? -1 : 1, set = (p) => pose(c, lefty ? flip(p) : p), walk = f.ph === 'intro' ? 1 - smooth(0, 0.7, f.t) : f.ph === 'collect' ? smooth(0.9, 1.6, f.t) : 0;
      c.group.position.set(-0.52 * m - walk * 1.2, 0, STAND + walk * 0.2); c.group.rotation.y = Math.PI + 0.12 * m;
      const u = f.ph === 'fly' ? clamp(f.t / 0.16, 0, 1) : f.ph === 'stick' ? 1 - smooth(0.15, 0.5, f.t) : 0, back = f.ph === 'ready' && f.aim ? 0.5 + Math.sin(t * 2) * 0.06 : 0;
      const hx = [-0.27, lerp(1.5, 1.42, u) + back * 0.05, lerp(lerp(0.42, 0.24, back), 0.72, u)];
      set({ right: hx, left: [0.34, 0.86, 0.14], lean: 0.12 + u * 0.08, turn: -0.35 + u * 0.2, legs: [[0.32, -0.04], [-0.25, 0.06]], head: [-0.05, 0.25] });
      fromBody(c, hx[0] * (lefty ? -1 : 1), hx[1] + 0.06, hx[2] + 0.1, hand);
    });
    sets.forEach((set, k) => set.forEach((m, j) => {
      const s = k === f.turn && f.stuck[j]; m.visible = false; if (f.ph === 'over') return;
      if (s) { m.visible = true; const drop = f.ph === 'collect' ? smooth(1.0, 1.4, f.t) : 0; const g = s[3] ? f.goal.find((q) => q[1] === 5) : null; m.position.set(MID[0] + (s[1] + (g ? g[2] : 0)) * R, MID[1] + (s[2] + (g ? g[3] : 0)) * R - drop * 0.4, (g ? 0.2 : 0.06) + drop * 0.5); m.rotation.set(-0.12 - s[2] * 0.12, s[1] * 0.2, 0.4 + j); m.visible = drop < 0.99;
        if (j === f.stuck.length - 1 && f.ph === 'stick' && f.t < 0.35) m.rotation.x += Math.sin(f.t * 70) * 0.12 * (1 - f.t / 0.35); }
      else if (k === f.turn && j === f.stuck.length && (f.ph === 'ready' || f.ph === 'intro' || f.ph === 'fly' || f.ph === 'stick')) {
        m.visible = true;
        if (f.ph === 'fly' && f.dart) { const u = clamp(f.t / TIMES.FLY, 0, 1); v.set(MID[0] + f.dart[0] * R, MID[1] + f.dart[1] * R, 0.06); w.copy(hand).lerp(v, u); w.y += Math.sin(u * Math.PI) * 0.12; m.position.copy(w); m.rotation.set(lerp(0.12, -0.12, u), 0, t * 14); }
        else { m.position.copy(hand); m.rotation.set(-0.05, 0, 0.4); if (f.ph === 'stick') m.visible = f.t > 0.5; }
      }
    }));
    aim.visible = Boolean(f.aim) && f.ph === 'ready';
    if (aim.visible) { aim.position.x = MID[0] + f.aim[0] * R; aim.position.y = MID[1] + f.aim[1] * R; halo.material.color.set(players[f.turn].color); aim.scale.setScalar(1 + Math.sin(t * 5) * 0.05); const now = called(f); spot.material.color.set(now ? '#5fe36a' : GOLD); if (now !== tagged) { tagged = now; tag.userData.k = now; const c = tagTex.image.getContext('2d'), W = tagTex.image.width, H = tagTex.image.height; c.clearRect(0, 0, W, H); if (now) { c.fillStyle = '#1c1530e0'; const wide = Math.min(W - 8, 90 + now.length * 40); c.beginPath(); c.roundRect((W - wide) / 2, 6, wide, H - 12, H / 2 - 6); c.fill(); text(c, now, W / 2, H / 2 + 4, 74, '#ffffff', 'center', W - 70); } tagTex.needsUpdate = true; } tag.position.set(aim.position.x, aim.position.y + 0.23, aim.position.z + 0.01); }
    tag.visible = aim.visible && tagged !== '';
    chalk(f); sleeper.scale.y = 1 + Math.sin(t * 1.6) * 0.05;
    const lefty = f.lefty[f.turn] ? -1 : 1;
    if (f.ph === 'over') st.shot([Math.sin(t * 0.25) * 0.5, 1.75, 5.4], [0, 1.45, 1.2], enter ? 0 : 3, dt, 42);
    else if (f.ph === 'intro') st.shot([0.95 * lefty, 2.25, 5.3], [0.3, 1.75, 0], first ? 0 : 3.5, dt, 42);
    else if (mode !== 'party' && (f.ph === 'stick' || f.ph === 'collect' && f.t < 0.9)) { const s = f.stuck.at(-1) ?? [0, 0, 0]; st.shot([s[1] * 0.3 + 0.35, MID[1] + s[2] * 0.25 + 0.05, 2.0], [s[1] * 0.35, MID[1] + s[2] * 0.3, 0], 6, dt, 42); }
    else st.shot([2 * lefty, 2.5, 9.6], [0.2, MID[1] - 0.06, 0], f.ph === 'fly' ? 1.5 : 5, dt, 16.6); // from far away with a long lens: the board stays big and the head stays beside it
    first = false; st.shadowAt(0, 1.4); st.render(dt);
  }
  function event(kind, words, who, f) {
    const s = f.stuck.at(-1), p = s && { x: MID[0] + s[1] * R, y: MID[1] + s[2] * R, z: 0.15 }, color = players.find((q) => q.id === who)?.color ?? GOLD;
    if (kind === 'stick' && p) st.fx.emit(7, p, { colors: [color, CREAM], speed: 0.5, up: 0.6, size: 0.03, life: 0.4 });
    if ((kind === 'big' || kind === 'out' || kind === 'ton') && p) { st.shake = 0.25; st.fx.emit(45, p, { colors: [GOLD, '#ffffff', color, RED], speed: 1.3, up: 1.8, size: 0.05, life: 0.9, gravity: 3 }); }
    if (kind === 'over') for (const x of [-1, 0, 1]) st.fx.emit(45, { x, y: 2.6, z: 1.6 }, { colors: [GOLD, RED, GREEN, CREAM, '#7fc4d6'], speed: 1.4, up: 2, size: 0.06, life: 2.6, gravity: 1.6, drag: 1.4, flat: 0.25, delay: 0.7 });
  }
  return { render, event, stage: st, resize: () => st.resize(), dispose() { cast.dispose(); goals.looks?.forEach((g) => g.dispose()); goals.tags?.forEach((m) => m.dispose()); sky(); st.dispose(); } };
}
