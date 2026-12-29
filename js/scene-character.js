// Blocky golfer built from avatar data. Local axes: +z faces the ball, +x points at the target, y up.
import * as THREE from '../vendor/three.module.js';
import { cleanAvatar } from './avatar.js';
import { clamp, lerp, smooth, damp, roundedBox, mergeColored } from './scene-util.js';

const ARM = 0.56;            // chest pivot to hands
const SEG = 0.36;            // upper arm and forearm length
const HIP = 0.74;
const CLUBS = {
  driver: { len: 1.12, lean: 0.3, behind: 0.17 },
  iron: { len: 0.96, lean: 0.36, behind: 0.12 },
  wedge: { len: 0.88, lean: 0.4, behind: 0.12 },
  putter: { len: 0.76, lean: 0.46, behind: 0.13 },
};
// Overall size, body width and head size. Small golfers get relatively big heads.
const BUILDS = { small: [0.84, 1.16, 1.14], regular: [1, 1, 1], tall: [1.16, 0.9, 0.93] };

let paint = null, shine = null; // shared by every character on the page
const materials = () => {
  paint ||= new THREE.MeshLambertMaterial({ vertexColors: true });
  shine ||= new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x999999, shininess: 50 });
};
const tint = (c, k) => new THREE.Color(c).multiplyScalar(k);
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);
const at = (geo, x, y, z, rx = 0, ry = 0, rz = 0) => {
  if (rx) geo.rotateX(rx); if (ry) geo.rotateY(ry); if (rz) geo.rotateZ(rz);
  return geo.translate(x, y, z);
};
const ball = (r, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 14, 10).scale(sx, sy, sz);

