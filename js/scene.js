// The big-screen view. See docs/DESIGN.md for the contract.
import * as THREE from '../vendor/three.module.js';
import { surfaceAt } from './course.js';
import { puttLine } from './advice.js';
import { stepBall } from './physics.js';
import { createQuality } from './quality.js';
import { Character } from './scene-character.js';
import { buildHole, buildSky, HORIZON } from './scene-world.js';
import { AimLine, BallWatcher, Landing, Particles, Petals, Slopes, Trail } from './scene-fx.js';
import { clamp, damp, lerp, smooth, wrapAngle } from './scene-util.js';

const FOV = 50;
const MAX_PIXELS = globalThis.matchMedia?.('(pointer: coarse)').matches ? 1280 * 800 : 1600 * 1000;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const SUN = V(-0.5, 0.78, 0.42).normalize();
const MOVING = { fly: true, roll: true };

// Where waiting players stand: [right, forward] of the ball, in metres.
const SPOTS = [[-4.2, 1.6], [4.5, 2.6], [-5.3, 4], [5.6, 4.4], [-7, 2.8], [7.4, 3.4], [-6.6, 5.4], [6.9, 5.8]];
const PUTT_SPOTS = [[-3, 1.9], [3.2, 2.5], [-3.7, 3.6], [4, 3.8], [-5, 2.6], [5.2, 3], [-5.2, 4.4], [5.4, 4.8]];

