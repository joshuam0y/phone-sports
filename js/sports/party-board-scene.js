// The board of Treasure Walk on the big screen: a terrace by the sea with 24 spaces round a pool, dice over the heads, the chest.
import { THREE, box, cyl, at, clamp, roundedBox, FONT } from './baseball-kit.js';
import { painted } from './scenery.js';
import { C } from './runner-stage.js';
import { SPOTS } from './party-board.js';

const TOPS = { coin: '#8fe3da', gift: '#ffd9a8', crab: '#ff9a88', spring: '#c9b2f2', wave: '#7cc4f2', magnet: '#ff9fc6' }, PIPS = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]];
/** The small picture and the words on a space. g: a canvas of 128 x 128. */
const SIGNS = {
  coin(g) { g.fillStyle = '#ffd23f'; g.strokeStyle = '#a86a10'; g.lineWidth = 6; g.beginPath(); g.arc(64, 44, 27, 0, 7); g.fill(); g.stroke(); return '+3'; },
  gift(g) { g.fillStyle = '#ff5c9e'; g.fillRect(36, 28, 56, 44); g.fillStyle = '#fffdf3'; g.fillRect(58, 28, 12, 44); g.fillRect(36, 42, 56, 10); g.strokeStyle = '#fffdf3'; g.lineWidth = 7; g.beginPath(); g.arc(53, 20, 9, 0, 7); g.arc(75, 20, 9, 0, 7); g.stroke(); return 'Gift'; },
  crab(g) { g.fillStyle = '#c2303f'; g.beginPath(); g.ellipse(64, 50, 27, 18, 0, 0, 7); g.fill(); g.strokeStyle = '#c2303f'; g.lineWidth = 7; g.lineCap = 'round'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(64 + s * 24, 42); g.lineTo(64 + s * 38, 26); g.stroke(); g.beginPath(); g.arc(64 + s * 40, 20, 8, 0, 7); g.fill(); for (const y of [56, 66]) { g.beginPath(); g.moveTo(64 + s * 22, y); g.lineTo(64 + s * 38, y + 6); g.stroke(); } g.fillStyle = '#fffdf3'; g.beginPath(); g.arc(64 + s * 9, 42, 6, 0, 7); g.fill(); g.fillStyle = '#c2303f'; } return '-3'; },
  spring(g) { g.strokeStyle = '#43306e'; g.lineWidth = 11; g.lineCap = g.lineJoin = 'round'; for (const y of [34, 58]) { g.beginPath(); g.moveTo(38, y + 14); g.lineTo(64, y - 10); g.lineTo(90, y + 14); g.stroke(); } return '3 more'; },
  wave(g) { g.strokeStyle = '#fffdf3'; g.lineWidth = 10; g.lineCap = 'round'; for (const y of [30, 54]) { g.beginPath(); for (let x = 26; x <= 102; x += 2) g.lineTo(x, y + Math.sin((x - 26) / 76 * Math.PI * 4) * 9); g.stroke(); } return '3 back'; },
  magnet(g) { g.lineWidth = 17; g.strokeStyle = '#c2303f'; g.beginPath(); g.moveTo(42, 22); g.lineTo(42, 44); g.arc(64, 44, 22, Math.PI, 0, true); g.lineTo(86, 22); g.stroke(); g.fillStyle = '#fffdf3'; g.fillRect(33, 12, 18, 14); g.fillRect(77, 12, 18, 14); return 'Take 3'; },
};

