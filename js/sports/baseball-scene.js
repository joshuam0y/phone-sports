// Harbour Park: a little ballpark by the sea. Draws the plain frames made by baseball-core.js.
import { THREE, Stage, Crowd, Trail, sign, text, pose, flip, runPose, teamAvatar, createCharacter, at, box, cyl, clamp, lerp, smooth, roundedBox, rng } from './baseball-kit.js';
import { BASES, FIELDERS, MOUND, ZONE, PERFECT, fenceAt, WALL } from './baseball-core.js';
import { AVATAR_OPTIONS } from '../avatar.js';

const RAD = Math.PI / 180, BALL = 0.115;
const polar = (deg, r) => [Math.sin(deg * RAD) * r, -Math.cos(deg * RAD) * r];
const CONFETTI = ['#ff7a59', '#ffd23f', '#4cc9b0', '#5b8def', '#ffffff', '#f58fc0'];

function flat(points) { const s = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z))); return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2); }
const disc = (r, x, z, n = 40) => new THREE.CircleGeometry(r, n).rotateX(-Math.PI / 2).translate(x, 0, z);
const strip = (x0, z0, x1, z1, w) => { const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz), nx = -dz / l * w / 2, nz = dx / l * w / 2; return flat([[x0 + nx, z0 + nz], [x1 + nx, z1 + nz], [x1 - nx, z1 - nz], [x0 - nx, z0 - nz]]); };
const band = (d0, d1, r0, r1, n = 40) => { // slice of the outfield between two angles; radii may be functions of the angle
  const f = (r, a) => (typeof r === 'function' ? r(a) : r), p = [];
  for (let i = 0; i <= n; i++) { const a = lerp(d0, d1, i / n); p.push(polar(a, f(r1, a))); }
  for (let i = n; i >= 0; i--) { const a = lerp(d0, d1, i / n); p.push(polar(a, f(r0, a))); }
  return flat(p);
};