export function createScene(canvas, { adaptive = true } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // see below: not every frame
  renderer.setClearColor(HORIZON);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(HORIZON, 160, 860);
  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.15, 1600);

  const ambient = new THREE.HemisphereLight(0xe4f4ff, 0x9dbd7c, 1.55); scene.add(ambient);
  const sun = new THREE.DirectionalLight(0xfff3d6, 2.25);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2.5;
  scene.add(sun, sun.target);

  // Uniforms shared by everything that moves with time or wind.
  const env = { time: { value: 0 }, wind: { value: new THREE.Vector2(1, 0) }, ball: { value: V(0, -99, 0) } };
  const sky = buildSky(SUN); scene.add(sky);
  const particles = new Particles(scene), petals = new Petals(scene), trail = new Trail(scene), landing = new Landing(scene), slopes = new Slopes(scene), aimLine = new AimLine(scene, env.time);
  const watcher = new BallWatcher();

  const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x555555 }));
  ballMesh.castShadow = true; ballMesh.visible = false;
  const flatDisc = (color, opacity) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12 }));
    m.visible = false; m.renderOrder = 3; scene.add(m); return m;
  };
  const ballShade = flatDisc(0x0d2a12, 0.42);
  scene.add(ballMesh);
  // Other players' balls lying on the course.
  const spare = Array.from({ length: 7 }, () => {
    const m = new THREE.Mesh(ballMesh.geometry, new THREE.MeshLambertMaterial({ emissive: 0x222222 })); m.visible = false; m.castShadow = true;
    m.userData.disc = flatDisc(0xffffff, 0.35); scene.add(m); return m;
  });

  // The rope around the area where waiting players walk.
  const rope = { posts: [], lines: [], key: '' };
  {
    const post = new THREE.CylinderGeometry(0.045, 0.06, 1, 8).translate(0, 0.5, 0), line = new THREE.BoxGeometry(0.035, 0.035, 1);
    const white = new THREE.MeshLambertMaterial({ color: 0xffffff }), red = new THREE.MeshLambertMaterial({ color: 0xff5a36 });
    for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(post, white), l = new THREE.Mesh(line, red); m.castShadow = true; m.visible = l.visible = false; rope.posts.push(m); rope.lines.push(l); scene.add(m, l); }
  }
  function drawPen(corners) {
    const on = Array.isArray(corners) && corners.length === 4 && corners.every((c) => Number.isFinite(c?.[0]) && Number.isFinite(c?.[1]));
    const key = on ? corners.join() : '';
    if (key === rope.key) return;
    rope.key = key;
    const at = (i) => { // three posts per side
      const side = Math.floor(i / 3) % 4, k = i % 3 / 3, [ax, az] = corners[side], [bx, bz] = corners[(side + 1) % 4];
      const x = lerp(ax, bx, k), z = lerp(az, bz, k); return V(x, world.ground(x, z), z);
    };
    for (let i = 0; i < 12; i++) {
      const m = rope.posts[i], l = rope.lines[i]; m.visible = l.visible = on; if (!on) continue;
      const a = at(i), b = at(i + 1); m.position.copy(a); m.scale.y = 0.62;
      a.y += 0.55; b.y += 0.55; l.position.lerpVectors(a, b, 0.5); l.lookAt(b); l.scale.z = a.distanceTo(b);
    }
  }

  let world = null;
  const people = new Map(); // id -> Character
  let act = null;           // the shot being played: who, from where, with what
  let time = 0, lastPhase = null, flightTime = 0, peak = 0, launchSpeed = 0, celebrate = 0, doneTime = 0, knock = 0;
  const pos = V(), prev = V(), vel = V();
  let hadBall = false, apex = 0, comesDown = null; // comesDown: where this shot will touch the ground

  // ---- camera state ----
  const cam = { offset: V(), look: V(), az: 0, snap: true, intro: 1, blend: 0, from: V(), fromLook: V() };
  const eyeOn = V(); let looped = 0; // what the camera follows: the ball, or the middle of a loop while the ball runs round it
  const tmp = V(), tmp2 = V(), want = V(), wantLook = V();

  function inTree(x, y, z, pad) {
    for (const t of world.trees) {
      const dx = x - t.x, dz = z - t.z, r = t.r + pad;
      if (dx > r || dx < -r || dz > r || dz < -r) continue;
      const d = Math.hypot(dx, dz); if (d > r) continue;
      const base = world.ground(t.x, t.z), up = (y - base) / t.h;
      if (up > 1.05) continue;
      if (up > 0.12 ? d < r * (t.kind === 0 ? clamp(1.3 - up, 0.2, 1) : 1) : d < 0.5 + pad) return t;
    }
    return null;
  }

  /** Move a wished camera position out of hills and foliage, keeping the subject in view. */
  function clearView(p, subject) {
    const blocked = () => {
      for (let i = 1; i <= 10; i++) {
        const k = i / 10, x = lerp(subject.x, p.x, k), y = lerp(subject.y + 0.4, p.y, k), z = lerp(subject.z, p.z, k);
        if (inTree(x, y, z, i === 10 ? 0.7 : 0.05)) return k;
        if (i > 2 && world.ground(x, z) > y - 0.15) return k;
      }
      return 0;
    };
    p.y = Math.max(p.y, world.ground(p.x, p.z) + 0.8);
    let k = blocked(); if (!k) return;
    // Swing round a little first, then rise, then move in.
    const dx = p.x - subject.x, dz = p.z - subject.z, y0 = p.y;
    for (const [turn, rise] of [[0.22, 0], [-0.22, 0], [0.45, 0.6], [-0.45, 0.6], [0, 3], [0, 6]]) {
      const c = Math.cos(turn), s = Math.sin(turn);
      p.set(subject.x + dx * c - dz * s, 0, subject.z + dx * s + dz * c);
      p.y = Math.max(y0 + rise, world.ground(p.x, p.z) + 0.8);
      if (!blocked()) return;
    }
    p.set(subject.x + dx, y0, subject.z + dz); k = blocked() || 1;
    p.lerpVectors(subject, p, Math.max(0.25, k - 0.12)); p.y = Math.max(p.y, world.ground(p.x, p.z) + 1.1);
  }

  const cupDist = (p) => Math.hypot(p.x - world.hole.cup.x, p.z - world.hole.cup.z);
  const cupAngle = (p) => Math.atan2(world.hole.cup.x - p.x, p.z - world.hole.cup.z);

  function addressView(outPos, outLook) {
    const a = act.aim, fx = Math.sin(a), fz = -Math.cos(a), rx = Math.cos(a), rz = Math.sin(a), b = act.pos;
    const putt = act.club === 'putter', dc = cupDist(b);
    const far = putt ? smooth(3, 22, dc) : 1;
    const back = putt ? lerp(3.7, 4.3, far) : 5.4, up = putt ? lerp(1.62, 1.8, far) : 1.95, side = putt ? 0.4 : 0.5;
    const k = 1 + cam.intro * 0.35;
    outPos.set(b.x - fx * back * k + rx * side, b.y + up * k, b.z - fz * back * k + rz * side);
    const ahead = putt ? clamp(dc * 0.55, 1.6, 7) : 9;
    // Keep the ball around 70 % down the screen, clear of the panels at the bottom.
    const drop = putt ? up * lerp(0.98, 0.8, far) : 1.6;
    outLook.set(b.x + fx * ahead + rx * side * 0.9, b.y + (putt ? up - drop * clamp((back + ahead) / (back + 2.4), 0.7, 1.35) : -0.32), b.z + fz * ahead + rz * side * 0.9);
  }

  function flightView(dt) {
    const speed = Math.hypot(vel.x, vel.z), dc = cupDist(pos), ground = world.ground(pos.x, pos.z), height = Math.max(0, pos.y - ground);
    const mode = act.mode, putt = act.club === 'putter';
    const falling = mode !== 'fly' || (vel.y < 0 && height < Math.max(4, apex * 0.55));
    // Turn towards the pin as the ball comes down; while climbing look along its path.
    let az = speed > 1 ? Math.atan2(vel.x, -vel.z) : cam.az;
    const past = falling && dc > 0.6 && dc < 12 && Math.abs(wrapAngle(cupAngle(pos) - cam.az)) > 2.2; // over the hole and beyond
    if (falling && dc > 2) az = past ? cam.az : cupAngle(pos);
    else if (falling) az = cam.az;
    if (mode === 'holed') az = cam.az + 0.9;
    if (act.loop) az = act.loop.dir + 0.75; // seen from the side
    const turn = wrapAngle(az - cam.az);
    cam.az += clamp(turn * damp(putt ? 1.2 : 2.2, dt), -1.6 * dt, 1.6 * dt);

    const size = smooth(8, 45, launchSpeed);
    let dist = lerp(putt ? 3.3 : 5, 10.5, size), up = lerp(putt ? 1.5 : 2, 3.4, size) + height * 0.1;
    if (falling && !putt) { const near = smooth(14, 2, speed); dist = lerp(dist, 5.4, near); up = lerp(up, 2.2, near); }
    if (past && !putt && mode !== 'fly') { dist += dc * 0.9; up += dc * 0.22; } // back off until the flag is in the picture
    if (mode === 'holed') { dist = 4.2; up = 1.9; }
    if (act.loop) { dist = 5.6; up = 0.7; }
    const fx = Math.sin(cam.az), fz = -Math.cos(cam.az);
    looped = act.loop ? 1.2 : Math.max(0, looped - dt);
    if (act.loop) tmp.set(act.loop.x, world.ground(act.loop.x, act.loop.z) + act.loop.r, act.loop.z); else tmp.copy(pos);
    if (looped > 0 && hadBall) eyeOn.lerp(tmp, damp(act.loop ? 7 : 5 + (1.2 - looped) * 30, dt)); else eyeOn.copy(tmp);
    want.set(eyeOn.x - fx * dist + Math.cos(cam.az) * 0.5, eyeOn.y + up, eyeOn.z - fz * dist + Math.sin(cam.az) * 0.5);
    clearView(want, eyeOn);
    const reach = falling ? Math.min(dc * 0.45, 9) : 3 + size * 5;
    if (act.loop) wantLook.copy(eyeOn);
    else wantLook.set(eyeOn.x + fx * reach, eyeOn.y + (falling ? 0.5 : 0.3 - height * 0.05), eyeOn.z + fz * reach);
    if (falling && mode === 'fly' && comesDown) { // on the way down the spot where it lands is in the picture too
      const dx = comesDown.x - pos.x, dz = comesDown.z - pos.z, far = Math.hypot(dx, dz) || 1, k = Math.min(far, 30) / far * 0.8, low = smooth(3, 25, far);
      want.y += low * 2.5; wantLook.lerp(tmp.set(pos.x + dx * k, lerp(pos.y, world.ground(comesDown.x, comesDown.z), 0.4), pos.z + dz * k), low);
    }
    if (mode === 'holed') wantLook.set(pos.x, pos.y + 0.75, pos.z);
  }

  function lobbyView() {
    const t = world.hole.tee, y = world.ground(t.x, t.z), s = Math.sin(time * 0.25) * 0.5;
    camera.position.set(t.x + s, y + 1.9, t.z + 6.2); tmp.set(t.x + s * 0.4, y + 1.5, t.z - 6); camera.lookAt(tmp);
    cam.snap = true;
    return tmp.set(t.x + 1.3, y, t.z - 2.6);
  }

  function moveCamera(dt) {
    cam.intro *= 1 - damp(3.2, dt); // small push-in at the start of a turn
    if (!act.flying) {
      addressView(want, wantLook);
      clearView(want, act.pos);
      const k = cam.snap ? 1 : damp(7, dt);
      camera.position.lerp(want, k); cam.look.lerp(wantLook, k);
      cam.az = act.aim; cam.blend = 0; cam.snap = false;
      cam.from.copy(camera.position); cam.fromLook.copy(cam.look);
    } else {
      flightView(dt);
      // Smooth relative to the ball, so the camera never lags behind a fast drive.
      want.sub(eyeOn); wantLook.sub(eyeOn);
      if (cam.blend === 0) { cam.offset.copy(want); cam.lookOff = wantLook.clone(); }
      const k = damp(3.6, dt); cam.offset.lerp(want, k); cam.lookOff.lerp(wantLook, k);
      cam.blend = Math.min(1, cam.blend + dt / (act.club === 'putter' ? 1.6 : 1.5));
      const wait = smooth(0.2, 1, cam.blend);
      camera.position.lerpVectors(cam.from, tmp.addVectors(eyeOn, cam.offset), wait);
      cam.look.lerpVectors(tmp2.lerpVectors(cam.fromLook, pos, smooth(0, 0.25, cam.blend) * 0.6), tmp.addVectors(eyeOn, cam.lookOff), wait);
      if (cam.snap) { cam.blend = 1; cam.snap = false; }
    }
    // Hard limits, whatever the smoothing did.
    const p = camera.position, t = inTree(p.x, p.y, p.z, 0.3);
    if (t) { const d = Math.hypot(p.x - t.x, p.z - t.z) || 1, r = t.r + 0.35; p.x = t.x + (p.x - t.x) / d * r; p.z = t.z + (p.z - t.z) / d * r; }
    p.y = Math.max(p.y, world.ground(p.x, p.z) + 0.7);
    camera.lookAt(cam.look);
  }

  // ---- players ----
  function person(p) {
    const id = p.id ?? p.color;
    let c = people.get(id);
    if (!c) { c = new Character(p.avatar, p.color); c.ring.visible = true; people.set(id, c); scene.add(c.group); }
    else { c.setColor(p.color); c.setAvatar(p.avatar); }
    c.used = true;
    return c;
  }

  function freeSpot(b, aim, list, taken) {
    const fx = Math.sin(aim), fz = -Math.cos(aim), rx = Math.cos(aim), rz = Math.sin(aim);
    let best = null;
    for (const [r, f] of list) {
      const x = b.x + rx * r + fx * f, z = b.z + rz * r + fz * f;
      if (taken.some((t) => Math.hypot(t.x - x, t.z - z) < 1)) continue;
      const s = surfaceAt(world.hole, x, z);
      const ok = s !== 'water' && s !== 'bunker' && !inTree(x, world.ground(x, z) + 1, z, 0.4) && Math.hypot(x - world.hole.cup.x, z - world.hole.cup.z) > 1.2;
      if (ok) return { x, z };
      if (s !== 'water') best ||= { x, z };
    }
    return best;
  }

  // `spot` comes from js/crowd.js: people walk about by themselves.
  function placeWalker(p, dt) {
    const c = person(p), { x, z, h, face } = p.spot, g = c.group;
    const jumped = Math.hypot(g.position.x - x, g.position.z - z) > 2.5;
    g.visible = true;
    g.position.set(x, world.ground(x, z) + (h || 0), z);
    const to = Number.isFinite(face) ? Math.PI - face : Math.atan2(pos.x - x, pos.z - z);
    g.rotation.y += wrapAngle(to - g.rotation.y) * (jumped ? 1 : damp(12, dt));
  }

  function placeOthers(list) {
    const taken = [], slots = act.club === 'putter' ? PUTT_SPOTS : SPOTS;
    list.forEach((p, i) => {
      const c = person(p), order = [...slots.slice(i), ...slots.slice(0, i)];
      const s = freeSpot(act.pos, act.aim, order, taken);
      c.group.visible = !!s; if (!s) return;
      taken.push(s);
      c.group.position.set(s.x, world.ground(s.x, s.z), s.z);
      c.faceTo(act.pos.x + Math.sin(act.aim) * 1.5, act.pos.z - Math.cos(act.aim) * 1.5);
    });
  }

  function lookAfterBall(c, dt) {
    const g = c.group, a = Math.atan2(pos.x - g.position.x, pos.z - g.position.z);
    g.rotation.y += wrapAngle(a - g.rotation.y) * damp(4, dt);
  }

  /** The way a putt rolls, only worked out again when the ball, the aim or the strength changed. */
  let puttKey = '', puttPath = null;
  function puttWay(need) {
    if (!Number.isFinite(need)) return null;
    const key = `${act.pos.x},${act.pos.z},${act.aim},${need}`;
    if (key !== puttKey || !puttPath) { puttKey = key; puttPath = puttLine({ hole: world.hole, pos: act.pos, aim: act.aim, power: need }); }
    return puttPath.length > 2 ? puttPath : null;
  }

  // ---- effects ----
  /** Where a ball in the air touches the ground, worked out once when it leaves. */
  function landsAt(ball) {
    if (ball.mode !== 'fly' || ![ball.vx, ball.vy, ball.vz].every(Number.isFinite)) return null;
    const b = { ...ball, wind: ball.wind ?? { x: 0, z: 0 }, events: [], skipTrees: [...ball.skipTrees ?? []], hitTrees: [...ball.hitTrees ?? []] };
    for (let i = 0; i < 900 && b.mode === 'fly' && !b.events.includes('bounce'); i++) stepBall(world.hole, b, 1 / 60);
    return { x: b.x, z: b.z };
  }

  function effect(type) {
    const p = tmp.copy(pos), s = surfaceAt(world.hole, pos.x, pos.z), hard = clamp(Math.abs(watcher.lastVy ?? 6) / 14, 0.35, 1);
    p.y = world.ground(p.x, p.z);
    const far = clamp(camera.position.distanceTo(p) / 9, 0.8, 2.2);
    if (type === 'bounce') {
      if (s === 'bunker') { particles.emit(46, p, { speed: 2.4, up: 5.5 * hard + 1, size: 0.1 * far, life: 0.9, colors: ['#f7e2a4', '#e6c67c', '#fff1c4'] }); particles.ring(p, 1.3 * far, '#fff0c0', 0.5); }
      else {
        particles.emit(9, p, { speed: 1.6, up: 1.2, size: 0.2 * far, life: 0.5, gravity: 1, drag: 3, grow: 1.4, colors: ['#ffffff', '#f2ffe8'] });
        particles.emit(12, p, { speed: 1.8, up: 3.4 * hard, size: 0.07 * far, life: 0.7, flat: 0.4, colors: world.theme.chips });
        particles.ring(p, 0.9 * far, '#ffffff', 0.45);
      }
    } else if (type === 'splash') {
      particles.emit(70, p, { speed: 2.2, up: 8.5, size: 0.13 * far, life: 1.2, colors: ['#ffffff', '#c9f3ff', '#6fd3f5'] });
      particles.emit(24, p, { speed: 0.7, up: 12, size: 0.16 * far, life: 1.3, colors: ['#ffffff', '#e2faff'] });
      for (let i = 0; i < 3; i++) particles.ring(p, (1.6 + i * 0.9) * far, '#ffffff', 1.2, i * 0.22);
    } else if (type === 'tree') {
      p.y = pos.y; particles.emit(34, p, { speed: 2.6, up: 2, size: 0.17 * far, life: 1.5, gravity: 3.5, drag: 1.4, flat: 0.25, colors: world.theme.leaves });
      for (const q of particles.list.slice(-34)) q.floor = world.ground(q.x, q.z);
    } else if (type === 'rim' || type === 'flag') {
      if (type === 'flag') knock = 1;
      p.y = pos.y + 0.05; particles.emit(10, p, { speed: 1.4, up: 1.4, size: 0.06 * far, life: 0.45, colors: ['#ffffff', '#ffe56b'] });
      particles.ring(p, 0.6 * far, '#ffffff', 0.35);
    } else if (type === 'holed') {
      celebrate = 4;
      const colors = ['#ff4b3e', '#ffd23c', '#3ea8ff', '#52d869', '#ff7ad1', '#ffffff', act.color];
      particles.emit(150, p, { speed: 2.6, up: 8.5, size: 0.12, life: 2.7, gravity: 5.2, drag: 1.1, flat: 0.2, delay: 0.35, colors });
      particles.ring(p, 1.8, '#ffe56b', 0.7); particles.ring(p, 2.9, '#ffffff', 0.9, 0.15);
    }
  }

  // ---- public ----
  function setHole(hole) {
    if (world) world.dispose();
    world = buildHole(scene, hole, env);
    const th = world.theme;
    renderer.setClearColor(th.horizon); scene.fog.color.set(th.horizon); [scene.fog.near, scene.fog.far] = th.fog;
    ambient.color.set(th.ambient[0]); ambient.groundColor.set(th.ambient[1]); ambient.intensity = th.ambient[2];
    sun.color.set(th.sun[0]); sun.intensity = th.sun[1];
    sky.userData.theme(th); petals.theme(th.air, th.falling);
    particles.clear(); trail.clear(); watcher.reset(); landing.update(false); slopes.update(false); puttPath = null; comesDown = null;
    act = null; hadBall = false; celebrate = 0; lastPhase = null; cam.snap = true;
    drawPen(null);
    thin();
    cold = 2;
    // Until the graphics card is ready the last picture stays, and everything around it goes on.
    const mine = getReady = {}, go = () => { if (getReady === mine) getReady = null; };
    setTimeout(go, 2500);
    renderer.compileAsync(scene, camera).then(go, go);
  }

  function update({ ball = null, player = null, others = [], phase = 'ready', swingAngle = 0, wind = null, pen = null, winners = null, shot = null, dt = 1 / 60, relaxed = false }) {
    dt = clamp(dt || 0, 0, 0.1); time += dt; env.time.value = time;
    if (!world) return;
    const w = env.wind.value, k = damp(1.5, dt);
    w.x += ((wind?.x || 0) - w.x) * k; w.y += ((wind?.z || 0) - w.y) * k;
    const everyone = [player, ...others].filter(Boolean);
    for (const c of people.values()) c.used = false;

    let focus = null, shade = 26;
    if (phase === 'lobby' || phase === 'gameOver') { // the final scores have everybody in one row again, winners dancing
      drawPen(null);
      act = null; aimLine.update(false); landing.update(false); slopes.update(false); trail.clear(); ballMesh.visible = ballShade.visible = false;
      for (const s of spare) s.visible = s.userData.disc.visible = false;
      focus = lobbyView();
      const t = world.hole.tee, row = everyone.length > 4 ? Math.ceil(everyone.length / 2) : everyone.length; // more than four stand in two rows, winners in front
      // and on the right, clear of the score card
      if (winners) everyone.sort((a, b) => winners.includes(b.id) - winners.includes(a.id));
      everyone.forEach((p, i) => {
        const c = person(p), x = t.x + (winners ? 2.1 : 1.1) + (winners ? (row - 1) / 2 - i % row : i % row - (row - 1) / 2) * 0.9 + (i >= row ? 0.45 : 0), z = t.z - (i >= row ? 3.9 : 2.6);
        if (c.greet === undefined) c.greet = 1.8;
        c.group.visible = true; c.group.position.set(x, world.ground(x, z), z); c.faceTo(camera.position.x, camera.position.z);
        c.greet -= dt; c.animate(winners?.includes(p.id) ? 'dance' : c.greet > 0 ? 'wave' : 'idle', time, dt);
      });
    } else if (!player && !act) {
      focus = lobbyView();
      aimLine.update(false); landing.update(false); slopes.update(false); ballMesh.visible = ballShade.visible = false;
    } else {
      // After a shot the game already names the next player, so the shot in
      // progress is remembered from the moment it was addressed.
      if (player && (phase === 'ready' || !act)) {
        const id = player.id ?? player.color;
        const fresh = !act || act.id !== id || lastPhase !== 'ready' || Math.hypot(act.pos.x - player.pos.x, act.pos.z - player.pos.z) > 2;
        if (fresh) { cam.snap = true; cam.intro = 1; trail.clear(); celebrate = 0; hadBall = false; watcher.reset(); particles.clear(); peak = 0; flightTime = 0; doneTime = 0; }
        act = { id, pos: V(player.pos.x, player.pos.y ?? world.ground(player.pos.x, player.pos.z), player.pos.z), aim: player.aim || 0, club: player.club || 'iron', color: player.color, avatar: player.avatar, mode: 'rest', flying: false };
        if (fresh) { const c = person(player); c.angle = c.vel = 0; }
      }
      const live = everyone.find((p) => (p.id ?? p.color) === act.id);
      if (live) act.avatar = live.avatar;

      // ball
      const inPlay = !!ball && phase !== 'ready';
      if (inPlay) {
        pos.set(ball.x, ball.y, ball.z);
        if (!hadBall) { prev.copy(pos); apex = 0; flightTime = 0; doneTime = 0; launchSpeed = Math.hypot(ball.vx || 0, ball.vy || 0, ball.vz || 0) || 20; comesDown = landsAt(ball); }
        if (Number.isFinite(ball.vx)) vel.set(ball.vx, ball.vy || 0, ball.vz);
        else if (dt > 0) vel.lerp(tmp.subVectors(pos, prev).divideScalar(dt), 0.4);
        act.flying = true; act.mode = ball.mode; act.loop = ball.loop ?? null; flightTime += dt;
        if (!MOVING[ball.mode]) doneTime += dt;
        apex = Math.max(apex, pos.y - world.ground(pos.x, pos.z));
        for (const e of watcher.poll(ball, vel.y)) { effect(e); if (e === 'bounce' || e === 'tree') comesDown = null; }
        if (vel.y < 0) watcher.lastVy = vel.y;
        prev.copy(pos);
      } else if (!act.flying) pos.copy(act.pos);
      hadBall = inPlay;

      // golfer
      const golfer = person({ id: act.id, avatar: act.avatar, color: act.color });
      golfer.group.visible = true; golfer.setClub(act.club); if (!act.flying) golfer.left = player?.handed === 'left';
      const putt = act.club === 'putter';
      let target = clamp(Number(swingAngle) || 0, -200, 200);
      if (act.flying) {
        // The follow-through is always played in full, however the phone moved afterwards.
        const size = putt ? clamp(peak * 0.9, 14, 40) : clamp(peak, 70, 155);
        target = -size * smooth(0, putt ? 0.45 : 0.34, flightTime) * (1 - 0.85 * smooth(1.5, 2.3, flightTime));
        golfer.follow(target, dt, 30);
      } else {
        if (putt) target = clamp(target, -45, 60);
        peak = Math.max(peak * Math.exp(-dt * 0.8), target);
        golfer.follow(target, dt);
      }
      if (!act.flying) golfer.address(act.pos, act.aim, world.ground);
      celebrate = Math.max(0, celebrate - dt);
      const party = celebrate > 0 && flightTime > 0.6;
      if (party) lookAfterBall(golfer, dt);
      golfer.animate(party ? 'cheer' : 'golf', time, dt);

      // everybody else
      const rest = everyone.filter((p) => (p.id ?? p.color) !== act.id).sort((a, b) => (String(a.id) < String(b.id) ? -1 : 1)).slice(0, 7);
      const still = rest.filter((p) => !p.spot);
      if (!act.flying) placeOthers(still); else still.forEach((p) => person(p));
      for (const p of rest) if (p.spot) placeWalker(p, dt);
      drawPen(pen);
      rest.forEach((p) => {
        const c = people.get(p.id ?? p.color);
        if (!p.spot && act.flying && flightTime > 0.3) lookAfterBall(c, dt);
        const walking = p.spot?.speed > 0.05;
        c.animate(party && !walking ? 'cheer' : 'idle', time, dt);
        if (walking) c.stride(time, p.spot.speed);
      });
      spare.forEach((m, i) => {
        const p = rest[i];
        m.visible = !!p && !!p.pos && Math.hypot(p.pos.x - act.pos.x, p.pos.z - act.pos.z) > 1.5 && Math.hypot(p.pos.x - world.hole.tee.x, p.pos.z - world.hole.tee.z) > 1;
        m.userData.disc.visible = m.visible; if (!m.visible) return;
        const y = world.ground(p.pos.x, p.pos.z), r = clamp(camera.position.distanceTo(p.pos) * 0.006, 0.06, 0.4);
        m.material.color.set(p.color); m.position.set(p.pos.x, y + r, p.pos.z); m.scale.setScalar(r);
        m.userData.disc.material.color.set(p.color); m.userData.disc.position.set(p.pos.x, y + 0.03, p.pos.z); m.userData.disc.scale.setScalar(r * 3);
      });

      moveCamera(dt);
      // Nobody stands in front of the hole while the ball drops in.
      if (act.mode === 'holed' && !shot) {
        const e = camera.position, lx = pos.x - e.x, lz = pos.z - e.z, l = Math.hypot(lx, lz) || 1;
        for (const c of people.values()) { const x = c.group.position.x - e.x, z = c.group.position.z - e.z, along = (x * lx + z * lz) / l; if (along > -0.6 && along < l - 0.4 && Math.abs(x * lz - z * lx) / l < 0.95) c.group.visible = false; }
      }
      if (shot) { // a replay looks from its own side
        camera.position.set(shot.eye.x, Math.max(shot.eye.y, world.ground(shot.eye.x, shot.eye.z) + 0.35), shot.eye.z); camera.lookAt(shot.look.x, shot.look.y, shot.look.z);
        cam.snap = true;
      }

      // draw the ball larger than life, growing with distance
      const d = camera.position.distanceTo(pos), gone = act.mode === 'holed' || act.mode === 'water';
      const r = Math.max(putt ? 0.058 : 0.07, d * 0.0085) * (gone ? 1 - smooth(0.05, 0.3, doneTime) : 1);
      ballMesh.visible = r > 0.004; ballMesh.scale.setScalar(r || 1e-4);
      ballMesh.position.set(pos.x, pos.y + r - (gone ? doneTime * 0.8 : 0), pos.z);
      const gy = world.ground(pos.x, pos.z), h = Math.max(0, pos.y - gy);
      ballShade.visible = !gone && pos.y > gy - 0.02; ballShade.position.set(pos.x, gy + 0.03, pos.z);
      ballShade.scale.setScalar(Math.max(r * 1.45, d * 0.011) * (1 + h * 0.012));
      trail.update(ballMesh.position, act.flying && MOVING[act.mode] && vel.length() > 0.3, act.color, camera, dt, putt ? 0.1 : 0.9);
      const spot = comesDown ?? pos;
      landing.update(act.flying && !putt && !gone && !shot, spot, world.ground(spot.x, spot.z), act.color, camera, time);

      // aim line: to the cup for putts, a pointer of fixed length otherwise
      const dc = cupDist(act.pos);
      aimLine.update(!act.flying, act.pos, act.aim, putt ? clamp(dc * 1.25, 3, 45) : 13, putt ? 0.24 : 0.34, act.color, world.ground, putt && !act.flying ? puttWay(player?.need) : null);
      slopes.update(putt && !act.flying, world.hole, act.pos, world.ground, time);
      env.ball.value.copy(act.flying ? pos : act.pos);
      focus = act.flying ? pos : tmp2.copy(act.pos).addScaledVector(tmp.set(Math.sin(act.aim), 0, -Math.cos(act.aim)), 8);
      shade = act.flying ? 34 + Math.min(30, (pos.y - gy) * 0.8) : 26;
    }
    lastPhase = phase;
    for (const [id, c] of people) if (!c.used) { c.dispose(); people.delete(id); }

    // pin
    knock *= 1 - damp(2.2, dt); world.pin.rotation.x = Math.sin(time * 34) * 0.09 * knock;
    const pd = camera.position.distanceTo(world.pinGroup.position);
    const ps = clamp(pd / 36, 1, 4.4);
    world.pin.scale.set(lerp(1, ps, 0.8), ps, lerp(1, ps, 0.8));
    world.flag.rotation.y = lerpAngle(world.flag.rotation.y, Math.atan2(-w.y, w.x || 1e-3), damp(4, dt));
    world.marker.visible = pd > 32 && phase !== 'lobby';
    const ms = pd * 0.028; world.marker.scale.setScalar(ms);
    world.marker.position.y = 3.05 * ps + ms * (1.1 + Math.abs(Math.sin(time * 2.6)) * 0.9); world.marker.rotation.y = time * 1.6;

    // light and ambience follow the action
    const texel = shade * 2 / 2048, S = sun.shadow.camera;
    sun.target.position.set(Math.round(focus.x / texel) * texel, world.ground(focus.x, focus.z), Math.round(focus.z / texel) * texel);
    sun.position.copy(sun.target.position).addScaledVector(SUN, 90);
    if (Math.abs(S.right - shade) > 0.5) { S.left = S.bottom = -shade; S.right = S.top = shade; S.near = 5; S.far = 190; S.updateProjectionMatrix(); }
    sky.position.set(camera.position.x, 0, camera.position.z);
    sky.userData.update(dt, w);
    world.turn?.(dt, camera.position);
    camera.getWorldDirection(tmp); tmp.multiplyScalar(11).add(camera.position);
    petals.update(dt, w, tmp, world.ground(tmp.x, tmp.z), camera.position);
    particles.update(dt, w);
    if (getReady) return;
    if (cold && --cold === 0) { warmUp(); tuner.reset(); }
    draw(scene, camera, relaxed);
  }

  // The first time something is drawn the graphics card has to prepare it, which freezes the picture. The ball, its
  // trail and the sparks first show at the very moment of a hit, so everything hidden is drawn once in advance.
  let cold = 0, getReady = null;
  function warmUp() {
    const changed = [];
    scene.traverse((o) => {
      const was = { visible: o.visible, frustumCulled: o.frustumCulled, count: o.isInstancedMesh ? o.count : null };
      if (o.visible && !o.frustumCulled && was.count !== 0) return;
      changed.push([o, was]);
      o.visible = true; o.frustumCulled = false;
      if (was.count === 0) o.count = 1;
    });
    renderer.render(scene, camera);
    for (const [o, was] of changed) { o.visible = was.visible; o.frustumCulled = was.frustumCulled; if (was.count !== null) o.count = was.count; }
  }

  /** Also used by the plaza, which shares this canvas. */
  function draw(what, from, relaxed = false) {
    if (frames++ % (quality < 0.8 ? 3 : 2) === 0) renderer.shadowMap.needsUpdate = true;
    renderer.render(what, from);
    if (adaptive && !relaxed) tune(); else tuner.skip();
  }

  const lerpAngle = (a, b, t) => a + wrapAngle(b - a) * t;

  // ---- size and automatic quality ----
  let quality = 1, frames = 0;
  const tuner = createQuality();
  function tune() {
    if (tuner.tick()) { quality = tuner.value; thin(); resize(); }
  }
  // Fewer blades of grass on a computer that struggles.
  function thin() {
    const grass = scene.getObjectByName('grass');
    if (grass) grass.count = Math.round(grass.userData.full * quality * quality);
  }
  function resize() {
    const cw = canvas.clientWidth || innerWidth, ch = canvas.clientHeight || innerHeight;
    if (!cw || !ch) return;
    const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (cw * ch))) * quality;
    renderer.setPixelRatio(ratio); renderer.setSize(cw, ch, false);
    camera.aspect = cw / ch;
    // Keep the golfer in frame on narrow windows.
    camera.fov = camera.aspect >= 1.5 ? FOV : Math.min(80, 2 * Math.atan(Math.tan(FOV * Math.PI / 360) * 1.5 / camera.aspect) * 180 / Math.PI);
    camera.updateProjectionMatrix();
  }
  resize();

  // Where a person's name goes, as shares of the picture; null when they are out of view.
  function above(id) {
    const c = people.get(id);
    if (!c?.group.visible) return null;
    tmp.copy(c.group.position); tmp.y += 2.25; tmp.project(camera);
    return tmp.z < 1 && Math.abs(tmp.x) < 0.98 && Math.abs(tmp.y) < 0.95 ? { x: (tmp.x + 1) / 2, y: (1 - tmp.y) / 2 } : null;
  }

  /** Where the ball is in the picture, for the words beside it. */
  function ballAt() {
    if (!ballMesh.visible) return null;
    tmp.copy(pos).project(camera);
    return tmp.z < 1 && Math.abs(tmp.x) < 1 && Math.abs(tmp.y) < 1 ? { x: (tmp.x + 1) / 2, y: (1 - tmp.y) / 2 } : null;
  }

  return { setHole, update, resize, above, ballAt, draw, canvas, debug: { renderer, camera, scene } };
}
