// The three point contest: five racks on the arc, everybody at their own. Draws the plain frames made by basketball-core.js.
import { THREE, Trail, pose, flip, runPose, at, box, clamp, lerp, smooth, text } from './baseball-kit.js';
import { BEAT, FAR, FEEL, RIM, STAND, STOPS, TIPS, flight } from './basketball-core.js';
import { CORAL, GOLD, NAVY, createCourt, createTags } from './basketball-court.js';
import { createCast, fromBody, painted } from './scenery.js';

const RAD = Math.PI / 180, UP = new THREE.Vector3(0, 1, 0);

export function createBasketballScene(canvas, { players, heats = 1, place = 0 }) {
  const court = createCourt(canvas, { board: players.map((p) => [p.name, 0, p.color]), place }), { st, crowd, put } = court, { scene } = st;
  const trails = players.map((p) => new Trail(st, p.color, 18));

  // ---- five racks and two stands for the far balls, all in one mesh
  const parts = [], racks = STOPS.map(({ a, rack }) => {
    const s = Math.sin(a * RAD), c = Math.cos(a * RAD), r = rack < 0 ? FAR : STAND, side = rack < 0 ? 0.7 : 1.05, turn = a * RAD, x = s * r + c * side, z = c * r - s * side;
    const add = (geo, color) => parts.push([geo.rotateY(turn).translate(x, 0, z), color]);
    if (rack < 0) { add(at(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 8), 0, 0.35, 0), NAVY); add(at(new THREE.CylinderGeometry(0.2, 0.24, 0.06, 16), 0, 0.03, 0), '#35c46a'); add(at(new THREE.TorusGeometry(0.1, 0.02, 6, 16).rotateX(Math.PI / 2), 0, 0.71, 0), '#35c46a'); return { x, z, turn, rack }; }
    // It stands along the way to the hoop, so that every ball of it is seen.
    add(box(0.34, 0.05, 1.5, 0, 0.62, 0), NAVY); for (const e of [-0.17, 0.17]) add(box(0.05, 0.05, 1.5, e, 0.72, 0), NAVY); for (const e of [-0.7, 0.7]) add(box(0.36, 0.74, 0.06, 0, 0.37, e), CORAL);
    return { x, z, turn, rack };
  });
  st.solid(parts);
  // A money rack glows in the colour of whoever picked it, with the name on a small flag while everybody picks.
  const marks = players.map((p) => { const m = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.12, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.85, depthWrite: false })); m.renderOrder = 2; scene.add(m); return m; });

  // ---- people, and what each of them needs to see: the closing ring and the strength of the last flick
  const cast = createCast(st, players), tags = createTags(st, players), v = new THREE.Vector3();
  const plain = (color, o = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthTest: false });
  const ui = players.map((p) => {
    const g = new THREE.Group(), aim = new THREE.Mesh(new THREE.RingGeometry(0.17, 0.205, 40), plain('#ffffff')), close = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 48), plain(p.color)), dot = new THREE.Mesh(new THREE.CircleGeometry(0.17, 32), plain('#5fe36a', 0));
    const bar = new THREE.Group(), slab = (w, h, c, z, y = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), plain(c)); m.position.set(0, y, z); m.renderOrder = 60 + z * 1000; bar.add(m); return m; };
    slab(0.23, 1.06, '#1c1530', 0); slab(0.17, 1, '#6b5a92', 0.001); const good = slab(0.17, FEEL.slack * 2 / 1.1, '#5fe36a', 0.002), mark = slab(0.33, 0.06, '#ffffff', 0.003);
    bar.position.set(-0.7, -0.75, 0); const word = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.34), plain('#ffffff')); word.position.set(0, 0.75, 0); word.renderOrder = 70; for (const m of [dot, aim, close]) m.renderOrder = 60; g.add(word, dot, aim, close, bar); scene.add(g);
    return { g, aim, close, dot, bar, good, mark, word, age: 9, seen: '' };
  });
  const words = ['Great!', ...TIPS.slice(1).map((s) => s.split(':')[0])].map((s, i) => painted(400, 80, (g) => { g.fillStyle = i ? '#1c1530e0' : '#2f9a4ef0'; g.beginPath(); g.roundRect(4, 4, 392, 72, 36); g.fill(); text(g, s, 200, 42, 46, '#fffdf3', 'center', 360); }));
  const plus = ['+1', '+2', '+3'].map((s, i) => { const map = painted(160, 96, (g) => { g.lineWidth = 12; g.lineJoin = 'round'; g.strokeStyle = '#1c1530'; g.font = '800 80px "Arial Rounded MT Bold",system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeText(s, 80, 50); g.fillStyle = ['#fffdf3', GOLD, '#7dff9f'][i]; g.fillText(s, 80, 50); }); return map; });
  const pops = Array.from({ length: 8 }, () => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true, fog: false })); m.visible = false; m.renderOrder = 72; m.age = 9; scene.add(m); return m; }); let popped = 0;
  // A dotted line shows the way to the hoop, and lights up when it is time.
  const DOTS = 9, dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, fog: false }), DOTS * players.length), tint = new THREE.Color(), spot = new THREE.Object3D();
  dots.frustumCulled = false; for (let i = 0; i < DOTS * players.length; i++) dots.setColorAt(i, tint.set('#ffffff')); scene.add(dots);
  const ways = players.map(() => ({ key: '', path: [] }));

  let last = '', shown = false, hot = -9;
  function render(f, dt) {
    const t = st.time, enter = f.ph !== last, together = f.p.filter((q) => q[9] >= 0).length, best = Math.max(...f.score); last = f.ph; let dotted = 0;
    court.dress(f.court); court.begin(dt);
    f.p.forEach(([i, x, z, state, age, look, streak, beat, high, stop]) => {
      const c = players[i] && cast.keep(i); if (!c) return;
      const u = ui[i], active = f.ph === 'play' && stop >= 0, face = Math.atan2(-x, -z), lefty = f.lefty[i], put2 = (p) => pose(c, lefty ? flip(p) : p);
      c.group.position.set(x, high, z); let hands = null;
      if (f.ph === 'over') { c.group.rotation.y = 0; c.animate(f.score[i] === best ? 'cheer' : 'idle', t, dt); }
      else if (state === 0) { c.group.rotation.y = Math.atan2(c.group.position.x - (c.px ?? x), c.group.position.z - (c.pz ?? z) - 1e-4); runPose(c, t, 1.1); }
      else if (stop < 0) { c.group.rotation.y = f.ph === 'pick' ? 0 : face; c.animate(streak >= 3 ? 'cheer' : 'idle', t, dt); }
      else {
        c.group.rotation.y = face;
        if (state === 3) { // up, wrist over, and down again
          const up = smooth(0, 0.12, age), down = smooth(0.35, 0.6, age), y = lerp(lerp(1.35, 1.98, up), 1.1, down);
          put2({ right: [-0.16, y, lerp(0.35, 0.42, up)], left: [0.18, y - 0.12, lerp(0.35, 0.3, up)], lift: high ? 0 : Math.sin(clamp(age / 0.5, 0, 1) * Math.PI) * 0.28, head: [-0.3 * up * (1 - down), 0], legs: [[0.05, -0.05], [-0.05, 0.05]] });
        } else {
          const got = state === 2 ? smooth(0, 0.3, age) : 0, y = lerp(1.0, 1.32, got) + high * 0.9;
          hands = [0, y + 0.03, 0.44]; put2({ right: [-0.15, y, 0.4], left: [0.15, y, 0.4], lean: 0.08, drop: high ? 0 : 0.06, legs: [[0.25, -0.08], [0.1, 0.08]], head: [-0.2, 0] });
        }
      }
      c.px = x; c.pz = z;
      if (hands && f.ph !== 'over' && state !== 3) { fromBody(c, ...hands, v); put(v.x, v.y, v.z, look, 0.3); }
      tags.set(i, x, 2.12 * c.size + high + 0.16 + (players.length > 3 && f.ph === 'pick' && i % 2 ? 0.32 : 0), z);
      // The ring closes on the white circle at the top of the jump; flick when they meet.
      const on = active && state !== 0; u.g.visible = on;
      if (on) {
        u.g.position.set(x, 2.75 + high, z).addScaledVector(v.set(-x, 0, -z).normalize(), 0.4); u.g.quaternion.copy(st.camera.quaternion);
        const far = clamp(beat / BEAT, 0, 1), ripe = state === 2 && Math.abs(beat) < 0.42;
        const near = beat < BEAT; u.aim.visible = u.close.visible = state === 2 && near; u.close.scale.setScalar(lerp(0.2, 0.75, far)); u.close.material.opacity = lerp(1, 0.25, far);
        u.dot.material.opacity = ripe ? 0.75 : 0; u.aim.scale.setScalar(ripe ? 1.12 : 1);
        if (state === 2) {
          const key = `${x.toFixed(1)},${z.toFixed(1)}`, w = ways[i]; if (w.key !== key) { w.key = key; const k = flight([0, 2.35, Math.hypot(x, z)], {}); w.path = k.path.slice(0, Math.max(2, Math.round(k.scored * 60))); }
          for (let k = 0; k < DOTS; k++) { const q = w.path[Math.floor((k + 0.9 + (t * 1.2 % 1)) / (DOTS + 1) * (w.path.length - 1))], s = 1 - q[2] / Math.hypot(x, z); spot.position.set(lerp(x, 0, s), q[1], lerp(z, 0, s)); spot.scale.setScalar(ripe ? 1.3 : 0.7); spot.updateMatrix(); dots.setMatrixAt(dotted, spot.matrix); dots.setColorAt(dotted++, tint.set(ripe ? '#7dff86' : players[i].color)); }
        }
        // For a moment after a shot: what to change.
        const key = `${f.aim[i].join()}/${state === 3 ? 1 : 0}`; if (state === 3 && u.seen !== key) u.age = 0; u.seen = key; u.age += dt;
        u.word.visible = together < 4 && f.aim[i][0] >= 0 && u.age < 1.1 && f.aim[i][2] > 0; if (u.word.visible) { const map = words[clamp(Math.round(f.aim[i][2]), 0, words.length - 1)]; if (u.word.material.map !== map) { const first = !u.word.material.map; u.word.material.map = map; if (first) u.word.material.needsUpdate = true; } u.word.scale.setScalar(smooth(0, 0.12, u.age)); }
        const [power, need] = f.aim[i]; u.bar.visible = power >= 0 && together < 4; if (power >= 0) { u.good.position.y = need / 1.1 - 0.5; u.mark.position.y = clamp(power / 1.1, 0, 1) - 0.5; u.mark.material.color.set(Math.abs(power - need) <= FEEL.slack ? '#5fe36a' : '#ffffff'); }
      }
      if (streak >= 3 && active && Math.random() < dt * 26) st.fx.emit(1, { x: x + (Math.random() - 0.5) * 0.4, y: 1 + Math.random(), z }, { colors: ['#ff9a3d', GOLD, '#ff5a36'], speed: 0.3, up: 1.4, size: 0.1, life: 0.5, gravity: -1 });
      // The racks: what is left of the one in front of you, and what still waits for you.
      const m = marks[i], home = racks[STOPS.findIndex((s) => s.rack === f.money[i])], mine = stop >= 0 || f.ph === 'pick'; m.visible = f.ph !== 'over' && mine; m.position.set(home.x, 0.03 + i * 0.003, home.z); m.scale.setScalar(1 + (i % 5) * 0.1 + (f.ph === 'pick' ? Math.sin(t * 4 + i) * 0.04 : 0));
    });
    const solo = f.p.filter((q) => q[9] >= 0 || f.ph === 'pick').length === 1 ? f.p.find((q) => q[9] >= 0) ?? f.p[0] : null;
    racks.forEach((r, k) => {
      const here = f.p.find((q) => q[9] === k), who = here ?? solo, gone = here ? here[10] + (here[3] === 3 ? 0 : 1) : solo && f.ph !== 'pick' && past(solo[9], k) ? 9 : 0;
      const gold = who && f.money[who[0]] === r.rack;
      if (r.rack < 0) { if (!gone) put(r.x, 0.84, r.z, 2, 0.3); return; }
      for (let b = gone; b < 5; b++) { v.set(0, 0.79, (b - 2) * 0.29).applyAxisAngle(UP, r.turn); put(r.x + v.x, v.y, r.z + v.z, b === 4 || gold ? 1 : 0, 0.4); }
    });
    for (const q of trails) q.seen = false;
    for (const [, x, y, z, look, who] of f.balls) { put(x, y, z, look, -t * 9); const tr = trails[Math.round(who)]; if (y > 2.2 && tr && !tr.seen) { tr.seen = true; tr.push(v.set(x, y, z), 0.09); } }
    for (const q of trails) if (!q.seen) q.clear();
    for (const m of pops) if (m.age < 1) { m.age += dt; m.visible = m.age < 1; m.position.y += dt * 0.9; m.material.opacity = 1 - smooth(0.6, 1, m.age); }
    court.end(); dots.count = dotted; dots.instanceMatrix.needsUpdate = true; dots.instanceColor.needsUpdate = true;
    court.score(f.left, players.map((p, i) => [p.name, f.score[i], p.color]), f.ph === 'pick' ? 'Pick your money rack' : (f.heats ?? heats) > 1 ? `Group ${Math.round(f.heat) + 1} of ${Math.round(f.heats ?? heats)}` : 'Best possible: 40');

    // ---- camera: over the shoulder of one shooter, or the whole arc when several shoot
    const cut = !shown || (enter && f.ph === 'intro'); hot = Math.max(-9, hot - dt);
    if (f.ph === 'over') { const a = t * 0.15; st.shot([Math.sin(a) * 2.5 + 0.8, 1.9, 0.6], [0, 1.25, 6], enter ? 0 : 2, dt, 48); }
    else if (solo && f.ph !== 'pick') { const x = solo[1], z = solo[2], d = Math.hypot(x, z) || 1, sx = x / d, sz = z / d; st.shot([x + sx * 4.9 - sz * 1.15, 3.05, z + sz * 4.9 + sx * 1.15], [x * 0.34, 2.05 + (hot > 0 ? 0.2 : 0), z * 0.34], cut ? 0 : 2.6, dt, hot > 0 ? 38 : 43); }
    else st.shot([Math.sin(t * 0.12) * 0.7, f.ph === 'pick' ? 7.2 : 5.7, f.ph === 'pick' ? 16.6 : 17.2], [0, f.ph === 'pick' ? 1.2 : 1.7, 2.6], cut ? 0 : 1.6, dt, 42);
    shown = true; st.shadowAt(0, 4); crowd.update(dt); st.render(dt);
  }
  /** One shooter goes from the left corner to the right. */
  const past = (stop, k) => stop < 0 || k < stop;
  function event(kind, _words, who, f) {
    const i = players.findIndex((p) => p.id === who), p = f.p[i], at0 = { x: 0, y: RIM.y - 0.2, z: 0 };
    if (kind === 'swish' || kind === 'in' || kind === 'gold') {
      const b = f.balls.filter((q) => Math.round(q[5]) === i).sort((a, c) => Math.hypot(a[1], a[2] - RIM.y, a[3]) - Math.hypot(c[1], c[2] - RIM.y, c[3]))[0], worth = b ? [1, 2, 3][Math.round(b[4])] ?? 1 : kind === 'gold' ? 2 : 1;
      court.net(); hot = 0.7; crowd.cheer(worth > 1 ? 1.3 : (p?.[6] ?? 0) >= 3 ? 0.9 : 0.5);
      st.fx.emit(worth > 1 ? 60 : 18, at0, { colors: worth === 3 ? ['#35c46a', '#ffffff', '#7dff9f'] : worth === 2 ? [GOLD, '#ffffff', '#7fe3d4'] : [players[i]?.color ?? GOLD, '#ffffff'], speed: 1.6, up: 2, size: 0.07, life: 0.9, gravity: 4 });
      const m = pops[popped++ % pops.length]; const first = !m.material.map; m.material.map = plus[worth - 1]; if (first) m.material.needsUpdate = true; m.age = 0; m.position.set(p ? p[1] * 0.12 + (i % 4 - 1.5) * 0.35 : 0, 3.7, 0.3); m.scale.set(1.35, 0.8, 1);
    }
    if (kind === 'rim' || kind === 'board') st.shake = 0.18;
    if (kind === 'over') court.party();
  }
  return { render, event, stage: st, resize: () => st.resize(), dispose() { cast.dispose(); tags.dispose(); words.forEach((m) => m.dispose()); plus.forEach((m) => m.dispose()); dots.dispose(); court.dispose(); } };
}
