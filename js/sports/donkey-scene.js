// Pin the Tail on the big screen: a silly animal on a board in a party room, blindfolds, and everyone's tails.
// The picture is a square in the middle; x and y -1..1 match the core.
import { THREE, Stage, at as put, box, cyl, rng, roundedBox, sign, text } from './baseball-kit.js';
import { createCast, painted, withMap } from './scenery.js';
import { ANIMALS } from './donkey-core.js';

const SIZE = 4.2; // metres across the picture
const at = (x, y) => [(x * SIZE) / 2, (y * SIZE) / 2];

function animalArt(kind) {
  return painted(1024, 1024, (c, w) => {
    const P = (x, y) => [((x + 1) / 2) * w, ((1 - y) / 2) * w];
    const ell = (x, y, rx, ry, color, rot = 0) => { const [a, b] = P(x, y); c.save(); c.translate(a, b); c.rotate(-rot); c.fillStyle = color; c.beginPath(); c.ellipse(0, 0, (rx * w) / 2, (ry * w) / 2, 0, 0, 7); c.fill(); c.restore(); };
    const eye = (x, y) => { ell(x, y, 0.045, 0.055, '#fff'); ell(x + 0.01, y, 0.024, 0.032, '#222'); };
    c.fillStyle = '#fff4dc'; c.fillRect(0, 0, w, w);
    c.strokeStyle = '#e8c98f'; c.lineWidth = 26; c.strokeRect(13, 13, w - 26, w - 26);
    if (kind === 0) { // donkey, facing right, tail on the left
      for (const x of [-0.22, -0.02, 0.2, 0.36]) ell(x, -0.42, 0.05, 0.2, '#8d8a86');
      ell(0.05, -0.05, 0.5, 0.3, '#a6a29d');
      ell(0.42, 0.3, 0.2, 0.17, '#a6a29d', 0.5); ell(0.58, 0.2, 0.13, 0.09, '#d8cfc4');
      ell(0.36, 0.56, 0.05, 0.15, '#a6a29d', -0.2); ell(0.48, 0.55, 0.05, 0.15, '#a6a29d', 0.15);
      ell(0.36, 0.57, 0.025, 0.09, '#e8a9b5', -0.2); ell(0.48, 0.56, 0.025, 0.09, '#e8a9b5', 0.15);
      eye(0.45, 0.34);
      ell(-0.42, 0.12, 0.05, 0.12, '#4a4540', 0.4);
    } else if (kind === 1) { // pig, facing right
      for (const x of [-0.2, 0.0, 0.22, 0.36]) ell(x, -0.42, 0.055, 0.16, '#e58aa0');
      ell(0.04, -0.06, 0.5, 0.32, '#f4a6b8');
      ell(0.46, 0.14, 0.22, 0.2, '#f4a6b8'); ell(0.66, 0.08, 0.1, 0.08, '#e58aa0');
      ell(0.66, 0.08, 0.025, 0.03, '#a8506a');
      ell(0.36, 0.36, 0.07, 0.09, '#e58aa0', -0.3); ell(0.5, 0.37, 0.07, 0.09, '#e58aa0', 0.2);
      eye(0.5, 0.2);
    } else { // dragon, facing right
      for (const x of [-0.15, 0.2]) ell(x, -0.42, 0.07, 0.16, '#3f9a55');
      ell(0.02, -0.08, 0.46, 0.3, '#5cbf6a');
      ell(-0.1, 0.2, 0.22, 0.2, '#8fdc6a', 0.6);
      ell(0.36, 0.34, 0.16, 0.26, '#5cbf6a', -0.3); ell(0.55, 0.5, 0.2, 0.14, '#5cbf6a'); ell(0.7, 0.46, 0.08, 0.07, '#4aa85a');
      ell(0.46, 0.66, 0.03, 0.08, '#f2e2b8', -0.2); ell(0.56, 0.66, 0.03, 0.08, '#f2e2b8', 0.2);
      eye(0.55, 0.54);
      ell(-0.4, 0.02, 0.16, 0.07, '#5cbf6a', -0.5); ell(-0.56, 0.16, 0.06, 0.1, '#f2b33d', 0.3);
    }
    // a dotted ring where the tail goes
    const [sx, sy] = ANIMALS[kind].spot; c.strokeStyle = '#ff5a36aa'; c.lineWidth = 8; c.setLineDash([18, 14]);
    const [a, b] = P(sx, sy); c.beginPath(); c.arc(a, b, (0.1 * w) / 2, 0, 7); c.stroke();
  });
}

