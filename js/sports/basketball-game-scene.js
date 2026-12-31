// 1 on 1 and 2 on 2. Draws the plain frames made by basketball-game-core.js on the court of basketball-court.js.
import { THREE, Trail, pose, flip, clamp, lerp, smooth, teamAvatar } from './baseball-kit.js';
import { ACTS, DUNK, MODES_OF_BALL } from './basketball-game-core.js';
import { BALL, RIM } from './basketball-shot.js';
import { GOLD, createCourt, createTags } from './basketball-court.js';
import { createCast, fromBody, painted } from './scenery.js';
import { FONT } from '../fonts.js';

const A = Object.fromEntries(ACTS.map((k, i) => [k, i])), M = Object.fromEntries(MODES_OF_BALL.map((k, i) => [k, i]));

export function createHoopsScene(canvas, { bodies, teams, ends, place = 0 }) {
  const court = createCourt(canvas, { board: teams.map((t) => [t.short, 0, t.color]), place }), { st, crowd, put } = court, { scene } = st;
  const people = bodies.map((b, i) => (b.cpu ? { ...b, avatar: { ...teamAvatar(i + 21, teams[b.team].color), pants: '#2d3a55' } } : b));
  const cast = createCast(st, people), tags = createTags(st, people), trails = teams.map((t) => new Trail(st, t.color, 20)), v = new THREE.Vector3();
  // A ring on the floor in the team's colour; the one with the ball has a bigger one.
  const ringGeo = new THREE.RingGeometry(0.44, 0.56, 36).rotateX(-Math.PI / 2), rings = bodies.map((b) => { const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: teams[b.team].color, transparent: true, opacity: 0.95, depthWrite: false })); m.renderOrder = 2; m.visible = false; scene.add(m); return m; });
  const glowMap = painted(128, 128, (g) => { const k = g.createRadialGradient(64, 64, 22, 64, 64, 64); k.addColorStop(0, '#ffffff'); k.addColorStop(0.35, '#ffe36acc'); k.addColorStop(1, '#ffb00000'); g.fillStyle = k; g.fillRect(0, 0, 128, 128); });
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); glow.visible = false; glow.renderOrder = 57; scene.add(glow);
  // One big word in the air: +2, BLOCK, STEAL.
  const cards = new Map(), card = (word, color) => { const key = word + color; if (!cards.has(key)) cards.set(key, painted(512, 160, (g) => { g.font = `800 120px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 26; g.strokeStyle = '#1c1530'; g.strokeText(word, 256, 84, 470); g.fillStyle = color; g.fillText(word, 256, 84, 470); })); return cards.get(key); };
  const pop = new THREE.Sprite(new THREE.SpriteMaterial({ map: card('+2', '#ffffff'), depthTest: false, transparent: true, fog: false })); pop.renderOrder = 75; pop.visible = false; pop.age = 9; scene.add(pop);
  const shout = (word, color, x, y, z) => { pop.material.map = card(word, color); pop.position.set(x, y, z); pop.age = 0; };

  // Arms and legs glide from one pose to the next, they never jump.
  const REST = { right: [-0.42, 0.62, 0.1], left: [0.42, 0.62, 0.1], lean: 0, turn: 0, tip: 0, legs: [[0, -0.03], [0, 0.03]], head: [0, 0], lift: 0, drop: null }, HIP = 0.74, limbs = bodies.map(() => null);
  function glide(c, i, given, dt, rate = 17) {
    const p = { ...REST, ...given }, low = Math.max(...p.legs.map(([a, b]) => Math.cos(a) * Math.cos(b)));
    const want = [...p.right, ...p.left, p.lean, p.turn, p.tip, ...p.legs[0], ...p.legs[1], ...p.head, p.lift, p.drop ?? HIP * (1 - low)], k = 1 - Math.exp(-dt * rate), q = limbs[i] ??= [...want];
    for (let n = 0; n < want.length; n++) q[n] += (want[n] - q[n]) * k;
    pose(c, { right: q.slice(0, 3), left: q.slice(3, 6), lean: q[6], turn: q[7], tip: q[8], legs: [[q[9], q[10]], [q[11], q[12]]], head: [q[13], q[14]], lift: q[15], drop: q[16] });
  }
  /** One hand to a place in the world, however tall the player is. s: -1 the right hand, 1 the left. */
  function touch(c, s, x, y, z, k = 1) { const a = c.arms?.find((q) => q.s === s); if (!a?.pos) return; c.group.updateMatrixWorld(true); a.pos.lerp(c.body.worldToLocal(w.set(x, y, z)), k); c.limb(a, a.s * 0.8, -0.6, -0.5); }
  const w = new THREE.Vector3(), palm = (c, s, out) => { const a = c.arms?.find((q) => q.s === s)?.pos; return a ? fromBody(c, a.x, a.y, a.z, out) : fromBody(c, s * 0.46, 1, 0.5, out); };
  /** How high the feet of this player are when a hand is on the rim. */
  const reachOf = (c) => Math.max(0.6, RIM.y - 0.62 - 1.27 * (c.size || 1));
  const swapped = bodies.map(() => false), seenBall = new THREE.Vector3(), leftBall = new THREE.Vector3(); let hold = '', glideFor = 0; // which hand dribbles; where the ball was when it changed hands

  let last = '', shown = false, close = 0, bounce = 0, before = [0, 0];
  /** down: 1 when the ball is on the floor. */
  function dress(c, i, act, age, t, lefty, high, air, down, dt) {
    const put2 = (p, rate) => glide(c, i, lefty ? flip(p) : p, dt, rate), s = Math.sin(t * 13 + i), hand = down * 0.3;
    switch (act) {
      case A.move: { const m = Math.sin(t * 13 + i); return put2({ lean: 0.2, turn: m * 0.18, legs: [[m * 0.85, -0.02], [-m * 0.85, 0.02]], lift: Math.abs(Math.cos(t * 13 + i)) * 0.09, drop: 0, right: [-0.38, 0.95 + m * 0.12, -m * 0.36 + 0.12], left: [0.38, 0.95 - m * 0.12, m * 0.36 + 0.12], head: [-0.15, 0] }, 30); }
      case A.hold: return put2({ right: [-0.17, 1.12, 0.42], left: [0.17, 1.12, 0.42], lean: 0.1, legs: [[0.06, -0.1], [-0.06, 0.1]] });
      case A.dribble: return put2({ right: [-0.46, 1.02 - hand, 0.42], left: [0.42, 0.9, 0.34], lean: 0.24, drop: 0.12, legs: [[0.3, -0.16], [-0.12, 0.16]], head: [-0.22, 0] });
      case A.drive: return put2({ right: [-0.46, 1.04 - hand, 0.46], left: [0.46, 0.95, 0.3], lean: 0.34, turn: s * 0.1, drop: 0.06, legs: [[s * 0.85, -0.04], [-s * 0.85, 0.04]], lift: Math.abs(Math.cos(t * 13 + i)) * 0.06, head: [-0.3, 0] });
      case A.rise: { const u = smooth(0, 0.2, air); return put2({ right: [-0.15, 1.55 + u * 0.35, 0.34], left: [0.17, 1.5 + u * 0.3, 0.32], head: [-0.3, 0], legs: [[-0.12, -0.05], [-0.3, 0.05]] }); }
      case A.follow: { const d = smooth(0.32, 0.55, age), y = lerp(1.98, 1.1, d); return put2({ right: [-0.16, y, 0.44], left: [0.2, y - 0.3, 0.3], lift: high ? 0 : Math.sin(clamp(age / 0.5, 0, 1) * Math.PI) * 0.12, head: [-0.3 * (1 - d), 0], legs: [[0.05, -0.05], [-0.05, 0.05]] }); }
      case A.guard: { const k = Math.sin(t * 9 + i * 2); return put2({ right: [-0.72, 1.12 + k * 0.06, 0.3], left: [0.72, 1.12 - k * 0.06, 0.3], lean: 0.24, drop: 0.16, legs: [[0.22 + k * 0.12, -0.34], [0.22 - k * 0.12, 0.34]], head: [-0.2, 0] }); }
      case A.reach: return put2({ right: [-0.2, 2.02, 0.26], left: [0.24, 1.9, 0.2], head: [-0.4, 0], legs: [[-0.1, -0.08], [-0.35, 0.08]] });
      case A.swipe: { const u = smooth(0, 0.22, age); return put2({ right: [lerp(-0.75, 0.35, u), 0.95, 0.62], left: [0.5, 1.0, 0.1], lean: 0.42, turn: lerp(-0.4, 0.5, u), drop: 0.12, legs: [[0.5, -0.1], [-0.35, 0.1]] }); }
      case A.dunk: { const u = clamp(age / DUNK.time, 0, 1); return put2({ right: [-0.24, lerp(1.1, 1.95, smooth(0, 0.6, u)), lerp(0.34, 0.1, smooth(0, 0.55, u))], left: [0.42, 1.45, 0.34], lean: 0.08, head: [-0.45, 0], legs: [[0.95, -0.06], [-0.6, 0.06]] }, 22); }
      case A.hang: { const s2 = Math.sin(age * 9) * Math.exp(-age * 1.5) * 0.45; return put2(high > 0.12 ? { right: [-0.14, 2, 0.3], left: [0.14, 2, 0.3], legs: [[0.25 + s2, -0.08], [0.1 + s2, 0.08]], head: [-0.2, 0] } : { right: [-0.5, 1.1, 0.25], left: [0.5, 1.1, 0.25], legs: [[0.3, -0.12], [0.3, 0.12]], lean: 0.2, drop: 0.14 }, 24); }
      case A.stumble: { const k = Math.sin(t * 16); return put2({ right: [-0.7, 1.35 + k * 0.12, 0.05], left: [0.7, 1.35 - k * 0.12, 0.05], lean: -0.2, tip: k * 0.18, drop: 0.08, legs: [[-0.3, -0.22], [0.4, 0.22]] }); }
      case A.fall: { const u = smooth(0, 0.28, age) * (1 - smooth(0.8, 1.05, age)); return put2({ right: [-0.55, lerp(1.2, 0.72, u), -0.3], left: [0.55, lerp(1.2, 0.72, u), -0.3], lean: -0.45 * u, drop: 0.6 * u, legs: [[1.35 * u, -0.25], [1.2 * u, 0.25]], head: [0.2, 0] }); } // sat down on the floor
      case A.catch: return put2({ right: [-0.2, 1.25, 0.46], left: [0.2, 1.25, 0.46], lean: 0.08 });
      case A.cheer: limbs[i] = null; return c.animate('cheer', t, dt);
      case A.sad: return put2({ right: [-0.3, 0.72, 0.14], left: [0.3, 0.72, 0.14], lean: 0.24, head: [0.4, 0] });
      default: { const b = Math.sin(t * 1.9 + i); return put2({ right: [-0.43, 0.6 + b * 0.014, 0.1], left: [0.43, 0.6 + b * 0.014, 0.1], lean: b * 0.014, turn: Math.sin(t * 0.7 + i) * 0.06, head: [0, Math.sin(t * 0.5 + i) * 0.16] }, 10); }
    }
  }
  function render(f, dt) {
    const t = st.time, [bx, by, bz, mode, who, expose] = f.ball, holder = Math.round(who), own = bodies[holder]?.team ?? 0; let hx = bx, hy = by, hz = bz, held = false;
    court.dress(f.court); court.begin(dt); bounce += dt * (f.k[holder]?.[4] === A.drive ? 2.9 : 2.1); const up1 = Math.abs(Math.sin(bounce * Math.PI)); // 1: back in the hand
    f.k.forEach(([i, x, z, face, act, age, high, on, air]) => {
      const c = cast.keep(i); if (!c) return;
      const mine = i === holder && mode === M.hold, dunks = act === A.dunk || act === A.hang; if (!mine) swapped[i] = false;
      const lefty = Boolean(f.lefty[i]) !== swapped[i], side = lefty ? 1 : -1, up = dunks ? high / DUNK.high * reachOf(c) : high;
      c.group.position.set(x, up, z); c.group.rotation.y = face;
      dress(c, i, mine && act === A.idle ? A.dribble : act, age, t, lefty, up, air, 1 - up1, dt);
      if (act === A.dunk) touch(c, side, 0, RIM.y + 0.16, RIM.r * 0.75, smooth(0.4, 0.95, clamp(age / DUNK.time, 0, 1))); // over the iron, the ball in the palm
      else if (act === A.hang && age < DUNK.hang + 0.06) for (const q of [-1, 1]) touch(c, q, q * 0.13, RIM.y + 0.03, RIM.r * 0.9, q === side ? 1 : smooth(0.05, 0.25, age)); // both hands on it
      if (mine) { // the ball lives in the hand that has it
        if (act === A.rise || act === A.hold) { palm(c, -1, v); palm(c, 1, w); v.add(w).multiplyScalar(0.5); v.y += act === A.rise ? 0.1 : 0.02; if (act === A.hold) { v.x += Math.sin(face) * 0.06; v.z += Math.cos(face) * 0.06; } }
        else { palm(c, side, v); v.y = lerp(BALL, Math.max(0.5, v.y - BALL - 0.03), up1); }
        hx = v.x; hy = v.y; hz = v.z; held = true;
      } else if (i === holder && mode === M.dunk) { palm(c, side, v); const u = clamp(age / DUNK.time, 0, 1); hx = v.x; hy = v.y + lerp(0.02, 0.1, u); hz = v.z - 0.1 * u; held = true; }
      const own2 = `${mode}${i}${side}${act === A.rise}`; if (i === holder && own2 !== hold) { hold = own2; leftBall.copy(seenBall); glideFor = mode === M.shot || mode === M.loose ? 0.07 : 0.17; }
      const ring = rings[i]; ring.visible = on === 1; ring.position.set(x, 0.022 + i * 0.001, z); ring.scale.setScalar(mine ? 1.3 + Math.sin(t * 6) * 0.06 : 1);
      tags.set(i, x, 2.12 * c.size + up + 0.2, z, on ? 1 : 0.75);
    });
    if (glideFor > 0 && shown) { const k = clamp(glideFor / 0.17, 0, 1); hx = lerp(hx, leftBall.x, k); hy = lerp(hy, leftBall.y, k); hz = lerp(hz, leftBall.z, k); glideFor -= dt; } // from hand to hand without a jump
    seenBall.set(hx, hy, hz);
    put(hx, hy, hz, 0, held ? bounce * 3 : -t * 9);
    glow.visible = expose > 0 && held; if (glow.visible) { glow.position.set(hx, hy, hz); glow.scale.setScalar(1.15 + Math.sin(t * 22) * 0.18); }
    for (let k = 0; k < trails.length; k++) { if (mode === M.shot && k === own && by > 2) trails[k].push(v.set(bx, by, bz), 0.1); else if (mode !== M.shot) trails[k].clear(); }
    if (pop.age < 1.3) { pop.age += dt; pop.visible = pop.age < 1.3; pop.position.y += dt * 0.5; const k = 1 + 0.5 * (1 - smooth(0, 0.16, pop.age)); const n = k * Math.min(1, st.camera.position.distanceTo(pop.position) / 9); pop.scale.set(2.5 * n, 0.78 * n, 1); pop.material.opacity = 1 - smooth(0.95, 1.3, pop.age); }
    court.end();
    court.score(f.left, teams.map((q, i) => [q.short, f.score[i], q.color]));

    // ---- camera: behind the play, closer when somebody goes up, right under the rim for a dunk
    const enter = f.ph !== last; last = f.ph; close = lerp(close, mode === M.dunk ? 1 : mode === M.shot ? 0.45 : 0, clamp(dt * 5, 0, 1));
    if (f.ph === 'over') { const win = f.score[0] >= f.score[1] ? 0 : 1, on = f.k.filter((q) => bodies[q[0]].team === win && q[7]), mx = on.reduce((s, q) => s + q[1], 0) / (on.length || 1), mz = on.reduce((s, q) => s + q[2], 0) / (on.length || 1), a = Math.sin(t * 0.3) * 0.5; st.shot([mx + Math.sin(a) * 4.6, 2.2, mz + Math.cos(a) * 4.6], [mx, 1.3, mz], enter ? 0 : 3, dt, 46); }
    else if (f.ph === 'intro') st.shot([Math.sin(t * 0.3) * 3.5, 3, 14.6 - f.t * 0.5], [0, 1.6, 6], shown ? 2 : 0, dt, 42);
    else if (f.ph === 'score' && f.k[holder]?.[4] === A.hang) st.shot([3.5, 2.5, 4.6], [0, 2.3, 0.3], 4, dt, 46); // the hand on the rim, from the side
    else if (f.ph === 'score') { const q = f.k[holder]; st.shot([q[1] * 0.5 + 2.6, 2.6, clamp(q[2] + 4.6, 5, 12)], [q[1] * 0.6, 1.9, q[2] * 0.5], 2.4, dt, 46); }
    else { const deep = clamp(bz, 0, 9), eyeZ = lerp(11.6, 14.4, deep / 9) - close * 2.4; const beside = mode === M.dunk ? close : 0; st.shot([bx * 0.42 + close * 0.6 + beside * 3.4, 4.3 - close * 1.3, eyeZ - beside * 4.4], [bx * 0.5, 1.6 + close * 0.8, lerp(deep * 0.5, 0.6, close)], shown ? 2.4 : 0, dt, 42 - close * 4); }
    before = f.score; shown = true; st.shadowAt(0, 4); crowd.update(dt); st.render(dt);
  }
  function event(kind, _words, who, f) {
    const i = bodies.findIndex((b) => b.id === who), q = f.k[i], k = bodies[i]?.team ?? 0, team = teams[k];
    if (['in', 'swish', 'dunk'].includes(kind)) {
      const worth = Math.max(2, f.score[k] - before[k]), big = kind === 'dunk' || worth === 3; court.net(kind === 'dunk'); crowd.cheer(big ? 1.8 : 1); if (kind === 'dunk') st.shake = 0.9;
      st.fx.emit(big ? 80 : 36, { x: 0, y: RIM.y - 0.2, z: 0 }, { colors: [team.color, '#ffffff', GOLD], speed: kind === 'dunk' ? 3 : 2, up: 2.4, size: 0.08, life: 1.1, gravity: 4 });
      shout(kind === 'dunk' ? 'SLAM!' : `+${worth}`, big ? GOLD : '#ffffff', -1.6, 2.5, 0.4);
    }
    if (kind === 'cross' && q) swapped[i] = !swapped[i]; // over to the other hand
    if (kind === 'check' && q) shout('CHECK', '#ffffff', q[1], 2.9, q[2]);
    if (kind === 'whistle') shout('OUT!', '#ffd23f', clamp(f.ball[0], -5, 5), 2.4, clamp(f.ball[2], 0.5, 8));
    if (kind === 'bump' && q) { st.shake = Math.max(st.shake || 0, 0.1); st.fx.emit(8, { x: q[1], y: 0.9, z: q[2] - 0.35 }, { colors: ['#ffffff', team.color], speed: 1.3, up: 0.6, size: 0.06, life: 0.35, gravity: 3 }); }
    if (kind === 'truck' && q) { shout('BIG BUMP!', '#ffb06b', q[1], 3.1, q[2]); st.shake = 0.5; crowd.cheer(0.9); }
    if (kind === 'sky' && q) shout('REBOUND!', '#8fe6ff', q[1], 3.2, q[2]);
    if (kind === 'tip' && q) shout('TIPPED!', '#7dff9f', q[1], 2.9, q[2]);
    if (kind === 'block' && q) { shout('BLOCK!', '#ff8f7a', q[1], 3.3, q[2]); st.shake = 0.6; crowd.cheer(1.2); st.fx.emit(24, { x: q[1], y: 2.6, z: q[2] }, { colors: ['#ffffff', team.color], speed: 2.4, up: 1, size: 0.09, life: 0.6, gravity: 3 }); }
    if (kind === 'steal' && q) { shout('STEAL!', '#7dff9f', q[1], 3.1, q[2]); crowd.cheer(0.9); st.fx.emit(16, { x: q[1], y: 1, z: q[2] }, { colors: ['#7dff9f', '#ffffff'], speed: 2, up: 1.4, size: 0.08, life: 0.6, gravity: 4 }); }
    if (kind === 'ankles' && q) { shout('ANKLES!', '#8fe6ff', q[1], 3.1, q[2]); crowd.cheer(0.9); st.fx.emit(20, { x: q[1], y: 0.15, z: q[2] }, { colors: ['#fff3da', '#e9b48a'], speed: 1.4, up: 0.7, size: 0.12, life: 0.5, gravity: 1 }); }
    if (kind === 'rim' || kind === 'board') st.shake = 0.2;
    if (kind === 'over') court.party();
  }
  return { render, event, stage: st, resize: () => st.resize(), dispose() { cast.dispose(); tags.dispose(); for (const m of cards.values()) m.dispose(); glowMap.dispose(); court.dispose(); } };
}
