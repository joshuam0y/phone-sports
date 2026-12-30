// Rackets and the racket-sport poses of the blocky characters.
import * as THREE from '../../vendor/three.module.js';
import { createCharacter } from '../scene-character.js';
import { leapHeight } from './rally-core.js';
import { armOf, armPose, bodyTurn, seenFrom } from '../arm-live.js';
import { clamp, damp, lerp, smooth, roundedBox, mergeColored } from '../scene-util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const at = (g, x, y, z) => g.translate(x, y, z);

/** Racket along +y from the grip; the face looks along z. `head` = distance from hand to sweet spot. */
export function makeRacket(sportId, color) {
  const group = new THREE.Group(), solid = [];
  let head = 0.5;
  const strings = (rx, ry, y, n) => {
    const p = [];
    for (let i = -n; i <= n; i++) {
      const a = i / (n + 0.6), h = Math.sqrt(1 - a * a);
      p.push(-0 + a * rx, y - h * ry, 0, a * rx, y + h * ry, 0, -h * rx, y + a * ry, 0, h * rx, y + a * ry, 0);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    group.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 })));
    const film = new THREE.Mesh(new THREE.CircleGeometry(1, 24).scale(rx, ry, 1).translate(0, y, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }));
    group.add(film);
  };
  if (sportId === 'tennis' || sportId === 'badminton') {
    const slim = sportId === 'badminton', rx = slim ? 0.145 : 0.19, ry = slim ? 0.18 : 0.24, y = slim ? 0.72 : 0.66, tube = slim ? 0.013 : 0.026;
    solid.push([at(new THREE.TorusGeometry(1, 0.1, 6, 28).scale(rx, ry, 1).scale(1, 1, tube * 10), 0, y, 0), color]);
    solid.push([at(new THREE.CylinderGeometry(0.03, 0.032, 0.26, 8), 0, 0.02, 0), '#20242e']);
    if (slim) solid.push([at(new THREE.CylinderGeometry(0.011, 0.013, 0.42, 6), 0, 0.34, 0), '#e8eef5']);
    else for (const s of [-1, 1]) solid.push([new THREE.CylinderGeometry(0.018, 0.018, 0.3, 6).rotateZ(s * -0.32).translate(s * 0.055, 0.29, 0), color]);
    strings(rx, ry, y, slim ? 5 : 4); head = y;
  } else if (sportId === 'pickleball') {
    solid.push([at(roundedBox(0.3, 0.38, 0.045, 0.022), 0, 0.35, 0), color], [at(roundedBox(0.24, 0.31, 0.052, 0.02), 0, 0.355, 0), '#fff6df'], [at(roundedBox(0.24, 0.07, 0.056, 0.02), 0, 0.33, 0), color],
      [at(new THREE.CylinderGeometry(0.029, 0.032, 0.24, 8), 0, 0.05, 0), '#20242e']);
    head = 0.36;
  } else {
    const disc = (r, h, z, c) => solid.push([new THREE.CylinderGeometry(r, r, h, 24).rotateX(Math.PI / 2).translate(0, 0.21, z), c]);
    disc(0.14, 0.018, 0, '#d9a566'); disc(0.138, 0.012, 0.014, '#e23b32'); disc(0.138, 0.012, -0.014, '#23262f');
    solid.push([at(roundedBox(0.05, 0.16, 0.04, 0.015), 0, 0.03, 0), '#c98b4a'], [at(roundedBox(0.055, 0.03, 0.045, 0.01), 0, -0.04, 0), color]);
    head = 0.21;
  }
  const mesh = new THREE.Mesh(mergeColored(solid, false), new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x555555, shininess: 40 }));
  mesh.castShadow = true; group.add(mesh);
  return { group, head };
}

const mixP = (o, a, b, t) => { o.pos.lerpVectors(a.pos, b.pos, t); o.axis.lerpVectors(a.axis, b.axis, t); return o; };
const P = (x, y, z, ax, ay, az) => ({ pos: V(x, y, z), axis: V(ax, ay, az) });
const X = V(), Y = V(), Z = V(), M = new THREE.Matrix4(), SH = V(), B = V();

export class RacketPlayer {
  constructor(sportId, p) {
    this.sportId = sportId; this.team = p.team; this.hand = p.left ? -1 : 1;
    this.char = createCharacter(p.avatar || undefined, p.color);
    this.group = this.char.group; if (sportId === 'tabletennis') this.group.scale.setScalar(0.84); // keeps the table in view
    this.body = this.char.body || this.group;
    this.rigged = typeof this.char.limb === 'function' && !!this.char.arms && !!this.char.upper; // the character may be a simpler one
    if (this.char.club) this.char.club.visible = false;
    if (this.char.ring) { this.char.ring.visible = true; this.char.ring.scale.setScalar(sportId === 'tabletennis' ? 0.75 : 1); }
    const r = makeRacket(sportId, p.color);
    this.racket = r.group; this.head = r.head; this.body.add(this.racket);
    this.phase = p.seat * 1.7; this.run = 0; this.yaw = p.team === 0 ? Math.PI : 0; this.group.rotation.y = this.yaw;
    this.cur = P(0, 1, 0.4, 0, 1, 0); this.goal = P(0, 1, 0.4, 0, 1, 0); this.first = true; this.mood = 0;
  }

