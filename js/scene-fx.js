// Ball trail, aim line, wind-blown petals and short particle effects.
import * as THREE from '../vendor/three.module.js';
import { surfaceAt } from './course.js';
import { CATCH, slope } from './physics.js';
import { clamp, lerp, smooth } from './scene-util.js';

const MAX = 360;
export class Particles {
  constructor(scene) {
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ emissive: 0x333333 }), MAX);
    this.mesh.frustumCulled = false; this.mesh.count = 0;
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
    this.list = []; this.o = new THREE.Object3D();
    this.rings = [0, 1, 2].map(() => {
      const r = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }));
      r.visible = false; r.userData.t = 9; scene.add(r); return r;
    });
    scene.add(this.mesh);
  }
  clear() { this.list.length = 0; for (const r of this.rings) { r.userData.t = 9; r.visible = false; } }
  emit(n, p, o) {
    for (let i = 0; i < n; i++) {
      if (this.list.length >= MAX) this.list.shift();
      const a = Math.random() * 6.283, s = o.speed * (0.4 + Math.random() * 0.6);
      this.list.push({
        x: p.x, y: p.y + 0.05, z: p.z, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: o.up * (0.5 + Math.random() * 0.6),
        g: o.gravity ?? 9, drag: o.drag ?? 0.6, size: o.size * (0.6 + Math.random() * 0.8), life: o.life * (0.7 + Math.random() * 0.5), t: -(o.delay || 0) * Math.random(),
        flat: o.flat || 1, spin: Math.random() * 12 - 6, rot: Math.random() * 6, floor: p.y, grow: o.grow || 0, c: new THREE.Color(o.colors[(Math.random() * o.colors.length) | 0]),
      });
    }
  }
  ring(p, size, color, dur = 0.7, delay = 0) {
    const r = this.rings.reduce((a, b) => (b.userData.t > a.userData.t ? b : a));
    r.position.set(p.x, p.y + 0.06, p.z); r.material.color.set(color); Object.assign(r.userData, { t: -delay, size, dur });
  }
  update(dt, wind) {
    let k = 0;
    for (const p of this.list) {
      p.t += dt; if (p.t > p.life) continue;
      if (p.t >= 0) {
        const d = Math.exp(-p.drag * dt);
        p.vx = p.vx * d + wind.x * (1 - d) * 0.6; p.vz = p.vz * d + wind.y * (1 - d) * 0.6; p.vy = p.vy * d - p.g * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.spin * dt;
        if (p.y < p.floor) { p.y = p.floor; p.vy = p.vx = p.vz = 0; p.spin = 0; }
      }
      this.list[k++] = p;
    }
    this.list.length = k;
    this.list.forEach((p, i) => {
      const s = p.t < 0 ? 0 : p.size * (1 + p.grow * p.t) * (1 - smooth(0.6, 1, p.t / p.life));
      this.o.position.set(p.x, p.y, p.z); this.o.rotation.set(p.rot, p.rot * 1.3, p.rot * 0.7); this.o.scale.set(s, s * p.flat, s);
      this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix); this.mesh.setColorAt(i, p.c);
    });
    this.mesh.count = k; this.mesh.visible = k > 0;
    if (k) { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true; }
    for (const r of this.rings) {
      const u = r.userData; u.t += dt; const q = u.t / (u.dur || 1);
      r.visible = u.t >= 0 && q < 1; if (!r.visible) continue;
      const s = u.size * (0.15 + 0.85 * (1 - (1 - q) * (1 - q))); r.scale.set(s, 1, s); r.material.opacity = (1 - q) * 0.9;
    }
  }
}

