// Moonbeam Lanes: a bowling alley under a paper-moon sky. Draws the plain frames made by bowling-core.js.
import { THREE, Stage, Crowd, sign, text, pose, flip, createCharacter, at, box, cyl, clamp, lerp, smooth, roundedBox, rng } from './baseball-kit.js';
import { createNeighbours } from './bowling-neighbours.js';
import { LANE, PARTY, scoreCard, TIMES } from './bowling-core.js';
import { BALL_R, PIN_CM, PIN_SPOTS } from './bowling-physics.js';

const NIGHT = '#241a4d', PLUM = '#3a2a78', MINT = '#5fe3c0', TANGERINE = '#ff9148', CREAM = '#fff3da', PINK = '#ff6fae';
const PITCH = 2.05;                                   // distance between neighbouring lanes

function pinGeometry() {
  const prof = [[0.0001, 0], [0.024, 0], [0.0275, 0.012], [0.04, 0.05], [0.055, 0.09], [0.0605, 0.118], [0.057, 0.15], [0.043, 0.19], [0.029, 0.225], [0.0235, 0.25], [0.0245, 0.275], [0.0305, 0.31], [0.0325, 0.337], [0.029, 0.361], [0.017, 0.377], [0.0001, 0.381]];
  const g = new THREE.LatheGeometry(new THREE.SplineCurve(prof.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(44).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)), 22).translate(0, -PIN_CM, 0);
  const pos = g.attributes.position, col = new Float32Array(pos.count * 3), a = new THREE.Color('#fffaf0'), b = new THREE.Color('#ff5b4d'), c = new THREE.Color('#2bb3a3');
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) + PIN_CM, k = y > 0.222 && y < 0.24 ? b : y > 0.252 && y < 0.27 ? c : a; col.set([k.r, k.g, k.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}

export function createBowlingScene(canvas, { players, frames, card: cardOf = scoreCard, short = false }) {
  const st = new Stage(canvas, { fov: 36, far: 120, sky: NIGHT }), { scene } = st;
  st.light({ sky: 0xd9ccff, ground: 0x6a4f8a, ambient: 1.9, sun: 0xffe6c2, power: 1.7, from: [-3, 9, 6], area: 5, map: 2048 });
  for (const [x, z, c, p] of [[0, -18, 0xfff0d8, 16], [-3.5, -10, 0x5fe3c0, 14], [3.5, -10, 0xff6fae, 14], [0, 3.5, 0xffc48a, 10]]) { const l = new THREE.PointLight(c, p, 12, 1.6); l.position.set(x, z < -15 ? 1.7 : 2.6, z + (z < -15 ? 1.6 : 0)); scene.add(l); }

  // ---- lanes: planks painted on a canvas, glossy, with a faint mirror image underneath
  const boards = (w, h, px, py, plank) => {
    const c = document.createElement('canvas'); c.width = px; c.height = py; const g = c.getContext('2d'), r = rng(8), n = plank;
    for (let i = 0; i < n; i++) for (let y = -r() * 300; y < py; y += 260 + r() * 260) { const l = 66 + r() * 11; g.fillStyle = `hsl(${31 + r() * 5} 70% ${l}%)`; g.fillRect(i * px / n, y, px / n + 1, 600); g.fillStyle = '#7a431c30'; g.fillRect(i * px / n, y, px / n, 2); g.fillRect(i * px / n, 0, 1.5, py); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { t, g, px, py };
  };
  const lane = boards(1.05, 19.5, 512, 4096, 21), L = 19.5, toY = (z) => -z / L * lane.py, toX = (x) => (x / 1.05 + 0.5) * lane.px;
  lane.g.fillStyle = '#c2571f'; for (const [i, z] of [[0, 4.7], [1, 4.45], [2, 4.2], [3, 3.95]]) for (const s of [-1, 1]) { const x = toX(s * (0.12 + i * 0.105)), y = toY(-z); lane.g.beginPath(); lane.g.moveTo(x - 17, y - 50); lane.g.lineTo(x + 17, y - 50); lane.g.lineTo(x, y + 60); lane.g.fill(); }
  { const x = toX(0), y = toY(-4.95); lane.g.beginPath(); lane.g.moveTo(x - 17, y - 50); lane.g.lineTo(x + 17, y - 50); lane.g.lineTo(x, y + 60); lane.g.fill(); }
  for (const s of [-1, 1]) for (const k of [0.08, 0.17, 0.26, 0.35, 0.44]) { lane.g.beginPath(); lane.g.ellipse(toX(s * k), toY(-2.1), 7, 16, 0, 0, 7); lane.g.fill(); }
  lane.t.needsUpdate = true; lane.t.flipY = false;
  const wood = new THREE.MeshPhongMaterial({ map: lane.t, transparent: true, opacity: 0.86, shininess: 70, specular: 0x554433 }); wood.userData.textures = [lane.t];
  const laneGeo = new THREE.PlaneGeometry(1.05, L).rotateX(-Math.PI / 2).translate(0, 0, -L / 2); // v = 0 at the near end after the flip below
  { const uv = laneGeo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i)); }
  const neighbours = [-2, -1, 1, 2];
  for (const i of [-2, -1, 0, 1, 2]) { const m = new THREE.Mesh(laneGeo, wood); m.position.x = i * PITCH; m.receiveShadow = true; m.renderOrder = 2; scene.add(m); }
  const solid = [];
  for (const i of [-2, -1, 0, 1, 2]) {
    const x = i * PITCH;
    solid.push([box(1.05, 0.02, L, x, -0.5, -L / 2), '#3b2048']);
    for (const s of [-1, 1]) {
      solid.push([box(0.24, 0.02, L, x + s * 0.645, LANE.gutterY - 0.02, -L / 2), '#4a4166'], [box(0.03, 0.5, L, x + s * 0.53, -0.26, -L / 2), '#8a4d24'], [box(0.26, 0.2, L, x + s * 0.895, -0.06, -L / 2), '#54439a']);
      solid.push([box(0.2, 1.3, 1.9, x + s * 0.91, 0.55, -19.1), PLUM]); // walls beside the pins
    }
    solid.push([box(PITCH, 1.6, 0.1, x, 0.3, LANE.back - 0.05), '#171034'], [box(1.6, 0.05, 1.3, x, LANE.pitY, -20), '#171034']);
  }
  st.solid(solid, { cast: false });
  const strips = []; // glowing edges
  for (const i of [-2, -1, 0, 1, 2]) for (const s of [-1, 1]) strips.push([box(0.035, 0.03, L - 0.3, i * PITCH + s * 0.79, 0.05, -L / 2 - 0.1), i % 2 ? PINK : MINT]);
  strips.push([box(5 * PITCH, 0.035, 0.05, 0, 0.02, 0.02), '#ff5b4d']);
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  st.solid(strips, { cast: false, receive: false, material: glow });

  // ---- approach, seats, ball return
  const floor = boards(13, 5.2, 1024, 512, 60); floor.t.wrapS = floor.t.wrapT = THREE.RepeatWrapping;
  const approach = new THREE.MeshPhongMaterial({ map: floor.t, color: '#ffd9ad', shininess: 50, specular: 0x443322 }); approach.userData.textures = [floor.t];
  const ap = new THREE.Mesh(new THREE.PlaneGeometry(14, 5.2).rotateX(-Math.PI / 2).translate(0, 0, 2.6), approach); ap.receiveShadow = true; scene.add(ap);
  const room = [[box(14, 0.3, 7, 0, -0.17, 8.7), '#4a357f']], neon = [];
  for (const s of [-1, 1]) {
    room.push([box(0.3, 8, 34, s * 7, 3, -7), '#33246b']);
    for (let i = 0; i < 5; i++) { // soft hills and paper moons on the side walls
      room.push([at(new THREE.CylinderGeometry(1.9 + (i % 2) * 0.7, 1.9 + (i % 2) * 0.7, 0.16, 30, 1, false).rotateZ(Math.PI / 2), s * 6.8, 0.1, -1.5 - i * 4.4), i % 2 ? '#5a43ab' : '#4b3793']);
      neon.push([at(new THREE.TorusGeometry(0.62, 0.045, 8, 36, 4.4).rotateY(Math.PI / 2), s * 6.7, 3.3 + (i % 2) * 0.8, -1.5 - i * 4.4), [MINT, TANGERINE, PINK][i % 3]]);
      for (let k = 0; k < 3; k++) neon.push([at(new THREE.OctahedronGeometry(0.09), s * 6.7, 2.6 + (k * 1.7 + i) % 2.6, -3.2 - i * 4.4 + k * 0.7), '#ffe9a8']);
    }
  }
  room.push([box(14, 8, 0.3, 0, 3, 12.2), '#33246b'], [box(14, 1.1, 1, 0, 0.55, 11), '#5a43ab'], [box(14, 0.1, 1.2, 0, 1.13, 11), CREAM]);
  for (let i = 0; i < 7; i++) neon.push([at(new THREE.TorusGeometry(0.5, 0.045, 8, 30), -5.4 + i * 1.8, 3.2 + (i % 2) * 0.6, 12), [PINK, MINT, TANGERINE][i % 3]]);
  // Ball return
  room.push([at(roundedBox(0.62, 0.55, 1.6, 0.16), 1.55, 0.3, 1.3), TANGERINE], [at(roundedBox(0.68, 0.1, 1.7, 0.05), 1.55, 0.6, 1.3), CREAM]);
  const balls = []; ['#2bb3a3', '#ff6fae', '#8a6cf0', '#ffd23f'].forEach((c, i) => balls.push([at(new THREE.SphereGeometry(0.115, 20, 14), 1.55 + (i % 2 ? 0.13 : -0.13), 0.75, 0.75 + i * 0.29), c]));
  st.solid(balls, { flat: false, material: new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: 0xaaaaaa }) });
  // Benches either side of the approach and stands behind
  const seats = [];
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { // outside the last lanes, which have bowlers too
    const x = s * (5.5 + k * 0.95), h = 0.42 + k * 0.42; room.push([box(0.92, h, 6.6, x, h / 2, 3.2), k % 2 ? '#5a43ab' : '#6a52c4'], [box(0.5, 0.07, 6.5, x, h + 0.035, 3.2), k % 2 ? MINT : TANGERINE]);
    for (let i = 0; i < 8; i++) if ((i * 7 + k * 3) % 5) seats.push([x, h + 0.05, 0.4 + i * 0.8, s * -Math.PI / 2 - s * 0.5]);
  }
  for (let k = 0; k < 2; k++) for (let i = 0; i < 9; i++) if ((i + k) % 4 !== 3) seats.push([-5 + i * 1.25, k * 0.5, 8.2 + k * 1.1, Math.PI]);
  room.push([box(12, 0.5, 1.1, 0, 0.24, 9.3), '#6a52c4']);
  st.solid(room, { cast: false }); st.solid(neon, { cast: false, receive: false, material: glow });
  const crowd = new Crowd(st, seats, 9, undefined, true);

  // ---- mural above the pins, and stars hanging from the ceiling
  const mural = sign(st, 5.2 * PITCH, 3.4, 2048, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2a1c63'); g.addColorStop(1, '#8a4fb0'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const r = rng(3); for (let i = 0; i < 90; i++) { c.fillStyle = i % 5 ? '#ffffffb0' : '#ffe9a8'; c.beginPath(); c.arc(r() * w, r() * h * 0.75, 1.5 + r() * 4, 0, 7); c.fill(); }
    c.fillStyle = CREAM; c.beginPath(); c.arc(w * 0.5, h * 0.46, h * 0.36, 0, 7); c.fill(); c.fillStyle = '#f3dcae'; for (const [x, y, q] of [[0.47, 0.32, 0.07], [0.535, 0.55, 0.05], [0.465, 0.6, 0.04], [0.53, 0.3, 0.03]]) { c.beginPath(); c.arc(w * x, h * y, h * q, 0, 7); c.fill(); }
    ['#5a3fa8', '#473192', '#35247a'].forEach((col, k) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 16) c.lineTo(x, h * (0.72 + k * 0.09) - Math.sin(x / (150 - k * 26) + k * 2) * h * 0.07); c.lineTo(w, h); c.fill(); });
    text(c, 'MOONBEAM', w * 0.21, h * 0.42, 128, CREAM); text(c, 'LANES', w * 0.79, h * 0.42, 128, CREAM);
  });
  mural.position.set(0, 2.62, -18.0); mural.userData.set('m');
  st.solid([[box(5.3 * PITCH, 0.1, 0.16, 0, 0.92, -18), MINT], [box(5.3 * PITCH, 0.1, 0.16, 0, 4.34, -18), TANGERINE], [box(14, 6, 0.2, 0, 7.2, -18.2), '#33246b'], [box(14, 0.2, 34, 0, 6.6, -5), '#1b1340']], { cast: false, material: glow });
  const stars = new THREE.Group(); const sr = rng(12), sp = [];
  for (let i = 0; i < 34; i++) { const x = (sr() - 0.5) * 11, z = 1 - sr() * 17, y = 4.5 + sr() * 1.2; sp.push([at(new THREE.OctahedronGeometry(0.09 + sr() * 0.07), x, y, z), ['#ffe9a8', MINT, PINK, CREAM][i % 4]], [box(0.008, 6.4 - y, 0.008, x, (y + 6.4) / 2, z), '#6a5ab0']); }
  scene.add(stars); st.solid(sp, { cast: false, receive: false, material: glow, parent: stars });

  // ---- scorecard hanging above the lane
  const card = sign(st, 4.5, 0.95, 1600, () => {}); card.position.set(0, 3.12, -7);
  st.solid([[at(roundedBox(4.7, 1.13, 0.12, 0.05, 2), 0, 0, -0.08), TANGERINE], [box(0.05, 3, 0.05, -1.8, 2, -0.08), '#6a5ab0'], [box(0.05, 3, 0.05, 1.8, 2, -0.08), '#6a5ab0']], { cast: false, parent: card, material: glow });
  function drawCard(f) {
    const p = players[f.turn], c = cardOf(f.rolls[f.turn], frames), key = f.turn + ':' + f.rolls[f.turn].join() + f.ph.slice(0, 2);
    if (card.userData.k === key) return; card.userData.k = key;
    const tex = card.material.map, g = tex.image.getContext('2d'), W = tex.image.width, H = tex.image.height, n = frames, left = 250, last = n - 1, w = (W - left - 14) / (short ? n : n + 0.5);
    g.fillStyle = '#1b1340'; g.fillRect(0, 0, W, H); g.fillStyle = p.color; g.fillRect(0, 0, 18, H);
    text(g, p.name, 36, H * 0.34, 54, CREAM, 'left', left - 50); text(g, String(c.soFar), 36, H * 0.72, 84, '#ffd23f', 'left', left - 50);
    for (let i = 0; i < n; i++) {
      const x = left + i * w, q = i === last && !short ? w * 1.5 : w, now = i === c.index && !c.done, fr = c.frames[i];
      g.fillStyle = now ? '#5a43ab' : '#2f2268'; g.fillRect(x + 3, 14, q - 6, H - 28);
      text(g, String(i + 1), x + q / 2, 44, 32, now ? '#ffffff' : '#b3a4ea');
      const cells = short ? 1 : i === last ? 3 : 2; for (let k = 0; k < cells; k++) { const m = fr.marks[k], only = short || m === 'X' && i !== last; if (m) text(g, m, x + (only ? q * 0.5 : q * (k + 0.5) / cells), 128, n > 5 ? 58 : 76, m === 'X' ? MINT : m === '/' ? TANGERINE : CREAM); }
      if (fr.total !== null) text(g, String(fr.total), x + q / 2, H - 78, n > 5 ? 62 : 84, '#ffd23f');
    }
    tex.needsUpdate = true;
  }

  // ---- pins and ball, each with a mirror twin under the glossy lane
  const pg = pinGeometry(), pinMat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 60, specular: 0x666666 }), mirror = new THREE.Group(); mirror.scale.y = -1; scene.add(mirror);
  const twin = (geo, mat) => { const a = new THREE.Mesh(geo, mat), b = new THREE.Mesh(geo, mat); a.castShadow = a.receiveShadow = true; scene.add(a); mirror.add(b); return { set(fn) { fn(a); fn(b); }, show(v) { a.visible = b.visible = v; b.visible = v && a.position.y > -0.02 && a.position.y < 0.7; } }; };
  const pins = Array.from({ length: 10 }, () => twin(pg, pinMat));
  const still = new THREE.InstancedMesh(pg, pinMat, 40), o = new THREE.Object3D(); neighbours.forEach((i, a) => PIN_SPOTS.forEach(([x, z], k) => { o.position.set(i * PITCH + x, PIN_CM, z); o.updateMatrix(); still.setMatrixAt(a * 10 + k, o.matrix); })); scene.add(still);
  const ballMat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 110, specular: 0xbbbbbb });
  const ballGeo = (color) => { // two-tone swirl with finger holes, so the roll is visible
    const g = new THREE.SphereGeometry(BALL_R, 40, 28), p = g.attributes.position, col = new Float32Array(p.count * 3), a = new THREE.Color(color), b = a.clone().lerp(new THREE.Color('#ffffff'), 0.5), dark = new THREE.Color('#1a1330');
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / BALL_R, y = p.getY(i) / BALL_R, z = p.getZ(i) / BALL_R, hole = [[0.2, 0.95, 0.1], [-0.2, 0.95, 0.1], [0, 0.92, -0.35]].some(([u, v, w]) => u * x + v * y + w * z > 0.985), k = hole ? dark : Math.sin(x * 3 + y * 2 + Math.sin(z * 5) * 1.4) > 0.55 ? b : a; col.set([k.r, k.g, k.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
  };
  const geos = players.map((p) => ballGeo(p.color)), ball = twin(geos[0], ballMat);
  const held = new THREE.Mesh(geos[0], ballMat); held.castShadow = true; scene.add(held);
  const bar = st.solid([[box(1.5, 0.34, 0.08, 0, 0.2, 0), PLUM], [box(1.5, 0.06, 0.09, 0, 0.32, 0), TANGERINE], [box(1.5, 0.05, 0.09, 0, 0.1, 0), MINT]], { cast: false });

  // Aim guide: dots down the lane to the target.
  const N = 13, guide = new THREE.InstancedMesh(new THREE.CircleGeometry(0.07, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95, depthWrite: false }), N); guide.renderOrder = 5; guide.frustumCulled = false; scene.add(guide);
  const mark = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.16, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ffd23f' })); scene.add(mark);

  // ---- people
  const cast = players.map((p) => { const c = createCharacter(p.avatar, p.color); c.look = JSON.stringify(p.avatar); scene.add(c.group); return c; });
  // Next to the ball return and the waiting players, they bowl from the free side.
  const others = createNeighbours(st, { lanes: neighbours.map((i) => ({ x: i * PITCH, left: i === 1 || i === -1 })), pins: still, ballGeo, material: ballMat });
  still.frustumCulled = false;
  // Gutter guards: two soft rails, only there when somebody asked for them.
  const rails = new THREE.Group(); scene.add(rails); rails.visible = false;
  st.solid([-1, 1].flatMap((s) => [[at(new THREE.CapsuleGeometry(0.05, 17.4, 4, 12).rotateX(Math.PI / 2), s * 0.575, 0.13, -8.9), PINK], ...Array.from({ length: 9 }, (_, i) => [cyl(0.022, 0.022, 0.2, s * 0.575, 0.03, -0.4 - i * 2.12, 8), '#ffffff'])]), { cast: false, parent: rails });

  // ---- after a strike: little pins on parade, a rubber flamingo, a giant ball to hop over, or a wild spin
  const paradePins = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(pg, pinMat); m.castShadow = true; m.scale.setScalar(1.9); m.visible = false; scene.add(m); return m; });
  const flamingo = new THREE.Group(); scene.add(flamingo); flamingo.visible = false;
  { const neck = new THREE.CatmullRomCurve3([[0.42, 0.3, 0], [0.62, 0.62, 0], [0.42, 0.95, 0], [0.55, 1.22, 0], [0.74, 1.2, 0]].map((p) => new THREE.Vector3(...p)));
    st.solid([[at(new THREE.TorusGeometry(0.44, 0.19, 14, 36).rotateX(Math.PI / 2), 0, 0.24, 0), '#ff7fb8'], [new THREE.TubeGeometry(neck, 24, 0.1, 12), '#ff7fb8'], [at(new THREE.SphereGeometry(0.16, 18, 14), 0.74, 1.2, 0), '#ff7fb8'], [at(new THREE.ConeGeometry(0.075, 0.24, 14).rotateZ(-Math.PI / 2 - 0.5), 0.95, 1.13, 0), '#ffffff'],
      ...[-1, 1].flatMap((s) => [[at(new THREE.SphereGeometry(0.035, 10, 8), 0.8, 1.26, s * 0.13), '#241a4d'], [at(new THREE.SphereGeometry(0.2, 14, 10).scale(1.3, 0.75, 0.5), -0.12, 0.42, s * 0.5), '#ffa9d0']])], { parent: flamingo }); }
  const giant = new THREE.Mesh(geos[0], ballMat); giant.castShadow = true; giant.scale.setScalar(4.6); giant.visible = false; scene.add(giant);
  const PARTY_AT = 1.1, LONG = TIMES.RESULT + PARTY - PARTY_AT;
  /** Moves the bowler c and the toys; s: seconds since the camera turned round, x: where the bowler stands. */
  function celebrate(fun, c, s, x) {
    const u = clamp(s / LONG, 0, 1), g = c.group;
    if (fun === 'parade') { // they march past, hopping, and the bowler hops along
      paradePins.forEach((m, i) => { const px = x - 2.9 - i * 0.42 + u * 7, hop = Math.abs(Math.sin(s * 9 + i * 0.7)); m.visible = true; m.position.set(px, PIN_CM * 1.9 + hop * 0.16, -0.05); m.rotation.set(0, 0, Math.sin(s * 9 + i * 0.7) * 0.22); });
      g.position.y = Math.abs(Math.sin(s * 9)) * 0.14; g.rotation.y += Math.sin(s * 4.5) * 0.5;
    } else if (fun === 'flamingo') { // it slides in, takes the bowler along and off they go
      const fx = x + lerp(-3.4, 0, smooth(0, 0.9, s)) + 3.6 * smooth(1.4, LONG, s), on = smooth(0.7, 1, s);
      const fz = lerp(0.62, -0.6, smooth(1.1, 1.8, s)); // round the ball return
      flamingo.visible = true; flamingo.position.set(fx, 0.03 + Math.abs(Math.sin(s * 6)) * 0.07, fz); flamingo.rotation.set(0, 0, Math.sin(s * 6) * 0.1);
      if (s > 0.55) { g.position.x = lerp(x, fx, on); g.position.z = fz; g.position.y = 0.22 * on + 0.55 * Math.sin(Math.PI * clamp((s - 0.55) / 0.45, 0, 1)); g.rotation.y = Math.PI - 0.25 - 0.5 * on; }
    } else if (fun === 'hop') { // a ball as big as the bowler rolls through
      const bx = x + lerp(3.6, -3.8, clamp((s - 0.1) / 1.7, 0, 1)), air = clamp((s - 0.55) / 0.85, 0, 1); giant.visible = true; giant.geometry = geos[who]; giant.position.set(bx, BALL_R * 4.6, 0.62); giant.rotation.set(0, 0, (x - bx) / (BALL_R * 4.6) * -1);
      g.position.y = Math.sin(Math.PI * air) * 1.25; c.body.rotation.x = air > 0 && air < 1 ? air * Math.PI * 2 : 0;
    } else { // round and round, up in the air, and a dizzy landing
      const v = smooth(0, 1.5, s); g.rotation.y += v * Math.PI * 8; g.position.y = Math.sin(Math.PI * clamp((s - 0.2) / 1.2, 0, 1)) * 0.75; if (s > 1.5) g.rotation.z = Math.sin((s - 1.5) * 9) * 0.22 * smooth(LONG + 0.2, 1.6, s);
    }
  }
  let last = '', who = -1;
  const run = { x: 0 };

  function render(f, dt) {
    const t = st.time, enter = f.ph !== last; last = f.ph;
    if (f.turn !== who) { who = f.turn; ball.set((m) => { m.geometry = geos[who]; }); held.geometry = geos[who]; }
    const kind = f.last?.[0], party = f.ph === 'result' && (kind === 'strike' || kind === 'spare'), sad = f.ph === 'result' && kind === 'gutter';
    const [x0, target] = f.aim, u = f.ph === 'throw' ? clamp(f.t / TIMES.THROW, 0, 1) : 0, aimY = Math.atan2(target - x0, LANE.length);

    rails.visible = Boolean(f.guards); for (const m of [...paradePins, flamingo, giant]) m.visible = false;
    let slot = 0;
    cast.forEach((c, i) => {
      c.group.rotation.z = 0; c.body.rotation.x = 0;
      const look = JSON.stringify(players[i].avatar); if (c.look !== look) { c.look = look; c.setAvatar(players[i].avatar); }
      c.group.visible = true;
      if (i !== f.turn) { c.group.position.set(-2.55 + (slot % 4) * 0.1 - (slot >> 2) * 0.85, 0, 0.6 + (slot % 4) * 1.05 + (slot >> 2) * 0.5); c.group.rotation.y = 2.3; slot++; c.animate(party || f.ph === 'over' ? 'cheer' : 'idle', t, dt); return; }
      // The bowling hand lets go above the start point: the body stands beside it.
      const lefty = players[i].left, m = lefty ? -1 : 1, set = (p) => pose(c, lefty ? flip(p) : p);
      const far = lerp(1.75, 0.62, smooth(0, 0.85, f.ph === 'throw' ? u : f.ph === 'intro' || f.ph === 'ready' ? 0 : 1)), gone = f.ph === 'roll' || f.ph === 'result';
      c.group.position.set(x0 - 0.47 * m, 0, far); c.group.rotation.y = Math.PI - aimY;
      if (party && f.t > 0.5 || f.ph === 'over') { c.group.rotation.y = Math.PI - 0.25; c.animate('cheer', t, dt); if (f.ph === 'result' && f.t > PARTY_AT && f.last?.[2]) celebrate(f.last[2], c, f.t - PARTY_AT, c.group.position.x); return; }
      if (f.ph === 'intro' || f.ph === 'ready') { const b = Math.sin(t * 2.2) * 0.015; set({ right: [-0.24, 1.06 + b, 0.42], left: [0.1, 1.02 + b, 0.44], lean: 0.1, legs: [[0.05, -0.05], [0, 0.05]], head: [0.08, 0] }); }
      else {
        const s = f.ph === 'throw' ? u : 1, back = smooth(0, 0.5, s), fwd = smooth(0.5, 0.95, s), out = gone ? smooth(0, 0.5, f.ph === 'result' ? 9 : f.t) : 0;
        const a = lerp(lerp(0.9, -1.25, back), 0.25, fwd) + out * 1.7, r = 0.66; // arm angle from straight down
        const relax = f.ph === 'result' ? smooth(0, 0.4, f.t) : 0;
        set({ right: [-0.44, 1.18 - Math.cos(a) * r - 0.1 * fwd * (1 - out), Math.sin(a) * r + 0.18 * fwd], left: [lerp(0.35, 0.78, back), lerp(1.0, 1.12, back) - relax * 0.4, 0.05], lean: lerp(0.1, 0.5, fwd) * (1 - relax * (sad ? 0.1 : 0.9)), turn: -0.12 * back,
          legs: [[lerp(0.1, -0.95, fwd) * (1 - relax), 0.18 * fwd * (1 - relax)], [lerp(0.1, 0.75, fwd) * (1 - relax), 0.02]], drop: lerp(0, 0.17, fwd) * (1 - relax), head: [sad ? 0.5 : -0.3 * fwd, 0] });
      }
    });
    const c = cast[f.turn], hand = c.arms?.[players[f.turn].left ? 1 : 0]?.pos;
    held.visible = f.ph === 'intro' || f.ph === 'ready' || f.ph === 'throw';
    if (held.visible && hand) { c.group.updateMatrixWorld(true); held.position.set(hand.x, hand.y - 0.1 + (f.ph === 'throw' ? 0 : 0.2), hand.z + (f.ph === 'throw' ? 0.02 : 0.04)); c.body.localToWorld(held.position); held.position.y = Math.max(held.position.y, BALL_R); held.rotation.x = 0.6; }
    const b = f.ball && !f.ball[4] ? f.ball : null;
    ball.set((m) => { if (b) { m.position.set(b[0], b[1], b[2]); m.rotation.set(-b[3], f.hook * b[3] * 0.25, 0, 'YXZ'); } }); ball.show(!!b);

    // Pins: lowered at the start of a turn; after the roll the bar clears what fell.
    const lowering = f.ph === 'intro' ? 1 - smooth(0.15, 1.05, f.t) : 0, res = f.ph === 'result' ? f.t : 0, keep = f.ph === 'result' && f.up.length && !f.fresh, liftUp = keep ? smooth(1.15, 1.5, res) * 0.75 : 0;
    const sweep = res ? lerp(-17.75, -19.75, smooth(1.55, 2.25, res)) : 0, barY = res ? 1 - smooth(1.2, 1.5, res) : 1;
    bar.visible = res > 1.2; bar.position.set(0, barY * 0.8, sweep);
    pins.forEach((p, i) => {
      const q = f.pins[i]; if (!q) { p.set((m) => { m.position.y = -5; }); p.show(false); return; }
      const upright = f.up.includes(q[0]), saved = keep && upright; let y = q[2] + lowering * 0.78 + (saved ? liftUp : 0), z = q[3], show = true;
      if (res > 1.5 && !saved && z < -17.7) { z = Math.min(z, sweep - 0.08); if (z < -19.55) show = false; }
      p.set((m) => { m.position.set(q[1], y, z); m.quaternion.set(q[4], q[5], q[6], q[7]).normalize(); }); p.show(show);
    });

    const aiming = f.ph === 'ready' || f.ph === 'intro';
    guide.visible = mark.visible = aiming;
    if (aiming) {
      const k = Math.min(1, f.ph === 'intro' ? smooth(0.7, 1.4, f.t) : 1);
      for (let i = 0; i < N; i++) { const v = ((i + (t * 0.8) % 1) / N), z = -0.4 - v * 16.6; o.position.set(lerp(x0, target, -z / LANE.length), 0.012, z); o.scale.setScalar((0.5 + 0.9 * v) * k); o.scale.z *= 1.6; o.rotation.set(0, 0, 0); o.updateMatrix(); guide.setMatrixAt(i, o.matrix); } guide.instanceMatrix.needsUpdate = true;
      mark.position.set(target, 0.62 + Math.sin(t * 5) * 0.03, -17.9); mark.rotation.y = t * 2; mark.scale.setScalar(k);
    }
    others.update(t, dt);
    drawCard(f); stars.rotation.z = Math.sin(t * 0.4) * 0.004;

    // ---- camera: on the other side of the ball for left-handed people, or their head would hide the pins
    const side = players[f.turn]?.left ? -1 : 1;
    if (f.ph === 'intro' || f.ph === 'ready') st.shot([x0 * 0.4 + 0.5 * side, 2.66, 5.7], [0.03, 0.86, -9], f.ph === 'intro' && enter ? 0 : 5, dt, 32);
    else if (f.ph === 'throw') st.shot([0.75 * side, 2.4, 5], [0.02, 0.7, -9], 3, dt, 34);
    else if (f.ph === 'roll') {
      const z = f.ball ? f.ball[2] : 0; if (z > -14 && !f.hit) st.shot([(b ? b[0] * 0.5 : 0) + 0.1 + 0.75 * smooth(-7, -1, z), 1.35 + (z + 18) * 0.03, Math.max(z + 3.6, -14.3)], [b ? b[0] * 0.5 : 0, 0.3, z - 5], 5, dt, 36);
      else st.shot([0.35, 1.55, -15.1], [0, 0.1, -18.75], 6, dt, 36);
    } else if (f.ph === 'result' && party && f.t > 1.1) st.shot([0.9, 1.35, -2.9], [x0 - 0.4, 1.2, 0.6], f.t < 1.17 ? 0 : 3, dt, 40);
    else if (f.ph === 'over') st.shot([Math.sin(t * 0.3) * 1.2, 1.7, -4.4], [-0.9, 1.05, 1], enter ? 0 : 3, dt, 42);
    st.shadowAt(0, st.look.z < -8 && f.ph === 'roll' || f.ph === 'result' && !(party && f.t > 1.1) ? -17.5 : 0);
    crowd.update(dt); st.render(dt);
  }
  function event(kind) {
    if (kind === 'crash') { st.shake = 0.6; st.fx.emit(12, { x: run.x, y: 0.15, z: -18.2 }, { colors: ['#ffffff', '#ffe9a8'], speed: 1.8, up: 1.6, size: 0.05, life: 0.35 }); }
    if (kind === 'strike' || kind === 'spare' || kind === 'over') {
      crowd.cheer(kind === 'spare' ? 0.9 : 1.6);
      for (const s of [-1, 1]) for (const z of [-17, 0.6]) st.fx.emit(kind === 'spare' ? 24 : 55, { x: s * 1.5, y: z < -10 ? 0.5 : 1.6, z }, { colors: [MINT, TANGERINE, PINK, '#ffd23f', '#ffffff'], speed: 2.2, up: 4, size: z < -10 ? 0.05 : 0.08, life: 2.4, gravity: 3.5, drag: 1.5, flat: 0.25, delay: 0.7 });
    }
    if (kind === 'split' || kind === 'pins') crowd.cheer(0.3);
  }
  return { render, event, resize: () => st.resize(), stage: st, dispose() { others.dispose(); cast.forEach((c) => c.dispose()); geos.forEach((g) => g.dispose()); st.dispose(); } };
}