  /** p: player state; ball: contact or ball position to reach for; prep 0..1; mood: 1 cheer, -1 sad. */
  update(p, { time, dt, ball, prep = 0, side = 1, high = false, serving = false, mood = 0 }) {
    const c = this.char, s = this.team === 0 ? 1 : -1, sp = Math.hypot(p.vx, p.vz);
    this.group.position.set(p.x, 0, p.z);
    this.hand = p.left ? -1 : 1; // may be changed during a match
    this.run += (clamp(sp / 4, 0, 1) - this.run) * damp(12, dt);
    this.mood += (mood - this.mood) * damp(6, dt);
    this.phase += dt * (4 + sp * 2.6);
    if (!this.rigged) { c.animate?.(mood > 0 ? 'cheer' : 'idle', time, dt); this.racket.position.set(-0.45 * this.hand, 0.9, 0.3); return; }
    // Seen from the character +z is forward and its right is -x.
    const side3 = -side, h3 = -this.hand, st = Math.sin(this.phase), run = this.run, joy = Math.max(0, this.mood), sad = Math.max(0, -this.mood);
    const sw = p.swing, since = sw ? time - sw.at : 9, swinging = sw && since < 0.75;
    let jump = Math.abs(Math.sin(time * 6.2 + this.phase * 0)) * 0.34 * joy + Math.abs(st) * 0.05 * run;
    const leap = leapHeight(p, time); jump += leap;
    let turn = 0, lean = 0.12 + 0.1 * run, crouch = 0.0;

    // The racket is where the player's phone is, all the time; only the hit itself is the game's.
    // The body turns with the phone: the hips most of the way, the shoulders the rest.
    const live = p.human && !p.bot && Math.abs(mood) < 0.3 ? armOf(p.id) : null, by = live ? bodyTurn(live, this.hand) : 0;
    this.by = (this.by ?? 0) + (by - (this.by ?? 0)) * damp(16, dt);
    const held = live && armPose(seenFrom(live, this.by * 0.65), this.hand);
    const ready = held ? P(...held.pos, ...held.axis) : P(h3 * 0.2, 1.0, 0.46, h3 * -0.35, 0.85, 0.35);
    let goal = ready, sharp = held ? 24 : 14;
    if (joy > 0.3) { goal = P(h3 * 0.5, 1.85, 0.05, h3 * 0.2 + Math.sin(time * 12) * 0.3, 1, 0); }
    else if (sad > 0.3) { goal = P(h3 * 0.42, 0.62, 0.1, 0, -1, 0.35); lean = 0.32; }
    const back = high ? P(h3 * 0.4, 1.62, -0.22, h3 * 0.1, -0.35, -0.9) : P(side3 * 0.55, 0.98, -0.2, side3 * 0.75, 0.55, -0.5);
    if (held) { turn = -this.by * 0.35; lean += live.f * 0.08 - Math.max(0, -live.f) * 0.14; crouch = Math.max(0, -live.y - 0.2) * 0.45; }
    if (held && !swinging) { if (!high && ball && ball.y < 0.7) crouch = Math.max(crouch, prep * (0.7 - ball.y) * 0.45); }
    else if (serving && !swinging) goal = this.sportId === 'tennis' ? mixP(P(0, 0, 0, 0, 0, 0), ready, P(h3 * 0.42, 1.55, -0.2, h3 * 0.1, 0.4, -0.8), prep) : P(h3 * 0.52, 0.85, -0.1, h3 * 0.3, -0.35, -0.6);
    else if (prep > 0 && !swinging) { goal = mixP(P(0, 0, 0, 0, 0, 0), ready, back, prep); turn = (high ? h3 : side3) * 0.55 * prep; if (!high && ball && ball.y < 0.7) crouch = prep * (0.7 - ball.y) * 0.45; }

    if (swinging) {
      const dir = sw.high ? h3 : -sw.side, k = smooth(-0.07, 0, since), f = smooth(0.03, 0.24, since), out = smooth(0.38, 0.75, since);
      const hit = this.hitPose(sw, dir);
      const follow = sw.high ? P(-h3 * 0.25, 0.75, 0.42, -h3 * 0.4, -0.75, 0.35) : P(-dir * 0.4, 1.42, 0.34, -dir * 0.65, 0.6, -0.35);
      const b2 = sw.under ? P(h3 * 0.46, 0.72, -0.3, h3 * 0.15, -0.75, -0.6) : sw.high ? P(h3 * 0.4, 1.62, -0.22, h3 * 0.1, -0.35, -0.9) : P(dir * 0.55, 0.98, -0.2, dir * 0.75, 0.55, -0.5);
      goal = P(0, 0, 0, 0, 0, 0); sharp = 60;
      if (held) mixP(goal, ready, hit, k * (1 - smooth(0.05, 0.2, since))); // the player's own swing: the racket only finds the ball on its way
      else { mixP(goal, b2, hit, k); mixP(goal, goal, follow, f); mixP(goal, goal, ready, out); turn = dir * lerp(0.55, -0.5, Math.max(k * 0.6, f)) * (1 - out); }
      if (sw.high && !leap) jump += Math.max(0, (this.hitY || 0) - 2.2) * (1 - smooth(0.05, 0.3, since));
      else if ((this.hitY || 1) < 0.7) crouch = (0.7 - this.hitY) * 0.45 * (1 - out);
    }
    const a = this.first ? 1 : damp(sharp, dt); this.first = false;
    mixP(this.cur, this.cur, goal, a);

    // Turn into the run a little, but keep facing the net.
    const vx = p.vx * s, yaw = (s > 0 ? Math.PI : 0) - clamp(vx * 0.12, -0.6, 0.6) * run * (swinging ? 0.3 : 1) - this.by * 0.65;
    this.yaw += (yaw - this.yaw) * damp(live ? 18 : 10, dt); this.group.rotation.y = this.yaw;
    const hip = 0.74 - crouch * 0.4;
    this.body.position.y = jump;
    c.upper.position.set(0, hip, 0); c.upper.rotation.set(lean + crouch * 0.9, turn, held ? live.x * 0.12 : 0);
    c.head.rotation.set(-lean * 0.6 - (high ? 0.35 * prep : 0) + sad * 0.35 - crouch * 0.5, -turn * 0.8, 0);
    c.m.legs.forEach((l, i) => {
      const k = i ? 1 : -1;
      l.position.y = hip; l.rotation.set(st * k * 0.75 * run + crouch * (i ? -0.7 : 0.7) + leap * (i ? 1.5 : 0.7), 0, k * (0.06 + 0.12 * (1 - run) + crouch * 0.25));
    });
    const main = c.arms[this.hand > 0 ? 0 : 1], off = c.arms[this.hand > 0 ? 1 : 0];
    // Keep the hand within reach of the shoulder.
    SH.set(main.s * 0.35, 0.53, 0).applyEuler(c.upper.rotation).add(c.upper.position);
    main.pos.copy(this.cur.pos).sub(SH).clampLength(0.2, 0.72).add(SH);
    c.limb(main, main.s * 0.7, -0.8, -0.4);
    Y.copy(this.cur.axis).normalize(); Z.set(0, 0.05, 1).addScaledVector(Y, -Y.z).normalize();
    if (Math.abs(Y.z) > 0.96) Z.set(0, 1, 0).addScaledVector(Y, -Y.y).normalize();
    X.crossVectors(Y, Z); Z.crossVectors(X, Y); this.racket.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z));
    this.racket.position.copy(main.pos);
    // The free hand balances, holds the ball for a serve, or joins the cheer.
    const swing = -st * main.s * 0.28 * run;
    if (joy > 0.3) off.pos.set(off.s * 0.5, 1.88, 0.08 + Math.sin(time * 13) * 0.08);
    else if (serving && ball) { B.copy(ball); this.body.worldToLocal(B); off.pos.set(B.x, Math.min(B.y - 0.06, 1.75), B.z); SH.set(off.s * 0.35, 1.27, 0); off.pos.sub(SH).clampLength(0.2, 0.72).add(SH); }
    else if (high && prep > 0.2) off.pos.set(off.s * 0.4, lerp(1.0, 1.85, prep), 0.35);
    else off.pos.set(off.s * 0.42, 0.98 - sad * 0.3, 0.32 * (1 - sad) + swing);
    c.limb(off, off.s * 0.8, -0.7, -0.4);
  }

  /** Racket meets the ball: remembered from the hit itself. */
  setHit(x, y, z) { this.hit = V(x, y, z); this.hitY = y; }
  hitPose(sw, dir) {
    this.body.updateWorldMatrix(true, false);
    B.copy(this.hit && this.hitFor === sw.at ? this.hit : V(this.group.position.x - (this.team ? -1 : 1) * dir * 0.8, sw.high ? 2.2 : 1, this.group.position.z - (this.team ? -1 : 1) * 0.4));
    this.body.worldToLocal(B);
    SH.set(-this.hand * 0.35, 1.27, 0.05);
    const axis = V().subVectors(B, SH), reach = axis.length(); axis.normalize();
    const pos = V().copy(SH).addScaledVector(axis, clamp(reach - this.head, 0.25, 0.7));
    return { pos, axis: V().subVectors(B, pos).normalize() };
  }
  setAvatar(avatar) { this.char.setAvatar?.(avatar); }
  dispose() {
    this.racket.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    this.racket.removeFromParent(); this.char.dispose?.();
  }
}
