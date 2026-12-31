// Fishing on the big screen. The waters themselves are in fish-waters.js, the fish in outdoors-scenery.js.
import { clockText } from '../clock.js';
import { inches, pounds } from '../units.js';
import { THREE, Stage, pose, sign, text } from './baseball-kit.js';
import { createCast, paintSky } from './scenery.js';
import { makeFish } from './outdoors-scenery.js';
import { BUILD, clear } from './fish-waters.js';
import { FIGHT, BOOT, KINDS, WATERS } from './outdoors-core.js';

const STATES = ['cast', 'fly', 'wait', 'nibble', 'bite', 'reel', 'show'];
const ROD = 2.4, SIDE = 0.34; // the rod, and how far it is held from the middle of the body
// In the order of FISH.
const LOOKS = [{ color: '#58a8f0' }, { color: '#ffc93f', fin: '#ff8f4a' }, { color: '#ff86b0' }, { color: '#2fbf9a' }, { color: '#9a7be8', long: 1.35 }, { color: '#6b4a2a' }, { color: '#7b4fc0', belly: '#ffd2e8' },
  { color: '#2ff0ff', fin: '#ff3fb4', glow: 0.5 }, { color: '#ff7ac8', arms: true, glow: 0.4 }, { color: '#8fa4ff', glow: 0.25 }, { color: '#ff5f9e', fin: '#ffd1e4', glow: 0.25 }, { color: '#e8ff5a', fin: '#29e6ff', long: 1.9, glow: 0.55 }, { color: '#dfe6ff', fin: '#b388ff', glow: 0.35 },
  { color: '#b9d6ea' }, { color: '#46b8ff', fin: '#e6f8ff', sail: true }, { color: '#4a6fd8' }, { color: '#ffd23f', fin: '#23c4b8' }, { color: '#3f6fe0', fin: '#ff7fb4', bill: true, sail: true, long: 1.25 }, { color: '#2450b8', fin: '#173a94', bill: true, long: 1.25 }];

