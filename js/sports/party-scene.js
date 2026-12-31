// The party games on the big screen: one roof by the sea at sunset, seen by everybody at once.
import { THREE, box, cyl, at, clamp, roundedBox, rng } from './baseball-kit.js';
import { createRunnerStage, C } from './runner-stage.js';
import { R } from './race-core.js';
import { WIDE, DEEP } from './party-core.js';
import { createBoardLook } from './party-board-scene.js';
import { iconOf, sportById } from '../catalog.js';

const GONE = 15, SCORE = 16, POINTS = 17, IT = 18, SEA = -3.6;
const CSS = `.run-ui .chips{position:absolute;left:18px;top:16px;display:grid;gap:5px;font-size:clamp(15px,2.7vh,25px)} .run-ui .chips div{display:flex;gap:.6em;align-items:center;justify-content:space-between;min-width:9.4em;padding:.14em .7em .18em .45em;border-radius:99px;background:#1c1530b0} .run-ui .chips i{width:.8em;height:.8em;border-radius:50%;background:var(--c);box-shadow:0 0 0 2px #fff;flex:none} .run-ui .chips span{flex:1} .run-ui .chips .me{background:color-mix(in srgb,var(--c) 60%,#1c1530)} .run-ui .chips .it{box-shadow:0 0 0 3px #ffd36b} .run-ui .chips .gone{opacity:.45}
.run-ui .card{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);display:none;text-align:center;padding:.7em 1.5em .9em;border-radius:30px;background:#33245cf0;font-size:clamp(20px,4.4vh,44px);max-width:80%} .run-ui .card.on{display:block} .run-ui .card i{display:block;width:4.6em;margin:0 auto .15em;padding:.3em;border-radius:.8em;background:#22184a} .run-ui .card i svg{display:block;width:100%} .run-ui .card b{display:block;font-size:1.7em;color:#ffd36b;line-height:1.15} .run-ui .card small{display:block;font-size:.62em;color:#d9ccf2}`;

