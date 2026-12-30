// A sunny park: rings that hang from balloons, or a short disc golf course with trees and a pond. Draws the frames of frisbee-core.js.
import { THREE, Stage, Trail, text, pose, flip, at, box, cyl, clamp, lerp, smooth, rng, FONT } from './baseball-kit.js';
import { flyAt, HOLES, RINGS, RING_Y, ROWS } from './frisbee-core.js';
import { createCast, fromBody, merged, painted, paintSky, withMap } from './scenery.js';

const GOLD = '#ffc91f', KIND = ['#2f8fe8', '#ff5a36', GOLD], DOTS = 16, INK = '#1d2b3a';
const ball = (r, x, y, z, d = 1) => at(new THREE.IcosahedronGeometry(r, d), x, y, z);

function leafy(parts, x, z, r, h, tone = 0) { // a round tree; r is how wide it is
  const c = [['#3f9d4a', '#57b857', '#78cf62'], ['#2f8a52', '#49a862', '#6cc27a'], ['#6fae3a', '#8cc74a', '#a9d95e']][tone % 3];
  parts.push([at(new THREE.CylinderGeometry(r * 0.15, r * 0.24, h * 0.6, 8), x, h * 0.3, z), '#8a5a34']);
  for (const [a, b, d, q, k] of [[0, 0.68, 0, 0.82, 1], [-0.5, 0.54, 0.25, 0.56, 0], [0.5, 0.56, 0.2, 0.58, 1], [0.1, 0.52, -0.5, 0.56, 0], [0.1, 0.9, 0.05, 0.55, 2]]) parts.push([ball(r * q, x + a * r, h * b, z + d * r), c[k]]);
}
function pine(parts, x, z, r, h) { parts.push([cyl(r * 0.14, r * 0.18, h * 0.3, x, h * 0.14, z, 8), '#7a4e2e']); for (let i = 0; i < 4; i++) parts.push([at(new THREE.ConeGeometry(r * (1 - i * 0.2), h * 0.36, 10), x, h * (0.3 + i * 0.19), z), ['#1f7a4a', '#2a8f56', '#37a263', '#4cb873'][i]]); }