const FLOOR = -2.6;
/** A birthday party: striped wallpaper, a cake, presents, balloons and fairy lights. */
function buildRoom(st) {
  const r = rng(4), parts = [], plain = [];
  const paper = painted(512, 512, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#7a62b4' : '#6d55a6'; g.fillRect(i * w / 8, 0, w / 8, h); } for (let i = 0; i < 40; i++) { const x = (i % 8 + 0.5) * w / 8, y = (Math.floor(i / 8) + (i % 2 ? 0.25 : 0.75)) * h / 5; g.fillStyle = ['#ffd23f', '#ff8fb0', '#8fd8f0'][i % 3]; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5, q = k % 2 ? 5 : 12; g.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } g.fill(); } });
  paper.wrapS = paper.wrapT = THREE.RepeatWrapping; paper.repeat.set(5, 3);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(26, 14), withMap(new THREE.MeshLambertMaterial(), paper)); wall.position.set(0, 2.4, -0.45); wall.receiveShadow = true; st.scene.add(wall);
  const planks = painted(512, 512, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = ['#c99a63', '#bf8f58', '#d0a26c'][i * 5 % 3]; g.fillRect(i * w / 8, 0, w / 8 - 2, h); g.fillStyle = '#8a623a'; g.fillRect(i * w / 8, (i * 211) % h, w / 8, 3); } });
  planks.wrapS = planks.wrapT = THREE.RepeatWrapping; planks.repeat.set(5, 2);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 10).rotateX(-Math.PI / 2), withMap(new THREE.MeshLambertMaterial(), planks)); floor.position.set(0, FLOOR, 4); floor.receiveShadow = true; st.scene.add(floor);
  parts.push([box(26, 0.34, 0.1, 0, FLOOR + 0.17, -0.38), '#fff6e0'], [box(26, 0.08, 0.14, 0, FLOOR + 0.36, -0.38), '#e8dcc0']);
  // A wooden frame round the picture.
  const edge = [], e = SIZE / 2 + 0.11; for (const s of [-1, 1]) edge.push([box(0.24, SIZE + 0.46, 0.2, s * e, 0, -0.06), '#b9793f'], [box(SIZE + 0.46, 0.24, 0.2, 0, s * e, -0.06), '#c98a4c']);
  for (const a of [-1, 1]) for (const b of [-1, 1]) edge.push([put(new THREE.SphereGeometry(0.1, 10, 8), a * e, b * e, 0.08), '#ffd23f']);
  // Presents and a table with the cake
  const gift = (x, z, q, c, ribbon) => parts.push([box(q, q * 0.8, q, x, FLOOR + q * 0.4, z), c], [box(q * 1.02, q * 0.82, q * 0.18, x, FLOOR + q * 0.41, z), ribbon], [box(q * 0.18, q * 0.82, q * 1.02, x, FLOOR + q * 0.41, z), ribbon], ...[-1, 1].map((s) => [put(new THREE.TorusGeometry(q * 0.14, q * 0.05, 6, 12), x + s * q * 0.13, FLOOR + q * 0.9, z, 0, 0, s * 0.5), ribbon]));
  gift(-6.1, 0.4, 0.95, '#3bb7e0', '#fff6e0'); gift(-5.3, 1.1, 0.6, '#ff7ac8', '#ffd23f'); gift(-6.6, 1.4, 0.7, '#8be06a', '#ff5a36');
  parts.push([cyl(1.15, 1.2, 0.1, 6.1, FLOOR + 1.05, 0.7, 26), '#fff6e0'], [cyl(1.16, 1.3, 0.75, 6.1, FLOOR + 0.66, 0.7, 26), '#ff8fb0'], [cyl(0.5, 0.5, 0.34, 6, FLOOR + 1.27, 0.7, 22), '#ffd6e6'], [cyl(0.36, 0.36, 0.28, 6, FLOOR + 1.57, 0.7, 22), '#fffaf0'], [cyl(0.52, 0.52, 0.07, 6, FLOOR + 1.43, 0.7, 22), '#fffaf0']);
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, x = 6 + Math.cos(a) * 0.25, z = 0.7 + Math.sin(a) * 0.25; parts.push([cyl(0.022, 0.022, 0.2, x, FLOOR + 1.8, z, 6), ['#3bb7e0', '#ff5a36', '#8be06a'][i % 3]]); plain.push([put(new THREE.SphereGeometry(0.04, 6, 6).scale(1, 1.7, 1), x, FLOOR + 1.95, z), '#ffd98a']); }
  st.solid(parts, { flat: false });
  for (let i = 0; i < 26; i++) plain.push([put(new THREE.SphereGeometry(0.055, 8, 6), -6 + i * 0.48, 2.62 - Math.sin((i % 13) / 13 * Math.PI) * 0.22, -0.12), ['#ffe9a8', '#ffb0b0', '#b0e8ff', '#c8ffb8'][i % 4]]);
  st.solid(plain, { cast: false, receive: false, material: new THREE.MeshBasicMaterial({ vertexColors: true }) });
  // Balloons on strings
  const colors = ['#ff5a36', '#ffd23f', '#3bb7e0', '#8be06a', '#ff7ac8'], balloons = [];
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const g = new THREE.Group(); g.position.set(s * (3.5 + (i % 3) * 0.62 + r() * 0.2), 0.75 + (i >> 1) * 0.55 + r() * 0.3, -0.05 + (i % 2) * 0.25); st.solid([[new THREE.SphereGeometry(0.33, 18, 14).scale(1, 1.18, 1), colors[(i + (s > 0 ? 2 : 0)) % 5]], [put(new THREE.ConeGeometry(0.06, 0.09, 8), 0, -0.42, 0), colors[(i + (s > 0 ? 2 : 0)) % 5]], [cyl(0.008, 0.008, 1.5, 0, -1.2, 0, 4), '#fff6e0'], [put(new THREE.SphereGeometry(0.07, 8, 6).scale(1, 1.5, 0.4), -0.13, 0.17, 0.27), '#ffffff']], { parent: g, flat: false, receive: false }); st.scene.add(g); balloons.push([g, g.position.y, r() * 6]); }
  return { frame: st.solid(edge, { flat: false }), update(t) { for (const [g, y, k] of balloons) { g.position.y = y + Math.sin(t * 1.1 + k) * 0.06; g.rotation.z = Math.sin(t * 0.8 + k) * 0.06; } } };
}

