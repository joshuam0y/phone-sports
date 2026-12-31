// The Sunset Dojo: a roof above the sea. The master in front, everybody else on the mats behind each other's backs. Draws the plain frames of karate-core.js.
import { THREE, Stage, createCharacter, sign, text, pose, flip, at, box, cyl, clamp, lerp, smooth, roundedBox, randomAvatar, rng } from './baseball-kit.js';
import { BELTS, BOARDS, HEARTS, K, STRIKE, TIMES } from './karate-core.js';
import { createCast, painted, paintSky, withMap } from './scenery.js';
import { FONT } from '../fonts.js';

const PLUM = '#4b2c78', DEEP = '#2b1b4d', CREAM = '#fff6ec', PINK = '#ff86b4', TEAL = '#22b8c4', PEACH = '#ffb48f', GOLD = '#ffd23f';
/** One colour, one word and one arrow for each move: what the phone does. */
export const LOOK = [null, { word: 'PUNCH', color: '#ff6fa8' }, { word: 'CHOP', color: '#22b8c4' }, { word: 'KICK', color: '#ffb02e' }, { word: 'BLOCK', color: '#8a63d8' }];
const SAID = [null, ['Great!', '#8ff5e8'], ['Good!', '#ffe27a'], ['Other move', '#ffc6a0'], ['Missed', '#e7d8ff']];

function face(c, kind) {
  const { word, color } = LOOK[kind], arrow = (x, y, a, k = 1) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k); c.beginPath(); c.moveTo(0, -62); c.lineTo(52, 0); c.lineTo(20, 0); c.lineTo(20, 46); c.lineTo(-20, 46); c.lineTo(-20, 0); c.lineTo(-52, 0); c.closePath(); c.fill(); c.restore(); };
  c.fillStyle = CREAM; c.beginPath(); c.arc(256, 256, 250, 0, 7); c.fill(); c.fillStyle = color; c.beginPath(); c.arc(256, 256, 228, 0, 7); c.fill();
  const phone = (x, y, a = 0, k = 1) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k); c.fillStyle = DEEP; c.beginPath(); c.roundRect(-34, -62, 68, 124, 14); c.fill(); c.fillStyle = '#bff3ff'; c.fillRect(-25, -46, 50, 90); c.restore(); c.fillStyle = CREAM; };
  c.fillStyle = CREAM;
  if (kind === 1) { for (const [r, w] of [[108, 10], [72, 14]]) { c.lineWidth = w; c.strokeStyle = CREAM; c.beginPath(); c.arc(256, 172, r, 0, 7); c.stroke(); } phone(256, 172, 0, 0.72); } // growing rings: away from you
  if (kind === 2) { c.save(); c.translate(512, 0); c.scale(-1, 1); phone(140, 178, -0.25, 0.95); c.lineWidth = 34; c.strokeStyle = CREAM; c.lineCap = 'round'; c.beginPath(); c.arc(270, 250, 118, -1.95, -0.62); c.stroke(); arrow(382, 206, 2.35, 0.95); c.restore(); } // a right hand swings to the left
  if (kind === 3) { phone(180, 196, 0, 1); arrow(324, 176, 0, 1.55); }
  if (kind === 4) { c.beginPath(); c.moveTo(256, 62); c.lineTo(364, 98); c.quadraticCurveTo(366, 226, 256, 290); c.quadraticCurveTo(146, 226, 148, 98); c.closePath(); c.fill(); phone(256, 172, 0, 0.98); }
  text(c, word, 256, 362, 104, CREAM, 'center', 400);
}

