// Small animated props for the extra practice spots. Built only when somebody first walks up to that sport.
import * as THREE from '../vendor/three.module.js';
import { mergeColored, clamp } from './scene-util.js';
import { PINS, PITCH_TIME, PITCH_OPEN, PITCH_CLOSE } from './plaza-drills.js';

const WHITE = '#fffdf3', DARK = '#23262f';
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const rod = (top, bottom, h, x, y, z, sides = 10) => new THREE.CylinderGeometry(top, bottom, h, sides).translate(x, y, z);
const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 12, 8).scale(sx, sy, sz).translate(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;

export function createDrillScene(scene, spots, hideBowlingPins) {
  const paint = new THREE.MeshLambertMaterial({ vertexColors: true });
  const ground = new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const stations = new Map();
  let clock = 0;

  const mesh = (parent, parts, flat = false) => {
    const m = new THREE.Mesh(mergeColored(parts), flat ? ground : paint);
    m.castShadow = false; m.receiveShadow = false;
    parent.add(m); return m;
  };
  const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

  function build(s) {
    const root = group(scene, s.x, 0, s.z);
    root.rotation.y = s.turn;
    root.visible = false;
    const o = { root };
    if (s.id === 'baseball') {
      o.white = mesh(root, [[ball(0.2, 0, 0, 0), WHITE]]);
      o.green = mesh(root, [[ball(0.23, 0, 0, 0), '#62f06b']]);
      o.green2 = mesh(root, [[new THREE.RingGeometry(0.3, 0.39, 24), '#62f06b']]);
      o.green2.material = new THREE.MeshBasicMaterial({ color: '#62f06b', side: THREE.DoubleSide });
      o.bat = group(root, -0.55, 1.1, -0.35);
      mesh(o.bat, [[new THREE.CylinderGeometry(0.12, 0.045, 1.25, 10).rotateZ(-Math.PI / 2).translate(-0.45, 0, 0), '#e2ad67']]);
    } else if (s.id === 'bowling') {
      mesh(root, [
        [box(1.5, 0.025, 2.9, 0, 0.025, -1.35), '#efc58d'],
        [box(0.25, 0.025, 2.9, -0.875, 0.025, -1.35), '#493c91'],
        [box(0.25, 0.025, 2.9, 0.875, 0.025, -1.35), '#493c91'],
      ], true);
      o.ball = mesh(root, [[ball(0.19, 0, 0, 0), '#8a44cf']]);
      const parts = [
        [new THREE.LatheGeometry([[0.001, 0], [0.09, 0], [0.16, 0.25], [0.15, 0.4], [0.07, 0.6], [0.09, 0.78], [0.05, 0.9], [0.001, 0.92]].map(([a, b]) => new THREE.Vector2(a, b)), 12), WHITE],
        [rod(0.083, 0.083, 0.05, 0, 0.62, 0, 12), '#ff5a36'],
      ];
      const geometry = mergeColored(parts);
      o.pins = PINS.map(([x, z]) => { const p = new THREE.Mesh(geometry, paint); p.position.set(x, 0, z); root.add(p); return p; });
    } else if (s.id === 'boxing') {
      const x = 1.15, z = -0.75;
      mesh(root, [
        [rod(0.55, 0.6, 0.12, x, 0.06, z - 0.25), DARK],
        [rod(0.06, 0.07, 2.65, x, 1.35, z - 0.55), '#5b6577'],
        [box(0.12, 0.12, 0.65, x, 2.65, z - 0.27), '#5b6577'],
      ]);
      o.target = group(root, x, 2.6, z);
      mesh(o.target, [
        [rod(0.025, 0.025, 0.3, 0, -0.15, 0, 6), DARK],
        [rod(0.35, 0.35, 1.1, 0, -0.85, 0, 12), '#e8432e'],
        [ball(0.35, 0, -0.3, 0, 1, 0.4, 1), '#c93226'],
        [ball(0.35, 0, -1.4, 0, 1, 0.4, 1), '#c93226'],
        [rod(0.36, 0.36, 0.12, 0, -0.53, 0, 12), WHITE],
        [rod(0.36, 0.36, 0.12, 0, -1.17, 0, 12), WHITE],
      ]);
    } else if (s.id === 'sword') {
      mesh(root, [[rod(0.5, 0.58, 0.14, 1.2, 0.07, -0.85), '#79502f']]);
      o.target = group(root, 1.2, 0.1, -0.85);
      mesh(o.target, [
        [rod(0.09, 0.11, 1.6, 0, 0.8, 0), '#79502f'],
        [rod(0.36, 0.3, 0.9, 0, 1.05, 0), '#e8c46e'],
        [box(1.45, 0.19, 0.19, 0, 1.3, 0), '#d8ad55'],
        [ball(0.29, 0, 1.8, 0), '#f0d9ac'],
        [rod(0.365, 0.365, 0.09, 0, 0.85, 0), '#8a5a34'],
        [new THREE.CylinderGeometry(0.23, 0.23, 0.035, 16).rotateX(Math.PI / 2).translate(0, 1.15, 0.34), '#e8432e'],
        [new THREE.CylinderGeometry(0.1, 0.1, 0.045, 12).rotateX(Math.PI / 2).translate(0, 1.15, 0.35), WHITE],
      ]);
      o.sword = group(root, 0.45, 1.25, -0.35);
      mesh(o.sword, [
        [box(0.12, 1.15, 0.05, 0, 0.65, 0), '#e9f1f5'],
        [box(0.45, 0.09, 0.12, 0, 0.08, 0), '#ffcf3f'],
        [box(0.09, 0.3, 0.09, 0, -0.1, 0), DARK],
      ]);
    } else if (s.id === 'karts') {
      o.cx = -1.65; o.cz = 0.95;
      const strip = (inner, outer, y) => {
        const pos = [], idx = [], n = 48;
        for (let i = 0; i <= n; i++) {
          const a = i / n * Math.PI * 2;
          for (const k of [inner, outer]) pos.push(o.cx + Math.sin(a) * (1.15 + k), y, o.cz + Math.cos(a) * (1.45 + k));
          if (i < n) { const j = i * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
        }
        return pos.length ? (() => {
          const g = new THREE.BufferGeometry();
          // Face upward, whichever way the triangles were listed.
          for (let i = 0; i < idx.length; i += 3) {
            const A = idx[i] * 3, B = idx[i + 1] * 3, C = idx[i + 2] * 3;
            const ny = (pos[B + 2] - pos[A + 2]) * (pos[C] - pos[A]) - (pos[B] - pos[A]) * (pos[C + 2] - pos[A + 2]);
            if (ny < 0) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
          }
          g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
        })() : null;
      };
      mesh(root, [
        [strip(-0.65, 0.65, 0.025), WHITE],
        [strip(-0.54, 0.54, 0.032), '#565e6b'],
      ], true);
      o.kart = group(root);
      o.body = group(o.kart, 0, 0.3, 0);
      const color = s.color || '#e8432e';
      const parts = [
        [box(0.65, 0.2, 1.05, 0, -0.05, 0), color],
        [box(0.46, 0.42, 0.13, 0, 0.2, 0.3), DARK],
        [ball(0.16, 0, 0.35, 0.06), '#ffd23f'],
        [box(0.8, 0.09, 0.16, 0, -0.08, -0.52), '#ffd23f'],
      ];
      for (const x of [-0.37, 0.37]) for (const z of [-0.32, 0.32]) parts.push([new THREE.CylinderGeometry(0.17, 0.17, 0.17, 10).rotateZ(Math.PI / 2).translate(x, -0.13, z), DARK]);
      mesh(o.body, parts);
      o.star = mesh(root, [[new THREE.OctahedronGeometry(0.25, 0).scale(1, 1.3, 0.45), '#ffd23f']]);
      o.flames = mesh(o.body, [[new THREE.ConeGeometry(0.13, 0.5, 8).rotateX(Math.PI / 2).translate(0, -0.02, 0.75), '#ff9d32']]);
    }
    stations.set(s.id, o);
    return o;
  }

  function pitchPosition(t) {
    const u = clamp(t / PITCH_TIME, 0, 1.3);
    const k = Math.min(u, 1);
    return [0.45, lerp(1.65, 1.25, k) + Math.sin(k * Math.PI) * 0.9 - Math.max(0, u - 1) * 1.5, lerp(-3.15, -0.55, k) + Math.max(0, u - 1) * 0.7];
  }

  function animate(o, e) {
    const t = e.time;
    if (e.sport === 'baseball') {
      let p = null;
      if (e.phase === 'pitch') p = pitchPosition(t);
      else if (e.phase === 'hit') {
        const a = pitchPosition(e.from), u = clamp(t / 1.5, 0, 1), reach = 3.5 + e.power * 2.5;
        p = [a[0] + e.dir * reach * u, a[1] + 4 * (2.5 + e.power) * u * (1 - u) + (0.2 - a[1]) * u * u, a[2] - reach * u];
      } else if (e.phase === 'miss' || e.phase === 'pass') {
        const a = pitchPosition(e.from + t * 0.5);
        p = [a[0], Math.max(0.2, a[1] - t * 2), a[2] + t * 0.5];
        if (t > 0.65) p = null;
      }
      const open = e.phase === 'pitch' && t >= PITCH_OPEN && t <= PITCH_CLOSE;
      o.white.visible = Boolean(p) && !open;
      o.green.visible = o.green2.visible = Boolean(p) && open;
      if (p) for (const m of [o.white, o.green, o.green2]) m.position.set(...p);
      if (open) o.green2.rotation.y = -o.root.rotation.y;
      const swinging = (e.phase === 'hit' || e.phase === 'miss') && t < 0.5;
      o.bat.rotation.set(0, swinging ? lerp(-0.8, 3.4, clamp(t / 0.22, 0, 1)) : -0.8, swinging ? 0 : -0.85);
    } else if (e.sport === 'bowling') {
      const rolling = e.phase === 'roll';
      const end = e.phase === 'result';
      o.ball.visible = rolling || (end && t < 0.5);
      if (rolling) {
        const u = clamp(t / e.rollTime, 0, 1);
        o.ball.position.set(e.offset * u, 0.21, lerp(-0.25, -1.5, u));
      } else if (end) {
        const u = clamp(t / 0.5, 0, 1);
        o.ball.position.set(e.offset * (1 + u * 0.5), 0.21, lerp(-1.5, -2.75, u));
      }
      o.pins.forEach((pin, i) => {
        const [x, z] = PINS[i];
        const down = end && e.down.includes(i);
        const f = down ? clamp((t - (-1.5 - z) * 0.12) / 0.35, 0, 1) : 0;
        pin.position.set(x + (x - e.offset * 0.5 + (i % 2 ? -0.08 : 0.08)) * f * 0.65, f * 0.08, z - f * 0.25);
        pin.rotation.set(-f * Math.PI * 0.48, 0, down ? -x * f * 0.5 : 0);
      });
    } else if (e.sport === 'boxing') {
      const hit = e.phase === 'hit';
      const w = hit ? Math.sin(Math.min(t / 1.2, 1) * Math.PI * 3) * (1 - t / 1.2) * (0.3 + e.power * 0.45) : 0;
      // Negative x rotation swings the bottom of the bag away from the player (+z to -z).
      o.target.rotation.set(w, 0, e.punch === 'hook' ? w * (e.action % 2 ? 1 : -1) : 0);
      o.target.position.y = 2.6 + (e.punch === 'upper' ? Math.abs(w) * 0.3 : 0);
    } else if (e.sport === 'sword') {
      const hit = e.phase === 'hit';
      const w = hit ? Math.sin(Math.min(t / 1.2, 1) * Math.PI * 3) * (1 - Math.min(t / 1.2, 1)) * (0.22 + e.power * 0.3) : 0;
      o.target.rotation.set(-Math.abs(w) * 0.7, 0, -Math.cos(e.dir) * w);
      o.sword.rotation.set(0, 0, hit && t < 0.4 ? lerp(-1.1, 1.5, t / 0.4) * (Math.cos(e.dir) < -0.1 ? -1 : 1) : -0.65);
    } else if (e.sport === 'karts') {
      const a = e.lap * Math.PI * 2;
      const rx = 1.15 + e.lane, rz = 1.45 + e.lane;
      o.kart.position.set(o.cx + Math.sin(a) * rx, 0, o.cz + Math.cos(a) * rz);
      const fx = Math.cos(a) * rx, fz = -Math.sin(a) * rz;
      o.kart.rotation.y = Math.atan2(-fx, -fz);
      const f = e.flip >= 0 ? e.flip : 0;
      o.body.rotation.x = f * Math.PI * 2;
      o.body.position.y = 0.3 + Math.sin(f * Math.PI) * 0.85;
      o.flames.visible = e.boost > 0;
      const b = (Math.floor(e.lap * 3) + 1) / 3 * Math.PI * 2;
      o.star.position.set(o.cx + Math.sin(b) * (1.15 + e.starLane), 0.65 + Math.sin(clock * 4) * 0.08, o.cz + Math.cos(b) * (1.45 + e.starLane));
      o.star.rotation.y = clock * 2.5;
    }
  }

  return {
    update(list, dt, hidden = false) {
      clock += dt;
      for (const o of stations.values()) o.root.visible = false;
      let bowling = false;
      if (!hidden) for (const e of list ?? []) {
        const s = spots.find((q) => q.id === e.sport && !q.soon);
        if (!s) continue;
        const o = stations.get(s.id) ?? build(s);
        o.root.visible = true;
        if (e.sport === 'bowling') bowling = true;
        animate(o, e);
      }
      hideBowlingPins(bowling);
    },
  };
}
