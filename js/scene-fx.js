// Ball trail, aim line, wind-blown petals and short particle effects.
import * as THREE from '../vendor/three.module.js';
import { lerp, smooth } from './scene-util.js';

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

const TRAIL = 80;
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
    this.pts = []; this.c = new THREE.Color(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3();
  }
  clear() { this.pts.length = 0; this.mesh.visible = false; }
  update(p, active, color, camera, dt, life = 1.1) {
    for (const q of this.pts) q.age += dt;
    while (this.pts.length && this.pts[0].age > life) this.pts.shift();
    const last = this.pts[this.pts.length - 1];
    if (active && (!last || last.distanceToSquared(p) > 0.0025)) {
      if (this.pts.length >= TRAIL) this.pts.shift();
      const q = p.clone(); q.age = 0; this.pts.push(q);
    }
    const n = this.pts.length; this.mesh.visible = n > 2; if (n < 3) return;
    this.c.set(color);
    for (let i = 0; i < n; i++) {
      const q = this.pts[i], f = 1 - q.age / life;
      const t = this.a.subVectors(this.pts[Math.min(i + 1, n - 1)], this.pts[Math.max(i - 1, 0)]);
      const e = this.b.subVectors(camera.position, q), d = e.length();
      const side = t.cross(e).normalize().multiplyScalar(Math.max(0.004, d * 0.0068) * (0.25 + 0.75 * f));
      this.pos.set([q.x + side.x, q.y + side.y, q.z + side.z, q.x - side.x, q.y - side.y, q.z - side.z], i * 6);
      const w = smooth(0.35, 1, f), r = lerp(this.c.r, 1, w), g = lerp(this.c.g, 1, w), b = lerp(this.c.b, 1, w), al = f * 0.9 * smooth(1.5, 4, d);
      this.col.set([r, g, b, al, r, g, b, al], i * 8);
    }
    this.mesh.geometry.setDrawRange(0, (n - 1) * 6);
    this.mesh.geometry.attributes.position.needsUpdate = true; this.mesh.geometry.attributes.color.needsUpdate = true;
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
  update(show, p, aim, length, width, color, ground) {
    this.mesh.visible = show; if (!show) return;
    this.uniforms.uColor.value.set(color);
    const key = `${p.x},${p.y},${p.z},${aim},${length},${width}`;
    if (key === this.key && ground === this.g) return;
    this.key = key; this.g = ground; this.uniforms.uLen.value = length; this.uniforms.uW.value = width;
    const fx = Math.sin(aim), fz = -Math.cos(aim);
    for (let i = 0; i < AIM; i++) {
      const d = 0.2 + (length - 0.2) * i / (AIM - 1);
      for (const s of [0, 1]) {
        const o = (s - 0.5) * width, x = p.x + fx * d - fz * o, z = p.z + fz * d + fx * o, k = i * 2 + s;
        this.pos.set([x, ground(x, z) + 0.03, z], k * 3); this.uv.set([s, d], k * 2);
      }
    }
    this.mesh.geometry.attributes.position.needsUpdate = true; this.mesh.geometry.attributes.uv.needsUpdate = true;
  }
}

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
