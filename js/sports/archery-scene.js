// Windmill Meadow: archery on a summer hill. Draws the plain frames made by archery-core.js.
import { THREE, Stage, pose, flip, Trail, at, box, cyl, clamp, lerp, smooth, roundedBox, rng } from './baseball-kit.js';
import { FACE, FAR, TIMES } from './archery-core.js';
import { createCast, fromBody, merged, painted, paintSky, withMap } from './scenery.js';

const HIGH = 1.3, CREAM = '#fff6e0', GOLD = '#ffd23f', RED = '#e8483a', BLUE = '#3b8fd6', INK = '#2b2f3a', WOOD = '#a8673a';

export function createArcheryScene(canvas, { players }) {
  const st = new Stage(canvas, { fov: 40, far: 320 }), { scene } = st;
  const sky = paintSky(st, [[0, '#4fb0e8'], [0.45, '#a6e0f5'], [0.62, '#fdf3cf'], [1, '#fdf3cf']]);
  scene.fog = new THREE.Fog('#d5efdf', 70, 240);
  st.light({ sky: 0xeafaff, ground: 0x8fbf5a, ambient: 1.85, sun: 0xfff0c8, power: 2.1, from: [-9, 15, 9], area: 7, map: 2048 });

  // ---- ground: stripes of mown grass, hills, a stream of flowers
  const grass = painted(512, 1024, (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#8fd05e' : '#81c553'; g.fillRect(0, i * h / 16, w, h / 16); } const r = rng(2); for (let i = 0; i < 1800; i++) { g.fillStyle = r() < 0.5 ? '#ffffff12' : '#1f5a1a14'; g.fillRect(r() * w, r() * h, 2, 7); } });
  grass.wrapS = grass.wrapT = THREE.RepeatWrapping; grass.repeat.set(2, 1.5);
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(15, 76).rotateX(-Math.PI / 2), withMap(new THREE.MeshLambertMaterial(), grass)); lane.position.set(0, 0.01, -29); lane.receiveShadow = true; scene.add(lane);
  const land = [[box(420, 0.2, 420, 0, -0.11, -120), '#74b84c']], r = rng(9);
  for (const [x, z, q, h, c] of [[-46, -96, 44, 15, '#6cb04a'], [22, -118, 60, 19, '#5fa349'], [78, -90, 46, 14, '#76ba52'], [-95, -120, 60, 24, '#579a4c'], [120, -140, 70, 28, '#549a55'], [0, -170, 90, 30, '#6aa77a']]) land.push([at(new THREE.SphereGeometry(1, 26, 12).scale(q, h, q * 0.7), x, -h * 0.12, z), c]);
  st.solid(land, { cast: false, flat: false });
  const props = [], tree = (x, z, q) => { props.push([cyl(0.16 * q, 0.25 * q, 1.6 * q, x, 0.8 * q, z, 8), '#80553a']); for (const [a, b, c, s] of [[0, 2.5, 0, 1.2], [0.7, 2.1, 0.2, 0.8], [-0.65, 2.2, -0.1, 0.85], [0.1, 3.3, 0, 0.8]]) props.push([at(new THREE.IcosahedronGeometry(s * q, 1), x + a * q, b * q, z + c * q), ['#4f9e4a', '#5fb054', '#45904c'][Math.floor(r() * 3)]]); };
  for (let i = 0; i < 17; i++) for (const s of [-1, 1]) if (r() < 0.8) tree(s * (10 + r() * 9), 1 - i * 4.4 - r() * 2, 0.9 + r() * 0.8);
  for (let i = 0; i < 13; i++) for (const s of [-1, 1]) { const z = 6 - i * 5.4; props.push([box(0.16, 0.95, 0.16, s * 7.7, 0.47, z), CREAM]); if (i < 12) for (const y of [0.42, 0.78]) props.push([box(0.07, 0.11, 5.4, s * 7.7, y, z - 2.7), CREAM]); }
  for (const [x, z, a] of [[-5.6, -6, 0.3], [5.8, -13, -0.4], [-6, -25, 0.8], [5.9, -37, 0.2]]) props.push([at(new THREE.CylinderGeometry(0.62, 0.62, 1.15, 18).rotateZ(Math.PI / 2).rotateY(a), x, 0.62, z), '#e8c25a'], [at(new THREE.TorusGeometry(0.4, 0.05, 6, 18).rotateY(Math.PI / 2 + a), x + Math.cos(a) * 0.6, 0.62, z - Math.sin(a) * 0.6), '#c99a3a']);
  st.solid(props);
  const petals = []; for (let i = 0; i < 230; i++) { const s = r() < 0.5 ? -1 : 1, x = s * (4.9 + r() * 2.5), z = 5 - r() * 58; petals.push([at(new THREE.OctahedronGeometry(0.07 + r() * 0.05), x, 0.15 + r() * 0.12, z), ['#ff7fa8', '#ffffff', GOLD, '#b58cff'][i % 4]]); }
  st.solid(petals, { cast: false, receive: false });
  // clouds
  const cloud = new THREE.Group(), puffs = []; for (let i = 0; i < 9; i++) { const x = -130 + i * 33, y = 38 + r() * 24; for (let k = 0; k < 4; k++) puffs.push([at(new THREE.SphereGeometry(5 + r() * 4, 12, 8).scale(1.5, 0.75, 1), x + k * 6 - 9, y + r() * 3, -190 + r() * 12), '#ffffff']); }
  scene.add(cloud); st.solid(puffs, { cast: false, receive: false, flat: false, parent: cloud, material: new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: '#7f8a9c' }) });
  // windmill: its sails turn with the wind
  const mill = new THREE.Group(); mill.position.set(15, 3.3, -70); mill.scale.setScalar(1.5); scene.add(mill);
  st.solid([[at(new THREE.CylinderGeometry(1.5, 2.3, 7, 10), 0, 3.5, 0), CREAM], [at(new THREE.ConeGeometry(1.9, 2, 10), 0, 8, 0), RED], [box(0.9, 1.5, 0.2, 0, 1, 2.1), WOOD], [box(0.7, 0.7, 0.2, 0, 4.8, 1.72), '#6fb6dc'], [box(9, 3, 8, 0, -1.5, 0), '#6cb04a']], { parent: mill, cast: false });
  const sails = st.solid([0, 1, 2, 3].flatMap((i) => { const a = i * Math.PI / 2, g = (w, h, x, y, c, z = 0) => [box(w, h, 0.1, x, y, z).rotateZ(a), c]; return [g(0.16, 4.2, 0, 2.1, WOOD), g(1, 3.2, 0.55, 2.5, '#fffaf0', 0.02), g(0.9, 0.08, 0.5, 1.6, WOOD, 0.06), g(0.9, 0.08, 0.5, 2.6, WOOD, 0.06), g(0.9, 0.08, 0.5, 3.6, WOOD, 0.06)]; }), { parent: mill, cast: false }); sails.position.set(0, 7, 2);

  // ---- target
  const paper = painted(512, 512, (g) => { const k = 256; ['#fdf8ea', '#fdf8ea', '#2f3440', '#2f3440', BLUE, BLUE, RED, RED, GOLD, GOLD].forEach((c, i) => { const q = (10 - i) / 10; g.fillStyle = c; g.beginPath(); g.arc(k, k, q * k, 0, 7); g.fill(); g.strokeStyle = i === 2 || i === 3 ? '#ffffff90' : '#1b1b1b90'; g.lineWidth = 2; g.stroke(); }); g.fillStyle = '#1b1b1b'; g.fillRect(k - 7, k - 1.5, 14, 3); g.fillRect(k - 1.5, k - 7, 3, 14); });
  const target = new THREE.Group(); scene.add(target);
  const face = new THREE.Mesh(new THREE.CircleGeometry(FACE, 60), withMap(new THREE.MeshLambertMaterial({ emissive: '#8a8a8a', emissiveMap: paper }), paper)); face.position.set(0, HIGH, 0); target.add(face);
  st.solid([[at(new THREE.CylinderGeometry(FACE * 1.17, FACE * 1.17, 0.3, 40).rotateX(Math.PI / 2), 0, HIGH, -0.16), '#e3b95c'], [at(new THREE.TorusGeometry(FACE * 1.1, 0.06, 8, 40), 0, HIGH, -0.02), '#c4923a'], ...[-1, 1].map((s) => [at(new THREE.CylinderGeometry(0.05, 0.06, 2.6, 8), s * 0.68, 1.15, -0.32, -0.1, 0, s * 0.18), WOOD]), [at(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 8), 0, 1.1, -0.85, 0.4), WOOD]], { parent: target });
  // streamers show the wind
  const poles = [[-1.75, 0, 2.9, 1], [1.75, 0, 2.9, 1], [-2.3, -12, 2.6, 0], [2.3, -12, 2.6, 0]], flags = poles.map(([x, , y, near], i) => { const g = new THREE.Group(); (near ? target : scene).add(g); g.position.set(x, 0, near ? 0 : poles[i][1]); st.solid([[cyl(0.03, 0.04, y, 0, y / 2, 0, 8), CREAM], [at(new THREE.SphereGeometry(0.07, 10, 8), 0, y, 0), GOLD]], { parent: g }); const cloth = Array.from({ length: 5 }, (_, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.3 - k * 0.03).translate(0.12, 0, 0), new THREE.MeshLambertMaterial({ color: k % 2 ? CREAM : [RED, BLUE][i % 2], side: THREE.DoubleSide })); return m; }); cloth.forEach((m, k) => { m.position.set(k ? 0.24 : 0, k ? 0 : y - 0.18, 0); (k ? cloth[k - 1] : g).add(m); }); return cloth; });

  // ---- arrows
  const arrowGeo = (color) => merged([[at(new THREE.CylinderGeometry(0.012, 0.012, 0.74, 7).rotateX(Math.PI / 2), 0, 0, 0.4), '#d8b27a'], [at(new THREE.ConeGeometry(0.022, 0.08, 7).rotateX(-Math.PI / 2), 0, 0, 0.02), '#8d97a3'], [box(0.13, 0.008, 0.15, 0, 0, 0.7), color], [box(0.008, 0.13, 0.15, 0, 0, 0.7), color], [at(new THREE.SphereGeometry(0.02, 7, 6), 0, 0, 0.78), INK]]);
  const arrows = players.map((p) => arrowGeo(p.color)), lit = new THREE.MeshLambertMaterial({ vertexColors: true });
  const stuck = Array.from({ length: 12 }, () => { const m = new THREE.Mesh(arrows[0], lit); m.castShadow = true; target.add(m); return m; });
  const flying = new THREE.Mesh(arrows[0], lit); flying.castShadow = true; scene.add(flying); const trail = new Trail(st, '#ffffff', 20);
  const nocked = new THREE.Mesh(arrows[0], lit); scene.add(nocked);
  // ---- bow: grip at the origin, limbs up and down, string towards +z
  const bow = new THREE.Group(); scene.add(bow);
  const limbs = [-1, 1].map((s) => { const g = new THREE.Group(), curve = new THREE.CatmullRomCurve3([[0, 0.05, 0], [0, 0.28, -0.05], [0, 0.52, 0.02], [0, 0.68, 0.16]].map(([x, y, z]) => new THREE.Vector3(x, y * s, z))); st.solid([[new THREE.TubeGeometry(curve, 12, 0.022, 7), '#c9543a']], { parent: g }); bow.add(g); return g; });
  st.solid([[at(roundedBox(0.055, 0.22, 0.07, 0.02), 0, 0, 0), INK]], { parent: bow });
  const line = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)), string = new THREE.Line(line, new THREE.LineBasicMaterial({ color: '#fffdf3' })); string.frustumCulled = false; bow.add(string);
  // ---- sight
  const flat = (color) => new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false, fog: false }), sight = new THREE.Group(), outer = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.172, 44), flat('#ffffff')), edge = new THREE.Mesh(new THREE.RingGeometry(0.172, 0.187, 44), flat(INK)), pin = new THREE.Mesh(new THREE.CircleGeometry(0.02, 18), flat('#5fe36a'));
  const pull = Array.from({ length: 24 }, (_, i) => { const m = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.235, 3, 1, Math.PI / 2 - (i + 0.92) * Math.PI / 12, Math.PI / 12 * 0.84), flat(GOLD)); return m; });
  sight.add(outer, edge, pin, ...pull); sight.children.forEach((m) => { m.renderOrder = 50; }); scene.add(sight);

  const cast = createCast(st, players), v = new THREE.Vector3(), w = new THREE.Vector3(), hold = new THREE.Vector3(), nock = new THREE.Vector3();
  let last = '', first = true, turned = 0, zoomed = 0;
  function render(f, dt) {
    const t = st.time, enter = f.ph !== last, far = clamp(f.far, 10, FAR[2]); last = f.ph; target.position.z = -far;
    const draw = f.aim ? f.aim[2] : 0, lefty = f.lefty[f.turn], m = lefty ? -1 : 1; let slot = 0;
    cast.list.forEach((c, i) => {
      cast.keep(i); c.group.rotation.set(0, 0, 0);
      if (f.ph === 'over') { c.group.position.set((i - (players.length - 1) / 2) * 1, 0, 0.4); c.animate(f.score[i] === Math.max(...f.score) ? 'cheer' : 'idle', t, dt); return; }
      if (i !== f.turn) { c.group.position.set((-2.1 - (slot % 4) * 0.75 - (slot >> 2) * 0.35) * m, 0, 0.5 + (slot % 4) * 0.35 - (slot >> 2) * 1.1); c.group.rotation.y = 2.5 * m; slot++; c.animate('idle', t, dt); return; }
      // Sideways on: the bow arm is straight, the phone hand pulls to the chin.
      const walk = f.ph === 'intro' ? 1 - smooth(0, 0.8, f.t) : 0, away = f.ph === 'fly' || f.ph === 'land' ? smooth(0, 0.12, f.ph === 'land' ? 1 : f.t) : 0, k = away ? 0 : draw;
      c.group.position.set(-0.1 * m - walk * 1.3, 0, walk * 0.4); c.group.rotation.y = Math.PI - 0.75 * m;
      const a = -0.75, dir = [Math.sin(-a), Math.cos(a)], up = f.aim || away ? 1 : 0.75, bx = [0.08 + dir[0] * 0.62, 1.38 * up + 0.02, dir[1] * 0.62], px = [bx[0] - dir[0] * lerp(0.2, 0.62, k) - (away ? dir[0] * 0.45 : 0), 1.42 * up, bx[2] - dir[1] * lerp(0.2, 0.62, k) - (away ? dir[1] * 0.45 : 0)];
      pose(c, lefty ? flip({ right: px, left: bx, lean: 0, turn: 0, legs: [[0.05, -0.16], [0.05, 0.16]], head: [0, 0.65] }) : { right: px, left: bx, lean: 0, turn: 0, legs: [[0.05, -0.16], [0.05, 0.16]], head: [0, 0.65] });
      fromBody(c, bx[0] * m, bx[1] + 0.02, bx[2], hold); fromBody(c, px[0] * m, px[1] + 0.02, px[2], nock);
    });
    const show = f.ph !== 'over'; bow.visible = show; nocked.visible = show && (f.ph === 'ready' || f.ph === 'intro');
    if (show) {
      bow.position.copy(hold); v.set(f.aim ? f.aim[0] : 0, HIGH + (f.aim ? f.aim[1] : 0), -far); if (f.ph === 'intro' || (f.ph === 'ready' && !f.aim)) v.y -= far * 0.35; bow.lookAt(w.copy(hold).multiplyScalar(2).sub(v));
      const back = nocked.visible ? lerp(0.17, 0.62, draw) : 0.17 + (f.ph === 'fly' && f.t < 0.25 ? Math.sin(f.t * 80) * 0.04 : 0);
      limbs.forEach((g, i) => { g.rotation.x = (i ? 1 : -1) * draw * 0.22; }); const tip = 0.68 - draw * 0.05, tz = 0.16 + draw * 0.13, pos = line.attributes.position; pos.setXYZ(0, 0, tip, tz); pos.setXYZ(1, 0, 0, back); pos.setXYZ(2, 0, -tip, tz); pos.needsUpdate = true;
      nocked.geometry = arrows[f.turn]; nocked.quaternion.copy(bow.quaternion); nocked.position.copy(v.set(0, 0.03, back - 0.78).applyQuaternion(bow.quaternion).add(hold));
    }
    stuck.forEach((q, i) => { const s = f.stuck[i]; q.visible = Boolean(s) && s[3] >= 0 && s[3] < players.length; if (!q.visible) return; q.geometry = arrows[Math.round(s[3])] ?? arrows[0]; q.scale.setScalar(1.4); q.position.set(s[1], HIGH + s[2], 0.02 - 0.12); const fresh = i === f.stuck.length - 1 && f.ph === 'land' && f.t < 0.5 ? Math.sin(f.t * 60) * 0.06 * (1 - f.t * 2) : 0; q.rotation.set(-0.05 + fresh, s[1] * 0.06, i); });
    flying.visible = Boolean(f.arrow) && f.ph === 'fly';
    if (flying.visible) { const [x, y, u] = f.arrow, arc = far * 0.03; flying.geometry = arrows[f.turn]; w.set(lerp(hold.x, x, u * u * 0.4 + u * 0.6), lerp(1.45, HIGH + y, u) + Math.sin(u * Math.PI) * arc, lerp(-0.7, -far, u)); flying.position.copy(w); flying.rotation.set(Math.cos(u * Math.PI) * arc * Math.PI / far, 0, t * 12); trail.push(w, 0.03); } else trail.clear();
    if (f.ph === 'land' && f.last && !f.last[2]) { flying.visible = true; const low = f.last[1] < -0.9; flying.position.set(f.last[0], low ? 0.12 : HIGH + f.last[1], -far - (low ? 0.4 : 3)); flying.rotation.set(-0.35, 0, 0); if (!low) flying.position.y = 0.15; }
    sight.visible = Boolean(f.aim) && f.ph === 'ready';
    const deep = f.aim && draw > 0.2 ? 1 : 0; zoomed = deep || f.ph !== 'ready' ? deep : Math.max(0, zoomed - dt * 2);
    if (sight.visible) { sight.position.set(f.aim[0], HIGH + f.aim[1], -far + 0.3); outer.material.color.set(players[f.turn].color); sight.scale.setScalar(1.15 + (1 - f.aim[3]) * 0.5); pull.forEach((q, i) => { q.visible = i < draw * 24; q.material.color.set(draw >= 1 ? '#5fe36a' : GOLD); }); }
    // wind
    turned += dt * (0.25 + f.wind * 0.55); sails.rotation.z = -turned; cloud.position.x = (cloud.position.x + dt * (0.4 + f.wind * 0.8)) % 60;
    const blow = clamp(Math.abs(f.wind) / 4, 0, 1), way = f.wind < 0 ? Math.PI : 0; flags.forEach((cloth, i) => { cloth[0].rotation.set(0, way + Math.sin(t * 2 + i) * 0.15, 0); cloth.forEach((q, k) => { q.rotation.z = k ? (-0.32 * (1 - blow) + Math.sin(t * (5 + blow * 5) - k * 1.1 + i) * 0.1) : -lerp(0.7, 0.03, blow); }); });

    // ---- camera: beside the archer, then down the arrow
    if (f.ph === 'over') st.shot([Math.sin(t * 0.2) * 1.2, 1.7, 4.9], [0, 1.15, 0], enter ? 0 : 3, dt, 42);
    else if (f.ph === 'intro' || (f.ph === 'ready' && !zoomed)) st.shot([2.1 * m, 1.95, 2.7], [-0.35 * m, 1.35, -5], first || (enter && f.ph === 'intro') ? 0 : 4, dt, 40);
    else if (f.ph === 'ready') st.shot([0.25 * m, 1.75, -1.1], [0, HIGH, -far], 5, dt, clamp(190 / far, 4.4, 10));
    else if (f.ph === 'fly') { const u = f.arrow?.[2] ?? 1; st.shot([0.5 * m, 1.75, Math.min(-1.2, lerp(0, -far, u) + 4.6)], [lerp(0, f.arrow?.[0] ?? 0, u) * 0.6, HIGH, -far], 14, dt, 34); }
    else { const s = f.last ?? [0, 0, 0]; st.shot([clamp(s[0], -1, 1) * 0.4 + 0.9, HIGH + 0.35, -far + 3.5], [clamp(s[0], -1.2, 1.2) * 0.45, HIGH + clamp(s[1], -1, 1) * 0.3, -far], 6, dt, 40); }
    first = false; st.shadowAt(0, st.look.z < -8 && f.ph !== 'intro' && (zoomed || f.ph !== 'ready') ? -far + 1 : 0); st.render(dt);
  }
  function event(kind, words, who, f) {
    const s = f.last, color = players.find((p) => p.id === who)?.color ?? GOLD; if (kind === 'loose') st.shake = 0.12;
    if (s && (kind === 'stick' || kind === 'big')) { st.shake = 0.3; st.fx.emit(kind === 'big' ? 60 : 12, { x: s[0], y: HIGH + s[1], z: -f.far + 0.2 }, { colors: kind === 'big' ? [GOLD, '#ffffff', color, RED] : ['#e3b95c', '#fff3c4'], speed: kind === 'big' ? 2 : 0.9, up: kind === 'big' ? 2.6 : 0.9, size: 0.07, life: 1, gravity: 3 }); }
    if (kind === 'over') for (const x of [-1.6, 0, 1.6]) st.fx.emit(50, { x, y: 2.6, z: 0.6 }, { colors: [GOLD, RED, BLUE, '#ffffff', '#ff7fa8'], speed: 1.8, up: 2.4, size: 0.08, life: 2.6, gravity: 2, drag: 1.4, flat: 0.25, delay: 0.8 });
  }
  return { render, event, stage: st, resize: () => st.resize(), dispose() { cast.dispose(); arrows.forEach((g) => g.dispose()); sky(); st.dispose(); } };
}
