// The screen of the games with the stick and JUMP: our people running and jumping, their shadows and names, one pane for everybody who
// sits here (or one view for all), big words, places and the countdown. A game adds its place and its camera. Ahead is -z here and +z in the core.
import { THREE, Stage, createCharacter, clamp, damp, pose, runPose, rng, randomAvatar, FONT } from './baseball-kit.js';
import { paintSky, painted } from './scenery.js';
import { CSS } from './pane-ui.js';
import { R, nth } from './race-core.js';

export const C = { PLUM: '#43306e', DEEP: '#2f2154', TEAL: '#25bcc0', MINT: '#9fe6dc', PEACH: '#ffc0a3', CORAL: '#ff8f7a', SAND: '#ffe6cf', LILAC: '#c9b2f2', PINK: '#ff86b4', GOLD: '#ffd36b' };
const MORE = `.run-ui .side{position:absolute;top:14%;bottom:20%;right:calc(var(--u)*26);width:max(9px,calc(var(--u)*13));border-radius:99px;background:#1c1530b8;box-shadow:0 0 0 3px #fff6e3;overflow:visible} .run-ui .r .side{right:auto;left:calc(var(--u)*26)} .run-ui .side i{position:absolute;left:50%;width:max(13px,calc(var(--u)*19));aspect-ratio:1;border-radius:50%;border:2px solid #fff;transform:translate(-50%,50%);background:var(--c)} .run-ui .side i.me{width:max(20px,calc(var(--u)*30));border-width:4px;z-index:2} .run-ui .side u{position:absolute;left:0;right:0;bottom:0;border-radius:99px;background:#37b6d8}
.run-ui .note{position:absolute;left:0;right:0;top:calc(var(--u)*22);text-align:center;font-size:max(20px,calc(var(--u)*36))} .run-ui .table{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:none;gap:.35em;padding:.8em 1.1em 1em;min-width:min(60%,17em);border-radius:26px;background:#33245cf2;font-size:clamp(17px,3.3vh,30px)} .run-ui .table.on{display:grid} .run-ui .table b{font-size:1.5em;text-align:center;padding-bottom:.2em} .run-ui .table div{display:flex;gap:1em;justify-content:space-between;padding:.12em .7em;border-radius:.6em;color:#d9ccf2} .run-ui .table div.me{color:#fff;background:color-mix(in srgb,var(--c) 55%,#33245c)}`;