// ---- head ---------------------------------------------------------------
// The head box spans y 0..0.46; hats start at y 0.33.
function headParts(av, color) {
  const parts = [], add = (g, c) => parts.push([g, c]);
  const { skin, hat, face, glasses } = av;
  const blush = mix(skin, '#ff5d5d', 0.32), ink = '#1b1d24';
  add(at(roundedBox(0.48, 0.46, 0.44, 0.11, 4), 0, 0.23, 0), skin);
  for (const s of [-1, 1]) add(at(ball(0.065, 0.6, 1, 0.8), s * 0.25, 0.21, -0.01), tint(skin, 0.93));
  add(at(ball(0.036, 1, 0.9, 1), 0, 0.185, 0.23), tint(skin, 0.88));

  // face
  const F = 0.222;
  const eye = (s, r, sy, y = 0.245) => { add(at(ball(r, 0.8, sy, 0.45), s * 0.095, y, F), ink); add(at(ball(r * 0.33), s * 0.095 - 0.012, y + r * sy * 0.42, F + r * 0.4), '#ffffff'); };
  const brow = (s, y, tilt, h = 0.026) => add(at(roundedBox(0.12, h, 0.035, 0.01), s * 0.098, y, F + 0.008, 0, 0, s * tilt), av.hair === 'none' ? '#3a2a22' : tint(av.hairColor, 0.8));
  if (face === 'smile') {
    for (const s of [-1, 1]) { eye(s, 0.044, 1.3); brow(s, 0.333, 0.06, 0.022); add(at(ball(0.04, 1, 0.65, 0.3), s * 0.16, 0.155, F - 0.012), blush); }
    add(at(new THREE.CylinderGeometry(0.09, 0.09, 0.024, 18, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), 0, 0.135, F + 0.002), '#8c1f2b');
    add(at(roundedBox(0.155, 0.026, 0.03, 0.008), 0, 0.123, F + 0.004), '#ffffff');
  } else if (face === 'cool') {
    for (const s of [-1, 1]) {
      eye(s, 0.042, 1);
      add(at(roundedBox(0.105, 0.045, 0.05, 0.012), s * 0.095, 0.272, F + 0.004), tint(skin, 0.9)); // heavy lids
    }
    brow(-1, 0.312, 0.04); brow(1, 0.338, 0.22);
    add(at(roundedBox(0.13, 0.026, 0.03, 0.012), 0.03, 0.105, F + 0.002, 0, 0, 0.28), '#7a2430');
  } else if (face === 'determined') {
    for (const s of [-1, 1]) { eye(s, 0.04, 1, 0.232); brow(s, 0.292, 0.42, 0.042); }
    add(at(roundedBox(0.17, 0.062, 0.028, 0.015), 0, 0.098, F), ink);
    for (let i = -1; i <= 1; i++) add(at(roundedBox(0.043, 0.038, 0.03, 0.006), i * 0.048, 0.098, F + 0.004), '#ffffff');
  } else {
    for (const s of [-1, 1]) {
      add(at(ball(0.068, 1, 1.08, 0.4), s * 0.098, 0.24, F), '#ffffff');
      add(at(ball(0.032, 1, 1, 0.5), s * 0.098, 0.24, F + 0.02), ink);
      brow(s, 0.348, -0.22, 0.022);
    }
    add(at(ball(0.052, 0.85, 1.2, 0.4), 0, 0.083, F), '#7a1c28');
  }

  if (glasses !== 'none') {
    const y = face === 'determined' ? 0.235 : 0.242, z = F + 0.045;
    for (const s of [-1, 1]) {
      if (glasses === 'round') add(at(new THREE.TorusGeometry(0.083, 0.014, 8, 22), s * 0.1, y, z), '#c8322b');
      else { add(at(roundedBox(0.185, 0.12, 0.035, 0.03), s * 0.1, y, z), '#14161d'); add(at(roundedBox(0.07, 0.016, 0.01, 0.004), s * 0.1 - 0.025, y + 0.028, z + 0.018, 0, 0, 0.5), '#9fc4ea'); }
      add(at(roundedBox(0.09, 0.024, 0.024, 0.008), s * 0.218, y + 0.01, z), glasses === 'round' ? '#c8322b' : '#14161d');
      add(at(roundedBox(0.02, 0.026, 0.27, 0.008), s * 0.253, y + 0.01, z - 0.13), glasses === 'round' ? '#c8322b' : '#14161d');
    }
    add(at(roundedBox(0.05, 0.02, 0.022, 0.008), 0, y + 0.012, z), glasses === 'round' ? '#c8322b' : '#14161d');
  }

  // hair: pieces above the hat line are only added when the hat leaves room for them
  const H = av.hairColor, H2 = tint(H, 0.86), closed = hat === 'cap' || hat === 'bucket', open = hat === 'none' || hat === 'visor';
  if (av.hair !== 'none') {
    if (!closed) add(at(roundedBox(0.53, 0.2, 0.5, 0.095, 4), 0, 0.41, -0.012), H);
    const deep = av.hair === 'long';
    add(at(roundedBox(0.52, deep ? 0.66 : 0.3, 0.15, 0.06), 0, deep ? 0.02 : 0.21, -0.2), H);
    for (const s of [-1, 1]) add(at(roundedBox(0.075, deep ? 0.52 : 0.2, deep ? 0.24 : 0.2, 0.034), s * 0.255, deep ? 0.09 : 0.27, deep ? -0.02 : -0.05), H);
    if (av.hair === 'short' && open) {
      add(at(roundedBox(0.34, 0.1, 0.14, 0.045), 0.06, 0.43, 0.19, 0.25, 0, -0.16), H2);
      if (hat === 'none') add(at(roundedBox(0.4, 0.09, 0.34, 0.044), 0.03, 0.51, 0.02, 0.1, 0, -0.08), H);
    }
    if (deep && open) for (const s of [-1, 1]) add(at(roundedBox(0.2, 0.09, 0.09, 0.04), s * 0.14, 0.395, 0.215, 0, 0, s * -0.45), H2);
    if (av.hair === 'spiky') {
      const spike = (x, y, z, rx, rz, l = 0.24, r = 0.085) => add(at(new THREE.ConeGeometry(r, l, 6).translate(0, l / 2, 0), x, y, z, rx, 0, rz), l > 0.2 ? H : H2);
      if (open) {
        for (const [x, z, h] of [[0, 0.1, 0.3], [-0.15, 0.06, 0.27], [0.15, 0.06, 0.27], [-0.09, -0.1, 0.29], [0.1, -0.1, 0.29], [0, -0.01, 0.34]]) spike(x, 0.45, z, z * 2.2, -x * 3, h, 0.1);
        for (const s of [-1, 1]) spike(s * 0.2, 0.4, -0.08, -0.2, s * -1.15, 0.24, 0.09);
      }
      for (const s of [-1, 1]) spike(s * 0.23, 0.22, -0.16, -0.6, s * -1.5, 0.19, 0.075);
      for (const x of [-0.13, 0, 0.13]) spike(x, 0.17, -0.22, -1.9, 0, 0.19, 0.08);
    }
    if (av.hair === 'bun') {
      const [y, z] = open ? [0.61, -0.08] : [0.17, -0.36];
      add(at(ball(0.145, 1, 0.92, 1), 0, y, z), H);
      add(at(new THREE.TorusGeometry(0.085, 0.028, 8, 16).rotateX(open ? Math.PI / 2 : 0), 0, open ? y - 0.105 : y, open ? z : z + 0.09), color);
    }
    if (av.hair === 'afro') {
      const puff = (r, x, y, z) => add(at(new THREE.IcosahedronGeometry(r, 2), x, y, z), H);
      if (hat === 'none') { puff(0.37, 0, 0.47, -0.09); for (const s of [-1, 1]) puff(0.2, s * 0.27, 0.32, -0.1); puff(0.24, 0, 0.2, -0.24); }
      else {
        for (const s of [-1, 1]) { puff(0.15, s * 0.29, 0.165, -0.08); puff(0.145, s * 0.2, 0.12, -0.24); }
        puff(0.17, 0, 0.14, -0.26);
        if (hat === 'visor') { puff(0.25, 0, 0.55, -0.04); for (const s of [-1, 1]) puff(0.17, s * 0.15, 0.51, -0.03); }
      }
    }
  }

  // hats, in the player's colour
  const dark = tint(color, 0.72);
  if (hat === 'cap') {
    add(at(new THREE.SphereGeometry(0.335, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.78, 0.97), 0, 0.325, -0.015), color);
    add(at(new THREE.CylinderGeometry(0.338, 0.338, 0.05, 22).scale(1, 1, 0.97), 0, 0.335, -0.015), dark);
    add(at(roundedBox(0.42, 0.04, 0.32, 0.019), 0, 0.33, 0.4, 0.16), dark);
    add(at(ball(0.04, 1, 0.6, 1), 0, 0.592, -0.015), '#ffffff');
    add(at(roundedBox(0.15, 0.11, 0.03, 0.014), 0, 0.45, 0.283, -0.38), '#ffffff');
  } else if (hat === 'visor') {
    add(at(roundedBox(0.565, 0.1, 0.54, 0.048, 4), 0, 0.365, -0.012), color);
    add(at(roundedBox(0.5, 0.036, 0.3, 0.017), 0, 0.345, 0.38, 0.2), dark);
    add(at(roundedBox(0.2, 0.05, 0.02, 0.008), 0, 0.37, 0.263), '#ffffff');
  } else if (hat === 'bucket') {
    add(at(new THREE.CylinderGeometry(0.29, 0.345, 0.26, 22), 0, 0.485, -0.02), color);
    add(at(ball(0.29, 1, 0.16, 1), 0, 0.613, -0.02), color);
    add(at(new THREE.CylinderGeometry(0.352, 0.354, 0.055, 22), 0, 0.39, -0.02), '#fff6df');
    const brim = new THREE.CylinderGeometry(0.345, 0.47, 0.075, 24, 1, true);
    add(at(brim, 0, 0.345, -0.02), dark);
    const under = new THREE.CylinderGeometry(0.335, 0.46, 0.075, 24, 1, true); under.index.array.reverse(); under.computeVertexNormals();
    add(at(under, 0, 0.334, -0.02), tint(color, 0.5));
  } else if (hat === 'crown') {
    const gold = '#ffc928', y = av.hair === 'none' ? 0.44 : 0.49;
    add(at(new THREE.CylinderGeometry(0.275, 0.255, 0.13, 24), 0, y + 0.03, 0), gold);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + Math.PI / 6, sx = Math.sin(a), cz = Math.cos(a);
      add(at(new THREE.ConeGeometry(0.13, 0.2, 4).scale(1, 1, 0.45), sx * 0.24, y + 0.18, cz * 0.24, 0, a), gold);
      add(at(ball(0.04), sx * 0.242, y + 0.285, cz * 0.242), '#fff3b0');
      if (i !== 5 && i !== 0) add(at(ball(0.045, 1, 1, 0.6), sx * 0.265, y + 0.035, cz * 0.265, 0, 0), i % 2 ? '#ffffff' : color);
    }
    add(at(ball(0.06, 1, 1, 0.6), 0, y + 0.035, 0.268), color);
  }
  return parts;
}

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
  if (id === 'driver') {
    p.push([at(new THREE.SphereGeometry(0.14, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.85, 0.85, 1.1), -0.03, 0.012, 0.07), '#20232b'],
      [at(roundedBox(0.03, 0.1, 0.23, 0.012), 0.078, 0.058, 0.07), '#ef342c'], [at(roundedBox(0.21, 0.03, 0.26, 0.012), -0.03, 0.014, 0.07), '#ef342c']);
  } else if (id === 'putter') {
    p.push([at(roundedBox(0.1, 0.065, 0.3, 0.015), 0, 0.036, 0.07), '#e3e9f0'], [at(roundedBox(0.1, 0.05, 0.14, 0.015), -0.08, 0.032, 0.07), '#ef342c'],
      [at(roundedBox(0.16, 0.012, 0.024, 0.005), -0.04, 0.072, 0.07), '#ffffff']);
  } else {
    const w = id === 'wedge';
    p.push([at(roundedBox(0.045, w ? 0.19 : 0.13, w ? 0.27 : 0.23, 0.018), 0, w ? 0.08 : 0.062, 0.08, 0, 0, w ? 0.75 : 0.35), w ? '#f2a63a' : '#dbe3ec']);
  }
  g.userData.head = mesh(p); g.userData.head.position.y = -len; g.add(g.userData.head);
  return g;
}

