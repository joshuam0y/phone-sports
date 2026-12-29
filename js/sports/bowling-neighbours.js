// The other lanes at Moonbeam Lanes: computer bowlers with an evening of their own. Only for the eye: nothing here
// touches the match, and every screen makes up its own.
import { THREE, clamp, createCharacter, flip, lerp, pose, randomAvatar, rng, smooth } from './baseball-kit.js';
import { TIMES } from './bowling-core.js';
import { BALL_R, PIN_CM, PIN_SPOTS } from './bowling-physics.js';

const COLORS = ['#ff6fae', '#5fe3c0', '#ffd23f', '#8a6cf0'];
const ROLL = 2.5, RESULT = 3.4;   // seconds from the hand to the pins, and until the new pins stand

/** Which pins a ball takes: all ten now and then, sometimes none, mostly the ones around where it hits. */
export function knock(r) {
  const luck = r();
  if (luck < 0.3) return { aim: 0.07, down: PIN_SPOTS.map((_, i) => i) };
  if (luck > 0.95) return { aim: 0.62, down: [] }; // the gutter
  const x = (r() - 0.5) * 0.7;
  return { aim: x, down: PIN_SPOTS.flatMap(([px], i) => (Math.abs(px - x) < 0.22 + r() * 0.32 ? [i] : [])) };
}