export function createKarateScene(canvas, { players, people, mode }) {
  const st = new Stage(canvas, { fov: 42, far: 120, sky: '#7a4bb0' }), { scene } = st, last = mode === 'last', N = people.length;
  const unsky = paintSky(st, [[0, '#4a2f8a'], [0.32, '#b05aa8'], [0.5, '#ff8fa8'], [0.62, '#ffc49a'], [1, '#ffd9b0']]); scene.fog = new THREE.Fog('#f79bb0', 30, 105);
  st.light({ sky: 0xffe3ee, ground: 0x9a6ac0, ambient: 1.75, sun: 0xffd9b8, power: 2.1, from: [-5, 9, 6], area: 8, map: 2048 });

  // ---- sea, sun, far islands
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  st.solid([[at(new THREE.CircleGeometry(9, 48), 7, 7.5, -95), '#fff0c2']], { cast: false, receive: false, material: glow });
  st.solid([[at(new THREE.PlaneGeometry(260, 130).rotateX(-Math.PI / 2), 0, -6, -60), '#6a5ac0'], ...Array.from({ length: 16 }, (_, i) => [box(9 - i * 0.42, 0.02, 0.5, 7 + Math.sin(i * 2.4) * 1.2, -5.9, -88 + i * 4.4), i % 2 ? '#ffb7b0' : '#ffd9b8']), ...[[-34, 16, 7], [-20, 11, 4.5], [38, 15, 6]].map(([x, r, h]) => [at(new THREE.SphereGeometry(r, 18, 10).scale(1, h / r, 0.6), x, -6.4, -84), '#5a3f96'])], { cast: false, receive: false });
  // ---- the mats, the step for the master, the frame of the dojo
  const mats = painted(1024, 1024, (g, w) => { g.fillStyle = '#cdb6ee'; g.fillRect(0, 0, w, w); const n = 6, q = w / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = (i + j) % 2 ? '#d9c6f4' : '#c4abe8'; g.fillRect(i * q + 5, j * q + 5, q - 10, q - 10); g.fillStyle = 'rgba(255,255,255,.16)'; for (let k = 1; k < 7; k++) (i + j) % 2 ? g.fillRect(i * q + 5, j * q + k * q / 7, q - 10, 3) : g.fillRect(i * q + k * q / 7, j * q + 5, 3, q - 10); } });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(15, 13).rotateX(-Math.PI / 2), withMap(new THREE.MeshLambertMaterial(), mats)); floor.position.set(0, 0.003, 0); floor.receiveShadow = true; scene.add(floor);
  const wood = [[box(15.6, 0.5, 13.6, 0, -0.26, 0), PLUM], [at(roundedBox(5.6, 0.42, 2.3, 0.08), 0, 0.2, -4.7), '#7a4fc0'], [box(5.7, 0.07, 2.4, 0, 0.41, -4.7), PEACH]];
  for (const s of [-1, 1]) { for (const z of [-6.3, 0.6]) wood.push([cyl(0.17, 0.2, 4.7, s * 7.2, 2.3, z, 14), '#d64f86'], [cyl(0.27, 0.3, 0.35, s * 7.2, 0.17, z, 14), DEEP]); wood.push([box(0.2, 0.26, 9, s * 7.2, 4.5, -2.8), '#d64f86'], [box(0.1, 0.5, 6.8, s * 7.2, 0.35, -2.8), '#8a63d8']); }
  wood.push([at(roundedBox(16.8, 0.36, 0.5, 0.12), 0, 4.75, -6.3), DEEP], [box(15, 0.2, 0.28, 0, 4.2, -6.3), '#d64f86']);
  for (const s of [-1, 1]) for (const [x, z] of [[5.6, -5.4]]) { wood.push([cyl(0.34, 0.26, 0.5, s * x, 0.25, z, 16), TEAL]); for (let i = 0; i < 7; i++) wood.push([at(new THREE.SphereGeometry(0.5, 8, 6).scale(0.16, 1.5, 0.4).translate(0, 0.72, 0).rotateX(0.5 + (i % 2) * 0.25).rotateY(i * 0.9), s * x, 0.45, z), i % 2 ? '#1c9a94' : '#2fb8a8']); }
  st.solid(wood);
  const lamps = []; for (let i = 0; i < 9; i++) lamps.push([at(new THREE.SphereGeometry(0.21, 14, 10).scale(1, 1.2, 1), -6 + i * 1.5, 3.72 - Math.sin(i / 8 * Math.PI) * 0.22, -6.2), [PINK, '#fff0c2', '#7fe5e0'][i % 3]]); st.solid(lamps, { cast: false, receive: false, material: glow });

  // ---- people: the master and the students, each with a belt
  const cast = createCast(st, players), bots = people.filter((p) => p.who < 0).map((p, i) => { const c = createCharacter({ ...randomAvatar(rng(40 + i * 17)), shirt: p.color, hat: 'none' }, p.color); scene.add(c.group); return c; });
  const master = createCharacter({ skin: '#d99e6a', hair: 'none', hairColor: '#ffffff', hat: 'none', face: 'determined', glasses: 'none', shirt: CREAM, pants: CREAM, build: 'regular' }, CREAM); scene.add(master.group); master.group.position.set(-1.45, 0.45, -4.5); master.group.scale.setScalar(1.18);
  const belt = (c) => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.05, 8, 24).rotateX(Math.PI / 2).scale(1, 1.2, 0.86), new THREE.MeshLambertMaterial()); m.position.set(0, 0.02, 0); const knot = new THREE.Mesh(roundedBox(0.1, 0.26, 0.05, 0.02), m.material); knot.position.set(0.05, -0.12, 0.25); knot.rotation.z = 0.25; m.add(knot); c.upper.add(m); c.belt = m.material; };
  const brow = new THREE.Mesh(at(new THREE.SphereGeometry(0.16, 10, 8).scale(0.8, 1.5, 0.6), 0, 0, 0), new THREE.MeshLambertMaterial({ color: '#ffffff' })); brow.position.set(0, -0.2, 0.24); master.head.add(brow); // his beard
  const all = people.map((p, i) => (p.who >= 0 ? cast.list[p.who] : bots[i - players.length])); for (const c of [...all, master]) belt(c); master.belt.color.set(DEEP);
  const gap = N <= 4 ? 1.95 : N <= 6 ? 1.6 : 1.32, seat = (i) => { const k = i % 2 ? (i + 1) / 2 : -i / 2; return [(k - (N % 2 ? 0 : 0.5)) * gap, N > 4 ? (i % 2 ? 0.35 : -0.35) : 0]; };

  // ---- names, what was just said
  const plate = people.map((p) => { const s = sign(st, 1.5, 0.5, 384, (c, w, h) => { const [name, line] = s.userData.words; c.lineJoin = 'round'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const [v, y, size, col] of [[name, h * 0.3, 46, CREAM], [line, h * 0.74, 44, last ? '#ff9fc0' : GOLD]]) { c.font = `800 ${size}px ${FONT}`; c.lineWidth = 12; c.strokeStyle = DEEP; c.strokeText(v, w / 2, y, w - 20); c.fillStyle = col; c.fillText(v, w / 2, y, w - 20); } }); s.material.transparent = true; s.material.depthTest = false; s.renderOrder = 62; return s; });
  const says = people.map(() => { const s = sign(st, 1.7, 0.5, 384, (c, w, h) => { const [v, col] = s.userData.words; c.lineJoin = 'round'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 78px ${FONT}`; c.lineWidth = 18; c.strokeStyle = DEEP; c.strokeText(v, w / 2, h / 2, w - 24); c.fillStyle = col; c.fillText(v, w / 2, h / 2, w - 24); }); s.material.transparent = true; s.material.depthTest = false; s.renderOrder = 75; s.visible = false; return s; });
  const write = (s, a, b) => { s.userData.words = [a, b]; s.userData.set(`${a}|${b}`); };

  // ---- the move that comes: a big round sign, a ring that closes round it, the one after it small
  const faces = LOOK.map((l, k) => l && painted(512, 512, (c) => face(c, k))), over = (map, order) => new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, fog: false });
  const disc = (order) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), over(faces[1])); m.renderOrder = order; scene.add(m); return m; };
  const big = disc(66), small = disc(65), ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1.03, 64), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, fog: false, side: THREE.DoubleSide })); ring.renderOrder = 67; scene.add(ring); big.material.userData.textures = faces.filter(Boolean);
  const BIG = N > 6 ? 1.3 : N > 4 ? 1.15 : 1, CUE = [1.5, 3.3 + (BIG - 1) * 1.6, -4.1], NEXT = [1.5 + 1.95 * BIG, 2.95 + (BIG - 1) * 1.6, -4.1];

  // ---- boards: eight planks over two blocks, each in two halves
  const planks = new THREE.InstancedMesh(roundedBox(0.36, 0.05, 0.42, 0.012, 2), new THREE.MeshLambertMaterial(), N * BOARDS * 2), blocks = new THREE.Group(), o = new THREE.Object3D(), tint = new THREE.Color(); planks.frustumCulled = false; planks.castShadow = true; scene.add(planks, blocks);
  for (let i = 0; i < N * BOARDS * 2; i++) planks.setColorAt(i, tint.set((i >> 1) % 2 ? '#ffc79a' : '#ffb07f'));
  st.solid(people.flatMap((_, i) => { const [x, z] = seat(i); return [-0.3, 0.3].map((d) => [at(roundedBox(0.16, 0.36, 0.44, 0.03), x + d, 0.18, z - 0.78), TEAL]); }), { parent: blocks });
  const flew = ((r2) => Array.from({ length: N * BOARDS * 2 }, () => [r2(), r2(), r2()]))(rng(5));

  /** One body: which strike it is in, how far, and which way round. */
  function act(c, { kind, at: a, guard, wind = 0, i = 0, lefty = false, smash = false, out = 0 }) {
    const t = st.time, u = kind ? smooth(0, STRIKE.hit, a) * (1 - smooth(STRIKE.hit + 0.12, STRIKE.end, a)) : 0, set = (q) => pose(c, lefty ? flip(q) : q), sway = Math.sin(t * 2 + i * 1.3) * 0.012;
    if (out) { const d = smooth(0, 0.6, out); return set({ right: [-0.3, 0.55, 0.36], left: [0.3, 0.55, 0.36], lean: 0.05, head: [0.05 + Math.sin(t * 1.6 + i) * 0.05, 0], legs: [[1.5 * d, -0.25], [1.5 * d, 0.25]], drop: 0.56 * d }); } // sits down and watches
    if (smash) { const down = kind ? smooth(0, STRIKE.hit, a) : 0, up = kind ? 0 : wind; return set({ right: [-0.12, lerp(lerp(1.1, 2.0, up), 0.72, down), lerp(lerp(0.4, 0.1, up), 0.72, down)], left: [0.2, 1.0, 0.36], lean: lerp(0.12 - up * 0.12, 0.62, down), turn: lerp(-0.2, 0.2, down), head: [0.25, 0], legs: [[-0.2, -0.2], [0.3, 0.2]] }); }
    if (guard && !kind) return set({ right: [-0.1, 1.42, 0.38], left: [0.14, 1.3, 0.4], lean: 0.08, turn: 0, head: [0.1, 0], legs: [[-0.2, -0.24], [0.2, 0.24]] });
    const k = kind || (wind ? wind0 : 0), w = kind ? 0 : wind; let right = [-0.3, 0.98 + sway, 0.2], left = [0.24, 1.16 + sway, 0.4], turn = -0.15, lean = 0.05, legs = [[-0.22, -0.16], [0.26, 0.12]], lift = 0;
    if (k === 1) { right = [lerp(-0.3, -0.02, u), lerp(1.0, 1.36, u), lerp(0.2 - w * 0.3, 0.88, u)]; left = [0.3, lerp(1.16, 0.95, u), lerp(0.4, 0.12, u)]; turn = lerp(-0.15 - w * 0.4, 0.45, u); lean = 0.05 + u * 0.12; legs = [[-0.34, -0.12], [0.3 + u * 0.2, 0.1]]; }
    else if (k === 2) { const q = lerp(-1.7, 0.9, kind ? smooth(0, STRIKE.hit * 1.6, a) : 0); const f = kind ? 1 - smooth(0.3, STRIKE.end, a) : w; right = [lerp(-0.3, -0.05 + Math.sin(q) * 0.72, f), lerp(1.0, 1.4, f), lerp(0.2, 0.1 + Math.cos(q) * 0.7, f)]; turn = lerp(-0.15, q * 0.42, f); }
    else if (k === 3) { right = [-0.42, lerp(1.0, 1.2, u + w), 0.05]; left = [0.42, 1.25, 0.2]; legs = [[lerp(-0.3 - w * 0.3, 1.75, u), -0.08], [-0.06 * u, 0.06]]; lean = -0.38 * u; lift = u * 0.06; }
    else if (k === 4) { right = [lerp(-0.3, -0.1, w), lerp(1, 1.42, w), lerp(0.2, 0.4, w)]; left = [0.14, lerp(1.16, 1.3, w), 0.4]; }
    set({ right, left, turn, lean, legs, lift, head: [0.02, 0] });
  }
  let wind0 = 0, first = true, before = '', beat = { kind: 0, at: 9 }, spin = 0; const pop = people.map(() => ({ y: 0 }));

  function render(f, dt) {
    const t = st.time, enter = f.ph !== before, front = ['ready', 'smash', 'show'].includes(before); before = f.ph; beat.at += dt; spin += dt;
    const breaking = ['ready', 'smash', 'show'].includes(f.ph), done = f.ph === 'over', list = f.ph === 'play' ? f.notes.filter((n) => n[1] > f.clock - 0.12).sort((a, b) => a[1] - b[1]) : [], now = list[0], then = list[1];
    // ---- the master
    const left = now ? now[1] - f.clock : 9; wind0 = now ? now[2] : 0; const own = beat.at < STRIKE.end ? beat.kind : 0;
    act(master, own && own < 4 ? { kind: own, at: beat.at } : { kind: 0, guard: own === 4 || (wind0 === 4 && left < 0.7), wind: smooth(0.75, 0.15, left) }); if (breaking || f.ph === 'intro' || f.ph === 'name') act(master, { kind: 0, wind: 0 });
    master.group.visible = !breaking; // the camera stands where he does
    // ---- the sign and its ring
    big.visible = ring.visible = Boolean(now) && left < TIMES.LEAD + 0.5; small.visible = Boolean(now && then) && big.visible;
    if (big.visible) { const near = clamp(left / TIMES.LEAD, 0, 1), k = 0.98 + 0.12 * smooth(0.12, 0, Math.abs(left)); big.material.map = faces[now[2]]; big.position.set(...CUE); big.quaternion.copy(st.camera.quaternion); big.scale.setScalar(BIG * k * smooth(TIMES.LEAD + 0.5, TIMES.LEAD + 0.2, left)); ring.position.set(...CUE); ring.quaternion.copy(st.camera.quaternion); ring.scale.setScalar(BIG * (1.02 + near * 0.85)); ring.material.color.set(left < 0.16 ? '#ffffff' : LOOK[now[2]].color); ring.material.opacity = left < TIMES.LEAD ? 1 - near * 0.45 : 0; }
    if (small.visible) { small.material.map = faces[then[2]]; small.material.opacity = 0.8; small.position.set(...NEXT); small.quaternion.copy(st.camera.quaternion); small.scale.setScalar(0.5 * BIG); }
    // ---- the students
    const win = done || f.ph === 'rest' ? Math.max(...f.f.map((q) => (last ? q[K.hearts] * 1e6 : 0) + q[K.points])) : -1;
    f.f.forEach((q, i) => {
      const c = all[i], who = q[K.who]; if (!c) return; if (who >= 0) cast.keep(who); const [x, z] = seat(i), away = who >= 0 && !f.on[who], sat = last && q[K.hearts] <= 0, lefty = who >= 0 && Boolean(f.lefty[who]);
      pop[i].y = sat ? pop[i].y + dt : 0; c.group.position.set(x, 0, z); c.group.rotation.set(0, Math.PI, 0); c.belt.color.set(last ? DEEP : BELTS[clamp(f.belt, 0, 2)].color);
      if (done && !sat) { c.group.rotation.y = 0.15; c.animate((last ? q[K.hearts] * 1e6 : 0) + q[K.points] === win ? 'cheer' : 'idle', t, dt); }
      else if (f.ph === 'show' && q[K.boards] > 0) c.animate('cheer', t, dt);
      else act(c, { kind: q[K.move], at: q[K.at], guard: q[K.guard] > 0, i, lefty, smash: f.ph === 'ready' || f.ph === 'smash', wind: f.ph === 'ready' ? smooth(1.2, 0.2, TIMES.READY - f.t) : f.ph === 'smash' ? 1 : 0, out: sat ? pop[i].y : 0 });
      const p = plate[i], tall = sat ? 1.5 : 2.12; p.visible = !done; p.position.set(x, tall, z); p.quaternion.copy(st.camera.quaternion); p.scale.setScalar(N > 4 ? 0.82 : 1); p.material.opacity = away || sat ? 0.6 : 1;
      write(p, people[i].name, last ? (q[K.hearts] > 0 ? '♥'.repeat(q[K.hearts]) + '♡'.repeat(Math.max(0, HEARTS - q[K.hearts])) : 'Out') : String(q[K.points]));
      const s = says[i], ago = q[K.ago], smashed = breaking && q[K.boards] > 0 && q[K.smash] < 2.4 && q[K.smash] > 0.1; s.visible = smashed || (f.ph === 'play' && q[K.said] > 0 && ago < 0.75);
      if (s.visible) { if (smashed) write(s, `${q[K.boards]} ${q[K.boards] === 1 ? 'board' : 'boards'}!`, GOLD); else write(s, ...(SAID[q[K.said]] ?? SAID[1])); const u = smashed ? q[K.smash] : ago; s.position.set(x, tall + 0.42 + Math.min(0.2, u * 0.35), z + 0.05); s.quaternion.copy(st.camera.quaternion); s.scale.setScalar((N > 4 ? 0.8 : 1) * (0.7 + 0.3 * smooth(0, 0.12, u))); }
      // boards
      for (let k = 0; k < BOARDS; k++) for (const h of [0, 1]) {
        const id = (i * BOARDS + k) * 2 + h, sgn = h ? 1 : -1, fromTop = BOARDS - 1 - k, gone = fromTop < q[K.boards] ? Math.max(0, q[K.smash] - STRIKE.hit - fromTop * 0.035) : 0, y = 0.385 + k * 0.056, [a, b, e] = flew[id];
        const fall = Math.min(1, gone * 2.4), low = 0.04 + a * 0.12; o.position.set(x + sgn * (0.183 + fall * (0.16 + a * 0.34)), Math.max(low, y + gone * (0.6 + b) - gone * gone * 5.5), z - 0.78 + fall * (e - 0.5) * 0.7); o.rotation.set(fall * (e - 0.5) * 1.4, fall * (b - 0.5) * 2, -sgn * fall * (0.5 + a * 0.5) * (o.position.y <= low ? 0.35 : 1)); o.scale.setScalar(breaking ? 1 : 0.0001); o.updateMatrix(); planks.setMatrixAt(id, o.matrix);
      }
    });
    planks.visible = blocks.visible = breaking; planks.instanceMatrix.needsUpdate = breaking; if (enter && breaking) planks.instanceColor.needsUpdate = true;
    // ---- camera: behind everybody; from the front when boards break and at the end
    const wide = Math.max(1, (N - 1) * gap / 5.85), slim = st.camera.aspect < 1.4 ? 1.15 : 1;
    if (f.ph === 'intro') { const u = smooth(0, TIMES.INTRO, f.t); st.shot([lerp(5, 0.35, u), lerp(4.4, 3.35, u), lerp(9.5, 6.9 * wide * slim, u)], [0.35, 1.95, -3], first ? 0 : 5, dt, 42); }
    else if (breaking) st.shot([0.7, 2.1, -6.5 * wide * slim], [0, 1.72, 0], front ? 3 : 0, dt, 44);
    else if (done) st.shot([Math.sin(t * 0.3) * 0.6, 1.9, 6 * wide * slim], [0, 1.15, 0], enter ? 0 : 2, dt, 42);
    else st.shot([0.35, 3.35, 6.9 * wide * slim], [0.35, 1.95, -3], enter && f.ph === 'name' ? 0 : 4, dt, 42);
    first = false; st.shadowAt(0, -1); st.render(dt);
  }
  function event(kind, words, i, f) {
    const [x, z] = Number.isInteger(i) && i >= 0 && i < N ? seat(i) : [0, 0];
    if (kind === 'master') beat = { kind: f?.beat ?? 1, at: STRIKE.hit * 0.4 };
    if (kind === 'great') st.fx.emit(14, { x, y: 1.5, z: z - 0.7 }, { colors: [GOLD, '#ffffff', '#8ff5e8'], speed: 1.6, up: 1.2, size: 0.07, life: 0.45, gravity: 2 });
    if (kind === 'good') st.fx.emit(6, { x, y: 1.45, z: z - 0.7 }, { colors: ['#ffffff', PEACH], speed: 1.1, up: 0.9, size: 0.06, life: 0.35, gravity: 2 });
    if (kind === 'heart') st.fx.emit(8, { x, y: 1.9, z }, { colors: [PINK, '#ff5c8a'], speed: 1, up: 1.6, size: 0.08, life: 0.6, gravity: 3 });
    if (kind === 'crack') { st.shake = Math.max(st.shake, 0.45); st.fx.emit(20, { x, y: 0.75, z: z - 0.78 }, { colors: ['#ffc79a', PEACH, '#ffffff'], speed: 1.9, up: 1.8, size: 0.07, life: 0.6, gravity: 5, delay: STRIKE.hit * 0.6 }); }
    if (kind === 'over') for (const q of [-2.4, 0, 2.4]) st.fx.emit(45, { x: q, y: 3.4, z: 0.4 }, { colors: [PINK, TEAL, GOLD, '#ffffff', '#a98bff'], speed: 2, up: 2.4, size: 0.08, life: 2.6, gravity: 2, drag: 1.4, flat: 0.25 });
  }
  return { render, event, stage: st, resize: () => st.resize(), dispose() { unsky?.(); cast.dispose(); bots.forEach((c) => c.dispose()); master.dispose(); faces.forEach((m) => m?.dispose()); st.dispose(); } };
}