/** sky: colours from top to bottom. one: a single view for everybody. meter: a line at the side that says how far up everybody is. near: metres from the camera at which people are drawn. */
export function createRunnerStage(canvas, { players, racers, sky, fov = 52, far = 420, one = false, meter = false, near = 46, size = 1, low = -1e4 }) {
  const st = new Stage(canvas, { fov, far, sky: 0xffb8a8 }), { scene, renderer, camera } = st, r = rng(91), unsky = paintSky(st, sky);
  renderer.shadowMap.enabled = false; st.light({ sky: 0xfff0f6, ground: 0x8a6fb8, ambient: 2.1, sun: 0xffd9b0, power: 1.9, from: [-14, 26, 24], map: 16 }); st.sun.castShadow = false;
  const flat = (geo, color, opacity) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8 })); scene.add(m); return m; };
  const shade = new THREE.CircleGeometry(0.46, 24).rotateX(-Math.PI / 2), hoop = new THREE.RingGeometry(0.5, 0.66, 28).rotateX(-Math.PI / 2), balloon = new THREE.SphereGeometry(1.25, 20, 14);
  const board = (text, color) => { const map = painted(256, 64, (g) => { g.font = `800 38px ${FONT}`; const w = Math.min(244, g.measureText(text).width + 34); g.fillStyle = '#1c1530d0'; g.beginPath(); g.roundRect(128 - w / 2, 4, w, 56, 28); g.fill(); g.lineWidth = 5; g.strokeStyle = color; g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 34, 226); }), mat = new THREE.SpriteMaterial({ map, depthTest: false, transparent: true }); mat.userData.textures = [map]; const s = new THREE.Sprite(mat); s.renderOrder = 40; scene.add(s); return s; };
  const cast = racers.map((a) => {
    const c = createCharacter(a.who >= 0 ? players[a.who].avatar : { ...randomAvatar(r, { full: true }), shirt: a.color }, a.color); scene.add(c.group);
    const bubble = new THREE.Mesh(balloon, new THREE.MeshPhongMaterial({ color: '#c9fbff', emissive: '#3a86a0', specular: '#ffffff', shininess: 120, transparent: true, opacity: 0.34, depthWrite: false })); bubble.visible = false; scene.add(bubble);
    return { a, c, bubble, under: flat(shade, '#2a1a4a', 0.45), ring: flat(hoop, a.color, 0.95), tag: board(a.name.slice(0, 14), a.color), look: JSON.stringify(a.who >= 0 ? players[a.who].avatar : null), turn: a.i % 2 ? 0.3 : -0.3, leg: r() * 6, spin: 0, squash: 0, x: 0, y: 0, z: 0, row: null, hidden: false, floor: false };
  });
  function runner(m, row, dt) {
    const { c } = m, t = st.time, x = row[R.x], y = row[R.y], z = -row[R.z], speed = Math.hypot(row[R.vx], row[R.vz]), out = row[R.out] > 0.5, air = row[R.air] > 0.5; Object.assign(m, { x, y, z, row });
    if (m.a.who >= 0) { const look = JSON.stringify(players[m.a.who].avatar); if (look !== m.look) { m.look = look; c.setAvatar(players[m.a.who].avatar); } }
    const want = speed > 0.6 && !row[R.stun] ? Math.atan2(row[R.vx], -row[R.vz]) : m.happy ? 0 : null; if (want !== null) m.turn += Math.atan2(Math.sin(want - m.turn), Math.cos(want - m.turn)) * damp(14, dt);
    m.spin = row[R.stun] > 0.5 ? m.spin + dt * 11 : 0; m.squash = Math.max(0, m.squash - dt * 5); c.group.position.set(x, y, z); c.group.rotation.set(0, m.turn, 0); c.group.scale.set(size * (1 + m.squash * 0.12), size * (1 - m.squash * 0.16), size * (1 + m.squash * 0.12));
    m.bubble.visible = Boolean(m.floating) && !m.hidden; if (m.bubble.visible) m.bubble.position.set(x, y + 0.95 + Math.sin(t * 3) * 0.05, z); if (!m.close) return;
    if (m.floating) pose(c, { right: [-0.6, 1.2 + Math.sin(t * 4) * 0.1, 0.2], left: [0.6, 1.2 - Math.sin(t * 4) * 0.1, 0.2], legs: [[0.3, -0.2], [-0.1, 0.2]], drop: 0 });
    else if (m.happy && speed < 0.5) pose(c, { right: [-0.5, 1.5 + Math.sin(t * 9) * 0.12, 0.1], left: [0.5, 1.5 - Math.sin(t * 9) * 0.12, 0.1], lift: Math.abs(Math.sin(t * 5)) * 0.25, head: [-0.12, 0] });
    else if (row[R.stun] > 0.5 || out) { pose(c, { right: [-0.7, 1.2, 0.1], left: [0.7, 1.2, 0.1], legs: [[0.7, -0.35], [-0.5, 0.35]], drop: 0 }); c.group.rotation.y = m.turn + m.spin; }
    else if (air) { const up = row[R.vy] > 0; pose(c, { lean: 0.12, right: up ? [-0.42, 1.45, 0.3] : [-0.62, 1.2, 0.1], left: up ? [0.42, 1.2, 0.25] : [0.62, 1.2, 0.1], legs: up ? [[0.95, -0.05], [-0.45, 0.05]] : [[0.45, -0.1], [-0.15, 0.1]], drop: 0, head: [-0.1, 0] }); }
    else if (speed > 0.5) { m.leg += dt * clamp(speed / 6.4, 0.45, 1.25); runPose(c, m.leg, 1); }
    else pose(c, { lean: 0.05 + Math.sin(t * 2 + m.a.i) * 0.02, right: [-0.44, 0.66, 0.14], left: [0.44, 0.66, 0.14] });
  }
  const ui = document.createElement('div'); ui.className = 'kart-ui run-ui'; const css = document.createElement('style'); css.textContent = CSS + MORE; ui.append(css); canvas.after(ui);
  const el = (cls, parent = ui, tag = 'div') => { const e = document.createElement(tag); e.className = cls; parent.append(e); return e; }, count = el('count t'), late = el('late t'), note = el('note t'), table = el('table');
  const say = (e, text) => { if (e.textContent !== text) e.textContent = text; };
  let panes = [], shown = '', W = 1, H = 1, frames = 0, tableKey = '';
  function layout(view) {
    const old = new Map(panes.map((p) => [p.k, p.cam])); for (const p of panes) p.el.remove(); const list = one ? [view[0] ?? 0] : view, n = list.length, [cols, rows] = n <= 1 ? [1, 1] : n === 2 ? (W > H * 1.1 ? [2, 1] : [1, 2]) : n <= 4 ? [2, 2] : n <= 6 ? [3, 2] : [4, 2];
    panes = list.map((k, i) => {
      const w = W / cols, h = H / rows, x = (i % cols) * w, y = Math.floor(i / cols) * h, e = el(cols > 1 && i % cols >= cols / 2 ? 'pane r' : 'pane'), u = clamp(Math.min(h / 760, w / 900), 0.42, 1.25); if (y + h > H - 4 && x + w > W - 480) e.classList.add('low');
      e.style.cssText = `--me:${racers[k].color};left:${x}px;top:${y}px;width:${w}px;height:${h}px;--u:${u}px`; const top = el('lap', e), info = el('t', top), who = el('who', top); who.textContent = racers[k].name.slice(0, 14); who.style.display = n > 1 ? '' : 'none';
      let dots = null, sea = null; if (meter) { const line = el('side', e); sea = el('', line, 'u'); dots = racers.map((a) => { const d = el(a.i === k ? 'me' : '', line, 'i'); d.style.setProperty('--c', a.color); return d; }); }
      return { k, x, y, w, h, el: e, info, place: el('place t', e), big: el('big t', e), dots, sea, cam: old.get(k) ?? null };
    });
    ui.classList.toggle('many', n > 1); ui.append(count, late, note, table); shown = view.join() + `/${W}x${H}`; if (n > 3) resize();
  }
  function resize() { st.resize(); if (panes.length > 3) renderer.setPixelRatio(renderer.getPixelRatio() * (panes.length > 4 ? 0.8 : 0.88)); W = canvas.clientWidth || canvas.width || 1280; H = canvas.clientHeight || canvas.height || 720; ui.style.cssText = `left:${canvas.offsetLeft}px;top:${canvas.offsetTop}px;right:auto;bottom:auto;width:${W}px;height:${H}px`; const own = getComputedStyle(canvas); if (own.position === 'fixed') ui.style.position = 'fixed'; if (own.zIndex !== 'auto') ui.style.zIndex = own.zIndex; }
  resize();
  return {
    st, scene, camera, cast, say, note, late, ui, el, get panes() { return panes; },
    /** Big words in the pane of one runner, or in all. */
    flash(k, text, color = C.GOLD) { for (const p of panes) if (k === null || p.k === k) { p.big.textContent = text; p.big.style.color = color; p.big.classList.remove('go'); void p.big.offsetWidth; p.big.classList.add('go'); } },
    /** rows: [name, words, colour, a person?], or null. */
    board(title, rows) { const key = rows ? title + JSON.stringify(rows) : ''; if (key === tableKey) return; tableKey = key; table.classList.toggle('on', Boolean(rows)); if (rows) table.replaceChildren(Object.assign(document.createElement('b'), { textContent: title }), ...rows.map(([name, words, color, person]) => { const d = document.createElement('div'); d.className = person ? 'me' : ''; d.style.setProperty('--c', color); d.append(Object.assign(document.createElement('span'), { textContent: name }), Object.assign(document.createElement('span'), { textContent: words })); return d; })); },
    /** What everybody hears about: a landing, a jump pad, a bump, a splash, confetti. */
    mark(kind, who, y) {
      const m = cast[who]; if (!m?.row) return; const at = { x: m.x, y: y ?? m.y, z: m.z };
      if (kind === 'land') { m.squash = 1; if (m.close) st.fx.emit(5, at, { colors: ['#fff6ec', C.PEACH], speed: 1.6, up: 0.9, size: 0.12, life: 0.35 }); }
      if (kind === 'bounce') { m.squash = 0.8; st.fx.ring(at, 2.4, '#fff0f6', 0.5); }
      if (kind === 'hit') st.fx.emit(14, { ...at, y: at.y + 0.9 }, { colors: [C.GOLD, '#fff', C.CORAL], speed: 4, up: 4, size: 0.16, life: 0.5 });
      if (kind === 'splash') st.fx.emit(26, at, { colors: ['#e8fbff', C.MINT, '#7fdbe6'], speed: 3.4, up: 8, size: 0.26, life: 0.9, gravity: 14 });
      if (kind === 'party') for (const s of [-1, 1]) st.fx.emit(24, { x: at.x + s * 2.4, y: at.y + 2.5, z: at.z }, { colors: [C.PINK, C.GOLD, C.MINT, '#fff', C.LILAC], speed: 3, up: 6, size: 0.16, life: 2.2, gravity: 4, drag: 1.2, flat: 0.3 });
    },
    /** world: for the shadows. look(p, m, dt): puts the camera for a pane. state(m, row): sets m.hidden, m.happy, m.floating. told(p, m): what its corner says {place, info}. up(m): 0..1 for the meter; sea: 0..1. */
    draw(f, dt, { world, look, state = () => {}, told = () => ({}), up = null, sea = 0 }) {
      frames++; if (shown !== f.view.join() + `/${W}x${H}`) layout(f.view); st.time += dt; st.fx.update(dt, { x: 0, y: 0 }); if (st.tune()) resize();
      for (const row of f.r) { const m = cast[Math.round(row[0])]; if (!m) continue; m.close = one || panes.some((p) => !p.cam || Math.hypot(m.y - p.cam.y, m.z - (p.cam.z ?? m.z)) < 30); state(m, row); runner(m, row, dt); }
      for (const m of cast) if (m.row) { const y = m.hidden || m.floating ? null : world?.under(m.x, -m.z, m.y + 0.45, f.t); m.floor = Boolean(y); m.air = m.row[R.air] > 0.5 && m.a.who >= 0; if (y) { const high = clamp((m.y - y.y) / 3, 0, 1), s = 1 + high * 0.25; m.under.position.set(m.x, y.y + 0.035, m.z); m.under.scale.set(s, 1, s); m.under.material.opacity = 0.5 - high * 0.12; m.ring.position.set(m.x, y.y + 0.04, m.z); m.ring.scale.set(s, 1, s); } }
      const many = panes.length > 1; renderer.setScissorTest(many); if (panes.length % 2 && many && frames % 30 === 1) { renderer.setViewport(0, 0, W, H); renderer.setScissor(0, 0, W, H); renderer.setClearColor(0x3a2a66, 1); renderer.clear(); }
      for (const p of panes) {
        const mine = cast[p.k]; camera.aspect = p.w / p.h; look(p, mine, dt); camera.updateProjectionMatrix(); const y = H - p.y - p.h; renderer.setViewport(p.x, y, p.w, p.h); if (many) renderer.setScissor(p.x, y, p.w, p.h);
        for (const m of cast) if (m.row) { const d = Math.hypot(m.x - camera.position.x, m.y - camera.position.y, m.z - camera.position.z), own = !one && m === mine, on = !m.hidden && d < near && m.y > low; m.c.group.visible = on && !(m.row[R.safe] > 0.5 && !m.floating && Math.sin(st.time * 26) > 0.5); m.under.visible = on && m.floor; m.ring.visible = m.under.visible && m.air; m.tag.visible = on && (!own || panes.length < 2 && f.ph === 'intro'); const k = clamp(d * 0.066, 0.75, 2.6); m.tag.scale.set(k * 2.3, k * 0.58, 1); m.tag.position.set(m.x, m.y + 2.35 * size + k * 0.2, m.z); }
        renderer.render(scene, camera);
        if (frames % 3 === 0 && mine.row) {
          const { place = 0, info = '' } = told(p, mine), key = `${place}`; if (p.said !== key) { p.said = key; p.place.innerHTML = place ? `${place}<small>${nth(place).slice(String(place).length)}</small>` : ''; p.place.style.color = place === 1 ? C.GOLD : place === 2 ? '#e8eef7' : place === 3 ? '#ffb48f' : '#fff6e3'; } say(p.info, info);
          if (p.dots && up) { for (const m of cast) if (m.row) { p.dots[m.a.i].style.bottom = `${(clamp(up(m), 0, 1) * 100).toFixed(1)}%`; p.dots[m.a.i].style.opacity = m.hidden ? 0.25 : 1; } p.sea.style.height = `${(clamp(sea, 0, 1) * 100).toFixed(1)}%`; }
        }
      }
      say(count, f.count > 0 && f.count <= 3 ? String(f.count) : '');
    },
    resize() { resize(); shown = ''; },
    dispose() { ui.remove(); cast.forEach((m) => m.c.dispose()); unsky(); st.dispose(); },
  };
}
/** Sounds that all these games have; true when it was one of them. */
export function runnerSound(sound, kind) {
  const tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a);
  if (kind === 'jump') tone(300, 0.14, { type: 'triangle', to: 560, gain: 0.16 });
  else if (kind === 'land') { tone(120, 0.07, { type: 'triangle', to: 70, gain: 0.2 }); noise(0.03, 700, 0.2); }
  else if (kind === 'bounce') tone(180, 0.4, { type: 'sine', to: 720, gain: 0.26 });
  else if (kind === 'hit') { tone(420, 0.3, { type: 'triangle', to: 110, gain: 0.3 }); noise(0.12, 800, 0.5); }
  else if (kind === 'splash') { noise(0.7, 1200, 0.5); tone(260, 0.3, { to: 90, gain: 0.15 }); }
  else if (kind === 'home') { [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.25, { type: 'triangle', gain: 0.2, delay: i * 0.09 })); sound?.cheer?.(0.8); }
  else if (kind === 'count') tone(440, 0.22, { type: 'triangle', gain: 0.3 });
  else if (kind === 'go') { tone(880, 0.6, { type: 'triangle', gain: 0.34 }); noise(0.5, 900, 0.2); }
  else if (kind === 'over' || kind === 'round') [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, { type: 'triangle', gain: 0.2, delay: i * 0.1 }));
  else return false;
  return true;
}
