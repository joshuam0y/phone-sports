// The Big Top: a boxing ring under a striped circus tent. Draws the plain frames made by boxing-core.js.
import { THREE, Stage, Crowd, createCharacter, sign, text, pose, flip, at, box, cyl, clamp, lerp, smooth, roundedBox } from './baseball-kit.js';
import { KINDS, PUNCH, RIVALS, TIMES, countAt } from './boxing-core.js';
import { createCast, fromBody, merged, meter, nameCard, painted, withMap } from './scenery.js';
import { FONT } from '../fonts.js';

const RED = '#d93a45', CREAM = '#fff0d2', NAVY = '#26305c', GOLD = '#ffcf3f', TEAL = '#2aa39a', PLUM = '#4b2c78';
const LOOKS = [
  { skin: '#d99e6a', hair: 'short', hairColor: '#4e2f1c', hat: 'none', face: 'smile', glasses: 'none', shirt: '#2878e0', pants: '#c8b48a', build: 'regular' },
  { skin: '#8d5524', hair: 'afro', hairColor: '#b3402a', hat: 'none', face: 'determined', glasses: 'none', shirt: '#8a44cf', pants: '#22262e', build: 'small' },
  { skin: '#ffdfc4', hair: 'none', hairColor: '#1d1a1a', hat: 'crown', face: 'cool', glasses: 'shades', shirt: '#22262e', pants: '#d94f70', build: 'tall' },
];
export function createBoxingScene(canvas, { players, mode, cup = false }) {
  const st = new Stage(canvas, { fov: 40, far: 90, sky: '#2b1a48' }), { scene } = st;
  scene.fog = new THREE.Fog('#2b1a48', 13, 34);
  st.light({ sky: 0xffe6d6, ground: 0x7a4a6a, ambient: 1.55, sun: 0xfff0d0, power: 2.3, from: [2.6, 9, 4.5], area: 5, map: 2048 });

  // ---- ring
  const S = 2.75, H = 0.0, mat = painted(1024, 1024, (g, w) => {
    g.fillStyle = '#e6dcd6'; g.fillRect(0, 0, w, w); g.strokeStyle = PLUM; g.lineWidth = 34; g.strokeRect(48, 48, w - 96, w - 96); g.strokeStyle = NAVY; g.lineWidth = 9; g.strokeRect(84, 84, w - 168, w - 168);
    g.fillStyle = GOLD; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? 105 : 245; g.lineTo(w / 2 + Math.cos(a) * q, w / 2 + Math.sin(a) * q); } g.fill();
    text(g, 'BIG TOP', w / 2, w * 0.83, 104, NAVY); g.save(); g.translate(w / 2, w * 0.17); g.rotate(Math.PI); text(g, 'BIG TOP', 0, 0, 104, NAVY); g.restore();
  });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(S * 2 + 0.7, S * 2 + 0.7).rotateX(-Math.PI / 2), withMap(new THREE.MeshLambertMaterial(), mat)); top.position.y = H + 0.004; top.receiveShadow = true; scene.add(top);
  const ring = [[box(S * 2 + 0.72, 0.95, S * 2 + 0.72, 0, -0.485, 0), NAVY]], ropes = [];
  for (let i = 0; i < 26; i++) for (const s of [-1, 1]) ring.push([box(0.12, 0.6, 0.02, -2.95 + i * 0.236, -0.42, s * (S + 0.37)), i % 2 ? '#ffb48f' : PLUM], [box(0.02, 0.6, 0.12, s * (S + 0.37), -0.42, -2.95 + i * 0.236), i % 2 ? '#ffb48f' : PLUM]);
  for (const x of [-1, 1]) for (const z of [-1, 1]) ring.push([cyl(0.09, 0.09, 1.5, x * S, 0.72, z * S, 12), CREAM], [at(roundedBox(0.24, 1.1, 0.24, 0.07), x * (S - 0.12), 0.78, z * (S - 0.12)), x * z > 0 ? '#7a4fc0' : TEAL], [at(new THREE.SphereGeometry(0.13, 12, 9), x * S, 1.52, z * S), GOLD]);
  [0.45, 0.82, 1.2].forEach((y, k) => { for (const s of [-1, 1]) ropes.push([at(new THREE.CylinderGeometry(0.03, 0.03, S * 2, 8).rotateZ(Math.PI / 2), 0, y, s * S), [TEAL, CREAM, TEAL][k]], [at(new THREE.CylinderGeometry(0.03, 0.03, S * 2, 8).rotateX(Math.PI / 2), s * S, y, 0), [TEAL, CREAM, TEAL][k]]); });
  st.solid(ring); st.solid(ropes);

  // ---- the tent, stands and crowd
  const tent = [], N = 28, seats = [];
  for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2, c = i % 2 ? PLUM : '#26858f', q = 14.2, w = q * 2 * Math.tan(Math.PI / N) + 0.05;
    tent.push([box(w, 6, 0.1, Math.sin(a) * q, 1.4, Math.cos(a) * q, a), i % 2 ? '#3b2366' : '#1f6f7c']);
    const roof = new THREE.BufferGeometry(), b = a + Math.PI * 2 / N, h = a - Math.PI / N, k = b - Math.PI / N;
    roof.setAttribute('position', new THREE.BufferAttribute(new Float32Array([Math.sin(h) * 14.6, 4.3, Math.cos(h) * 14.6, 0, 10.5, 0, Math.sin(k) * 14.6, 4.3, Math.cos(k) * 14.6]), 3)); roof.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(6), 2)); roof.setIndex([0, 1, 2]); roof.computeVertexNormals();
    tent.push([roof, c]);
  }
  for (let k = 0; k < 4; k++) { const q = 6 + k * 1.45, y = -0.75 + k * 0.62; tent.push([at(new THREE.CylinderGeometry(q + 1.45, q + 1.45, 0.62, 40, 1, true), 0, y - 0.31, 0), k % 2 ? '#4a2f63' : '#5a3a75'], [at(new THREE.RingGeometry(q - 0.75, q + 1.46, 44).rotateX(-Math.PI / 2), 0, y, 0), k % 2 ? '#6b4a8a' : '#7a5698']);
    const n = 24 + k * 6; for (let i = 0; i < n; i++) if ((i * 7 + k * 5) % 6) { const a = i / n * Math.PI * 2 + k * 0.1; seats.push([Math.sin(a) * (q + 0.35), y, Math.cos(a) * (q + 0.35), a + Math.PI]); } }
  tent.push([cyl(12, 12, 0.1, 0, -1.02, 0, 40), '#3a2a5c']);
  const cloth = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); st.solid(tent, { cast: false, receive: false, material: cloth });
  const glow = [], shine = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; glow.push([at(new THREE.SphereGeometry(0.13, 8, 6), Math.sin(a) * 13.7, 4.15 - Math.abs(Math.sin(a * 5)) * 0.35, Math.cos(a) * 13.7), i % 2 ? GOLD : '#ff9fa8']); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) glow.push([at(new THREE.CylinderGeometry(0.22, 0.34, 0.1, 16), x * 2, 5.7, z * 2), '#fff6da']);
  st.solid(glow, { cast: false, receive: false, material: shine });
  st.solid([[at(new THREE.TorusGeometry(2.85, 0.07, 8, 40).rotateX(Math.PI / 2), 0, 5.85, 0), NAVY], ...[-2, 2].flatMap((x) => [-2, 2].map((z) => [cyl(0.24, 0.16, 0.3, x, 5.86, z, 14), NAVY]))], { cast: false });
  const crowd = new Crowd(st, seats, 8);

  // ---- boxers, gloves, meters, dizzy stars
  const cast = createCast(st, players), rivals = mode === 'computer' ? LOOKS.map((a, i) => { const c = createCharacter({ ...a }, [TEAL, '#ff9f43', RED][i]); scene.add(c.group); return c; }) : [];
  const glove = (color) => { const g = new THREE.Mesh(roundedGlove(color), new THREE.MeshLambertMaterial({ vertexColors: true })); g.castShadow = true; return g; };
  function roundedGlove(color) { return merged([[at(roundedBox(0.27, 0.25, 0.27, 0.11), 0, 0, 0.03), color], [at(roundedBox(0.1, 0.13, 0.16, 0.045), 0.13, 0.05, 0.02), color], [at(roundedBox(0.2, 0.19, 0.12, 0.05), 0, 0, -0.14), CREAM]]); }
  const equip = (c, color) => { c.gloves = [glove(color), glove(color)]; c.gloves[1].scale.x = -1; c.gloves.forEach((g) => { g.material.side = THREE.DoubleSide; c.body.add(g); }); return c; };
  cast.list.forEach((c, i) => equip(c, players[i].color)); rivals.forEach((c, i) => equip(c, [TEAL, '#ff9f43', RED][i]));
  const all = [...cast.list, ...rivals];
  const plates = [0, 1].map(() => meter(st, { w: 0.86, rows: [['#5fe36a', 0.11], ['#7fc8ff', 0.05]] }));
  const alarm = new THREE.Group(), flat = (color) => new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true });
  for (const [geo, color, z] of [[new THREE.CircleGeometry(0.17, 3).rotateZ(Math.PI / 2), RED, 0], [new THREE.PlaneGeometry(0.035, 0.1).translate(0, 0.02, 0), '#ffffff', 0.002], [new THREE.CircleGeometry(0.02, 12).translate(0, -0.055, 0), '#ffffff', 0.002]]) { const m = new THREE.Mesh(geo, flat(color)); m.position.z = z; m.renderOrder = 70 + (z ? 1 : 0); alarm.add(m); } scene.add(alarm);
  const dizzy = [0, 1].map(() => { const g = new THREE.Group(); for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.075), new THREE.MeshBasicMaterial({ color: i % 2 ? GOLD : '#ffffff' })); m.position.set(Math.cos(i * 1.57) * 0.36, 0, Math.sin(i * 1.57) * 0.36); g.add(m); } scene.add(g); return g; });
  const names = [0, 1].map(() => { const s = sign(st, 1.15, 0.24, 320, () => {}); s.material.transparent = true; s.material.depthTest = false; s.renderOrder = 62; return s; });
  const label = (s, words, color) => { const key = words + color; if (s.userData.k === key) return; s.userData.k = key; const tex = s.material.map, g = tex.image.getContext('2d'), w = tex.image.width, h = tex.image.height; g.clearRect(0, 0, w, h); tex.needsUpdate = true; if (color !== CREAM) { nameCard(g, words, color, w / 2, h / 2, w - 6, Math.min(40, h * 0.62)); return; } g.lineWidth = 9; g.lineJoin = 'round'; g.font = `800 40px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeStyle = '#1c1530'; g.strokeText(words, w / 2, h / 2, w - 16); text(g, words, w / 2, h / 2, 40, color, 'center', w - 16); tex.needsUpdate = true; };

  const number = sign(st, 1.15, 1.15, 256, () => {}); number.material.transparent = true; number.material.depthTest = false; number.renderOrder = 80; number.visible = false; let counted = 0, said = 0;
  const showCount = (n) => { if (n !== said) { said = n; counted = 0; const tex = number.material.map, g = tex.image.getContext('2d'); g.clearRect(0, 0, 256, 256); g.font = `900 190px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 30; g.strokeStyle = n > 7 ? '#d6246e' : '#3a2476'; g.strokeText(n, 128, 134, 220); g.fillStyle = '#ffffff'; g.fillText(n, 128, 134, 220); tex.needsUpdate = true; } };
  const v = new THREE.Vector3(), spot = [[0, 0], [0, 0]], hurt = [0, 0];
  let last = '', first = true, orbit = 0;
  const side = mode === 'versus';
  function render(f, dt) {
    const t = st.time, enter = f.ph !== last; last = f.ph;
    for (const c of all) c.group.visible = false;
    const low = f.ph === 'fight' ? f.box.findIndex((q) => q[11] > 0) : -1, ko = f.ph === 'break' ? f.ko - 1 : -1; number.visible = false;
    const bounce = f.ph === 'over' ? 0 : 1, done = f.ph === 'break' || f.ph === 'over' || f.ph === 'draw'; orbit += dt * 0.12;
    const drift = side ? 0 : Math.sin(orbit * 2.2) * 0.25; // the pair wanders round the ring by itself
    f.box.forEach((b, i) => {
      const [who, level, hp, , guard, shield, punch, pt, plan, tell, stun, down, , rise, rising] = b, foe = f.box[1 - i];
      const c = who >= 0 ? cast.list[who] && cast.keep(who) : rivals[level] ?? rivals[0]; if (!c) return;
      c.group.visible = true; hurt[i] = Math.max(0, hurt[i] - dt * 4);
      const sgn = i ? -1 : 1, lefty = who >= 0 && f.lefty[who], kind = KINDS[punch] || '', p = PUNCH[kind];
      // Slot 0 stands on the +z side and looks along -z.
      const step = Math.sin(t * 2.1 + i * 2) * 0.05 * bounce, reach = p ? smooth(0, p.hit, pt) * (1 - smooth(p.hit + 0.06, p.end, pt)) : 0;
      const gap = 0.7 - reach * 0.17 + hurt[i] * 0.14 + (down ? 0.25 : low >= 0 ? 0.55 : 0), x = (side ? 0 : i ? 0.16 : -0.36) + drift + Math.sin(t * 1.3 + i) * 0.05 * bounce;
      const lay = ko === i ? 1 : down ? smooth(0, 0.3, down) * (rising ? smooth(0, TIMES.RISE, rising) : 1 - 0.3 * rise - 0.05 * rise * Math.sin(t * 14)) : 0; // the more they shake, the further up
      c.group.position.set(x, lay * 0.22, sgn * (gap + step)); c.group.rotation.set(0, i ? 0 : Math.PI, 0); c.body.rotation.set(-lay * 1.45, 0, 0); spot[i] = [x, sgn * gap];
      if (done && ko === i) { pose(c, { right: [-0.62, 0.95, 0.05], left: [0.62, 0.95, 0.05], lean: 0, turn: 0, head: [0, Math.sin(t * 2) * 0.2], lift: 0, drop: 0, legs: [[-0.12, -0.16], [0.12, 0.16]] }); c.group.position.z = sgn * 1.05; c.gloves.forEach((g, k) => { g.position.copy(c.arms[k].pos); g.rotation.set(0, 0, 0); g.scale.set(k ? -1 : 1, 1, 1); }); dizzy[i].visible = true; dizzy[i].position.set(x, 0.62, sgn * 2.1); dizzy[i].rotation.y = t * 5; return; }
      if (done) {
        const won = f.ph === 'draw' ? false : f.ph === 'over' && !cup ? who >= 0 && f.score[who] === Math.max(...f.score) : b[12] >= foe[12]; c.group.position.z = sgn * 0.95; c.group.rotation.y = side || ko >= 0 ? Math.PI / 2 : i ? 0.35 : 0.5; c.animate(won ? 'cheer' : 'idle', t, dt); c.gloves.forEach((g, k) => { g.position.copy(c.arms[k].pos); g.rotation.set(0, 0, 0); g.scale.set(k ? -1 : 1, 1, 1); }); return;
      }
      // Which way round: a right-hander stands with the left foot forward and the phone hand strikes.
      const set = (q) => pose(c, lefty ? flip(q) : q);
      const bob = Math.abs(Math.sin(t * 5 + i)) * 0.035 * bounce, wind = plan ? 1 - clamp(tell / 0.9, 0, 1) : 0, kindNow = kind || KINDS[plan] || '';
      let hit = [-0.2, 1.22, 0.34], rest = [0.2, 1.24, 0.42], lean = 0.12, turn = -0.25, head = [0.05, 0.1];
      if (guard) { hit = [-0.12, 1.46, 0.36]; rest = [0.12, 1.46, 0.38]; lean = 0.2; turn = 0; head = [0.25, 0]; }
      else if (kindNow === 'jab') { hit = p ? [lerp(-0.2, -0.04, reach), lerp(1.25, 1.42, reach), lerp(0.3, 0.86, reach)] : [-0.28, 1.28, lerp(0.34, 0.02, wind)]; turn = p ? lerp(-0.3, 0.35, reach) : -0.3 - wind * 0.25; lean += reach * 0.12; }
      else if (kindNow === 'hook') { const a = p ? lerp(-1.5, 0.35, smooth(0, p.hit * 1.25, pt)) : lerp(-0.5, -1.55, wind), q = p ? 0.62 : 0.5; hit = [-0.12 + Math.sin(a) * q, 1.36, 0.12 + Math.cos(a) * q]; if (p && pt > p.hit * 1.25) { const u = smooth(p.hit * 1.25, p.end, pt); hit = [lerp(hit[0], -0.2, u), lerp(1.36, 1.22, u), lerp(hit[2], 0.34, u)]; } turn = p ? lerp(-0.6, 0.55, reach) : -0.3 - wind * 0.4; }
      else if (kindNow === 'upper') { hit = p ? [-0.1, lerp(0.8, 1.62, reach), lerp(0.36, 0.6, reach)] : [-0.26, lerp(1.2, 0.74, wind), lerp(0.34, 0.22, wind)]; turn = p ? lerp(-0.4, 0.3, reach) : -0.35 * wind; lean = p ? lerp(0.25, -0.02, reach) : 0.12 + wind * 0.16; }
      if (stun > 0) { lean -= 0.3 * Math.min(1, stun * 3); head = [-0.35 * Math.min(1, stun * 3), Math.sin(t * 20) * 0.15]; }
      set({ right: hit, left: rest, lean, turn, head, lift: down ? 0 : bob, drop: 0.05, legs: [[-0.3 + reach * 0.15, -0.1], [0.34, 0.08]] });
      const strike = lefty ? 1 : 0;
      c.gloves.forEach((g, k) => { g.position.copy(c.arms[k].pos); const active = k === strike, hot = active && plan ? 1 + (0.2 + 0.12 * Math.sin(t * 24)) * wind : active && reach ? 1 + reach * 0.22 : 1; g.scale.set((k ? -1 : 1) * hot, hot, hot); g.rotation.set(kindNow === 'upper' && active ? -0.9 : 0, (kindNow === 'hook' && active ? (k ? -1 : 1) : 0) * 0.9 * (p ? 1 : wind), 0); g.material.emissive.set(active && plan && tell < 0.5 ? '#8a5a00' : '#000000'); });
      c.shieldFx = guard ? shield : 0;
      // meters
      const bar = plates[i]; bar.group.visible = names[i].visible = f.ph !== 'over'; fromBody(c, 0, 1.95, 0, v); if (down) v.set(x, 1.3, sgn * gap);
      if (side || i) { const low = side ? 0 : 0.11; bar.group.position.set(v.x, 2.22 - low, sgn * 0.75); names[i].position.set(v.x, 2.4 - low, sgn * 0.75); } else { bar.group.position.set(x - 0.72, 1.0, 0.7); names[i].position.set(x - 0.72, 1.12, 0.7); bar.group.scale.setScalar(0.6); names[i].scale.setScalar(0.6); } if (down) { bar.group.position.set(x, 1.12, sgn * (gap + 0.45)); names[i].position.set(x, 1.3, sgn * (gap + 0.45)); bar.group.scale.setScalar(0.9); names[i].scale.setScalar(0.9); } else if (side || i) { bar.group.scale.setScalar(1); names[i].scale.setScalar(1); }
      bar.face(); names[i].quaternion.copy(st.camera.quaternion);
      bar.bars[0].set(down ? rise : hp / 100); bar.bars[0].mesh.material.color.set(down ? '#ff6fb5' : hp > 55 ? '#5fe36a' : hp > 25 ? GOLD : '#ff5a4a'); bar.bars[1].set(guard ? shield : b[3]); bar.bars[1].mesh.material.color.set(guard ? '#ffffff' : '#7fc8ff');
      label(names[i], who >= 0 ? players[who]?.name ?? '' : (RIVALS[level] ?? RIVALS[0]).name, who >= 0 ? players[who]?.color ?? CREAM : CREAM);
      if (down && !rising && countAt(down)) { showCount(countAt(down)); counted += dt; number.visible = true; number.position.set(x, 1.95, sgn * (gap + 0.45)); number.quaternion.copy(st.camera.quaternion); number.scale.setScalar(1 + 0.5 * smooth(0.16, 0, counted)); }
      dizzy[i].visible = down > 0 || stun > 0.25; if (dizzy[i].visible) { fromBody(c, 0, 1.9, 0, v); dizzy[i].position.set(v.x, v.y + 0.12, v.z); dizzy[i].rotation.y = t * 5; }
    });
    if (done) { for (const p of [...plates.map((q) => q.group), ...names]) p.visible = false; dizzy.forEach((d, i) => { if (i !== ko) d.visible = false; }); }
    const foe = f.box[1]; alarm.visible = f.ph === 'fight' && foe[0] < 0 && foe[8] > 0 && foe[9] < 0.55;
    if (alarm.visible) { alarm.position.set(spot[1][0] + 0.62, 1.75, spot[1][1]); alarm.quaternion.copy(st.camera.quaternion); alarm.scale.setScalar(1.25 + Math.sin(t * 22) * 0.18); }

    // ---- camera: over the shoulder against the computer, from the side for two people
    if (ko >= 0) { const w = ko ? 1 : -1; st.shot([2.5, 1.3, w * -0.1], [0, 0.98, w * -0.15], enter ? 0 : 2, dt, lerp(50, 62, smooth(0, 1.4, f.t))); } // inside the ropes, close to the winner, then wider
    else if (low >= 0) { const s = low ? -1 : 1; st.shot(side ? [3.7, 1.7, s * 0.3] : low ? [1.3, 2.2, 3] : [1.9, 2.6, 3.6], [0, 1.35, side ? s * 0.6 : low ? -1 : -0.1], 4, dt, 42); }
    else if (f.ph === 'over') st.shot([1.6, 1.75, 4.6], [0, 1.05, 0], enter ? 0 : 2, dt, 40);
    else if (f.ph === 'break' || f.ph === 'draw') st.shot(side ? [4, 1.8, 0.4] : [2.3, 1.7, 3.1], [0, 1.05, 0], 3, dt, 38);
    else if (f.ph === 'intro') { const u = smooth(0, TIMES.INTRO, f.t); st.shot([lerp(3.8, side ? 4.3 : 1.5, u), lerp(3.2, 2.1, u), lerp(4.4, side ? 0.2 : 3.1, u)], [0, 1.1, 0], first ? 0 : 4, dt, 40); }
    else if (side) st.shot([4.1, 1.95, Math.sin(t * 0.25) * 0.5], [0, 1.18, 0], 4, dt, 37);
    else st.shot([1.0 + drift * 0.6, 2.3, 3.5], [drift * 0.8 - 0.05, 1.3, -0.75], 4, dt, 38);
    first = false; st.shadowAt(0, 0); crowd.update(dt); st.render(dt);
  }
  function event(kind, words, slot) {
    const i = slot === 1 ? 1 : 0, at0 = { x: spot[i][0], y: 1.5, z: spot[i][1] * 0.75 };
    if (kind === 'hit' || kind === 'heavy' || kind === 'break') { hurt[i] = kind === 'hit' ? 0.6 : 1; st.shake = Math.max(st.shake, kind === 'hit' ? 0.22 : 0.5); st.fx.emit(kind === 'hit' ? 9 : 22, at0, { colors: [GOLD, '#ffffff', '#ff9f43'], speed: kind === 'hit' ? 1.4 : 2.3, up: 1.6, size: kind === 'hit' ? 0.08 : 0.11, life: 0.45, gravity: 2 }); crowd.cheer(kind === 'hit' ? 0.15 : 0.5); }
    if (kind === 'block') st.fx.emit(6, { ...at0, y: 1.45 }, { colors: ['#bfe6ff', '#ffffff'], speed: 1.1, up: 0.8, size: 0.06, life: 0.3, gravity: 1 });
    if (kind === 'down') { st.shake = 0.8; crowd.cheer(1.5); st.fx.emit(26, { ...at0, y: 0.1 }, { colors: ['#e6dcd6', '#ffffff'], speed: 1.8, up: 0.9, size: 0.16, life: 0.7, gravity: 1, drag: 2 }); }
    if (kind === 'ko') { st.shake = 0.6; crowd.cheer(1.9); for (const x of [-1.2, 1.2]) st.fx.emit(45, { x, y: 2.8, z: 0 }, { colors: ['#ff6fb5', '#5fe0d8', '#ffffff', '#ffb38a', '#a98bff'], speed: 2.2, up: 2.4, size: 0.09, life: 2.2, gravity: 2, drag: 1.4, flat: 0.25 }); }
    if (kind === 'over') { crowd.cheer(1.9); for (const x of [-1.5, 0, 1.5]) st.fx.emit(50, { x, y: 3, z: 0.5 }, { colors: [GOLD, RED, TEAL, '#ffffff', '#ff9fa8'], speed: 2, up: 2.6, size: 0.08, life: 2.6, gravity: 2, drag: 1.4, flat: 0.25, delay: 0.8 }); }

  }
  return { render, event, stage: st, resize: () => st.resize(), dispose() { cast.dispose(); rivals.forEach((c) => c.dispose()); st.dispose(); } };
}
