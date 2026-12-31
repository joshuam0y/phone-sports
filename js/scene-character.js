// Soft round people built from avatar data. Local axes: +z faces the ball, +x points at the target, y up.
import * as THREE from '../vendor/three.module.js';
import { cleanAvatar, dressed } from './avatar.js';
import { armOf, armPose } from './arm-live.js';
import { clamp, lerp, smooth, damp, roundedBox, mergeColored } from './scene-util.js';
import { armParts, at, headParts, leaner, legParts, torsoParts } from './scene-outfit.js';
import { plush, soften } from './scene-round.js';
import { keep } from './look.js';
import { POSES } from './moves.js';

const ARM = 0.56;            // chest pivot to hands
const SEG = 0.36;            // upper arm and forearm length
const HIP = 0.74;
const CLUBS = {
  driver: { len: 1.12, lean: 0.3, behind: 0.17 },
  wood: { len: 1.06, lean: 0.32, behind: 0.15 },
  iron: { len: 0.96, lean: 0.36, behind: 0.12 },
  short: { len: 0.92, lean: 0.38, behind: 0.12 },
  wedge: { len: 0.88, lean: 0.4, behind: 0.12 },
  sand: { len: 0.86, lean: 0.41, behind: 0.12 },
  putter: { len: 0.76, lean: 0.46, behind: 0.13 },
};
// Overall size, body width and head size. Small golfers get relatively big heads.
const BUILDS = { small: [0.84, 1.16, 1.14], regular: [1, 1, 1], tall: [1.16, 0.9, 0.93] };

let paint = null, shine = null; // shared by every character on the page
const materials = () => {
  paint ||= keep(plush(new THREE.MeshLambertMaterial({ vertexColors: true })));
  shine ||= new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x999999, shininess: 50 });
};

// ---- clubs --------------------------------------------------------------
/** Clubs hang along -y from the grip; the face looks along +x and the toe along +z. */
function makeClub(id) {
  const g = new THREE.Group(), len = CLUBS[id].len;
  const mesh = (parts) => { const m = new THREE.Mesh(mergeColored(parts, false), shine); m.castShadow = true; return m; };
  g.add(mesh([
    [at(new THREE.CylinderGeometry(0.019, 0.014, len - 0.04, 8), 0, -len / 2 + 0.02, 0), '#e3e9f0'],
    [at(new THREE.CylinderGeometry(0.029, 0.023, 0.3, 8), 0, -0.02, 0), id === 'putter' ? '#d42a2a' : '#22252e'],
  ]));
  const p = [];
  if (id === 'driver' || id === 'wood') {
    const small = id === 'wood' ? 0.8 : 1; // a 3 wood is a smaller driver
    g.userData.small = small;
    p.push([at(new THREE.SphereGeometry(0.14, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.85, 0.85, 1.1), -0.03, 0.012, 0.07), '#20232b'],
      [at(roundedBox(0.03, 0.1, 0.23, 0.012), 0.078, 0.058, 0.07), '#ef342c'], [at(roundedBox(0.21, 0.03, 0.26, 0.012), -0.03, 0.014, 0.07), '#ef342c']);
  } else if (id === 'putter') {
    p.push([at(roundedBox(0.1, 0.065, 0.3, 0.015), 0, 0.036, 0.07), '#e3e9f0'], [at(roundedBox(0.1, 0.05, 0.14, 0.015), -0.08, 0.032, 0.07), '#ef342c'],
      [at(roundedBox(0.16, 0.012, 0.024, 0.005), -0.04, 0.072, 0.07), '#ffffff']);
  } else {
    const w = id === 'wedge' || id === 'sand';
    p.push([at(roundedBox(0.045, w ? 0.19 : 0.13, w ? 0.27 : 0.23, 0.018), 0, w ? 0.08 : 0.062, 0.08, 0, 0, w ? 0.75 : 0.35), id === 'sand' ? '#c9803a' : w ? '#f2a63a' : '#dbe3ec']);
  }
  g.userData.head = mesh(p); g.userData.head.position.y = -len; g.userData.head.scale.setScalar(g.userData.small ?? 1); g.add(g.userData.head);
  return g;
}