export function createBoardLook(s, r) {
  const { st, scene } = s, all = new THREE.Group(), still = []; scene.add(all);
  still.push([roundedBox(22.4, 0.8, 16, 0.2, 2).translate(0, -0.42, 0), C.SAND]);
  for (let x = -5; x <= 5; x++) for (let z = -3; z <= 3; z++) if ((x + z) % 2) still.push([box(2, 0.03, 2.2, x * 2, 0, z * 2.2), '#ffd9c2']);
  for (const e of [-1, 1]) still.push([box(0.3, 0.34, 16, e * 11.1, 0.14, 0), C.TEAL], [box(22.4, 0.34, 0.3, 0, 0.14, e * 7.9), C.CORAL]);
  for (const x of [-8, 0, 8]) for (const z of [-5, 5]) still.push([cyl(0.5, 0.6, 4, x, -2.8, z, 12), C.DEEP]);
  // the pool with a ring floating in it, chairs, two small palms
  still.push([roundedBox(11.4, 0.3, 5.4, 0.14, 2).translate(0, 0.1, 0), '#fff6ec'], [roundedBox(10.6, 0.3, 4.6, 0.14, 2).translate(0, 0.14, 0), '#3fc4d4']);
  for (let i = 0; i < 14; i++) still.push([box(0.5 + r() * 1.1, 0.02, 0.08, (r() - 0.5) * 9, 0.31, (r() - 0.5) * 3.8), '#c9fbff']);
  still.push([at(new THREE.TorusGeometry(0.75, 0.26, 10, 24), 2.6, 0.4, 0.5, Math.PI / 2), C.PINK], [at(new THREE.TorusGeometry(0.6, 0.22, 10, 24), -3.1, 0.4, -0.7, Math.PI / 2), C.GOLD]);
  for (const k of [-1, 1]) { const x = k * 6.5; still.push([cyl(0.5, 0.6, 0.4, x, 0.2, 0, 14), C.LILAC], [cyl(0.09, 0.14, 1.7, x, 1.1, 0, 7), C.LILAC]); for (let n = 0; n < 7; n++) still.push([new THREE.ConeGeometry(0.24, 1.3, 4).scale(1, 1, 0.25).translate(0, 0.65, 0).rotateX(1.95).rotateY(n / 7 * 6.28).translate(x, 1.95, 0), n % 2 ? '#2fae9e' : '#4fcab4']); }
  for (const p of SPOTS) still.push([roundedBox(1.98, 0.14, 2.3, 0.07, 2).translate(p.x, 0.03, -p.z), '#fffaf2'], [roundedBox(1.8, 0.16, 2.12, 0.07, 2).translate(p.x, 0.035, -p.z), TOPS[p.kind]]);
  st.solid(still, { parent: all });
  const mats = Object.fromEntries(Object.entries(SIGNS).map(([kind, draw]) => { const map = painted(128, 128, (g) => { g.clearRect(0, 0, 128, 128); const text = draw(g); g.font = `800 34px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#33245c'; g.fillText(text, 64, 105, 122); }), m = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); m.userData.textures = [map]; return [kind, m]; })), flat = new THREE.PlaneGeometry(1.75, 1.95).rotateX(-Math.PI / 2);
  for (const p of SPOTS) { const m = new THREE.Mesh(flat, mats[p.kind]); m.position.set(p.x, 0.125, -p.z); all.add(m); }
  // the chest
  const chest = st.solid([[roundedBox(1.25, 0.6, 0.85, 0.08, 2).translate(0, 0.32, 0), '#8f5ae0'], [at(new THREE.CylinderGeometry(0.43, 0.43, 1.25, 18, 1, false, 0, Math.PI), 0, 0.62, 0, 0, 0, Math.PI / 2), '#a878f0'], [box(0.16, 1.08, 0.92, -0.42, 0.54, 0), '#ffd23f'], [box(0.16, 1.08, 0.92, 0.42, 0.54, 0), '#ffd23f'], [box(0.26, 0.3, 0.1, 0, 0.6, 0.46), '#ffd23f']], { parent: all });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 5, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe98a', transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide })); all.add(beam);
  // dice over the heads
  const faces = PIPS.map((pips, n) => { const map = painted(96, 96, (g) => { g.clearRect(0, 0, 96, 96); g.fillStyle = '#fffdf8'; g.strokeStyle = '#43306e'; g.lineWidth = 7; g.beginPath(); g.roundRect(6, 6, 84, 84, 22); g.fill(); g.stroke(); g.fillStyle = n === 1 ? '#ff3d8b' : '#33245c'; for (const [x, y] of pips) { g.beginPath(); g.arc(48 + x * 22, 48 + y * 22, n === 1 ? 14 : 9.5, 0, 7); g.fill(); } }), m = new THREE.SpriteMaterial({ map, depthTest: false, transparent: true }); m.userData.textures = [map]; return m; });
  const dice = Array.from({ length: 8 }, (_, i) => { const d = new THREE.Sprite(faces[1]); d.renderOrder = 41; d.visible = false; d.userData.seen = 0; d.userData.pop = 0; d.userData.i = i; all.add(d); return d; });
  let home = -1, moved = 1; const from = new THREE.Vector3(), to = new THREE.Vector3();
  return {
    show(on) { all.visible = on; },
    draw(f, dt, cast) {
      const c = f.things.find((q) => q[0] === 99), live = f.ph === 'race', part = c?.[3] ?? 0, t = st.time;
      if (c) { if (c[4] !== home) { from.copy(chest.position); to.set(c[1], 0.12, -c[2]); moved = home < 0 ? 1 : 0; home = c[4]; } moved = Math.min(1, moved + dt * 1.1); chest.position.lerpVectors(from, to, moved * moved * (3 - 2 * moved)); chest.position.y = 0.12 + Math.sin(moved * Math.PI) * 4 + Math.abs(Math.sin(t * 3)) * 0.12; chest.rotation.y = Math.sin(t * 1.6) * 0.3 + (1 - moved) * 9; beam.position.set(chest.position.x, 2.5, chest.position.z); beam.material.opacity = moved < 1 ? 0 : 0.2 + Math.sin(t * 4) * 0.06; }
      for (const q of f.things) {
        if (q[0] === 99) continue; const d = dice[q[0]], m = cast[q[0]]; if (!d || !m) continue; const face = Math.round(q[1]), left = Math.round(q[2]);
        d.visible = live && Boolean(m.row) && (part < 0.5 || left > 0); if (!d.visible) { d.userData.seen = 0; continue; }
        if (face && !d.userData.seen) d.userData.pop = 1; d.userData.seen = face; d.userData.pop = Math.max(0, d.userData.pop - dt * 3);
        d.material = faces[part > 0.5 ? clamp(left, 1, 6) : face || 1 + Math.floor(t * 13 + d.userData.i * 2.3) % 6]; const k = (face ? 1.15 : 1) + d.userData.pop * 0.7; d.scale.set(k, k, 1); d.position.set(m.x, m.y + 3.75 + (face ? 0 : Math.abs(Math.sin(t * 7 + d.userData.i)) * 0.25), m.z);
      }
    },
  };
}