/** A few petals drifting on the wind around the camera's subject. */
export class Petals {
  constructor(scene, n = 90) {
    this.box = [26, 7, 26];
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.11, 0.07), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), n);
    this.mesh.frustumCulled = false; this.o = new THREE.Object3D(); this.time = 0;
    const c = new THREE.Color(), cols = ['#ffffff', '#ffd9ea', '#fff2a8', '#ffb9d6'];
    this.p = Array.from({ length: n }, (_, i) => {
      this.mesh.setColorAt(i, c.set(cols[i % 4]));
      return { x: Math.random() * 26, y: Math.random() * 7, z: Math.random() * 26, r: Math.random() * 6, v: 0.7 + Math.random() * 0.6 };
    });
    scene.add(this.mesh); this.fall = 0;
  }
  /** Petals, sand or snowflakes: their colours, and 1 when they come down like snow. */
  theme(colors, fall = 0) {
    const c = new THREE.Color(); this.fall = fall;
    this.p.forEach((_, i) => this.mesh.setColorAt(i, c.set(colors[i % colors.length])));
    this.mesh.instanceColor.needsUpdate = true;
  }
  update(dt, wind, focus, floorY, eye) {
    this.time += dt;
    const wrap = (v, c, s) => { const d = v - c + s / 2; return c - s / 2 + (d - Math.floor(d / s) * s); };
    const speed = Math.hypot(wind.x, wind.y);
    this.p.forEach((p, i) => {
      const t = this.time * p.v;
      p.x += (wind.x * p.v + Math.sin(t * 1.7 + p.r) * 0.4) * dt; p.z += (wind.y * p.v + Math.cos(t * 1.3 + p.r) * 0.4) * dt;
      p.y += (Math.sin(t * 2.1 + p.r) * 0.6 - 0.25 - this.fall * 0.9) * dt;
      p.x = wrap(p.x, focus.x, 26); p.z = wrap(p.z, focus.z, 26); p.y = wrap(p.y, floorY + 3.6, 7);
      const edge = Math.max(Math.abs(p.x - focus.x), Math.abs(p.z - focus.z)) / 13;
      const s = smooth(1, 0.8, edge) * smooth(0, 0.6, p.y - floorY) * (this.fall ? 1 : smooth(0, 1.5, speed + 0.6)) * smooth(2.5, 6, Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z));
      this.o.position.set(p.x, p.y, p.z); this.o.rotation.set(t * 2.3 + p.r, t * 1.7, t * 1.1); this.o.scale.setScalar(s + 1e-4);
      this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

const TRAIL = 360;
/** A ribbon behind the ball. It stays until the next shot, so everybody can see the whole way it took. */
export class Trail {
  constructor(scene) {
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(TRAIL * 6); this.col = new Float32Array(TRAIL * 8);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    const idx = []; for (let i = 0; i < TRAIL - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.visible = false; scene.add(this.mesh);
    this.pts = []; this.c = new THREE.Color(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.head = new THREE.Vector3();
  }
  clear() { this.pts.length = 0; this.mesh.visible = false; }
  /** gap: metres between two points of the ribbon. */
  update(p, active, color, camera, dt, gap = 0.9) {
    const { pts } = this, last = pts[pts.length - 1];
    if (active && (!last || last.distanceToSquared(p) > gap * gap)) {
      if (pts.length >= TRAIL - 1) pts.shift();
      pts.push(p.clone());
    }
    if (active) this.head.copy(p);
    const n = pts.length + 1; this.mesh.visible = n > 2; if (n < 3) return;
    this.c.set(color);
    for (let i = 0; i < n; i++) {
      const q = i < n - 1 ? pts[i] : this.head, f = i / (n - 1), k = i * 6, m = i * 8;
      const t = this.a.subVectors(i < n - 2 ? pts[i + 1] : this.head, pts[Math.max(i - 1, 0)]);
      const e = this.b.subVectors(camera.position, q), d = e.length();
      const side = t.cross(e).normalize().multiplyScalar(Math.max(0.005, d * 0.0095) * (0.45 + 0.55 * f));
      this.pos[k] = q.x + side.x; this.pos[k + 1] = q.y + side.y; this.pos[k + 2] = q.z + side.z; this.pos[k + 3] = q.x - side.x; this.pos[k + 4] = q.y - side.y; this.pos[k + 5] = q.z - side.z;
      const w = smooth(0.97, 1, f) * 0.8; // white hot at the ball, the player's colour behind it
      this.col[m] = this.col[m + 4] = lerp(this.c.r, 1, w); this.col[m + 1] = this.col[m + 5] = lerp(this.c.g, 1, w); this.col[m + 2] = this.col[m + 6] = lerp(this.c.b, 1, w);
      this.col[m + 3] = this.col[m + 7] = (0.45 + 0.5 * f) * smooth(1.5, 4, d);
    }
    this.mesh.geometry.setDrawRange(0, (n - 1) * 6);
    this.mesh.geometry.attributes.position.needsUpdate = true; this.mesh.geometry.attributes.color.needsUpdate = true;
  }
}

/** Where the ball comes down: rings on the ground, a soft beam of light and a drop that points at the spot. Big from any distance. */
export class Landing {
  constructor(scene) {
    this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group);
    const mat = (color, opacity) => new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide });
    const add = (geo, m, order) => { const o = new THREE.Mesh(geo, m); o.renderOrder = order; o.frustumCulled = false; this.group.add(o); return o; };
    this.paint = mat(0xffffff, 0.8); this.solid = mat(0xffffff, 1);
    const ground = (m) => { m.depthTest = false; return m; }; // never cut off by a bump in the grass
    this.disc = add(new THREE.CircleGeometry(0.82, 40).rotateX(-Math.PI / 2), ground(this.paint), 3);
    this.ring = add(new THREE.RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2), ground(mat(0xffffff, 0.95)), 4);
    this.wave = add(new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), ground(mat(0xffffff, 0.6)), 4);
    const beam = new THREE.CylinderGeometry(0.3, 0.3, 7, 24, 1, true).translate(0, 3.5, 0), y = beam.attributes.position, c = new Float32Array(y.count * 4).fill(1);
    for (let i = 0; i < y.count; i++) c[i * 4 + 3] = y.getY(i) > 1 ? 0 : 0.55;
    beam.setAttribute('color', new THREE.BufferAttribute(c, 4));
    this.beam = add(beam, Object.assign(mat(0xffffff, 1), { vertexColors: true }), 5);
    this.drop = new THREE.Group(); this.group.add(this.drop);
    for (const [k, m, order] of [[1.2, mat(0xffffff, 1), 6], [1, this.solid, 7]]) for (const g of [new THREE.SphereGeometry(0.42, 20, 14).translate(0, 0.72, 0), new THREE.ConeGeometry(0.36, 0.75, 20, 1, true).rotateX(Math.PI).translate(0, 0.3, 0)]) {
      const o = new THREE.Mesh(g, m); o.scale.setScalar(k); o.position.y = k > 1 ? -0.13 : 0; o.renderOrder = order; o.frustumCulled = false; this.drop.add(o);
    }
  }
  update(show, p, y, color, camera, time) {
    this.group.visible = show; if (!show) return;
    const d = Math.hypot(camera.position.x - p.x, camera.position.y - y, camera.position.z - p.z), s = Math.max(0.42, Math.min(7, d * 0.042)), q = (time * 0.8) % 1;
    this.group.position.set(p.x, y + 0.05, p.z); this.group.scale.setScalar(s);
    this.paint.color.set(color); this.solid.color.set(color);
    this.wave.scale.setScalar(1 + q * 0.9); this.wave.material.opacity = 0.7 * (1 - q);
    this.drop.position.y = 1.1 + Math.abs(Math.sin(time * 2.6)) * 0.5;
  }
}

