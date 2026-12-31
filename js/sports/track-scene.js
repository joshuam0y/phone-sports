// Track & Field: draws the frames made by track-core.js in the stadium of track-scenery.js.
import { THREE, Stage, pose, runPose, at, box, clamp, lerp } from './baseball-kit.js';
import { createCharacter } from '../scene-character.js';
import { randomAvatar } from '../avatar.js';
import { buildStadium } from './track-scenery.js';
import { text } from './baseball-kit.js';
import { SITES, HURDLES, place } from './track-place.js';
import { SPIN, beatOf, facing, CLOSE } from './track-events.js';

const HIP = 0.9;

export function createTrackScene(canvas, { players, cast, mode }) {
  const st = new Stage(canvas, { fov: 42, far: 900 }), { scene } = st;
  const stadium = buildStadium(st);
  // the big screen: the event, the clock, and how everybody is doing
  let shown = { title: 'Track & Field', time: '', rows: [] };
  const screen = stadium.screen((c, W, H) => {
    const { title, time, rows } = shown, side = rows.length ? W * 0.54 : W, mid = side / 2;
    const back = c.createLinearGradient(0, 0, 0, H); back.addColorStop(0, '#2b3f9e'); back.addColorStop(1, '#141a45');
    c.fillStyle = back; c.fillRect(0, 0, W, H);
    c.fillStyle = '#ffd23f'; c.fillRect(0, 0, W, H * 0.17);
    text(c, 'POCKET SPORTS', W / 2, H * 0.09, H * 0.12, '#141a45');
    text(c, title, mid, H * (time ? 0.36 : 0.58), H * 0.17, '#ffffff', 'center', side * 0.9);
    if (time) text(c, time, mid, H * 0.7, H * 0.36, '#ffd23f', 'center', side * 0.9);
    rows.forEach((r, i) => {
      const h = H * 0.79 / Math.max(4, rows.length), y = H * 0.19 + i * h;
      c.fillStyle = i % 2 ? '#ffffff14' : '#ffffff26'; c.fillRect(side, y + 2, W - side - 14, h - 5);
      c.fillStyle = r.color; c.fillRect(side, y + 2, 16, h - 5);
      text(c, r.name, side + 30, y + h / 2, h * 0.52, '#ffffff', 'left', (W - side) * (r.text ? 0.52 : 0.84));
      if (r.text) text(c, r.text, W - 28, y + h / 2, h * 0.52, '#ffd23f', 'right', (W - side) * 0.36);
    });
  });
  function big(next) { shown = next; screen.userData.set(JSON.stringify(next)); }
  big(shown);
  const list = cast ?? players.map((p, i) => ({ ...p, person: i }));
  const chars = list.map((c, i) => {
    const ch = createCharacter(c.avatar ?? randomAvatar(), c.color);
    scene.add(ch.group);
    return ch;
  });
  // hurdles: the same row in each lane
  const hurdles = [];
  for (let lane = 0; lane < 8; lane++) for (const left of HURDLES) {
    const p = place(lane, left, true);
    const h = new THREE.Group();
    const bar = new THREE.Mesh(box(1.18, 0.07, 0.04), new THREE.MeshLambertMaterial({ color: '#ffffff' }));
    bar.position.y = 1.0;
    const stripe = new THREE.Mesh(box(1.18, 0.12, 0.045), new THREE.MeshLambertMaterial({ color: '#e8432e' }));
    stripe.position.y = 0.8;
    h.add(bar, stripe);
    for (const s of [-1, 1]) { const leg = new THREE.Mesh(box(0.04, 1.07, 0.04), new THREE.MeshLambertMaterial({ color: '#f2f2f2' })); leg.position.set(s * 0.56, 0.53, 0); h.add(leg); }
    h.position.set(p.x, 0, p.z);
    h.visible = false;
    scene.add(h);
    hurdles.push({ h, lane, k: hurdles.length % HURDLES.length });
  }
  // the thing thrown
  const items = {
    shot: new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), new THREE.MeshLambertMaterial({ color: '#555a66' })),
    discus: new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 24), new THREE.MeshLambertMaterial({ color: '#d8a24a' })),
    javelin: new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 2.4, 8), new THREE.MeshLambertMaterial({ color: '#f4f1e6' })),
  };
  Object.values(items).forEach((m) => { m.visible = false; m.castShadow = true; scene.add(m); });
  // flags where tries landed
  const flags = Array.from({ length: 24 }, () => {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 6), new THREE.MeshLambertMaterial({ color: '#ffffff' }));
    pole.position.y = 0.6;
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.26).translate(0.2, 0, 0), new THREE.MeshLambertMaterial({ color: '#ffd23f', side: THREE.DoubleSide }));
    flag.position.y = 1.05;
    g.add(pole, flag); g.visible = false; scene.add(g);
    return { g, flag };
  });
  // high jump bar
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 4, 8).rotateZ(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#ff5a36' }));
  bar.visible = false; scene.add(bar);
  // cue ring and aim fan
  const PINK = '#ff4f9a', GREEN = '#35e08a', BLUE = '#28d7d2', JUMPS = ['hurdles', 'long', 'high'];
  const flat = (geometry, color, opacity) => { const m = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })); m.visible = false; scene.add(m); return m; };
  // For each person: a ring that closes on a white one, and the mark on the ground where they will be when it does.
  const cues = players.map(() => ({ ring: flat(new THREE.TorusGeometry(1, 0.075, 8, 40).rotateX(Math.PI / 2), PINK, 0.95), goal: flat(new THREE.TorusGeometry(0.62, 0.035, 6, 36).rotateX(Math.PI / 2), '#ffffff', 0.9), pad: flat(new THREE.PlaneGeometry(1.15, 0.8).rotateX(-Math.PI / 2), BLUE, 0.6), lit: false }));
  // How the moment was hit, over their head for a moment.
  const VERDICT = { 'early jump': ['A bit early', '#ff9ec7'], 'perfect jump': ['Perfect!', '#5ff0c0'], 'late jump': ['A bit late', '#ffc1a0'] }, said = [];
  const cards = Object.fromEntries(Object.entries(VERDICT).map(([kind, [words, color]]) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const d = c.getContext('2d');
    d.fillStyle = '#2a1a5ee6'; d.beginPath(); d.roundRect(8, 8, 496, 112, 56); d.fill(); text(d, words, 256, 68, 76, color, 'center', 440);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; return [kind, map];
  }));
  const signs = chars.map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false })); s.visible = false; s.renderOrder = 60; scene.add(s); return s; });
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.7, 10), new THREE.MeshBasicMaterial({ color: '#5fe36a' }));
  arrow.visible = false; scene.add(arrow);

  // relay batons: one per team, held by whoever has it
  const batons = Array.from({ length: 4 }, () => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 8), new THREE.MeshLambertMaterial({ color: '#f2c14e' }));
    b.visible = false; scene.add(b);
    return b;
  });

  let clock = 0, drop = 0;
  const v = new THREE.Vector3();

  /** The high jump: turn the back to the bar, over it head first and arched, feet last, and flat on the back on the mat. y: how far the hips have come up. */
  function flop(ch, x, y, z, u) {
    const ease = (a, b) => { const k = clamp((u - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
    const turn = ease(0, 0.32), back = ease(0.12, 0.5), feet = ease(0.52, 0.78), flat = ease(0.82, 1), hips = 0.95;
    const tilt = -(back * 1.5 + feet * 0.75 - flat * 0.68); // 1.57 is lying flat, more is feet above the head
    ch.group.rotation.y = Math.PI * (1 - turn); ch.group.rotation.x = tilt;
    // It turns round the hips, not round the feet.
    ch.group.position.set(x, hips + y - Math.cos(tilt) * hips, z - Math.sin(tilt) * hips);
    const arch = back * (1 - feet), kick = feet * (1 - flat), knee = (1 - back) * Math.min(1, u * 8);
    pose(ch, { lean: -0.75 * arch + 0.35 * kick, drop: 0, legs: [[1.3 * knee - 0.75 * arch + 0.9 * kick, -0.08], [-0.2 * knee - 0.75 * arch + 0.9 * kick, 0.08]],
      right: [-0.45, lerp(1.5, 0.7, back), 0.15 * (1 - back)], left: [0.45, lerp(1.6, 0.7, back), 0.15 * (1 - back)], head: [-0.5 * arch + 0.4 * kick, 0] });
  }

  function poseMan(ch, row, f, dt) {
    const [, x, y, z, dir, speed, ps, step] = row;
    ch.group.position.set(x, Math.max(0, y), z);
    ch.group.rotation.y = dir + Math.PI;
    const t = step * 0.5;
    if (ch.group.rotation.x) ch.group.rotation.x = 0;
    if (ps === 6 || (ps === 13 && f.event === 'high')) { flop(ch, x, ps === 13 ? 0 : y, z, ps === 13 ? 1 : f.air ?? 0); return; }
    if (ps === 3) { runPose(ch, t, 1); if (speed < 3) ch.group.position.y += 0; }
    else if (ps === 1) pose(ch, { lean: 0.9, drop: 0.45, legs: [[1.6, -0.05], [0.9, 0.05]], right: [-0.3, 0.25, 0.35], left: [0.3, 0.25, 0.35] });
    else if (ps === 2) pose(ch, { lean: 0.45, drop: 0.25, legs: [[1.1, -0.05], [0.6, 0.05]], right: [-0.3, 0.35, 0.3], left: [0.3, 0.35, 0.3] });
    else if (ps === 4) pose(ch, { lean: 0.65, drop: 0, legs: [[1.55, -0.05], [-0.35, 0.95]], right: [-0.3, 0.8, -0.3], left: [0.28, 1.05, 0.6] });
    else if (ps === 5) pose(ch, { lean: -0.2, legs: [[1.2, -0.1], [1.0, 0.1]], right: [-0.4, 1.5, -0.2], left: [0.4, 1.5, -0.2] });
    else if (ps === 6) pose(ch, { lean: -0.9, tip: 0.3, legs: [[0.6, -0.1], [0.3, 0.1]], right: [-0.5, 1.2, 0], left: [0.5, 1.2, 0] });
    else if (ps === 7) pose(ch, { lean: 0.3, drop: 0.5, legs: [[1.4, -0.2], [1.2, 0.2]], right: [-0.4, 0.5, 0.3], left: [0.4, 0.5, 0.3] });
    else if (ps === 8) {
      if (f.event === 'javelin') pose(ch, { turn: 0.6, right: [-0.45, 1.7, -0.45], left: [0.35, 1.2, 0.45] });
      else if (f.event === 'discus') pose(ch, { turn: f.act === 1 ? -0.4 : 0.9, lean: 0.15, drop: 0.12, right: [-0.7, 0.95, -0.35], left: [0.35, 1.0, 0.3] });
      else { const b = f.act === 0 && f.ph === 'field' && row[0] === f.cur ? beatOf(f.at) : { n: 0 }; pose(ch, { turn: 0.5 + b.n % 3 * 0.15, lean: b.n % 3 * 0.12, drop: b.n % 3 * 0.13, legs: [[b.n % 3 * 0.3, -0.05], [b.n % 3 * -0.15, 0.05]], right: [-0.3, 1.45, 0.12], left: [0.35, 1.1, 0.35] }); }
    } else if (ps === 9) pose(ch, { lean: 0.25, turn: -0.3, right: [-0.3, 1.55, 0.5], left: [0.4, 0.9, -0.2] });
    else if (ps === 10) ch.animate('cheer', clock, dt);
    else if (ps === 11) pose(ch, { lean: 0.6, legs: [[0.8, -0.1], [-0.2, 0.1]], right: [-0.5, 1.0, 0.3], left: [0.5, 1.0, 0.3] });
    else if (ps === 12) pose(ch, { lean: 0.8, legs: [[0.2, -0.1], [0.1, 0.1]], right: [-0.3, 0.75, 0.2], left: [0.3, 0.75, 0.2] });
    else ch.animate('idle', clock, dt);
  }

  function camera(f, dt) {
    const men = f.men.filter((r) => r[8] >= 0 && r[2] > -10);
    const race = !['javelin', 'discus', 'shot', 'long', 'high'].includes(f.event);
    let eye, look, fov = 46, rate = 3;
    if (f.ph === 'intro' || f.ph === 'over') {
      const a = clock * 0.08;
      eye = [Math.sin(a) * 70, 34, Math.cos(a) * 80 + 10]; look = [0, 0, 0]; fov = 50; rate = f.ph === 'intro' ? 1.2 : 1.5;
      if (!race && f.ph === 'intro') { const s = SITES[f.event]; eye = [s.x + 14, 9, s.z + 20]; look = [s.x, 1, s.z - 8]; }
    } else if (race) {
      // the relay: follow the runners carrying the baton, the leg in progress
      const carrying = f.event === 'relay' ? men.filter((r) => r[9] === 1) : [];
      const people = carrying.length ? carrying : men.filter((r) => list[r[0]]?.person >= 0);
      const focus = people.length ? people : men;
      // step only grows with the distance run, round the bends too
      const lead = focus.reduce((a, b) => (b[7] > a[7] ? b : a), focus[0] ?? [0, 40, 0, 0, 0, 0, 0, 0]);
      const span = (rows) => rows.length ? Math.max(Math.max(...rows.map((r) => r[1])) - Math.min(...rows.map((r) => r[1])), Math.max(...rows.map((r) => r[3])) - Math.min(...rows.map((r) => r[3]))) : 0;
      // one picture while everybody is close; otherwise stay with the people
      let group = carrying.length ? carrying : men;
      if (carrying.length && span(carrying) > 26) { // far apart: stay with the real people and whoever runs near them
        const ours = carrying.filter((r) => list[r[0]]?.person >= 0);
        if (ours.length) group = carrying.filter((r) => ours.some((q) => Math.hypot(r[1] - q[1], r[3] - q[3]) < 14));
      }
      if (f.ph === 'race' && span(men) > 16 && !carrying.length) {
        group = focus.filter((r) => Math.hypot(r[1] - lead[1], r[3] - lead[3]) <= 10);
      }
      const zs = group.map((r) => r[3]), xs = group.map((r) => r[1]);
      const spread = span(group);
      const cx = group.length ? (Math.min(...xs) + Math.max(...xs)) / 2 : 40, cz = group.length ? (Math.min(...zs) + Math.max(...zs)) / 2 : 0;
      const near = focus.some((r) => Math.hypot(r[1] - 41, r[3] + 42.2) < 14 && r[4] > -0.2 && r[4] < 0.3);
      if ((f.ph === 'marks' || f.ph === 'set' || f.ph === 'again') && !carrying.length) { eye = [cx + 9, 3.2, cz + 9]; look = [cx, 1, cz - 2]; fov = 50; }
      else if (f.ph === 'board') { eye = [41.5 + 12, 5, -42 + 12]; look = [41.5, 1, -42]; fov = 50; }
      else if (near && f.ph === 'race' && !(carrying.length && spread > 9)) { eye = [41.5 - 9, 3.5, -42.2 - 11]; look = [41.5, 1.2, -42.2]; fov = 46; }
      else {
        // the relay shows whole teams at once, the inside lane far behind on the bend too: higher and farther back
        const wide = carrying.length > 0, back = wide ? 9 + spread * 0.8 : 7 + spread * 0.55, up = wide ? 5 + spread * 0.42 : 3 + spread * 0.25;
        const d = wide ? Math.atan2(group.reduce((n, r) => n + Math.sin(r[4]), 0), group.reduce((n, r) => n + Math.cos(r[4]), 0)) : lead[4] ?? 0;
        const fx = -Math.sin(d), fz = -Math.cos(d);
        eye = [cx - fx * back + 1.5, up, cz - fz * back];
        look = wide ? [cx, 0.6, cz] : [cx + fx * 4, 1.1, cz + fz * 4];
        fov = 48;
      }
    } else {
      const s = SITES[f.event];
      const who = f.men.find((r) => r[0] === f.cur);
      if (f.ph === 'board') { eye = [s.x + 9, 5, s.z + 11]; look = [s.x, 1, s.z]; }
      else if (!who) { eye = [s.x + 8, 5, s.z + 12]; look = [s.x, 1, s.z]; }
      else if (f.act === 2 && f.item[0] === 1) { eye = [f.item[1] + 9, 4 + f.item[2] * 0.4, f.item[3] + 9]; look = [f.item[1], f.item[2], f.item[3]]; rate = 4; }
      else if (f.event === 'high' && (f.act === 2 || f.act === 3)) { eye = [s.x + 4.4, 2.3, s.z + 2.4]; look = [s.x, 1.25, s.z - 0.7]; rate = 6; } // close enough to see it all
      else if (f.act === 2) { eye = [who[1] + 9, 3, who[3] + 1]; look = [who[1], 1.2, who[3]]; rate = 4; }
      else if (f.act === 3) { const m = f.marks.at(-1); const lx = m ? m[2] : who[1], lz = m ? m[3] : who[3]; eye = [lx + 6, 3.5, lz + 6]; look = [lx, 0.5, lz]; }
      else { eye = [who[1] + 1.2, 2.6, who[3] + 6.5]; look = [who[1], 1.2, who[3] - 6]; }
    }
    st.shot(eye, look, rate, dt, fov);
  }

  function render(f, dt) {
    clock += dt;
    const seen = new Set();
    for (const row of f.men) {
      const ch = chars[row[0]]; if (!ch) continue;
      const hidden = row[8] < 0 || row[2] <= -10;
      ch.group.visible = !hidden;
      if (!hidden) { poseMan(ch, row, f, dt); seen.add(row[0]); }
    }
    chars.forEach((ch, i) => { if (!seen.has(i)) ch.group.visible = false; });
    const hurdlesOn = f.event === 'hurdles' && f.ph !== 'over';
    for (const h of hurdles) {
      h.h.visible = hurdlesOn;
      const down = ((f.down[h.lane] ?? 0) >> h.k) & 1;
      h.h.rotation.x = down ? -1.35 : 0;
    }
    Object.entries(items).forEach(([k, m]) => { m.visible = false; });
    if (items[f.event] && f.ph === 'field') {
      const m = items[f.event], it = f.item;
      m.visible = true;
      if (it[0] === 0) {
        const who = f.men.find((r) => r[0] === f.cur);
        if (who && f.event === 'discus') { const d = who[4] - 1.9; m.position.set(who[1] - Math.sin(d) * 0.75, 1, who[3] - Math.cos(d) * 0.75); } else if (who) m.position.set(who[1] + (f.event === 'shot' ? 0.3 : 0.42), f.event === 'javelin' ? 1.75 : 1.45, who[3] - (f.event === 'javelin' ? 0.1 : 0.1)); else m.visible = false;
        m.rotation.set(f.event === 'javelin' ? Math.PI / 2 : 0, 0, 0);
      } else {
        m.position.set(it[1], Math.max(0.05, it[2]), it[3]);
        m.rotation.set(f.event === 'javelin' ? Math.PI / 2 - it[5] : f.event === 'discus' ? 0.2 : 0, 0, 0);
      }
    }
    flags.forEach((fl) => { fl.g.visible = false; });
    f.marks.slice(-24).forEach((mk, i) => {
      const fl = flags[i]; fl.g.visible = f.ph !== 'intro';
      fl.g.position.set(mk[2] + 1.1, 0, mk[3]);
      fl.flag.material.color.set(list[mk[1]]?.color ?? '#ffd23f');
      fl.g.scale.setScalar(mk[5] ? 1.25 : 1);
    });
    bar.visible = f.event === 'high' && f.bar > 0 && f.ph === 'field';
    if (bar.visible) { bar.position.set(SITES.high.x, f.bar, SITES.high.z); drop = f.fell ? Math.min(1, drop + dt * 2.2) : 0; bar.rotation.z = drop * 0.42; bar.position.y = lerp(f.bar, 0.86, drop * drop); bar.position.z -= drop * 0.7; }
    const jumps = JUMPS.includes(f.event);
    cues.forEach((c, slot) => {
      const cue = f.cues[slot] ?? -1, r = cue >= 0 && f.ph !== 'board' && f.ph !== 'over' ? f.men.find((q) => list[q[0]]?.person === slot && q[8] >= 0) : null, now = jumps ? cue === 0 : cue < 0.2;
      c.ring.visible = c.goal.visible = Boolean(r); c.pad.visible = Boolean(r) && jumps;
      if (!r) { c.lit = false; return; }
      const k = 0.62 + cue * 1.9; c.ring.position.set(r[1], 0.1, r[3]); c.goal.position.set(r[1], 0.09, r[3]); c.ring.scale.set(k, 1, k); c.ring.material.color.set(now ? GREEN : PINK);
      if (!c.lit) c.pad.position.set(r[1], 0.06, r[3] - r[5] * cue * CLOSE); // once lit it stays where it is
      c.lit = now; c.pad.material.color.set(now ? GREEN : BLUE); c.pad.material.opacity = now ? 0.95 : 0.6;
    });
    for (let i = said.length; i--;) {
      const q = said[i], sign = signs[q.who], ch = chars[q.who]; q.t += dt;
      if (q.t > 1.3 || !ch.group.visible) { sign.visible = false; said.splice(i, 1); continue; }
      const size = clamp(st.camera.position.distanceTo(ch.group.position) * 0.2, 2.3, 6), pop = Math.min(1, q.t * 7) * size / 2.3, h = 2.2 + size * 0.13 + q.t * 0.35; // as easy to read from far away sign.visible = true; sign.position.set(ch.group.position.x, Math.max(0, ch.group.position.y) + h, ch.group.position.z);
      sign.scale.set(2.3 * pop, 0.575 * pop, 1); sign.material.opacity = clamp((1.3 - q.t) * 4, 0, 1);
    }
    // Discus: the arrow turns with them and is green while they face the field.
    const spinner = f.event === 'discus' && f.ph === 'field' && f.act === 1 ? f.men.find((r) => r[0] === f.cur) : null;
    arrow.visible = Boolean(spinner);
    if (spinner) {
      const d = spinner[4]; arrow.position.set(spinner[1] - Math.sin(d) * 2.1, 0.7, spinner[3] - Math.cos(d) * 2.1);
      arrow.rotation.set(-Math.PI / 2, d, 0, 'YXZ'); arrow.scale.setScalar(1.7);
      arrow.material.color.set(Math.abs(facing(d)) <= SPIN.green ? '#5fe36a' : '#ffd23f');
    }
    batons.forEach((b) => { b.visible = false; });
    if (f.event === 'relay') {
      let k = 0;
      for (const r of f.men) if (r[11] === 1 && k < batons.length) {
        const b = batons[k++];
        b.visible = true;
        b.position.set(r[1] - Math.cos(r[4]) * 0.35, 1.05, r[3] + Math.sin(r[4]) * 0.35);
        b.rotation.set(0.6, r[4], 0.3);
      }
    }
    camera(f, dt);
    const focus = f.men.find((r) => r[8] >= 0) ?? [0, 0, 0, 0];
    st.shadowAt(focus[1], focus[3]);
    stadium.update(dt);
    st.render(dt);
  }

  function event(kind, _, who) {
    if (Object.hasOwn(cards, kind) && signs[who]) { const old = said.findIndex((q) => q.who === who); if (old >= 0) said.splice(old, 1); signs[who].material.map = cards[kind]; signs[who].material.needsUpdate = true; said.push({ who, t: 0 }); }
    if (kind === 'win' || kind === 'best' || kind === 'board') stadium.cheer(1);
    if (kind === 'gun') stadium.flash(0.6);
    if (kind === 'finish' || kind === 'mark') stadium.cheer(0.5);
  }

  return {
    stage: st, render, event, big, resize: () => st.resize(),
    dispose() { chars.forEach((c) => c.dispose?.()); st.dispose(); },
  };
}
