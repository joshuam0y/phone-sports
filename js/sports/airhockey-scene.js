// The arcade at night: a glowing air hockey table, the players behind it, a big scoreboard. Draws the frames of airhockey-core.js.
import { THREE, Stage, Trail, sign, text, pose, at, box, cyl, clamp, lerp, smooth, roundedBox, FONT } from './baseball-kit.js';
import { SIDES, TABLE, TIMES } from './airhockey-core.js';
import { createCast, merged, painted, paintSky, withMap } from './scenery.js';

const { L, W, GOAL, PUCK, PAD } = TABLE, TOP = 0.86, CYAN = SIDES[0].color, PINK = SIDES[1].color, GOLD = '#ffe14a', DARK = '#120c33';
const zOf = (y) => -y;

export function createAirHockeyScene(canvas, { players, sideOf, teamName }) {
  const st = new Stage(canvas, { fov: 38, far: 40 }), { scene } = st;
  const sky = paintSky(st, [[0, '#1b1147'], [0.6, '#3a1c78'], [1, '#160d3a']]);
  st.light({ sky: 0xcfd4ff, ground: 0x5a3fa0, ambient: 2.3, sun: 0xffffff, power: 1.7, from: [-1.6, 6, 3.4], area: 3.4, map: 1024 });
  const glow = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 }), flat = new THREE.MeshBasicMaterial({ vertexColors: true });

  // ---- the room: a carpet of neon shapes, a wall of machines, tubes of light
  const carpet = painted(1024, 512, (g, w, h) => {
    g.fillStyle = '#1d1450'; g.fillRect(0, 0, w, h); const c = ['#3b2a94', '#5a2c98', '#24509e', '#7a2f86'];
    for (let i = 0; i < 70; i++) { const x = (i * 197) % w, y = (i * 131) % h, q = 12 + (i % 4) * 7; g.strokeStyle = c[i % 4]; g.lineWidth = 6; g.beginPath(); if (i % 3 === 0) g.arc(x, y, q, 0, 7); else if (i % 3 === 1) { g.moveTo(x - q, y + q); g.lineTo(x, y - q); g.lineTo(x + q, y + q); g.closePath(); } else { g.moveTo(x - q, y); g.lineTo(x - q / 3, y - q / 2); g.lineTo(x + q / 3, y + q / 2); g.lineTo(x + q, y); } g.stroke(); }
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 6).rotateX(-Math.PI / 2), withMap(new THREE.MeshLambertMaterial(), carpet)); floor.receiveShadow = true; scene.add(floor);
  const wall = [[box(12, 4.4, 0.1, 0, 2.2, -2.75), '#2a1a66'], [box(12, 0.3, 0.14, 0, 0.15, -2.7), '#150d3a']], lit = [];
  for (const [x, c, k] of [[-4.3, '#e8432e', '#ffd23f'], [-3.3, '#2878e0', '#7fe3ff'], [3.3, '#1b9c62', '#c9ff7a'], [4.3, '#c2388f', '#ffd0ec']]) { // game machines
    wall.push([at(roundedBox(0.86, 1.95, 0.75, 0.06), x, 0.98, -2.25), c], [box(0.8, 0.1, 0.4, x, 0.95, -1.75), '#2b2233'], [cyl(0.02, 0.02, 0.14, x - 0.2, 1.06, -1.72), '#eeeeee']);
    lit.push([box(0.66, 0.5, 0.02, x, 1.42, -1.86), DARK], [box(0.74, 0.2, 0.02, x, 1.84, -1.86), k], [new THREE.SphereGeometry(0.045, 10, 8).translate(x - 0.2, 1.16, -1.72), '#ff4a3a']);
    for (let i = 0; i < 8; i++) lit.push([box(0.07, 0.07, 0.02, x - 0.24 + (i * 3 % 7) * 0.08, 1.26 + (i % 4) * 0.1, -1.845), i % 2 ? k : '#ffffff']);
  }
  for (const [y, c] of [[3.35, CYAN], [3.5, PINK]]) lit.push([box(12, 0.05, 0.05, 0, y, -2.66), c]);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) lit.push([box(0.05, 2.4, 0.05, s * (2.25 + i * 0.12), 1.9, -2.66), [CYAN, GOLD, PINK][i]]);
  st.solid(wall, { cast: false }); st.solid(lit, { cast: false, receive: false, material: flat });

  // ---- the table
  const PX = 640, ice = painted(Math.round(2 * L * PX), Math.round(2 * W * PX), (g, w, h) => {
    const left = g.createLinearGradient(0, 0, w, 0); left.addColorStop(0, '#9fe6ff'); left.addColorStop(0.46, '#eafaff'); left.addColorStop(0.54, '#fff0f8'); left.addColorStop(1, '#ffb0d6'); g.fillStyle = left; g.fillRect(0, 0, w, h);
    g.fillStyle = '#5a6a9a30'; for (let x = 20; x < w; x += 40) for (let y = 20; y < h; y += 40) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); } // the holes the air comes from
    const c = h / 2, arc = (x, r, color, wide) => { g.strokeStyle = color; g.lineWidth = wide; g.beginPath(); g.arc(x, c, r, 0, 7); g.stroke(); };
    g.fillStyle = '#6a35c9'; g.fillRect(w / 2 - 6, 0, 12, h); arc(w / 2, 0.2 * PX, '#6a35c9', 12); g.beginPath(); g.arc(w / 2, c, 18, 0, 7); g.fill();
    arc(0, 0.36 * PX, '#0e8fd0', 14); arc(w, 0.36 * PX, '#e02a88', 14);
    g.fillStyle = '#0e8fd030'; g.beginPath(); g.arc(0, c, 0.36 * PX, 0, 7); g.fill(); g.fillStyle = '#e02a8830'; g.beginPath(); g.arc(w, c, 0.36 * PX, 0, 7); g.fill();
  });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(2 * L, 2 * W).rotateX(-Math.PI / 2), withMap(new THREE.MeshLambertMaterial({ emissive: '#3a3a4a' }), ice)); top.position.y = TOP; top.receiveShadow = true; scene.add(top);
  const RIM = 0.09, body = [[at(roundedBox(2 * L + 0.42, 0.34, 2 * W + 0.42, 0.08), 0, TOP - 0.2, 0), '#231a63'], [box(2 * L + 0.44, 0.05, 2 * W + 0.44, 0, TOP - 0.25, 0), '#ffd23f']];
  for (const x of [-0.95, 0.95]) for (const z of [-0.42, 0.42]) body.push([at(roundedBox(0.2, 0.62, 0.2, 0.05), x, 0.31, z), '#1a1248']);
  for (const s of [-1, 1]) {
    body.push([box(2 * L + 2 * RIM + 0.06, 0.09, RIM, 0, TOP + 0.02, s * (W + RIM / 2)), '#352886']);
    for (const k of [-1, 1]) body.push([box(RIM, 0.09, W - GOAL, s * (L + RIM / 2), TOP + 0.02, k * (W + GOAL) / 2), '#352886']);
    body.push([box(0.12, 0.02, 2 * GOAL, s * (L + 0.07), TOP - 0.03, 0), '#07051a'], [box(0.03, 0.09, 2 * GOAL + 0.06, s * (L + 0.155), TOP + 0.02, 0), '#352886']);
  }
  st.solid(body);
  // Light runs round the rim; it flashes on a hit and turns the colour of a goal.
  const half = (s) => { const c = '#ffffff', p = []; for (const k of [-1, 1]) p.push([box(L, 0.022, 0.03, s * L / 2, TOP + 0.075, k * (W + 0.022)), c], [box(0.03, 0.022, W - GOAL, s * (L + 0.022), TOP + 0.075, k * (W + GOAL) / 2), c]); const m = new THREE.Mesh(merged(p), glow(s < 0 ? CYAN : PINK)); scene.add(m); return m; };
  const rims = [half(-1), half(1)], base = [new THREE.Color(CYAN), new THREE.Color(PINK)], white = new THREE.Color('#ffffff');
  const mouths = [-1, 1].map((s) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 2 * GOAL).rotateX(-Math.PI / 2), glow(s < 0 ? CYAN : PINK, 0.25)); m.position.set(s * (L - 0.17), TOP + 0.004, 0); scene.add(m); return m; });

  // ---- the scoreboard over the far side
  const board = sign(st, 1.9, 0.62, 1024, () => {}); board.position.set(0, 2.42, -2.3); board.rotation.x = 0.16;
  st.solid([[at(roundedBox(2.02, 0.74, 0.1, 0.05), 0, 0, -0.06), '#ffd23f']], { cast: false, parent: board });
  function score(f) {
    const key = `${f.score}|${f.sudden}|${Math.ceil(f.left)}`; if (board.userData.k === key) return; board.userData.k = key;
    const tex = board.material.map, g = tex.image.getContext('2d'), w = tex.image.width, h = tex.image.height; g.fillStyle = '#0a0722'; g.fillRect(0, 0, w, h);
    text(g, String(f.score[0]), w * 0.2, h * 0.54, h * 0.86, CYAN); text(g, String(f.score[1]), w * 0.8, h * 0.54, h * 0.86, PINK);
    text(g, f.sudden ? 'NEXT GOAL' : 'AIR', w / 2, h * 0.36, f.sudden ? 62 : 92, GOLD); text(g, f.sudden ? 'WINS' : 'HOCKEY', w / 2, h * 0.66, f.sudden ? 62 : 72, '#ffffff'); tex.needsUpdate = true;
  }

  // ---- paddles, name plates and pucks
  const ring = (a, b, h, y, c) => [at(new THREE.LatheGeometry([[a, 0], [b, 0], [b, h * 0.7], [b - 0.012, h], [a, h]].map(([x, z]) => new THREE.Vector2(x, z)), 36), 0, y, 0), c];
  const plate = (words, color) => {
    const tex = painted(384, 96, (g) => { g.font = `800 60px ${FONT}`; const wide = Math.min(370, g.measureText(words).width + 50); g.fillStyle = '#120c33e8'; g.beginPath(); g.roundRect(192 - wide / 2, 8, wide, 80, 40); g.fill(); g.lineWidth = 6; g.strokeStyle = color; g.stroke(); text(g, words, 192, 51, 56, '#ffffff', 'center', 330); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.11), withMap(new THREE.MeshBasicMaterial({ transparent: true, depthTest: false }), tex)); m.renderOrder = 40; return m;
  };
  function makePad(id, side) {
    const who = players[id], color = who?.color ?? (side ? '#ff86c3' : '#8fe8ff'), light = side ? PINK : CYAN, group = new THREE.Group();
    const m = st.solid([ring(0.001, PAD, 0.035, 0.003, color), ring(PAD * 0.62, PAD * 0.99, 0.052, 0.004, color), [cyl(PAD * 0.4, PAD * 0.46, 0.11, 0, 0.06, 0, 24), color], [new THREE.SphereGeometry(PAD * 0.42, 20, 12).scale(1, 0.55, 1).translate(0, 0.115, 0), '#ffffff']], { flat: false, parent: group });
    m.receiveShadow = false;
    const halo = new THREE.Mesh(new THREE.RingGeometry(PAD * 0.98, PAD * 1.2, 40).rotateX(-Math.PI / 2), glow(light, 0.85)); halo.position.y = 0.006; group.add(halo);
    const tag = who && players.length > 1 ? plate(who.name, color) : null; if (tag) { tag.position.set(0, 0.2, -PAD - 0.05); group.add(tag); }
    scene.add(group); return { group, halo, tag, seen: 0 };
  }
  const pads = new Map(), pucks = [0, 1].map((k) => {
    const c = k ? GOLD : '#ff5a1f', m = st.solid([ring(0.001, PUCK, 0.026, 0.003, c), ring(PUCK * 0.5, PUCK * 0.66, 0.03, 0.003, '#ffffff')], { flat: false }), halo = new THREE.Mesh(new THREE.CircleGeometry(PUCK * 1.55, 32).rotateX(-Math.PI / 2), glow(c, 0.35)); halo.position.y = 0.003; m.add(halo); m.visible = false;
    return { m, trail: new Trail(st, c, 16), id: -1 };
  });

  // ---- the people: behind the table on their own side, the bench farther out
  const cast = createCast(st, players); cast.list.forEach((c) => c.group.scale.setScalar(0.82));
  const places = players.map((_, i) => { const s = sideOf(i), k = players.slice(0, i).filter((__, j) => sideOf(j) === s).length; return [(s ? 1 : -1) * (0.52 + k * 0.56), -1.5 - (k % 2) * 0.2]; });
  const v = new THREE.Vector3(), flash = [0, 0]; let first = true, tick = 0;
  function render(f, dt) {
    const t = st.time; tick++; score(f);
    for (const [id, side, x, y, held] of f.pads) {
      const key = `${id}/${side}`; let p = pads.get(key); if (!p) pads.set(key, p = makePad(id, side)); p.seen = tick;
      p.group.visible = true; p.group.position.set(x, TOP, zOf(y)); p.halo.material.opacity = held ? 0.95 : 0.45 + Math.sin(t * 5) * 0.2;
      if (!p.tag) continue;
      p.tag.quaternion.copy(st.camera.quaternion); let aside = 0; // two names close together make room for each other
      for (const o of f.pads) if (o[0] !== id && o[1] === side && players[o[0]] && Math.abs(o[3] - y) < 0.16 && Math.abs(o[2] - x) < 0.42) aside = (x - o[2] || id - o[0]) < 0 ? -(0.42 - Math.abs(o[2] - x)) / 2 : (0.42 - Math.abs(o[2] - x)) / 2;
      p.tag.position.x += (aside - p.tag.position.x) * Math.min(1, dt * 10);
    }
    for (const p of pads.values()) if (p.seen !== tick) p.group.visible = false;
    pucks.forEach((q, i) => {
      const row = f.pucks[i], show = Boolean(row) && f.ph !== 'over' && !(f.ph === 'goal' && Math.abs(row[1]) > L); q.m.visible = show; if (!show) { q.trail.clear(); q.id = -1; return; }
      if (q.id !== row[0]) { q.id = row[0]; q.trail.clear(); }
      const fall = f.ph === 'face' ? 1 - smooth(0, 0.45, f.t) : 0; q.m.position.set(row[1], TOP + fall * 0.5, zOf(row[2])); q.m.scale.setScalar(1); v.set(row[1], TOP + 0.02, zOf(row[2])); if (fall === 0) q.trail.push(v, PUCK * 0.8); else q.trail.clear();
    });
    for (const s of [0, 1]) { // the rims
      flash[s] = Math.max(0, flash[s] - dt * 3.5); const party = f.ph === 'goal' || f.ph === 'over', mine = party && (f.ph === 'over' ? f.win : f.last), c = rims[s].material.color;
      c.copy(party && mine >= 0 ? base[mine] : base[s]).lerp(white, party ? 0.5 + Math.sin(t * 18) * 0.5 : flash[s] * 0.8 + f.heat * 0.25 * (0.5 + Math.sin(t * 9) * 0.5));
      mouths[s].material.opacity = f.ph === 'goal' && f.last === 1 - s ? 0.6 + Math.sin(t * 20) * 0.35 : 0.22;
    }
    cast.list.forEach((c, i) => {
      cast.keep(i); const [x, z] = places[i], s = sideOf(i), good = f.ph === 'goal' ? f.last === s : f.ph === 'over' && (f.win === s || f.win < 0);
      c.group.position.set(f.ph === 'over' && good ? x * 0.85 : x, 0, z); c.group.rotation.y = -x * 0.22;
      const mine = f.pads.find((p) => p[0] === i);
      if (good) c.animate('cheer', t + i * 0.3, dt);
      else if (mine) { const u = clamp(mine[2] * (s ? 1 : -1) / L, 0, 1), side = clamp(mine[3] / W, -1, 1); pose(c, { right: [-0.3, 0.95 - side * 0.05, 0.42 - side * 0.12], left: [0.34, 0.9, 0.2], lean: 0.16 - side * 0.06, turn: (0.5 - u) * 0.4 * (s ? 1 : -1), head: [0.24, clamp((mine[2] - x) * 0.4, -0.5, 0.5)] }); }
      else c.animate('idle', t + i, dt);
    });
    const goalX = f.ph === 'goal' ? (f.last === 0 ? 1 : -1) : 0;
    if (f.ph === 'intro') st.shot([lerp(1.2, 0, smooth(0, TIMES.intro, f.t)), 2.9, 3.1], [0, 1.05, -0.4], first ? 0 : 3, dt, 40);
    else if (f.ph === 'over') st.shot([Math.sin(t * 0.3) * 0.4, 1.9, 2.9], [0, 1.42, -1.2], 2.5, dt, 42);
    else if (goalX && f.t > 0.15 && f.t < 1.3) st.shot([goalX * 0.42, 2.7, 2.1], [goalX * 0.34, TOP, -0.3], 4, dt, 38);
    else st.shot([0, 3.3, 2.15], [0, TOP, -0.3], 4, dt, 38);
    first = false; st.shadowAt(0, 0); st.render(dt);
  }
  const spark = (p, n, colors, speed = 0.9) => st.fx.emit(n, p, { colors, speed, up: 0.8, size: 0.022, life: 0.4, gravity: 3.5 });
  const near = (f, i = 0) => { const q = f.pucks[i]; return q && { x: q[1], y: TOP + 0.03, z: zOf(q[2]) }; };
  /** The puck that was hit: a wall is hit by the one nearest to a wall, a paddle by the one nearest to a paddle. */
  const pickOne = (f, far) => { let best = 0, low = 9; f.pucks.forEach((q, i) => { const d = far ? Math.min(W - Math.abs(q[2]), L - Math.abs(q[1])) : Math.min(...f.pads.map((p) => Math.hypot(p[2] - q[1], p[3] - q[2]))); if (d < low) { low = d; best = i; } }); return best; };
  function event(kind, words, who, f) {
    if (kind === 'wall' || kind === 'tap' || kind === 'smack') {
      const p = near(f, pickOne(f, kind === 'wall')); if (!p) return; const s = p.x < 0 ? 0 : 1, c = s ? PINK : CYAN;
      if (kind === 'wall') { flash[s] = 1; spark(p, 9, [c, '#ffffff', GOLD]); } else { spark(p, kind === 'smack' ? 18 : 7, ['#ffffff', GOLD, c], kind === 'smack' ? 1.5 : 0.8); if (kind === 'smack') { st.fx.ring(p, 0.24, '#ffffff', 0.3); st.shake = Math.max(st.shake, 0.22); } }
    }
    if (kind === 'goal') { const s = f.last, x = s === 0 ? L : -L, c = s ? PINK : CYAN; st.shake = 0.55; for (let i = 0; i < 3; i++) st.fx.emit(30, { x: x * 0.98, y: TOP + 0.05, z: (i - 1) * 0.15 }, { colors: [c, '#ffffff', GOLD], speed: 1.3, up: 2.4, size: 0.04, life: 1.1, gravity: 4 }); st.fx.ring({ x: x * 0.9, y: TOP, z: 0 }, 0.8, c, 0.7); }
    if (kind === 'double') for (const x of [-0.5, 0, 0.5]) spark({ x, y: TOP + 0.05, z: 0 }, 20, [GOLD, '#ffffff'], 1.4);
    if (kind === 'over') for (const x of [-1, 0, 1]) st.fx.emit(45, { x, y: 2.5, z: -0.8 }, { colors: [CYAN, PINK, GOLD, '#ffffff'], speed: 1.2, up: 1.6, size: 0.05, life: 2.6, gravity: 1.4, drag: 1.4, flat: 0.25, delay: 0.7 });
  }
  return { render, event, stage: st, resize: () => st.resize(), dispose() { cast.dispose(); sky(); st.dispose(); } };
}