const X = new THREE.Vector3(1, 0, 0), UP = new THREE.Vector3(0, 1, 0);
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3();
const D = new THREE.Vector3(), basis = new THREE.Matrix4(), hands = new THREE.Vector3(), grip = new THREE.Vector3();

const MOST = 12500; // triangles

export class Character {
  constructor(avatar, color = '#ff5a36') {
    materials();
    this.group = new THREE.Group();
    this.body = new THREE.Group(); this.upper = new THREE.Group(); this.head = new THREE.Group();
    this.upper.position.y = HIP; this.head.position.y = 0.67;
    this.upper.add(this.head); this.body.add(this.upper); this.group.add(this.body);
    const mesh = (parent) => { const m = new THREE.Mesh(undefined, paint); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
    this.m = { torso: mesh(this.upper), head: mesh(this.head), legs: [mesh(this.body), mesh(this.body)] };
    this.m.legs.forEach((l, i) => l.position.set(i ? 0.16 : -0.16, HIP, 0));
    this.arms = [-1, 1].map((s) => ({ s, up: mesh(this.body), low: mesh(this.body), hand: mesh(this.body), pos: new THREE.Vector3() }));
    // Ring in the player's colour, so scores and characters are easy to match.
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.44, 0.57, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }));
    this.ring.position.y = 0.05; this.ring.visible = false; this.ring.renderOrder = 3; this.group.add(this.ring);
    this.clubs = {}; this.club = null; this.clubId = null;
    this.angle = 0; this.vel = 0; this.phase = Math.random() * 6; this.cheer = 0; this.cheerFor = 0; this.mood = 0; this.emoteName = null;
    this.color = color; this.setAvatar(avatar); this.setClub('iron');
    this.animate('idle', 0, 0);
  }

  setColor(color) { if (color && color !== this.color) { this.color = color; this.key = null; this.setAvatar(this.avatar); } }

  setAvatar(raw) {
    const av = cleanAvatar(raw), key = JSON.stringify(av);
    if (key === this.key) return;
    this.key = key; this.avatar = av;
    const c = this.color, look = dressed(av, c);
    [this.size, this.wide, this.headSize] = BUILDS[av.build];
    const w = this.wide;
    this.body.scale.setScalar(this.size); this.head.scale.setScalar(this.headSize);
    const set = (m, parts) => { m.geometry?.dispose(); m.geometry = mergeColored(parts, false); };
    const wear = (edge) => {
      set(this.m.head, soften(headParts(look, c), 'head', 1, 0, edge));
      set(this.m.torso, soften(torsoParts(look, c, w), 'torso', w, 0, edge));
      this.m.legs.forEach((l) => set(l, soften(legParts(look, c, w), 'leg', w, 0, edge)));
      for (const a of this.arms) { const [up, low, hand] = armParts(look, c, a.s, SEG); set(a.up, soften(up, 'up', w, SEG / 2, edge)); set(a.low, soften(low, 'low', w, SEG / 2, edge)); set(a.hand, soften(hand, 'hand', 1, 0, edge)); }
    };
    wear();
    if (this.triangles > MOST) { leaner(true); try { wear(0.3); } finally { leaner(false); } } // the heaviest of everything at once
    this.ring.material.color.set(c);
    this.solve();
  }

  /** How many triangles this person is made of. */
  get triangles() { return [this.m.head, this.m.torso, ...this.m.legs, ...this.arms.flatMap((a) => [a.up, a.low, a.hand])].reduce((n, m) => n + (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3, 0); }

  setClub(id) {
    if (!CLUBS[id]) id = 'iron';
    if (id === this.clubId) return;
    if (this.club) this.club.visible = false;
    this.clubId = id;
    this.club = this.clubs[id] || (this.clubs[id] = makeClub(id));
    if (!this.club.parent) this.body.add(this.club);
    this.club.visible = true;
    this.solve();
  }

  /** Swing plane for a ball `below` metres above the feet; returns the stance distance. */
  solve(ballAbove = 0) {
    const c = CLUBS[this.clubId] || CLUBS.iron, reach = ARM + c.len;
    this.lean = c.lean;
    this.pivotY = HIP + 0.56 * Math.cos(c.lean); this.pivotZ = 0.56 * Math.sin(c.lean) + 0.08;
    this.tilt = Math.acos(clamp(this.pivotY - (ballAbove + 0.01) / this.size, 0.5, reach * 0.985) / reach);
    return (this.pivotZ + Math.sin(this.tilt) * reach + 0.13 * Math.cos(this.tilt)) * this.size + 0.12;
  }

  /** Stand so that the club head rests just behind the ball. */
  address(pos, aim, ground) {
    // A left-hander stands on the other side of the ball, as a mirror image.
    const m = this.left ? -1 : 1, c = CLUBS[this.clubId], fx = Math.sin(aim), fz = -Math.cos(aim), rx = Math.cos(aim) * m, rz = Math.sin(aim) * m;
    this.body.scale.x = Math.abs(this.body.scale.x) * m;
    let off = 0.9, y = pos.y;
    for (let i = 0; i < 3; i++) {
      y = clamp(ground(pos.x - rx * off, pos.z - rz * off), pos.y - 0.35, pos.y + 0.35);
      off = this.solve(pos.y - y);
    }
    this.group.position.set(pos.x - rx * off - fx * c.behind, y, pos.z - rz * off - fz * c.behind);
    this.group.rotation.y = m * Math.PI / 2 - aim;
  }

  faceTo(x, z) { this.group.rotation.y = Math.atan2(x - this.group.position.x, z - this.group.position.z); }

  limb(arm, bx, by, bz) {
    const sh = v1.set(arm.s * (0.3 * this.wide + 0.05), 0.53, 0).applyEuler(this.upper.rotation).add(this.upper.position);
    const d = v2.subVectors(arm.pos, sh), len = d.length() || 1e-6;
    const half = len / 2, out = Math.sqrt(Math.max(0, SEG * SEG - half * half));
    const bend = v3.set(bx, by, bz); d.divideScalar(len);
    bend.addScaledVector(d, -bend.dot(d)).normalize();
    const elbow = v4.copy(sh).addScaledVector(d, half).addScaledVector(bend, out);
    const place = (m, a, b) => {
      m.position.addVectors(a, b).multiplyScalar(0.5);
      const l = v3.subVectors(b, a).length(); v3.divideScalar(l || 1);
      m.quaternion.setFromUnitVectors(UP, v3); m.scale.y = Math.max(1, l / SEG);
    };
    place(arm.up, sh, elbow); place(arm.low, elbow, arm.pos);
    arm.hand.position.copy(arm.pos);
  }

  /** Spring towards the latest network angle, so 20 Hz input looks fluid. */
  follow(target, dt, stiffness = 60) {
    for (let t = Math.min(dt, 0.1); t > 1e-6; t -= 1 / 240) {
      const h = Math.min(t, 1 / 240);
      this.vel += (stiffness * stiffness * (target - this.angle) - 2 * stiffness * this.vel) * h;
      this.angle += this.vel * h;
    }
  }

  /** Contract entry point: golf pose at an exact angle (degrees, backswing positive). */
  pose(swingAngle = 0, club) {
    if (club) this.setClub(club);
    this.angle = swingAngle; this.vel = 0;
    this.golfPose();
  }

  golfPose() {
    this.mood = 0; this.body.rotation.y = 0; this.body.position.x = 0;
    this.club.visible = true; this.body.position.y = 0;
    const putt = this.clubId === 'putter';
    const deg = clamp(this.angle, -200, 200), th = deg * Math.PI / 180;
    const armTh = putt ? th : Math.sign(th) * Math.min(Math.abs(th) * 0.68, 1.95);
    const turn = putt ? 0.12 : 0.5;
    const rise = putt ? 0 : smooth(20, 130, -deg); // stand up through the finish
    const lean = lerp(this.lean, 0.02, rise);
    this.upper.rotation.set(lean, -armTh * turn, 0);
    this.upper.position.set(lerp(0, 0.1, rise) - (putt ? 0 : smooth(20, 120, deg) * 0.04), HIP, 0);
    this.m.legs[0].rotation.set(-0.05 + rise * 0.35, -armTh * 0.15, -0.1 + 0.04 * rise);
    this.m.legs[1].rotation.set(-0.05, -armTh * 0.1, 0.1 - 0.05 * rise);
    // Eyes stay on the ball until the finish, then follow the shot.
    this.head.rotation.set(lerp(0.36, -0.12, rise), armTh * turn * (1 - rise) + rise * 0.75, 0);
    const T = lerp(this.tilt, this.tilt * 0.8, rise);
    D.set(0, -Math.cos(T), Math.sin(T));
    hands.set(this.upper.position.x, this.pivotY + rise * 0.03, this.pivotZ - rise * 0.12)
      .addScaledVector(D, Math.cos(armTh) * ARM).addScaledVector(X, -Math.sin(armTh) * ARM);
    const up = v3.copy(D).multiplyScalar(-Math.cos(th)).addScaledVector(X, Math.sin(th));
    const face = v4.copy(D).multiplyScalar(Math.sin(th)).addScaledVector(X, Math.cos(th));
    basis.makeBasis(face, up, v1.crossVectors(face, up));
    this.club.quaternion.setFromRotationMatrix(basis);
    this.club.position.copy(hands);
    this.club.userData.head.rotation.x = this.tilt;
    grip.copy(up).multiplyScalar(0.065);
    for (const a of this.arms) { a.pos.copy(hands).addScaledVector(grip, a.s); this.limb(a, a.s * 0.5, -1, -0.25); }
  }

  /** mode: 'golf' | 'idle' | 'wave' | 'cheer' or any pose in moves.js */
  animate(mode, time, dt) {
    this.cheerFor = mode === 'cheer' ? this.cheerFor + dt : 0;
    if (this.cheerFor > 2.6) mode = 'dance'; // whoever has won for a while starts to dance
    const acting = Object.hasOwn(POSES, mode);
    if (acting && (mode !== this.emoteName || this.mood < 0.02)) { this.emoteName = mode; this.emoteFor = 0; } // from its first step, so two people keep time
    this.emoteFor = (this.emoteFor ?? 0) + dt;
    this.mood += ((acting ? 1 : 0) - this.mood) * damp(10, dt);
    this.cheer += ((mode === 'cheer' ? 1 : 0) - this.cheer) * damp(9, dt);
    if (mode === 'golf') return this.golfPose();
    const t = time + this.phase, k = this.cheer, breathe = Math.sin(t * 1.9) * 0.014;
    this.club.visible = false; this.body.rotation.y = 0; this.body.position.x = 0;
    this.body.position.y = Math.abs(Math.sin(t * 6.5)) * 0.32 * k;
    this.upper.position.set(0, HIP, 0);
    this.upper.rotation.set(breathe, Math.sin(t * 0.7) * 0.06, Math.sin(t * 0.9) * 0.02);
    this.head.rotation.set(-0.1 * k, Math.sin(t * 0.5) * 0.16 * (1 - k), Math.sin(t * 0.8) * 0.03);
    this.m.legs[0].rotation.set(0, 0, -0.02 - 0.1 * k); this.m.legs[1].rotation.set(0, 0, 0.02 + 0.1 * k);
    for (const a of this.arms) {
      const wave = mode === 'wave' && a.s > 0;
      const sway = Math.sin(t * (wave ? 8 : 13) + a.s) * 0.1;
      if (wave) a.pos.set(0.66 + sway, 1.68, 0.12);
      else a.pos.set(a.s * lerp(0.36 * this.wide + 0.07, 0.52 + sway, k), lerp(0.58 + breathe, 1.9, k), lerp(0.08, 0.1, k));
      this.limb(a, a.s, wave ? -1 : 0, -0.4);
    }
    if (mode === 'idle') this.reach(dt);
    if (this.mood > 0.01 && this.emoteName) this.act(POSES[this.emoteName](this.emoteFor), this.mood);
  }

  /** The hand goes where the player's phone points (arm-live.js). `who` is set by the scene; without news from a phone nothing changes. */
  reach(dt) {
    const live = this.who ? armOf(this.who) : null;
    this.held = (this.held ?? 0) + ((live ? 1 : 0) - (this.held ?? 0)) * damp(8, dt);
    if (live) { const p = armPose(live, this.handed ?? 1).pos; (this.at ??= new THREE.Vector3(...p)).lerp(v4.set(...p), damp(20, dt)); }
    if (this.held < 0.01 || !this.at) return;
    const a = this.arms[(this.handed ?? 1) > 0 ? 0 : 1], sh = v1.set(a.s * 0.35, 0.53, 0).applyEuler(this.upper.rotation).add(this.upper.position);
    a.pos.lerp(this.at, this.held).sub(sh).clampLength(0.2, 0.72).add(sh);
    this.limb(a, a.s, -0.5, -0.4);
  }

  /** Blend from the idle pose into an emote. */
  act({ x = 0, y = 0, turn: round = 0, up = [0, 0, 0], head = [0, 0, 0], legs = [[0, 0], [0, 0]], hands: to, bend = [1, 0, -0.4] }, k) {
    this.body.position.y = lerp(this.body.position.y, y * this.size, k); this.body.position.x = x * this.size * k; this.body.rotation.y = round * k;
    const turn = (o, [x, yy, z]) => o.rotation.set(lerp(o.rotation.x, x, k), lerp(o.rotation.y, yy, k), lerp(o.rotation.z, z, k));
    turn(this.upper, up); turn(this.head, head);
    this.m.legs.forEach((l, i) => turn(l, [legs[i][0], 0, legs[i][1]]));
    this.arms.forEach((a, i) => { v4.set(...to[i]); a.pos.lerp(v4, k); this.limb(a, a.s * bend[0], bend[1], bend[2]); });
  }

  /** On top of animate('idle'): walking, at 0..1 of full speed. */
  stride(time, speed) {
    const swing = Math.sin(time * 11 + this.phase) * 0.75 * speed;
    this.m.legs[0].rotation.x = swing; this.m.legs[1].rotation.x = -swing;
    this.body.position.y += Math.abs(Math.cos(time * 11 + this.phase)) * 0.05 * speed;
    this.upper.rotation.x += 0.1 * speed;
    for (const a of this.arms) { if ((this.held ?? 0) > 0.5 && a === this.arms[(this.handed ?? 1) > 0 ? 0 : 1]) continue; // it follows the phone
      a.pos.z += -a.s * swing * 0.45; this.limb(a, a.s, 0, -0.4); }
  }

  dispose() {
    this.group.traverse((o) => o.geometry?.dispose());
    this.ring.material.dispose(); this.group.removeFromParent();
  }
}