export function createDonkeyScene(canvas, { players }) {
  const st = new Stage(canvas, { fov: 42, sky: 0x3a2f5d });
  st.light({ sky: 0xfff1dc, ground: 0x6a5a8a, ambient: 1.8, sun: 0xfff0d0, power: 1.6, from: [-4, 8, 8], area: 8 });
  const party = buildRoom(st), cast = createCast(st, players), folds = cast.list.map((c, i) => {
    const m = new THREE.Mesh(roundedBox(0.515, 0.15, 0.475, 0.05, 3), new THREE.MeshLambertMaterial({ color: players[i].color })); m.position.set(0, 0.27, 0); m.visible = false; c.head.add(m); return m;
  });
  const flags = []; for (let i = 0; i < 14; i++) flags.push([new THREE.ConeGeometry(0.16, 0.36, 3).rotateZ(Math.PI).translate(-4.5 + i * 0.7, 2.75 - Math.sin((i / 13) * Math.PI) * 0.25, -0.2), ['#ff5a36', '#ffd23f', '#3bb7e0', '#8be06a'][i % 4]]);
  st.solid(flags, { cast: false });

  const arts = [0, 1, 2].map((k) => animalArt(k));
  const board = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), new THREE.MeshBasicMaterial({ map: arts[0] }));
  st.scene.add(board); board.add(party.frame);
  let shownKind = 0;

  const pinFor = (color) => {
    const grp = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 8), new THREE.MeshLambertMaterial({ color: '#6b4a2a' })); stick.position.y = -0.2; grp.add(stick);
    grp.add(new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), new THREE.MeshLambertMaterial({ color })));
    return grp;
  };
  const placed = [], held = players.map((p) => { const m = pinFor(p.color); m.visible = false; m.children[1].material.emissive?.set(p.color).multiplyScalar(0.45); st.scene.add(m); return m; });
  const labels = players.map((p) => { const s = sign(st, 1.2, 0.3, 256, (c, w, h) => { c.fillStyle = p.color; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 20); c.fill(); text(c, p.name, w / 2, h / 2, 40, '#fff', 'center', w - 24); }); s.userData.set(p.name); s.material.transparent = true; s.visible = false; return s; });

  const dark = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), new THREE.MeshBasicMaterial({ color: '#0b0820', transparent: true, opacity: 0 }));
  dark.position.z = 0.3; st.scene.add(dark);
  const banner = sign(st, 5.2, 0.8, 900, (c, w, h) => { c.fillStyle = '#fff6e0'; c.beginPath(); c.roundRect(6, 6, w - 12, h - 12, 30); c.fill(); text(c, banner.userData.words, w / 2, h / 2, 70, '#3a2f5d', 'center', w - 50); });
  banner.position.set(0, -2.45, 0.4); banner.userData.words = ''; banner.visible = false; // The shared HUD already shows these instructions along the bottom.

  let spin = 0, gloom = 0;
  function render(f, dt) {
    const kind = f.animal ?? 0;
    if (kind !== shownKind) { shownKind = kind; board.material.map = arts[kind]; board.material.needsUpdate = true; }
    const blind = f.ph === 'spin' || f.ph === 'blind';
    dark.material.opacity += ((blind ? 0.94 : 0) - dark.material.opacity) * Math.min(1, dt * 6);
    spin = f.ph === 'spin' ? spin + dt * 5 : 0;
    dark.rotation.z = board.rotation.z = f.ph === 'spin' ? Math.sin(spin) * 0.25 : board.rotation.z * 0.9;

    // The players stand on both sides, blindfolded while they search.
    gloom += ((blind ? 1 : 0) - gloom) * Math.min(1, dt * 5);
    st.hemi.intensity = 1.8 - gloom * 0.95; st.sun.intensity = 1.6 - gloom * 0.8; party.update(st.time, gloom);
    const best = f.ph === 'over' ? Math.max(...(f.score ?? [0])) : null;
    cast.list.forEach((c, i) => {
      cast.keep(i); const s = i % 2 ? 1 : -1, k = i >> 1, row = k % 2;
      c.group.position.set(s * (2.95 + k * 0.62), FLOOR, 1.1 - row * 0.8); c.group.rotation.y = blind ? -s * 2.1 + Math.sin(st.time * 2 + i * 2) * (f.ph === 'spin' ? 2.4 : 0.15) : -s * 0.55;
      c.animate(best !== null && f.score?.[i] === best ? 'cheer' : f.ph === 'reveal' && i % 3 === 0 ? 'laugh' : blind && i % 2 ? 'wave' : 'idle', st.time, dt); folds[i].visible = blind;
    });

    // Tails: earlier rounds stay on; this round's appear one by one when the lights come on. Before that every pin is where its phone points, in the dark too.
    const all = f.stuck ?? [];
    const reveal = f.ph === 'reveal' || f.ph === 'over';
    const now = all.filter((q) => q[1] === f.round);
    const shownNow = f.ph === 'over' ? now.length : f.ph === 'reveal' ? f.shown : 0;
    const draw = blind ? [] : [...all.filter((q) => q[1] < f.round), ...(reveal ? now.slice(0, shownNow) : [])];
    while (placed.length < draw.length) { const q = draw[placed.length]; const m = pinFor(players[q[0]]?.color ?? '#fff'); st.scene.add(m); placed.push(m); }
    placed.forEach((m, i) => {
      const q = draw[i]; m.visible = Boolean(q);
      if (q) { const [x, y] = at(q[2], q[3]); m.position.set(x, y + 0.2, 0.1 + i * 0.002); }
    });
    const aiming = blind || f.ph === 'look' || f.ph === 'intro';
    held.forEach((m, i) => { const q = f.pins?.[i]; m.visible = aiming && Boolean(q) && f.on?.[i] !== false; if (m.visible) { const [x, y] = at(q[0], q[1]), k = m.userData.seen ? 1 - Math.exp(-dt * 22) : 1; m.position.x += (x - m.position.x) * k; m.position.y += (y + 0.2 - m.position.y) * k; m.position.z = q[2] ? 0.34 : 0.5; m.scale.setScalar(q[2] ? 0.8 : 1.15); } m.userData.seen = m.visible; });
    labels.forEach((s, i) => {
      if (aiming) { s.visible = held[i].visible && players.length > 1; if (s.visible) s.position.set(held[i].position.x, held[i].position.y + 0.36, 0.6); return; }
      const q = reveal && !blind ? now.slice(0, shownNow).find((r) => r[0] === i) : null;
      s.visible = Boolean(q);
      if (q) { const [x, y] = at(q[2], q[3]); s.position.set(x, y + 0.62, 0.2); }
    });

    const words = f.ph === 'intro' || f.ph === 'look' ? `Look at ${ANIMALS[kind].name}!` : f.ph === 'spin' ? 'Blindfolds on! Spin!' : f.ph === 'blind' ? 'Tilt to move. Hold still to stick' : f.ph === 'reveal' ? 'Lights on!' : 'All done!';
    if (banner.userData.words !== words) { banner.userData.words = words; banner.userData.set(words); }
    st.shot([0, 0.1, 7.4], [0, -0.1, 0], 3, dt, 42);
    st.render(dt);
  }
  function event(kind) {
    if (kind === 'close') st.fx.emit(30, { x: 0, y: 0, z: 0.5 }, { colors: ['#ffd23f', '#ff5a36', '#ffffff'], speed: 1.6, up: 1.6, size: 0.08, life: 1.2, gravity: 2 });
    if (kind === 'over') for (const x of [-1.5, 0, 1.5]) st.fx.emit(40, { x, y: 2, z: 0.6 }, { colors: ['#ffd23f', '#ff5a36', '#3bb7e0', '#8be06a'], speed: 1.8, up: 2.2, size: 0.08, life: 2.4, gravity: 2 });
  }
  return { render, event, stage: st, resize: () => st.resize(), dispose() { arts.forEach((a) => a.dispose()); cast.dispose(); st.dispose(); } };
}