export function createPartyScene(canvas, { g, players, racers }) {
  const s = createRunnerStage(canvas, { players, racers, sky: [[0, '#4b3f9e'], [0.3, '#8f62c4'], [0.5, '#f08bb4'], [0.62, '#ffb59d'], [1, '#ffdcb6']], one: true, near: 90, fov: 40, low: SEA - 0.6, size: 1.12 }), { st, scene, camera, cast, ui, el } = s, r = rng(23);
  scene.fog = new THREE.Fog(0xf3aab4, 60, 220); const css = document.createElement('style'); css.textContent = CSS; ui.append(css); const chips = el('chips'), card = el('card');
  const water = new THREE.Mesh(new THREE.PlaneGeometry(500, 400).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#2f9fb4', emissive: '#2b4f94', emissiveIntensity: 0.35 })); water.position.set(0, SEA, -120); scene.add(water);
  const parts = []; for (let i = 0; i < 26; i++) { const w = 9 + r() * 10, h = 8 + r() * 20, x = (i - 12.5) * 11, z = -62 - r() * 40; parts.push([box(w, h, w, x, SEA + h / 2, z), [C.PEACH, '#f7a9c4', C.MINT, C.LILAC, C.SAND][i % 5]]); for (let y = 2.5; y < h - 1; y += 3) parts.push([box(w * 0.8, 0.9, 0.3, x, SEA + y, z + w / 2), i % 3 ? '#fff0b8' : '#7a64b4']); }
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) { const x = k * (13.5 + (i % 2) * 2.5), z = 5 - i * 6, tall = 5.4 + (i % 3) * 0.7; parts.push([cyl(1.5, 1.9, 0.9, x, SEA + 0.4, z, 14), C.SAND], [cyl(0.15, 0.24, tall, x, SEA + 0.8 + tall / 2, z, 7), C.LILAC]); for (let n = 0; n < 7; n++) parts.push([new THREE.ConeGeometry(0.45, 2.7, 4).scale(1, 1, 0.25).translate(0, 1.35, 0).rotateX(1.95).rotateY(n / 7 * 6.28).translate(x, SEA + 0.8 + tall, z), n % 2 ? '#2fae9e' : '#4fcab4']); }
  for (let i = 0; i < 44; i++) parts.push([box(1.2 + r() * 3.4, 0.02, 0.1 + r() * 0.12, (r() - 0.5) * 46, SEA + 0.03, 12 - r() * 46), ['#ffb3c8', '#7fdcd8', '#ffd9b0'][i % 3]]); // the sunset on the water
  st.solid(parts); const sun = new THREE.Mesh(new THREE.CircleGeometry(16, 48), new THREE.MeshBasicMaterial({ color: '#fff0c4', fog: false, depthWrite: false })); sun.position.set(22, 6, -190); sun.renderOrder = -5; scene.add(sun);
  // coins and the ball
  const coin = new THREE.InstancedMesh(at(new THREE.CylinderGeometry(0.42, 0.42, 0.13, 20), 0, 0, 0, Math.PI / 2), new THREE.MeshPhongMaterial({ color: '#ffd23f', emissive: '#7a4a10', specular: '#ffffff', shininess: 90 }), 24), O = new THREE.Object3D(); coin.frustumCulled = false; coin.count = 0; scene.add(coin);
  const ball = st.solid([[new THREE.SphereGeometry(0.42, 18, 14), C.CORAL], [at(cyl(0.1, 0.13, 0.2, 0, 0.44, 0, 8), 0, 0, 0), C.PLUM]], { material: new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ff2f2f', emissiveIntensity: 0 }) }), glow = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.05, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: C.GOLD, transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10 })); scene.add(m); return m; }), arrows = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.8, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: C.GOLD })); scene.add(m); return m; }); ball.visible = false;
  const walk = g.walks ? createBoardLook(s, r) : null;
  const picture = (game) => { const d = document.createElement('i'), s = sportById(game.board ? 'board' : 'party'); d.innerHTML = iconOf(s, s.modes.find((m) => m.id === game.id)); return d; }; // our own drawing
  let leg = '', roof = null, tiles = [], chipKey = '';
  function build() {
    const now = `${g.leg} ${g.game.id}`; if (leg === now) return; leg = now; if (roof) { scene.remove(roof); roof.traverse((m) => m.geometry?.dispose()); } roof = new THREE.Group(); scene.add(roof); tiles = []; const still = []; walk?.show(Boolean(g.game.board)); if (g.game.board) return;
    for (const p of g.world.pieces) {
      if (p.tile) { const c = (Math.round(p.x / 2 - 0.5) + Math.round(p.z / 2 - 0.5)) % 2, m = st.solid([[roundedBox(p.w, p.h, p.d, 0.12, 2).translate(0, -p.h / 2, 0), c ? C.LILAC : C.PEACH], [box(p.w * 0.62, 0.04, p.d * 0.62, 0, 0.01, 0), c ? '#e6dbff' : C.SAND]], { parent: roof }); m.position.set(p.x, p.y, -p.z); tiles.push({ p, m }); continue; }
      const k = p.look === 'box'; still.push([roundedBox(p.w, p.h, p.d, 0.16, 2).translate(p.x, p.y - p.h / 2, -p.z), k ? C.MINT : C.SAND]); if (k) { still.push([box(p.w * 0.7, 0.04, p.d * 0.7, p.x, p.y + 0.01, -p.z), '#e2fbf5'], [box(p.w + 0.04, 0.16, p.d + 0.04, p.x, p.y - 0.3, -p.z), C.TEAL]); continue; }
      for (let x = -3; x <= 3; x++) for (let z = -2; z <= 2; z++) if ((x + z) % 2) still.push([box(2.2, 0.03, 2.2, x * 2.3, 0.005, z * 2.3), C.PEACH]);
      for (const e of [-1, 1]) { still.push([box(0.3, 0.4, 13, e * 8.35, 0.2, 0), C.TEAL], [box(17, 0.4, 0.3, 0, 0.2, e * 6.35), C.CORAL]); for (let n = 0; n < 5; n++) still.push([new THREE.SphereGeometry(0.2, 10, 8).translate(e * 8.35, 0.6, (n - 2) * 3.1), n % 2 ? C.PINK : C.GOLD]); }
      for (const x of [-6, 0, 6]) for (const z of [-4, 4]) still.push([cyl(0.5, 0.6, 4, x, -2.6, z, 12), C.DEEP]);
    }
    if (still.length) st.solid(still, { parent: roof });
  }
  build();
  const name = (k) => racers[k]?.name ?? '';
  return {
    stage: st,
    event(kind, text, who) {
      if (kind === 'go') s.flash(null, g.game.board ? 'Roll!' : 'GO!', C.MINT); if (kind === 'round') s.flash(null, 'Time!'); if (who === null || !cast[who]) return;
      if (kind === 'chest') { s.flash(null, `${name(who)} finds the chest!`); s.mark('party', who); return; }
      if (kind === 'coin' || kind === 'jewel') { const m = cast[who]; if (m.row) st.fx.emit(kind === 'coin' ? 5 : 16, { x: m.x, y: m.y + 0.7, z: m.z }, { colors: [C.GOLD, '#fff6d8'], speed: 1.8, up: 3, size: 0.12, life: 0.4 }); return; }
      s.mark({ bubble: 'bounce', pop: 'party', it: 'hit' }[kind] ?? kind, who, kind === 'splash' ? SEA : undefined); if (kind === 'pop') { st.shake = 0.6; s.flash(null, `${name(who)} is out!`, C.CORAL); } if (kind === 'splash' && who < players.length) s.flash(null, `Splash, ${name(who)}!`, C.MINT);
    },
    render(f, dt) {
      build(); const { world, game } = g; world.tiles.clear(); for (const [id, t0] of f.tiles) world.tiles.set(id, t0);
      for (const { p, m } of tiles) { const t0 = world.tiles.get(p.id), age = t0 === undefined ? -1 : f.t - t0, fall = Math.max(0, age - game.shake); m.visible = fall < 1; m.position.set(p.x + (age > 0 && !fall ? Math.sin(age * 60) * 0.05 : 0), p.y - (age > 0 ? Math.min(age, 1) * 0.1 : 0) - fall * fall * 12, -p.z); }
      const coins = game.board ? [] : f.things; if (game.board) walk.draw(f, dt, cast);
      coins.slice(0, 24).forEach(([id, x, y, z, big], i) => { O.position.set(x, y + 0.75 + Math.sin(st.time * 3 + id) * 0.1, -z); O.rotation.y = st.time * 2.4 + id; O.scale.setScalar(big ? 1.9 : 1); O.updateMatrix(); coin.setMatrixAt(i, O.matrix); }); coin.count = Math.min(24, coins.length); coin.instanceMatrix.needsUpdate = true;
      const its = f.ph === 'race' || f.ph === 'intro' || f.ph === 'next' ? f.r.filter((q) => q[IT] > 0.5) : [], hot = game.id === 'potato';
      s.draw(f, dt, {
        world, state(m, row) { m.hidden = row[GONE] > 0.5; m.floating = row[R.out] > 0.5; m.happy = (f.ph === 'show' || f.ph === 'over') && row[R.place] < 1.5; },
        look(p) {
          const a = camera.aspect, k = clamp(1.72 / a, 1, 2.6) * (game.board ? 1.16 : 1), sh = st.shake = Math.max(0, st.shake - dt * 1.5); camera.fov = 40; const off = game.board ? -0.7 : 0; camera.position.set(off + Math.sin(st.time * 50) * sh * 0.15, 12.6 * k, 16.4 * k); camera.lookAt(off, game.board ? 0.2 : 0.7, 0.2);
          for (let i = 0; i < 2; i++) { const q = its[i], m = q && cast[Math.round(q[0])]; glow[i].visible = arrows[i].visible = Boolean(m); if (!m) continue; glow[i].position.set(m.x, m.y + 0.05, m.z); glow[i].scale.setScalar(1 + Math.sin(st.time * 9) * 0.1); arrows[i].position.set(m.x, m.y + 3.5 + Math.abs(Math.sin(st.time * 5)) * 0.3, m.z); arrows[i].rotation.y = st.time * 3; if (hot) arrows[i].visible = false; }
          const m = hot && its[0] && cast[Math.round(its[0][0])]; ball.visible = Boolean(m); if (m) { const beat = Math.sin(st.time * (6 + f.heat * 26)); ball.position.set(m.x, m.y + 2.55 + Math.abs(Math.sin(st.time * 5)) * 0.12, m.z + 0.3); ball.scale.setScalar(1 + f.heat * 0.45 + beat * 0.08 * (1 + f.heat)); ball.material.emissiveIntensity = f.heat * (0.5 + beat * 0.4); }
        },
      });
      const live = f.ph === 'race', key = f.r.map((q) => [Math.round(q[SCORE] * (game.id === 'tag' ? 1 : 10)), q[GONE] > 0.5, q[IT] > 0.5, q[POINTS]]).join() + f.ph + f.leg; if (key !== chipKey) {
        chipKey = key; const words = (q) => (game.board ? `${Math.round(q[POINTS])}` : game.id === 'coins' ? `${Math.round(q[SCORE])}` : game.id === 'tag' ? `${Math.round(-q[SCORE])} s` : q[GONE] > 0.5 ? 'out' : 'in');
        chips.replaceChildren(...(live ? f.r : []).map((q) => { const a = racers[Math.round(q[0])], d = document.createElement('div'); d.className = `${a.who >= 0 ? 'me' : ''} ${q[GONE] > 0.5 ? 'gone' : ''} ${q[IT] > 0.5 ? 'it' : ''}`; d.style.setProperty('--c', a.color); d.append(document.createElement('i'), Object.assign(document.createElement('span'), { textContent: a.name.slice(0, 12) }), Object.assign(document.createElement('b'), { textContent: words(q) })); return d; }));
        const show = (f.ph === 'intro' || f.ph === 'next') && !(f.count > 0 && f.count <= 3); card.className = show ? 'card on' : 'card'; if (show) card.replaceChildren(picture(game), ...(g.walks ? [Object.assign(document.createElement('small'), { textContent: `Round ${(f.leg >> 1) + 1} of ${g.walks}` })] : g.list.length > 1 ? [Object.assign(document.createElement('small'), { textContent: `Game ${f.leg + 1} of ${g.list.length}` })] : []), Object.assign(document.createElement('b'), { textContent: game.name }), game.board && f.leg ? 'Roll again!' : game.how + (g.walks && !game.board && f.leg + 1 === g.list.length ? ' Last game: double coins!' : ''));
      }
      if (f.count === 3 && card.classList.contains('on')) card.className = 'card';
      s.say(s.note, live && f.left >= 0 && !game.board ? `${Math.ceil(f.left)}` : '');
      s.board(g.walks ? `After round ${(f.leg >> 1) + 1} of ${g.walks}` : `After game ${f.leg + 1} of ${g.list.length}`, f.ph === 'show' && f.t > 1.2 ? [...f.r].sort((a, b) => b[POINTS] - a[POINTS] || a[0] - b[0]).map((q) => { const a = racers[Math.round(q[0])]; return [a.name, `${q[POINTS]} ${g.walks ? 'coin' : 'point'}${q[POINTS] === 1 ? '' : 's'}`, a.color, a.who >= 0]; }) : null);
    },
    resize: () => s.resize(), dispose: () => s.dispose(),
  };
}
export { WIDE, DEEP };
