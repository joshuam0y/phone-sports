// Pin the Tail on the big screen: a silly animal on a board in a party room, blindfolds, and everyone's tails.
// The picture is a square in the middle; x and y -1..1 match the core.
import { THREE, Stage, sign, text } from './baseball-kit.js';
import { painted } from './scenery.js';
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

export function createDonkeyScene(canvas, { players }) {
  const st = new Stage(canvas, { fov: 42, sky: 0x3a2f5d });
  st.light({ sky: 0xfff1dc, ground: 0x6a5a8a, ambient: 1.8, sun: 0xfff0d0, power: 1.6, from: [-4, 8, 8], area: 8 });
  const room = new THREE.Mesh(new THREE.PlaneGeometry(40, 24), new THREE.MeshLambertMaterial({ color: '#5b4a86' })); room.position.set(0, 2, -0.4); st.scene.add(room);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 20).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#c89b62' })); floor.position.y = -2.6; st.scene.add(floor);
  const flags = []; for (let i = 0; i < 14; i++) flags.push([new THREE.ConeGeometry(0.16, 0.36, 3).rotateZ(Math.PI).translate(-4.5 + i * 0.7, 2.75 - Math.sin((i / 13) * Math.PI) * 0.25, -0.2), ['#ff5a36', '#ffd23f', '#3bb7e0', '#8be06a'][i % 4]]);
  st.solid(flags, { cast: false });

  const arts = [0, 1, 2].map((k) => animalArt(k));
  const board = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), new THREE.MeshBasicMaterial({ map: arts[0] }));
  st.scene.add(board);
  let shownKind = 0;

  const pinFor = (color) => {
    const grp = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 8), new THREE.MeshLambertMaterial({ color: '#6b4a2a' })); stick.position.y = -0.2; grp.add(stick);
    grp.add(new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), new THREE.MeshLambertMaterial({ color })));
    return grp;
  };
  const placed = [];
  const labels = players.map((p) => { const s = sign(st, 1.2, 0.3, 256, (c, w, h) => { c.fillStyle = p.color; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 20); c.fill(); text(c, p.name, w / 2, h / 2, 40, '#fff', 'center', w - 24); }); s.userData.set(p.name); s.material.transparent = true; s.visible = false; return s; });

  const dark = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), new THREE.MeshBasicMaterial({ color: '#0b0820', transparent: true, opacity: 0 }));
  dark.position.z = 0.3; st.scene.add(dark);
  const banner = sign(st, 5.2, 0.8, 900, (c, w, h) => { c.fillStyle = '#fff6e0'; c.beginPath(); c.roundRect(6, 6, w - 12, h - 12, 30); c.fill(); text(c, banner.userData.words, w / 2, h / 2, 70, '#3a2f5d', 'center', w - 50); });
  banner.position.set(0, -2.45, 0.4); banner.userData.words = ''; banner.visible = false; // The shared HUD already shows these instructions along the bottom.

  let spin = 0;
  function render(f, dt) {
    const kind = f.animal ?? 0;
    if (kind !== shownKind) { shownKind = kind; board.material.map = arts[kind]; board.material.needsUpdate = true; }
    const blind = f.ph === 'spin' || f.ph === 'blind';
    dark.material.opacity += ((blind ? 0.94 : 0) - dark.material.opacity) * Math.min(1, dt * 6);
    spin = f.ph === 'spin' ? spin + dt * 5 : 0;
    board.rotation.z = f.ph === 'spin' ? Math.sin(spin) * 0.25 : board.rotation.z * 0.9;

    // Tails: earlier rounds stay on; this round's appear one by one when the lights come on. Nobody sees a pin while blindfolded.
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
    labels.forEach((s, i) => {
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
  return { render, event, stage: st, resize: () => st.resize(), dispose() { arts.forEach((a) => a.dispose()); st.dispose(); } };
}