export function createOutdoorsScene(canvas, { players, water = 0 }) {
  const st = new Stage(canvas, { fov: 45, sky: 0x9fd8f5 });
  st.light({ from: [-8, 14, 10], area: 14 });
  const glowing = (color) => new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.45 });
  const mat = (color) => new THREE.MeshLambertMaterial({ color });
  const n = players.length;

  // ---- lake and pier
  const lake = new THREE.Group(); st.scene.add(lake);
  const gap = n === 1 ? 1.5 : n === 2 ? 3.4 : n === 3 ? 2.6 : 1.8;
  const pierW = Math.max(6, n * gap + 1);
  let here = -1, lakeside = null, place = null, dropSky = () => {};
  /** A friend's computer hears a moment later which water it is. */
  function goTo(n) {
    n = BUILD[n] ? n : 0; if (n === here) return; here = n;
    if (place) { place.userData.keep = st.paint; clear(place); } dropSky();
    place = new THREE.Group(); lake.add(place); lakeside = BUILD[n](st, place, pierW);
    dropSky = paintSky(st, lakeside.sky); const [color, near, far] = lakeside.fog, l = lakeside.light; st.scene.fog = new THREE.Fog(color, near, far);
    st.hemi.color.set(l.sky); st.hemi.groundColor.set(l.ground); st.hemi.intensity = l.ambient; st.sun.color.set(l.sun); st.sun.intensity = l.power;
  }
  goTo(water);
  const cast = createCast(st, players); cast.list.forEach((c) => { lake.add(c.group); c.group.rotation.y = Math.PI; });
  const seat = (i) => (i - (n - 1) / 2) * gap;
  const rods = [], floats = [], lines = [], fishShow = [], bars = [], nameList = [];
  players.forEach((p, i) => {
    const x = seat(i);
    const rod = new THREE.Group(); st.solid([[new THREE.CylinderGeometry(0.014, 0.034, ROD, 7).translate(0, ROD / 2, 0), p.color], [new THREE.CylinderGeometry(0.05, 0.05, 0.4, 8).translate(0, 0.05, 0), '#d8a368'], [new THREE.CylinderGeometry(0.09, 0.09, 0.1, 12).rotateZ(Math.PI / 2).translate(0.09, 0.28, 0), '#2b2f3a']], { parent: rod }); rod.position.set(x, 1.55, 3.42); rod.rotation.x = -0.9; lake.add(rod); rods.push(rod);
    const fl = new THREE.Group(); const top = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 10), glowing('#ff3f7f')); const bot = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 10), glowing('#ffffff')); bot.position.y = -0.17; fl.add(top, bot); lake.add(fl); floats.push(fl);
    const line = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide, fog: false })); line.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(22 * 3), 3)); line.geometry.setIndex(Array.from({ length: 10 }, (_, k) => [k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2]).flat()); line.frustumCulled = false; lake.add(line); lines.push(line);
    const fish = makeFish(1.1); fish.visible = false; lake.add(fish); fishShow.push(fish);
    const tag = sign(st, 1.3, 0.36, 256, (c, w, h) => { c.fillStyle = p.color; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 18); c.fill(); text(c, p.name, w / 2, h / 2, 38, '#fff', 'center', w - 20); });
    tag.userData.set(p.name); tag.material.transparent = true; nameList.push(tag); tag.scale.setScalar(0.72); tag.position.set(x - SIDE, 2.9, 3.9); lake.add(tag);
    const bar = new THREE.Group(); bar.add(new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.16), new THREE.MeshBasicMaterial({ color: '#1c1530' })));
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.1), new THREE.MeshBasicMaterial({ color: '#5fe36a' })); fill.position.z = 0.01; bar.add(fill); bar.position.set(x, 2.22, 3.2); bar.visible = false; lake.add(bar); bars.push({ bar, fill });
  });


  // What each player's fish is doing, and what they caught.
  const jumping = [], cards = [], fighters = [], boots = [], previous = [];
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
      card.dataset.rare = String(Boolean(d.rare)); card.dataset.leap = String(Boolean(d.leap));
      card.dataset.catch = String(Boolean(d.catch));
      card.dataset.pull = String(d.pull ?? 0);
      arrow.textContent = d.pull < 0 ? '←' : d.pull > 0 ? '→' : '';
      arrow.hidden = !d.pull;
      first.textContent = d.first;
      second.textContent = d.second;
      who.textContent = n > 1 ? p.name : '';
      who.hidden = n <= 1;
      meter.hidden = Boolean(d.catch || d.leap);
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
    st.fx.emit(amount, at, { colors: lakeside.spray, speed: 1.2, up: 2.5, size: 0.1, life: 0.8, gravity: 5 });
    st.fx.ring(at, 0.85, '#e8f8ff', 0.8);
  }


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
    lakeside.update(st.time, dt);
    players.forEach((p, i) => {
      const s = f.fish?.[i] ?? [0, 0, -1, 0, 0, 0.5, 0], state = STATES[s[0]] ?? 'cast', x = seat(i);
      const [pull, drift, holding, , leap, tilt = 0] = f.fight?.[i] ?? [0, 0, 0, 0, 0, 0];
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
      rods[i].rotation.z = ['wait', 'nibble', 'bite', 'reel'].includes(state) ? -tilt * 0.42 : 0; // it leans the way the phone does
      rods[i].rotation.x = state === 'reel' ? -0.75 - s[4] * 0.45 : state === 'fly' ? -1.25 + Math.min(1, s[1] / 0.8) * 0.35 : state === 'bite' ? -0.9 + Math.sin(st.time * 22) * 0.05 : -0.9 + Math.sin(st.time * 1.4 + i) * 0.02;
      const tip = new THREE.Vector3(0, ROD, 0).applyEuler(rods[i].rotation).add(rods[i].position);
      const end = fl.visible ? fl.position : tip.clone().add(new THREE.Vector3(0, -0.7, 0)), mid = tip.clone().lerp(end, 0.5); mid.y -= state === 'reel' ? 0 : 0.35; // a loose line hangs a little
      { // a ribbon as wide as three pixels or so at any distance: a thin line is lost on a television
        const pts = new THREE.QuadraticBezierCurve3(tip, mid, end).getPoints(10), a = lines[i].geometry.attributes.position, v = new THREE.Vector3(), w = new THREE.Vector3();
        pts.forEach((q, k) => { v.copy(pts[Math.min(10, k + 1)]).sub(pts[Math.max(0, k - 1)]); w.copy(st.camera.position).sub(q); const far = w.length(); v.cross(w).setLength(0.0021 * far); a.setXYZ(k * 2, q.x + v.x, q.y + v.y, q.z + v.z); a.setXYZ(k * 2 + 1, q.x - v.x, q.y - v.y, q.z - v.z); }); a.needsUpdate = true;
      }
      angler(i, state, s, x, dt);
      const big = info.kind === 'giant' ? (n > 2 ? 1.4 : 1.8) : info.rare ? 1.35 : kind === BOOT ? 1.1 : info.kind === 'medium' ? 1.1 : 0.78;
      const fish = fishShow[i], boot = boots[i], fighter = fighters[i];
      fish.visible = state === 'show' && kind !== BOOT;
      boot.visible = state === 'show' && kind === BOOT;
      if (state === 'show') {
        const shown = kind === BOOT ? boot : fish;
        const pop = Math.min(1, s[1] / 0.3);
        shown.position.set(x + (n > 3 ? 0.25 : 0.55), 1.45 + 0.4 * pop + Math.abs(Math.sin(s[1] * 5)) * 0.12, 4.5);
        shown.scale.setScalar(Math.max(0.1, pop) * big * (n > 3 ? 0.75 : 1));
        shown.rotation.set(0, Math.sin(s[1] * 4) * 0.5, Math.sin(s[1] * 9) * 0.12);
        if (kind !== BOOT) { fish.userData.look(LOOKS[kind] ?? LOOKS[0]); fish.scale.x *= fish.userData.long; }
      }
      fighter.visible = state === 'reel' && kind !== BOOT;
      if (fighter.visible) {
        const dir = pull || 1;
        const size = info.kind === 'giant' ? 2 : info.rare ? 1.5 : info.kind === 'medium' ? 1.15 : 0.8, u = leap > 0 ? 1 - leap / 2.8 : 0, up = leap > 0 ? Math.abs(Math.sin(u * Math.PI * 2)) : 0; // two high jumps while it waits for the pull
        fighter.userData.look(LOOKS[kind] ?? LOOKS[0]);
        fighter.position.set(fl.position.x + pull * 0.4, 0.18 + up * 1.7 + Math.abs(Math.sin(st.time * 8 + i)) * (pull ? 0.22 : 0.05), Math.min(fl.position.z + 0.5, 2.4));
        fighter.scale.set(size * dir * fighter.userData.long, size, size);
        fighter.rotation.z = leap > 0 ? Math.cos(u * Math.PI * 4) * 0.9 * dir : Math.sin(st.time * 12 + i) * 0.2;
        if (leap > 0 && (jumping[i] = (jumping[i] ?? 0) - dt) <= 0 && up < 0.3) { splash(fighter.position, 26); jumping[i] = 0.35; }
      }
      if (previous[i] !== state) {
        if (previous[i] === 'fly' && (state === 'wait' || state === 'nibble')) splash(fl.position, 14);
        if (state === 'show') {
          splash(new THREE.Vector3(x, 0.08, 0.9), 22);
          const colors = kind === BOOT ? ['#8a5a32', '#a5b45a', '#ffffff'] : ['#ffd23f', '#ff5a36', '#3bb7e0', '#8be06a', '#ff7ac8'];
          st.fx.emit(info.rare ? 55 : kind === BOOT ? 16 : 32, { x, y: 1.8, z: 2.7 }, { colors, speed: 1.5, up: 2.4, size: 0.1, life: 1.3, gravity: 2.8 });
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
            ? { first: info.fun + '!', second: inches(cm) + '. Phew, stinky!', catch: true }
            : { first: (info.rare ? 'RARE! ' : '') + info.fun + '!', second: pounds(s[6]) + '  ·  ' + (f.fresh?.[i] ? 'New! ' : '') + (f.book?.[i] ?? 0) + ' of ' + KINDS + (n > 2 ? '' : ' kinds'), catch: true, rare: info.rare };
        } else if (leap > 0) {
          d = { first: 'PULL UP!', second: 'It jumps!', leap: true };
        } else if (s[4] >= 0.72) {
          d = { first: 'Stop reeling!', second: 'Let the line loosen', pull };
        } else if (pull) {
          d = { first: 'Fish pulls ' + (pull < 0 ? 'LEFT' : 'RIGHT'), second: holding ? 'Good! Keep holding' : 'Tilt ' + (pull < 0 ? 'RIGHT' : 'LEFT'), pull, holding };
        } else {
          d = { first: kind === BOOT ? 'Something heavy...' : info.kind === 'giant' ? 'Something HUGE!' : info.rare ? 'Something rare!' : 'Reel!', second: 'Circle to reel' };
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

  /** The words hang in front of the camera, at the top in the middle, whatever shape the window has. */
  function holdUp() {
    const cam = st.camera, far = 6, h = Math.tan(cam.fov * Math.PI / 360) * far, size = Math.min(h * cam.aspect * 0.86 / 5.4, h * 0.3 / 0.8);
    cam.updateMatrixWorld(); banner.quaternion.copy(cam.quaternion); banner.scale.setScalar(size); banner.position.set(0, h * 0.79, -far).applyMatrix4(cam.matrixWorld);
  }

  function render(f, dt) {
    goTo(f.water ?? 0);
    renderFish(f, dt);
    const words = f.ph === 'intro' ? (WATERS[here]?.name ?? 'Fishing') + '. Flick to cast!' : f.ph === 'over' ? "Time's up!" : clockText(f.left);
    if (banner.userData.words !== words) { banner.userData.words = words; banner.userData.set(words); }
    banner.visible = f.ph !== 'play' || Math.ceil(f.left ?? 0) <= 10 && overlay.hidden;
    holdUp();
    st.render(dt);
  }
  function event(kind, words, who) {
    if (kind === 'giant' || kind === 'goose' || kind === 'over') for (const x of [-2, 0, 2]) st.fx.emit(40, { x, y: 3.5, z: 2 }, { colors: ['#ffd23f', '#ff5a36', '#3bb7e0', '#8be06a'], speed: 1.8, up: 2.2, size: 0.08, life: 2.2, gravity: 2 });
    if (kind === 'bite') { const i = players.findIndex((p) => p.id === who); if (i >= 0) st.fx.emit(14, { x: floats[i].position.x, y: 0.2, z: floats[i].position.z }, { colors: lakeside.spray, speed: 1.2, up: 1.8, size: 0.08, life: 0.7, gravity: 3 }); }
  }
  return { render, event, stage: st, resize: () => st.resize(), dispose: () => { overlay.remove(); dropSky(); cast.dispose(); st.dispose(); } };
}
