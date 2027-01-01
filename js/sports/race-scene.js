// The obstacle race on the big screen: a pier at sunset, seen from behind, one pane for everybody who sits here. Draws the plain frames
// of race-core.js. Ahead is -z here and +z in the core.
import { THREE, Stage, createCharacter, at, box, cyl, clamp, damp, mergeColored, roundedBox, pose, runPose, rng, randomAvatar, FONT } from './baseball-kit.js';
import { paintSky, painted } from './scenery.js';
import { CSS } from './pane-ui.js';
import { R, nth, TIMES } from './race-core.js';
import { shift, barAngle, hammerAt, TILE, MOVE } from './runner-core.js';

const PLUM = '#43306e', DEEP = '#2f2154', TEAL = '#25bcc0', MINT = '#9fe6dc', PEACH = '#ffc0a3', CORAL = '#ff8f7a', SAND = '#ffe6cf', LILAC = '#c9b2f2', PINK = '#ff86b4', GOLD = '#ffd36b';
/** How a course looks: the sky from top to bottom, the haze, the light, the floors (two in turn), what is under them, the edges, the water, the sun or moon, the hotels and their windows. */
const LOOKS = {
  pier: { sky: [[0, '#4b3f9e'], [0.28, '#8f62c4'], [0.44, '#f08bb4'], [0.54, '#ffb59d'], [0.6, '#ffdcb6'], [1, '#ffdcb6']], fog: 0xf7b3b0, light: { sky: 0xfff0f6, ground: 0x8a6fb8, ambient: 2.1, sun: 0xffd9b0, power: 1.9 },
    floors: [PEACH, SAND], under: PLUM, edge: TEAL, line: CORAL, sea: ['#2f9fb4', '#3a3f8c', 0.35], glint: '#ffd7c4', sun: '#fff0c4', size: 1, walls: [PEACH, '#f7a9c4', MINT, LILAC, SAND], roof: '#fff1ea', windows: ['#fff0b8', '#6a56a8'], palm: [LILAC, '#2fae9e', '#4fcab4'], posts: '#fff6ec' },
  night: { sky: [[0, '#150f38'], [0.3, '#2b1d62'], [0.47, '#5a3192'], [0.55, '#a4488f'], [0.6, '#d9688f'], [1, '#d9688f']], fog: 0x5c3585, light: { sky: 0xcfc6ff, ground: 0x4a3a92, ambient: 2.0, sun: 0xbfd4ff, power: 1.7 },
    floors: ['#8f7fd0', '#b79be0'], under: '#241848', edge: '#5ff0e2', line: '#ff8fc4', sea: ['#1d3f7a', '#2a1f70', 0.5], glint: '#8ff0ff', sun: '#eef1ff', size: 0.62, walls: ['#3a2a78', '#4a2f86', '#2d3b84', '#5a3590', '#33306f'], roof: '#ff8fc4', windows: ['#ffe39a', '#6ff0e6'], palm: ['#6a58b0', '#1f8f94', '#2fae9e'], posts: '#e6dcff' },
};
export const LINE = `.race-ui .way{position:absolute;left:25%;right:25%;top:calc(var(--u)*30);height:max(9px,calc(var(--u)*13));border-radius:99px;background:#1c1530b8;box-shadow:0 0 0 3px #fff6e3} .race-ui .way i{position:absolute;top:50%;left:0;width:max(13px,calc(var(--u)*19));aspect-ratio:1;margin:0 0 0 calc(var(--u)*-10);border-radius:50%;border:2px solid #fff;transform:translateY(-50%);background:var(--c)} .race-ui .way i.me{width:max(22px,calc(var(--u)*34));z-index:2;border-width:4px} .race-ui .way b{position:absolute;right:calc(var(--u)*-34);top:50%;transform:translateY(-55%);font-size:max(20px,calc(var(--u)*34));color:#ffd36b} .race-ui.many .way{left:calc(var(--u)*26 + 8px);right:auto;width:42%;top:calc(var(--u)*20 + max(21px,calc(var(--u)*26))*1.3 + 24px)} .race-ui.many .r .way{left:auto;right:calc(var(--u)*60)}`;

