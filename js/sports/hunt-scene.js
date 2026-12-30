// The hunting ride on the big screen. The camera sits still in the cart and the woods come by: a handful of merged meshes, no shadow maps.
// The road bends in the vertex shader by the same sum the rules use (project in hunt-core.js), so a sight always points at what it shows.
import { keep } from '../look.js';
import { THREE, Stage, at, clamp, damp, mergeColored } from './baseball-kit.js';
import { ASPECT, bendAt, bossAt, BALLOON, BANDIT, BOSS, CONE, DEER, DUCK, EYE, GOOSE, KINDS, placeOf, project, RABBIT, SPEED, POWERS, SPOT, TARGET, WIDE } from './hunt-core.js';
import { buildModels, buildPiece, PIECE, SKIES } from './hunt-models.js';

const SLOTS = 5, STYLE = `.hunt-ui{position:fixed;inset:0;pointer-events:none;overflow:hidden;font-family:var(--display)}
.hunt-sight{position:absolute;left:0;top:0;width:0;height:0;color:var(--c)}.hunt-sight svg{position:absolute;width:9vh;height:9vh;left:-4.5vh;top:-4.5vh;overflow:visible;filter:drop-shadow(0 .3vh 0 #0007)}
.hunt-sight b{position:absolute;top:4.6vh;transform:translateX(-50%);padding:.1em .6em;border-radius:1em;font-size:clamp(12px,2.1vh,22px);white-space:nowrap;color:#fff;background:var(--c);text-shadow:0 1px 2px #0008}
.hunt-sight[data-big="1"] svg{scale:1.55}.hunt-sight.shot svg{animation:hunt-shot .16s}@keyframes hunt-shot{40%{scale:.7}}.hunt-sight[data-out="1"]{display:none}
.hunt-pop{position:absolute;left:0;top:0;font-weight:900;font-size:clamp(20px,5vh,56px);color:#fff;-webkit-text-stroke:.16em var(--c);paint-order:stroke fill;animation:hunt-pop .9s ease-out both}@keyframes hunt-pop{0%{opacity:0;margin-top:0;scale:.4}18%{opacity:1;scale:1.15}100%{opacity:0;margin-top:-11vh;scale:1}}
.hunt-boss{position:absolute;left:50%;top:12.5vh;translate:-50% 0;width:min(36vw,560px);height:3.4vh;border-radius:2vh;background:#1b1530;border:.5vh solid #fff;box-shadow:0 .6vh 0 #0004}.hunt-boss i{display:block;height:100%;border-radius:2vh;background:linear-gradient(#ff8a5a,#e8302a);transition:width .15s}.hunt-boss b{position:absolute;left:0;right:0;top:-.1em;text-align:center;font-size:2.7vh;line-height:3.4vh;color:#fff;text-shadow:0 0 .4em #000}
.hunt-big{position:absolute;left:0;right:0;top:58vh;text-align:center;font-weight:900;font-size:clamp(34px,10vh,120px);line-height:1;color:#fff;-webkit-text-stroke:.13em #1d1a2b;paint-order:stroke fill}.hunt-big.on{animation:hunt-big 2s both}@keyframes hunt-big{0%{opacity:0;scale:2}12%,78%{opacity:1;scale:1}100%{opacity:0;scale:.9}}
.hunt-splat{position:absolute;inset:0;opacity:0;background:radial-gradient(circle at 30% 35%,#7a4a26 0 7%,#0000 7.6%),radial-gradient(circle at 62% 28%,#8a5a34 0 10%,#0000 10.6%),radial-gradient(circle at 48% 62%,#6b3f20 0 13%,#0000 13.6%),radial-gradient(circle at 76% 66%,#7a4a26 0 6%,#0000 6.6%)}
@media(prefers-reduced-motion:reduce){.hunt-pop,.hunt-big.on{animation-duration:.01s;animation-delay:.9s}}`;

