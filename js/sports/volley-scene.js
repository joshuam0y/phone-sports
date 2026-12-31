// Draws beach volleyball: the beach, the players, the ball and the rings that show when and where to play it.
import * as THREE from '../../vendor/three.module.js';
import { COURT, ballPos, serveHold, winning, windowOf } from './volley-core.js';
import { withRow } from './knack.js';
import { VolleyPlayer } from './volley-players.js';
import { box, soft, cyl, slab, lambert, mesh, sky, canvasTexture, textured, Crowd, stands, light } from './rally-venues.js';
import { randomAvatar } from '../avatar.js';
import { createSportQuality } from '../quality.js';
import { rng, clamp, damp, lerp, smooth, disposeTree, mergeColored, warmUp } from '../scene-util.js';
import { FONT } from '../fonts.js';

const MAX_PIXELS = 1600 * 1000, TAU = Math.PI * 2;
const VERB = { bump: 'Bump', set: 'Set', spike: 'Spike' };

function beach(scene) {
  const r = rng(31), all = [], flat = [], { W, L, net } = COURT, spots = [];
  scene.add(sky('#5a4fc8', '#ff86ba', '#ffe0b8')); scene.fog = new THREE.Fog('#ffbdb4', 75, 240);
  const sun = light(scene, { sun: 0xffefc8, sunPos: [-11, 22, 10], sky: 0xe4f6ff, ground: 0xe9c48c, hemi: 1.5, power: 2.4 }, 15);
  // Sand with soft ripples and footprints; the court is raked and a little lighter.
  const sand = canvasTexture(512, 512, (c) => { c.fillStyle = '#f3d79c'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 2600; i++) { c.fillStyle = r() < 0.5 ? 'rgba(255,245,214,.35)' : 'rgba(196,150,90,.22)'; c.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 2); } for (let i = 0; i < 46; i++) { c.fillStyle = 'rgba(190,142,84,.3)'; c.beginPath(); c.ellipse(r() * 512, r() * 512, 5, 9, r() * 3, 0, 7); c.fill(); } });
  sand.wrapS = sand.wrapT = THREE.RepeatWrapping; sand.repeat.set(34, 34);
  const floor = new THREE.Mesh(slab(260, 260, 0, -0.03, 0), new THREE.MeshLambertMaterial({ map: sand })); floor.material.userData.textures = [sand]; floor.receiveShadow = true; scene.add(floor);
  flat.push([slab(W + 3.4, L + 4.4, 0, -0.012, 0), '#f8e2b2']);
  // Ribbons round the court.
  for (const s of [-1, 1]) flat.push([slab(0.11, L + 0.11, s * W / 2, 0.01, 0), '#1f6fe0'], [slab(W + 0.11, 0.11, 0, 0.01, s * L / 2), '#1f6fe0']);
  // The sea at both ends, with foam, so that both teams look at it.
  for (const s of [-1, 1]) flat.push([slab(400, 150, 0, 0.0, s * 112), '#18a7cf'], [slab(400, 9, 0, 0.004, s * 40), '#5fd6df'], [slab(400, 1.8, 0, 0.008, s * 35.6), '#ffffff'], [slab(400, 0.8, 0, 0.008, s * 42), '#d9fbfb']);
  for (const s of [-1, 1]) {
    spots.push(...stands(all, { x: s * 8.6, len: 15, rows: 3, face: -s * Math.PI / 2, base: ['#ffffff', '#e8f6fb'], seat: s > 0 ? '#ff7a59' : '#19b5b1', r, fill: 0.75 }));
    all.push([box(0.12, 0.75, 15.4, s * 7.9, 0.37, 0), s > 0 ? '#ff7a59' : '#19b5b1']);
    for (let i = 0; i < 7; i++) all.push([box(0.02, 0.34, 1.3, s * 7.83, 0.42, -6.3 + i * 2.1), ['#ffd23f', '#ffffff'][i % 2]]);
    for (const z of [-1, 1]) all.push([cyl(0.05, 0.05, 3.4, s * 7.9, 1.7, z * 7.7), '#ffffff'], [box(0.05, 0.7, 1.1, s * 7.9, 3, z * 7.7 + 0.58), ['#ff5a36', '#ffd23f', '#2878e0', '#2f9a4e'][(s + 1) + (z + 1) / 2]]);
  }
  // Umbrellas and towels.
  const umbrella = (x, z, a, b) => { all.push([cyl(0.045, 0.045, 2.5, x, 1.25, z), '#ffffff']); for (let i = 0; i < 8; i++) all.push([new THREE.ConeGeometry(1.5, 0.62, 3, 1, true, i * TAU / 8, TAU / 8).translate(x, 2.6, z), i % 2 ? a : b]); all.push([box(0.9, 0.04, 1.9, x + 0.9, 0.02, z + 0.3, 0.2), a]); };
  for (const [i, [x, z]] of [[-6.6, -13], [7.4, -14.5], [-12.5, -17], [13, -19], [2.2, -20], [-19, -12], [19, -11], [-6.6, 13.5], [7.4, 14.5], [-13, 18], [13.5, 17.5], [-2.2, 21], [20, 12], [-20, 11]].entries()) umbrella(x, z, ['#ff5a36', '#2878e0', '#ffd23f', '#f27ab0', '#19b5b1'][i % 5], '#ffffff');
  // The lifeguard's hut.
  for (const s of [-1, 1]) { const x = s * 17, z = -s * 22; for (const a of [-1, 1]) for (const b of [-1, 1]) all.push([cyl(0.1, 0.1, 2.4, x + a * 1.2, 1.2, z + b * 1.2), '#ffffff']); all.push([box(3.2, 0.16, 3.2, x, 2.4, z), '#f4e3c1'], [box(2.3, 1.7, 2.3, x, 3.3, z), '#ff6a4a'], [box(1.3, 0.7, 2.34, x, 3.5, z), '#bfefff'], [box(3, 0.18, 3, x, 4.25, z), '#ffffff']); }
  for (let i = 0; i < 18; i++) { // palms beside the stands
    const s = i % 2 ? 1 : -1, x = s * (15 + r() * 14), z = lerp(-26, 26, (i >> 1) / 8) + r() * 3, h = 4.6 + r() * 3, lean = (r() - 0.5) * 0.3;
    for (let j = 0; j < 5; j++) all.push([new THREE.CylinderGeometry(0.17, 0.22, h / 5 + 0.05, 7).translate(x + lean * j * j * 0.25, h * (j + 0.5) / 5, z), j % 2 ? '#a87445' : '#bb8552']);
    for (let j = 0; j < 8; j++) all.push([new THREE.ConeGeometry(0.42, 2.7, 4).scale(1, 1, 0.25).translate(0, 1.3, 0).rotateX(1.95).rotateY(j * Math.PI / 4 + r()).translate(x + lean * 4, h + 0.1, z), j % 2 ? '#2f9e4b' : '#48bd5c']);
  }
  for (let i = 0; i < 8; i++) { const x = -60 + i * 17 + r() * 8, z = (i % 2 ? 1 : -1) * (62 + r() * 30); all.push([box(4.5, 0.7, 1.4, x, 0.3, z), '#ffffff'], [new THREE.ConeGeometry(2.1, 6.5, 3).scale(1, 1, 0.12).translate(x, 4.2, z), ['#ff7a59', '#ffd23f', '#ffffff'][i % 3]]); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + r(), d = 130 + r() * 30, y = 38 + r() * 26; for (let j = 0; j < 4; j++) all.push([soft(14 - j * 2, 5, 7, Math.sin(a) * d + (j - 1.5) * 7, y + (j % 2) * 2.2, Math.cos(a) * d, 2.2), '#ffffff']); }
  // The net: a metre of mesh between two bright tapes, padded posts.
  const w = W + 0.9, low = net - 1, cords = canvasTexture(64, 64, (c) => { c.clearRect(0, 0, 64, 64); c.strokeStyle = '#1c2b3a'; c.lineWidth = 6; c.strokeRect(0, 0, 64, 64); }); cords.wrapS = cords.wrapT = THREE.RepeatWrapping; cords.repeat.set(w / 0.15, 1 / 0.15);
  scene.add(textured(new THREE.PlaneGeometry(w, 1).translate(0, low + 0.5, 0), cords, { transparent: true, side: THREE.DoubleSide, opacity: 0.6 }));
  all.push([box(w, 0.09, 0.03, 0, net - 0.045, 0), '#ffd23f'], [box(w, 0.07, 0.03, 0, low + 0.03, 0), '#ffd23f']);
  for (const s of [-1, 1]) { all.push([cyl(0.06, 0.06, net + 0.15, s * (w / 2 + 0.08), net / 2, 0), '#e8eef5'], [cyl(0.14, 0.14, 1.7, s * (w / 2 + 0.08), 0.85, 0), '#1f6fe0']); for (let i = 0; i < 5; i++) all.push([cyl(0.022, 0.022, 0.18, s * W / 2, net + 0.09 + i * 0.18 - 0.2, 0.02), i % 2 ? '#ffffff' : '#e8432e']); }
  scene.add(mesh(flat), mesh(all, lambert(), { cast: true }));
  const crowd = new Crowd(spots, 12); scene.add(crowd.group);
  return { crowd, sun, clear: 0xff86ba };
}