export function createRaceScene(canvas, { players, racers, course, world }) {
  const L = LOOKS[course.id] ?? LOOKS.pier, st = new Stage(canvas, { fov: 52, far: 420, sky: L.fog }), { scene, renderer, camera } = st, r = rng(91), sky = paintSky(st, L.sky);
  renderer.shadowMap.enabled = false; scene.fog = new THREE.Fog(L.fog, 70, 250);
  st.light({ ...L.light, from: [-24, 30, -18], map: 16 }); st.sun.castShadow = false;
  const V = new THREE.Vector3(), Q = { x: 0, y: 0, z: 0 }, H = {};

  // ---- the course: what stands still is merged in stretches, so that a pane only draws what it sees
  const chunks = new Map(), still = (z, list) => { const k = Math.floor(z / 45); if (!chunks.has(k)) chunks.set(k, []); chunks.get(k).push(...list); };
  const slab = (p) => { const { w, d, h } = p, b = [];
    const top = { deck: L.floors[p.id % 2], start: L.floors[1], goal: L.floors[1], belt: '#5a4a90', pad: PINK, beam: MINT, tile: LILAC, gold: GOLD }[p.look];
    b.push([roundedBox(w, h, d, Math.min(0.14, h / 3), 2).translate(0, -h / 2, 0), top], [box(w - 0.3, 0.3, d - 0.3, 0, -h - 0.05, 0), L.under]);
    if (p.look === 'deck' || p.look === 'start' || p.look === 'goal') { for (const s of [-1, 1]) b.push([box(0.22, 0.05, d - 0.3, s * (w / 2 - 0.2), 0.012, 0), L.edge]); for (const s of [-1, 1]) b.push([box(w - 0.6, 0.05, 0.24, 0, 0.014, s * (d / 2 - 0.22)), L.line]); }
    if (p.look === 'tile') b.push([box(w * 0.6, 0.04, d * 0.6, 0, 0.012, 0), '#efe4ff']);
    if (p.look === 'gold') b.push([box(w * 0.55, 0.04, Math.min(0.5, d * 0.4), 0, 0.012, 0), '#fff6d8']);
    if (p.look === 'pad') { for (const k of [-1, 0, 1]) b.push([cyl(0.95, 1.05, 0.16, k * w * 0.31, 0.02, 0, 22), '#fff0f6'], [cyl(0.6, 0.6, 0.06, k * w * 0.31, 0.12, 0, 22), CORAL]); }
    return b; };
  const place = (list, x, y, z) => list.map(([g, c]) => [g.translate(x, y, z), c]);
  const moving = [], tiles = [], belts = [], arrow = painted(128, 128, (g) => { g.clearRect(0, 0, 128, 128); g.strokeStyle = '#8ff0e4'; g.lineWidth = 20; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(28, 86); g.lineTo(64, 46); g.lineTo(100, 86); g.stroke(); });
  arrow.wrapS = arrow.wrapT = THREE.RepeatWrapping;
  for (const p of course.pieces) {
    if (p.move || p.tile) { const m = st.solid(slab(p), { flat: false }); m.position.set(p.x, p.y, -p.z); (p.tile ? tiles : moving).push({ p, m }); }
    else {
      still(p.z, place(slab(p), p.x, p.y, -p.z));
      if (p.d > 4 && p.look !== 'belt') for (let z = -p.d / 2 + 1; z < p.d / 2; z += 6) for (const s of [-1, 1]) still(p.z + z, [[cyl(0.2, 0.26, 14 + p.y, p.x + s * Math.max(0.1, p.w / 2 - 0.7), p.y - 7 - p.h - p.y / 2, -(p.z + z), 8), DEEP]]);
      if (p.w > 8 && p.d > 7) for (const s of [-1, 1]) { const n = Math.floor(p.d / 3.4); for (let i = 0; i <= n; i++) still(p.z, [[cyl(0.07, 0.07, 0.85, p.x + s * (p.w / 2 - 0.1), p.y + 0.42, -p.z + p.d / 2 - 0.3 - i * (p.d - 0.6) / n, 6), L.posts], [new THREE.SphereGeometry(0.13, 8, 6).translate(p.x + s * (p.w / 2 - 0.1), p.y + 0.9, -p.z + p.d / 2 - 0.3 - i * (p.d - 0.6) / n), i % 2 ? L.edge : L.line]]); }
    }
    if (p.belt) {
      const map = arrow.clone(); map.needsUpdate = true; map.repeat.set(Math.max(1, Math.round(p.w / 2)), Math.max(1, Math.round(p.d / 2))); if (p.belt < 0) map.repeat.y *= -1;
      const mat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }); mat.userData.textures = [map]; const m = new THREE.Mesh(new THREE.PlaneGeometry(p.w - 0.4, p.d - 0.2).rotateX(-Math.PI / 2), mat); m.position.set(p.x, p.y + 0.03, -p.z); scene.add(m); belts.push({ map, v: Math.abs(p.belt) / 2 });
    }
  }
  // what turns and swings
  const hits = course.hits.map((h) => {
    if (h.kind === 'bar') {
      const parts = [[cyl(0.42, 0.5, 0.75, 0, -0.12, 0, 18), PLUM], [new THREE.SphereGeometry(0.36, 14, 10).translate(0, 0.3, 0), GOLD]], n = 7;
      for (const s of h.arms === 1 ? [1] : [-1, 1]) for (let i = 0; i < n; i++) parts.push([at(new THREE.CapsuleGeometry(0.2, h.len / n - 0.12, 4, 10), s * (i + 0.5) * h.len / n, 0, 0, 0, 0, Math.PI / 2), i % 2 ? '#fff6ec' : CORAL]);
      const m = st.solid(parts); m.position.set(h.x, h.y, -h.z); return { h, m };
    }
    const m = st.solid([[cyl(0.11, 0.11, h.len, 0, -h.len / 2, 0, 8), '#fff6ec'], [at(cyl(h.size, h.size, 1.5, 0, 0, 0, 26), 0, -h.len, 0, 0, 0, Math.PI / 2), PINK], ...[-1, 1].map((s) => [at(cyl(h.size + 0.1, h.size + 0.1, 0.24, 0, 0, 0, 26), s * 0.75, -h.len, 0, 0, 0, Math.PI / 2), PLUM])]);
    m.position.set(h.x, h.y, -h.z); const deck = h.y - h.len; for (const s of [-1, 1]) still(h.z, [[at(cyl(0.17, 0.22, h.len + 2.4, 0, 0, 0, 10), h.x + s * 5.4, deck + h.len / 2 - 0.6, -h.z, 0, 0, s * 0.12), TEAL]]); still(h.z, [[at(cyl(0.18, 0.18, 10.4, 0, 0, 0, 10), h.x, h.y, -h.z, 0, 0, Math.PI / 2), TEAL]]);
    return { h, m };
  });
  // flags to start again at, and the arch at the end
  const word = (text, w, h, color, back) => { const map = painted(512, Math.round(512 * h / w), (g, a, b) => { g.fillStyle = back; g.beginPath(); g.roundRect(4, 4, a - 8, b - 8, b * 0.3); g.fill(); g.fillStyle = color; g.font = `800 ${b * 0.62}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, a / 2, b * 0.54, a * 0.9); }), mat = new THREE.MeshBasicMaterial({ map, transparent: true }); mat.userData.textures = [map]; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); scene.add(m); return m; };
  for (const c of course.checks) {
    const p = course.pieces[c.i], w = p.w / 2 - 0.4, z = -(c.z + 0.2); still(c.z, [...[-1, 1].map((s) => [cyl(0.12, 0.14, 3.4, c.x + s * w, c.y + 1.7, z, 8), '#fff6ec']), ...[-1, 1].map((s) => [at(new THREE.ConeGeometry(0.5, 1.2, 3), c.x + s * (w - 0.55), c.y + 2.95, z, 0, 0, s * Math.PI / 2), TEAL]), [box(w * 2, 0.05, 0.7, c.x, c.y + 0.03, z), TEAL]]);
  }
  { const p = course.pieces.at(-1), z = -course.flag; still(course.flag, [...[-1, 1].map((s) => [cyl(0.34, 0.4, 6.4, p.x + s * 5.4, p.y + 3.2, z, 14), CORAL]), [box(11.6, 0.5, 0.6, p.x, p.y + 6.3, z), PLUM], ...Array.from({ length: 24 }, (_, i) => [box(0.9, 0.05, 0.9, p.x - 5 + (i % 12) * 0.9, p.y + 0.04, z + (i < 12 ? 0.45 : -0.45)), (i + (i < 12 ? 0 : 1)) % 2 ? DEEP : '#ffffff'])]); word('FINISH', 9, 1.9, '#fff', '#43306e').position.set(p.x, p.y + 5.3, z + 0.35); }
  { const q = course.pieces.find((p) => p.look === 'gold'); if (q) { word('QUICK WAY', 2.6, 0.7, '#43306e', GOLD).position.set(q.x, q.y + 2.5, -q.z); still(q.z, [[cyl(0.06, 0.06, 2.6, q.x + q.w / 2 - 0.15, q.y + 1.2, -q.z - 0.05, 6), '#fff6ec']]); } }
  // round it: water, palms, a row of hotels, a low sun
  const END = course.flag + 40, sea = new THREE.Mesh(new THREE.PlaneGeometry(700, END + 500).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: L.sea[0], emissive: L.sea[1], emissiveIntensity: L.sea[2] })); sea.position.set(0, course.sea + 0.6, -END / 2); scene.add(sea);
  const glint = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.4, 0.22).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: L.glint, transparent: true, opacity: 0.55 }), 260), O = new THREE.Object3D(); for (let i = 0; i < 260; i++) { O.position.set((r() - 0.5) * 130, course.sea + 0.66, 20 - r() * (END + 60)); O.scale.set(0.4 + r() * 1.4, 1, 1); O.updateMatrix(); glint.setMatrixAt(i, O.matrix); } scene.add(glint); glint.frustumCulled = false;
  const sun = new THREE.Mesh(new THREE.CircleGeometry(26 * L.size, 48), new THREE.MeshBasicMaterial({ color: L.sun, fog: false, depthWrite: false })); sun.renderOrder = -5; scene.add(sun);
  for (let z = 6; z < END + 20; z += 21) for (const s of [-1, 1]) {
    const x = s * (13 + r() * 5), h = 7 + r() * 3, parts = [[cyl(2.4, 3, 1.4, x, course.sea + 0.9, -z, 14), SAND]]; let tx = x, ty = course.sea + 1.4;
    for (let i = 0; i < 5; i++) { parts.push([at(cyl(0.2 - i * 0.015, 0.24 - i * 0.015, h / 5 + 0.1, 0, 0, 0, 7), tx, ty + h / 10, -z, 0, 0, -s * i * 0.05), L.palm[0]]); tx += s * i * 0.05 * h / 5; ty += h / 5; }
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; parts.push([new THREE.ConeGeometry(0.5, 3.4, 4).scale(1, 1, 0.25).translate(0, 1.7, 0).rotateX(1.95).rotateY(a).translate(tx, ty, -z), L.palm[1 + i % 2]]); } still(z, parts);
  }
  { const parts = []; for (let i = 0; i < 46; i++) { const s = i % 2 ? 1 : -1, z = -i * (END + 120) / 46, w = 9 + r() * 9, h = 14 + r() * 26, x = s * (62 + r() * 30), c = L.walls[i % 5]; parts.push([box(w, h, w, x, course.sea + h / 2, z), c], [box(w + 0.8, 0.8, w + 0.8, x, course.sea + h, z), L.roof]); for (let y = 4; y < h - 2; y += 3.4) parts.push([box(0.3, 1.1, w * 0.8, x - s * w / 2, course.sea + y, z), L.windows[i % 3 ? 0 : 1]]); } const m = st.solid(parts); m.frustumCulled = false; }
  for (const list of chunks.values()) st.solid(list);

  // ---- the runners
  const shade = new THREE.CircleGeometry(0.46, 24).rotateX(-Math.PI / 2), hoop = new THREE.RingGeometry(0.5, 0.66, 28).rotateX(-Math.PI / 2);
  const tag = (name, color) => { const map = painted(256, 64, (g) => { g.font = `800 38px ${FONT}`; const w = Math.min(244, g.measureText(name).width + 34); g.fillStyle = '#1c1530d0'; g.beginPath(); g.roundRect(128 - w / 2, 4, w, 56, 28); g.fill(); g.lineWidth = 5; g.strokeStyle = color; g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 128, 34, 226); }), mat = new THREE.SpriteMaterial({ map, depthTest: false, transparent: true }); mat.userData.textures = [map]; const s = new THREE.Sprite(mat); s.renderOrder = 40; scene.add(s); return s; };
  const cast = racers.map((a) => {
    const c = createCharacter(a.who >= 0 ? players[a.who].avatar : { ...randomAvatar(r, { full: true }), shirt: a.color }, a.color); scene.add(c.group);
    const under = new THREE.Mesh(shade, new THREE.MeshBasicMaterial({ color: '#2a1a4a', transparent: true, opacity: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8 })), ring = new THREE.Mesh(hoop, new THREE.MeshBasicMaterial({ color: a.color, transparent: true, opacity: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8 })); scene.add(under, ring);
    return { a, c, under, ring, tag: tag(a.name.slice(0, 12), a.color), look: JSON.stringify(a.who >= 0 ? players[a.who].avatar : null), turn: Math.PI, leg: r() * 6, spin: 0, x: 0, y: 0, z: 0, up: 0, row: null, near: true, squash: 0 };
  });
  function runner(m, row, t, dt, over) {
    const { c } = m, x = row[R.x], y = row[R.y], z = -row[R.z], speed = Math.hypot(row[R.vx], row[R.vz]), out = row[R.out] > 0.5, air = row[R.air] > 0.5; m.x = x; m.y = y; m.z = z; m.row = row;
    if (m.a.who >= 0) { const look = JSON.stringify(players[m.a.who].avatar); if (look !== m.look) { m.look = look; c.setAvatar(players[m.a.who].avatar); } }
    if (speed > 0.6 && !row[R.stun]) { const want = Math.atan2(row[R.vx], -row[R.vz]), d = Math.atan2(Math.sin(want - m.turn), Math.cos(want - m.turn)); m.turn += d * damp(14, dt); }
    if (row[R.done] || over && row[R.place] < 1.5) m.turn += Math.atan2(Math.sin(-m.turn), Math.cos(-m.turn)) * damp(5, dt); // at home: a wave to the camera
    m.spin = row[R.stun] > 0.5 ? m.spin + dt * 11 : 0; m.squash = Math.max(0, m.squash - dt * 5);
    c.group.position.set(x, y, z); c.group.rotation.set(0, m.turn, 0); c.group.scale.set(1 + m.squash * 0.12, 1 - m.squash * 0.16, 1 + m.squash * 0.12); c.group.visible = !out || y > course.sea - 1;
    if (!m.near) return;
    if (row[R.done]) pose(c, { right: [-0.5, 1.5 + Math.sin(t * 9) * 0.12, 0.1], left: [0.5, 1.5 - Math.sin(t * 9) * 0.12, 0.1], lift: Math.abs(Math.sin(t * 5)) * 0.25, head: [-0.12, 0] });
    else if (out) pose(c, { right: [-0.6, 1.5, 0.2], left: [0.6, 1.5, 0.2], legs: [[0.5, -0.3], [-0.3, 0.3]], drop: 0 });
    else if (row[R.stun] > 0.5) { pose(c, { right: [-0.7, 1.2, 0.1], left: [0.7, 1.2, 0.1], legs: [[0.7, -0.35], [-0.5, 0.35]], drop: 0 }); c.group.rotation.y = m.turn + m.spin; }
    else if (air) { const up = row[R.vy] > 0; pose(c, { lean: 0.12, right: up ? [-0.42, 1.45, 0.3] : [-0.62, 1.2, 0.1], left: up ? [0.42, 1.2, 0.25] : [0.62, 1.2, 0.1], legs: up ? [[0.95, -0.05], [-0.45, 0.05]] : [[0.45, -0.1], [-0.15, 0.1]], drop: 0, head: [-0.1, 0] }); }
    else if (speed > 0.5) { m.leg += dt * clamp(speed / 6.4, 0.45, 1.25); runPose(c, m.leg, 1); }
    else pose(c, { lean: 0.05 + Math.sin(t * 2 + m.a.i) * 0.02, right: [-0.44, 0.66, 0.14], left: [0.44, 0.66, 0.14] });
  }

  // ---- the panes
  const ui = document.createElement('div'); ui.className = 'kart-ui race-ui'; const css = document.createElement('style'); css.textContent = CSS + LINE; ui.append(css); canvas.after(ui);
  const el = (cls, parent = ui, tagName = 'div') => { const e = document.createElement(tagName); e.className = cls; parent.append(e); return e; }, count = el('count t'), late = el('late t');
  let panes = [], shown = '', W = 1, H1 = 1, lastCount = -1, frames = 0;
  const say = (e, text) => { if (e.textContent !== text) e.textContent = text; };
  function layout(view) {
    const old = new Map(panes.map((p) => [p.k, p.cam])); for (const p of panes) p.el.remove(); const n = view.length, [cols, rows] = n <= 1 ? [1, 1] : n === 2 ? (W > H1 * 1.1 ? [2, 1] : [1, 2]) : n <= 4 ? [2, 2] : n <= 6 ? [3, 2] : [4, 2];
    panes = view.map((k, i) => {
      const w = W / cols, h = H1 / rows, x = (i % cols) * w, y = Math.floor(i / cols) * h, e = el(cols > 1 && i % cols >= cols / 2 ? 'pane r' : 'pane'), u = clamp(Math.min(h / 760, w / 900), 0.42, 1.25); if (y + h > H1 - 4 && x + w > W - 480) e.classList.add('low');
      e.style.cssText = `--me:${racers[k].color};left:${x}px;top:${y}px;width:${w}px;height:${h}px;--u:${u}px`; const top = el('lap', e), who = el('who', top); who.textContent = racers[k].name.slice(0, 14); who.style.display = n > 1 ? '' : 'none';
      const way = el('way', e), dots = racers.map((a) => { const d = el(a.i === k ? 'me' : '', way, 'i'); d.style.setProperty('--c', a.color); return d; }); el('t', way, 'b').textContent = '⚑';
      return { k, x, y, w, h, el: e, place: el('place t', e), big: el('big t', e), dots, cam: old.get(k) ?? null };
    });
    ui.classList.toggle('many', n > 1); shown = view.join() + `/${W}x${H1}`; if (n > 3) resize();
  }
  function follow(p, dt, f) {
    const m = cast[p.k], done = m.row[R.done], y = m.row[R.air] > 0.5 ? null : m.y;
    if (!p.cam || Math.hypot(m.x - p.cam.x, m.z - p.cam.z) > 26) p.cam = { x: m.x, y: m.y, z: m.z, back: 7.6 };
    const c = p.cam, back = m.row[R.out] > 0.5; if (!back) { c.x += (m.x - c.x) * damp(7, dt); c.z += (m.z - c.z) * damp(12, dt); if (y !== null) c.y += (y - c.y) * damp(6, dt); else if (Math.abs(m.y - c.y) > 1.7) c.y += (m.y - c.y - Math.sign(m.y - c.y) * 1.7) * damp(9, dt); }
    c.back += ((done ? 5.4 : 7.8) - c.back) * damp(3, dt); const tall = p.w / p.h < 1 ? 1.25 : 1, shake = p.shake = Math.max(0, (p.shake ?? 0) - dt * 2.4), s = shake * shake * 0.25;
    camera.position.set(c.x * 0.9 + Math.sin(f.t * 60) * s, c.y + (done ? 2.6 : 4.5) + Math.cos(f.t * 47) * s, c.z + c.back * tall); camera.lookAt(c.x * 0.94, c.y + (done ? 1.2 : 0.9), c.z - (done ? 0 : 5.5));
    camera.aspect = p.w / p.h; camera.fov = 52 * tall; camera.updateProjectionMatrix(); sun.position.set(camera.position.x + 14, L.size < 1 ? 46 : 14, camera.position.z - 330); sun.scale.setScalar(1);
  }
  const flash = (k, text, color = GOLD) => { const p = panes.find((q) => q.k === k); if (!p) return; p.big.textContent = text; p.big.style.color = color; p.big.classList.remove('go'); void p.big.offsetWidth; p.big.classList.add('go'); };
  function resize() { st.resize(); if (panes.length > 3) renderer.setPixelRatio(renderer.getPixelRatio() * (panes.length > 4 ? 0.8 : 0.88)); W = canvas.clientWidth || canvas.width || 1280; H1 = canvas.clientHeight || canvas.height || 720; ui.style.cssText = `left:${canvas.offsetLeft}px;top:${canvas.offsetTop}px;right:auto;bottom:auto;width:${W}px;height:${H1}px`; const own = getComputedStyle(canvas); if (own.position === 'fixed') ui.style.position = 'fixed'; if (own.zIndex !== 'auto') ui.style.zIndex = own.zIndex; }
  resize();
  const point = (m, y = m.y) => ({ x: m.x, y, z: m.z });
  return {
    stage: st,
    event(kind, text, who) {
      const m = cast[who];
      if (kind === 'go') for (const p of panes) flash(p.k, 'GO!', MINT);
      if (!m) return;
      if (kind === 'land') { m.squash = 1; if (m.near) st.fx.emit(5, point(m), { colors: ['#fff6ec', PEACH], speed: 1.6, up: 0.9, size: 0.12, life: 0.35 }); }
      if (kind === 'bounce') { m.squash = 0.8; st.fx.ring(point(m), 2.4, '#fff0f6', 0.5); }
      if (kind === 'hit') { const p = panes.find((q) => q.k === who); if (p) p.shake = 1; st.fx.emit(14, point(m, m.y + 0.9), { colors: [GOLD, '#fff', CORAL], speed: 4, up: 4, size: 0.16, life: 0.5 }); flash(who, 'Bonk!', CORAL); }
      if (kind === 'splash') { st.fx.emit(26, point(m, course.sea + 0.6), { colors: ['#e8fbff', MINT, '#7fdbe6'], speed: 3.4, up: 8, size: 0.26, life: 0.9, gravity: 14 }); flash(who, 'Splash!', MINT); }
      if (kind === 'check') flash(who, 'Checkpoint!', MINT);
      if (kind === 'home') { for (const s of [-1, 1]) st.fx.emit(26, { x: m.x + s * 3, y: m.y + 2.5, z: m.z }, { colors: [PINK, GOLD, MINT, '#fff', LILAC], speed: 3, up: 6, size: 0.16, life: 2.2, gravity: 4, drag: 1.2, flat: 0.3 }); flash(who, `${nth(m.row?.[R.place] ?? 1)} place!`); }
    },
    render(f, dt) {
      frames++; if (shown !== f.view.join() + `/${W}x${H1}`) layout(f.view); st.time += dt; st.fx.update(dt, { x: 0, y: 0 }); if (st.tune()) resize();
      for (const { p, m } of moving) { shift(p, f.t, Q); m.position.set(p.x + Q.x, p.y + Q.y, -p.z - Q.z); }
      const down = new Map(f.tiles); if (world.tiles.size || down.size) { world.tiles.clear(); for (const [id, at0] of down) world.tiles.set(id, at0); }
      for (const { p, m } of tiles) { const at0 = down.get(p.id), age = at0 === undefined ? 99 : f.t - at0; const fall = age > TILE.shake && age < TILE.back; m.visible = !fall || age < TILE.shake + 1; m.position.set(p.x + (age < TILE.shake ? Math.sin(age * 70) * 0.05 : 0), p.y - (fall ? (age - TILE.shake) ** 2 * 14 : 0), -p.z); }
      for (const { h, m } of hits) if (h.kind === 'bar') m.rotation.y = barAngle(h, f.t); else m.rotation.z = hammerAt(h, f.t, H).a;
      for (const b of belts) b.map.offset.y = -((f.t * b.v) % 1) * 1;
      for (const row of f.r) { const m = cast[Math.round(row[0])]; if (m) { m.near = panes.length < 2 && !m.row || panes.some((p) => p.cam && Math.abs(m.z - p.cam.z) < 48) || !panes[0]?.cam; runner(m, row, st.time, dt, f.ph === 'over'); } }
      for (const m of cast) if (m.row) { // the shadow says where you come down; none: there is nothing under you
        const y = world.under(m.x, -m.z, m.y + 0.45, f.t); m.under.visible = m.floor = Boolean(y) && m.row[R.out] < 0.5; m.air = m.row[R.air] > 0.5 && m.a.who >= 0;
        if (y) { const high = clamp((m.y - y.y) / 3, 0, 1), s = 1 + high * 0.25; m.under.position.set(m.x, y.y + 0.035, m.z); m.under.scale.set(s, 1, s); m.under.material.opacity = 0.5 - high * 0.12; m.ring.position.set(m.x, y.y + 0.04, m.z); m.ring.scale.set(s, 1, s); }
      }
      const many = panes.length > 1; renderer.setScissorTest(many); if (panes.length % 2 && many && frames % 30 === 1) { renderer.setViewport(0, 0, W, H1); renderer.setScissor(0, 0, W, H1); renderer.setClearColor(0x3a2a66, 1); renderer.clear(); }
      const see = panes.length > 4 ? 26 : panes.length > 2 ? 36 : 60;
      for (const p of panes) {
        follow(p, dt, f); const y = H1 - p.y - p.h; renderer.setViewport(p.x, y, p.w, p.h); if (many) renderer.setScissor(p.x, y, p.w, p.h);
        for (const m of cast) if (m.row) { const d = Math.hypot(m.x - camera.position.x, m.z - camera.position.z), own = m.a.i === p.k, way = !own && m.z > cast[p.k].z + 1.2 && Math.abs(m.x - camera.position.x) < 1.6; m.c.group.visible = (own || d < see && !way) && !(m.row[R.out] > 0.5 && m.y < course.sea); if (own && m.row[R.safe] > 0.5 && m.row[R.stun] < 0.5 && Math.sin(st.time * 26) > 0.5) m.c.group.visible = false; m.under.visible = m.floor && (own || d < see && !way); m.ring.visible = m.air && m.under.visible; m.tag.visible = m.c.group.visible && (!own || panes.length < 2 && f.ph === 'intro') && d < 45; const k = clamp(d * 0.075, 0.75, 2.6); m.tag.scale.set(k * 2.3, k * 0.58, 1); m.tag.position.set(m.x, m.y + 2.35 + k * 0.2, m.z); }
        renderer.render(scene, camera);
        if (frames % 3 === 0) {
          const row = cast[p.k].row, n = Math.round(row[R.place]), th = nth(n); if (p.said !== th + f.ph) { p.said = th + f.ph; p.place.innerHTML = f.ph === 'intro' ? '' : `${n}<small>${th.slice(String(n).length)}</small>`; p.place.style.color = n === 1 ? GOLD : n === 2 ? '#e8eef7' : n === 3 ? '#ffb48f' : '#fff6e3'; }
          for (const m of cast) if (m.row) p.dots[m.a.i].style.left = `${(clamp(-m.z / course.flag, 0, 1) * 100).toFixed(1)}%`;
        }
      }
      if (f.count !== lastCount) { lastCount = f.count; say(count, f.ph === 'intro' && f.count <= 3 && f.count > 0 ? String(f.count) : ''); }
      say(late, f.ph === 'race' && f.left >= 0 && f.left <= TIMES.LAST - 2 ? `Race ends in ${Math.ceil(f.left)}` : '');
    },
    resize() { resize(); shown = ''; },
    dispose() { ui.remove(); cast.forEach((m) => { m.c.dispose(); }); sky(); arrow.dispose(); st.dispose(); },
  };
}