export function createHuntScene(canvas, { players }) {
  const st = new Stage(canvas, { fov: 54, far: 260 }); st.renderer.shadowMap.enabled = false;
  const sun = new THREE.DirectionalLight('#fff1d0', 2.1), hemi = new THREE.HemisphereLight('#ffffff', '#7a9a6a', 1.75); sun.position.set(-6, 12, 9); st.scene.add(sun, hemi);
  const bend = { value: new THREE.Vector2() };
  const bent = (m) => { m.onBeforeCompile = (s) => { s.uniforms.bend = bend; s.vertexShader = `uniform vec2 bend;\n${s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n mvPosition.xy += bend * mvPosition.z * mvPosition.z; gl_Position = projectionMatrix * mvPosition;')}`; }; m.customProgramCacheKey = () => 'hunt-bend'; return m; };
  const fur = bent(keep(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))), paint = bent(new THREE.MeshLambertMaterial({ vertexColors: true })), glow = bent(new THREE.MeshBasicMaterial({ vertexColors: true })), hurt = bent(new THREE.MeshBasicMaterial({ color: '#ff8a7a' })), dim = bent(new THREE.MeshBasicMaterial({ color: '#0b1020', transparent: true, opacity: 0.26, depthWrite: false }));
  const fog = st.scene.fog = new THREE.Fog('#cdeffa', 30, 112);
  const models = buildModels(), pieces = [0, 1, 2].map((a) => [buildPiece(a, 11 + a * 10), buildPiece(a, 14 + a * 10)]);
  const mesh = (geo, material = paint, parent = st.scene) => { const m = new THREE.Mesh(geo, material); m.frustumCulled = false; parent.add(m); return m; };

  // Sky: one big picture behind everything, its colours glide from place to place.
  const tint = { top: { value: new THREE.Color(SKIES[0][0]) }, low: { value: new THREE.Color(SKIES[0][1]) }, sun: { value: new THREE.Color(SKIES[0][2]) }, night: { value: 0 }, time: { value: 0 } };
  const sky = mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthWrite: false, depthTest: false, uniforms: tint, vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=vec4(position.xy,1.,1.); }',
    fragmentShader: `uniform vec3 top,low,sun; uniform float night,time; varying vec2 p;
      float h(vec2 q){ return fract(sin(dot(q,vec2(12.9,78.2)))*43758.5); }
      float n(vec2 q){ vec2 i=floor(q),f=fract(q); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
      void main(){ vec3 c=mix(low,top,smoothstep(-.02,.95,p.y)); vec2 s=(p-vec2(.52,.56))*vec2(1.78,1.); float d=length(s);
        c+=sun*(.30*exp(-d*3.2)); c=mix(c,sun,smoothstep(.125,.115,d));
        float cloud=smoothstep(.52,.8,n(p*vec2(3.2,7.)+vec2(time*.02,0.))*.65+n(p*vec2(8.,15.)-time*.015)*.35)*smoothstep(.02,.3,p.y); c=mix(c,mix(vec3(1.),low,.3),cloud*(.75-night*.55));
        vec2 g=floor(p*vec2(260.,146.)); c+=night*step(.9965,h(g))*smoothstep(.1,.5,p.y)*.8; gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }` })); sky.renderOrder = -10;
  const hills = mesh(mergeColored([[-60, 34, 12], [-22, 42, 9], [24, 46, 11], [64, 36, 14]].map(([x, w, h], i) => [new THREE.SphereGeometry(1, 20, 8, 0, 7, 0, Math.PI / 2).scale(w, h, 8).translate(x, -1, -104 - i % 2 * 8), i % 2 ? '#8fb9a8' : '#7dab9c']), false), new THREE.MeshLambertMaterial({ vertexColors: true, fog: true })); fog.far = 124;

  const road = Array.from({ length: SLOTS }, () => mesh(pieces[0][0]));
  const cart = mesh(models.cart), horse = mesh(models.horse, fur); horse.scale.setScalar(0.6);
  const king = new THREE.Group(), body = mesh(models.king, fur, king), flap = [mesh(models.kingWing, fur, king), mesh(models.kingWing, fur, king)]; king.visible = false; st.scene.add(king);
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), q = x.createRadialGradient(16, 16, 0, 16, 16, 16); q.addColorStop(0, '#fff'); q.addColorStop(0.35, '#ffffffcc'); q.addColorStop(1, '#fff0'); x.fillStyle = q; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })(); // a soft round light
  const flies = (() => { const n = 70, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([(Math.random() - 0.5) * 26, 0.4 + Math.random() * 6, -3 - Math.random() * 34], i * 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ map: dot, color: '#ffef8a', size: 0.2, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); m.frustumCulled = false; st.scene.add(m); return m; })();
  // Tree trunks for the bandits to hide behind, and a soft dark spot under whatever stands on the ground.
  const trunk = mergeColored([[at(new THREE.CylinderGeometry(0.62, 0.85, 6.5, 10), 0, 3.2, 0), '#8a5a3a'], [at(new THREE.IcosahedronGeometry(2.1, 1), 0, 6.8, 0), '#4ea84c'], [at(new THREE.IcosahedronGeometry(1.5, 1), 1.3, 6.1, 0.3), '#62bb55'], [at(new THREE.IcosahedronGeometry(1.5, 1), -1.3, 6.2, -0.2), '#3f9b45'], [at(new THREE.IcosahedronGeometry(0.7, 1).scale(1.4, 0.8, 1), 0.2, 0.3, 0.8), '#56b24e']], false), disc = new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2);

  const free = [], shown = new Map(); // whatever leaves is used again
  function actor(a) {
    let o = free.pop();
    if (!o) { const g = new THREE.Group(); st.scene.add(g); o = { g, main: mesh(models.kinds[0], fur, g), wings: [mesh(models.wings[0], fur, g), mesh(models.wings[0], fur, g)], heart: mesh(models.heart, glow, g), tree: mesh(trunk), dark: mesh(disc, dim) }; o.dark.renderOrder = -1; }
    const k = a[1], fly = k === DUCK || k === GOOSE; o.main.geometry = models.kinds[k]; o.main.material = k === SPOT || k === GOOSE ? glow : fur; o.wings.forEach((w, i) => { w.visible = fly; w.geometry = models.wings[k === GOOSE ? 1 : 0]; w.scale.z = i ? -1 : 1; });
    o.heart.visible = Boolean(a[2]); o.tree.visible = k === BANDIT; o.dark.visible = [RABBIT, DEER, TARGET, BANDIT].includes(k); o.g.visible = true; return o;
  }

  // ---- sights and words, as page elements over the picture
  const ui = document.createElement('div'); ui.className = 'hunt-ui'; ui.innerHTML = `<style>${STYLE}</style><div class="hunt-splat"></div><div class="hunt-boss" hidden><i></i><b>Goose King</b></div><div class="hunt-big"></div>`; canvas.after(ui);
  const [splat, bar, big] = ['.hunt-splat', '.hunt-boss', '.hunt-big'].map((q) => ui.querySelector(q));
  const sights = players.map((p) => { const el = document.createElement('div'), name = document.createElement('b'); el.className = 'hunt-sight'; el.style.setProperty('--c', p.color); el.innerHTML = '<svg viewBox="0 0 100 100" fill="none"><circle cx="50" cy="50" r="33" stroke="#fff" stroke-width="13"/><circle cx="50" cy="50" r="33" stroke="currentColor" stroke-width="8"/><path d="M50 2v26M50 72v26M2 50h26M72 50h26" stroke="#fff" stroke-width="11"/><path d="M50 4v22M50 74v22M4 50h22M74 50h22" stroke="currentColor" stroke-width="6"/><circle cx="50" cy="50" r="5" fill="#fff"/></svg>'; name.textContent = p.name; el.append(name); ui.append(el); return { el, x: 0, y: 0, was: 9 }; });
  const say = (words) => { big.textContent = words; big.classList.remove('on'); void big.offsetWidth; big.classList.add('on'); };
  const shots = players.map((q, at) => ({ ...q, at })).map((p) => { const m = mesh(models.paint, new THREE.MeshBasicMaterial({ color: p.color, fog: false })); m.visible = false; const gun = new THREE.Group(), from = (p.at - (players.length - 1) / 2) * Math.min(0.85, 3.6 / players.length); mesh(models.rifle, new THREE.MeshLambertMaterial({ vertexColors: true }), gun); mesh(models.band, new THREE.MeshLambertMaterial({ color: p.color }), gun); const flash = mesh(models.flash, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), gun); flash.visible = false; st.scene.add(gun);
    return { m, gun, flash, from, kick: 0, t: 9, to: new THREE.Vector3() }; });
  let view = { w: 1, h: 1, tan: WIDE, aspect: ASPECT }, puff = 0, last = null, shake = 0, first = true;
  function frameCamera() {
    const aspect = st.camera.aspect, tan = WIDE * Math.max(1, ASPECT / aspect); view = { w: canvas.clientWidth || innerWidth, h: canvas.clientHeight || innerHeight, tan, aspect };
    st.zoom = Math.atan(tan) * 360 / Math.PI / (aspect < 1.2 ? 1.25 : 1); st.eye.set(0, EYE, 0); st.look.set(0, EYE, -10);
  }
  const onScreen = (x, y) => [view.w * (0.5 + x * ASPECT * WIDE / (view.tan * view.aspect) / 2), view.h * (0.5 - y * WIDE / view.tan / 2)];
  /** The point in space under a sight, d metres ahead. */
  const inSpace = (x, y, d, out) => out.set(x * WIDE * ASPECT * d, EYE + y * WIDE * d, -d);
  function pop(x, y, words, color) { const el = document.createElement('div'), [a, b] = onScreen(x, y); el.className = 'hunt-pop'; el.textContent = words; el.style.cssText = `--c:${color};transform:translate(${a}px,${b}px) translate(-50%,-50%)`; ui.append(el); setTimeout(() => el.remove(), 950); }

  const C = new THREE.Color(), P = new THREE.Vector3();
  function render(f, dt) {
    const t = f.clock, go = f.go, night = f.area >= 2 ? 1 : 0; last = f; frameCamera();
    const b = bendAt(t); bend.value.set(b[0], b[1]);
    const k = first ? 1 : damp(0.9, dt), [top, low, light] = SKIES[f.area] ?? SKIES[0]; first = false;
    tint.top.value.lerp(C.set(top), k); tint.low.value.lerp(C.set(low), k); tint.sun.value.lerp(C.set(light), k); tint.night.value += (night - tint.night.value) * k; tint.time.value = t; fog.color.copy(tint.low.value);
    sun.intensity += ((night ? 1.0 : 2.1) - sun.intensity) * k; hemi.intensity += ((night ? 1.55 : 1.75) - hemi.intensity) * k; flies.material.opacity += ((night ? 0.95 : f.area === 1 ? 0.25 : 0) - flies.material.opacity) * k; flies.position.set(Math.sin(t * 0.7) * 0.6, Math.sin(t * 1.1) * 0.3, (go * SPEED * 0.5) % 6);
    // the road
    const s = go * SPEED, n0 = Math.floor(s / PIECE);
    road.forEach((m, i) => { const n = n0 + i, sec = n * PIECE / SPEED, area = sec >= 40 ? 2 : sec >= 18 ? 1 : 0; m.geometry = pieces[area][n % 2]; m.position.z = s - n * PIECE + 3; m.scale.x = n % 4 > 1 ? -1 : 1; m.material = paint; });
    hills.position.x = -b[0] * 1400;
    const trot = go * 9; cart.position.set(Math.sin(go * 3.1) * 0.012, 0.2 + Math.abs(Math.sin(trot * 0.5)) * 0.018, 0); cart.rotation.z = Math.sin(go * 2.3) * 0.006; horse.position.set(b[0] * 8, 0.46 + Math.abs(Math.sin(trot)) * 0.07 - (f.ph === 'intro' ? 0.02 : 0), -5.4); horse.rotation.set(Math.sin(trot) * 0.03, -b[0] * 7, Math.sin(trot * 0.5) * 0.03);

    // whatever pops up
    const here = new Set();
    for (const a of f.prey) {
      const id = a[0], kind = a[1]; here.add(id); let o = shown.get(id); if (!o) shown.set(id, o = actor(a));
      const when = a[9] ? a[9] : t, gone = a[9] ? clamp((t - a[9]) / 0.55, 0, 1) : 0, age = t - a[3];
      let [x, y, d] = placeOf(a, when); if (kind === SPOT) { const q = bossAt(f.boss[2] - (a[9] ? t - a[9] : 0)); x = q[0] + a[4]; y = q[1] + a[6]; d = q[2] - 1.9; }
      const g = o.g; g.position.set(x, y - gone * gone * (kind === TARGET ? 1.5 : 0.4), -d); g.rotation.set(0, 0, 0); const size = 1 - gone * gone;
      if (kind <= GOOSE) { g.rotation.y = a[5] < 0 ? Math.PI : 0; g.rotation.y += a[5] < 0 ? -0.35 : 0.35; g.rotation.y *= 1; g.rotation.z = gone * 5; }
      if (kind === DUCK || kind === GOOSE) { const w = Math.sin(age * 15) * 0.75; o.wings[0].rotation.x = -w; o.wings[1].rotation.x = w; o.wings.forEach((m, i) => m.position.set(-0.05, 0.18, i ? -0.28 : 0.28)); if (kind === GOOSE && Math.random() < dt * 24) { bendTo(P.set(x, y, -d)); st.fx.emit(1, P, { colors: ['#fff6b0', '#ffc928'], speed: 0.6, up: 0.3, size: 0.13, life: 0.6, gravity: 1 }); } }
      if (kind === RABBIT) g.rotation.z += Math.cos(age * 5 + id) * 0.25; if (kind === DEER) g.rotation.z += Math.cos(age * 2.6 + id) * 0.09;
      if (kind === TARGET) { g.rotation.x = -gone * 1.5; } if (kind === BALLOON) g.rotation.z = Math.sin(age * 1.3) * 0.08; if (kind === CONE) g.rotation.set(age * 7, 0, age * 4); if (kind === SPOT) { g.rotation.z = age * 2; }
      if (kind === BANDIT) { o.tree.position.set(a[4], 0, -d - 0.75); g.rotation.z = Math.sin(age * 9) * 0.06; }
      g.scale.setScalar(Math.max(0.01, size) * (kind === SPOT ? 1 + Math.sin(age * 8) * 0.12 : 1)); if (o.heart.visible) { o.heart.position.set(0, (kind === DEER ? 2.35 : 1.45) + Math.sin(age * 5) * 0.09, 0); o.heart.rotation.y = -g.rotation.y; }
      if (o.dark.visible) { const q = KINDS[kind].r * 1.15; o.dark.position.set(x, 0.05, -d); o.dark.scale.set(q * size, 1, q * 0.6 * size); }
    }
    for (const [id, o] of shown) if (!here.has(id)) { shown.delete(id); o.g.visible = o.tree.visible = o.dark.visible = false; free.push(o); }

    // the boss
    const [hp, max, since, ouch] = f.boss, fight = hp >= 0; king.visible = fight; if (bar.hidden === fight) bar.hidden = !fight;
    if (fight) {
      let [x, y, d] = bossAt(since); const end = f.ph === 'over'; if (end) { if (f.won === 1) { y -= Math.min(6, f.t * f.t * 3); king.rotation.z = f.t * 2.4; } else { y += f.t * 3; d += f.t * 9; } } else king.rotation.z = Math.sin(since * 1.4) * 0.07;
      king.position.set(x, y - 0.3, -d); king.scale.setScalar(1.08 + (ouch < 0.14 ? 0.05 : 0)); body.material = ouch < 0.1 ? hurt : fur; const w = Math.sin(since * 7) * 0.6; flap[0].position.set(1.1, 0.5, 0); flap[1].position.set(-1.1, 0.5, 0); flap[0].rotation.z = w; flap[1].rotation.set(0, Math.PI, w);
      bar.firstElementChild.style.width = `${Math.round(hp / Math.max(1, max) * 100)}%`;
    }

    // sights, shots and what they won
    sights.forEach((q, i) => {
      const want = f.sights[i] ?? [0, 0], u = Math.min(1, dt * 26); q.x += (want[0] - q.x) * u; q.y += (want[1] - q.y) * u; const [x, y] = onScreen(q.x, q.y); q.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      const wide = f.power[i] === 1 ? '1' : '0', out = f.hearts[i] <= 0 ? '1' : '0'; if (q.el.dataset.big !== wide) q.el.dataset.big = wide; if (q.el.dataset.out !== out) q.el.dataset.out = out;
      if (f.shot[i] < q.was) { q.el.classList.remove('shot'); void q.el.offsetWidth; q.el.classList.add('shot'); } q.was = f.shot[i];
    });
    for (const [id, who, x, y, kind, won] of f.puffs) if (id > puff) {
      puff = id; const p = players[who]; if (!p) continue; const s = shots[who], d = kind < 0 ? 26 : 12; inSpace(x, y, d, s.to); s.t = 0; s.kick = 1; s.m.visible = true;
      if (kind >= 0) { inSpace(x, y, 9, P); st.fx.emit(16, P, { colors: [p.color, p.color, '#ffffff'], speed: 2.2, up: 1.6, size: 0.17, life: 0.6, gravity: 6 }); if (won) pop(x, y, won < 0 ? `Friend! ${won}` : kind === BALLOON ? `${POWERS[f.power[who]] ?? ''} +${won}` : kind === GOOSE ? `Golden goose! +${won}` : `+${won}`, won > 0 ? p.color : '#d0204a'); }
    }
    for (const s of shots) if (s.m.visible) { s.t += dt / 0.11; s.m.visible = s.t < 1; s.m.position.set(s.from, 1.6, -2.4).lerp(s.to, Math.min(1, s.t)); }
    // every rifle follows its own sight and kicks when it fires
    shots.forEach((s, i) => { const q = sights[i]; s.kick = Math.max(0, s.kick - dt * 7); s.gun.visible = f.hearts[i] > 0; inSpace(q.x, q.y, 14, P); s.gun.position.set(s.from, 1.5 + cart.position.y - 0.2 + s.kick * 0.03, -1.62); s.gun.lookAt(P); s.gun.translateZ(-s.kick * 0.16); s.gun.rotateX(-s.kick * 0.12); s.flash.visible = s.kick > 0.72; });
    splat.style.opacity = f.splat < 2.2 ? String(Math.min(1, (2.2 - f.splat) * 1.1)) : '0'; splat.style.transform = f.splat < 2.2 ? `translateY(${f.splat * 9}vh)` : '';
    st.render(dt);
  }
  /** Bends a point the way the shader does, for sparks. */
  function bendTo(p) { const z = p.z * p.z; p.x += bend.value.x * z; p.y += bend.value.y * z; return p; }
  return {
    render, stage: st, resize: () => st.resize(),
    event(kind, text) {
      if (kind === 'area' || kind === 'boss') say(kind === 'boss' ? 'The Goose King!' : text); if (kind === 'go') say('Go!'); if (kind === 'steady') say('Wait for it…'); if (kind === 'now') say('Shoot!');
      if (kind === 'splat' || kind === 'boss') st.shake = 1.2; if (kind === 'over') { if (last?.won === 1) for (const x of [-4, 0, 4]) st.fx.emit(40, { x, y: 4, z: -9 }, { colors: ['#ffd23f', '#ff5a36', '#3bb7e0', '#8be06a', '#ffffff'], speed: 3, up: 3, size: 0.2, life: 1.8, gravity: 3 }); }
    },
    dispose() { ui.remove(); for (const list of [models.kinds, models.wings, ...pieces, [models.heart, models.king, models.kingWing, models.horse, models.cart, models.rifle, models.band, models.flash, models.paint, trunk, disc]]) for (const g of list) g.dispose(); dot.dispose(); st.dispose(); },
  };
}