const AIM = 72;
export class AimLine {
  constructor(scene, time) {
    const g = new THREE.BufferGeometry(), uv = new Float32Array(AIM * 4), idx = [];
    this.pos = new Float32Array(AIM * 6); this.uv = uv;
    for (let i = 0; i < AIM - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    this.uniforms = { uTime: time, uLen: { value: 10 }, uW: { value: 0.3 }, uColor: { value: new THREE.Color() } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      // Chevrons sliding towards the target, on a soft band with solid edges.
      fragmentShader: `varying vec2 v; uniform float uTime, uLen, uW; uniform vec3 uColor;
        void main(){ float x = abs(v.x - 0.5) * 2.0;
          float c = v.y / (uW * 2.6) + x * 0.45 - uTime * 1.1; float f = fwidth(v.y / (uW * 2.6) + x * 0.45);
          float q = abs(fract(c) - 0.5) * 2.0;
          float chev = mix(smoothstep(0.5 - f * 2.0, 0.5 + f * 2.0, q), 0.5, smoothstep(0.3, 0.8, f));
          float w = max(chev, smoothstep(0.78, 0.86, x));
          float a = smoothstep(0.3, 0.9, v.y) * smoothstep(uLen, uLen * 0.62, v.y);
          gl_FragColor = vec4(mix(uColor, vec3(1.0), w), a * mix(0.88, 0.96, w));
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.visible = false; scene.add(this.mesh);
  }
  /** path: the points the ball rolls along; without one it is a straight line. */
  update(show, p, aim, length, width, color, ground, path = null) {
    this.mesh.visible = show; if (!show) return;
    this.uniforms.uColor.value.set(color);
    const key = `${p.x},${p.y},${p.z},${aim},${length},${width}`;
    if (key === this.key && ground === this.g && path === this.path) return;
    this.key = key; this.g = ground; this.path = path; this.uniforms.uW.value = width;
    let fx = Math.sin(aim), fz = -Math.cos(aim), k = 1, run = 0;
    if (path) { length = 0; for (let i = 1; i < path.length; i++) length += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); }
    this.uniforms.uLen.value = path ? length * 1.5 : length;
    for (let i = 0; i < AIM; i++) {
      const d = 0.2 + Math.max(0.1, length - 0.2) * i / (AIM - 1);
      let mx = p.x + fx * d, mz = p.z + fz * d;
      if (path && path.length > 1) { // walk along the points
        let step = 0;
        for (; k < path.length; k++) { step = Math.hypot(path[k][0] - path[k - 1][0], path[k][1] - path[k - 1][1]); if (run + step >= d || k === path.length - 1) break; run += step; }
        const [ax, az] = path[k - 1], [bx, bz] = path[k], q = step ? Math.min(1, (d - run) / step) : 0;
        mx = ax + (bx - ax) * q; mz = az + (bz - az) * q;
        if (step) { fx = (bx - ax) / step; fz = (bz - az) / step; }
      }
      for (const s of [0, 1]) {
        const o = (s - 0.5) * width, x = mx - fz * o, z = mz + fx * o, n = i * 2 + s;
        this.pos[n * 3] = x; this.pos[n * 3 + 1] = ground(x, z) + 0.03; this.pos[n * 3 + 2] = z; this.uv[n * 2] = s; this.uv[n * 2 + 1] = d;
      }
    }
    this.mesh.geometry.attributes.position.needsUpdate = true; this.mesh.geometry.attributes.uv.needsUpdate = true;
  }
}

const ARROWS = 160;
/** For putting: arrows that slide downhill wherever the green is not flat, and a ring round the hole that says: this close is in. */
export class Slopes {
  constructor(scene) {
    const shape = new THREE.Shape(); // a soft arrow head pointing at +z
    shape.moveTo(0, -0.17); shape.quadraticCurveTo(0.02, -0.17, 0.13, 0.06); shape.quadraticCurveTo(0.14, 0.12, 0.08, 0.1); shape.quadraticCurveTo(0, 0.02, -0.08, 0.1); shape.quadraticCurveTo(-0.14, 0.12, -0.13, 0.06); shape.quadraticCurveTo(-0.02, -0.17, 0, -0.17);
    const flat = (color, opacity) => new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10 });
    this.mesh = new THREE.InstancedMesh(new THREE.ShapeGeometry(shape, 6).rotateX(-Math.PI / 2).rotateY(Math.PI), flat(0xffffff, 0.95), ARROWS);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(ARROWS * 3).fill(1), 3);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(CATCH - 0.07, CATCH, 56).rotateX(-Math.PI / 2), flat(0xffffff, 0.75));
    for (const m of [this.mesh, this.ring]) { m.frustumCulled = false; m.renderOrder = 3; m.visible = false; scene.add(m); }
    this.list = []; this.o = new THREE.Object3D(); this.c = new THREE.Color();
  }
  update(show, hole, from, ground, time) {
    this.mesh.visible = show; this.ring.visible = show && !hole.noFlag; if (!show) return;
    const key = `${from.x},${from.z}`;
    if (key !== this.key || hole !== this.hole) {
      this.key = key; this.hole = hole; this.list = [];
      const { cup } = hole, lane = hole.mini ? Math.max(...hole.path.map((p) => Math.hypot(p.x - from.x, p.z - from.z))) + 1 : 0, far = Math.max(lane, Math.hypot(cup.x - from.x, cup.z - from.z) + 1.5), size = Math.max(0.55, far / 22);
      const close = (x, z) => { const t = clamp(((x - from.x) * (cup.x - from.x) + (z - from.z) * (cup.z - from.z)) / Math.max(0.01, (cup.x - from.x) ** 2 + (cup.z - from.z) ** 2), 0, 1); return Math.hypot(x - from.x - (cup.x - from.x) * t, z - from.z - (cup.z - from.z) * t); };
      const cx = (cup.x + from.x) / 2, cz = (cup.z + from.z) / 2;
      for (let x = Math.round((cx - far) / size) * size; x < cx + far; x += size) for (let z = Math.round((cz - far) / size) * size; z < cz + far; z += size) {
        if (this.list.length >= ARROWS || surfaceAt(hole, x, z) !== 'green' || !hole.mini && close(x, z) > 2) continue;
        const [gx, gz] = slope(hole, x, z), steep = Math.hypot(gx, gz);
        if (steep > 0.012) this.list.push({ x, z, dx: -gx / steep, dz: -gz / steep, steep, size, at: (x * 7.3 + z * 3.1) % 1 });
      }
      this.list.forEach((a, i) => this.mesh.setColorAt(i, this.c.set(0xffffff).lerp(HOT, clamp((a.steep - 0.03) / 0.12, 0, 1))));
      this.mesh.count = this.list.length; this.mesh.instanceColor.needsUpdate = true;
      this.ring.position.set(cup.x, ground(cup.x, cup.z) + 0.02, cup.z);
    }
    this.list.forEach((a, i) => {
      const q = (((time * (0.5 + a.steep * 5) + a.at) % 1) + 1) % 1, x = a.x + a.dx * (q - 0.5) * a.size, z = a.z + a.dz * (q - 0.5) * a.size, s = a.size * 1.5 * Math.sin(q * Math.PI);
      this.o.position.set(x, ground(x, z) + 0.04, z); this.o.rotation.set(0, Math.atan2(a.dx, a.dz), 0); this.o.scale.setScalar(s + 1e-4);
      this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
const HOT = new THREE.Color(0xff3d8b);

/** Decides which effects are due, without touching the ball object. */
export class BallWatcher {
  constructor() { this.reset(); }
  reset() { this.seen = 0; this.mode = null; this.vy = 0; this.fired = {}; }
  poll(ball, vy) {
    if (!ball) { this.reset(); return []; }
    const out = [], ev = ball.events;
    if (Array.isArray(ev)) {
      // The host empties the list every frame by replacing it; a list that only grows is read from where we were.
      if (ev !== this.list || ev.length < this.seen) this.seen = 0;
      for (let i = this.seen; i < ev.length; i++) out.push(typeof ev[i] === 'string' ? ev[i] : ev[i]?.type);
      this.list = ev; this.seen = ev.length;
    } else if (this.vy < -1.2 && vy > 0.2) out.push('bounce');
    if (ball.mode !== this.mode) {
      if (ball.mode === 'water') out.push('splash');
      if (ball.mode === 'holed') out.push('holed');
    }
    this.mode = ball.mode; this.vy = vy;
    return out.filter((t) => {
      if (t !== 'splash' && t !== 'holed') return !!t;
      if (this.fired[t]) return false;
      return (this.fired[t] = true);
    });
  }
}