export function createCharacter(avatar, color) { return new Character(avatar, color); }

/** Turning character on a transparent canvas, for the phone page. */
export function createAvatarPreview(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 0.1, 20);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9c7a8, 2.1));
  const sun = new THREE.DirectionalLight(0xfff4e0, 1.9); sun.position.set(-2, 3, 4); scene.add(sun);
  const who = new Character(undefined); scene.add(who.group);
  const shade = new THREE.Mesh(new THREE.CircleGeometry(0.55, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x12321f, transparent: true, opacity: 0.18 }));
  scene.add(shade);
  let raf = 0, last = 0, time = 0, turn = 0, wave = 1.6, dead = false;
  const resize = () => {
    const w = canvas.clientWidth || 300, h = canvas.clientHeight || 300;
    renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Fit the tallest build with a hat, or its width on narrow canvases.
    const d = Math.max(2.95 / 2, 1.8 / 2 / camera.aspect) / Math.tan(14 * Math.PI / 180);
    camera.position.set(0, 1.45, d); camera.lookAt(0, 1.24, 0); camera.updateProjectionMatrix();
  };
  const loop = (now) => {
    if (dead) return;
    raf = requestAnimationFrame(loop);
    if (now - last < 30) return; // about 30 fps saves battery
    const dt = Math.min(0.1, (now - last) / 1000); last = now; time += dt;
    wave -= dt;
    if (wave < 0) turn += dt * 0.7;
    who.group.rotation.y = turn;
    who.animate(wave > 0 ? 'wave' : 'idle', time, dt);
    renderer.render(scene, camera);
  };
  // Small pictures of choices: drawn in a corner of this canvas, copied, and painted over at once, because phones allow only a few 3D canvases.
  let extra = null, face = null;
  const HEAD = ['hair', 'hat', 'face', 'glasses', 'beard'], VIEW = { hat: [0.3, 1.5], hair: [0.22, 1.32], face: [0.22, 0.92], glasses: [0.24, 0.92], beard: [0.12, 1.1], top: [1.02, 1.3], extra: [1.08, 1.5], bottom: [0.45, 1.1], shoes: [0.2, 0.72], costume: [1.02, 2.3], build: [1.12, 2.6] };
  function picture(avatar, part, target, color) {
    const [y, tall] = VIEW[part] ?? VIEW.costume, head = HEAD.includes(part), side = Math.min(target.width, canvas.width, canvas.height), ratio = renderer.getPixelRatio(), small = side / ratio;
    if (head) {
      face ??= new THREE.Mesh(new THREE.BufferGeometry(), paint); face.geometry.dispose(); face.geometry = mergeColored(soften(headParts(cleanAvatar(avatar), color ?? who.color), 'head'), false); scene.add(face);
    } else { extra ??= new Character(undefined); if (color) extra.setColor(color); extra.setAvatar(avatar); extra.animate('idle', 0, 0); scene.add(extra.group); }
    const it = head ? face : extra.group; it.rotation.y = part === 'shoes' ? 0.7 : part === 'extra' ? 2.5 : -0.35;
    who.group.visible = shade.visible = false;
    const cam = new THREE.PerspectiveCamera(20, 1, 0.1, 30), d = tall / 2 / Math.tan(10 * Math.PI / 180); cam.position.set(0, y + tall * 0.08, d); cam.lookAt(0, y, 0);
    renderer.setScissorTest(true); renderer.setViewport(0, 0, small, small); renderer.setScissor(0, 0, small, small); renderer.render(scene, cam);
    const g = target.getContext('2d'); g.clearRect(0, 0, target.width, target.height); g.drawImage(canvas, 0, canvas.height - side, side, side, 0, 0, target.width, target.height);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, canvas.width / ratio, canvas.height / ratio);
    scene.remove(it); who.group.visible = shade.visible = true; renderer.render(scene, camera);
  }
  // Its box changes with what is under it, not only with the window: without this the person is stretched.
  const box = globalThis.ResizeObserver && new ResizeObserver(() => { if (!dead && canvas.clientWidth && canvas.clientHeight) { resize(); renderer.render(scene, camera); } }); box?.observe(canvas);
  resize(); raf = requestAnimationFrame(loop);
  return {
    picture,
    setAvatar(avatar, color) { who.setColor(color); who.setAvatar(avatar); },
    resize,
    dispose() {
      if (dead) return;
      dead = true; box?.disconnect(); cancelAnimationFrame(raf);
      extra?.dispose(); face?.geometry.dispose();
      who.dispose(); shade.geometry.dispose(); shade.material.dispose();
      renderer.dispose(); renderer.forceContextLoss(); // phones allow few contexts; use a new canvas for the next preview
    },
  };
}