function buildPark(st) {
  const { scene } = st;
  // Sky dome with a warm horizon.
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying float h; void main(){ h=normalize(position).y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying float h; void main(){ vec3 c=mix(vec3(1.,.86,.68),vec3(.46,.8,.95),smoothstep(-.02,.2,h)); c=mix(c,vec3(.16,.5,.86),smoothstep(.15,.8,h)); gl_FragColor=vec4(c,1.); }' }));
  sky.renderOrder = -100; scene.add(sky);
  const base = new THREE.Mesh(new THREE.PlaneGeometry(330, 260).rotateX(-Math.PI / 2).translate(0, -0.02, -60), new THREE.MeshLambertMaterial({ color: '#5fb658' }));
  base.receiveShadow = true; base.renderOrder = -60; scene.add(base);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1400, 700).rotateX(-Math.PI / 2).translate(0, -3, -480), new THREE.MeshLambertMaterial({ color: '#2fa8c9' })); scene.add(sea);

  // Mowing pattern, then dirt, grass and lines on top.
  for (let i = 0; i < 9; i++) if (i % 2) st.decal(band(-45, 45, i * 11 + 4, (a) => Math.min(fenceAt(a), i * 11 + 15)), '#6cc764', 1);
  st.decal(band(-46, 46, (a) => fenceAt(a) - 4.5, fenceAt), '#c98a55', 2);
  const dirt = '#d59a62', grass = '#63bd5b';
  st.decal(disc(29, 0, MOUND - 1.5, 64), dirt, 3); st.decal(disc(4.6, 0, 0), dirt, 3);
  const q = 0.72; // infield grass square
  st.decal(flat([[0, -5.2], [BASES[1][0] * q + 1.4, BASES[1][1]], [0, BASES[2][1] + 5.2], [BASES[3][0] * q - 1.4, BASES[3][1]]]), grass, 4);
  st.decal(flat([[0, -11], [BASES[1][0] * q * 0.6, BASES[1][1]], [0, BASES[2][1] + 11], [BASES[3][0] * q * 0.6, BASES[3][1]]]), '#6cc764', 5);
  st.decal(disc(4.6, 0, 0), dirt, 6); st.decal(disc(2.9, 0, MOUND), dirt, 6);
  for (const s of [-1, 1]) {
    st.decal(strip(0, 0, s * 65.2, -65.2, 0.16), '#fffdf3', 7);
    for (const [a, b, c, d] of [[0.5, -1, 1.95, -1], [0.5, 1, 1.95, 1], [0.5, -1, 0.5, 1], [1.95, -1, 1.95, 1]]) st.decal(strip(s * a, b, s * c, d, 0.09), '#fffdf3', 7);
  }
  st.decal(flat([[-0.24, -0.2], [0.24, -0.2], [0.24, 0.05], [0, 0.28], [-0.24, 0.05]]), '#ffffff', 8);
  const parts = [[at(new THREE.SphereGeometry(6, 24, 8, 0, 6.3, 0, 0.42), 0, -5.72, MOUND), dirt], [box(0.7, 0.06, 0.18, 0, 0.29, MOUND), '#ffffff']];
  for (const i of [1, 2, 3]) parts.push([at(roundedBox(0.62, 0.14, 0.62, 0.05, 2), BASES[i][0], 0.06, BASES[i][1], 0, Math.PI / 4), '#ffffff']);
  st.solid(parts);

  // Fence: chunky painted planks with a yellow rail.
  const wall = [], N = 36;
  for (let i = 0; i < N; i++) {
    const a = lerp(-45, 45, (i + 0.5) / N), r = fenceAt(a) + 0.25, [x, z] = polar(a, r), w = 2 * r * Math.sin(45 / N * RAD) * 1.12;
    const mid = Math.abs(a) < 9;                       // dark planks in the middle so that the pitch is easy to see
    wall.push([box(w, WALL, 0.5, x, WALL / 2, z, -a * RAD), mid ? '#14605e' : i % 2 ? '#f2664b' : '#f7805f'], [box(w, 0.3, 0.7, x, WALL + 0.1, z, -a * RAD), '#ffd23f']);
  }
  for (const s of [-1, 1]) {
    const [x, z] = polar(s * 45, fenceAt(45)); wall.push([cyl(0.18, 0.18, 14, x, 7, z, 10), '#ffd23f'], [box(1.3, 7, 0.08, x - s * 0.6, 10, z), '#ffe27a']);
  }
  st.solid(wall, { cast: false });

  // Stands: stepped rows between two points; the crowd sits on them.
  const steps = [], seats = [], r = rng(21);
  const stand = (x0, z0, x1, z1, rows, lift, gap = 0.95, fill = 0.8) => { // the rows climb to the left of the direction x0 -> x1
    const l = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l, nx = uz, nz = -ux, ang = Math.atan2(-uz, ux), face = Math.atan2(-nx, -nz);
    for (let k = 0; k < rows; k++) {
      const d = 0.8 + k * 1.25, h = lift + k * 0.62, cx = (x0 + x1) / 2 + nx * d, cz = (z0 + z1) / 2 + nz * d;
      steps.push([box(l, h, 1.27, cx, h / 2, cz, ang), k % 2 ? '#e8dcc0' : '#f6ecd4']);
      steps.push([box(l, 0.09, 0.5, cx + nx * 0.1, h + 0.06, cz + nz * 0.1, ang), '#2a9d94']);
      for (let s = 0.7; s < l - 0.5; s += gap) if (r() < fill) seats.push([x0 + ux * s + nx * d, h, z0 + uz * s + nz * d, face]);
    }
    const d = 0.8 + rows * 1.25, h = lift + rows * 0.62;
    steps.push([box(l, h + 1, 0.4, (x0 + x1) / 2 + nx * d, (h + 1) / 2, (z0 + z1) / 2 + nz * d, ang), '#2a8f88']);
  };
  for (let i = 0; i < 8; i++) { // outfield, with a gap in the middle for the view
    const a = -44 + i * 11, b = a + 11; if (i === 3 || i === 4) continue;
    const p = polar(a, fenceAt(a) + 0.8), q2 = polar(b, fenceAt(b) + 0.8); stand(...p, ...q2, 7, 2.1, 1.35, 0.72);
  }
  for (const s of [-1, 1]) {
    const A = [s * 14, 4], B = [s * 78, -58];
    for (let i = 0; i < 4; i++) { const p = [lerp(A[0], B[0], i / 4), lerp(A[1], B[1], i / 4)], q2 = [lerp(A[0], B[0], (i + 0.96) / 4), lerp(A[1], B[1], (i + 0.96) / 4)]; if (s > 0) stand(...q2, ...p, 6, 1.3, 1.3, 0.75); else stand(...p, ...q2, 6, 1.3, 1.3, 0.75); }
    // Dugout
    steps.push([box(9, 0.35, 3, s * 15.5, 2.35, 0.5, s * 0.75), '#f2664b'], [box(9, 2.2, 0.3, s * 16.5, 1.1, 1.5, s * 0.75), '#14605e']);
  }
  stand(13, 11.5, -13, 11.5, 6, 1.2, 1.1, 0.8);
  st.solid(steps, { cast: false });
  const crowd = new Crowd(st, seats, 5);

  // Beyond the fence: striped lighthouse, boats, palms, clouds, hills.
  const land = [];
  for (let i = 0; i < 6; i++) land.push([cyl(4.6 - i * 0.45, 5 - i * 0.45, 6, -33, i * 6 + 2, -168, 24), i % 2 ? '#fff6e3' : '#f2664b']);
  land.push([cyl(4, 4, 1, -33, 35.5, -168, 24), '#14605e'], [cyl(2.2, 2.2, 5, -33, 38, -168, 16), '#ffe27a'], [at(new THREE.ConeGeometry(3.4, 4, 20), -33, 42.4, -168), '#f2664b'], [at(new THREE.SphereGeometry(20, 14, 8).scale(1.7, 0.3, 1), -33, -2, -170), '#4f9f58']);
  for (const [x, z, k, c] of [[24, -190, 1.2, '#ffd23f'], [62, -230, 1.5, '#fff6e3'], [-80, -250, 1.6, '#f58fc0'], [6, -260, 1.3, '#f2664b'], [120, -210, 1.3, '#4cc9b0']]) {
    land.push([at(roundedBox(9, 2.4, 3.4, 0.9, 2).scale(k, k, k), x, -2, z), '#fffdf3'], [box(0.3 * k, 12 * k, 0.3 * k, x, 5 * k, z), '#8a5a2b']);
    const sail = new THREE.BufferGeometry(); const S = [[0.4, 1, 0], [6, 1, 0], [0.4, 11.5, 0], [0.4, 11.5, 0], [6, 1, 0], [0.4, 1, 0], [-0.4, 1, 0], [-0.4, 9, 0], [-4.4, 1, 0], [-4.4, 1, 0], [-0.4, 9, 0], [-0.4, 1, 0]].flatMap((v) => v.map((n) => n * k));
    sail.setAttribute('position', new THREE.Float32BufferAttribute(S, 3)); sail.computeVertexNormals(); land.push([sail.translate(x, -1, z), c]);
  }
  for (const [x, z, h] of [[-15, -119, 9], [16, -118, 10], [-9, -122, 7], [104, -84, 11], [-104, -84, 10], [98, -100, 9], [-97, -103, 12]]) {
    for (let i = 0; i < 5; i++) land.push([cyl(0.42 - i * 0.03, 0.5 - i * 0.03, h / 5 + 0.1, x + i * i * 0.08, h * (i + 0.5) / 5, z, 8), i % 2 ? '#a8743f' : '#94632f']);
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; land.push([at(new THREE.ConeGeometry(0.75, 4.6, 5).scale(1, 1, 0.3).translate(0, 2.2, 0).rotateX(1.95), x + 1.3, h, z, 0, a), i % 2 ? '#3aa35a' : '#4cb868']); }
    land.push([at(new THREE.IcosahedronGeometry(0.35), x + 1.6, h - 0.5, z), '#8a5a2b']);
  }
  for (let i = 0; i < 9; i++) land.push([at(new THREE.IcosahedronGeometry(34 + r() * 20, 1).scale(1.8, 0.42, 1), -330 + i * 84, -4, -410 - r() * 40), i % 2 ? '#7cc0a8' : '#8ccdb2']);
  st.solid(land, { cast: false, receive: false });
  const puffs = []; for (let i = 0; i < 11; i++) { const x = -300 + i * 60, y = 62 + r() * 55, z = -330 - r() * 120; for (let k = 0; k < 4; k++) puffs.push([at(new THREE.IcosahedronGeometry(9 + r() * 8, 1).scale(1.5, 0.75, 1), x + k * 12 - 18, y + r() * 5, z), '#ffffff']); }
  const clouds = st.solid(puffs, { cast: false, receive: false, material: new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x8899aa }) });
  // Bunting-coloured flags along the rail
  const flags = []; for (let i = 0; i < 30; i++) { const a = lerp(-44, 44, i / 29); if (Math.abs(a) < 12 || (a > 11 && a < 29)) continue; const [x, z] = polar(a, fenceAt(a) + 11); flags.push([cyl(0.09, 0.09, 5, x, 9, z, 6), '#fffdf3'], [box(2, 1.1, 0.06, x + 1, 10.9, z, -a * RAD), CONFETTI[i % 4]]); }
  st.solid(flags, { cast: false });
  return { crowd, clouds };
}

