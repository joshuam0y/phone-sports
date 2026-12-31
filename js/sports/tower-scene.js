// Tower climb on the big screen: the front of an old seaside hotel at sunset, floors to jump on, and the sea coming up.
import { THREE, box, cyl, at, clamp, damp, roundedBox, rng } from './baseball-kit.js';
import { painted } from './scenery.js';
import { createRunnerStage, C } from './runner-stage.js';
import { R, nth } from './race-core.js';
import { shift, TILE } from './runner-core.js';
import { ROOF } from './tower-core.js';

const GONE = 15, BUBBLES = 16, POINTS = 17;
export function createTowerScene(canvas, { g, players, racers }) {
  const s = createRunnerStage(canvas, { players, racers, sky: [[0, '#4b3f9e'], [0.3, '#8f62c4'], [0.5, '#f08bb4'], [0.68, '#ffb59d'], [1, '#ffdcb6']], meter: true, near: 40, size: 0.84 }), { st, scene, camera, cast } = s, r = rng(17), V = { x: 0, y: 0, z: 0 };
  scene.fog = new THREE.Fog(0xf0a0b8, 60, 230);
  // the front of the hotel: one painted square, over and over
  const wall = painted(512, 512, (c) => { c.fillStyle = '#e9a6bd'; c.fillRect(0, 0, 512, 512); c.fillStyle = '#f4bccb'; c.fillRect(0, 0, 512, 26); c.fillStyle = '#7fd3cd'; c.fillRect(0, 26, 512, 10); for (const x of [58, 296]) { c.fillStyle = '#fbe3da'; c.beginPath(); c.roundRect(x, 110, 158, 270, 60); c.fill(); c.fillStyle = x < 100 ? '#6a57a6' : '#ffe2a0'; c.beginPath(); c.roundRect(x + 16, 126, 126, 238, 46); c.fill(); c.fillStyle = '#fbe3da'; c.fillRect(x + 74, 126, 10, 238); c.fillRect(x + 16, 238, 126, 10); } }); wall.wrapS = wall.wrapT = THREE.RepeatWrapping; wall.repeat.set(3, (ROOF + 40) / 6);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(18, ROOF + 40), new THREE.MeshLambertMaterial({ map: wall })); front.material.userData.textures = [wall]; front.position.set(0, ROOF / 2 - 20, -3.1); scene.add(front);
  const parts = []; for (const k of [-1, 1]) { parts.push([box(1.4, ROOF + 42, 2, k * 9.2, ROOF / 2 - 19, -3), C.LILAC], [box(0.24, ROOF + 40, 0.2, k * 8.5, ROOF / 2 - 20, -1.9), C.MINT]); }
  for (let i = 0; i < 34; i++) { const k = i % 2 ? 1 : -1, w = 10 + r() * 12, h = 18 + r() * 46, x = k * (24 + r() * 60), z = -20 - r() * 60; parts.push([box(w, h, w, x, h / 2 - 6, z), [C.PEACH, '#f7a9c4', C.MINT, C.LILAC, C.SAND][i % 5]]); for (let y = 3; y < h - 8; y += 4) parts.push([box(w * 0.8, 1, 0.3, x, y, z + w / 2), i % 3 ? '#fff0b8' : '#7a64b4']); }
  st.solid(parts);
  const sun = new THREE.Mesh(new THREE.CircleGeometry(20, 48), new THREE.MeshBasicMaterial({ color: '#fff0c4', fog: false, depthWrite: false })); sun.renderOrder = -5; scene.add(sun);
  // the sea
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(260, 160).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#2f9fb4', emissive: '#2b4f94', emissiveIntensity: 0.4 })), face = new THREE.Mesh(new THREE.PlaneGeometry(40, 60), new THREE.MeshBasicMaterial({ color: '#2a93b8', transparent: true, opacity: 0.72, depthWrite: false })), foam = new THREE.Mesh(new THREE.PlaneGeometry(40, 0.28), new THREE.MeshBasicMaterial({ color: '#e8fdff' })); face.renderOrder = 20; foam.renderOrder = 21; sea.position.z = -76; scene.add(sea, face, foam);
  // the floors of this round
  let floors = null, seed = -1; const moving = [], tiles = [];
  const slab = (p) => { const { w, d, h } = p, top = { deck: p.id % 2 ? C.SAND : C.PEACH, ledge: C.MINT, ground: C.SAND, roof: C.GOLD, pad: C.PINK, tile: C.LILAC }[p.look], b = [[roundedBox(w, h, d, 0.14, 2).translate(0, -h / 2, 0), top], [box(w - 0.3, 0.2, d - 0.3, 0, -h - 0.04, 0), C.PLUM]];
    if (p.look === 'pad') b.push([cyl(0.95, 1.05, 0.18, 0, 0.03, 0, 22), '#fff0f6'], [cyl(0.6, 0.6, 0.06, 0, 0.14, 0, 22), C.CORAL]); else if (p.look !== 'tile') b.push([box(w - 0.1, 0.12, 0.1, 0, -0.12, d / 2), p.look === 'ledge' ? C.CORAL : C.TEAL]); else for (const k of [-1, 1]) b.push([box(0.09, 0.05, d * 0.7, k * w * 0.18, 0.012, 0, k * 0.3), '#8f74c9']); return b; };
  function build() {
    if (seed === g.seed) return; seed = g.seed; if (floors) { scene.remove(floors); floors.traverse((m) => m.geometry?.dispose()); } floors = new THREE.Group(); scene.add(floors); moving.length = tiles.length = 0; const still = [];
    for (const p of g.world.pieces) if (p.move || p.tile) { const m = st.solid(slab(p), { parent: floors }); m.position.set(p.x, p.y, 0); (p.tile ? tiles : moving).push({ p, m }); } else still.push(...slab(p).map(([geo, c]) => [geo.translate(p.x, p.y, 0), c]));
    for (const k of [-1, 1]) still.push([cyl(0.1, 0.12, 4, k * 5.6, ROOF + 2, 0, 8), '#fff6ec'], [at(new THREE.ConeGeometry(0.6, 1.5, 3), k * 5.6 - 0.8, ROOF + 3.4, 0, 0, 0, Math.PI / 2), C.PINK]); st.solid(still, { parent: floors });
  }
  build();
  return {
    stage: st,
    event(kind, text, who) {
      if (kind === 'go') s.flash(null, 'Climb!', C.MINT); if (kind === 'round') s.flash(null, 'Round over!'); if (who === null || !cast[who]) return;
      s.mark({ home: 'party', bubble: 'bounce' }[kind] ?? kind, who, kind === 'splash' ? sea.position.y : undefined);
      if (kind === 'splash') s.flash(who, 'Splash!', C.MINT); if (kind === 'bubble') s.flash(who, 'Bubble!', C.MINT); if (kind === 'half') s.flash(who, 'Halfway up!'); if (kind === 'home') s.flash(who, 'Top!');
    },
    render(f, dt) {
      build(); const { world } = g, water = f.water, live = f.r.filter((q) => !q[GONE]).sort((a, b) => a[R.place] - b[R.place])[0];
      for (const { p, m } of moving) { shift(p, f.t, V); m.position.x = p.x + V.x; } const down = new Map(f.tiles); world.tiles.clear(); for (const [id, t0] of down) world.tiles.set(id, t0);
      for (const { p, m } of tiles) { const t0 = down.get(p.id), age = t0 === undefined ? 99 : f.t - t0, fall = age > TILE.shake && age < TILE.back; m.visible = !fall || age < TILE.shake + 1; m.position.set(p.x + (age < TILE.shake ? Math.sin(age * 70) * 0.05 : 0), p.y - (fall ? (age - TILE.shake) ** 2 * 14 : 0), 0); }
      const y = water + Math.sin(st.time * 1.6) * 0.08; sea.position.y = y; face.position.set(0, y - 30, 3.4); foam.position.set(0, y, 3.42);
      s.draw(f, dt, {
        world, up: (m) => m.y / ROOF, sea: water / ROOF, state(m, row) { m.hidden = row[GONE] > 0.5; m.floating = row[R.out] > 0.5; m.happy = row[R.done] > 0.5 || f.ph === 'over' && row[R.place] < 1.5; },
        told: (p, m) => ({ place: f.ph === 'intro' || f.ph === 'next' ? 0 : Math.round(m.row[R.place]), info: `${Math.max(0, Math.round(Math.min(m.y, ROOF)))} m${m.row[BUBBLES] ? ` · ${m.row[BUBBLES] > 1 ? '2 bubbles' : '1 bubble'}` : ''}` }),
        look(p, m, dt2) { // everybody else keeps watching the best one who is left
          const to = m.hidden && live ? cast[live[0]] : m, aspect = camera.aspect, back = clamp(7.4 / (Math.tan(26 * Math.PI / 180) * Math.min(aspect, 1.5)), 10.5, 17), goal = Math.max(to.y + 1.6, water + 2.2); if (!p.cam || Math.abs(goal - p.cam.y) > 30) p.cam = { x: to.x, y: goal };
          p.cam.y += (goal - p.cam.y) * damp(4.5, dt2); p.cam.x += (to.x * (aspect > 1.2 ? 0.35 : 0.5) - p.cam.x) * damp(3, dt2); camera.fov = 52; camera.position.set(p.cam.x, p.cam.y + 1.1, back + 1.5); camera.lookAt(p.cam.x, p.cam.y + 0.7, 0); sun.position.set(34, p.cam.y + 4, -190);
        },
      });
      s.say(s.late, f.ph === 'race' && f.left >= 0 && f.left < 10 ? `${Math.ceil(f.left)}` : ''); s.say(s.note, g.rounds > 1 && f.ph !== 'over' && f.ph !== 'show' ? `Round ${f.round} of ${g.rounds}` : '');
      s.board(`After round ${f.round} of ${g.rounds}`, f.ph === 'show' && f.t > 1.4 ? [...f.r].sort((a, b) => b[POINTS] - a[POINTS] || a[R.place] - b[R.place]).map((q) => { const a = racers[q[0]]; return [`${a.name}`, `${q[POINTS]} ${q[POINTS] === 1 ? 'point' : 'points'}`, a.color, a.who >= 0]; }) : null);
    },
    resize: () => s.resize(), dispose() { wall.dispose(); s.dispose(); }, nth,
  };
}