export function createFrisbeeScene(canvas, { players, mode }) {
  const st = new Stage(canvas, { fov: 44, far: 260 }), { scene } = st, course = mode === 'course';
  const sky = paintSky(st, [[0, '#4db4f2'], [0.42, '#a9e0fb'], [0.56, '#eaf8ff'], [1, '#d8f0c8']]);
  st.light({ sky: 0xf4fbff, ground: 0x9fce74, ambient: 2.2, sun: 0xfff0cc, power: 2.6, from: [-14, 26, 12], area: 17, map: 2048 });
  const r = rng(21);

  // ---- lawn with mown stripes, hills, a ring of trees
  const lawn = painted(256, 256, (g) => { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#7fd05a' : '#72c450'; g.fillRect(0, i * 64, 256, 64); } });
  lawn.wrapS = lawn.wrapT = THREE.RepeatWrapping; lawn.repeat.set(16, 16);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(320, 320).rotateX(-Math.PI / 2), withMap(new THREE.MeshLambertMaterial(), lawn)); ground.position.z = -60; ground.receiveShadow = true; ground.renderOrder = -60; /* under the painted lines */ scene.add(ground);
  const far = [], woods = [], bits = [], clouds = [];
  for (const [x, z, q, c] of [[-70, -150, 46, '#8fd07a'], [10, -165, 60, '#9fd98a'], [80, -150, 50, '#86c978'], [-125, -110, 45, '#93d382'], [130, -110, 45, '#93d382']]) far.push([new THREE.SphereGeometry(q, 24, 12).scale(1.5, 0.42, 1).translate(x, -4, z), c]);
  for (let i = 0; i < 46; i++) { const s = i % 2 ? 1 : -1, z = 4 - i * 2.5 - r() * 2, x = s * ((course ? 35 : 14.5) + r() * 10), k = 2 + r() * 1.4; if (r() < 0.3) pine(woods, x, z, k * 0.8, k * 3.2); else leafy(woods, x, z, k, k * 2.4, i); }
  for (let i = 0; i < 22; i++) leafy(woods, -44 + i * 4.2 + r() * 2, (course ? -104 : -46) - r() * 10, 3 + r() * 1.6, 8 + r() * 3, i);
  for (let i = 0; i < 120; i++) bits.push([box(0.2, 0.12, 0.2, (r() - 0.5) * (course ? 46 : 26), 0.08, 3 - r() * (course ? 95 : 36)), ['#ffffff', '#ffe14a', '#ff9ac2'][i % 3]]); // daisies
  for (const [x, y, z, q] of [[-46, 44, -150, 7], [24, 52, -160, 9], [74, 40, -140, 6]]) for (let i = 0; i < 4; i++) clouds.push([ball(q * (1 - Math.abs(i - 1.4) * 0.22), x + i * q * 0.9, y, z, 2), '#ffffff']);
  st.solid(far, { cast: false, receive: false, flat: false }); st.solid(woods, { cast: false }); st.solid(bits, { cast: false });
  st.solid(clouds, { cast: false, receive: false, flat: false, material: new THREE.MeshBasicMaterial({ vertexColors: true }) });

  // ---- the ring party: a line to throw from, bunting, rings on balloons
  const rings = [], tags = []; let hoops = [];
  if (!course) {
    st.decal(new THREE.PlaneGeometry(16, 0.22).rotateX(-Math.PI / 2).translate(0, 0, -0.9), '#ffffff', 2);
    ROWS.forEach(({ z, wide }, i) => st.decal(new THREE.PlaneGeometry(wide * 2 + 2.4, 0.16).rotateX(-Math.PI / 2).translate(0, 0, -z), KIND[i], 2));
    const flags = []; for (const s of [-1, 1]) { for (const z of [-0.5, -12, -24]) flags.push([cyl(0.09, 0.11, 4.6, s * 10.6, 2.3, z, 8), '#fffdf3'], [ball(0.2, s * 10.6, 4.7, z), GOLD]); for (let i = 0; i < 28; i++) { const u = i / 27, sag = Math.sin((u * 2 % 1) * Math.PI) * 0.7; flags.push([new THREE.ConeGeometry(0.3, 0.6, 3).scale(1, 1, 0.15).rotateY(Math.PI / 2).rotateX(Math.PI).translate(s * 10.6, 4.3 - sag, -0.5 - u * 23.5), ['#ff5a36', GOLD, '#2f8fe8', '#ffffff', '#ff8fb8'][i % 5]]); } }
    st.solid(flags, { cast: false });
    const shiny = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#333333' }), glass = new THREE.CircleGeometry(1, 36), sheet = new THREE.PlaneGeometry(1.05, 1.05);
    hoops = KIND.map((c, k) => merged([[new THREE.TorusGeometry(RINGS[k].r, 0.13, 10, 40), c], [new THREE.TorusGeometry(RINGS[k].r - 0.13, 0.05, 6, 40), '#ffffff'], [at(new THREE.SphereGeometry(0.62, 18, 14).scale(1, 1.12, 1), 0, RINGS[k].r + 1.05, 0), c], [at(new THREE.ConeGeometry(0.11, 0.16, 8), 0, RINGS[k].r + 0.32, 0), c]]));
    for (const { points } of RINGS) tags.push(painted(128, 128, (g) => { text(g, String(points), 64, 67, 84, '#ffffff'); }));
    for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(hoops[0], shiny), face = new THREE.Mesh(sheet, new THREE.MeshBasicMaterial({ transparent: true, map: tags[0], depthWrite: false })), pane = new THREE.Mesh(glass, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide })); m.castShadow = true; m.add(face, pane); m.visible = false; scene.add(m); rings.push({ m, face, pane }); }
  }

  // ---- the course: one group for each hole, only one is seen
  const holes = [], basket = new THREE.Group(), sock = new THREE.Group(), cone = new THREE.Group(); let flag, beam;
  if (course) {
    for (const h of HOLES) {
      const group = new THREE.Group(), parts = []; scene.add(group); group.visible = false; holes.push(group); const [bx, bz] = h.basket, d = Math.hypot(bx, bz), flat = (geo) => geo.rotateX(-Math.PI / 2);
      st.decal(flat(new THREE.PlaneGeometry(11, d + 8)).rotateY(-Math.atan2(bx, bz)).translate(bx / 2, 0, -bz / 2), '#93e070', 1, group);
      st.decal(flat(new THREE.CircleGeometry(6, 40)).translate(bx, 0, -bz), '#a9ee84', 2, group); st.decal(flat(new THREE.RingGeometry(5.75, 6, 48)).translate(bx, 0, -bz), '#ffffff', 3, group);
      st.decal(flat(new THREE.PlaneGeometry(12, 2.6)), '#c9a06a', 2, group);
      if (h.pond) { const [x, z, a, b] = h.pond; [[1.08, '#f0dfa6'], [1, '#3aa7e0'], [0.86, '#55bdf0']].forEach(([k, c], i) => st.decal(flat(new THREE.CircleGeometry(1, 48)).scale(a * k, 1, b * k).translate(x, 0, -z), c, 3 + i, group));
        for (const [u, v] of [[-0.4, 0.3], [0.35, -0.4], [0.5, 0.35], [-0.2, -0.55]]) parts.push([cyl(0.8, 0.8, 0.05, x + u * a, 0.06, -z + v * b, 9), '#4bb35a'], [ball(0.22, x + u * a + 0.2, 0.2, -z + v * b), '#ff9ac2']);
        for (const u of [0, 1, 2]) { const px = x + 2 - u * 1.5, pz = -z + 1 + u * 0.6; parts.push([at(new THREE.SphereGeometry(0.5 - u * 0.1, 10, 8).scale(1.3, 0.7, 0.9), px, 0.3, pz), GOLD], [ball(0.3 - u * 0.05, px + 0.45, 0.75, pz), GOLD], [at(new THREE.ConeGeometry(0.1, 0.26, 6).rotateZ(-Math.PI / 2), px + 0.8, 0.72, pz), '#ff7a2a']); } }
      h.trees.forEach(([x, z, k], i) => { if (k > 2.4) leafy(parts, x, -z, k * 1.08, 8.5, 2); else pine(parts, x, -z, k * 1.15, 8.5 - i); });
      if (parts.length) st.solid(parts, { parent: group });
    }
    const metal = [[cyl(0.1, 0.12, 3.1, 0, 1.55, 0, 12), '#5d6b7a'], [cyl(1.05, 0.8, 0.42, 0, 1.15, 0, 26), '#ff5a36'], [cyl(0.95, 0.95, 0.06, 0, 1.37, 0, 26), '#b83a1c'], [cyl(0.98, 0.98, 0.36, 0, 2.85, 0, 26), GOLD], [cyl(0.05, 0.05, 2.3, 0, 4.1, 0, 8), '#ffffff']];
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; for (let j = 0; j < 6; j++) { const u = j / 5, q = lerp(0.86, 0.22, Math.sin(u * Math.PI * 0.5)); metal.push([box(0.06, 0.24, 0.06, Math.cos(a) * q, 2.62 - u * 1.15, Math.sin(a) * q), '#eef3f7']); } }
    scene.add(basket, sock); st.solid(metal, { parent: basket });
    flag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.85).translate(0.75, 0, 0), new THREE.MeshLambertMaterial({ color: '#ff3d6e', side: THREE.DoubleSide, emissive: '#551020' })); flag.position.y = 4.75;
    beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 26, 24, 1, true).translate(0, 16, 0), new THREE.MeshBasicMaterial({ color: '#fff3a0', transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide })); basket.add(flag, beam);
    st.solid([[cyl(0.07, 0.09, 4.4, 0, 2.2, 0, 8), '#ffffff']], { parent: sock }); cone.position.y = 4.3; sock.add(cone);
    st.solid([0, 1, 2, 3].map((i) => [at(new THREE.CylinderGeometry(0.36 - i * 0.07, 0.42 - i * 0.07, 0.62, 14, 1, true).rotateZ(-Math.PI / 2), 0.35 + i * 0.6, 0, 0), i % 2 ? '#ffffff' : '#ff5a36']), { parent: cone, material: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }) });
  }

  // ---- discs, the dotted lines, names, points that pop up
  const discs = players.map((p) => { const m = st.solid([[new THREE.LatheGeometry([[0, 0.075], [0.2, 0.075], [0.29, 0.04], [0.31, 0], [0.27, -0.01], [0.25, 0.03], [0, 0.045]].map(([a, b]) => new THREE.Vector2(a, b)).reverse(), 30), p.color], [at(new THREE.TorusGeometry(0.19, 0.022, 6, 28).rotateX(Math.PI / 2), 0, 0.075, 0), '#ffffff'], [box(0.1, 0.02, 0.26, 0.12, 0.08, 0), '#ffffff']], { flat: false }); m.receiveShadow = false; m.visible = false; return { m, trail: new Trail(st, p.color, 22), spin: 0 }; });
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), DOTS * players.length); dots.frustumCulled = false; scene.add(dots);
  const o = new THREE.Object3D(), paint = players.map((p) => new THREE.Color(p.color).lerp(new THREE.Color('#ffffff'), 0.1)); dots.setColorAt(0, paint[0]);
  const plates = players.length < 2 ? [] : players.map((p) => { const tex = painted(384, 96, (g) => { g.font = `800 58px ${FONT}`; const wide = Math.min(372, g.measureText(p.name).width + 50); g.fillStyle = p.color; g.beginPath(); g.roundRect(192 - wide / 2, 8, wide, 80, 40); g.fill(); text(g, p.name, 192, 51, 58, '#ffffff', 'center', 330); }), m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.375), withMap(new THREE.MeshBasicMaterial({ transparent: true, depthTest: false }), tex)); m.renderOrder = 40; scene.add(m); return m; });
  const pops = Array.from({ length: 8 }, () => { const tex = painted(256, 128, () => {}), m = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.4), withMap(new THREE.MeshBasicMaterial({ transparent: true, depthTest: false }), tex)); m.visible = false; m.renderOrder = 45; scene.add(m); return { m, tex, t: 9 }; });
  function pop(words, x, y, z, color) {
    const q = pops.reduce((a, b) => (b.t > a.t ? b : a)), g = q.tex.image.getContext('2d'); g.clearRect(0, 0, 256, 128); g.font = `900 96px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 16; g.lineJoin = 'round'; g.strokeStyle = INK; g.strokeText(words, 128, 66, 230); g.fillStyle = color; g.fillText(words, 128, 66, 230); q.tex.needsUpdate = true; q.t = 0; q.m.position.set(x, y, z);
  }

  const cast = createCast(st, players), v = new THREE.Vector3(), hand = new THREE.Vector3(), q = {}, thrownAt = players.map(() => -9), was = players.map(() => 0); let first = true, last = '', stage = -1;
  function render(f, dt) {
    const t = st.time, enter = f.ph !== last || f.stage !== stage; last = f.ph; stage = f.stage; const hole = HOLES[f.stage] ?? HOLES[0], over = f.ph === 'over', podium = course ? -hole.basket[1] + 5 : -5;
    if (course) {
      holes.forEach((h, i) => { h.visible = i === f.stage; }); basket.position.set(hole.basket[0], 0, -hole.basket[1]);
      flag.rotation.y = (f.wind < -0.05 ? Math.PI : 0) + Math.sin(t * 3) * 0.2; flag.scale.x = 0.55 + Math.min(1, Math.abs(f.wind)) * 0.5; beam.material.opacity = 0.2 + Math.sin(t * 2.4) * 0.07;
      sock.position.set(-6.5, 0, -7); cone.rotation.set(0, f.wind < 0 ? Math.PI : 0, -(1 - Math.min(1, Math.abs(f.wind) * 1.2)) * 1.25 + Math.sin(t * 5) * 0.05);
    }
    for (const n of rings) n.m.visible = false;
    if (!course && !over) f.rings.forEach(([id, kind, x, z, size, grown], j) => {
      const n = rings[j]; if (!n) return; const k = clamp(Math.round(kind), 0, 2); n.m.visible = true; n.m.geometry = hoops[k]; n.face.material.map = tags[k]; n.face.position.set(0, size + 1.08, 0.72); n.pane.scale.setScalar(size - 0.1); n.pane.material.color.set(KIND[k]);
      let aimed = false; if (f.ph === 'play') for (const [i, bank, ready] of f.aims) { const l = f.lies[i]; if (ready < 0.5 || !l) continue; flyAt({ x: l[1], z: l[2], face: l[3], range: l[4] }, bank, 0, z / (Math.cos(l[3]) * l[4]), q); if (Math.abs(q.x - x) < size) aimed = true; } // somebody's line goes through it: it lights up
      n.pane.material.opacity = aimed ? 0.5 : 0.16; n.m.position.set(x, RING_Y + Math.sin(t * 1.6 + id) * 0.08, -z); n.m.scale.setScalar(Math.max(0.01, grown) * (aimed ? 1.05 : 1)); n.m.rotation.z = Math.sin(t * 1.2 + id) * 0.04;
    });
    let dotted = 0; const best = course ? Math.min(...f.score) : Math.max(...f.score);
    cast.list.forEach((c, i) => {
      cast.keep(i); const lie = f.lies[i], a = f.aims.find((k) => k[0] === i) ?? [i, 0, 0, 0], fly = f.discs.find((d) => d[0] === i), lefty = f.lefty[i], m = lefty ? -1 : 1, state = Math.round(a[3]), done = course && f.holed[i];
      if (state === 2 && was[i] !== 2) thrownAt[i] = t; was[i] = state;
      if (over) { c.group.position.set((i - (players.length - 1) / 2) * 1.25, 0, podium); c.group.rotation.y = 0; c.animate(f.score[i] === best ? 'cheer' : 'idle', t + i * 0.2, dt); }
      else if (done) { const k = players.slice(0, i).filter((_, j) => f.holed[j]).length, w = 0.9 + k * 0.4; c.group.position.set(hole.basket[0] + Math.sin(w) * 3.6 * (k % 2 ? -1 : 1), 0, -hole.basket[1] - Math.cos(w) * 2.4); c.group.rotation.y = 0; c.animate(f.ph === 'play' ? 'idle' : 'cheer', t + i, dt); }
      else {
        c.group.position.set(lie[1], 0, -lie[2] + 0.35); c.group.rotation.y = Math.PI - lie[3] + 0.45 * m;
        const u = smooth(0, 0.2, t - thrownAt[i]) * (1 - smooth(0.7, 1.2, t - thrownAt[i])), sway = Math.sin(t * 2 + i) * 0.03;
        const body = { right: [lerp(0.16, -0.72, u), lerp(1.0, 1.24, u) + sway, lerp(0.46, 0.34, u)], left: [0.42, 0.86, lerp(0.1, -0.2, u)], lean: 0.14, turn: lerp(0.5, -0.6, u), tip: a[1] * m * 0.12, legs: [[lerp(0.05, 0.28, u), -0.12], [lerp(0.1, -0.28, u), 0.12]], head: [-0.05, lerp(-0.7, 0.1, u)] };
        pose(c, lefty ? flip(body) : body); fromBody(c, body.right[0] * m, body.right[1] + 0.08, body.right[2] + 0.16, hand);
      }
      const plate = plates[i]; if (plate) { const d = st.camera.position.distanceTo(c.group.position); plate.position.set(c.group.position.x, 2.25 + d * 0.012, c.group.position.z); plate.quaternion.copy(st.camera.quaternion); plate.scale.setScalar(clamp(d / 11, 0.75, 3)); }
      const disc = discs[i]; disc.m.visible = !over && (fly ? !done || f.ph === 'rest' || f.ph === 'play' : !done && t - thrownAt[i] > 0.6);
      if (fly && disc.m.visible) { const moving = fly[5] > 0.5, up = moving ? -fly[4] * 0.6 : 0; v.set(fly[1], fly[2], -fly[3]); disc.spin += moving ? dt * 24 * m : 0; disc.m.position.copy(v); disc.m.rotation.set(up * Math.sin(disc.spin), disc.spin, up * Math.cos(disc.spin)); disc.m.scale.setScalar(clamp(st.camera.position.distanceTo(v) / 12, 1.25, 3.4)); if (moving) disc.trail.push(v, 0.16 * disc.m.scale.x); else disc.trail.clear(); }
      else { disc.trail.clear(); disc.m.position.copy(hand); disc.m.rotation.set(0, 0, -a[1] * 0.6); disc.m.scale.setScalar(1.15); }
      if (a[2] >= 0.5 && f.ph === 'play') { // the line it will take
        const from = { x: lie[1], z: lie[2], face: lie[3], range: lie[4] }, show = course && lie[4] > 30 ? 0.72 : course ? 1 : 0.9;
        for (let k = 1; k <= DOTS; k++) { const s = (k - 0.5 + (t * 1.6) % 1) / DOTS * show; flyAt(from, a[1], 0, s, q); o.position.set(q.x, q.y, -q.z); o.scale.setScalar(Math.max(0.1, st.camera.position.distanceTo(o.position) * 0.0105) * (1 - 0.35 * s)); o.updateMatrix(); dots.setMatrixAt(dotted, o.matrix); dots.setColorAt(dotted++, paint[i]); }
      }
    });
    dots.count = dotted; dots.visible = dotted > 0; if (dotted) { dots.instanceMatrix.needsUpdate = true; dots.instanceColor.needsUpdate = true; }
    for (const p of pops) { p.t += dt; p.m.visible = p.t < 1.1; if (p.m.visible) { p.m.position.y += dt * 1.3; p.m.quaternion.copy(st.camera.quaternion); p.m.scale.setScalar(smooth(0, 0.14, p.t) * 1.15); p.m.material.opacity = 1 - smooth(0.7, 1.1, p.t); } }

    if (over) { st.shot([Math.sin(t * 0.3) * 0.8, 2.2, podium + 5.4 + players.length * 0.5], [0, 1.3, podium], enter ? 0 : 2, dt, 44); st.shadowAt(0, podium); }
    else if (!course) { st.shot([0, 4.5, 8.2 + players.length * 0.2], [0, 1.9, -9], first ? 0 : 3, dt, 44); st.shadowAt(0, -9); }
    else {
      const [bx, bz] = hole.basket, on = f.lies.filter((l) => !f.holed[l[0]]), use = on.length ? on : f.lies, gap = (l) => Math.hypot(bx - l[1], bz - l[2]); let back = use[0]; for (const l of use) if (gap(l) > gap(back)) back = l;
      const mid = use.reduce((s, l) => s + l[1], 0) / use.length, sx = (mid + back[1]) / 2, dx = bx - sx, dz = bz - back[2], d = Math.max(1, Math.hypot(dx, dz)), ux = dx / d, uz = dz / d, wide = Math.max(...use.map((l) => Math.abs((l[1] - sx) * uz - (l[2] - back[2]) * ux)));
      const off = 9.4 + Math.min(9, wide * 0.8), left = f.aims.some((a) => a[2] >= 0.5), n = f.discs.length;
      if (f.ph === 'intro' && f.t < 2) { const u = smooth(0, 2, f.t); st.shot([lerp(bx + 5, bx + 2, u), 5.5, -bz + lerp(8, 12, u)], [bx, 1.8, -bz], enter ? 0 : 3, dt, 44); } // first a look at the basket
      else if (n && !left && (f.ph === 'play' || f.ph === 'rest')) { const fx = f.discs.reduce((s, k) => s + k[1], 0) / n, fz = f.discs.reduce((s, k) => s + k[3], 0) / n, near = Math.hypot(bx - fx, bz - fz) * 0.35 + 9; st.shot([lerp(sx, fx, 0.7), 4.6, -(fz - near)], [lerp(fx, bx, 0.5), 1.6, -lerp(fz, bz, 0.5) - 1], 2.2, dt, 44); }
      else st.shot([sx - ux * off, 4.2 + off * 0.12, -back[2] + uz * off], [sx + ux * Math.min(26, d), 0.4, -back[2] - uz * Math.min(26, d)], first ? 0 : 3, dt, 44);
      st.shadowAt((st.look.x + st.eye.x) / 2, (st.look.z + st.eye.z) / 2);
    }
    first = false; st.render(dt);
  }
  function event(kind, words, who, f) {
    const i = players.findIndex((p) => p.id === who), d = f?.discs?.find((k) => k[0] === i), color = players[i]?.color ?? GOLD, p = d ? { x: d[1], y: d[2], z: -d[3] } : null;
    if (kind === 'ring') { const rich = Number(words) >= 50; pop(words, p?.x ?? 0, 3, p?.z ?? -20, rich ? '#ffe14a' : '#ffffff'); if (p) st.fx.emit(rich ? 40 : 22, p, { colors: [color, '#ffffff', GOLD], speed: 3, up: 3, size: 0.17, life: 0.9, gravity: 6 }); }
    if (kind === 'in' || kind === 'ace') { const b = basket.position, ace = kind === 'ace'; st.fx.emit(ace ? 80 : 36, { x: b.x, y: 2, z: b.z }, { colors: [color, GOLD, '#ffffff'], speed: 3, up: 6, size: 0.2, life: 1.4, gravity: 7 }); st.fx.ring({ x: b.x, y: 0.1, z: b.z }, ace ? 6 : 3.5, GOLD, 0.9); if (ace) st.shake = 0.4; }
    if (kind === 'tree' && p) st.fx.emit(30, { x: p.x, y: 2.5, z: p.z }, { colors: ['#57b857', '#78cf62', '#3f9d4a'], speed: 2, up: 2, size: 0.2, life: 1.2, gravity: 4 });
    if (kind === 'splash' && f?.splash) { const s = { x: f.splash[0], y: 0.1, z: -f.splash[1] }; st.fx.emit(45, s, { colors: ['#ffffff', '#bfe9ff', '#55bdf0'], speed: 2.6, up: 6, size: 0.22, life: 1, gravity: 11 }); st.fx.ring(s, 4, '#ffffff', 0.9); }
    if (kind === 'land' && p) st.fx.emit(8, p, { colors: ['#93e070', '#5cb548'], speed: 1.2, up: 1.5, size: 0.12, life: 0.5, gravity: 7 });
    if (kind === 'over') for (const x of [-3, 0, 3]) st.fx.emit(45, { x, y: 4.6, z: course ? -(HOLES[f?.stage]?.basket[1] ?? 60) + 5 : -5 }, { colors: [GOLD, '#ff5a36', '#2f8fe8', '#ffffff'], speed: 2, up: 2.5, size: 0.14, life: 2.8, gravity: 2, drag: 1.2, flat: 0.25, delay: 0.7 });
  }
  return { render, event, stage: st, resize: () => st.resize(), dispose() { cast.dispose(); hoops.forEach((g) => g.dispose()); tags.forEach((m) => m.dispose()); sky(); st.dispose(); } };
}
