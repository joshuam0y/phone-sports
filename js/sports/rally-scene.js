// Draws a rally match: court, players, ball and the cues that show when and where to swing.
import * as THREE from '../../vendor/three.module.js';
import { SPORT, ballPos, tossTime, TOSS, windowOf } from './rally-core.js';
import { withRow } from './knack.js';
import { buildVenue } from './rally-venues.js';
import { RacketPlayer } from './rally-players.js';
import { randomAvatar } from '../avatar.js';
import { createSportQuality } from '../quality.js';
import { rng, clamp, damp, lerp, smooth, disposeTree, mergeColored, warmUp } from '../scene-util.js';
import { FONT } from '../fonts.js';
import { nameCard, painted } from './scenery.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const MAX_PIXELS = 1600 * 1000;
// back, up: camera behind the player's waiting place; look: [height, distance from the net on the far side]
const VIEW = {
  tennis: { z: 17.2, up: 5.7, look: [0.6, 1.5], fov: 46, wide: 9.6 },
  pickleball: { z: 13, up: 4.9, look: [0.6, 0.6], fov: 46, wide: 7.2 },
  badminton: { z: 11.3, up: 4.3, look: [1.25, 0.8], fov: 48, wide: 6.6 },
  tabletennis: { z: 5.5, up: 3.95, look: [0.72, 0.15], fov: 44, wide: 3.4 },
};
const BALL = { tennis: 0.105, pickleball: 0.1, badminton: 0.15, tabletennis: 0.05 };

function makeBall(id) {
  const r = BALL[id];
  if (id === 'badminton') {
    const parts = [[new THREE.SphereGeometry(0.42, 12, 8).translate(0, 0.35, 0), '#ff4b3a'], [new THREE.CylinderGeometry(0.42, 0.42, 0.25, 12).translate(0, 0.22, 0), '#ffffff'],
      [new THREE.CylinderGeometry(0.4, 1.05, 1.7, 12, 1, true).translate(0, -0.75, 0), '#ffffff'], [new THREE.TorusGeometry(0.72, 0.05, 6, 14).rotateX(Math.PI / 2).translate(0, -0.8, 0), '#2ec4ff']];
    const m = new THREE.Mesh(mergeColored(parts, false), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x666666 }));
    m.scale.setScalar(r); return m;
  }
  const parts = [[new THREE.SphereGeometry(1, 20, 14), { tennis: '#d9f52b', pickleball: '#ffe81f', tabletennis: '#fff4e0' }[id]]];
  if (id === 'tennis') parts.push([new THREE.TorusGeometry(0.95, 0.09, 6, 26).rotateX(0.7), '#ffffff']);
  if (id === 'pickleball') for (let i = 0; i < 14; i++) { const y = 1 - 2 * (i + 0.5) / 14, a = i * 2.4, q = Math.sqrt(1 - y * y); parts.push([new THREE.SphereGeometry(0.17, 7, 5).translate(Math.cos(a) * q * 0.92, y * 0.92, Math.sin(a) * q * 0.92), '#7d6a00']); }
  const m = new THREE.Mesh(mergeColored(parts, false), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x555544 }));
  m.scale.setScalar(r); return m;
}