const X = new THREE.Vector3(1, 0, 0), UP = new THREE.Vector3(0, 1, 0);
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3();
const D = new THREE.Vector3(), basis = new THREE.Matrix4(), hands = new THREE.Vector3(), grip = new THREE.Vector3();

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
    this.angle = 0; this.vel = 0; this.phase = Math.random() * 6; this.cheer = 0;
    this.color = color; this.setAvatar(avatar); this.setClub('iron');
    this.animate('idle', 0, 0);
  }

  setColor(color) { if (color && color !== this.color) { this.color = color; this.key = null; this.setAvatar(this.avatar); } }

  setAvatar(raw) {
    const av = cleanAvatar(raw), key = JSON.stringify(av);
    if (key === this.key) return;
    this.key = key; this.avatar = av;
    const { shirt, pants, skin } = av, c = this.color;
    [this.size, this.wide, this.headSize] = BUILDS[av.build];
    const w = this.wide;
    this.body.scale.setScalar(this.size); this.head.scale.setScalar(this.headSize);
    const set = (m, parts) => { m.geometry?.dispose(); m.geometry = mergeColored(parts, false); };
    set(this.m.head, headParts(av, c));
    set(this.m.torso, [
      [at(roundedBox(0.6 * w, 0.6, 0.34 * w, 0.075), 0, 0.35, 0), shirt],
      [at(roundedBox(0.575 * w, 0.1, 0.325 * w, 0.03), 0, 0.03, 0), tint(pants, 0.6)],
      [at(roundedBox(0.09, 0.075, 0.03, 0.01), 0, 0.03, 0.165 * w), '#ffd23c'],
      [at(roundedBox(0.3, 0.075, 0.29, 0.03), 0, 0.655, 0.01), c],
      [at(roundedBox(0.1, 0.2, 0.02, 0.009), 0, 0.55, 0.168 * w), c],
      [at(roundedBox(0.2, 0.12, 0.2, 0.05), 0, 0.68, 0), tint(skin, 0.9)],
    ]);
    this.m.legs.forEach((l) => set(l, [
      [at(roundedBox(0.26 * w, 0.7, 0.29 * w, 0.06), 0, -0.33, 0), pants],
      [at(roundedBox(0.27 * w, 0.1, 0.41, 0.045), 0, -0.665, 0.05), c],
      [at(roundedBox(0.275 * w, 0.045, 0.42, 0.02), 0, -0.716, 0.05), '#ffffff'],
    ]));
    for (const a of this.arms) {
      set(a.up, [[roundedBox(0.185, SEG + 0.13, 0.185, 0.06), shirt]]);
      set(a.low, [[roundedBox(0.145, SEG + 0.08, 0.145, 0.055), skin]]);
      set(a.hand, [[roundedBox(0.18, 0.18, 0.18, 0.07), a.s > 0 ? c : skin]]);
    }
    this.ring.material.color.set(c);
    this.solve();
  }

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

  /** mode: 'golf' | 'idle' | 'wave' | 'cheer' */
  animate(mode, time, dt) {
    this.cheer += ((mode === 'cheer' ? 1 : 0) - this.cheer) * damp(9, dt);
    if (mode === 'golf') return this.golfPose();
    const t = time + this.phase, k = this.cheer, breathe = Math.sin(t * 1.9) * 0.014;
    this.club.visible = false;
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
  }

  /** On top of animate('idle'): walking, at 0..1 of full speed. */
  stride(time, speed) {
    const swing = Math.sin(time * 11 + this.phase) * 0.75 * speed;
    this.m.legs[0].rotation.x = swing; this.m.legs[1].rotation.x = -swing;
    this.body.position.y += Math.abs(Math.cos(time * 11 + this.phase)) * 0.05 * speed;
    this.upper.rotation.x += 0.1 * speed;
    for (const a of this.arms) { a.pos.z += -a.s * swing * 0.45; this.limb(a, a.s, 0, -0.4); }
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
  resize(); raf = requestAnimationFrame(loop);
  return {
    setAvatar(avatar) { who.setAvatar(avatar); },
    resize,
    dispose() {
      if (dead) return;
      dead = true; cancelAnimationFrame(raf);
      who.dispose(); shade.geometry.dispose(); shade.material.dispose();
      renderer.dispose(); renderer.forceContextLoss(); // phones allow few contexts; use a new canvas for the next preview
    },
  };
}
