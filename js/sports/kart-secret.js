// The hidden lane of every kart track, as it looks: ground in the colours of the place, a tall round hedge that hides it from the road,
// and one small golden star over the point of the hedge. No board says so: you find it once, and then you know.
import { THREE, at, cyl } from './baseball-kit.js';

// hedge: two colours and the flowers or lights in it; ground: the lane itself.
const LOOKS = {
  park: { hedge: ['#3fae6a', '#56c47c'], dots: ['#ff8cc6', '#ffffff'], ground: '#ffd6c2' },
  city: { hedge: ['#4a3aa8', '#6a4bd0'], dots: ['#ff3fb4', '#29e6ff'], ground: '#4a3f96', lit: true },
  volcano: { hedge: ['#ff9d8a', '#ffb7a0'], dots: ['#fff1c9', '#39d0c8'], ground: '#ffe3b8' },
  candy: { hedge: ['#ff7fc0', '#7af0ff'], dots: ['#ffffff', '#ffe45e'], ground: '#fff0fa' },
  moon: { hedge: ['#7d8cc4', '#98a6da'], dots: ['#59dcff', '#ffffff'], ground: '#3a4c8e', lit: true },
  crater: { hedge: ['#6a4a78', '#80588e'], dots: ['#ff8ad0', '#ffb347'], ground: '#7a6484', lit: true },
  castle: { hedge: ['#3f7a72', '#4f938a'], dots: ['#c79bff', '#a8ff7a'], ground: '#77749a', lit: true },
  coaster: { hedge: ['#ff8fb4', '#fff3ea'], dots: ['#19b5b1', '#ffd23f'], ground: '#ffe3d2' },
};

/** Draws it with the building kit of the world (kart-scenery.js). */
export function buildSecret({ track, put, side, scene, glow, solid }) {
  const q = track.secret; if (!q) return;
  const L = LOOKS[track.id] ?? LOOKS.park, W = track.w, k = q.side, rim = (s) => k * (W + track.verge + track.cutRoom(track.mod(s), k * 99) - 0.3);
  // the ground of the lane, as wide as the room there is
  const pos = [], idx = [], n = Math.round(q.len / 2);
  for (let i = 0; i <= n; i++) {
    const s = q.s0 + 2 + (q.len - 4) * i / n; pos.push(...side(s, k * (W + 0.85), 0.07), ...side(s, rim(s), 0.07));
    if (i < n) { const a = i * 2; idx.push(...(k > 0 ? [a, a + 1, a + 2, a + 1, a + 3, a + 2] : [a, a + 2, a + 1, a + 1, a + 2, a + 3])); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const floor = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: L.ground })); floor.receiveShadow = true; scene.add(floor);
  // the hedge: exactly where the rules have their wall
  let i = 0;
  for (let u = q.mouth - 5; u < q.len - q.mouth + 5; u += 1.15, i++) {
    const s = q.s0 + u, wall = track.hedgeAt(s); if (!wall || wall.room < 0.98) continue; // nearer to its point a kart would go through the leaves
    const thick = Math.max(0.1, wall.room - 0.87), tall = 0.9 + 1.75 * Math.min(1, wall.room / 1.45), p = side(s, wall.at);
    put(p[0], p[2], new THREE.SphereGeometry(1, 10, 8).scale(thick + 0.12, tall * 0.62, 0.95).rotateY(-track.at(s).dir).translate(p[0], p[1] + tall * 0.5, p[2]), L.hedge[i % 2]);
    if (i % 2 === 0) for (const e of [-1, 1]) { const o = side(s, wall.at + e * (thick + 0.02), tall * (0.45 + 0.28 * ((i * 7) % 3 - 1))); put(o[0], o[2], at(new THREE.SphereGeometry(0.15, 7, 5), o[0], o[1], o[2]), L.dots[(i / 2 + (e > 0 ? 1 : 0)) % 2], L.lit ? glow : solid, false); }
  }
  // the star that gives it away
  const s = q.s0 + q.mouth, p = side(s, k * (W + 0.6)), star = new THREE.Shape();
  for (let j = 0; j < 10; j++) { const a = j * Math.PI / 5, r = j % 2 ? 0.34 : 0.75; star[j ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); }
  put(p[0], p[2], cyl(0.07, 0.07, 3, p[0], p[1] + 1.5, p[2], 6), '#fff6ec');
  put(p[0], p[2], new THREE.ExtrudeGeometry(star, { depth: 0.16, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 }).translate(0, 0, -0.08).rotateY(-track.at(s).dir).translate(p[0], p[1] + 3.6, p[2]), '#ffd23f', glow);
}

/** The big ramps: a pole with a ball on both sides and a banner between them, so everybody sees what is coming. */
export function bigRampGate({ track, scene, put, side, glow }, words) {
  for (const r of track.ramps) if (r.big) {
    const s = r.s - 1, t = track.at(s), H = 6.6, q = track.w + track.verge + 0.9;
    if (track.cutRoom(track.mod(s), q) || track.cutRoom(track.mod(s), -q)) continue; // no room for poles beside a shortcut
    for (const k of [-1, 1]) { const p = side(s, k * q); put(p[0], p[2], cyl(0.22, 0.3, H + 1, p[0], p[1] + H / 2, p[2], 10), '#fff6ec'); put(p[0], p[2], at(new THREE.SphereGeometry(0.55, 12, 9), p[0], p[1] + H + 1, p[2]), k > 0 ? '#ff6fa8' : '#19b5b1', glow); }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(q * 2, 2), new THREE.MeshBasicMaterial({ map: words(), side: THREE.DoubleSide })); m.position.set(t.x, t.y + H, t.z); m.rotation.y = -t.dir; scene.add(m);
  }
}
