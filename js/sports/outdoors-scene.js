// Lake & Woods on the big screen: a pier over a lake for fishing, a meadow at the edge of the woods for hunting.
import { clockText } from '../clock.js';
import { THREE, Stage, pose, sign, text } from './baseball-kit.js';
import { createCast, paintSky } from './scenery.js';
import { buildLake, buildWoods, makeFish } from './outdoors-scenery.js';
import { PREY, preyAt, FIGHT, BOOT, GIANT } from './outdoors-core.js';

const STATES = ['cast', 'fly', 'wait', 'nibble', 'bite', 'reel', 'show'];
const ROD = 2.4, SIDE = 0.34; // the rod, and how far it is held from the middle of the body
const FISH_COLOR = ['#6fa8dc', '#f2c84b', '#ef8fa4', '#5b8f4a', '#7fa65a', '#6b4a2a', '#7b4fa0'];
const W = 12, H = 7; // the hunting field in metres, mapped from -1..1
const field = (x, y) => [(x * W) / 2, ((y + 1) * H) / 2];

export function createOutdoorsScene(canvas, { players }) {
  const st = new Stage(canvas, { fov: 45, sky: 0x9fd8f5 });
  st.light({ sky: 0xeafaff, ground: 0x8fbf5a, ambient: 1.8, sun: 0xfff0c8, power: 2, from: [-8, 14, 10], area: 14 });
  const mat = (color) => new THREE.MeshLambertMaterial({ color });
  const n = players.length;

  // ---- lake and pier
  const lake = new THREE.Group(); st.scene.add(lake);
  const gap = n === 1 ? 1.5 : n === 2 ? 3.4 : n === 3 ? 2.6 : 1.8;
  const pierW = Math.max(6, n * gap + 1);
  const lakeside = buildLake(st, lake, pierW);
  const cast = createCast(st, players); cast.list.forEach((c) => { lake.add(c.group); c.group.rotation.y = Math.PI; });
  const seat = (i) => (i - (n - 1) / 2) * gap;
  const rods = [], floats = [], lines = [], fishShow = [], bars = [], nameList = [];
  players.forEach((p, i) => {
    const x = seat(i);
    const rod = new THREE.Group(); st.solid([[new THREE.CylinderGeometry(0.014, 0.034, ROD, 7).translate(0, ROD / 2, 0), p.color], [new THREE.CylinderGeometry(0.05, 0.05, 0.4, 8).translate(0, 0.05, 0), '#d8a368'], [new THREE.CylinderGeometry(0.09, 0.09, 0.1, 12).rotateZ(Math.PI / 2).translate(0.09, 0.28, 0), '#2b2f3a']], { parent: rod }); rod.position.set(x, 1.55, 3.42); rod.rotation.x = -0.9; lake.add(rod); rods.push(rod);
    const fl = new THREE.Group(); const top = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), mat('#e8432e')); const bot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), mat('#fffdf3')); bot.position.y = -0.14; fl.add(top, bot); lake.add(fl); floats.push(fl);
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 11 }, () => new THREE.Vector3())), new THREE.LineBasicMaterial({ color: '#ffffff' })); line.frustumCulled = false; lake.add(line); lines.push(line);
    const fish = makeFish(1.1); fish.visible = false; lake.add(fish); fishShow.push(fish);
    const tag = sign(st, 1.3, 0.36, 256, (c, w, h) => { c.fillStyle = p.color; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 18); c.fill(); text(c, p.name, w / 2, h / 2, 38, '#fff', 'center', w - 20); });
    tag.userData.set(p.name); tag.material.transparent = true; nameList.push(tag); tag.scale.setScalar(0.72); tag.position.set(x - SIDE, 2.9, 3.9); lake.add(tag);
    const bar = new THREE.Group(); bar.add(new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.16), new THREE.MeshBasicMaterial({ color: '#1c1530' })));
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.1), new THREE.MeshBasicMaterial({ color: '#5fe36a' })); fill.position.z = 0.01; bar.add(fill); bar.position.set(x, 2.22, 3.2); bar.visible = false; lake.add(bar); bars.push({ bar, fill });
  });


  // What each player's fish is doing, and what they caught.
  const cards = [], fighters = [], boots = [], previous = [];
  const overlay = document.createElement('div');
  overlay.className = 'fish-cards';
  overlay.style.setProperty('--cols', String(n <= 4 ? n : 4));
  overlay.hidden = true;
  canvas.after(overlay);
  players.forEach((p, i) => {
    const card = document.createElement('div');
    card.className = 'fish-card';
    card.style.setProperty('--c', p.color);
    const who = document.createElement('small');
    const contentBox = document.createElement('div');
    const first = document.createElement('b'), second = document.createElement('span');
    const arrow = document.createElement('i');
    const meter = document.createElement('u');
    meter.append(document.createElement('em'));
    contentBox.append(first, second, meter);
    card.append(arrow, contentBox, who);
    card.hidden = true;
    overlay.append(card);
    let last = '';
    card.showInfo = (d) => {
      const key = JSON.stringify(d);
      if (key === last) return;
      last = key;
      card.dataset.catch = String(Boolean(d.catch));
      card.dataset.pull = String(d.pull ?? 0);
      arrow.textContent = d.pull < 0 ? '←' : d.pull > 0 ? '→' : '';
      arrow.hidden = !d.pull;
      first.textContent = d.first;
      second.textContent = d.second;
      who.textContent = n > 1 ? p.name : '';
      who.hidden = n <= 1;
      meter.hidden = Boolean(d.catch);
      meter.firstElementChild.style.width = Math.round((d.tension ?? 0) * 100) + '%';
      meter.dataset.red = String((d.tension ?? 0) >= 0.72);
    };
    cards.push(card);

    const fighter = makeFish(0.85); lake.add(fighter); fighters.push(fighter);

    const boot = new THREE.Group(), leather = mat('#704525');
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.7, 0.36), leather); leg.position.set(-0.13, 0.12, 0);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.27, 0.4), leather); foot.position.set(0.05, -0.2, 0);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.1, 0.43), mat('#2b2140')); sole.position.set(0.05, -0.37, 0);
    boot.add(leg, foot, sole); boot.visible = false; lake.add(boot); boots.push(boot);
    previous.push('');
  });

  function splash(position, amount = 20) {
    const at = { x: position.x, y: 0.08, z: position.z };
    st.fx.emit(amount, at, { colors: ['#ffffff', '#bfe6ff', '#8ed0f5'], speed: 1.2, up: 2.5, size: 0.1, life: 0.8, gravity: 5 });
    st.fx.ring(at, 0.85, '#e8f8ff', 0.8);
  }

  // ---- meadow
  const woods = new THREE.Group(); st.scene.add(woods);
  const forest = buildWoods(st, woods);
  // Each place has its own sky and its own haze.
  const skies = [[[0, '#4fb0e8'], [0.42, '#a6e0f5'], [0.6, '#fdf0cc'], [1, '#fdf0cc']], [[0, '#6cc3e8'], [0.45, '#c9eef0'], [0.65, '#f4f7d2'], [1, '#f4f7d2']]].map((stops) => { const drop = paintSky(st, stops); return { picture: st.scene.background, drop }; });
  const haze = [new THREE.Fog('#d3ecdf', 45, 170), new THREE.Fog('#dff2d2', 24, 95)];
  function place(k) { st.scene.background = skies[k].picture; st.scene.fog = haze[k]; lake.visible = k === 0; woods.visible = k === 1; }

  const animals = new Map();
  function makeAnimal(kind, ribbon) {
    const g = new THREE.Group();
    const add = (geo, color, x = 0, y = 0) => { const m = new THREE.Mesh(geo, mat(color)); m.castShadow = true; m.position.set(x, y, 0); g.add(m); return m; };
    const eye = (x, y, z, q = 0.06) => { for (const s of [-1, 1]) { const w = add(new THREE.SphereGeometry(q, 10, 8), '#ffffff', x, y), i = add(new THREE.SphereGeometry(q * 0.6, 8, 6), '#1c1530', x + q * 0.4, y); w.position.z = s * z; i.position.z = s * (z + q * 0.6); } };
    if (kind === 0 || kind === 3) {
      const c = kind === 3 ? '#ffd23f' : '#4aa3df';
      add(new THREE.SphereGeometry(0.42, 14, 10).scale(1.25, 0.85, 0.8), c);
      add(new THREE.SphereGeometry(0.24, 12, 8), kind === 3 ? '#ffe27a' : '#3b8fc4', 0.45, 0.28);
      add(new THREE.ConeGeometry(0.08, 0.26, 6).rotateZ(-Math.PI / 2), '#f2a33d', 0.76, 0.26);
      add(new THREE.SphereGeometry(0.26, 10, 8).scale(1, 0.35, 0.8), kind === 3 ? '#f2c12e' : '#2f7fb0', -0.05, 0.12).name = 'wing';
      add(new THREE.ConeGeometry(0.16, 0.4, 4).rotateZ(Math.PI / 2), c, -0.6, 0.1);
      add(new THREE.SphereGeometry(0.34, 12, 8).scale(1.15, 0.7, 0.8), '#fff6e0', 0.06, -0.12); eye(0.53, 0.34, 0.17);
    } else if (kind === 1) {
      add(new THREE.SphereGeometry(0.34, 14, 10).scale(1.2, 0.9, 0.8), '#c8b39a');
      add(new THREE.SphereGeometry(0.22, 12, 8), '#d6c3ac', 0.36, 0.18);
      add(new THREE.SphereGeometry(0.07, 8, 6).scale(1, 2.4, 1), '#d6c3ac', 0.32, 0.52); add(new THREE.SphereGeometry(0.07, 8, 6).scale(1, 2.4, 1), '#d6c3ac', 0.44, 0.52);
      add(new THREE.SphereGeometry(0.12, 8, 6), '#fff', -0.42, 0.05); add(new THREE.SphereGeometry(0.04, 8, 6), '#ff8fa8', 0.58, 0.17); eye(0.45, 0.25, 0.15, 0.05);
      for (const x of [-0.2, 0.2]) add(new THREE.SphereGeometry(0.12, 8, 6).scale(1.5, 0.6, 1), '#d6c3ac', x, -0.27);
    } else {
      add(new THREE.SphereGeometry(0.5, 14, 10).scale(1.4, 0.8, 0.7), '#b5793f');
      for (const x of [-0.45, -0.2, 0.25, 0.5]) add(new THREE.CylinderGeometry(0.06, 0.05, 0.6, 6), '#8a5a2c', x, -0.55);
      add(new THREE.CylinderGeometry(0.1, 0.13, 0.5, 6).rotateZ(-0.5), '#b5793f', 0.62, 0.35);
      add(new THREE.SphereGeometry(0.22, 12, 8).scale(1.3, 0.9, 0.8), '#c68a4c', 0.85, 0.62);
      add(new THREE.SphereGeometry(0.1, 8, 6), '#f4efe2', -0.72, 0.1); add(new THREE.SphereGeometry(0.4, 12, 8).scale(1.35, 0.55, 0.7), '#e8c9a0', 0, -0.14); add(new THREE.SphereGeometry(0.06, 8, 6), '#2b2140', 1.13, 0.6); eye(0.92, 0.7, 0.14, 0.05);
      for (const [x, y] of [[-0.35, 0.26], [-0.1, 0.32], [0.15, 0.28], [-0.22, 0.14], [0.05, 0.16]]) for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.045, 6, 5), '#f4e2c0', x, y).position.z = s * 0.26;
      for (const s of [-1, 1]) { const horn = add(new THREE.CylinderGeometry(0.02, 0.035, 0.42, 5).rotateX(s * 0.4), '#e8d3a8', 0.76, 1); horn.position.z = s * 0.14; const twig = add(new THREE.CylinderGeometry(0.015, 0.025, 0.22, 5).rotateZ(-0.8), '#e8d3a8', 0.85, 1.05); twig.position.z = s * 0.17; const ear = add(new THREE.SphereGeometry(0.08, 8, 6).scale(0.6, 0.6, 1.7), '#b5793f', 0.7, 0.76); ear.position.z = s * 0.22; }
    }
    if (ribbon) { const bow = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.06, 6, 14), mat('#ff4fa0')); bow.position.set(-0.1, 0.42, 0.3); g.add(bow); }
    woods.add(g); return g;
  }
  const sights = players.map((p) => {
    const g = new THREE.Group(), basic = new THREE.MeshBasicMaterial({ color: p.color, depthTest: false });
    g.add(new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 8, 28), basic));
    for (const [x, y, w, h] of [[0, 0.46, 0.05, 0.22], [0, -0.46, 0.05, 0.22], [0.46, 0, 0.22, 0.05], [-0.46, 0, 0.22, 0.05]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic); m.position.set(x, y, 0); g.add(m); }
    const tag = sign(st, 1.1, 0.3, 220, (c, w, h) => { c.fillStyle = p.color; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 16); c.fill(); text(c, p.name, w / 2, h / 2, 36, '#fff', 'center', w - 18); });
    tag.userData.set(p.name); tag.material.transparent = true; tag.material.depthTest = false; tag.renderOrder = 11; woods.remove(tag); g.add(tag); tag.position.set(0, 0.78, 0);
    g.position.z = 1.5; g.renderOrder = 10; woods.add(g); return g;
  });
  let puffKey = '';

  const banner = sign(st, 5.4, 0.8, 900, (c, w, h) => { c.fillStyle = '#fff6e0'; c.beginPath(); c.roundRect(6, 6, w - 12, h - 12, 30); c.fill(); text(c, banner.userData.words, w / 2, h / 2, 66, '#2b4a2a', 'center', w - 50); });
  banner.userData.words = ''; banner.renderOrder = 20; banner.material.depthTest = false; banner.material.transparent = true;

  /** Everybody stands on the pier with the rod in both hands, winds while reeling, and turns round to show a catch. */
  function angler(i, state, s, x, dt) {
    const c = cast.keep(i), show = state === 'show', left = c.handed < 0;
    c.group.position.set(x - SIDE, 0.7, 3.9);
    const want = show ? 0.25 : Math.PI; c.group.rotation.y += (want - c.group.rotation.y) * Math.min(1, dt * 9);
    if (show) { c.animate(s[2] === BOOT ? 'laugh' : 'cheer', st.time, dt); return; }
    const a = st.time * 11 + i, wind = state === 'reel' ? 0.09 : 0, tight = state === 'reel' ? s[4] : 0, near = [-SIDE, 0.92, 0.5], far = [-SIDE + 0.17 + Math.sin(a) * wind, 1.06 + Math.cos(a) * wind, 0.52 + Math.cos(a) * wind];
    pose(c, { right: left ? [-SIDE - 0.12, 1.06 + Math.cos(a) * wind, 0.52] : near, left: left ? [-SIDE + 0.1, 0.92, 0.5] : far, lean: state === 'fly' ? 0.16 : -0.12 * tight + Math.sin(st.time * 1.6 + i) * 0.012, turn: 0.12, legs: [[0.1, -0.08], [-0.12, 0.08]], head: [state === 'bite' ? 0.2 : 0.06, 0] });
  }

  function renderFish(f, dt) {
    place(0); lakeside.update(st.time, dt);
    players.forEach((p, i) => {
      const s = f.fish?.[i] ?? [0, 0, -1, 0, 0, 0.5, 0], state = STATES[s[0]] ?? 'cast', x = seat(i);
      const [pull, drift, holding, cm] = f.fight?.[i] ?? [0, 0, 0, 0];
      const kind = Math.max(0, s[2]), info = FIGHT[kind];
      const dist = 2.2 + s[5] * 3.2, z = 2.2 - dist;
      const fl = floats[i];
      fl.visible = state !== 'cast' && state !== 'show';
      let y = 0.08 + Math.sin(st.time * 2 + i) * 0.04;
      if (state === 'fly') y = 0.6 * Math.sin(Math.min(1, s[1] / 0.9) * Math.PI) + 0.1;
      if (state === 'nibble') y -= 0.08;
      if (state === 'bite') y -= 0.3 + Math.sin(st.time * 18) * 0.05;
      const fx = x + (state === 'reel' ? drift * (n > 2 ? 0.32 : 0.8) : 0);
      fl.position.set(fx, y, z + (state === 'reel' ? s[3] : 0) * (dist - 1.2));
      lines[i].material.color.set(state === 'reel' && s[4] > 0.72 ? '#ff3030' : '#ffffff');
      rods[i].rotation.z = state === 'reel' ? -drift * 0.25 : 0;
      rods[i].rotation.x = state === 'reel' ? -0.75 - s[4] * 0.45 : state === 'fly' ? -1.25 + Math.min(1, s[1] / 0.8) * 0.35 : state === 'bite' ? -0.9 + Math.sin(st.time * 22) * 0.05 : -0.9 + Math.sin(st.time * 1.4 + i) * 0.02;
      const tip = new THREE.Vector3(0, ROD, 0).applyEuler(rods[i].rotation).add(rods[i].position);
      const end = fl.visible ? fl.position : tip.clone().add(new THREE.Vector3(0, -0.7, 0)), mid = tip.clone().lerp(end, 0.5); mid.y -= state === 'reel' ? 0 : 0.35; // a loose line hangs a little
      lines[i].geometry.setFromPoints(new THREE.QuadraticBezierCurve3(tip, mid, end).getPoints(10));
      angler(i, state, s, x, dt);
      const scales = [0.7, 0.8, 1.05, 1.15, 1.25, 1.1, n > 2 ? 1.4 : 1.8];
      const fish = fishShow[i], boot = boots[i], fighter = fighters[i];
      fish.visible = state === 'show' && kind !== BOOT;
      boot.visible = state === 'show' && kind === BOOT;
      if (state === 'show') {
        const shown = kind === BOOT ? boot : fish;
        const pop = Math.min(1, s[1] / 0.3);
        shown.position.set(x + (n > 3 ? 0.25 : 0.55), 1.45 + 0.4 * pop + Math.abs(Math.sin(s[1] * 5)) * 0.12, 4.5);
        shown.scale.setScalar(Math.max(0.1, pop) * (scales[kind] ?? 1) * (n > 3 ? 0.75 : 1));
        shown.rotation.set(0, Math.sin(s[1] * 4) * 0.5, Math.sin(s[1] * 9) * 0.12);
        if (kind !== BOOT) fish.userData.paint(FISH_COLOR[kind] ?? '#6fa8dc');
      }
      fighter.visible = state === 'reel' && kind !== BOOT;
      if (fighter.visible) {
        const dir = pull || 1;
        fighter.position.set(fl.position.x + pull * 0.4, 0.18 + Math.abs(Math.sin(st.time * 8 + i)) * (pull ? 0.22 : 0.05), Math.min(fl.position.z + 0.5, 2.4));
        fighter.scale.set((kind === GIANT ? 1.7 : info.kind === 'medium' ? 1.1 : 0.75) * dir, kind === GIANT ? 1.7 : 1, 1);
        fighter.rotation.z = Math.sin(st.time * 12 + i) * 0.2;
        fighter.userData.paint(FISH_COLOR[kind] ?? '#6fa8dc');
      }
      if (previous[i] !== state) {
        if (previous[i] === 'fly' && (state === 'wait' || state === 'nibble')) splash(fl.position, 14);
        if (state === 'show') {
          splash(new THREE.Vector3(x, 0.08, 0.9), 22);
          const colors = kind === BOOT ? ['#8a5a32', '#a5b45a', '#ffffff'] : ['#ffd23f', '#ff5a36', '#3bb7e0', '#8be06a', '#ff7ac8'];
          st.fx.emit(kind === GIANT ? 55 : kind === BOOT ? 16 : 32, { x, y: 1.8, z: 2.7 }, { colors, speed: 1.5, up: 2.4, size: 0.1, life: 1.3, gravity: 2.8 });
        }
        previous[i] = state;
      }
      const b = bars[i]; b.bar.visible = false; // The card above shows the line tension.
      if (b.bar.visible) { b.fill.scale.x = Math.max(0.001, Math.min(1, s[4])); b.fill.position.x = -(1 - b.fill.scale.x) * 0.52; b.fill.material.color.set(s[4] >= 0.72 ? '#ff3030' : s[4] > 0.5 ? '#ffd23f' : '#5fe36a'); }

      const card = cards[i];
      card.visible = state === 'reel' || state === 'show';
      if (card.visible) {
        let d;
        if (state === 'show') {
          d = kind === BOOT
            ? { first: info.fun + '!', second: cm + ' cm. Phew, stinky!', catch: true }
            : { first: (kind === GIANT ? 'RARE! ' : '') + info.fun + '!', second: cm + ' cm  ·  ' + s[6] + ' kg', catch: true };
        } else if (s[4] >= 0.72) {
          d = { first: 'Stop reeling!', second: 'Let the line loosen', pull };
        } else if (pull) {
          d = { first: 'Fish pulls ' + (pull < 0 ? 'LEFT' : 'RIGHT'), second: holding ? 'Good! Keep holding' : 'Tilt ' + (pull < 0 ? 'RIGHT' : 'LEFT'), pull, holding };
        } else {
          d = { first: kind === BOOT ? 'Something heavy...' : kind === GIANT ? 'Something HUGE!' : 'Reel!', second: 'Circle to reel' };
        }
        d.tension = Math.round(s[4] * 50) / 50;
        card.showInfo(d);
      }
      card.hidden = !(state === 'reel' || state === 'show');
    });
    const span = n === 1 ? 0 : (n - 1) * gap + 2.4;
    const narrow = Math.max(1, 16 / 9 / Math.max(0.5, st.camera.aspect));
    const k = Math.max(1, narrow, span / 8.6 * narrow);
    // Water first: from above and over the shoulder, so nobody's back hides the float and the fish. A catch is shown from closer to eye level.
    const proud = f.fish?.length && f.fish.every((q) => STATES[q[0]] === 'show');
    if (proud) st.shot([0, 1.5 + 1.9 * k, 0.5 + 8.7 * k], [0, 1.75, 0.5], 3, dt, 46);
    else st.shot([n === 1 ? 1.5 : 0, 3 + 3.4 * k, 1 + 7.6 * k], [n === 1 ? 0.2 : 0, 0.5, -0.4], 3, dt, 46);
    overlay.hidden = f.ph !== 'play' || cards.every((card) => card.hidden);
    if (!overlay.hidden) {
      let top = 16;
      for (const hud of document.querySelectorAll('#arcadeHud .ac-title, #arcadeHud .ac-scores')) top = Math.max(top, hud.getBoundingClientRect().bottom + 8);
      const value = Math.round(top) + 'px';
      if (overlay.style.top !== value) overlay.style.top = value;
    }
    overlaysHideNames(f);
  }

  function overlaysHideNames(f) {
    players.forEach((p, i) => { const stt = STATES[f.fish?.[i]?.[0]] ?? 'cast'; nameList[i].visible = !(f.ph === 'play' && (stt === 'reel' || stt === 'show')); });
  }

  function renderHunt(f, dt) {
    overlay.hidden = true;
    place(1); forest.update(st.time);
    const clock = f.clock ?? 0, seen = new Set();
    for (const a of f.prey ?? []) {
      seen.add(a[0]);
      let g = animals.get(a[0]);
      if (!g) { g = makeAnimal(a[1], a[2]); animals.set(a[0], g); }
      const [x, y] = preyAt(a, clock), [fx, fy] = field(x, y);
      g.position.set(fx, fy, 0); g.rotation.z = 0;
      g.scale.x = a[3] < 0 ? -1 : 1;
      if (a[8]) { const u = Math.min(1, (clock - a[8]) / 0.6); g.rotation.z = u * 1.4 * (a[3] < 0 ? 1 : -1); g.position.y -= u * 0.8; }
      const wing = g.getObjectByName('wing'); if (wing) wing.rotation.x = Math.sin(st.time * 14 + a[0]) * 0.7;
    }
    for (const [id, g] of animals) if (!seen.has(id)) { woods.remove(g); animals.delete(id); }
    sights.forEach((s, i) => { const p = f.sights?.[i] ?? [0, 0], [fx, fy] = field(p[0], p[1]); s.position.x += (fx - s.position.x) * Math.min(1, dt * 28); s.position.y += (fy - s.position.y) * Math.min(1, dt * 28); });
    // puffs of feathers or leaves where something was hit
    const key = (f.puffs ?? []).map((q) => q.join(',')).join(';');
    if (key !== puffKey) {
      for (const q of f.puffs ?? []) if (!puffKey.includes(q.join(','))) { const [fx, fy] = field(q[1], q[2]); st.fx.emit(26, { x: fx, y: fy, z: 0.6 }, { colors: q[3] === -1 ? ['#ff4fa0', '#ffffff'] : q[3] === 1 || q[3] === 2 ? ['#8fdc6a', '#d8b35a', '#6cb04a'] : ['#ffffff', '#d8ecff', '#ffd23f'], speed: 1.6, up: 1.2, size: 0.12, life: 1, gravity: 2.2 }); }
      puffKey = key;
    }
    st.shot([0, 3.5, 12.5], [0, 3.4, 0], 3, dt, 45);
  }

  /** The words hang in front of the camera, at the top in the middle, whatever shape the window has. */
  function holdUp() {
    const cam = st.camera, far = 6, h = Math.tan(cam.fov * Math.PI / 360) * far, size = Math.min(h * cam.aspect * 0.86 / 5.4, h * 0.3 / 0.8);
    cam.updateMatrixWorld(); banner.quaternion.copy(cam.quaternion); banner.scale.setScalar(size); banner.position.set(0, h * 0.79, -far).applyMatrix4(cam.matrixWorld);
  }

  function render(f, dt) {
    if (f.part === 'hunt') renderHunt(f, dt); else renderFish(f, dt);
    const words = f.ph === 'intro' ? (f.part === 'hunt' ? 'Point at the screen. Flick up to shoot' : 'Fishing! Flick to cast') : f.ph === 'over' ? "Time's up!" : clockText(f.left);
    if (banner.userData.words !== words) { banner.userData.words = words; banner.userData.set(words); }
    banner.visible = f.ph !== 'play' || Math.ceil(f.left ?? 0) <= 10 && overlay.hidden;
    holdUp();
    st.render(dt);
  }
  function event(kind, words, who) {
    if (kind === 'giant' || kind === 'goose' || kind === 'over') for (const x of [-2, 0, 2]) st.fx.emit(40, { x, y: 3.5, z: 2 }, { colors: ['#ffd23f', '#ff5a36', '#3bb7e0', '#8be06a'], speed: 1.8, up: 2.2, size: 0.08, life: 2.2, gravity: 2 });
    if (kind === 'bite') { const i = players.findIndex((p) => p.id === who); if (i >= 0) st.fx.emit(14, { x: floats[i].position.x, y: 0.2, z: floats[i].position.z }, { colors: ['#ffffff', '#bfe6ff'], speed: 1.2, up: 1.8, size: 0.08, life: 0.7, gravity: 3 }); }
  }
  return { render, event, stage: st, resize: () => st.resize(), dispose: () => { overlay.remove(); skies.forEach((k) => k.drop()); cast.dispose(); st.dispose(); } };
}