export function createRallyScene(canvas, match, { view = null, here = () => null, court = 'home' } = {}) {
  const id = match.sportId, c = SPORT[id], cfg = VIEW[id], renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(), venue = buildVenue(id, scene, { doubles: match.doubles, court });
  renderer.setClearColor(venue.clear);
  const cast = () => match.players.map((p) => { const a = new RacketPlayer(id, p.avatar ? p : { ...p, avatar: randomAvatar(rng(p.seat * 31 + 12)) }); scene.add(a.group); return a; });
  let people = cast();

  const ball = makeBall(id); ball.castShadow = true; scene.add(ball);
  const flat = (geo, color, opacity, order = 3) => { const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); m.renderOrder = order; m.visible = false; scene.add(m); return m; };
  const small = c.top ? 0.36 : 1;
  const shade = flat(new THREE.CircleGeometry(0.2 * small, 24), 0x081018, 0.5);
  const mark = flat(new THREE.RingGeometry(0.26 * small, 0.36 * small, 32), 0xffffff, 0.9), dot = flat(new THREE.CircleGeometry(0.1 * small, 16), 0xffffff, 0.9);
  const dust = flat(new THREE.RingGeometry(0.7, 1, 24), 0xffffff, 0.7);
  // Trail: a string of shrinking beads.
  const TR = 16, trail = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: id === 'badminton' ? 0xbfeaff : 0xffffff, transparent: true, opacity: 0.32, depthWrite: false }), TR);
  trail.frustumCulled = false; scene.add(trail);
  const past = Array.from({ length: TR }, () => V(0, -9, 0));
  // Contact rings: one target and one that closes on it.
  const R = c.top ? 0.17 : 0.36, line = (a, b, color, order) => { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 40), new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false, depthWrite: false })); m.renderOrder = order; m.visible = false; scene.add(m); return m; };
  const target = line(R * 0.86, R, 0xffffff, 20), halo = line(0, R * 0.86, 0xffffff, 19), closing = line(0.88, 1, 0xffffff, 21);
  // Floating words such as "Perfect!".
  const words = new Map(), pops = [];
  function word(text, color) {
    const key = text + color;
    if (!words.has(key)) {
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const x = cv.getContext('2d');
      x.font = `900 84px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
      x.lineWidth = 20; x.strokeStyle = '#14203a'; x.strokeText(text, 256, 66, 490); x.fillStyle = color; x.fillText(text, 256, 66, 490);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; words.set(key, t);
    }
    return words.get(key);
  }
  function pop(text, color, x, y, z) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: word(text, color), transparent: true, depthTest: false, depthWrite: false }));
    m.renderOrder = 30; m.position.set(x, y, z); m.userData.age = 0; scene.add(m); pops.push(m);
  }

  let side = view, frames = 0, joy = 0, time = 0, ratio = Math.min(globalThis.devicePixelRatio || 1, 2), dead = false;
  const cams = [0, 1].map((team) => ({ team, cam: new THREE.PerspectiveCamera(cfg.fov, 1, 0.1, 500), x: 0, z: 0, snap: true }));
  const sides = () => {
    if (side === 0 || side === 1) return [side];
    if (side === 'split') return [0, 1];
    const at = here(), ids = at && new Set([...at].map((i) => `p${i}`)), ends = (own) => [0, 1].filter((t) => match.players.some((p) => p.human && p.team === t && (!own || own.has(p.id)))), h = ids ? ends(ids) : [];
    if (h.length) return h; // people at other computers have their own end there
    const all = ends(null); return ids ? all.slice(0, 1) : all.length ? all : [0];
  };
  const tuner = createSportQuality();
  function resize() {
    const w = canvas.clientWidth || 1280, h = canvas.clientHeight || 720;
    renderer.setPixelRatio(Math.min(ratio, Math.sqrt(MAX_PIXELS / (w * h))) * tuner.value); renderer.setSize(w, h, false);
  }
  function aimCamera(v, aspect, dt) {
    const s = v.team === 0 ? 1 : -1, mine = match.players.filter((p) => p.team === v.team), me = mine.filter((p) => p.human);
    const list = me.length ? me : mine, px = list.reduce((a, p) => a + p.x, 0) / list.length;
    const k = v.snap ? 1 : damp(2.2, dt);
    // Stand a little to one side so that the player does not hide the ball.
    const off = c.top ? 0.95 : list.length > 1 ? 0 : 0.7;
    v.x += (px * 0.42 + s * off - v.x) * k; v.snap = false;
    // Move back on narrow views until the court still fits.
    const half = Math.tan(cfg.fov * Math.PI / 360) * aspect, near = c.L / 2 + (c.top ? 0.7 : 0.4), need = near + (cfg.wide / 2) / half;
    const narrow = aspect < 1.35, z = narrow ? Math.max(cfg.z, need) : cfg.z, up = cfg.up * lerp(1, z / cfg.z, 0.75);
    v.cam.position.set(v.x, up, s * z); 
    if (narrow) { // narrow view: put the near end of the court low in the picture and fill the rest with it
      const t = Math.tan(cfg.fov * Math.PI / 360), pitch = Math.atan(up / (z - c.L / 2 - (c.top ? 1.2 : 0.7))) - Math.atan(0.78 * t);
      v.cam.lookAt(v.x * 0.45, up - Math.tan(pitch) * (z + 2), -s * 2);
    } else v.cam.lookAt(v.x * 0.45, cfg.look[0], -s * cfg.look[1]);
    v.cam.near = Math.max(0.1, z - c.L / 2 - (c.top ? 2 : 4)); // leave out anything between the camera and the player
    v.cam.aspect = aspect; v.cam.updateProjectionMatrix();
  }

  const o = new THREE.Object3D(), last = V(), dir = V(), UP = V(0, 1, 0);
  function drawBall(dt) {
    const b = ballPos(match), over = c.top && Math.abs(b.x) < c.W / 2 && Math.abs(b.z) < c.L / 2 && b.y > c.top - 0.05;
    dir.set(b.x - last.x, b.y - last.y, b.z - last.z);
    const jump = dir.length() > 3; last.set(b.x, b.y, b.z);
    ball.position.copy(last); if (id !== 'badminton') { ball.position.y += Math.max(0, BALL[id] - c.r); ball.rotation.x += dt * 9; ball.rotation.z += dt * 3; }
    else if (match.shot && dir.lengthSq() > 1e-7) ball.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize()), 0.5);
    else if (!match.shot) ball.quaternion.setFromUnitVectors(UP, V(0, -1, 0));
    const ground = over ? c.top : 0, high = clamp((b.y - ground) / 4, 0, 1);
    shade.visible = true; shade.position.set(b.x, ground + 0.03, b.z); shade.scale.setScalar(lerp(1, 1.9, high)); shade.material.opacity = lerp(0.6, 0.35, high);
    for (let i = TR - 1; i > 0; i--) past[i].copy(past[i - 1]); past[0].copy(ball.position);
    if (jump || match.phase === 'serve') for (const p of past) p.copy(ball.position);
    for (let i = 0; i < TR; i++) { o.position.copy(past[i]); o.scale.setScalar(BALL[id] * (id === 'badminton' ? 0.75 : 0.95) * (1 - i / TR) * (match.phase === 'serve' || i < 2 ? 0.001 : 1)); o.updateMatrix(); trail.setMatrixAt(i, o.matrix); }
    trail.instanceMatrix.needsUpdate = true;
    return b;
  }
  function drawCues() {
    const { shot, contact: k } = match, live = match.phase === 'rally' && shot;
    const land = live && shot.events.filter((e) => e.type === 'bounce')[shot.landing || 0], u = live ? match.time - shot.t0 : 0;
    const person = live && match.players[1 - shot.team === 0 ? 0 : 1] && match.players.some((p) => p.team !== shot.team && p.human && !p.bot);
    // A person's own shot is marked too, in their colour: early and late swings are how they aim, so they see at once where it goes.
    const by = live && match.players[shot.by], own = !!(by?.human && !by.bot);
    const show = !!land && u < land.u && (person || own) && shot.events[0].type !== 'net';
    mark.visible = dot.visible = show;
    if (show) {
      const col = !shot.good ? 0xff4d4d : own ? by.color : 0xffffff, s = (own && !c.top ? 1.5 : 1) + 0.9 * (1 - clamp(u / land.u, 0, 1));
      for (const m of [mark, dot]) { m.position.set(land.x, land.y - c.r + 0.035, land.z); m.material.color.set(col); } mark.scale.setScalar(s);
    }
    const p = k && match.players[k.seat], on = !!(live && p?.human && !p.bot && !(p.swing && p.swing.t >= shot.t0 && Math.abs(p.swing.at - k.t) < 0.4));
    target.visible = closing.visible = halo.visible = on;
    if (on) {
      const left = k.t - match.time, w = windowOf(match), hot = Math.abs(left) < w * 0.6, col = hot ? 0x5cff7a : left < 0 ? 0xffb14d : 0xffffff;
      for (const m of [target, closing, halo]) { m.position.set(k.x, k.y, k.z); m.material.color.set(col); }
      closing.scale.setScalar(R * (1 + 2.6 * clamp(left / 0.8, 0, 1.4))); closing.material.opacity = smooth(1.15, 0.7, left);
      target.material.opacity = smooth(1.3, 0.8, left); halo.material.opacity = hot ? 0.38 : 0.1;
    }
  }
  // Names over the heads of the people, as soon as there is more than one of them.
  const nameTags = [], nameOn = (p) => { const name = String(p.name).slice(0, 12), key = `name ${name} ${p.color}`; if (!words.has(key)) words.set(key, painted(512, 128, (g) => nameCard(g, name, p.color, 256, 64, 500, 64))); return words.get(key); };
  function drawNames() {
    const human = match.players.filter((p) => p.human), many = human.length > 1 && match.winner === null;
    match.players.forEach((p, i) => {
      const on = many && p.human, tag = (nameTags[i] ??= (() => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: nameOn(p), transparent: true, depthTest: false, depthWrite: false })); m.renderOrder = 18; scene.add(m); return m; })()); tag.visible = on; if (!on) return;
      tag.material.map = nameOn(p); tag.scale.set(c.top ? 0.9 : 1.8, c.top ? 0.225 : 0.45, 1); tag.position.set(p.x, (c.top ? 2 : 2.1) + Math.max(0, p.y ?? p.h ?? 0), p.z);
    });
  }
  function drawPeople(dt, b) {
    drawNames();
    match.players.forEach((p, i) => {
      const a = people[i], k = match.contact?.seat === i ? match.contact : null, serving = match.phase === 'serve' && match.server === i;
      let prep = 0, reach = null;
      if (k) { const left = k.t - match.time; prep = smooth(0.75, 0.25, left); reach = k; }
      if (serving) { const t = tossTime(match); prep = t === null ? 0 : smooth(0, TOSS.ideal, t); reach = b; }
      const mood = match.phase === 'point' && match.pointTo != null ? (match.pointTo === p.team ? 1 : match.winner !== null ? -1 : -0.6) : match.phase === 'over' ? (match.winner === p.team ? 1 : -1) : 0;
      const since = match.time - match.phaseAt;
      if (p.swing?.near !== undefined && reach) { a.setHit(reach.x, reach.y, reach.z); a.hitFor = p.swing.at; } // waiting for the host: on its way to the ball
      a.update(p, { time: match.time, dt, ball: reach, prep, side: k?.side ?? 1, high: k?.high ?? false, serving, mood: mood && since > 0.35 && (since < 1.6 || match.winner !== null) ? mood : 0 });
    });
  }

  // The rings show when and where to swing, so they never leave the picture: a ball outside it has them at the edge.
  const eyeV = new THREE.Vector3(), rayV = new THREE.Vector3();
  function ringsInView(cam) {
    const k = match.contact; if (!k || !target.visible) return;
    eyeV.set(k.x, k.y, k.z); const depth = -rayV.copy(eyeV).applyMatrix4(cam.matrixWorldInverse).z;
    let x = k.x, y = k.y, z = k.z;
    eyeV.project(cam);
    const behind = depth < cam.near, sx = behind ? -eyeV.x : eyeV.x, sy = behind ? -Math.abs(eyeV.y) - 1 : eyeV.y, edge = R / (Math.max(1, depth) * Math.tan(cam.fov * Math.PI / 360));
    const mx = Math.max(0.3, 0.97 - edge * 1.3 / cam.aspect), top = Math.max(0.2, 0.8 - edge * 1.3), bar = 190 / (canvas.clientHeight || 720), low = -Math.max(0.2, 1 - bar - edge * 1.1); // above the bar with the room and End game
    if (behind || Math.abs(sx) > mx || sy > top || sy < low) {
      rayV.set(clamp(sx, -mx, mx), clamp(sy, low, top), 0.5).unproject(cam).sub(cam.position).normalize();
      const d = Math.max(2.2, depth) / Math.max(0.2, rayV.dot(eyeV.set(0, 0, -1).transformDirection(cam.matrixWorld)));
      x = cam.position.x + rayV.x * d; y = cam.position.y + rayV.y * d; z = cam.position.z + rayV.z * d;
    }
    for (const m of [target, closing, halo]) m.position.set(x, y, z);
  }

  const COLORS = { 'Perfect!': '#7dff8f', 'Perfect drop!': '#7dff8f', 'Perfect lob!': '#7dff8f', 'Drop shot!': '#7fd4ff', 'High lob!': '#7fd4ff', 'Smash!': '#ffd23f', Good: '#ffffff', Early: '#7fd4ff', Late: '#ffb14d', 'Too early': '#7fd4ff', 'Too late': '#ffb14d' };
  warmUp(renderer, scene, cams[0].cam);
  return {
    /** Visual side of a match event. */
    event(e) {
      if (e.type === 'hit') {
        const a = people[e.seat]; a.setHit(e.x, e.y, e.z); a.hitFor = match.players[e.seat].swing?.at;
        if (e.label) pop(withRow(e.label, e.row), e.row ? '#ffd23f' : COLORS[e.label] || '#ffffff', e.x, e.y + (c.top ? 0.35 : 0.8), e.z);
      }
      if (e.type === 'whiff' && e.label) pop(e.label, COLORS[e.label], e.x, e.y + (c.top ? 0.35 : 0.8), e.z);
      if (e.type === 'bounce') { dust.position.set(e.x, e.y - c.r + 0.03, e.z); dust.userData.age = 0; dust.visible = true; }
      if (e.type === 'point') joy = e.over ? 1.6 : clamp(0.45 + e.shots * 0.05, 0, 1);
    },
    root: scene,
    /** Other people have come on (a cup). */
    recast() { for (const a of people) { a.group.removeFromParent(); a.dispose(); } people = cast(); for (const k of cams) k.snap = true; },
    setView(v) { side = v; for (const k of cams) k.snap = true; },
    render(dt) {
      if (dead) return;
      time += dt; joy = Math.max(0, joy - dt * (match.phase === 'over' ? 0.12 : 0.5));
      // Lower the resolution when the computer cannot keep up.
      if (tuner.tick()) resize();
      venue.crowd.update(time, Math.min(1, joy));
      const b = drawBall(dt); drawCues(); drawPeople(dt, b);
      if (dust.visible) { const a = (dust.userData.age += dt) / 0.35; dust.scale.setScalar((0.12 + 0.5 * a) * (c.top ? 0.4 : 1)); dust.material.opacity = 0.7 * (1 - a); if (a >= 1) dust.visible = false; }
      for (let i = pops.length - 1; i >= 0; i--) {
        const m = pops[i], a = (m.userData.age += dt), k = (c.top ? 0.34 : 1) * smooth(0, 0.12, a) * (1 + 0.2 * smooth(0.2, 0, a));
        m.position.y += dt * (c.top ? 0.2 : 0.5); m.scale.set(2.3 * k + 1e-4, 0.575 * k + 1e-4, 1); m.material.opacity = smooth(1, 0.65, a);
        if (a > 1) { m.material.dispose(); m.removeFromParent(); pops.splice(i, 1); }
      }
      const list = sides(), W = canvas.clientWidth || 1280, H = canvas.clientHeight || 720, gap = list.length > 1 ? 6 : 0, w = (W - gap) / list.length;
      if (frames++ % 2 === 0) renderer.shadowMap.needsUpdate = true;
      renderer.setScissorTest(false);
      if (gap) { renderer.setClearColor(0xfffdf3); renderer.setViewport(0, 0, W, H); renderer.clear(); renderer.setClearColor(venue.clear); }
      renderer.setScissorTest(list.length > 1);
      list.forEach((team, i) => {
        const v = cams[team]; aimCamera(v, w / H, dt);
        const x = i * (w + gap); renderer.setViewport(x, 0, w, H); renderer.setScissor(x, 0, w, H);
        for (const m of [target, closing, halo]) m.quaternion.copy(v.cam.quaternion);
        v.cam.updateMatrixWorld(); ringsInView(v.cam);
        renderer.render(scene, v.cam);
      });
    },
    resize,
    dispose() {
      if (dead) return; dead = true;
      for (const a of people) a.dispose();
      for (const t of words.values()) t.dispose();
      venue.sun.shadow.map?.dispose(); disposeTree(scene); renderer.dispose();
    },
  };
}