/** lanes: [{x, left}]. pins: an InstancedMesh with ten for each lane. ballGeo(color): the ball of the match. */
export function createNeighbours(st, { lanes, pins, ballGeo, material, seed = 5 }) {
  const r = rng(seed), o = new THREE.Object3D(), tilt = new THREE.Vector3(), hand = new THREE.Vector3();
  const list = lanes.map(({ x, left }, i) => {
    const who = createCharacter({ ...randomAvatar(r, { full: true }), build: ['regular', 'tall', 'small'][i % 3] }, COLORS[i]);
    const ball = new THREE.Mesh(ballGeo(COLORS[i]), material);
    ball.castShadow = true;
    st.scene.add(who.group, ball);
    return { lane: x, left, who, ball, i, ph: 'wait', t: 0, wait: 0.6 + i * 1.7, ...knock(r), falls: [] };
  });

  function go(b, ph) {
    b.ph = ph; b.t = 0;
    if (ph === 'wait') { b.wait = 2.2 + r() * 4.5; Object.assign(b, knock(r)); }
    if (ph === 'result') b.falls = PIN_SPOTS.map(([px, pz], k) => ({ on: b.down.includes(k), at: (-17.6 - pz) * 0.16 + r() * 0.12, dir: Math.atan2(px - b.aim + (r() - 0.5) * 0.5, -0.5 - r() * 0.5), far: 0.15 + r() * 0.5 }));
  }

  function person(b, time, dt) {
    const m = b.left ? -1 : 1, set = (p) => pose(b.who, b.left ? flip(p) : p), g = b.who.group, all = b.down.length === 10, good = b.down.length > 7;
    if (b.ph === 'result' && b.t > 0.35 && b.t < 2.8 && good) { g.rotation.y = Math.PI - 0.4 * m; b.who.animate('cheer', time, dt); return; }
    const u = b.ph === 'throw' ? clamp(b.t / TIMES.THROW, 0, 1) : b.ph === 'wait' ? 0 : 1, home = b.ph === 'result' ? smooth(1.4, 2.8, b.t) : 0;
    g.position.set(b.lane - 0.47 * m, 0, lerp(lerp(1.75, 0.62, smooth(0, 0.85, u)), 1.75, home));
    g.rotation.y = Math.PI;
    if (b.ph === 'wait') { const s = Math.sin(time * 2 + b.i) * 0.015; set({ right: [-0.24, 1.06 + s, 0.42], left: [0.1, 1.02 + s, 0.44], lean: 0.1, legs: [[0.05, -0.05], [0, 0.05]], head: [0.08, 0] }); return; }
    if (b.ph === 'result' && b.t > 0.9) { b.who.animate('idle', time, dt); return; }
    const back = smooth(0, 0.5, u), fwd = smooth(0.5, 0.95, u), out = b.ph === 'throw' ? 0 : b.ph === 'roll' ? smooth(0, 0.5, b.t) : 1, rest = b.ph === 'roll' ? smooth(1, 1.7, b.t) : 1;
    const a = (lerp(lerp(0.9, -1.25, back), 0.25, fwd) + out * 1.7) * (1 - rest * 0.8), sad = b.ph === 'result' && !all && b.down.length < 3 ? 0.5 : 0;
    set({ right: [-0.44, 1.18 - Math.cos(a) * 0.66 - 0.1 * fwd * (1 - out), Math.sin(a) * 0.66 + 0.18 * fwd * (1 - rest)], left: [lerp(0.35, 0.78, back * (1 - rest)), lerp(1, 1.12, back) - rest * 0.35, 0.05], lean: lerp(0.1, 0.5, fwd) * (1 - rest * 0.85), turn: -0.12 * back,
      legs: [[lerp(0.1, -0.95, fwd) * (1 - rest), 0.18 * fwd * (1 - rest)], [lerp(0.1, 0.75, fwd) * (1 - rest), 0.02]], drop: lerp(0, 0.17, fwd) * (1 - rest), head: [sad || -0.3 * fwd * (1 - rest), 0] });
  }

  return {
    list,
    update(time, dt) {
      for (const b of list) {
        b.t += dt;
        if (b.ph === 'wait' && b.t > b.wait) go(b, 'throw');
        else if (b.ph === 'throw' && b.t > TIMES.THROW) go(b, 'roll');
        else if (b.ph === 'roll' && b.t > ROLL) { go(b, 'result'); if (b.down.length === 10) st.fx.emit(14, { x: b.lane, y: 0.6, z: -17.4 }, { colors: [COLORS[b.i], '#ffffff', '#ffd23f'], speed: 1.6, up: 2.6, size: 0.05, life: 1.4, gravity: 3 }); }
        else if (b.ph === 'result' && b.t > RESULT) go(b, 'wait');
        person(b, time, dt);

        const { ball } = b;
        if (b.ph === 'wait' || b.ph === 'throw') { // in the hand
          const h = b.who.arms[b.left ? 1 : 0].pos;
          b.who.group.updateMatrixWorld(true);
          hand.set(h.x, h.y + (b.ph === 'throw' ? -0.1 : 0.1), h.z + 0.03);
          b.who.body.localToWorld(hand);
          ball.position.copy(hand); ball.position.y = Math.max(BALL_R, ball.position.y); ball.visible = true;
        } else {
          const u = b.ph === 'roll' ? b.t / ROLL : 1 + b.t * 0.5, z = -0.1 - 17.9 * u, gutter = Math.abs(b.aim) > 0.55;
          ball.position.set(b.lane + b.aim * smooth(0, gutter ? 0.45 : 1, Math.min(1, u)), gutter && u > 0.42 ? BALL_R - 0.09 : BALL_R, z);
          ball.rotation.x = z / BALL_R; ball.visible = z > -19.3;
        }

        // Pins fall away from the ball, are cleared, and a new set comes down.
        PIN_SPOTS.forEach(([px, pz], k) => {
          const f = b.ph === 'result' ? b.falls[k] : null, fresh = f ? smooth(2.3, 3.2, b.t) : 1;
          let fall = f?.on ? smooth(0, 0.32, b.t - f.at) : 0, y = PIN_CM, size = 1;
          if (f && b.t > 1.7) { size = b.t < 2.3 ? 1 - smooth(1.7, 1.95, b.t) : 1; if (b.t >= 2.3) { fall = 0; y += (1 - fresh) * 0.78; } }
          o.position.set(b.lane + px, y, pz); o.rotation.set(0, 0, 0); o.scale.setScalar(Math.max(0.001, size));
          if (fall) { tilt.set(Math.sin(f.dir), 0, Math.cos(f.dir)); o.position.addScaledVector(tilt, fall * f.far); o.position.y = lerp(PIN_CM, 0.06, fall); o.rotation.set(tilt.z * fall * 1.5, 0, -tilt.x * fall * 1.5); }
          o.updateMatrix(); pins.setMatrixAt(b.i * 10 + k, o.matrix);
        });
      }
      pins.instanceMatrix.needsUpdate = true;
    },
    dispose() { for (const b of list) { b.who.dispose(); b.ball.geometry.dispose(); } },
  };
}
