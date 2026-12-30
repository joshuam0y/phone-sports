// 1 on 1 and 2 on 2. Draws the plain frames made by basketball-game-core.js on the court of basketball-court.js.
import { THREE, Trail, pose, flip, runPose, clamp, lerp, smooth, teamAvatar } from './baseball-kit.js';
import { ACTS, MODES_OF_BALL } from './basketball-game-core.js';
import { BALL, RIM } from './basketball-shot.js';
import { GOLD, createCourt, createTags } from './basketball-court.js';
import { createCast, fromBody, painted } from './scenery.js';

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
  const cards = new Map(), card = (word, color) => { const key = word + color; if (!cards.has(key)) cards.set(key, painted(512, 160, (g) => { g.font = '800 120px "Arial Rounded MT Bold","Nunito",system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 26; g.strokeStyle = '#1c1530'; g.strokeText(word, 256, 84, 470); g.fillStyle = color; g.fillText(word, 256, 84, 470); })); return cards.get(key); };
  const pop = new THREE.Sprite(new THREE.SpriteMaterial({ map: card('+2', '#ffffff'), depthTest: false, transparent: true, fog: false })); pop.renderOrder = 75; pop.visible = false; pop.age = 9; scene.add(pop);
  const shout = (word, color, x, y, z) => { pop.material.map = card(word, color); pop.position.set(x, y, z); pop.age = 0; };

  let last = '', shown = false, close = 0, bounce = 0, before = [0, 0];
  /** down: 1 when the ball is on the floor. */
  function dress(c, i, act, age, t, lefty, high, air, down, dt) {
    const put2 = (p) => pose(c, lefty ? flip(p) : p), s = Math.sin(t * 13 + i), hand = down * 0.3;
    switch (act) {
      case A.move: return runPose(c, t);
      case A.dribble: return put2({ right: [-0.46, 1.02 - hand, 0.42], left: [0.42, 0.9, 0.34], lean: 0.24, drop: 0.12, legs: [[0.3, -0.16], [-0.12, 0.16]], head: [-0.22, 0] });
      case A.drive: return put2({ right: [-0.46, 1.04 - hand, 0.46], left: [0.46, 0.95, 0.3], lean: 0.34, turn: s * 0.1, drop: 0.06, legs: [[s * 0.85, -0.04], [-s * 0.85, 0.04]], lift: Math.abs(Math.cos(t * 13 + i)) * 0.06, head: [-0.3, 0] });
      case A.rise: { const u = smooth(0, 0.2, air); return put2({ right: [-0.15, 1.55 + u * 0.35, 0.34], left: [0.17, 1.5 + u * 0.3, 0.32], head: [-0.3, 0], legs: [[-0.12, -0.05], [-0.3, 0.05]] }); }
      case A.follow: { const d = smooth(0.32, 0.55, age), y = lerp(1.98, 1.1, d); return put2({ right: [-0.16, y, 0.44], left: [0.2, y - 0.3, 0.3], lift: high ? 0 : Math.sin(clamp(age / 0.5, 0, 1) * Math.PI) * 0.12, head: [-0.3 * (1 - d), 0], legs: [[0.05, -0.05], [-0.05, 0.05]] }); }
      case A.guard: { const k = Math.sin(t * 9 + i * 2); return put2({ right: [-0.72, 1.12 + k * 0.06, 0.3], left: [0.72, 1.12 - k * 0.06, 0.3], lean: 0.24, drop: 0.16, legs: [[0.22 + k * 0.12, -0.34], [0.22 - k * 0.12, 0.34]], head: [-0.2, 0] }); }
      case A.reach: return put2({ right: [-0.2, 2.02, 0.26], left: [0.24, 1.9, 0.2], head: [-0.4, 0], legs: [[-0.1, -0.08], [-0.35, 0.08]] });
      case A.swipe: { const u = smooth(0, 0.22, age); return put2({ right: [lerp(-0.75, 0.35, u), 0.95, 0.62], left: [0.5, 1.0, 0.1], lean: 0.42, turn: lerp(-0.4, 0.5, u), drop: 0.12, legs: [[0.5, -0.1], [-0.35, 0.1]] }); }
      case A.dunk: { const u = clamp(age / 0.5, 0, 1); return put2({ right: [-0.2, lerp(1.1, 2.12, smooth(0, 0.6, u)), lerp(0.3, 0.55, smooth(0.55, 1, u))], left: [0.4, 1.5, 0.3], lean: 0.1, head: [-0.45, 0], legs: [[0.75, -0.06], [-0.55, 0.06]] }); }
      case A.stumble: { const k = Math.sin(t * 16); return put2({ right: [-0.7, 1.35 + k * 0.12, 0.05], left: [0.7, 1.35 - k * 0.12, 0.05], lean: -0.2, tip: k * 0.18, drop: 0.08, legs: [[-0.3, -0.22], [0.4, 0.22]] }); }
      case A.fall: { const u = smooth(0, 0.28, age) * (1 - smooth(0.8, 1.05, age)); return put2({ right: [-0.55, lerp(1.2, 0.72, u), -0.3], left: [0.55, lerp(1.2, 0.72, u), -0.3], lean: -0.45 * u, drop: 0.6 * u, legs: [[1.35 * u, -0.25], [1.2 * u, 0.25]], head: [0.2, 0] }); } // sat down on the floor
      case A.catch: return put2({ right: [-0.2, 1.25, 0.46], left: [0.2, 1.25, 0.46], lean: 0.08 });
      case A.cheer: return c.animate('cheer', t, dt);
      case A.sad: return put2({ right: [-0.3, 0.72, 0.14], left: [0.3, 0.72, 0.14], lean: 0.24, head: [0.4, 0] });
      default: return c.animate('idle', t, dt);
    }
  }
  function render(f, dt) {
    const t = st.time, [bx, by, bz, mode, who, expose] = f.ball, holder = Math.round(who), own = bodies[holder]?.team ?? 0; let hx = bx, hy = by, hz = bz, held = false;
    court.dress(f.court); court.begin(dt); bounce += dt * (f.k[holder]?.[4] === A.drive ? 2.9 : 2.1); const up1 = Math.abs(Math.sin(bounce * Math.PI)); // 1: back in the hand
    f.k.forEach(([i, x, z, face, act, age, high, on, air]) => {
      const c = cast.keep(i); if (!c) return;
      const lefty = f.lefty[i] ?? 0, mine = i === holder && (mode === M.hold || (mode === M.dead && f.ph !== 'score' && f.ph !== 'over'));
      c.group.position.set(x, high, z); c.group.rotation.y = face;
      dress(c, i, mine && act === A.idle ? A.dribble : act, age, t, lefty, high, air, 1 - up1, dt);
      if (mine && act !== A.move) { // the ball lives in the hand that has it
        if (act === A.rise) fromBody(c, 0, 1.62 + smooth(0, 0.2, air) * 0.35, 0.36, v); else { fromBody(c, lefty ? 0.46 : -0.46, 0, 0.56, v); v.y = lerp(BALL, 0.92, up1); }
        hx = v.x; hy = v.y; hz = v.z; held = true;
      } else if (i === holder && mode === M.dunk) { fromBody(c, lefty ? 0.2 : -0.2, lerp(1.2, 2.24, smooth(0, 0.3, age)), lerp(0.36, 0.6, smooth(0.28, 0.5, age)), v); hx = v.x; hy = v.y; hz = v.z; }
      const ring = rings[i]; ring.visible = on === 1; ring.position.set(x, 0.022 + i * 0.001, z); ring.scale.setScalar(mine ? 1.3 + Math.sin(t * 6) * 0.06 : 1);
      tags.set(i, x, 2.12 * c.size + high + 0.2, z, on ? 1 : 0.75);
    });
    put(hx, hy, hz, 0, held ? bounce * 3 : -t * 9);
    glow.visible = expose > 0 && held; if (glow.visible) { glow.position.set(hx, hy, hz); glow.scale.setScalar(1.15 + Math.sin(t * 22) * 0.18); }
    for (let k = 0; k < trails.length; k++) { if (mode === M.shot && k === own && by > 2) trails[k].push(v.set(bx, by, bz), 0.1); else if (mode !== M.shot) trails[k].clear(); }
    if (pop.age < 1.3) { pop.age += dt; pop.visible = pop.age < 1.3; pop.position.y += dt * 0.5; const k = 1 + 0.5 * (1 - smooth(0, 0.16, pop.age)); pop.scale.set(2.5 * k, 0.78 * k, 1); pop.material.opacity = 1 - smooth(0.95, 1.3, pop.age); }
    court.end();
    court.score(f.left, teams.map((q, i) => [q.short, f.score[i], q.color]), f.sudden ? 'Next basket wins' : ends);

    // ---- camera: behind the play, closer when somebody goes up, right under the rim for a dunk
    const enter = f.ph !== last; last = f.ph; close = lerp(close, mode === M.dunk ? 1 : mode === M.shot ? 0.45 : 0, clamp(dt * 5, 0, 1));
    if (f.ph === 'over') { const win = f.score[0] >= f.score[1] ? 0 : 1, on = f.k.filter((q) => bodies[q[0]].team === win && q[7]), mx = on.reduce((s, q) => s + q[1], 0) / (on.length || 1), mz = on.reduce((s, q) => s + q[2], 0) / (on.length || 1), a = Math.sin(t * 0.3) * 0.5; st.shot([mx + Math.sin(a) * 4.6, 2.2, mz + Math.cos(a) * 4.6], [mx, 1.3, mz], enter ? 0 : 3, dt, 46); }
    else if (f.ph === 'intro') st.shot([Math.sin(t * 0.3) * 3.5, 3, 14.6 - f.t * 0.5], [0, 1.6, 6], shown ? 2 : 0, dt, 42);
    else if (f.ph === 'score') { const q = f.k[holder]; st.shot([q[1] * 0.5 + 2.6, 2.6, clamp(q[2] + 4.6, 5, 12)], [q[1] * 0.6, 1.9, q[2] * 0.5], 2.4, dt, 46); }
    else { const deep = clamp(bz, 0, 9), eyeZ = lerp(11.6, 14.4, deep / 9) - close * 2.4; st.shot([bx * 0.42 + close * 0.6, 4.3 - close * 1.3, eyeZ], [bx * 0.5, 1.6 + close * 0.8, lerp(deep * 0.5, 0.6, close)], shown ? 2.4 : 0, dt, 42 - close * 4); }
    before = f.score; shown = true; st.shadowAt(0, 4); crowd.update(dt); st.render(dt);
  }
  function event(kind, _words, who, f) {
    const i = bodies.findIndex((b) => b.id === who), q = f.k[i], k = bodies[i]?.team ?? 0, team = teams[k];
    if (['in', 'swish', 'dunk'].includes(kind)) {
      const worth = Math.max(2, f.score[k] - before[k]), big = kind === 'dunk' || worth === 3; court.net(kind === 'dunk'); crowd.cheer(big ? 1.8 : 1); if (kind === 'dunk') st.shake = 0.9;
      st.fx.emit(big ? 80 : 36, { x: 0, y: RIM.y - 0.2, z: 0 }, { colors: [team.color, '#ffffff', GOLD], speed: kind === 'dunk' ? 3 : 2, up: 2.4, size: 0.08, life: 1.1, gravity: 4 });
      shout(kind === 'dunk' ? 'SLAM!' : `+${worth}`, big ? GOLD : '#ffffff', -1.6, 2.5, 0.4);
    }
    if (kind === 'block' && q) { shout('BLOCK!', '#ff8f7a', q[1], 3.3, q[2]); st.shake = 0.6; crowd.cheer(1.2); st.fx.emit(24, { x: q[1], y: 2.6, z: q[2] }, { colors: ['#ffffff', team.color], speed: 2.4, up: 1, size: 0.09, life: 0.6, gravity: 3 }); }
    if (kind === 'steal' && q) { shout('STEAL!', '#7dff9f', q[1], 3.1, q[2]); crowd.cheer(0.9); st.fx.emit(16, { x: q[1], y: 1, z: q[2] }, { colors: ['#7dff9f', '#ffffff'], speed: 2, up: 1.4, size: 0.08, life: 0.6, gravity: 4 }); }
    if (kind === 'ankles' && q) { shout('ANKLES!', '#8fe6ff', q[1], 3.1, q[2]); crowd.cheer(0.9); st.fx.emit(20, { x: q[1], y: 0.15, z: q[2] }, { colors: ['#fff3da', '#e9b48a'], speed: 1.4, up: 0.7, size: 0.12, life: 0.5, gravity: 1 }); }
    if (kind === 'rim' || kind === 'board') st.shake = 0.2;
    if (kind === 'over') court.party();
  }
  return { render, event, stage: st, resize: () => st.resize(), dispose() { cast.dispose(); tags.dispose(); for (const m of cards.values()) m.dispose(); glowMap.dispose(); court.dispose(); } };
}
