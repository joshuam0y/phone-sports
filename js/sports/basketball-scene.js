// Sunset Court: a rooftop-high city court at dusk. Draws the plain frames made by basketball-core.js.
import { THREE, Stage, Crowd, Trail, sign, text, pose, flip, runPose, at, box, cyl, clamp, lerp, smooth, roundedBox, rng } from './baseball-kit.js';
import { ARC, BALL, BEAT, BOARD, FEEL, RIM, ROUNDS, TIPS, flight, spotAt } from './basketball-core.js';
import { createCast, fromBody, painted, paintSky, withMap } from './scenery.js';

const CORAL = '#e8653f', TEAL = '#1f8c8f', CREAM = '#fff3da', NAVY = '#28305e', GOLD = '#ffd23f';

export function createBasketballScene(canvas, { players, mode }) {
  const st = new Stage(canvas, { fov: 40, far: 260 }), { scene } = st;
  const sky = paintSky(st, [[0, '#4657b8'], [0.22, '#b868b4'], [0.42, '#ff8f7a'], [0.56, '#ffc27a'], [0.7, '#ffe6a6'], [1, '#ffe6a6']]);
  scene.fog = new THREE.Fog('#ffae84', 24, 120);
  st.light({ sky: 0xffd9c9, ground: 0x8a6a8c, ambient: 2.05, sun: 0xffd9a8, power: 2.5, from: [-9, 14, 7], area: 10, map: 2048 });

  // ---- the floor
  const W = 17, D = 13.4, map = painted(1600, Math.round(1600 * D / W), (g, w, h) => {
    const k = w / W, X = (x) => (x + W / 2) * k, Z = (z) => (z + 2) * k;
    g.fillStyle = CORAL; g.fillRect(0, 0, w, h);
    g.fillStyle = TEAL; g.beginPath(); g.arc(X(0), Z(0), ARC * k, 0, 7); g.fill();
    g.fillStyle = '#f08a4b'; g.fillRect(X(-2.45), 0, 4.9 * k, Z(4.2)); g.beginPath(); g.arc(X(0), Z(4.2), 1.8 * k, 0, 7); g.fill();
    const r = rng(4); for (let i = 0; i < 2600; i++) { g.fillStyle = r() < 0.5 ? '#ffffff0c' : '#0000000d'; g.fillRect(r() * w, r() * h, 3 + r() * 5, 3 + r() * 5); }
    g.strokeStyle = CREAM; g.lineWidth = 0.09 * k; g.beginPath(); g.arc(X(0), Z(0), ARC * k, 0, 7); g.stroke();
    g.strokeRect(X(-2.45), -10, 4.9 * k, Z(4.2) + 10); g.beginPath(); g.arc(X(0), Z(4.2), 1.8 * k, 0, 7); g.stroke();
    g.beginPath(); g.arc(X(0), Z(0), 1.25 * k, 0, Math.PI); g.stroke();
    g.strokeRect(0.2 * k, Z(-1.55), w - 0.4 * k, h - Z(-1.55) - 0.2 * k);
    g.save(); g.translate(X(0), Z(9.5)); g.globalAlpha = 0.9; text(g, 'SUNSET COURT', 0, 0, 1.15 * k, CREAM, 'center'); g.restore();
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2).translate(0, 0, D / 2 - 2), withMap(new THREE.MeshLambertMaterial(), map)); floor.receiveShadow = true; scene.add(floor);
  st.solid([[box(60, 0.2, 40, 0, -0.12, 6), '#6d5a86'], [box(W + 0.7, 0.1, D + 0.7, 0, -0.06, D / 2 - 2), '#4b3b68']], { cast: false });

  // ---- city, fence, trees, benches
  const r = rng(11), town = [], glow = [];
  for (const [z, n, color, tall] of [[-62, 26, '#c07fae', 19], [-42, 22, '#9a68a8', 11.5], [-26, 17, '#6d5596', 6]]) for (let i = 0; i < n; i++) {
    const w = 3.4 + r() * 4, h = tall * (0.45 + r() * 0.75), x = (i - n / 2 + r() * 0.6) * (z === -26 ? 4.6 : 6);
    town.push([box(w, h, 4, x, h / 2 - 1, z), color]); if (r() < 0.4) town.push([box(w * 0.35, 1.6, 2, x, h - 0.4, z), color]);
    for (let a = 0.7; a < w - 0.6; a += 1.05) for (let b = 1.6; b < h - 1.6; b += 1.5) if (r() < 0.42) glow.push([box(0.5, 0.7, 0.06, x - w / 2 + a, b, z + 2.03), r() < 0.7 ? '#ffd98a' : '#ffb06b']);
  }
  st.solid(town, { cast: false, receive: false });
  const shine = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  st.solid(glow, { cast: false, receive: false, material: shine });
  // The sun goes down between the towers.
  const sun = new THREE.Mesh(new THREE.PlaneGeometry(74, 74), withMap(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false }), painted(256, 256, (g) => { const k = g.createRadialGradient(128, 128, 20, 128, 128, 128); k.addColorStop(0, '#fffbe0'); k.addColorStop(0.2, '#ffeeb0'); k.addColorStop(0.23, '#ffd98aa0'); k.addColorStop(1, '#ffb06a00'); g.fillStyle = k; g.fillRect(0, 0, 256, 256); })));
  sun.position.set(-15, 17, -84); sun.renderOrder = -20; scene.add(sun);
  // Light falls from the four lamps.
  const beams = []; for (const s of [-1, 1]) for (const z of [-3, 8.5]) beams.push([at(new THREE.ConeGeometry(2.3, 6.1, 20, 1, true), s * 7.7, 3.12, z), '#ffe9b8']);
  st.solid(beams, { cast: false, receive: false, flat: false, material: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.09, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }) });
  const set = [], net = [];
  for (let x = -10; x <= 10; x += 2.5) set.push([cyl(0.06, 0.06, 3.6, x, 1.8, -4.4, 8), NAVY]);
  for (const y of [0.15, 1.8, 3.55]) set.push([box(20, 0.07, 0.07, 0, y, -4.4), NAVY]);
  const wire = painted(64, 64, (g) => { g.strokeStyle = '#3a3f70b0'; g.lineWidth = 4; for (const s of [-64, 0, 64]) { g.beginPath(); g.moveTo(s, 0); g.lineTo(s + 64, 64); g.moveTo(s + 64, 0); g.lineTo(s, 64); g.stroke(); } });
  wire.wrapS = wire.wrapT = THREE.RepeatWrapping; wire.repeat.set(60, 10.5);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(20, 3.5), withMap(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), wire)); mesh.position.set(0, 1.8, -4.4); scene.add(mesh);
  const seats = [];
  for (const s of [-1, 1]) {
    for (let k = 0; k < 2; k++) { set.push([box(0.9, 0.42 + k * 0.42, 9, s * (9.4 + k), (0.42 + k * 0.42) / 2, 2.4), k ? '#7a4f8f' : '#5f4180']); for (let i = 0; i < 9; i++) if ((i * 5 + k * 3 + s) % 4) seats.push([s * (9.4 + k), 0.44 + k * 0.42, -1.6 + i, -s * Math.PI / 2 - s * 0.25]); }
    for (const z of [-3, 8.5]) { set.push([cyl(0.09, 0.12, 6.4, s * 8.6, 3.2, z, 10), NAVY], [at(roundedBox(1.3, 0.35, 0.5, 0.1), s * 8.3, 6.4, z), NAVY]); net.push([box(1.1, 0.06, 0.4, s * 8.3, 6.2, z), '#fff2c4']); }
    for (const [x, z, q] of [[7.6, -6.4, 1], [10.4, -7.2, 1.3], [4.4, -7.4, 0.9]]) set.push([cyl(0.14 * q, 0.2 * q, 1.9 * q, s * x, 0.95 * q, z, 8), '#6b4a3a'], [at(new THREE.IcosahedronGeometry(1.25 * q, 1), s * x, 2.7 * q, z), '#3e8f6c'], [at(new THREE.IcosahedronGeometry(0.85 * q, 1), s * x + 0.7 * q, 3.3 * q, z + 0.2), '#4fa77a']);
  }
  // Lanterns between the lamp posts.
  for (let i = 0; i <= 16; i++) { const u = i / 16, x = lerp(-8.3, 8.3, u), y = 6 - Math.sin(u * Math.PI) * 1.3; if (i < 16) { const x2 = lerp(-8.3, 8.3, u + 1 / 16), y2 = 6 - Math.sin((u + 1 / 16) * Math.PI) * 1.3; set.push([at(new THREE.BoxGeometry(Math.hypot(x2 - x, y2 - y) + 0.02, 0.02, 0.02).rotateZ(Math.atan2(y2 - y, x2 - x)), (x + x2) / 2, (y + y2) / 2, -3), NAVY]); } if (i % 2) net.push([at(new THREE.SphereGeometry(0.13, 10, 8), x, y - 0.17, -3), [GOLD, '#ff8fb0', '#7fe3d4'][i % 3]]); }
  st.solid(set); st.solid(net, { cast: false, receive: false, material: shine });
  const crowd = new Crowd(st, seats, 5);

  // ---- the hoop
  const hoop = new THREE.Group(); scene.add(hoop);
  const z0 = BOARD.z, mid = (BOARD.low + BOARD.high) / 2, tall = BOARD.high - BOARD.low;
  st.solid([
    [box(BOARD.w * 2 + 0.12, tall + 0.12, 0.06, 0, mid, z0 - 0.06), CORAL],
    [cyl(0.13, 0.17, 3.7, 0, 1.85, -1.9, 14), NAVY], [box(0.13, 0.13, 1.35, 0, 3.5, -1.2), NAVY], [box(1.5, 0.35, 1.1, 0, 0.18, -1.95), TEAL], [at(roundedBox(0.44, 1.7, 0.44, 0.12), 0, 1.15, -1.9), GOLD],
  ], { parent: hoop });
  // The board itself glows a little, so that it stands out against the evening.
  st.solid([
    [at(roundedBox(BOARD.w * 2, tall, 0.07, 0.03), 0, mid, z0 - 0.035), '#fff6e2'], ...[[0.62, 0.05, 0, 3.24], [0.62, 0.05, 0, 3.7]].map(([w, h, x, y]) => [box(w, h, 0.02, x, y, z0 + 0.01), CORAL]), ...[-0.29, 0.29].map((x) => [box(0.05, 0.5, 0.02, x, 3.47, z0 + 0.01), CORAL]),
    [box(0.16, 0.07, 0.24, 0, RIM.y - 0.03, z0 + 0.1), '#ff5a36'],
  ], { parent: hoop, cast: false, material: shine });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(RIM.r, 0.024, 10, 36).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#ff5a36', emissive: '#7a1f08' })); rim.position.y = RIM.y; rim.castShadow = true; hoop.add(rim);
  const strings = [], N = 12, ring = (k, j) => { const a = (j + (k % 2) / 2) / N * Math.PI * 2, q = [RIM.r, 0.225, 0.185, 0.165][k]; return new THREE.Vector3(Math.cos(a) * q, -k * 0.15, Math.sin(a) * q); };
  for (let k = 0; k < 3; k++) for (let j = 0; j < N; j++) for (const d of k % 2 ? [0, 1] : [0, -1]) { const a = ring(k, j), b = ring(k + 1, (j + d + N) % N), dir = b.clone().sub(a), g = new THREE.CylinderGeometry(0.008, 0.008, dir.length(), 4); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())); strings.push([g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), '#fffdf3']); }
  const basket = st.solid(strings, { receive: false, parent: hoop }); basket.position.y = RIM.y;
  const rails = st.solid([[box(4.4, 0.06, 0.2, 0, 0.03, -1.6), NAVY], [box(4.4, 0.06, 0.2, 0, 0.03, -2.3), NAVY]], { cast: false });
  let swing = 0;

  // ---- balls
  const skin = (a, b, seam) => painted(256, 128, (g) => { g.fillStyle = a; g.fillRect(0, 0, 256, 128); if (b) { g.fillStyle = b; for (let i = 0; i < 4; i += 2) g.fillRect(i * 64, 0, 64, 128); } g.strokeStyle = seam; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 64); g.lineTo(256, 64); for (const x of [0, 64, 128, 192, 256]) { g.moveTo(x, 0); g.lineTo(x, 128); } g.stroke(); });
  const sphere = new THREE.SphereGeometry(BALL, 22, 16), looks = [withMap(new THREE.MeshLambertMaterial(), skin('#ee7a2e', null, '#4a2010')), withMap(new THREE.MeshLambertMaterial({ emissive: '#4a3000' }), skin(GOLD, '#4b62d8', '#fffdf3'))];
  const balls = Array.from({ length: 36 }, () => { const m = new THREE.Mesh(sphere, looks[0]); m.castShadow = true; m.visible = false; scene.add(m); return m; });
  const trails = players.map((p) => new Trail(st, p.color, 18)), flying = new Map();
  // The rack beside the shooter.
  const rack = new THREE.Group(); scene.add(rack);
  st.solid([[box(1.5, 0.05, 0.32, 0, 0.62, 0), NAVY], [box(1.5, 0.05, 0.05, 0, 0.72, 0.16), NAVY], [box(1.5, 0.05, 0.05, 0, 0.72, -0.16), NAVY], ...[-0.7, 0.7].map((x) => [box(0.06, 0.74, 0.34, x, 0.37, 0), CORAL])], { parent: rack });
  rack.visible = mode === 'racks';

  // ---- people, and what each of them needs to see: the closing ring and the strength of the last flick
  const cast = createCast(st, players), v = new THREE.Vector3();
  const plain = (color, o = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthTest: false });
  const ui = players.map((p) => {
    const g = new THREE.Group(), aim = new THREE.Mesh(new THREE.RingGeometry(0.17, 0.205, 40), plain('#ffffff')), close = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 48), plain(p.color)), dot = new THREE.Mesh(new THREE.CircleGeometry(0.17, 32), plain('#5fe36a', 0));
    const bar = new THREE.Group(), slab = (w, h, c, z, y = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), plain(c)); m.position.set(0, y, z); m.renderOrder = 60 + z * 1000; bar.add(m); return m; };
    slab(0.23, 1.06, '#1c1530', 0); slab(0.17, 1, '#6b5a92', 0.001); const good = slab(0.17, FEEL.slack * 2 / 1.1, '#5fe36a', 0.002), mark = slab(0.33, 0.06, '#ffffff', 0.003);
    bar.position.set(0.66, -0.75, 0); const word = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.3), plain('#ffffff')); word.position.set(1.05, -0.02, 0); word.renderOrder = 70; g.add(word); for (const m of [dot, aim, close]) m.renderOrder = 60; g.add(dot, aim, close, bar); scene.add(g);
    return { g, aim, close, dot, bar, good, mark, word, age: 9, seen: '' };
  });
  const words = ['Great!', ...TIPS.slice(1).map((s) => s.split(':')[0])].map((s, i) => painted(400, 80, (g) => { g.fillStyle = i ? '#1c1530e0' : '#2f9a4ef0'; g.beginPath(); g.roundRect(4, 4, 392, 72, 36); g.fill(); text(g, s, 200, 42, 46, '#fffdf3', 'center', 360); }));
  // A dotted line shows the way to the hoop: it leads a hoop that moves, and lights up when it is time.
  const DOTS = 11, dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, fog: false }), DOTS * players.length), tint = new THREE.Color(), spot = new THREE.Object3D();
  dots.frustumCulled = false; for (let i = 0; i < DOTS * players.length; i++) dots.setColorAt(i, tint.set('#ffffff')); scene.add(dots);
  const ways = players.map(() => ({ key: '', path: [] }));
  let hoopWas = 0, hoopGoes = 0;

  let last = '', shown = -1;
  function render(f, dt) {
    const t = st.time, enter = f.ph !== last; last = f.ph;
    const rule = ROUNDS[mode === 'timed' ? f.kind : 0] ?? ROUNDS[0], wide = rule.rim ?? 1, size = lerp(rim.scale.x, wide, clamp(dt * 6, 0, 1));
    hoop.position.x = f.ph === 'play' ? f.hoop : lerp(hoop.position.x, f.hoop, clamp(dt * 4, 0, 1)); rails.visible = Boolean(rule.slide || rule.hop);
    rim.scale.set(size, 1, size); basket.position.y = RIM.y; hoopGoes = lerp(hoopGoes, dt > 0 ? (f.hoop - hoopWas) / dt : 0, 0.2); hoopWas = f.hoop; let dotted = 0;
    swing = Math.max(0, swing - dt * 1.8); basket.scale.set(size * (1 + Math.sin(swing * 14) * swing * 0.12), 1 + Math.sin(swing * 20) * swing * 0.3, size * (1 + Math.sin(swing * 14) * swing * 0.12));
    let used = 0;
    const put = (x, y, z, gold, turn) => { const m = balls[used++]; if (!m) return; m.visible = true; m.material = looks[gold ? 1 : 0]; m.position.set(x, y, z); m.rotation.set(turn, 0.6, 0); };
    f.p.forEach(([i, x, z, state, age, gold, streak, beat, high = 0]) => {
      const c = players[i] && cast.keep(i); if (!c) return;
      const u = ui[i], active = f.ph === 'play' && (mode === 'timed' || i === f.turn), face = Math.atan2(f.hoop - x, -z), lefty = f.lefty[i], put2 = (p) => pose(c, lefty ? flip(p) : p);
      c.group.position.set(x, high, z); let hands = null;
      if (f.ph === 'over' || (f.ph === 'break' && mode === 'timed')) { c.group.rotation.y = Math.PI; c.animate(f.score[i] === Math.max(...f.score) ? 'cheer' : 'idle', t, dt); }
      else if (state === 0) { c.group.rotation.y = Math.atan2(c.group.position.x - (c.px ?? x), c.group.position.z - (c.pz ?? z) - 1e-4); runPose(c, t); }
      else if (!active && f.ph !== 'intro') { c.group.rotation.y = 2.4; c.animate('idle', t, dt); }
      else {
        c.group.rotation.y = face;
        if (state === 3) { // up, wrist over, and down again
          const up = smooth(0, 0.12, age), down = smooth(0.35, 0.6, age), y = lerp(lerp(1.35, 1.98, up), 1.1, down);
          put2({ right: [-0.16, y, lerp(0.35, 0.42, up)], left: [0.18, y - 0.12, lerp(0.35, 0.3, up)], lift: high ? 0 : Math.sin(clamp(age / 0.5, 0, 1) * Math.PI) * 0.28, head: [-0.3 * up * (1 - down), 0], legs: [[0.05, -0.05], [-0.05, 0.05]] });
        } else {
          const got = state === 2 ? smooth(0, 0.35, age) : 0, dip = state === 2 && beat < 0.35 && beat > 0 ? 1 - beat / 0.35 : 0, y = lerp(1.0, 1.32, got) - (high ? 0 : dip * 0.1) + high * 0.9;
          hands = [0, y + 0.03, 0.44]; put2({ right: [-0.15, y, 0.4], left: [0.15, y, 0.4], lean: 0.08, drop: 0.06 + dip * 0.07, legs: [[0.25, -0.08], [0.1, 0.08]], head: [-0.2, 0] });
        }
      }
      c.px = x; c.pz = z;
      if (hands && (active || f.ph === 'intro')) { fromBody(c, ...hands, v); put(v.x, v.y, v.z, gold, 0.3); }
      // The ring closes on the white circle; flick when they meet.
      const on = active && state !== 0; u.g.visible = on;
      if (on) {
        u.g.position.set(x, 2.42 + high + (players.length > 6 && i % 2 ? 0.55 : 0), z).addScaledVector(v.set(-x, 0, -z).normalize(), 0.4); u.g.quaternion.copy(st.camera.quaternion);
        const far = clamp(beat / BEAT, 0, 1), hot = state === 2 && Math.abs(beat) < 0.14;
        u.close.visible = state === 2 && beat < BEAT; u.close.scale.setScalar(lerp(0.2, 0.75, far)); u.close.material.opacity = lerp(1, 0.25, far);
        u.dot.material.opacity = hot ? 0.75 : 0; u.aim.scale.setScalar(hot ? 1.12 : 1);
        if (state === 2) { // the way there
          const key = `${x.toFixed(1)},${z.toFixed(1)},${f.kind}`, w = ways[i]; if (w.key !== key) { w.key = key; const k = flight([0, 2.35, Math.hypot(x, z)], { g: rule.g, rim: 3 }); w.path = k.path.slice(0, Math.max(2, Math.round(k.scored * 60))); }
          const tx = f.hoop + clamp(hoopGoes, -1.2, 1.2) * w.path.length / 60 * (rule.slide ? 0.7 : 0), far = Math.hypot(x, z), glow = hot ? 1 : clamp(1 - beat / 0.5, 0, 0.6);
          for (let k = 0; k < DOTS; k++) { const q = w.path[Math.floor((k + 0.9 + (t * 1.2 % 1)) / (DOTS + 1) * (w.path.length - 1))]; if (!q) break; const s = 1 - q[2] / far; spot.position.set(lerp(x, tx, s), q[1], lerp(z, 0, s)); spot.scale.setScalar(0.6 + glow * 0.7); spot.updateMatrix(); dots.setMatrixAt(dotted, spot.matrix); dots.setColorAt(dotted++, tint.set(hot ? '#7dff86' : p0(i))); }
        }
        // For a moment after a shot: what to change.
        const key = f.aim[i].join(); if (state === 3 && u.seen !== `${key}/${f.score[i]}/${f.ball[i]}`) { u.seen = `${key}/${f.score[i]}/${f.ball[i]}`; u.age = 0; } u.age += dt; u.word.visible = f.aim[i][0] >= 0 && u.age < 1.1; if (u.word.visible) { u.word.material.map = words[clamp(Math.round(f.aim[i][2]), 0, words.length - 1)]; u.word.material.needsUpdate = !u.painted; u.painted = true; u.word.scale.setScalar(smooth(0, 0.12, u.age)); }
        const [power, need] = f.aim[i]; u.bar.visible = power >= 0; if (power >= 0) { u.good.position.y = need / 1.1 - 0.5; u.mark.position.y = clamp(power / 1.1, 0, 1) - 0.5; u.mark.material.color.set(Math.abs(power - need) <= FEEL.slack ? '#5fe36a' : '#ffffff'); }
      }
      if (streak >= 3 && active && Math.random() < dt * 22) st.fx.emit(1, { x, y: 1.9, z }, { colors: ['#ff9a3d', GOLD, '#ff5a36'], speed: 0.3, up: 1.2, size: 0.09, life: 0.5, gravity: -1 });
    });
    const now = new Set();
    for (const [id, x, y, z, gold] of f.balls) {
      put(x, y, z, gold, -t * 9); now.add(id);
      const own = flying.get(id); if (own === undefined) continue;
      if (y > 2.2) trails[own]?.push(v.set(x, y, z), 0.09);
    }
    for (const [id, own] of flying) if (!now.has(id)) { flying.delete(id); if (![...flying.values()].includes(own)) trails[own]?.clear(); }
    if (mode === 'racks') {
      const me = f.p[f.turn], n = f.rack[f.turn] % 5;
      if (me) { const [sx, sz] = spotAt(n, ARC), a = Math.atan2(-sx, -sz); rack.position.set(sx + Math.cos(a) * 1.15, 0, sz - Math.sin(a) * 1.15); rack.rotation.y = a + Math.PI / 2;
        for (let k = f.ball[f.turn] + 1; k < 5; k++) { v.set((k - 2) * 0.28, 0.79, 0).applyAxisAngle(UP, rack.rotation.y).add(rack.position); put(v.x, v.y, v.z, k === 4, 0.4); } }
    }
    for (let i = used; i < balls.length; i++) balls[i].visible = false;
    dots.count = dotted; dots.instanceMatrix.needsUpdate = true; dots.instanceColor.needsUpdate = true;

    // ---- camera
    if (f.ph === 'over' || (f.ph === 'break' && mode === 'timed')) { const a = f.ph === 'over' ? t * 0.15 : 0.3; st.shot([Math.sin(a) * 2.5 + 0.8, 1.9, 1.2], [f.p.reduce((s, p) => s + p[1], 0) / f.p.length, 1.25, 6], enter ? 0 : 2, dt, 48); }
    else if (mode === 'timed') { const near = clamp((rule.r - 4.7) / 2, 0, 1); st.shot([0.6, 3.2 + near * 0.3, 10.9 + near * 1.9], [0, 2.05, 0.6], shown < 0 ? 0 : 2.2, dt, 41); }
    else { const [sx, sz] = spotAt(f.rack[f.turn] % 5, ARC), a = Math.atan2(sx, sz); st.shot([sx + Math.sin(a) * 6 - Math.cos(a) * 0.7, 3.5, sz + Math.cos(a) * 6 + Math.sin(a) * 0.7], [sx * 0.3, 1.85, sz * 0.3], shown < 0 || (enter && f.ph === 'intro') ? 0 : 3, dt, 37); }
    shown = f.turn; st.shadowAt(0, 4); crowd.update(dt); st.render(dt);
  }
  const p0 = (i) => players[i].color;
  const UP = new THREE.Vector3(0, 1, 0);
  function event(kind, words, who, f) {
    const i = players.findIndex((p) => p.id === who);
    if (kind === 'shot') { const id = f.balls.at(-1)?.[0]; if (id !== undefined) { trails[i]?.clear(); flying.set(id, Math.max(0, i)); } }
    const at0 = { x: f.hoop, y: RIM.y - 0.2, z: 0 };
    if (kind === 'swish' || kind === 'in' || kind === 'gold') { swing = 1; crowd.cheer(kind === 'gold' ? 1.4 : 0.6); st.fx.emit(kind === 'gold' ? 60 : 18, at0, { colors: kind === 'gold' ? [GOLD, '#ffffff', '#7fe3d4'] : [players[i]?.color ?? GOLD, '#ffffff'], speed: 1.6, up: 2, size: 0.07, life: 0.9, gravity: 4 }); }
    if (kind === 'rim' || kind === 'board') st.shake = 0.18;
    if (kind === 'over') { crowd.cheer(1.8); for (const s of [-3, 0, 3]) st.fx.emit(50, { x: s, y: 2.4, z: 4 }, { colors: [CORAL, GOLD, '#7fe3d4', '#ffffff', '#ff8fb0'], speed: 2.4, up: 4, size: 0.1, life: 2.6, gravity: 3, drag: 1.4, flat: 0.25, delay: 0.8 }); }
  }
  return { render, event, stage: st, resize: () => st.resize(), dispose() { cast.dispose(); sky(); looks.forEach((m) => m.dispose()); looks.forEach((m) => m.map.dispose()); words.forEach((m) => m.dispose()); dots.dispose(); st.dispose(); } };
}