// A shirt in the colour of the team. Shirts come in fixed colours; any other one would turn red.
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), apart = (a, b) => { const p = rgb(a), q = rgb(b); return Math.hypot(...p.map((v, i) => v - q[i])); };
const shirtFor = (color) => (/^#[0-9a-f]{6}$/i.test(color) ? AVATAR_OPTIONS.shirt.reduce((best, c) => (apart(c, color) < apart(best, color) ? c : best)) : color);
const TRAILS = { fast: '#fff6c8', curve: '#7fd0ff', slider: '#ffb0e0', slow: '#b9f7a0' };

/** A name over a runner, or only an arrow; one picture per person. */
function createTags(st, players, teams) {
  const looks = new Map(), pool = [];
  function look(who, team) {
    const key = who >= 0 ? who : `t${team}`; if (looks.has(key)) return looks.get(key);
    const name = who >= 0 ? players[who].name.slice(0, 10) : '', color = who >= 0 ? players[who].color : teams[team].color, canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 96;
    const c = canvas.getContext('2d'); c.font = '800 44px sans-serif'; const w = name ? 250 : 0;
    c.fillStyle = '#fffdf3'; if (name) { c.beginPath(); c.roundRect(3, 3, w, 64, 26); c.fill(); }
    c.beginPath(); c.moveTo(98, name ? 60 : 30); c.lineTo(158, name ? 60 : 30); c.lineTo(128, 94); c.fill();
    c.fillStyle = color; if (name) { c.beginPath(); c.roundRect(9, 9, w - 12, 52, 21); c.fill(); }
    c.beginPath(); c.moveTo(107, name ? 58 : 34); c.lineTo(149, name ? 58 : 34); c.lineTo(128, 85); c.fill();
    if (name) text(c, name, 128, 37, 40, '#ffffff', 'center', 220);
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; const m = new THREE.SpriteMaterial({ map, depthTest: false, transparent: true }); m.userData.textures = [map]; looks.set(key, m); return m;
  }
  const disc = new THREE.RingGeometry(0.55, 0.85, 28).rotateX(-Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    const tag = new THREE.Sprite(); tag.center.set(0.5, 0); tag.renderOrder = 23; const ring = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -14, polygonOffsetUnits: -50 }));
    tag.visible = ring.visible = false; st.scene.add(tag, ring); pool.push({ tag, ring });
  }
  return {
    clear() { for (const p of pool) p.tag.visible = p.ring.visible = false; },
    put(i, x, z, who, team, low) {
      const p = pool[i]; if (!p) return; p.tag.material = look(who, team); p.tag.visible = p.ring.visible = true;
      const h = clamp(Math.hypot(st.eye.x - x, st.eye.y - 2, st.eye.z - z) * 0.05 * (st.zoom ?? 44) / 44, 0.35, 2.6); p.tag.scale.set(h * 256 / 96, h, 1); p.tag.position.set(x, low ? 1.3 : 1.95, z);
      p.ring.position.set(x, 0.07, z); p.ring.material.color.set(who >= 0 ? players[who].color : teams[team].color);
    },
    dispose() { for (const m of looks.values()) { m.map.dispose(); m.dispose(); } },
  };
}