function makeBall() {
  const parts = []; // six coloured panels
  for (let i = 0; i < 6; i++) parts.push([new THREE.SphereGeometry(1, 5, 14, i * TAU / 6, TAU / 6), ['#fff7e0', '#ffd23f', '#2878e0'][i % 3]]);
  const m = new THREE.Mesh(mergeColored(parts, false), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x443f33 })); m.scale.setScalar(COURT.r * 1.12); m.castShadow = true; return m;
}

/** How far back and how high the camera is, for a picture this wide. */
export function eyeOf(aspect) { const z = Math.max(14.6, COURT.L / 2 + 0.6 + 4.9 / (Math.tan(47 * Math.PI / 360) * aspect)); return { z, up: 4.9 * lerp(1, z / 14.6, 0.7) }; }

export function createVolleyScene(canvas, match, here = () => null) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(), venue = beach(scene); renderer.setClearColor(venue.clear);
  const people = match.players.map((p) => { const a = new VolleyPlayer(p, p.avatar ?? randomAvatar(rng(p.seat * 31 + 40))); scene.add(a.group); return a; });
  const ball = makeBall(); scene.add(ball);
  const flat = (geo, color, opacity) => { const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); m.renderOrder = 3; scene.add(m); return m; };
  const shade = flat(new THREE.CircleGeometry(0.24, 24), 0x3a2410, 0.5), mark = flat(new THREE.RingGeometry(0.34, 0.46, 32), 0xffffff, 0.9), puff = flat(new THREE.RingGeometry(0.6, 1, 24), 0xfff1cc, 0.8); puff.visible = false;
  const TR = 14, trail = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, depthWrite: false }), TR); trail.frustumCulled = false; scene.add(trail);
  const past = Array.from({ length: TR }, () => new THREE.Vector3(0, -9, 0)), grains = Array.from({ length: 26 }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), age: 9 })), sandy = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 5, 4), new THREE.MeshLambertMaterial({ color: 0xf0cf8c }), grains.length); sandy.frustumCulled = false; scene.add(sandy);
  const R = 0.4, line = (a, b, order) => { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false, depthWrite: false })); m.renderOrder = order; m.visible = false; scene.add(m); return m; };
  const target = line(R * 0.84, R, 20), halo = line(0, R * 0.84, 19), closing = line(0.87, 1, 21), rings = [target, halo, closing];
  const words = new Map(), pops = [], sprite = (map) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false })); m.renderOrder = 30; scene.add(m); return m; };
  function word(text, color) {
    const key = text + color;
    if (!words.has(key)) words.set(key, canvasTexture(512, 128, (x) => { x.font = `900 84px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 20; x.strokeStyle = '#14203a'; x.strokeText(text, 256, 66, 490); x.fillStyle = color; x.fillText(text, 256, 66, 490); }));
    return words.get(key);
  }
  const verb = sprite(word('Bump', '#ffffff')); verb.visible = false; verb.scale.set(1.9, 0.475, 1);
  function pop(text, color, x, y, z) { const m = sprite(word(text, color)); m.position.set(x, y, z); m.userData.age = 0; pops.push(m); }

  let frames = 0, toss = 0, joy = 0, close = 0, shake = 0, time = 0, dead = false; const ratio = Math.min(globalThis.devicePixelRatio || 1, 2), tuner = createSportQuality(), o = new THREE.Object3D(), last = new THREE.Vector3();
  const cams = [0, 1].map((team) => ({ team, cam: new THREE.PerspectiveCamera(47, 1, 0.1, 500), x: 0, first: true }));
  const sides = () => { const at = here(), ids = at && new Set([...at].map((i) => `p${i}`)), h = [0, 1].filter((t) => match.players.some((p) => p.human && p.team === t && (!ids || ids.has(p.id)))); return h.length ? h : [0]; };
  function resize() { const w = canvas.clientWidth || 1280, h = canvas.clientHeight || 720; renderer.setPixelRatio(Math.min(ratio, Math.sqrt(MAX_PIXELS / (w * h))) * tuner.value); renderer.setSize(w, h, false); }
  function aim(v, aspect, dt) {
    const s = v.team === 0 ? 1 : -1, mine = match.players.filter((p) => p.team === v.team), x = mine.reduce((a, p) => a + p.x, 0) / mine.length * 0.3;
    const low = match.phase === 'serve' && match.players[match.server].team === v.team ? 1 : 0; v.low = v.first ? low : v.low + (low - v.low) * damp(2.5, dt);
    v.x += (x - v.x) * (v.first ? 1 : damp(2, dt)); v.first = false;
    const { z, up } = eyeOf(aspect);
    // A winning spike: the camera leans in on the ball. A power hit gives it a small knock.
    const b = ballPos(match), jolt = Math.sin(time * 70) * shake * 0.14;
    v.cam.fov = 47 - 13 * close; v.cam.position.set(v.x, up + jolt, s * z); v.cam.lookAt(lerp(v.x * 0.5, b.x, close * 0.7), lerp(1.75 - v.low * 1.1, b.y, close * 0.4) + jolt, lerp(-s * 1.2, b.z, close * 0.6)); v.cam.near = Math.max(0.1, Math.min(z - COURT.L / 2 - 3.6, up * 1.3)); v.cam.aspect = aspect; v.cam.updateProjectionMatrix(); v.cam.updateMatrixWorld();
  }
  function drawBall(dt) {
    // The server's ball goes up over the head as the arm goes back, or with the jump; a computer tosses it just before it serves.
    toss = match.phase === 'serve' ? toss + ((match.tossed ? 1 : 0) - toss) * damp(match.tossed ? 14 : 7, dt) : 0;
    const b = match.phase === 'serve' && !match.ball ? serveHold(match, toss) : ballPos(match), jump = Math.hypot(b.x - last.x, b.y - last.y, b.z - last.z) > 3; last.set(b.x, b.y, b.z); ball.position.copy(last);
    if (match.ball && match.phase === 'rally') { ball.rotation.x += dt * 7; ball.rotation.y += dt * 3; }
    const high = clamp(b.y / 6, 0, 1); shade.position.set(b.x, 0.03, b.z); shade.scale.setScalar(lerp(1, 2, high)); shade.material.opacity = lerp(0.55, 0.3, high);
    for (let i = TR - 1; i > 0; i--) past[i].copy(past[i - 1]); past[0].copy(last); if (jump || match.phase !== 'rally') for (const p of past) p.copy(last);
    for (let i = 0; i < TR; i++) { o.position.copy(past[i]); o.scale.setScalar(COURT.r * (1 + 0.35 * (match.ball?.hot ?? 0)) * (1 - i / TR) * (i < 2 ? 0.001 : 1)); o.rotation.set(0, 0, 0); o.updateMatrix(); trail.setMatrixAt(i, o.matrix); } trail.instanceMatrix.needsUpdate = true;
    const hot = match.phase === 'rally' ? match.ball?.hot ?? 0 : 0; trail.material.color.set(hot > 0.75 ? 0xff4fa0 : hot > 0.45 ? 0x6ff0e6 : 0xffffff); trail.material.opacity = 0.32 + 0.4 * hot;
    grains.forEach((g, i) => { g.age += dt; g.v.y -= 9 * dt; g.p.addScaledVector(g.v, dt); o.position.copy(g.p); o.scale.setScalar(g.age < 0.7 && g.p.y > 0 ? 1 : 0.001); o.updateMatrix(); sandy.setMatrixAt(i, o.matrix); }); sandy.instanceMatrix.needsUpdate = true;
  }
  function drawCues() {
    const k = match.contact, p = k && match.players[k.seat], on = Boolean(match.phase === 'rally' && k && p.human && !p.bot && k.reach && !k.hit && !p.near);
    for (const m of rings) m.visible = on; verb.visible = on; mark.visible = match.phase === 'rally' && Boolean(k);
    if (mark.visible) { mark.position.set(k.x, 0.035, k.z); mark.material.color.set(on ? p.color : 0xffffff); mark.scale.setScalar(1 + 0.7 * clamp(k.t - match.time, 0, 1)); mark.material.opacity = on ? 0.95 : 0.45; }
    if (!on) return;
    const left = k.t - match.time, hot = Math.abs(left) < windowOf(match) * 0.6, color = hot ? 0x5cff7a : left < 0 ? 0xffb14d : 0xffffff;
    for (const m of rings) { m.position.set(k.x, k.y, k.z); m.material.color.set(color); }
    closing.scale.setScalar(R * (1 + 2.4 * clamp(left / 0.9, 0, 1.4))); closing.material.opacity = smooth(1.3, 0.8, left); target.material.opacity = smooth(1.6, 1, left); halo.material.opacity = hot ? 0.4 : 0.1;
    verb.material.map = word(k.dive ? 'Dive!' : VERB[k.kind], k.dive ? '#ffd23f' : '#ffffff'); verb.position.set(k.x, k.y + 0.75, k.z); verb.material.opacity = target.material.opacity;
  }
  // Names over the heads of the people, as soon as there is more than one of them.
  const nameTags = [];
  function drawNames() {
    const human = match.players.filter((p) => p.human), many = human.length > 1 && match.winner === null;
    match.players.forEach((p, i) => {
      const on = many && p.human, tag = (nameTags[i] ??= sprite(word(p.name, p.color))); tag.visible = on; if (!on) return;
      tag.material.map = word(String(p.name).slice(0, 12), p.color); tag.scale.set(2, 0.5, 1); tag.position.set(p.x, 2.12 + Math.max(0, p.y ?? p.h ?? 0), p.z);
    });
  }
  function drawPeople(dt) {
    drawNames();
    const over = match.phase === 'over', since = match.time - match.phaseAt;
    match.players.forEach((p, i) => {
      const won = over ? match.winner === p.team : match.pointTo === p.team, mood = over ? (won ? 1 : -1) : match.phase === 'point' && since > 0.45 && since < 1.7 ? (won ? 1 : -1) : 0;
      people[i].update(p, { time: match.time, dt, contact: match.contact?.seat === i && match.contact.reach ? match.contact : null, serving: match.phase === 'serve' && match.server === i, toss, blocking: match.phase === 'rally' && match.blocker === i, mood });
    });
  }
  const COLORS = { 'What a dig!': '#ffd23f', 'Perfect!': '#7dff8f', 'Perfect spike!': '#7dff8f', 'Spike!': '#ffd23f', 'Line spike!': '#ffd23f', 'Soft spike!': '#7fd4ff', 'Power spike!': '#ff8ac6', 'Soft serve!': '#7fd4ff', 'Good serve!': '#ffd23f', 'Power serve!': '#ff8ac6', 'Jump serve!': '#ff8ac6', 'Block!': '#ff9ad5', 'Missed it!': '#ffb14d', 'A bit late': '#ffb14d', 'A bit early': '#7fd4ff' };
  warmUp(renderer, scene, cams[0].cam);
  return {
    root: scene, resize,
    event(e) {
      if ((e.type === 'hit' || e.type === 'whiff') && e.label && (match.players[e.seat].human || e.kind === 'block')) pop(withRow(e.label, e.row), e.row ? '#ffd23f' : COLORS[e.label] ?? '#ffffff', e.x, e.y + 0.7, e.z);
      if (e.type === 'hit' && e.step === 'hard') shake = 1;
      if (e.type === 'sand') { puff.position.set(e.x, 0.04, e.z); puff.userData.age = 0; puff.visible = true; for (const g of grains) { const a = Math.random() * TAU, v = 0.6 + Math.random() * 1.8; g.p.set(e.x, 0.05, e.z); g.v.set(Math.cos(a) * v, 1.5 + Math.random() * 2.2, Math.sin(a) * v); g.age = 0; } }
      if (e.type === 'point') joy = e.over ? 1.6 : clamp(0.45 + e.hits * 0.05, 0, 1);
    },
    render(dt) {
      if (dead) return;
      time += dt; shake = Math.max(0, shake - dt * 4); close += ((winning(match) || (match.phase === 'point' && match.ball?.win && match.time - match.phaseAt < 0.35) ? 1 : 0) - close) * damp(7, dt); joy = Math.max(0, joy - dt * (match.phase === 'over' ? 0.12 : 0.5)); if (tuner.tick()) resize();
      venue.crowd.update(time, Math.min(1, joy)); drawBall(dt); drawCues(); drawPeople(dt);
      if (puff.visible) { const a = (puff.userData.age += dt) / 0.45; puff.scale.setScalar(0.2 + 0.8 * a); puff.material.opacity = 0.8 * (1 - a); if (a >= 1) puff.visible = false; }
      for (let i = pops.length - 1; i >= 0; i--) { const m = pops[i], a = (m.userData.age += dt), k = smooth(0, 0.12, a) * (1 + 0.2 * smooth(0.2, 0, a)); m.position.y += dt * 0.5; m.scale.set(2.6 * k + 1e-4, 0.65 * k + 1e-4, 1); m.material.opacity = smooth(1.1, 0.7, a); if (a > 1.1) { m.material.dispose(); m.removeFromParent(); pops.splice(i, 1); } }
      const list = sides(), W = canvas.clientWidth || 1280, H = canvas.clientHeight || 720, gap = list.length > 1 ? 6 : 0, w = (W - gap) / list.length;
      if (frames++ % 2 === 0) renderer.shadowMap.needsUpdate = true;
      renderer.setScissorTest(false); if (gap) { renderer.setClearColor(0xfffdf3); renderer.setViewport(0, 0, W, H); renderer.clear(); renderer.setClearColor(venue.clear); } renderer.setScissorTest(list.length > 1);
      list.forEach((team, i) => { const v = cams[team], x = i * (w + gap); aim(v, w / H, dt); renderer.setViewport(x, 0, w, H); renderer.setScissor(x, 0, w, H); for (const m of rings) m.quaternion.copy(v.cam.quaternion); renderer.render(scene, v.cam); });
    },
    dispose() { if (dead) return; dead = true; for (const a of people) a.dispose(); for (const t of words.values()) t.dispose(); venue.sun.shadow.map?.dispose(); disposeTree(scene); renderer.dispose(); },
  };
}