export function createBaseballScene(canvas, { derby, each = 10, innings = 3, players, teams }) {
  const st = new Stage(canvas, { fov: 44, far: 900 });
  st.light({ ambient: 1.75, ground: 0xb9c79a, sun: 0xffe9c4, power: 2.3, from: [-26, 44, 26], area: 30 });
  const { crowd, clouds } = buildPark(st);

  // Scoreboard above right field.
  const board = sign(st, 23, 9.2, 1024, () => {}), [bx, bz] = polar(20, 124);
  board.position.set(bx, 19, bz); board.scale.setScalar(1.3); board.rotation.y = -20 * RAD;
  st.solid([[at(roundedBox(24.6, 10.8, 1, 0.4, 2), 0, 0, -0.7), '#14605e'], [box(1, 12, 1, -8, -9, -0.9), '#0f4a48'], [box(1, 12, 1, 8, -9, -0.9), '#0f4a48'], [at(new THREE.SphereGeometry(1.3, 14, 10), 0, 6.3, -0.7), '#ffffff'], [at(new THREE.TorusGeometry(1.31, 0.1, 6, 24, 2), 0, 6.3, -0.7), '#e8432e']], { cast: false, parent: board });
  function drawBoard(f) {
    const key = JSON.stringify([f.runs, f.hits, f.inn, f.half, f.b, f.s, f.outs, f.derby, f.bat, cry(f)]);
    if (board.userData.key === key) return; board.userData.key = key;
    board.userData.draw(f);
  }
  // Big moments fill the whole board.
  function cry(f) { const n = f.note?.[0]; return f.off ? 'WALK-OFF!' : f.ph === 'result' && (n === 'homer' || n === 'strikeout') ? (n === 'homer' ? 'HOME RUN!' : 'STRIKEOUT!') : ''; }
  board.userData.draw = (f) => paintSign(board, (c, w, h) => {
    c.fillStyle = '#0d3b3a'; c.fillRect(0, 0, w, h);
    const big = cry(f);
    if (big) {
      for (let i = 0; i < 34; i++) for (const y of [16, h - 16]) { c.beginPath(); c.arc(16 + i * (w - 32) / 33, y, 8, 0, 7); c.fillStyle = i % 2 ? '#ffd23f' : '#ff7a59'; c.fill(); }
      text(c, big, w / 2, h / 2 + 6, 170, '#ffd23f', 'center', w - 80);
    } else if (derby) {
      text(c, 'HOME RUN DERBY', w / 2, 46, 50, '#ffd23f');
      players.forEach((p, i) => {
        const step = Math.min(72, (h - 86) / players.length), k1 = step / 72, y = 86 + step * (i + 0.45), d = f.derby[i]; c.fillStyle = i === f.bat ? '#1c6563' : '#114a49'; c.fillRect(24, y - 31 * k1, w - 48, 62 * k1); c.fillStyle = p.color; c.fillRect(24, y - 31 * k1, 14, 62 * k1);
        text(c, p.name, 58, y + 2, 40 * Math.sqrt(k1), '#fffdf3', 'left', 330); text(c, String(d[1]), 470, y + 2, 52 * k1, '#ffd23f');
        for (let k = 0; k < each; k++) { c.beginPath(); c.arc(548 + k * 34, y, 11, 0, 7); c.fillStyle = k < d[0] ? '#2a7f7a' : '#fffdf3'; c.fill(); }
        text(c, d[2] ? `${d[2]}` : '', w - 48, y + 2, 32 * Math.sqrt(k1), '#9fe0d4', 'right');
      });
    } else {
      // Runs inning by inning, as on a real scoreboard, then the total and the hits.
      const cols = Math.max(innings, f.inn), step = Math.min(74, 370 / cols), x0 = 400;
      for (let k = 0; k < cols; k++) text(c, String(k + 1), x0 + step * k + 20, 40, 34, k === f.inn - 1 ? '#ffd23f' : '#9fe0d4');
      ['R', 'H'].forEach((t, i) => text(c, t, w - 160 + i * 100, 40, 38, '#9fe0d4'));
      teams.forEach((t, i) => {
        const y = 120 + i * 92; c.fillStyle = i === f.half ? '#1c6563' : '#114a49'; c.fillRect(24, y - 40, w - 48, 80); c.fillStyle = t.color; c.fillRect(24, y - 40, 18, 80);
        text(c, t.short, 60, y + 3, 44, '#fffdf3', 'left', x0 - 90); text(c, String(f.runs[i]), w - 160, y + 3, 62, '#ffd23f'); text(c, String(f.hits[i]), w - 60, y + 3, 48, '#fffdf3');
        for (let k = 0; k < cols; k++) { const v = f.line[i][k]; if (v != null) text(c, String(v), x0 + step * k + 20, y + 3, 42, '#fffdf3'); }
      });
      [['BALL', f.b, 3, '#7ce0a0'], ['STRIKE', f.s, 2, '#ffd23f'], ['OUT', f.outs, 2, '#ff7a59']].forEach(([n, v, max, col], i) => {
        const x = [50, 370, 740][i]; text(c, n, x, 344, 40, '#fffdf3', 'left'); const o = x + [112, 160, 96][i];
        for (let k = 0; k < max; k++) { c.beginPath(); c.arc(o + 24 + k * 46, 342, 17, 0, 7); c.fillStyle = k < v ? col : '#1c5553'; c.fill(); }
      });
    }
  });

  // Ball, its shadow, the strike zone and the ring that closes in as the pitch arrives.
  const ball = new THREE.Group();
  const skin = new THREE.Mesh(new THREE.SphereGeometry(BALL, 20, 14), new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#55524a' })); ball.add(skin);
  for (const s of [0, 1]) { const m = new THREE.Mesh(new THREE.TorusGeometry(BALL * 0.98, 0.011, 6, 28), new THREE.MeshBasicMaterial({ color: '#e8432e' })); m.rotation.set(s ? 0.9 : -0.9, 0, 0); ball.add(m); }
  ball.children.forEach((m) => { m.castShadow = false; }); st.scene.add(ball);
  const spot = new THREE.Mesh(new THREE.CircleGeometry(0.2, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#123', transparent: true, opacity: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -12, polygonOffsetUnits: -40 })); st.scene.add(spot);
  const trail = new Trail(st);
  const zone = new THREE.Group(), white = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthTest: false });
  const zw = ZONE.half + 0.06, zy = (ZONE.low + ZONE.high) / 2, zh = (ZONE.high - ZONE.low) / 2 + 0.04;
  for (const s of [-1, 1]) { zone.add(new THREE.Mesh(new THREE.BoxGeometry(0.022, zh * 2, 0.01).translate(s * zw, zy, 0), white), new THREE.Mesh(new THREE.BoxGeometry(zw * 2, 0.022, 0.01).translate(0, zy + s * zh, 0), white)); }
  zone.traverse((m) => { m.renderOrder = 20; }); st.scene.add(zone);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.045, 8, 48), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, depthTest: false })); ring.renderOrder = 21; st.scene.add(ring);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 32), new THREE.MeshBasicMaterial({ color: '#7cff9a', transparent: true, depthTest: false })); glow.renderOrder = 20; glow.visible = false; st.scene.add(glow);
  // Where the pitcher points.
  const aim = new THREE.Group(), aimPaint = new THREE.MeshBasicMaterial({ color: '#ff5a36', depthTest: false, transparent: true });
  aim.add(new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 8, 36), aimPaint), new THREE.Mesh(new THREE.CircleGeometry(0.045, 16), aimPaint));
  for (let i = 0; i < 4; i++) aim.add(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, 0.01).translate(0, 0.19, 0).rotateZ(i * Math.PI / 2), aimPaint));
  aim.children.forEach((m) => { m.renderOrder = 22; }); aim.visible = false; st.scene.add(aim);
  const cells = new THREE.Group(), faint = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, depthTest: false }); // the zone in nine, to aim at
  for (const s of [-1, 1]) cells.add(new THREE.Mesh(new THREE.BoxGeometry(0.014, zh * 2, 0.01).translate(s * zw / 3, zy, 0), faint), new THREE.Mesh(new THREE.BoxGeometry(zw * 2, 0.014, 0.01).translate(0, zy + s * zh / 3, 0), faint));
  cells.children.forEach((m) => { m.renderOrder = 20; }); cells.visible = false; st.scene.add(cells);
  const tags = derby ? null : createTags(st, players, teams);
  const dot = new THREE.Mesh(new THREE.TorusGeometry(BALL * 1.45, 0.018, 8, 32), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthTest: false })); dot.renderOrder = 21; st.scene.add(dot);

  // Derby: a friendly pitching machine.
  let machine = null;
  if (derby) {
    machine = new THREE.Group(); st.scene.add(machine); machine.position.set(0, 0.25, MOUND);
    st.solid([[at(roundedBox(1.5, 1, 1.3, 0.18), 0, 0.85, -0.2), '#2a9d94'], [box(1.52, 0.16, 1.32, 0, 0.62, -0.2), '#ffd23f'], ...[-1, 1].flatMap((s) => [[at(new THREE.CylinderGeometry(0.42, 0.42, 0.22, 22), s * 0.85, 0.42, -0.2, 0, 0, Math.PI / 2), '#22303a'], [at(new THREE.CylinderGeometry(0.2, 0.2, 0.26, 16), s * 0.85, 0.42, -0.2, 0, 0, Math.PI / 2), '#ffd23f'], [at(new THREE.SphereGeometry(0.15, 14, 10), s * 0.3, 1.5, 0.3), '#ffffff'], [at(new THREE.SphereGeometry(0.075, 10, 8), s * 0.3, 1.5, 0.43), '#182026']])], { parent: machine, flat: false });
    machine.barrel = st.solid([[at(new THREE.CylinderGeometry(0.24, 0.3, 1, 20, 1, false), 0, 0, 0.45, Math.PI / 2), '#f2664b'], [at(new THREE.TorusGeometry(0.25, 0.06, 8, 22), 0, 0, 0.95), '#ffd23f'], [at(new THREE.CircleGeometry(0.22, 20), 0, 0, 0.955), '#182026']], { parent: machine, flat: false }); machine.barrel.position.set(0, 1.0, 0.1);
    machine.hopper = st.solid([[at(new THREE.CylinderGeometry(0.62, 0.3, 0.6, 18, 1, true), 0, 0, 0), '#fff6e3'], ...[[0, 0], [0.25, 0.1], [-0.24, 0.12], [0.05, -0.27], [-0.1, 0.28]].map(([x, z]) => [at(new THREE.SphereGeometry(0.17, 12, 8), x, 0.2, z), '#ffffff'])], { parent: machine, flat: false, material: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }) }); machine.hopper.position.set(0, 1.75, -0.35);
    machine.lamps = [0, 1, 2].map((i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), new THREE.MeshBasicMaterial({ color: '#0f4a48' })); m.position.set((i - 1) * 0.3, 0.52, 0.5); machine.add(m); return m; });
  }

  // People.
  const cast = new Map();
  function actor(slot, avatar, color, extra) {
    let c = cast.get(slot); const key = JSON.stringify(avatar) + color;
    if (!c) { c = createCharacter(avatar, color); c.look = key; st.scene.add(c.group); cast.set(slot, c); extra?.(c); }
    else if (c.look !== key) { c.look = key; c.setColor?.(color); c.setAvatar(avatar); }
    c.group.visible = true; c.used = true; return c;
  }
  const bat = st.solid([[cyl(0.036, 0.03, 0.42, 0, 0.12, 0, 12), '#22303a'], [cyl(0.05, 0.05, 0.05, 0, -0.1, 0, 12), '#f2664b'], [cyl(0.088, 0.036, 0.5, 0, 0.55, 0, 14), '#f0b45a'], [at(new THREE.SphereGeometry(0.093, 14, 10).scale(1, 0.7, 1), 0, 1.07, 0), '#f0b45a'], [cyl(0.093, 0.088, 0.28, 0, 0.93, 0, 14), '#f0b45a'], [cyl(0.0945, 0.0935, 0.06, 0, 0.84, 0, 14), '#f2664b']], { flat: false }); bat.castShadow = true;
  const flying = new THREE.Mesh(bat.geometry, bat.material); flying.castShadow = true; flying.visible = false; st.scene.add(flying); // the bat flip after a home run
  const glove = (c) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 9).scale(1, 1.1, 0.6), new THREE.MeshLambertMaterial({ color: '#9a5a2c' })); m.castShadow = true; c.body.add(m); c.glove = m; };
  const wear = (c) => { if (c.glove) c.glove.position.copy(c.arms?.[1]?.pos || c.glove.position); };
  const UP = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();

  function swingPose(c, m, w, bally, t) { // m = 1 right-handed; w: 0 loaded, 1 contact, 2 finished
    const a = w < 1 ? lerp(-128, 6, w * w) : lerp(6, 205, smooth(1, 2, w)), wob = w === 0 ? Math.sin(t * 5) * 5 : 0;
    const hit = Math.atan2(bally - 0.98, 0.85), e = w < 1 ? lerp(58 * RAD, hit, Math.sqrt(w)) : lerp(hit, 40 * RAD, smooth(1.1, 2, w));
    const s = Math.sin((a + wob) * RAD) * m, k = Math.cos((a + wob) * RAD); dir.set(s * Math.cos(e), Math.sin(e + wob * RAD * 0.4), k * Math.cos(e));
    const P = [[-0.3, 1.2, 0.2], [0.06, 0.98, 0.56], [0.36, 1.26, 0.18]], h = w < 1 ? P[0].map((v, i) => lerp(v, P[1][i], w)) : P[1].map((v, i) => lerp(v, P[2][i], smooth(1, 2, w)));
    h[0] *= m; const turn = (w < 1 ? lerp(-0.45, 0.45, w) : lerp(0.45, 1.15, smooth(1, 2, w))) * m;
    const g = 0.075, near = [h[0] + dir.x * g, h[1] + dir.y * g, h[2] + dir.z * g], far = [h[0] - dir.x * g, h[1] - dir.y * g, h[2] - dir.z * g];
    const load = w === 0 ? Math.sin(t * 2.5) * 0.02 : 0;
    pose(c, { right: m > 0 ? near : far, left: m > 0 ? far : near, turn, lean: 0.14 + load, legs: m > 0 ? [[-0.05, -0.2], [0.05 + w * 0.08, 0.24]] : [[0.05 + w * 0.08, -0.24], [-0.05, 0.2]], head: [0.05, (w < 1 ? 1.15 : 0.9) * m - turn * 0.8] });
    if (bat.parent !== c.body) c.body.add(bat);
    bat.position.set(...h); bat.quaternion.setFromUnitVectors(UP, dir); bat.visible = true;
  }
  const face = (c, x, z) => { c.group.rotation.y = Math.atan2(x - c.group.position.x, z - c.group.position.z); };

  let lastPhase = '', prevBall = null, closeUp = 0, party = 0;
  /** Behind the batter. With somebody on base the picture is wide enough for first and third, whatever the shape of the screen. */
  function before(f, side, rate, dt) {
    const on = !derby && f.bases.some(Boolean), wide = clamp(2 * Math.atan(Math.tan(40.5 * RAD) / st.camera.aspect) / RAD, 46, 60), tense = f.ph === 'windup' || f.ph === 'pitch' ? (f.b === 3 && f.s === 2 ? 4 : on ? 0 : 3) : 0;
    st.shot([side, on ? 2.75 : 2.35, on ? 6 : 5.6], [side * 0.3, on ? 0.9 : 1.02, -8], rate, dt, (on ? wide : 44) - tense);
  }
  function throwPose(c, u) { const a = smooth(0, 0.18, u), b = smooth(0.14, 0.32, u); pose(c, { right: [lerp(-0.3, -0.6, a), lerp(1.1, 1.55, a) - b * 0.5, lerp(lerp(0.3, -0.35, a), 0.65, b)], left: [0.35, 1.15 - b * 0.3, 0.4 - b * 0.3], turn: lerp(-0.7 * a, 0.5, b), lean: 0.35 * b, legs: [[-0.1 - 0.4 * b, -0.08], [0.2 + 0.35 * b, 0.08]], drop: 0.05 }); }
  const lk = (i) => (players[i] ? { avatar: players[i].avatar, color: players[i].color } : null);
  const mate = (team, n) => ({ avatar: { ...teamAvatar(team * 31 + n + 3, teams[team].color), shirt: shirtFor(teams[team].color) }, color: teams[team].color });

  function render(f, dt) {
    const t = st.time; for (const c of cast.values()) c.used = false;
    const enter = f.ph !== lastPhase; lastPhase = f.ph;
    const kind = f.play?.[0], note = f.note?.[0], pop = f.play && f.ball;

    // ---- batter
    const team = f.half, who = lk(f.bat) || mate(team, f.order % 9), m = f.side >= 0 ? 1 : -1;
    const running = !derby && f.play && kind !== 'foul' && (f.ph === 'play' ? f.t > (kind === 'homer' ? 1.3 : 0.32) : true);
    const flip = kind === 'homer' && (f.ph === 'play' || f.ph === 'result' && !f.off) ? (f.ph === 'play' ? f.t : 9) - 0.75 : -1; // seconds since the bat left the hand
    bat.visible = flying.visible = false;
    if (flip >= 0) { const u = Math.min(flip, 1.25); flying.visible = true; flying.position.set(-0.75 * m + u * 1.1 * m, Math.max(0.09, 1.5 + 4.6 * u - 4.6 * u * u), 0.4 - u * 1.7); flying.rotation.set(u < 1.25 ? -u * 14 : Math.PI / 2, 0, u < 1.25 ? 0.5 * m : 0.4); }
    const happy = f.ph === 'result' && (note === 'homer' || note === 'hit' || note === 'walk'), sad = f.ph === 'result' && (note === 'strikeout');
    if (!running && f.ph !== 'over') {
      const c = actor('batter', who.avatar, who.color);
      c.group.position.set(-1.22 * m, 0.03, 0.05); c.group.rotation.y = Math.PI / 2 * m;
      let w = 0; const sw = f.swing;
      if (sw && (f.ph === 'pitch' || f.ph === 'play' || (f.ph === 'result' && f.t < 0.7))) { const reach = Math.max(0.05, sw[1]); w = sw[0] < reach ? clamp(sw[0] / reach, 0, 1) : 1 + clamp((sw[0] - reach) / 0.24, 0, 1); }
      if (derby && f.ph === 'result' && note === 'homer' && f.t > 0.2 || f.ph === 'change') { c.animate('cheer', t, dt); if (note === 'homer') c.group.rotation.y = lerp(Math.PI / 2 * m, Math.PI, 0.8); }
      else if (sad && f.t > 0.7) pose(c, { lean: 0.35, head: [0.4, 0], right: [-0.3, 0.55, 0.3], left: [0.3, 0.55, 0.3] });
      else if (flip >= 0) { c.group.rotation.y = lerp(Math.PI / 2 * m, Math.PI, 0.75); if (flip < 0.35) pose(c, { right: [-0.4, 1.5 + flip, 0.4], left: [0.4, 1.5 + flip, 0.4], lean: -0.1, head: [-0.3, 0] }); else c.animate('cheer', t, dt); }
      else swingPose(c, m, w, f.pitch ? f.pitch[2] : 0.85, t);
    }
    // ---- defence
    if (derby) {
      const load = f.ph === 'windup' ? f.t : 0, kick = f.ph === 'pitch' && f.clock < 0.25 ? 1 - f.clock / 0.25 : 0;
      machine.barrel.position.z = 0.1 - kick * 0.35; machine.rotation.z = Math.sin(t * 34) * 0.012 * (load > 0 ? 1 : 0); machine.position.y = 0.25 - 0; machine.hopper.rotation.y = t * (load ? 6 : 0.6);
      machine.lamps.forEach((l, i) => l.material.color.set(f.ph === 'pitch' || load > i * 0.28 ? (i === 2 ? '#7cff9a' : '#ffd23f') : '#0f4a48'));
      if (f.ph === 'pitch' && enter) st.fx.emit(14, { x: 0, y: 1.3, z: MOUND + 1.3 }, { colors: ['#ffffff', '#f6ecd4'], speed: 1.6, up: 1.4, size: 0.18, life: 0.6, gravity: 0, grow: 1.5 });
    } else {
      const d = 1 - team, throwT = f.ph === 'windup' ? f.t : f.ph === 'pitch' ? 0.85 + f.clock : -1;
      (f.field || FIELDERS.map(([x, z]) => [x, z, 0])).forEach(([x, z, run], k) => {
        const l = (k === 0 && lk(f.pit)) || mate(d, k), c = actor('f' + k, l.avatar, l.color, glove), p = c.group.position, moved = Math.hypot(x - p.x, z - p.z) > 0.001;
        const px = p.x, pz = p.z; p.set(x, k === 0 && run === 0 ? 0.27 : 0.03, z);
        if (run === 1) { if (moved) c.group.rotation.y = Math.atan2(x - px, z - pz); runPose(c, t + k); }
        else if (run === 3) { if (c.what !== 3) c.since = t; if (f.ball) face(c, f.ball[0] + 0.001, f.ball[2]); throwPose(c, t - c.since); }
        else if (run === 4) { if (c.what !== 4) st.fx.emit(10, { x, y: 0.2, z }, { colors: ['#e8c090', '#d59a62'], speed: 1.8, up: 1.2, size: 0.16, life: 0.6, gravity: 1, grow: 1.4 }); if (moved) c.group.rotation.y = Math.atan2(x - px, z - pz); pose(c, { lean: 1.35, legs: [[-1.25, -0.12], [-1.25, 0.12]], right: [-0.25, 1.35, 0.35], left: [0.25, 1.62, 0.4], drop: 0.52, head: [-0.9, 0] }); }
        else if (run === 5) { if (f.ball && Math.hypot(f.ball[0] - x, f.ball[2] - z) > 1) face(c, f.ball[0], f.ball[2]); pose(c, { lean: 0.25, legs: [[-0.75, -0.1], [0.85, 0.1]], left: [0.2, 1.3, 0.78], right: [-0.45, 0.95, 0.1], drop: 0.2, head: [-0.15, 0] }); }
        else if (run === 2) { if (f.ball) face(c, f.ball[0] + 0.001, f.ball[2]); const high = f.ball && f.ball[1] > 1.45 ? 1 : 0; pose(c, { right: [-0.3, 1.1, 0.35], left: [0.22, 1.15 + high * 0.35, 0.5], legs: [[-0.3, -0.12], [0.3, 0.12]] }); }
        else if (k === 0 && throwT >= 0 && throwT < 1.5) {
          const throwing = (p) => pose(c, players[f.pit]?.left ? flip(p) : p);
          c.group.rotation.y = 0; const a = smooth(0, 0.45, throwT), b = smooth(0.6, 0.88, throwT), e = smooth(0.95, 1.4, throwT);
          throwing({ right: [lerp(-0.2, -0.62, a), lerp(1.0, 1.5, a) - b * 0.15 - e * 0.6, lerp(lerp(0.4, -0.35, a), 0.62, b) - e * 0.2], left: [0.32, 1.1 - b * 0.3, 0.42 - b * 0.3], turn: lerp(-0.7 * a, 0.45, b) * (1 - e * 0.5), lean: 0.42 * b * (1 - e * 0.4), legs: [[-0.1 - 0.45 * b, -0.05], [lerp(a * 1.25, 0.5, b) * (1 - e * 0.6), 0.05]], drop: lerp(0, 0.09, b) });
        } else if (k === 1) { c.group.visible = f.ph === 'play' && f.t > 0.3 || (f.ph === 'result' && !!f.play) || f.ph === 'change'; // would hide the plate from this camera
          c.group.rotation.y = Math.PI; pose(c, { lean: 0.3, legs: [[1.05, -0.55], [1.05, 0.55]], drop: 0.42, right: [-0.3, 0.75, 0.3], left: [0.12, 0.98, 0.62], head: [-0.25, 0] }); }
        else { if (f.ball) face(c, f.ball[0] + 0.001, f.ball[2]); else c.group.rotation.y = Math.atan2(-x, -z); pose(c, { lean: 0.3 + Math.sin(t * 2 + k) * 0.03, legs: [[0.12, -0.22], [0.12, 0.22]], right: [-0.32, 0.78, 0.38], left: [0.32, 0.78, 0.4], head: [-0.28, 0] }); }
        wear(c); c.what = run;
      });
    }
    // ---- runners
    tags?.clear();
    f.run.forEach(([id, x, z, turn, run, seat], i) => {
      if (!running && f.ph === 'play' && id === f.order) return; // still the batter
      const l = lk(seat) || mate(team, id % 9), c = actor('r' + (id % 8), l.avatar, l.color), wait = !run && f.ph !== 'play' && f.ph !== 'result';
      c.group.position.set(x, 0.06, z); c.group.rotation.y = turn;
      if (run === 1) runPose(c, t + id);
      else if (run === 2) { // feet first into the base
        pose(c, { lean: -1.05, legs: [[1.35, -0.12], [1.05, 0.16]], right: [-0.5, 0.75, -0.35], left: [0.45, 1.2, -0.1], drop: 0.56, head: [0.75, 0] });
        if (c.what !== 2) st.fx.emit(26, { x, y: 0.12, z }, { colors: ['#e8c090', '#d59a62', '#f0d4ac'], speed: 2.6, up: 1.3, size: 0.2, life: 0.8, gravity: 1, grow: 1.6 });
      } else { if (!wait) face(c, 0, MOUND); else c.group.rotation.y = turn + Math.PI / 2 * -1; // sideways, ready to go
        if (happy) c.animate('cheer', t, dt); else pose(c, { lean: 0.4, legs: [[0.25, -0.28], [0.25, 0.28]], right: [-0.4, 0.68, 0.35], left: [0.4, 0.68, 0.35], head: [-0.3, 0], turn: Math.sin(t * 3 + id) * 0.06 }); }
      c.what = run; if (f.ph !== 'over') tags?.put(i, x, z, seat, team, run === 2);
    });
    // ---- the winning run: everybody runs out to the plate
    if (f.off && f.ph === 'result') {
      for (let i = 0; i < 5; i++) {
        const l = i ? mate(team, 9 + i) : who, c = actor(i ? 'w' + i : 'batter', l.avatar, l.color), a = i / 5 * 6.283, r = i ? 1.5 + (1 - smooth(0, 1, f.t - i * 0.1)) * 7 : 0;
        c.group.position.set(Math.sin(a) * r, 0.05, Math.cos(a) * r * 0.8); if (r > 2.2) { face(c, 0, 0); runPose(c, t + i); } else { c.group.rotation.y = Math.PI + Math.sin(a) * 0.5; c.animate('cheer', t + i * 0.3, dt); }
      }
      if ((party -= dt) < 0) { party = 0.45; crowd.cheer(1.6); st.fx.emit(50, { x: Math.sin(t * 9) * 4, y: 3, z: -1 }, { colors: CONFETTI, speed: 3.5, up: 5, size: 0.13, life: 2.4, gravity: 4, drag: 1.4, flat: 0.25 }); }
    }
    for (const c of cast.values()) if (!c.used) c.group.visible = false;

    // ---- ball
    ball.visible = !!f.ball; spot.visible = !!f.ball && f.ball[1] < 25;
    if (f.ball) {
      ball.position.set(...f.ball); ball.rotation.x += dt * 14; ball.rotation.y += dt * 5;
      const big = f.ph === 'pitch' ? 1 : clamp(st.eye.distanceTo(ball.position) / 15, 1, 3.4); ball.scale.setScalar(big); // stays visible far away
      spot.position.set(f.ball[0], 0.05, f.ball[2]); spot.scale.setScalar(big * (1 + f.ball[1] * 0.03)); spot.material.opacity = 0.4 / (1 + f.ball[1] * 0.06);
      if (enter && (f.ph === 'pitch' || f.ph === 'play')) { trail.clear(); trail.mesh.material.uniforms.c.value.set(f.ph === 'pitch' && f.pitch && !derby ? TRAILS[f.pitch[0]] ?? TRAILS.fast : TRAILS.fast); }
      if (!prevBall || prevBall.distanceToSquared(ball.position) > 1e-6) trail.push(ball.position, BALL * (f.ph === 'pitch' ? 1 : 0.8) * big);
      prevBall = ball.position.clone();
    } else { trail.clear(); prevBall = null; }
    const p = f.pitch, live = f.ph === 'pitch' && p;
    zone.visible = f.ph === 'ready' || f.ph === 'windup' || f.ph === 'pitch' || (f.ph === 'result' && !f.play);
    ring.visible = dot.visible = !!live; glow.visible = false;
    aim.visible = cells.visible = !!f.aim; if (f.aim) { aim.position.set(f.aim[0], f.aim[1], 0.02); aim.scale.setScalar(1 + Math.sin(t * 5) * 0.06); }
    if (live) {
      const u = clamp(f.clock / p[3], 0, 1); ring.position.set(p[1], p[2], 0); dot.position.copy(ring.position);
      ring.scale.setScalar(BALL * 1.45 + (1 - u) * 1.05); glow.visible = u > 0.9 && f.clock < p[3] + 0.12; glow.position.copy(ring.position); glow.material.opacity = 0.45; ring.material.color.set(u > 0.9 ? '#7cff9a' : '#ffd23f'); ring.material.opacity = (u < 1 ? 0.35 + 0.65 * u : Math.max(0, 1 - (f.clock - p[3]) * 8)); dot.material.opacity = 0.5 + 0.5 * u;
    }
    drawBoard(f); clouds.position.x = (t * 0.7) % 120;

    // ---- camera
    const side = m * 0.5;
    if (f.ph === 'play' && kind !== undefined) {
      const [x, y, z] = f.ball || [0, 1, -20], d = Math.hypot(x, z);
      const base = f.play[5], near = base && f.t > f.play[6] - 0.65;
      if (f.t < 0.1) before(f, side, enter ? 0 : 8, dt);
      else if (near) { // a close play is watched from right beside the base
        const b = BASES[base], [ex, ey, ez, lx, lz] = [0, [5.2, 2.2, 6.2, -1.6, 1], [5, 2.6, 9, 1.2, 0], [-5.2, 2.2, 6.2, 0.6, -1.4], [5.6, 2.1, -5.2, -0.8, -0.6]][base];
        st.shot([b[0] + ex, ey, b[1] + ez], [b[0] + lx, 0.95, b[1] + lz], closeUp === base ? 5 : 0, dt, 40); closeUp = base;
      }
      else if (kind === 'homer' || derby && kind !== 'foul') {
        const lag = clamp(d - 26, 0, 58), nx = x / (d || 1), nz = z / (d || 1);
        st.shot([nx * lag * 0.9 + side, 3 + lag * 0.1 + y * 0.35, nz * lag * 0.9 + 6], [x, y * 0.72 + 0.6, z], 5.5, dt, 48);
      } else if (kind === 'foul') st.shot([side, 3, 6.5], [x * 0.6, 2 + y * 0.6, Math.min(z, -4)], 5, dt);
      else { const far = clamp((d - 30) / 60, 0, 1); st.shot([x * 0.3, 11 + far * 9, 13 - far * 20], [x * 0.62, y * 0.3, lerp(-17, z * 0.72, 0.35 + far * 0.5)], 3.4, dt, 46); }
    } else if (f.ph === 'result' && f.off) st.shot([Math.sin(f.t * 0.35) * 2.5, 2.3, -7.5], [0, 1.2, 0], enter ? 0 : 5, dt, 44);
    else if (f.ph === 'result' && note === 'homer' && f.t > 0.15) {
      const c = cast.get('batter'); st.shot(derby ? [m * 0.8, 1.7, -4.8] : [0, 9, 13], derby ? [-1.2 * m, 1.5, 0.4] : [0, 0, -16], f.t < 0.2 ? 0 : 4, dt, derby ? 36 : 46);
      if (c && derby && enter) c.angle = 0;
    } else if (f.ph === 'result' && f.play) { /* hold */ }
    else if (f.ph === 'change' || f.ph === 'intro' || f.ph === 'over') { const a = t * 0.12; st.shot([Math.sin(a) * 26, 11, 16], [0, 4, -45], f.ph === 'intro' && f.t < 0.1 ? 0 : 1.6, dt, 50); }
    else before(f, side, f.ph === 'ready' && f.t < 0.05 ? 0 : 8, dt);
    if (f.ph !== 'play' && f.ph !== 'result') closeUp = 0;
    if (st.eye.z < -20) st.shadowAt(st.look.x, st.look.z); else st.shadowAt(0, -8);
    crowd.update(dt); st.render(dt);
  }

  function event(kind, f) {
    if (kind === 'crack' || kind === 'tap') { const p = f.ball || [0, 1, -0.3], best = Math.abs(f.swing?.[3] ?? 1) < PERFECT, n = best ? 60 : kind === 'crack' ? 26 : 8; st.fx.emit(n, { x: p[0], y: p[1], z: p[2] }, { colors: ['#ffffff', '#ffd23f', '#ffb347'], speed: best ? 8 : 5, up: 2.5, size: best ? 0.13 : 0.09, life: best ? 0.6 : 0.4 }); st.shake = kind === 'crack' ? 0.8 : 0.3; crowd.cheer(0.35); }
    if (kind === 'homer') { crowd.cheer(1.6); const y = 2.5; for (const s of [-1, 1]) st.fx.emit(90, { x: s * 3.4, y, z: -1.5 }, { colors: CONFETTI, speed: 3.5, up: 6, size: 0.13, life: 2.6, gravity: 4, drag: 1.4, flat: 0.25, delay: 0.5 }); }
    if (kind === 'moment') crowd.cheer(0.9);
    if (kind === 'call') crowd.cheer(1.2);
    if (kind === 'hit' || kind === 'over') crowd.cheer(1);
    if (kind === 'out' || kind === 'strikeout' || kind === 'walk') crowd.cheer(0.5);
  }
  return { render, event, resize: () => st.resize(), dispose() { for (const c of cast.values()) { c.glove?.material.dispose(); c.dispose(); } cast.clear(); tags?.dispose(); st.dispose(); }, stage: st };
}

function paintSign(mesh, draw) {
  const texture = mesh.material.map, canvas = texture.image, c = canvas.getContext('2d');
  c.save(); c.clearRect(0, 0, canvas.width, canvas.height); draw(c, canvas.width, canvas.height); c.restore(); texture.needsUpdate = true;
}
