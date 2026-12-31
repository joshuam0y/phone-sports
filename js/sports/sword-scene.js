// Swordplay: a round stage in a sunny lagoon (duel, fight, melee), a castle walkway over the sea (crowd) and a dojo garden (slice).
// Draws plain frames, see docs/SPORTS.md. Angles: face 0 looks to -z and grows to the right (+x).
// dir is seen by the fighter: 0 = to the right, PI/2 = up. A slash travels towards dir; a blocking sword points towards dir.
// blade [pitch, roll]: right = sin(roll), up = cos(roll) sin(pitch), ahead = cos(roll) cos(pitch).
import { THREE, Stage, Crowd, createCharacter, pose, at, box, cyl, clamp, lerp, smooth, damp, roundedBox, rng, randomAvatar, FONT } from './baseball-kit.js';
import { TREES } from '../scene-trees.js';
import { castleRoof, city, volcano } from './sword-arenas-scene.js';
import { ARENAS } from './sword-arenas.js';
import { createFightHud, RIVAL_COLORS } from './sword-fight-hud.js';
import { createCast, merged, painted, DAY, DUSK, paintSky, withMap } from './scenery.js';

const CREAM = '#fff3da', GOLD = '#ffcf3f', CORAL = '#ff6f59', TEAL = '#1fb5a8', INK = '#26233d', WOOD = '#a9673a', SAND = '#f0d9ac', ROYAL = '#4d7fd6';
const WATER = -2.3, TAU = Math.PI * 2, V = THREE.Vector3, BLADE = 1.02, HOLD = 0.06;
const COMPUTERS = ['#ff9f43', '#8a63e8', '#23b58a', '#ff6fa5'];
const FOES = { // colour, clothes, size
  1: ['#e8553f', { skin: '#f0c08d', hair: 'none', hat: 'none', face: 'determined', costume: 'ninja' }, 1],
  2: ['#3f86e0', { skin: '#d99e6a', hair: 'none', hat: 'none', face: 'determined', costume: 'knight' }, 1.04],
  3: ['#8a4fd6', { skin: '#b97a4b', hair: 'none', hat: 'viking', hairColor: '#b3402a', beard: 'long beard', face: 'determined', shirt: '#8a44cf', pants: '#22262e', top: 'vest', shoes: 'boots', build: 'tall' }, 1.22],
  4: ['#ffb52e', { skin: '#ffdfc4', hair: 'none', hat: 'crown', hairColor: '#1d1a1a', beard: 'beard', face: 'cool', shirt: '#7b1f3a', pants: '#22262e', top: 'jacket', shoes: 'gold', extra: 'cape', build: 'tall' }, 1.6],
  5: ['#23b58a', { skin: '#e3ab78', hair: 'none', hat: 'none', face: 'determined', costume: 'bee' }, 0.88], // quick
  6: ['#ff6fa5', { skin: '#c98a58', hair: 'none', hat: 'pirate', hairColor: '#1d1a1a', beard: 'mustache', face: 'determined', shirt: '#1f3f6b', pants: '#22262e', top: 'jacket', shoes: 'boots', extra: 'cape', build: 'tall' }, 1.4], // a captain
};
// The ladder of the fight: 11 is the first.
[
  { skin: '#f0c08d', hair: 'short', hairColor: '#8a5a2b', hat: 'chef', beard: 'mustache', face: 'grin', shirt: '#f5f5ee', pants: '#2d3a55', top: 'jacket', shoes: 'black' },
  { skin: '#d99e6a', hair: 'none', hat: 'none', face: 'smile', costume: 'bee' },
  { skin: '#d99e6a', hair: 'none', hat: 'none', face: 'determined', costume: 'knight' },
  { skin: '#b97a4b', hair: 'dreads', hairColor: '#1d1a1a', hat: 'pirate', beard: 'goatee', glasses: 'eye patch', face: 'wink', shirt: '#1f9d55', pants: '#22262e', top: 'stripes', shoes: 'boots' },
  { skin: '#8d5524', hair: 'long', hairColor: '#1d1a1a', hat: 'crown', face: 'cool', shirt: '#d94f70', pants: '#22262e', top: 'jacket', shoes: 'gold', extra: 'cape', build: 'tall' },
].forEach((look, i) => { FOES[11 + i] = [RIVAL_COLORS[i], look, [1, 0.92, 1.05, 1.02, 1.12][i]]; });
const TALL = [2.14, 2.14, 2.14, 2.75, 3.35, 2, 3], LONG = [0.85, 0.85, 0.85, 1.05, 1.7, 0.75, 1.4]; // where the bar over a head is, and how long
// The day on the way to the castle: morning, sunset, night, dawn. Sky from the top down to the horizon.
const SKIES = [
  { top: '#3d8fe0', mid: '#92d0f2', low: '#fbe9cf', fog: '#f3e6d2', sky: '#f0f6ff', ground: '#d8b48c', ambient: 1.7, sun: '#ffe9bd', power: 2.4, deep: '#1c7fc0', shallow: '#4fdccf', cloud: '#ffffff' },
  { top: '#5a4fa8', mid: '#f08a6b', low: '#ffd08a', fog: '#f7bf8f', sky: '#ffe0cc', ground: '#c98a6b', ambient: 1.55, sun: '#ffb56b', power: 2.5, deep: '#3b5fa0', shallow: '#f0a58a', cloud: '#ffd2b8' },
  { top: '#0f1740', mid: '#26357a', low: '#5667b0', fog: '#46569c', sky: '#a9bcff', ground: '#6b6fa8', ambient: 1.75, sun: '#cfdcff', power: 1.7, deep: '#142a66', shallow: '#3f7fc4', cloud: '#7f8fc8' },
  { top: '#6fa0e6', mid: '#f7b6c2', low: '#ffe6b0', fog: '#fbd3c0', sky: '#fff0ee', ground: '#d8a88c', ambient: 1.7, sun: '#ffd9a0', power: 2.3, deep: '#3f79c0', shallow: '#8fdcd0', cloud: '#fff0ee' },
];
const sizeOf = (kind) => FOES[kind]?.[2] ?? 1;

// ---- places ---------------------------------------------------------------
function sea(st, { wall = 0, deep = '#1787c4', shallow = '#4fdccf', haze = '#cfeef2' } = {}) {
  const col = (c) => ({ value: new THREE.Color(c) });
  const mat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, wall: { value: wall }, deep: col(deep), shallow: col(shallow), haze: col(haze) },
    vertexShader: 'varying vec2 p; void main(){ vec4 w=modelMatrix*vec4(position,1.); p=w.xz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float t,wall; uniform vec3 deep,shallow,haze; varying vec2 p;
      vec2 h2(vec2 q){ return fract(sin(vec2(dot(q,vec2(127.1,311.7)),dot(q,vec2(269.5,183.3))))*43758.5453); }
      float cells(vec2 q){ vec2 i=floor(q),f=fract(q); float a=8.,b=8.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),o=h2(i+g); o=.5+.42*sin(t*.9+6.28*o); float d=length(g+o-f); if(d<a){b=a;a=d;}else if(d<b)b=d; } return b-a; }
      void main(){
        float far=length(p-cameraPosition.xz), r=wall>0.?abs(p.x)-wall:length(p)-3.4;
        float wob=sin(p.x*1.7+t)*.12+sin(p.y*2.1-t*1.3)*.12;
        vec3 c=mix(shallow,deep,smoothstep(2.,34.,r+wob*4.));
        c=mix(c,deep,.18*(sin(p.x*.21+p.y*.13+t*.3)*.5+.5));
        float near=1.-smoothstep(14.,60.,far);
        if(near>0.) c+=vec3(.42,.5,.46)*(1.-smoothstep(.02,.11,cells(p*.62+vec2(t*.05,wob*.4))))*near*.55;
        c=mix(c,c*.62,(1.-smoothstep(1.2,3.6,wall>0.?r:length(p-vec2(1.6,-1.2))-1.8))*.55);
        float ring=abs(fract(r*.8-t*.22)-.5)*2.; c=mix(c,vec3(1.),smoothstep(.72,.9,ring+wob)*(1.-smoothstep(.1,2.2,r))*step(-.1,r)*.75);
        c=mix(c,haze,smoothstep(35.,190.,far)); gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }` });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(700, 700).rotateX(-Math.PI / 2), mat); m.position.y = WATER; m.renderOrder = 5; st.scene.add(m);
  const move = (dt, z = 0) => { mat.uniforms.t.value = (mat.uniforms.t.value + dt) % 1000; m.position.z = z; }; move.colors = mat.uniforms; return move;
}
function trees(st, kind, list, parent = st.scene) {
  const m = new THREE.InstancedMesh(TREES[kind](), st.paint, list.length), o = new THREE.Object3D();
  list.forEach(([x, y, z, s], i) => { o.position.set(x, y, z); o.rotation.y = i * 2.4; o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.frustumCulled = false; parent.add(m); return m;
}
function clouds(st, y0 = 26, seed = 4, parent = st.scene) {
  const g = new THREE.Group(), r = rng(seed), puffs = [];
  for (let i = 0; i < 13; i++) { const a = i / 13 * TAU, d = 150 + r() * 30, y = y0 + r() * 26; for (let k = 0; k < 5; k++) puffs.push([at(new THREE.SphereGeometry(5 + r() * 5 - Math.abs(k - 2), 12, 8).scale(1.5, 0.8, 1.2), (k - 2) * 7, y + r() * 3, d).rotateY(a), k % 2 ? '#ffffff' : '#f2fbff']); }
  st.solid(puffs, { cast: false, receive: false, flat: false, parent: g, material: new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }) }); parent.add(g); return g;
}
function isles(st, parent = st.scene, min = 42) {
  const land = [], palms = [], round = [], r = rng(21);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * TAU + 0.35, d = min + r() * 38, x = Math.sin(a) * d, z = Math.cos(a) * d, q = 6 + r() * 7;
    land.push([at(new THREE.SphereGeometry(1, 20, 8).scale(q * 1.2, 1.5, q), x, WATER, z), '#f7e3b2'], [at(new THREE.SphereGeometry(1, 20, 10).scale(q * 0.95, 3 + r() * 3, q * 0.75), x, WATER, z), '#7ccb62']);
    if (i % 2) for (let k = 0; k < 3; k++) land.push([at(new THREE.DodecahedronGeometry(2 + r() * 3.4, 0).scale(1, 1.7, 1), x + r() * 6 - 3, WATER + 2 + r() * 2, z + r() * 5 - 2), ['#d9a27a', '#c98d6b', '#e6b48c'][k]]);
    for (let k = 0; k < 6; k++) { const b = r() * TAU, e = q * (0.35 + r() * 0.6); (k % 3 ? palms : round).push([x + Math.cos(b) * e, WATER + 1.3, z + Math.sin(b) * e * 0.8, 5 + r() * 3.5]); }
  }
  st.solid(land, { cast: false, receive: false, flat: false, parent }); trees(st, 'palm', palms, parent); trees(st, 'round', round, parent);
}
function balloons(st) {
  const list = [['#ff6f59', CREAM, -26, 15, -58], ['#ffcf3f', '#8a63e8', 30, 21, -74], ['#1fb5a8', '#ffffff', 6, 29, -110], ['#ff8fb8', '#ffffff', -54, 24, 40]].map(([a, b, x, y, z]) => {
    const parts = []; for (let i = 0; i < 12; i++) parts.push([new THREE.SphereGeometry(3.6, 3, 16, i / 12 * TAU, TAU / 12).scale(1, 1.15, 1), i % 2 ? a : b]);
    parts.push([at(new THREE.CylinderGeometry(1.5, 0.7, 1.3, 14), 0, -4, 0), a], [box(1.2, 0.9, 1.2, 0, -6, 0), WOOD]); for (const s of [-1, 1]) for (const q of [-1, 1]) parts.push([box(0.05, 1.7, 0.05, s * 0.55, -5, q * 0.55), WOOD]);
    const m = st.solid(parts, { cast: false, receive: false, flat: false }); m.position.set(x, y, z); return [m, y];
  });
  return (t) => list.forEach(([m, y], i) => { m.position.y = y + Math.sin(t * 0.4 + i * 2) * 0.8; m.rotation.y = t * 0.05 + i; });
}

function lagoon(st) {
  const undo = paintSky(st, DUSK); st.scene.fog = new THREE.Fog('#ffb3ae', 60, 230);
  st.light({ sky: 0xeaf8ff, ground: 0xd9b98a, ambient: 1.75, sun: 0xfff0cc, power: 2.3, from: [-7, 15, 8], area: 7.5, map: 2048 });
  const water = sea(st), sky = clouds(st), fly = balloons(st); isles(st);
  const floor = painted(1024, 1024, (g, w) => {
    const c = w / 2, u = c / 5.15, disc = (q, color) => { g.fillStyle = color; g.beginPath(); g.arc(c, c, q * u, 0, 7); g.fill(); }, r = rng(5);
    const band = (a, b, n, colors) => { for (let i = 0; i < n; i++) { g.fillStyle = colors[i % colors.length]; g.beginPath(); g.arc(c, c, b * u, i / n * TAU, (i + 1) / n * TAU); g.arc(c, c, a * u, (i + 1) / n * TAU, i / n * TAU, true); g.fill(); g.strokeStyle = '#a9834f55'; g.lineWidth = 3; g.stroke(); } };
    disc(5.2, SAND); band(4.55, 5.2, 48, [CORAL, CREAM]); disc(4.55, GOLD); disc(4.45, SAND);
    band(3.5, 4.45, 26, ['#f3dfb6', '#ecd3a4', '#f6e6c4']); band(2.5, 3.5, 18, ['#ecd3a4', '#f6e6c4', '#f3dfb6']); disc(2.5, TEAL); disc(2.4, '#f8ebcd');
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, q = i % 2 ? 1.85 : 2.25; g.fillStyle = i % 2 ? TEAL : CORAL; g.beginPath(); for (const [b, e] of [[-0.15, 1.02], [0, q], [0.15, 1.02]]) g.lineTo(c + Math.cos(a + b) * e * u, c + Math.sin(a + b) * e * u); g.fill(); }
    disc(1.02, GOLD); disc(0.86, '#ffe48a');
    for (let i = 0; i < 1500; i++) { g.fillStyle = r() < 0.5 ? '#ffffff20' : '#8a5a2014'; g.fillRect(r() * w, r() * w, 3 + r() * 5, 2); }
  });
  const top = new THREE.Mesh(new THREE.CircleGeometry(5.15, 72).rotateX(-Math.PI / 2), withMap(new THREE.MeshLambertMaterial(), floor)); top.receiveShadow = true; st.scene.add(top);
  const parts = [[at(new THREE.CylinderGeometry(5.15, 5.05, 0.34, 72, 1, true), 0, -0.17, 0), '#f7e4bb'], [at(new THREE.CylinderGeometry(4.95, 4.3, 0.5, 48), 0, -0.6, 0), '#e2bd86'], [at(new THREE.CylinderGeometry(4.1, 3.3, 1.7, 14), 0, -1.65, 0), '#c99a6c']];
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; parts.push([at(roundedBox(0.34, 0.3, 0.14, 0.06), 0, -0.18, 5.12).rotateY(a), i % 2 ? TEAL : CORAL]); }
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.2; parts.push([at(new THREE.DodecahedronGeometry(0.75 + (i % 3) * 0.25, 0), Math.sin(a) * 3.6, WATER + 0.1, Math.cos(a) * 3.6), i % 2 ? '#b98a63' : '#d3a67a']); }
  // spectators in boats, and masts with streamers standing in the water
  const seats = [], r = rng(3), hull = ['#ff6f59', '#ffcf3f', '#1fb5a8', '#5b8def', '#ff8fb8', '#ffffff'];
  for (let i = 0; i < 15; i++) {
    const a = i / 15 * TAU + 0.12, d = 11.5 + (i % 3) * 2.6, tilt = a + Math.PI / 2 + (r() - 0.5) * 0.5, put = (g) => g.rotateY(tilt).translate(Math.sin(a) * d, WATER, Math.cos(a) * d), c = hull[i % 6];
    parts.push([put(at(new THREE.CylinderGeometry(0.95, 0.6, 0.75, 18, 1).scale(1, 1, 2.35), 0, 0.2, 0)), c], [put(at(new THREE.CylinderGeometry(0.98, 0.98, 0.1, 18).scale(1, 1, 2.35), 0, 0.56, 0)), CREAM], [put(at(new THREE.CylinderGeometry(0.8, 0.8, 0.04, 18).scale(1, 1, 2.3), 0, 0.62, 0)), WOOD]);
    for (const k of [-1.35, -0.45, 0.45, 1.35]) if (r() < 0.88) seats.push([Math.sin(a) * d + Math.sin(tilt) * k, WATER + 0.55, Math.cos(a) * d + Math.cos(tilt) * k, a + Math.PI]);
  }
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU + 0.39, x = Math.sin(a) * 8.6, z = Math.cos(a) * 8.6; parts.push([cyl(0.09, 0.13, 6, x, WATER + 2.6, z, 10), CREAM], [at(new THREE.SphereGeometry(0.2, 12, 9), x, WATER + 5.7, z), GOLD]);
    for (let k = 0; k < 8; k++) { const u = (k + 0.5) / 8, b = a + TAU / 8 * u, y = WATER + 5.4 - Math.sin(u * Math.PI) * 0.8, g = new THREE.CircleGeometry(0.34, 3).rotateZ(-Math.PI / 2).scale(0.8, 1, 1).rotateY(b + Math.PI).translate(Math.sin(b) * 8.2, y, Math.cos(b) * 8.2), back = g.clone(), c = hull[(k + i) % 5]; back.index.array.reverse(); parts.push([g, c], [back, c]); }
  }
  // lighthouse
  const [lx, lz] = [17, -46]; for (let k = 0; k < 6; k++) parts.push([cyl(2 - k * 0.17, 2.17 - k * 0.17, 2.4, lx, WATER + 2.6 + k * 2.4, lz, 18), k % 2 ? CREAM : CORAL]);
  parts.push([cyl(1.5, 1.5, 0.3, lx, WATER + 15.8, lz, 18), INK], [cyl(0.8, 0.8, 1.5, lx, WATER + 16.6, lz, 14), '#ffe98f'], [at(new THREE.ConeGeometry(1.4, 1.5, 18), lx, WATER + 18, lz), CORAL], [at(new THREE.DodecahedronGeometry(4, 0).scale(1.4, 0.6, 1.2), lx, WATER, lz), '#c98d6b']);
  st.solid(parts, { cast: false }); const crowd = new Crowd(st, seats, 8);
  return { crowd, undo, update(dt) { water(dt); sky.rotation.y += dt * 0.004; fly(st.time); st.shadowAt(0, 0); crowd.update(dt); } };
}

const STEP = 16; // the walkway repeats every 16 m, so it never ends
function castle(st) {
  const undo = paintSky(st, DAY), heaven = st.scene.background; st.scene.fog = new THREE.Fog('#ffe0e0', 45, 170);
  st.light({ sky: 0xf0f6ff, ground: 0xd8b48c, ambient: 1.7, sun: 0xffe9bd, power: 2.4, from: [-9, 15, 6], area: 10, map: 2048 });
  const water = sea(st, { wall: 3.6, haze: '#f3e6d2', deep: '#1c7fc0' }), far = new THREE.Group(), road = new THREE.Group(); st.scene.add(far, road);
  const sky = clouds(st, 26, 9, far); isles(st, far, 52);
  const stone = painted(512, 1024, (g, w, h) => { // one picture for each section, so a jump of one section is not seen
    const r = rng(12), n = 18; g.fillStyle = '#c9ad84'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < n; y++) for (let x = -1; x < 7; x++) { g.fillStyle = ['#e9d3aa', '#e1c899', '#f0dcb8', '#dcc293'][Math.floor(r() * 4)]; g.beginPath(); g.roundRect((x + (y % 2) / 2) * w / 6 + 3, y * h / n + 2, w / 6 - 6, h / n - 4, 8); g.fill(); }
    g.fillStyle = GOLD; g.fillRect(w * 0.3, 0, w * 0.4, h); g.fillStyle = '#c9403f'; g.fillRect(w * 0.317, 0, w * 0.366, h); g.fillStyle = '#dc5a50'; for (let i = 0; i < 8; i++) { const y = (i + 0.5) * h / 8; g.beginPath(); for (const [a, b] of [[0, -30], [44, 0], [0, 30], [-44, 0]]) g.lineTo(w / 2 + a, y + b); g.fill(); }
  });
  stone.wrapT = THREE.RepeatWrapping; stone.repeat.set(1, 7);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(6.1, 7 * STEP).rotateX(-Math.PI / 2), withMap(new THREE.MeshLambertMaterial(), stone)); floor.position.z = -2 * STEP; floor.receiveShadow = true; road.add(floor);
  const parts = [], one = (z) => {
    for (const s of [-1, 1]) {
      parts.push([box(0.5, 0.55, STEP, s * 3.28, 0.2, z), '#e6cb9c'], [box(0.62, 0.12, STEP, s * 3.28, 0.5, z), '#f6e3bf'], [box(0.5, 0.5, STEP, s * 3.2, -0.3, z), '#d6b482']);
      for (let i = 0; i < 8; i++) parts.push([box(0.52, 0.42, 1.05, s * 3.28, 0.74, z - STEP / 2 + 1 + i * 2), i % 2 ? '#efd6a8' : '#e6cb9c'], [box(0.6, 0.09, 1.13, s * 3.28, 0.98, z - STEP / 2 + 1 + i * 2), '#f9e9ca']);
      for (let i = 0; i < 2; i++) { const q = z - 4 + i * 8; parts.push([box(0.9, 2.6, 2.6, s * 2.95, WATER + 0.7, q + 4), '#cfa977'], [at(new THREE.TorusGeometry(2.7, 0.35, 6, 14, Math.PI).rotateY(Math.PI / 2), s * 3.2, WATER - 0.7, q), '#f0dab0']); }
      const tx = s * 5.1, tz = z + (s > 0 ? 4 : -4), c = s > 0 ? CORAL : ROYAL; // towers stand next to the walkway
      parts.push([cyl(1.45, 1.7, 7.4, tx, 0.9, tz, 14), '#ead0a0'], [cyl(1.75, 1.45, 0.6, tx, 4.75, tz, 14), '#f6e3bf'], [cyl(1.75, 1.75, 0.5, tx, 5.2, tz, 14), '#e6cb9c'], [at(new THREE.ConeGeometry(2.05, 3, 14), tx, 6.95, tz), c], [cyl(0.05, 0.05, 1.2, tx, 8.8, tz, 6), CREAM], [at(new THREE.SphereGeometry(0.15, 9, 7), tx, 9.4, tz), GOLD]);
      for (const a of [-0.9, 0.9]) parts.push([box(0.12, 0.8, 0.42, tx - s * 1.45, 2.9, tz + a * 0.6), '#5a4766'], [at(new THREE.CylinderGeometry(0.21, 0.21, 0.12, 12).rotateZ(Math.PI / 2), tx - s * 1.45, 3.3, tz + a * 0.6), '#5a4766']);
      const bz = z + (s > 0 ? -4 : 4); // banner
      parts.push([cyl(0.09, 0.12, 3.6, s * 3.65, 1.6, bz, 8), WOOD], [box(1.1, 0.1, 0.1, s * 3.3, 3.3, bz), WOOD], [box(0.86, 1.5, 0.05, s * 3.2, 2.5, bz), c], [box(0.86, 0.14, 0.07, s * 3.2, 1.85, bz), GOLD], [at(new THREE.OctahedronGeometry(0.24).scale(1, 1.3, 0.25), s * 3.2, 2.6, bz), CREAM], [at(new THREE.SphereGeometry(0.12, 9, 7), s * 3.65, 3.45, bz), GOLD]);
    }
    parts.push([box(6, 0.8, 1.6, 0, -0.5, z), '#c39a68'], [box(5.4, 2.4, 2.4, 0, WATER + 0.6, z + 8), '#b88f5f']);
  };
  for (let i = -5; i < 2; i++) one(i * STEP); st.solid(parts, { parent: road, cast: false });
  // the keep on the horizon stays ahead of everybody
  const keep = [[at(new THREE.SphereGeometry(1, 24, 10).scale(34, 9, 20), 0, WATER, -12), '#86c66a'], [box(26, 12, 8, 0, 6, 0), '#e6cb9c'], [box(27, 1, 9, 0, 12, 0), '#f6e3bf'], [box(5, 7, 1, 0, 4, 4), '#7a4b39'], [at(new THREE.CylinderGeometry(2.5, 2.5, 1, 20).rotateX(Math.PI / 2), 0, 7.4, 4), '#7a4b39']];
  for (let i = -6; i <= 6; i++) keep.push([box(1.1, 1.3, 1.1, i * 2.1, 13, 3.8), '#efd6a8']);
  for (const [x, h, q, c, z] of [[-13, 19, 3, CORAL, 0], [13, 19, 3, CORAL, 0], [-6, 25, 2.6, ROYAL, -4], [6, 23, 2.6, ROYAL, -4], [0, 32, 3.4, CORAL, -5]]) keep.push([cyl(q, q * 1.12, h, x, h / 2, z, 16), '#edd4a6'], [cyl(q * 1.2, q, 1, x, h, z, 16), '#f6e3bf'], [at(new THREE.ConeGeometry(q * 1.4, q * 2.3, 16), x, h + q * 1.5, z), c], [box(0.15, 3, 0.15, x, h + q * 2.9, z), CREAM], [box(1.9, 1.1, 0.1, x + 1, h + q * 3.1, z), GOLD]);
  const home = st.solid(keep, { cast: false, receive: false, parent: far }); home.position.z = -92;
  const now = {}, aim = SKIES.map((q) => Object.fromEntries(Object.entries(q).map(([k, v]) => [k, typeof v === 'string' ? new THREE.Color(v) : v]))); for (const k in aim[0]) now[k] = aim[0][k].clone?.() ?? aim[0][k];
  let at0 = 0, fresh = true;
  function day(which, dt) { // the light glides from one time of day to the next
    const to = aim[which] ?? aim[0]; if (which !== at0) { at0 = which; fresh = true; } if (!fresh) return;
    let off = 0; const k = damp(1.1, dt); for (const q in to) { if (to[q].isColor) { const c = now[q]; off += Math.abs(to[q].r - c.r) + Math.abs(to[q].g - c.g) + Math.abs(to[q].b - c.b); c.lerp(to[q], k); } else now[q] = lerp(now[q], to[q], k); }
    if (off < 0.01) fresh = false;
    const c = heaven.image, g = c.getContext('2d'), n = g.createLinearGradient(0, 0, 0, c.height); for (const [y, q] of [[0, now.top], [0.4, now.mid], [0.6, now.low], [1, now.low]]) n.addColorStop(y, q.getStyle()); g.fillStyle = n; g.fillRect(0, 0, c.width, c.height); heaven.needsUpdate = true;
    st.scene.fog.color.copy(now.fog); st.hemi.color.copy(now.sky); st.hemi.groundColor.copy(now.ground); st.hemi.intensity = now.ambient; st.sun.color.copy(now.sun); st.sun.intensity = now.power;
    water.colors.deep.value.copy(now.deep); water.colors.shallow.value.copy(now.shallow); water.colors.haze.value.copy(now.fog); sky.children.forEach((m) => m.material?.color?.copy(now.cloud));
  }
  return { crowd: null, undo, update(dt, z = 0, f = {}) {
    day(f.sky ?? 0, dt); home.position.z = lerp(home.position.z, -92 + 44 * clamp(((f.wave ?? 1) - 1) / Math.max(1, (f.waves ?? 1) - 1), 0, 1), damp(0.9, dt)); // the castle comes closer with every stage
    water(dt, z); far.position.z = z; road.position.z = Math.round(z / STEP) * STEP; sky.rotation.y += dt * 0.004; st.shadowAt(0, z - 3);
  } };
}

function garden(st) {
  const undo = paintSky(st, DAY); st.scene.fog = new THREE.Fog('#ffe0e0', 26, 110);
  st.light({ sky: 0xfff4ec, ground: 0xb5a47a, ambient: 1.75, sun: 0xffe2b4, power: 2.3, from: [-8, 12, 5], area: 9, map: 2048 });
  const sky = clouds(st, 22, 6), parts = [], r = rng(31), RED = '#a14a35', SLATE = '#4c566e', PLASTER = '#fbf0de';
  const lawn = painted(1024, 1024, (g, w) => { // 24 m wide: moss and raked gravel
    const u = w / 24, X = (x) => (x + 12) * u, Z = (z) => (z + 21) * u; g.fillStyle = '#8fbf62'; g.fillRect(0, 0, w, w); for (let i = 0; i < 2600; i++) { g.fillStyle = r() < 0.5 ? '#a5cf7550' : '#6fa04a40'; g.fillRect(r() * w, r() * w, 5, 9); }
    const bed = () => { g.beginPath(); g.ellipse(X(0.2), Z(-7), 6.4 * u, 4.6 * u, 0, 0, 7); }; g.fillStyle = '#efe4cd'; bed(); g.fill(); g.save(); g.clip(); g.strokeStyle = '#d3c4a4'; g.lineWidth = 4; for (let y = -12; y < -1; y += 0.3) { g.beginPath(); g.moveTo(X(-7), Z(y)); g.lineTo(X(7), Z(y)); g.stroke(); }
    for (const [x, z, q] of [[-3.4, -7.6, 1.9], [3.7, -5.9, 1.6]]) for (let k = 6; k >= 1; k--) { g.fillStyle = k % 2 ? '#efe4cd' : '#d8c9a9'; g.beginPath(); g.arc(X(x), Z(z), q * k / 6 * u, 0, 7); g.fill(); } g.restore();
    g.strokeStyle = '#7da352'; g.lineWidth = 9; bed(); g.stroke();
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(24, 24).rotateX(-Math.PI / 2), withMap(new THREE.MeshLambertMaterial(), lawn)); ground.position.set(0, -0.6, -9); ground.receiveShadow = true; st.scene.add(ground);
  parts.push([box(200, 0.2, 200, 0, -0.75, -40), '#83b558']);
  const deck = painted(1024, 512, (g, w, h) => { for (let i = 0; i < 12; i++) { const y = i * h / 12, q = h / 12; g.fillStyle = ['#c98d55', '#d49a60', '#c4854e', '#d9a269'][i * 7 % 4]; g.fillRect(0, y, w, q); g.fillStyle = '#7d4c2a'; g.fillRect(0, y, w, 3); g.fillRect((i * 0.37 % 1) * w, y, 3, q); g.strokeStyle = '#a86c3c50'; g.lineWidth = 2; for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(0, y + k * q / 4); g.bezierCurveTo(w * 0.3, y + q * (k * 0.3 - 0.2), w * 0.6, y + q * (0.2 + k * 0.2), w, y + k * q / 4); g.stroke(); } } });
  const wood = new THREE.Mesh(new THREE.PlaneGeometry(11, 7).rotateX(-Math.PI / 2), withMap(new THREE.MeshLambertMaterial(), deck)); wood.position.z = 1.9; wood.receiveShadow = true; st.scene.add(wood);
  parts.push([box(11.2, 0.22, 7.2, 0, -0.12, 1.9), '#8f5832'], [box(9, 0.25, 0.8, 0, -0.42, -2), '#b27745']);
  for (const x of [-5, 5]) { for (const z of [-1.2, 4.6]) parts.push([at(roundedBox(0.26, 4.4, 0.26, 0.04), x, 2.1, z), RED], [box(0.5, 0.25, 0.5, x, 0.08, z), '#6d6a72']); parts.push([box(0.22, 0.26, 6.4, x, 4.1, 1.7), RED]); }
  parts.push([box(11.6, 0.3, 0.26, 0, 4.2, -1.2), RED], [box(11.2, 0.12, 0.2, 0, 3.75, -1.2), '#8a3b2b'], [box(12.8, 0.18, 1.7, 0, 4.55, -1.5), SLATE], [box(13, 0.14, 0.16, 0, 4.45, -2.3), '#39425a']); for (let i = 0; i < 22; i++) parts.push([at(new THREE.CylinderGeometry(0.09, 0.09, 1.7, 7).rotateX(Math.PI / 2), -6.1 + i * 0.58, 4.66, -1.5), '#5b6684']);
  const lamps = []; for (const x of [-3.7, -2.4, 2.4, 3.7]) { parts.push([box(0.02, 0.35, 0.02, x, 3.6, -1.2), INK], [cyl(0.12, 0.12, 0.05, x, 3.42, -1.2, 12), INK], [cyl(0.12, 0.12, 0.05, x, 2.92, -1.2, 12), INK]); lamps.push([at(new THREE.SphereGeometry(0.27, 14, 10).scale(1, 0.95, 1), x, 3.17, -1.2), Math.abs(x) > 3 ? '#ff9d7a' : '#ffe3a1']); }
  st.solid(lamps, { cast: false, receive: false, material: new THREE.MeshBasicMaterial({ vertexColors: true }) });
  // stones, lanterns, a red bridge, the wall with a round gate
  for (const [x, z, q, y] of [[-3.4, -7.6, 0.75, 1.5], [-2.7, -7.1, 0.45, 0.8], [3.7, -5.9, 0.6, 1.1], [4.2, -6.3, 0.42, 1.7]]) parts.push([at(new THREE.DodecahedronGeometry(q, 0).scale(1, y, 0.9), x, -0.45, z), y > 1.2 ? '#8d929c' : '#a3a7ae']);
  for (const [x, z] of [[-5.9, -4.4], [6.2, -8.6]]) parts.push([box(0.6, 0.2, 0.6, x, -0.5, z), '#9a9da5'], [cyl(0.13, 0.17, 0.9, x, 0, z, 8), '#adb1b8'], [box(0.52, 0.1, 0.52, x, 0.48, z), '#9a9da5'], [box(0.36, 0.32, 0.36, x, 0.68, z), '#ffe8a8'], [at(new THREE.ConeGeometry(0.52, 0.32, 4).rotateY(Math.PI / 4), x, 1, z), '#8b8f98']);
  for (let i = -5; i <= 5; i++) { const x = 6.4 + i * 0.38, y = -0.35 + Math.cos(i / 5 * 1.5) * 0.85; parts.push([box(0.4, 0.12, 1.5, x, y, -12), '#c9483a']); if (i % 2) for (const s of [-1, 1]) parts.push([box(0.1, 0.7, 0.1, x, y + 0.35, -12 + s * 0.7), '#d85a45']); }
  for (const s of [-1, 1]) parts.push([box(14, 3, 0.4, s * 9.2, 0.8, -17), PLASTER], [box(14.2, 0.3, 0.9, s * 9.2, 2.4, -17), SLATE], [box(14, 0.5, 0.5, s * 9.2, -0.5, -17), '#8d929c'], [box(0.4, 3, 18, s * 13.5, 0.8, -8), PLASTER], [box(0.9, 0.3, 18, s * 13.5, 2.4, -8), SLATE], [box(0.4, 4.2, 0.5, s * 2.5, 1.4, -17), RED]);
  parts.push([at(new THREE.TorusGeometry(2.05, 0.3, 10, 40), 0, 1.3, -17), '#c9483a'], [box(5.4, 0.35, 1.2, 0, 3.7, -17), SLATE]);
  for (let i = 0; i < 34; i++) { const s = i % 2 ? 1 : -1, x = s * (8 + r() * 4.6), z = -5.5 - r() * 9 + (s > 0 ? 3 : 0), h = 4 + r() * 3; if (s > 0 && z < -9) continue; parts.push([cyl(0.07, 0.08, h, x, h / 2 - 0.6, z, 6), i % 3 ? '#6fae4c' : '#8bc35a']); for (let k = 0; k < 4; k++) parts.push([at(new THREE.OctahedronGeometry(0.5).scale(1.2, 0.16, 0.4), 0.4, h - 0.8 - k * 0.55, 0).rotateY(k * 2 + i).translate(x, 0, z), k % 2 ? '#7cbf53' : '#5fa344']); }
  for (const [x, z, q] of [[-7, -12.5, 1.5], [8.6, -4.3, 1.15], [-9.4, -3.2, 1.25], [4.6, -20, 1.7], [-5.6, -21, 1.8]]) { // blossom trees
    parts.push([at(new THREE.CylinderGeometry(0.13 * q, 0.24 * q, 2 * q, 8).rotateZ(0.12), x, q - 0.7, z), '#6e4632'], [at(new THREE.CylinderGeometry(0.07 * q, 0.12 * q, 1.3 * q, 7).rotateZ(-0.7), x + 0.4 * q, 1.7 * q - 0.5, z), '#6e4632']);
    for (let k = 0; k < 9; k++) { const a = k * 2.4, e = k ? 0.95 : 0; parts.push([at(new THREE.IcosahedronGeometry((0.62 + r() * 0.3) * q, 1), x + Math.cos(a) * e * q, (2.35 + (k % 3) * 0.32) * q - 0.5, z + Math.sin(a) * e * q * 0.8), ['#ffb3cc', '#ff9dbd', '#ffc9da'][k % 3]]); } }
  for (let i = 0; i < 14; i++) { const x = (i % 2 ? 1 : -1) * (5.9 + r() * 1.6), z = -2.7 - r() * 10; parts.push([at(new THREE.IcosahedronGeometry(0.45 + r() * 0.35, 1).scale(1.2, 0.8, 1), x, -0.4, z), i % 3 ? '#5f9f48' : '#79b553']); }
  st.solid(parts); const hills = [];
  for (const [x, z, q, h, c] of [[-34, -70, 26, 17, '#9cc3a8'], [30, -76, 30, 21, '#8fb9ab'], [64, -62, 24, 13, '#a4c8a2'], [-66, -60, 24, 14, '#a9cca8']]) hills.push([at(new THREE.SphereGeometry(1, 24, 12).scale(q, h, q * 0.5), x, -1, z), c]);
  hills.push([at(new THREE.CylinderGeometry(3.4, 26, 26, 24), 0, 12, -84), '#93a9cf'], [at(new THREE.CylinderGeometry(3.3, 8.9, 6.3, 24), 0, 22.2, -84), '#ffffff']);
  st.solid(hills, { cast: false, receive: false, flat: false }); let wind = 0;
  return { crowd: null, undo, update(dt) { sky.rotation.y += dt * 0.004; st.shadowAt(0, -2.5); wind -= dt; if (wind < 0) { wind = 0.35; st.fx.emit(1, { x: Math.random() * 10 - 5, y: -0.5, z: -5 - Math.random() * 5 }, { colors: ['#ffb3cc', '#ffd3e0'], speed: 0.8, up: 5.5, size: 0.1, life: 4, gravity: 2.4, drag: 1.1, flat: 0.25 }); } } };
}

// ---- fighters ---------------------------------------------------------------
/** A toy sword along +y, held at the origin; the edges are at +x and -x. */
function swordGeometry(color, big = 1) {
  const c = new THREE.Color(color), light = c.clone().lerp(new THREE.Color('#ffffff'), 0.6), L = BLADE;
  return merged([[at(roundedBox(0.16 * big, L - 0.12, 0.07, 0.03, 2), 0, 0.14 + (L - 0.12) / 2, 0), c], [at(roundedBox(0.06 * big, L - 0.24, 0.085, 0.02, 2), 0, 0.16 + (L - 0.24) / 2, 0), light], [at(roundedBox(0.38 * big, 0.08, 0.12, 0.035, 2), 0, 0.1, 0), GOLD], [at(new THREE.CylinderGeometry(0.032, 0.036, 0.22, 10), 0, -0.02, 0), INK], [at(new THREE.SphereGeometry(0.055, 12, 9), 0, -0.15, 0), GOLD]]);
}
/** A sash, and a headband when there is no hat, in the player's colour: [geometry, 0 = on the trunk or 1 = on the head]. */
function ribbons(c) {
  const w = c.wide || 1, sash = (wide, deep, color) => [at(roundedBox(wide, 0.76, deep, 0.02, 2), 0, 0.34, 0, 0, 0, 0.72), color], list = [[merged([sash(0.19, 0.4 * w, '#fff8e8'), sash(0.13, 0.4 * w + 0.03, c.color)]), 0]];
  if (c.avatar.hat === 'none' && c.avatar.costume === 'none') list.push([merged([[at(roundedBox(0.63, 0.1, 0.61, 0.04, 2), 0, 0.36, -0.015), c.color], [at(roundedBox(0.09, 0.26, 0.03, 0.012, 2), -0.05, 0.26, -0.34, 0.35, 0, 0.3), c.color], [at(roundedBox(0.09, 0.22, 0.03, 0.012, 2), 0.06, 0.28, -0.34, 0.35, 0, -0.35), c.color], [at(roundedBox(0.12, 0.11, 0.06, 0.02, 2), 0, 0.36, -0.33), '#fff8e8']]), 1]);
  return list;
}
/** Armour for the fight, over everybody's own clothes: [geometry, number of the part it sits on]. Hats and costumes stay in sight. */
function armour(c) {
  const w = c.wide || 1, own = c.color, STEEL = '#c3ccd8', DARK = '#8c98a8', dressed = c.avatar.costume !== 'none', k = dressed ? 1.13 : 1, list = [];
  list.push([merged([
    [at(roundedBox(0.62 * w * k, 0.44, 0.43 * w * k, 0.09, 2), 0, 0.43, 0), STEEL], [at(roundedBox(0.2, 0.36, 0.05, 0.02, 2), 0, 0.42, 0.215 * w * k), own], [at(roundedBox(0.64 * w * k, 0.07, 0.45 * w * k, 0.03, 2), 0, 0.21, 0), GOLD],
    [at(roundedBox(0.58 * w * k, 0.14, 0.41 * w * k, 0.05, 2), 0, 0.1, 0), DARK], [at(new THREE.OctahedronGeometry(0.075).scale(1, 1.2, 0.5), 0, 0.46, 0.245 * w * k), GOLD],
  ]), 0]);
  for (const i of [4, 7]) list.push([merged([[at(new THREE.SphereGeometry(0.175, 14, 10).scale(1, 0.85, 1), 0, -0.13, 0), STEEL], [at(new THREE.CylinderGeometry(0.165, 0.175, 0.05, 14), 0, -0.03, 0), own]]), i]); // shoulders
  for (const i of [5, 8]) list.push([merged([[at(new THREE.CylinderGeometry(0.115, 0.135, 0.2, 12), 0, 0.03, 0), STEEL], [at(new THREE.CylinderGeometry(0.14, 0.14, 0.04, 12), 0, -0.07, 0), GOLD]]), i]); // forearms
  for (const i of [2, 3]) list.push([merged([[at(roundedBox(0.27 * k, 0.26, 0.29 * k, 0.05, 2), 0, -0.46, 0.01), STEEL], [at(new THREE.SphereGeometry(0.085, 12, 8).scale(1, 1, 0.6), 0, -0.33, 0.14 * k), GOLD]]), i]); // shins and knees
  if (c.avatar.hat === 'none' && !dressed) list.push([merged([[at(roundedBox(0.65, 0.12, 0.63, 0.04, 2), 0, 0.385, -0.015), STEEL], [at(roundedBox(0.67, 0.035, 0.65, 0.015, 2), 0, 0.33, -0.015), GOLD], [at(new THREE.OctahedronGeometry(0.07).scale(1, 1.3, 0.5), 0, 0.4, 0.31), own], ...[-1, 1].map((s) => [at(roundedBox(0.07, 0.26, 0.2, 0.03, 2), s * 0.285, 0.2, 0.02), STEEL])]), 1]); // an open helmet, the face and the hair stay free
  return list;
}
const shieldGeometry = () => merged([[new THREE.CylinderGeometry(0.4, 0.4, 0.07, 26).rotateX(Math.PI / 2), '#3f86e0'], [at(new THREE.TorusGeometry(0.4, 0.05, 8, 28), 0, 0, 0.02), GOLD], [at(new THREE.SphereGeometry(0.12, 14, 9).scale(1, 1, 0.6), 0, 0, 0.05), GOLD], ...[0, 1, 2, 3].map((i) => [box(0.09, 0.2, 0.03, 0, 0.23, 0.035).rotateZ(i * Math.PI / 2), CREAM])]);

/** Copies the triangles of a part, joining corners closer than `cell`: round edges need far fewer of them on the screen. */
function thin(geometry, cell, out, each) {
  const p = geometry.attributes.position.array, n = geometry.attributes.normal.array, c = geometry.attributes.color.array, seen = new Map(), at3 = [0, 0, 0];
  for (let i = 0; i < p.length; i += 9) {
    for (let k = 0; k < 3; k++) { const q = i + k * 3, key = (((Math.round(p[q] / cell) + 512) * 1024 + Math.round(p[q + 1] / cell) + 512) * 1024 + Math.round(p[q + 2] / cell) + 512) * 4096 + Math.round(c[q] * 15) * 256 + Math.round(c[q + 1] * 15) * 16 + Math.round(c[q + 2] * 15); if (!seen.has(key)) seen.set(key, q); at3[k] = seen.get(key); }
    if (at3[0] === at3[1] || at3[1] === at3[2] || at3[0] === at3[2]) continue;
    for (let k = 0; k < 3; k++) { const q = at3[k], o = i + k * 3; out.position.push(p[q], p[q + 1], p[q + 2]); out.normal.push(n[o], n[o + 1], n[o + 2]); out.color.push(c[o], c[o + 1], c[o + 2]); each(); }
  }
}
const ARC = 22, H = new V(), B = new V(), E = new V(), P = new V(), Q = new V(), M = new THREE.Matrix4(), O = new THREE.Object3D();
/** The coloured path of a slash; as a warning it shows where the next one will go. */
class Arc {
  constructor(parent, color) {
    const g = new THREE.BufferGeometry(), n = ARC + 1, uv = new Float32Array(n * 8), idx = [];
    for (let i = 0; i < n; i++) { uv.set([i / ARC, 0, i / ARC, 1], i * 4); uv.set([i / ARC, 2, i / ARC, 3], (n + i) * 4); if (i < ARC) for (const k of [i * 2, (n + i) * 2]) idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 12), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(color) }, a: { value: 1 }, warn: { value: -1 }, t: { value: 0 } },
      vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec3 c; uniform float a,warn,t; varying vec2 q; void main(){
        float band=step(1.5,q.y), y=q.y-band*2., m=abs(y-.5)*2.;
        if(warn<0.){ float e=mix(smoothstep(.72,.9,y),1.-smoothstep(.15,.6,m),band), body=mix(smoothstep(0.,.3,y),1.-smoothstep(.8,1.,m),band);
          gl_FragColor=vec4(mix(c,vec3(1.),max(e*.92,smoothstep(.9,1.,q.x)*.6)),a*body*pow(q.x,.5)*(.88+.12*e)); }
        else { float on=1.-smoothstep(warn,warn+.03,q.x), rim=mix(max(smoothstep(.88,.93,y),1.-smoothstep(.34,.39,y)),smoothstep(.7,.82,m),band), in1=mix(step(.3,y),1.,band);
          gl_FragColor=vec4(mix(mix(vec3(1.,.5,.02),vec3(1.,.05,.04),warn),vec3(1.),rim*.9),a*in1*max(rim*.55,mix(.12,.5,on))); }
        #include <colorspace_fragment>
      }` }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 20; parent.add(this.mesh);
  }
  /** From angle a0 to a1 on the path of direction dir. */
  set(dir, a0, a1, alpha, warn = -1, t = 0) {
    const p = this.mesh.geometry.attributes.position, u = this.mesh.material.uniforms; this.mesh.visible = alpha > 0.01; if (!this.mesh.visible) return;
    for (let i = 0; i <= ARC; i++) { path(dir, lerp(a0, a1, i / ARC), P, Q); p.setXYZ(i * 2, P.x + Q.x * 0.22, P.y + Q.y * 0.22, P.z + Q.z * 0.22); p.setXYZ(i * 2 + 1, P.x + Q.x * 1.2, P.y + Q.y * 1.2, P.z + Q.z * 1.2); // the band stands across the path
      const w = warn < 0 ? 0.05 + 0.13 * i / ARC : 0.15, k = (ARC + 1 + i) * 2, nx = Math.sin(dir) * w, ny = Math.cos(dir) * w; for (const e of [0, 1]) p.setXYZ(k + e, P.x + Q.x * 1.12 + nx * (e * 2 - 1), P.y + Q.y * 1.12 + ny * (e * 2 - 1), P.z + Q.z * 1.12); }
    p.needsUpdate = true; u.a.value = alpha; u.warn.value = warn; u.t.value = t;
  }
}
/** Hand and blade at angle a of a slash: -1.7 before it, 0 straight ahead, 1.4 after it. */
function path(dir, a, hand, blade) {
  const x = -Math.cos(dir), y = Math.sin(dir), s = Math.sin(a), c = Math.cos(a);
  blade.set(x * s, y * s, c); hand.set(x * s * 0.36, Math.max(0.66, 1.2 + y * s * 0.34), 0.2 + 0.26 * Math.max(-0.4, c));
}
const BACK = -1.8, START = -1.2, END = 1.4, CUT = 0.5, sweep = (u) => lerp(START, END, 1 - (1 - clamp(u / CUT, 0, 1)) ** 2.2);

let games = 0; // the first game on this screen also shows how to answer a cut
export function createSwordScene(canvas, { players, mode }) {
  const fight = mode === 'fight', teach = mode !== 'slice' && !fight && ++games < 2;
  const st = new Stage(canvas, { fov: 42, far: 420 }), { scene, camera, renderer } = st;
  const slice = mode === 'slice', crowdMode = mode === 'crowd', built = new Map();
  let place = fight ? null : crowdMode ? castle(st) : slice ? garden(st) : lagoon(st);
  /** The arena of this fight. Each is built when it is first needed and then kept; the others are hidden with their lights. */
  function travel(id) {
    if (!built.has(id)) { const before = new Set(scene.children), make = { castle: castleRoof, volcano, city }[id] ?? lagoon, p = make(st, { sea, clouds }); built.set(id, { p, kids: scene.children.filter((c) => !before.has(c)), sky: scene.background, fog: scene.fog, sun: st.sun, from: st.sunFrom, hemi: st.hemi }); }
    for (const [k, b] of built) for (const c of b.kids) c.visible = k === id;
    const b = built.get(id); scene.background = b.sky; scene.fog = b.fog; st.sun = b.sun; st.sunFrom = b.from; st.hemi = b.hemi; place = b.p; place.id = id; renderer.shadowMap.needsUpdate = true;
  }
  const cast = createCast(st, players), actors = new Map(), pool = [[], [], [], [], [], [], []], hud = fight ? createFightHud(canvas, players) : null, own = [], blades = {}, skins = {};
  const halo = roundedBox(0.36, 1.12, 0.22, 0.1).translate(0, 0.6, 0), shield = shieldGeometry();

  /** One draw for a whole fighter: the parts of the figure become the bones of a single mesh. */
  function bind(a, parts) {
    const geo = a.kind && skins[a.kind] || new THREE.BufferGeometry(); a.look = a.c.look;
    if (!geo.attributes.position) {
      const out = { position: [], normal: [], color: [] }, bone = [], weight = [];
      parts.forEach((m, b) => thin(m.geometry, b === 1 ? (a.kind && !fight ? 0.022 : 0.016) : a.kind && !fight ? 0.04 : 0.028, out, () => { bone.push(b, 0, 0, 0); weight.push(1, 0, 0, 0); }));
      for (const [g, b] of fight ? armour(a.c) : a.kind ? [] : ribbons(a.c)) { thin(g, 0.004, out, () => { bone.push(b, 0, 0, 0); weight.push(1, 0, 0, 0); }); g.dispose(); }
      for (const key in out) geo.setAttribute(key, new THREE.Float32BufferAttribute(out[key], 3)); geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(bone, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4)); if (a.kind) skins[a.kind] = geo;
    }
    if (a.skin) { a.skin.geometry.dispose(); a.skin.geometry = geo; return; }
    a.skin = new THREE.SkinnedMesh(geo, a.mat); a.skin.bind(new THREE.Skeleton(parts, parts.map(() => new THREE.Matrix4())), new THREE.Matrix4()); a.skin.castShadow = a.skin.receiveShadow = true; a.skin.frustumCulled = false; a.skin.visible = false; scene.add(a.skin); for (const m of parts) m.visible = false;
  }
  function equip(c, color, kind = 0) {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), edge = new THREE.MeshLambertMaterial({ vertexColors: true });
    const sword = new THREE.Mesh(blades[color + kind] ||= swordGeometry(color, kind > 2 && kind !== 5 && !fight ? 1.35 : 1), edge); sword.castShadow = true; c.body.add(sword);
    const glow = new THREE.Mesh(halo, new THREE.MeshBasicMaterial({ color: '#d8f6ff', transparent: true, opacity: 0, depthWrite: false })); glow.visible = false; glow.renderOrder = 21; sword.add(glow);
    let plate = null; if (kind === 2) { plate = new THREE.Mesh(shield, st.paint); plate.castShadow = true; c.body.add(plate); }
    c.group.visible = false;
    const a = { c, mat, edge, sword, glow, plate, kind, size: sizeOf(kind), color, arc: new Arc(c.body, color), hand: new V(-0.25, 1, 0.4), off: new V(0.25, 1, 0.3), blade: new V(0, 0.8, 0.6), side: new V(1, 0, 0), s: { lean: 0, turn: 0, tip: 0, hx: 0, hy: 0, r: 0.3, l: -0.3, drop: 0.05, lift: 0 }, x: 0, z: 0, gait: 0, speed: 0, hurt: 0, lag: 1, fresh: true };
    a.parts = [c.m.torso, c.m.head, ...c.m.legs, ...c.arms.flatMap((q) => [q.up, q.low, q.hand])]; bind(a, a.parts); own.push(a); return a;
  }
  const people = cast.list.map((c, i) => equip(c, players[i].color));
  const extra = (color, avatar, kind) => { const c = createCharacter(avatar, color); scene.add(c.group); return equip(c, color, kind); };
  const recruit = (kind) => extra((FOES[kind] ?? FOES[1])[0], (FOES[kind] ?? FOES[1])[1], kind);
  if (crowdMode) for (const [kind, n] of [[1, 6], [2, 4], [3, 2], [4, 1], [5, 3], [6, 1]]) for (let i = 0; i < n; i++) pool[kind].push(recruit(kind));
  const drop = (slot, a) => { a.c.group.visible = a.skin.visible = false; actors.delete(slot); (pool[a.kind] ||= []).push(a); };
  /** The figure for one row of f.men; foes come from a pool. */
  function actorOf(row) {
    const [slot, who] = row, kind = row[12] || 0; if (who >= 0 && people[who]) { cast.keep(who); const p = people[who]; if (p.look !== p.c.look) bind(p, p.parts); return p; }
    let a = actors.get(slot); if (a && a.kind !== kind) { drop(slot, a); a = null; }
    if (!a) { const color = COMPUTERS[slot % 4]; a = kind ? pool[kind]?.pop() ?? recruit(kind) : extra(color, { ...randomAvatar(rng(slot * 77 + 5), { full: true }), costume: 'none', shirt: color }, 0); a.fresh = true; a.hurt = 0; a.lag = 1; actors.set(slot, a); }
    return a;
  }
  /** Where the blade of a block lies. */
  const across = (dir, hand, blade) => { const x = -Math.cos(dir), y = Math.sin(dir); blade.set(x, y, 0.1); hand.set(-x * 0.5 - 0.12, clamp(1.3 - y * 0.5, 0.72, 1.8), 0.66); };
  const ghosts = players.map((p, i) => { const m = new THREE.Mesh(halo, new THREE.MeshBasicMaterial({ color: '#5fe6ff', transparent: true, depthWrite: false })); m.visible = false; m.renderOrder = 22; people[i].c.body.add(m); return m; });
  /** Does this fighter strike at that one? */
  const aimsAt = (m, q) => { const x = q[2] - m[2], z = q[3] - m[3], d = Math.hypot(x, z) || 1; return d < 3.6 && (Math.sin(m[4]) * x - Math.cos(m[4]) * z) / d > 0.6; };
  /** While somebody is about to cut: a pale blade lying across the cut. A real block takes its place. */
  function answers(f) {
    for (const g of ghosts) g.visible = false; if (!(crowdMode ? f.wave < 3 : teach) || f.ph !== 'fight') return;
    for (const me of f.men) {
      const g = ghosts[me[1]]; if (!g || me[5] < -0.1 || me[7] === 4) continue; const foe = f.men.filter((m) => m[0] !== me[0] && m[7] === 7 && aimsAt(m, me)).sort((a, b) => b[8] - a[8])[0]; if (!foe) continue;
      let dir = Math.PI / 2 - foe[9]; if (Math.sin(dir) < -0.01) dir += Math.PI; if (me[7] === 2 && Math.abs(Math.sin(me[9] - dir)) < 0.7) continue; // held right
      across(dir, g.position, P); g.quaternion.setFromUnitVectors(Q.set(0, 1, 0), P.normalize()); g.material.opacity = smooth(0, 0.15, foe[8]) * (0.66 + 0.16 * Math.sin(st.time * 10)); g.visible = true;
    }
  }
  const figure = (row) => (row[1] >= 0 && people[row[1]]) || actors.get(row[0]);

  function drive(a, row, live, dt) {
    const [slot, who, x, z, face, h, hp, act, u, dir, guard, stun] = row, { c, s, kind } = a, t = st.time, left = players[who]?.handed === 'left', ph = slot * 1.7, g = c.group;
    g.visible = a.skin.visible = h > WATER - 1.6; a.hurt = Math.max(0, a.hurt - dt * 5); g.scale.setScalar(a.size);
    const moved = a.fresh ? 0 : Math.hypot(x - a.x, z - a.z); a.speed = lerp(a.speed, dt > 0 ? Math.min(6, moved / dt) : 0, damp(9, dt)); a.gait += Math.min(moved, 0.5) * 3.4 / a.size; a.x = x; a.z = z;
    g.position.set(x, h, z); let want = Math.PI - face; if (fight) want -= Math.sign(Math.sin(want)) * (act === 5 ? 1.35 : 0.5); // half turned to the people watching
    const d = Math.atan2(Math.sin(want - g.rotation.y), Math.cos(want - g.rotation.y)); g.rotation.y += d * (a.fresh ? 1 : damp(14, dt));
    a.lag = Math.max(hp, a.lag - dt * 0.6); c.body.rotation.set(0, 0, 0); a.arc.mesh.visible = a.glow.visible = false; a.mat.emissive.setRGB(a.hurt * 0.34, a.hurt * 0.08, a.hurt * 0.04); a.edge.emissive.setRGB(0, 0, 0);
    if (a.plate) a.plate.visible = act !== 5;
    if (act === 5) { c.animate('cheer', t, dt); a.hand.copy(c.arms[left ? 1 : 0].pos); a.off.copy(c.arms[left ? 0 : 1].pos); a.blade.set(Math.sin(t * 6) * 0.35, 1, 0.1).normalize(); a.side.set(1, 0, 0); hold(a); a.fresh = false; return; }
    // the usual stance: right foot in front, sword up, breathing
    const walk = clamp(a.speed / 2.2, 0, 1), sw = Math.sin(a.gait), bob = Math.sin(t * 3.2 + ph);
    let k = damp(16, dt), lean = 0.1 + walk * 0.1, turn = 0.18, tip = 0, hx = 0, hy = -0.1, r = lerp(0.32, sw * 0.7, walk), l = lerp(-0.3, -sw * 0.7, walk), low = 0.055 + bob * 0.012; const lift = walk * Math.abs(Math.cos(a.gait)) * 0.05;
    const hand = H.set(-0.27, 1.02 + bob * 0.015, 0.42), off = E.set(0.3, 0.98 - bob * 0.015, 0.26), blade = B.set(0.12, 0.78, 0.6); let edge = null;
    if (live) { const [p, q] = live; blade.set(-Math.sin(q), Math.cos(q) * Math.sin(p), Math.cos(q) * Math.cos(p)); if (blade.z < -0.35) blade.z = -0.35; blade.normalize(); hand.set(0.06 + blade.x * 0.16, 0.8 + blade.y * 0.06, 0.4); off.set(0.24, 0.84, 0.3); k = damp(26, dt); }
    if (act === 1) { // the blade is on its way in the very first picture
      const q = sweep(u), back = smooth(0.66, 1, u); path(dir, q, hand, blade); edge = new V(-Math.cos(dir), Math.sin(dir), 0); k = u < 0.66 ? 1 : damp(14, dt);
      if (back) { hand.lerp(P.set(-0.27, 1.02, 0.42), back); blade.lerp(P.set(0.12, 0.78, 0.6), back); }
      turn = -Math.cos(dir) * Math.sin(q) * 0.55 * (1 - back); lean = 0.16 + Math.max(0, -Math.sin(dir) * Math.sin(q)) * 0.22 * (1 - back); r = 0.55 * (1 - back) + 0.3; l = -0.4; off.set(0.36, 0.95, -0.1 + 0.2 * back);
      a.arc.set(dir, Math.max(BACK, q - 2.6 * (1 - smooth(0.4, 0.75, u) * 0.9)), q, 1 - smooth(0.45, 0.8, u));
    } else if (act === 7) { // the warning of a computer: big pose, burning blade, and the path it will take
      const w = smooth(0, 0.35, u), q = lerp(-0.6, BACK, w) + Math.sin(t * 46) * 0.03 * smooth(0.5, 1, u); path(dir, q, hand, blade); hand.multiplyScalar(1).x *= 1.25; edge = new V(-Math.cos(dir), Math.sin(dir), 0); turn = -Math.cos(dir) * Math.sin(q) * 0.6; lean = -0.04; r = 0.1; l = -0.4; k = damp(18, dt);
      a.arc.set(dir, -1.35, 1.2, smooth(0, 0.18, u) * 0.95, clamp(u, 0.02, 1), t); const q2 = 0.5 + 0.5 * Math.sin(t * 24); a.edge.emissive.setRGB(0.9 * w, (0.25 + 0.3 * q2) * w, 0); a.glow.visible = true; a.glow.material.color.set('#ff8a1f'); a.glow.material.opacity = w * (0.45 + 0.25 * q2);
    } else if (act === 2) { // the middle of the blade is in front of the chest
      const dx = -Math.cos(dir), dy = Math.sin(dir); across(dir, hand, blade); off.set(dx * 0.2 - 0.08, clamp(1.3 + dy * 0.24, 0.8, 1.6), 0.56); edge = new V(-dy, dx, 0); lean = 0.12; turn = 0; r = 0.42; l = -0.42; low = 0.1; k = damp(34, dt);
    } else if (act === 3) { const q = Math.sin(clamp(u, 0, 1) * Math.PI); lean = 0.1 - q * 0.55; hx = -q * 0.35; hand.set(-0.62, 1.05 + q * 0.35, 0.05); off.set(0.62, 1.1 + q * 0.35, 0.1); blade.set(-0.6, 0.75, -0.2); r = 0.5 * q; l = -0.2; k = damp(30, dt); }
    if (stun > 0.02 && act !== 1) { const q = Math.min(1, stun * 2.5); lean = lerp(lean, 0.28, q); tip = Math.sin(t * 5) * 0.2 * q; hx = 0.25 * q; hy = Math.sin(t * 7) * 0.3 * q; hand.lerp(P.set(-0.34, 0.68, 0.2), q); off.lerp(P.set(0.34, 0.66, 0.15), q); blade.lerp(P.set(-0.25, -0.55, 0.75), q); }
    if (a.plate && act !== 3 && act !== 4 && stun < 0.1) off.set(0.2, 1.12, 0.46);
    if (h < -0.15) { const q = Math.min(1.5, -h), w = Math.sin(t * 22) * 0.25; c.body.rotation.x = -q * 0.8; hand.set(-0.5, 1.6 + w, 0.2); off.set(0.5, 1.6 - w, 0.2); blade.set(-0.5, 0.8, 0.2); r = Math.sin(t * 20) * 0.8; l = -r; lean = 0; k = damp(24, dt); }
    else if (act === 4) { const q = smooth(0, 0.3, u); c.body.rotation.x = -q * 1.5; g.position.y += q * 0.2; hand.set(-0.66, 1.15, 0.05); off.set(0.66, 1.15, 0.05); blade.set(-0.75, 0.5, 0.05); r = 0.25; l = -0.05; lean = 0; k = damp(24, dt); if (kind && !fight && u > 0.72) g.scale.setScalar(a.size * Math.max(0.01, 1 - smooth(0.72, 1, u))); }
    if (a.fresh) k = 1;
    a.hand.lerp(hand, k); a.off.lerp(off, a.fresh ? 1 : act === 1 ? damp(30, dt) : k); a.blade.lerp(blade, k); if (a.blade.lengthSq() < 0.02) a.blade.set(0, 0, 1); a.blade.normalize(); a.side.lerp(edge ?? Q.set(1, 0, 0), k);
    const mix = a.fresh ? 1 : act === 1 ? damp(34, dt) : k, n = { lean, turn, tip, hx, hy, r, l, drop: low, lift }; for (const key in n) s[key] = lerp(s[key], n[key], mix);
    pose(c, { right: (left ? a.off : a.hand).toArray(), left: (left ? a.hand : a.off).toArray(), lean: s.lean, turn: s.turn, tip: s.tip, head: [s.hx, s.hy - s.turn * 0.7], legs: [[s.r, -0.1], [s.l, 0.1]], drop: s.drop, lift: s.lift });
    hold(a); if (a.plate) { a.plate.position.set(a.off.x, a.off.y, a.off.z + 0.12); a.plate.rotation.y = act === 3 || stun > 0.1 ? 0.7 : 0; }
    if (guard > 0.05 && act !== 1 && act !== 7) { a.glow.visible = true; a.glow.material.color.set('#5fe6ff'); a.glow.material.opacity = guard * (0.62 + 0.12 * Math.sin(t * 9)); }
    if (fight && a.power && act !== 7) { const q = 0.5 + 0.5 * Math.sin(t * 14); a.edge.emissive.setRGB(0.75 + 0.25 * q, 0.5 + 0.2 * q, 0); if (guard <= 0.05 || act === 1) { a.glow.visible = true; a.glow.material.color.set('#ffd23f'); a.glow.material.opacity = 0.4 + 0.3 * q; } } // the bar is full, or a super hit is on its way
    a.fresh = false;
  }
  /** Put the sword in the hand: blade along a.blade, its edge towards a.side. */
  function hold(a) { const y = P.copy(a.blade), x = Q.copy(a.side).addScaledVector(y, -a.side.dot(y)); if (x.lengthSq() < 1e-3) x.set(1, 0.01, 0).addScaledVector(y, -y.x); x.normalize(); M.makeBasis(x, y, E.crossVectors(x, y)); a.sword.quaternion.setFromRotationMatrix(M); a.sword.position.copy(a.hand); }

  // ---- health bars and names: always turned to the camera
  const BARS = 24, quad = new THREE.InstancedBufferGeometry(); quad.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
  const iPos = new THREE.InstancedBufferAttribute(new Float32Array(BARS * 4), 4), iVal = new THREE.InstancedBufferAttribute(new Float32Array(BARS * 2), 2); quad.setAttribute('p', iPos); quad.setAttribute('v', iVal); quad.instanceCount = 0;
  const size = { value: 8 }, bars = new THREE.Mesh(quad, new THREE.ShaderMaterial({ uniforms: { zoom: size }, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'uniform float zoom; attribute vec4 p; attribute vec2 v; varying vec2 q; varying vec3 k; void main(){ vec4 m=viewMatrix*vec4(p.xyz,1.); float s=max(1.,-m.z/zoom); q=position.xy*vec2(p.w,.17); k=vec3(v,p.w); m.xy+=q*s; gl_Position=projectionMatrix*m; }',
    fragmentShader: `varying vec2 q; varying vec3 k; float rr(vec2 p,vec2 b,float r){ vec2 d=abs(p)-b+r; return length(max(d,0.))-r; }
      void main(){ vec2 b=vec2(k.z*.5,.085); float d=rr(q,b,.085), i=rr(q,b-.028,.057); if(d>0.) discard; float u=(q.x+b.x-.028)/(k.z-.056);
      vec3 c=k.x>.5?mix(vec3(1.,.82,.22),vec3(.36,.88,.38),smoothstep(.5,.7,k.x)):mix(vec3(1.,.27,.22),vec3(1.,.82,.22),smoothstep(.2,.5,k.x)); c+=.16*step(.0,q.y);
      gl_FragColor=i<0.?vec4(u<k.x?c:u<k.y?vec3(1.):vec3(.3,.27,.42),1.):vec4(.13,.11,.22,.92); }` })); bars.frustumCulled = false; bars.renderOrder = 60; scene.add(bars);
  const names = players.map((p) => {
    const tex = painted(384, 80, (g, w, h) => { const say = p.name ?? ''; g.font = `800 50px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 13; g.strokeStyle = INK; g.strokeText(say, w / 2, h / 2, w - 24); g.fillStyle = new THREE.Color(p.color).lerp(new THREE.Color('#ffffff'), 0.35).getStyle(); g.fillText(say, w / 2, h / 2, w - 24); });
    const s = new THREE.Sprite(withMap(new THREE.SpriteMaterial({ depthTest: false, transparent: true, fog: false }), tex)); s.renderOrder = 61; s.visible = false; scene.add(s); return s;
  });
  /** Bars and names for one camera; `me` is the slot seen from behind. */
  function tags(f, me, zoom = 8) {
    size.value = zoom;
    let n = 0; names.forEach((s) => { s.visible = false; });
    if (f.ph !== 'over' && f.ph !== 'intro') for (const row of f.men) {
      const [slot, who, x, z, , h, hp, act, , , , , kind] = row, a = figure(row); if (n >= BARS || h < -0.5 || !a?.c.group.visible || (kind && act === 4)) continue;
      const mine = slot === me, tall = TALL[kind] ?? 2.14, far = Math.max(1, Math.hypot(x - st.eye.x, z - st.eye.z) / zoom);
      let spot = h + tall; if (!slice && (!kind || kind > 2 || (a.lag < 0.99 && hp > 0))) { const long = mine ? 0.55 : LONG[kind] ?? 0.85; P.set(x, h + tall, z).applyMatrix4(camera.matrixWorldInverse); if (P.z < -0.5) { const room = -P.z / camera.projectionMatrix.elements[0] * 0.95 - long / 2, high = -P.z / camera.projectionMatrix.elements[5] * (zoom === 6 ? 0.58 : 0.74); if (mine) P.x = clamp(P.x, -room, room); P.y = Math.min(P.y, high); } P.applyMatrix4(camera.matrixWorld); spot = P.y; iPos.setXYZW(n, P.x, P.y, P.z, long); iVal.setXY(n++, hp, a.lag); }
      if (who >= 0 && !mine && names[who]) { const s = names[who]; s.visible = true; s.position.set(x, spot + (slice ? 0 : 0.24 * far), z); s.scale.set(1.25 * far, 0.26 * far, 1); }
    }
    quad.instanceCount = n; bars.visible = n > 0; iPos.needsUpdate = iVal.needsUpdate = true;
  }

  // ---- dizzy stars and flashes
  const star = (n, a, b) => { const s = new THREE.Shape(); for (let i = 0; i < n * 2; i++) { const q = i % 2 ? b : a, w = i / n * Math.PI + Math.PI / 2; s[i ? 'lineTo' : 'moveTo'](Math.cos(w) * q, Math.sin(w) * q); } return s; };
  const stars = new THREE.InstancedMesh(new THREE.ExtrudeGeometry(star(5, 0.13, 0.06), { depth: 0.04, bevelEnabled: false }), new THREE.MeshBasicMaterial({ color: '#ffd83a' }), 40); stars.frustumCulled = false; stars.count = 0; scene.add(stars);
  const burst = painted(256, 256, (g, w) => { const c = w / 2, r = rng(3); g.translate(c, c); g.fillStyle = '#ffffff'; g.beginPath(); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, l = (i % 2 ? 0.34 : 0.7 + r() * 0.3) * c; g.lineTo(Math.cos(a) * l, Math.sin(a) * l); } g.fill(); });
  const flashes = Array.from({ length: 8 }, (_, i) => { const m = new THREE.SpriteMaterial({ map: burst, transparent: true, depthTest: false, depthWrite: false, fog: false }); if (!i) m.userData.textures = [burst]; const s = new THREE.Sprite(m); s.visible = false; s.renderOrder = 50; s.userData.t = 9; scene.add(s); return s; }); let nextFlash = 0;
  const flash = (p, size, color, dur = 0.2) => { const s = flashes[nextFlash++ % 8]; s.position.copy(p); s.material.color.set(color); s.material.rotation = Math.random() * 6; Object.assign(s.userData, { t: 0, size, dur }); };

  // ---- things to slice. Their own y axis is square to the slash, so both halves are ready made
  const TH = 14, dome = (q, n, colors, sy = 1) => Array.from({ length: n }, (_, i) => [new THREE.SphereGeometry(q, 3, 8, i / n * TAU, TAU / n, 0, Math.PI / 2).scale(1, sy, 1), colors[i % colors.length]]), lid = (q, color, y = 0) => [at(new THREE.CircleGeometry(q, 26).rotateX(Math.PI / 2), 0, y, 0), color];
  const halves = !slice ? [] : [
    () => [...dome(0.32, 12, ['#2f9e4b', '#8fd668'], 1.15), lid(0.32, '#e9f7cf'), lid(0.285, '#ff4f5e', -0.004), ...[0, 1, 2, 3, 4, 5, 6].map((i) => [at(new THREE.CircleGeometry(0.022, 8).rotateX(Math.PI / 2), Math.cos(i * 0.9) * 0.17, -0.008, Math.sin(i * 0.9) * 0.17), '#3a1c22'])],
    () => [[at(new THREE.CylinderGeometry(0.2, 0.2, 0.42, 14, 1, true), 0, 0.21, 0), '#9a6238'], ...[0, 1, 2, 3, 4].map((i) => [box(0.05, 0.36, 0.03, 0, 0.21, 0.195).rotateY(i * 1.26), '#7c4a29']), [at(new THREE.CircleGeometry(0.2, 18).rotateX(-Math.PI / 2), 0, 0.42, 0), '#e8c48c'], [at(new THREE.CircleGeometry(0.11, 18).rotateX(-Math.PI / 2), 0, 0.423, 0), '#cf9f62'], lid(0.2, '#f6d9a4'), lid(0.13, '#dcae72', -0.004), lid(0.09, '#f6d9a4', -0.008)],
    () => [[at(new THREE.CylinderGeometry(0.1, 0.1, 0.62, 14, 1, true), 0, 0.31, 0), '#62b84a'], [at(new THREE.CylinderGeometry(0.117, 0.117, 0.05, 14), 0, 0.28, 0), '#3f8f38'], [at(new THREE.CylinderGeometry(0.117, 0.117, 0.05, 14), 0, 0.6, 0), '#3f8f38'], lid(0.1, '#eaf6c4'), lid(0.065, '#9fce6a', -0.004), [at(new THREE.OctahedronGeometry(0.17).scale(1, 0.2, 0.45), 0.2, 0.36, 0), '#83d05c']],
    () => [...Array.from({ length: 9 }, (_, i) => [new THREE.SphereGeometry(0.16, 8, 6, 0, TAU, 0, Math.PI / 2).scale(1, 1.75, 1).translate(Math.cos(i * TAU / 9) * 0.2, 0, Math.sin(i * TAU / 9) * 0.2), i % 2 ? '#ff8c2b' : '#f57a1c']), [at(new THREE.CylinderGeometry(0.2, 0.2, 0.22, 14), 0, 0.12, 0), '#f57a1c'], lid(0.34, '#ffb648', -0.002), lid(0.26, '#ffd98a', -0.006)],
    () => [[new THREE.SphereGeometry(0.29, 20, 9, 0, TAU, 0, Math.PI / 2), '#2c2b3d'], [at(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 24, 1, true), 0, 0.03, 0), '#ff4646'], lid(0.29, '#2c2b3d')],
  ].map((make, kind) => [0, 1].map((under) => {
    const parts = make(); if (!under && kind === 3) parts.push([at(new THREE.CylinderGeometry(0.035, 0.055, 0.17, 7), 0.02, 0.34, 0, 0, 0, -0.2), '#5d8f3a']); if (!under && kind === 4) parts.push([at(new THREE.CylinderGeometry(0.075, 0.075, 0.08, 12), 0, 0.3, 0), '#5a5870'], [at(new THREE.CylinderGeometry(0.018, 0.018, 0.18, 6), 0.03, 0.4, 0, 0, 0, -0.3), CREAM]);
    if (under) parts.forEach(([g]) => g.rotateX(Math.PI)); const m = new THREE.InstancedMesh(merged(parts), st.paint, TH); m.castShadow = true; m.frustumCulled = false; m.count = 0; scene.add(m); return m;
  }));
  const badge = (paint) => { const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.7, 0.7), withMap(new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false }), painted(256, 256, (g, w) => { g.translate(w / 2, w / 2); g.lineJoin = g.lineCap = 'round'; paint(g); })), TH); m.count = 0; m.frustumCulled = false; m.renderOrder = 45; scene.add(m); return m; };
  const alarm = !slice && badge((g) => { const p = new Path2D('M -88 -27 L 4 -27 L 4 -74 L 96 0 L 4 74 L 4 27 L -88 27 Z'); g.strokeStyle = '#1b1020'; g.lineWidth = 34; g.stroke(p); g.fillStyle = '#ff1f2d'; g.fill(p); g.strokeStyle = '#ffd23f'; g.lineWidth = 9; g.stroke(p); });
  const arrows = slice && badge((g) => { const p = new Path2D('M -96 -20 L 14 -20 L 14 -62 L 98 0 L 14 62 L 14 20 L -96 20 Z'); for (const [c, w] of [[INK, 40], ['#ffffff', 22]]) { g.strokeStyle = c; g.lineWidth = w; g.stroke(p); } g.fillStyle = '#ff4b2b'; g.fill(p); });
  const later = slice && new THREE.InstancedMesh(arrows.geometry, new THREE.MeshBasicMaterial({ map: arrows.material.map, transparent: true, opacity: 0.55, depthTest: false, depthWrite: false, fog: false }), TH); if (later) { later.frustumCulled = false; later.renderOrder = 44; scene.add(later); }
  const closing = slice && badge((g) => { for (const [c, w] of [[INK, 20], ['#ffe14a', 12]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(0, 0, 112, 0, 7); g.stroke(); } });
  const nope = slice && badge((g) => { for (const [c, w] of [['#ffffff', 42], ['#f03a3a', 24]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(0, 0, 92, 0, 7); g.moveTo(-62, -62); g.lineTo(62, 62); g.stroke(); } });
  const JUICE = [['#ff4f5e', '#ff8a94', '#8fd668'], ['#f6d9a4', '#9a6238', '#dcae72'], ['#83d05c', '#eaf6c4'], ['#ff8c2b', '#ffd98a']], cutSeen = new Map();
  /** A big arrow in front of a computer about to strike: this way the cut will go, as this camera sees it. */
  function warnings(f, me, narrow) {
    let n = 0; Q.set(1, 0, 0).applyQuaternion(camera.quaternion); E.set(0, 1, 0).applyQuaternion(camera.quaternion); const put = (size) => { O.scale.setScalar(size); O.updateMatrix(); alarm.setMatrixAt(n++, O.matrix); };
    const mine = f.men.find((m) => m[0] === me), people = f.men.filter((m) => m[1] >= 0 && m[7] !== 4);
    for (const [slot, , x, z, face, h, , act, u, dir, , , kind] of f.men) {
      if (h < -0.2 || n >= TH || slot === me) continue; const s = sizeOf(kind), c = Math.cos(dir), far = Math.hypot(x - st.eye.x, z - st.eye.z);
      if (mine && narrow && (act === 7 || act === 1)) { // somebody outside this pane strikes at its owner: an arrow at the edge
        P.set(x, 1.2, z).project(camera); const behind = (x - camera.position.x) * (st.look.x - st.eye.x) + (z - camera.position.z) * (st.look.z - st.eye.z) < 0;
        if (aimsAt([slot, 0, x, z, face], mine) && (behind || Math.abs(P.x) > 1)) { const side = (P.x > 0) !== behind ? 1 : -1, half = Math.tan(camera.fov * Math.PI / 360) * 2; O.position.set(side * (half * camera.aspect - 0.3), -0.1, -2).applyMatrix4(camera.matrixWorld); O.quaternion.copy(camera.quaternion); if (side < 0) O.rotateZ(Math.PI); put(0.6 + 0.12 * Math.sin(st.time * 18)); continue; }
      }
      if (act !== 7) continue; const near = !crowdMode || people.some((m) => Math.hypot(m[2] - x, m[3] - z) < 1.6 + s);
      P.set(Math.cos(face) * c, Math.sin(dir), Math.sin(face) * c); O.position.set(x + Math.sin(face) * 0.6 * s, h + 1.2 * s, z - Math.cos(face) * 0.6 * s); O.quaternion.copy(camera.quaternion); O.rotateZ(Math.atan2(P.dot(E), P.dot(Q))); put(Math.max(s, far / 5.5) * (near ? lerp(0.6, 1.5, u) : 0.4) * smooth(0, 0.1, u));
    }
    alarm.count = n; alarm.visible = n > 0; alarm.instanceMatrix.needsUpdate = true;
  }
  function things(f, me, narrow) {
    if (!slice) return warnings(f, me, narrow); const n = [0, 0, 0, 0, 0]; let na = 0, nb = 0, nl = 0, nc = 0;
    const next = {}; for (const q of f.things ?? []) if (!q[7] && !(next[q[8]]?.[4] > q[4])) next[q[8]] = q; // the first to arrive for each player
    for (const thing of f.things ?? []) {
      const [, kind, x, y, z, spin, dir, cut, slot] = thing;
      const pair = halves[kind]; if (!pair || n[kind] >= TH || (me != null && slot !== me)) continue; const grow = kind === 4 && cut ? 0.001 : 1.38 * smooth(-0.02, 0.18, 1 - cut);
      for (const s of [0, 1]) { const w = s ? -1 : 1; O.position.set(x - Math.sin(dir) * w * cut * 1.15, y + Math.cos(dir) * w * cut * 1.15 - cut * cut * 2.2, z - cut * 0.3); O.rotation.set(0, 0, dir + w * cut * 1.3); O.rotateX(w * cut * 1.5); O.rotateY(spin); O.scale.setScalar(grow); O.updateMatrix(); pair[s].setMatrixAt(n[kind], O.matrix); } n[kind]++;
      if (!cut) { // the next one: a big arrow and a ring that closes as it arrives; the others small and pale
        const first = next[slot] === thing, there = (f.men.find((m) => m[0] === slot)?.[3] ?? 1.5) - 1.25, d = Math.max(0, there - z); O.position.set(x, y, z).lerp(st.eye, 0.08); O.quaternion.copy(camera.quaternion); const far = O.position.distanceTo(st.eye) / 6;
        if (first) { // the arrow that counts is never cut off by the edge of the picture
          P.copy(O.position).applyMatrix4(camera.matrixWorldInverse); if (P.z < -0.5) { const room = Math.max(0, -P.z / camera.projectionMatrix.elements[0] * 0.96 - Math.max(0.9, far) * 0.6); P.x = clamp(P.x, -room, room); O.position.copy(P.applyMatrix4(camera.matrixWorld)); }
          O.scale.setScalar(Math.max(0.9, far) * (1.25 + d * 0.3)); O.updateMatrix(); if (kind !== 4) closing.setMatrixAt(nc++, O.matrix); } if (kind !== 4) O.rotateZ(dir); O.scale.setScalar(first ? Math.max(0.95, far * 1.15) : far * 0.62); O.updateMatrix(); if (kind === 4) nope.setMatrixAt(nb++, O.matrix); else if (first) arrows.setMatrixAt(na++, O.matrix); else later.setMatrixAt(nl++, O.matrix); }
    }
    halves.forEach((p, k) => p.forEach((m) => { m.count = n[k]; m.visible = n[k] > 0; m.instanceMatrix.needsUpdate = true; })); for (const [m, k] of [[arrows, na], [later, nl], [closing, nc], [nope, nb]]) { m.count = k; m.visible = k > 0; m.instanceMatrix.needsUpdate = true; }
  }

  // ---- cameras: one for each part of the screen
  const rigs = new Map(), GAP = 6; let last = '', since = 0, first = true, middle = 0, giant = 0, frame = null, held = 0, late = 0, boomed = -1;
  function rig(key, eye, look, rate, dt, fov) { let r = rigs.get(key); if (!r) rigs.set(key, r = { eye: new V(...eye), look: new V(...look), fov }); const k = rate ? damp(rate, dt) : 1; r.eye.lerp(P.set(...eye), k); r.look.lerp(P.set(...look), k); r.fov = lerp(r.fov, fov, k); return r; }
  /** Over the right shoulder of one fighter: his body stays left and low, whoever he fights is in the middle. */
  function shoulder(row, narrow, dt) {
    const [slot, , x, z, face, h] = row, yaw = slice ? 0 : crowdMode ? face * 0.55 : face; let y = rigs.get(slot)?.yaw ?? yaw; y += Math.atan2(Math.sin(yaw - y), Math.cos(yaw - y)) * damp(5, dt);
    const b = giant, fx = Math.sin(y), fz = -Math.cos(y), put = (ahead, right, up) => [x + fx * ahead - fz * right, up, z + fz * ahead + fx * right];
    const q = h < -0.1 ? rig(slot, put(-4.2, 1, 2.9), [x, Math.max(h, -1.6) + 0.8, z], 5, dt, 44)
      : slice ? rig(slot, put(-2.2, narrow ? 2 : 2.4, 2.45), put(2.2, -0.1, 1.35), 9, dt, 44)
        : rig(slot, put(crowdMode ? -2.5 - 2.1 * b : -1.9, narrow ? 2.2 : 2.5, crowdMode ? 2.9 + b : 2.35), put(2, -0.22, crowdMode ? 0.95 + 1.05 * b : 1.08), 9, dt, crowdMode ? 47 : 44);
    q.yaw = y; return q;
  }
  const middleOf = (list) => { const n = list.length || 1, x = list.reduce((a, m) => a + m[2], 0) / n, z = list.reduce((a, m) => a + m[3], 0) / n; return [x, z, list.reduce((a, m) => Math.max(a, Math.hypot(m[2] - x, m[3] - z)), 0)]; };
  function together(f, dt) {
    const on = f.men.filter((m) => m[1] >= 0 && m[5] > -0.5 && m[7] !== 4), [cx, cz, wide] = middleOf(on.length ? on : f.men.filter((m) => m[1] >= 0));
    if (crowdMode) return rig('all', [cx * 0.4, 4.9 + wide * 0.4 + giant * 0.3, cz + 5 + wide + giant * 1.7], [cx * 0.5, 0.6 + giant * 0.9, cz - 2.2], 4, dt, 44);
    return rig('all', [cx * 0.25 + Math.sin(st.time * 0.15) * 0.6, 5.3, 9.2 + cz * 0.2], [cx * 0.3, 0, cz * 0.25 + 0.1], 3, dt, 41);
  }
  /** The fight is seen from the side, by everybody; closer for who is new, slow for the last hit, then the one who won. */
  let shotKey = '';
  function ringside(f, dt) {
    const [a, b] = f.men, mid = (a[2] + b[2]) / 2, wide = Math.abs(b[2] - a[2]), w = f.men[f.winner], one = (key, eye, look, rate, fov = 38) => { const r = rig('ring', eye, look, key === shotKey ? rate : 0, dt, fov); if (key !== shotKey) r.fov = fov; shotKey = key; return [[null, r]]; };
    const near = (m, key, q = 0) => { const s = m[2] < 0 ? -1 : 1, k = sizeOf(m[12]); return one(key, [m[2] - s * (1.5 - q), 1.5 * k, 3.7 * k], [m[2] - s * 0.12, 1.34 * k, 0], 2.5); };
    if (f.ph === 'intro' && f.t < 2.3) return players.length === 1 ? near(b, 'b', f.t * 0.3) : f.t < 1.15 ? near(a, 'a', f.t * 0.3) : near(b, 'b', f.t * 0.3 - 0.3);
    if (w && (f.ph === 'over' || f.ph === 'between')) {
      const l = f.men[1 - f.winner], s = l[2] < 0 ? -1 : 1;
      if (f.ph === 'over') return one('card', [w[2] + 1.9, 1.6, 5], [w[2] + 1.75, 1.2, 0], 2.5); // next to the results
      if (f.t > (f.how === 1 ? 3 : 1.4)) return near(w, 'won', since * 0.12);
      if (f.how === 1) return f.slow ? one('side', [mid - s * 0.5, 1.05, 4.9], [mid + s * 0.5, 1.25, 0], 7, 40) : one('side', [l[2] * 0.55, 2, 5.6], [l[2] * 0.93, Math.max(l[5], -1.7) + 0.9, 0], 6, 40);
    }
    const heavy = f.bars.some((q) => q[3]) ? 0.6 : 0; return one('side', [mid * 0.9 + Math.sin(st.time * 0.3) * 0.25, 1.7, 4.7 + Math.max(1.6, wide) * 0.62 - heavy], [mid, 1.36, 0], 4, 38);
  }
  function shots(f, dt, enter) {
    if (fight) return ringside(f, dt);
    const zs = f.men.filter((m) => m[1] >= 0), mid = zs.length ? middleOf(zs)[1] : 0, view = (f.view ?? []).filter((s) => f.men.some((m) => m[0] === s)).slice(0, 4), wide = (eye, look, rate, fov) => [[null, rig('wide', eye, look, enter ? 0 : rate, dt, fov)]];
    if (f.ph === 'over') {
      const won = f.men.filter((m) => m[7] === 5), w = won.length ? won : zs.length ? zs : f.men, [x, z, spread] = middleOf(w), d = 3.9 + spread * 1.7, a = Math.PI - (w[0]?.[4] ?? 0) + Math.sin(since * 0.35) * 0.55 + 0.25;
      return wide([x + Math.sin(a) * d, 1.75 + spread * 0.25, z + Math.cos(a) * d], [x, 1.15, z], 4, 40);
    }
    if (f.ph === 'intro' && since < 2) {
      const u = smooth(0, 2, since); if (slice) return wide([lerp(-2.4, 1.1, u), lerp(1.2, 2.3, u), lerp(-3.5, 4.4, u)], [0, lerp(0.8, 1.2, u), lerp(-14, -4, u)], 9, 46);
      if (crowdMode) return wide([lerp(8, 0.8, u), lerp(8, 3.2, u), mid + lerp(-6, 6, u)], [0, lerp(1.5, 0.9, u), mid + lerp(-16, -3, u)], 9, 46);
      const a = lerp(-1.7, 0.15, u), d = lerp(7.5, 6.4, u); return wide([Math.sin(a) * d, lerp(0.7, 2.9, u), Math.cos(a) * d], [0, 0.7, 0], 9, 44);
    }
    if (!view.length || (view.length === 1 && zs.length > 1 && (mode === 'melee' || crowdMode))) return [[null, together(f, dt)]];
    const list = view.map((s) => [s, shoulder(f.men.find((m) => m[0] === s), view.length > 1, dt)]); if (mode === 'melee' && list.length === 3) list.push([null, together(f, dt)]); return list;
  }
  function draw(f, list, dt) {
    const [me, a] = list[0]; st.shot(a.eye.toArray(), a.look.toArray(), 0, dt, a.fov);
    if (list.length === 1 || st.eye.distanceToSquared(a.eye) > 1e-3) { camera.position.copy(st.eye); camera.lookAt(st.look); camera.updateMatrixWorld(); if (!fight) { tags(f, me); things(f, null, false); } st.render(dt); return; } // also a replay with its own camera
    // several panes: the steps of Stage.render, the drawing once for each
    st.time += dt; st.fx.update(dt, { x: 0, y: 0 }); st.shake = Math.max(0, st.shake - dt * 1.6); st.tune();
    if (st.frames++ % 2 === 0) renderer.shadowMap.needsUpdate = true;
    const W = canvas.clientWidth || 1280, T = canvas.clientHeight || 720, n = list.length, cols = n === 4 ? 2 : n, rows = n === 4 ? 2 : 1, w = (W - GAP * (cols - 1)) / cols, h = (T - GAP * (rows - 1)) / rows, s = st.shake ** 2 * 0.1;
    renderer.setScissorTest(false); renderer.setViewport(0, 0, W, T); renderer.setClearColor(0xfffdf3); renderer.clear(); renderer.setScissorTest(true);
    list.forEach(([slot, r], i) => {
      const x = (i % cols) * (w + GAP), y = (rows - 1 - Math.floor(i / cols)) * (h + GAP); renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h);
      st.eye.copy(r.eye); st.look.copy(r.look); camera.position.copy(r.eye).add(P.set(Math.sin(st.time * 40) * s, Math.sin(st.time * 52) * s, 0)); camera.lookAt(r.look); camera.aspect = w / h; camera.fov = r.fov * (w / h < 0.75 ? 1.42 : w / h < 1.2 ? 1.2 : 1); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); tags(f, slot, n === 2 ? 6 : slot == null ? 6 : 4); things(f, slot, true);
      const hidden = slice ? f.men.filter((m) => m[0] !== slot).flatMap((m) => { const a = figure(m); return a ? [a.c.group, a.skin] : []; }).filter((g) => g.visible) : []; hidden.forEach((g) => { g.visible = false; }); renderer.render(scene, camera); hidden.forEach((g) => { g.visible = true; });
    });
    renderer.setScissorTest(false); renderer.setViewport(0, 0, W, T); camera.aspect = W / T; camera.fov = 0;
  }

  function render(f, dt) {
    if (held > 0 && frame && f.ph === frame.ph) { held -= dt; f = frame; dt = 0; } // a hit stops the picture for a moment
    if (f.slow) dt *= 0.35;
    if (fight) { const id = ARENAS[f.arena]?.id ?? 'water'; if (place?.id !== id) travel(id); }
    f.bars?.forEach((q, i) => { const a = f.men[i] && figure(f.men[i]); if (a) a.power = q[0] >= 1 || q[3] > 0; });
    const enter = f.ph !== last; since = enter ? 0 : since + dt; for (const a of own) a.seen = false;
    for (const row of f.men) { const a = actorOf(row); a.seen = true; drive(a, row, row[1] >= 0 ? f.blade?.[row[0]] : null, dt); }
    for (const a of own) if (!a.seen) { a.c.group.visible = a.skin.visible = false; a.fresh = true; } for (const [slot, a] of actors) if (!a.seen) drop(slot, a);
    answers(f); let n = 0; for (const row of f.men) if (row[11] > 0.05 && row[5] > -0.3 && row[7] !== 4) for (let i = 0; i < 4 && n < 40; i++) { const a = st.time * 4.5 + i * TAU / 4, s = sizeOf(row[12]); O.position.set(row[2] + Math.cos(a) * 0.42 * s, row[5] + 1.95 * s + Math.sin(a * 2) * 0.05, row[3] + Math.sin(a) * 0.42 * s); O.rotation.set(0, -a, 0); O.scale.setScalar(1.1 * s); O.updateMatrix(); stars.setMatrixAt(n++, O.matrix); } stars.count = n; stars.visible = n > 0; stars.instanceMatrix.needsUpdate = true;
    for (const s of flashes) { const u = s.userData; u.t += dt; const q = u.t / (u.dur || 1); s.visible = q < 1; if (s.visible) { s.scale.setScalar(u.size * (0.55 + 0.6 * q)); s.material.opacity = 1 - q * q; } }
    if (slice) for (const [id, kind, x, y, z, , , cut] of f.things ?? []) if (cut > 0 && !cutSeen.has(id)) { cutSeen.set(id, st.time); const p = new V(x, y, z); if (kind === 4) boom(p); else { st.fx.emit(16, p, { colors: JUICE[kind] ?? JUICE[0], speed: 2.3, up: 2.4, size: 0.11, life: 0.6, gravity: 7 }); flash(p, 1, '#ffffff', 0.14); } }
    if (cutSeen.size > 40) for (const [id, t] of cutSeen) if (st.time - t > 5) cutSeen.delete(id);
    const zs = f.men.filter((m) => m[1] >= 0); if (zs.length) middle = middleOf(zs)[1];
    if (crowdMode) giant = lerp(giant, f.men.some((m) => (m[12] === 4 || m[12] === 6) && m[7] !== 4 && Math.abs(m[3] - middle) < 7) ? 1 : 0, damp(2.5, dt));
    const list = shots(f, dt, enter || first); place.update(dt, middle, f); last = f.ph; first = false; frame = f; draw(f, list, dt); hud?.render(f, dt); if (late > 0) { held = late; late = 0; }
  }
  function boom(p) { if (st.time - boomed < 0.3) return; boomed = st.time; st.shake = 0.7; flash(p, 2.6, '#ffdf6b', 0.3); st.fx.emit(26, p, { colors: ['#ffcf3f', '#ff7a2f', '#ffffff'], speed: 4, up: 3, size: 0.17, life: 0.5, gravity: 3 }); st.fx.emit(18, p, { colors: ['#6b687d', '#8d8a9e'], speed: 1.6, up: 2, size: 0.34, life: 1, gravity: -0.6, drag: 2 }); }
  /** A point in front of a fighter, where swords meet. */
  function reach(row, d = 0.75, y = 1.25) { const s = sizeOf(row[12]); return new V(row[2] + Math.sin(row[4]) * d * s, Math.max(row[5], WATER) + y * s, row[3] - Math.cos(row[4]) * d * s); }
  function event(kind, words, slot) {
    const row = frame?.men.find((m) => m[0] === slot), a = row && figure(row), c = place?.crowd;
    if (kind === 'hit' && row) { const p = reach(row, 0.3), big = row[12] > 2; if (a) a.hurt = 1; late = HOLD; st.shake = Math.max(st.shake, 0.4); flash(p, big ? 1.7 : 1.25, '#ffb52e', 0.18); flash(p, big ? 1 : 0.75, '#ffffff', 0.12); st.fx.emit(13, p, { colors: [GOLD, '#ffffff', a?.color ?? CORAL], speed: 2.6, up: 2.1, size: 0.12, life: 0.45, gravity: 5 }); c?.cheer(0.4); }
    if (kind === 'clang' && row) { const p = reach(row, 0.65); late = HOLD; st.shake = Math.max(st.shake, 0.3); flash(p, 1.5, '#8fe6ff', 0.22); flash(p, 0.8, '#ffffff', 0.14); st.fx.emit(24, p, { colors: ['#ffffff', '#ffe98f', '#8fe6ff'], speed: 3.6, up: 2.9, size: 0.06, life: 0.5, gravity: 8 }); c?.cheer(0.25); }
    if (kind === 'smash' && row) { const p = reach(row, 0.3); if (a) a.hurt = 1; late = 0.16; st.shake = 1; flash(p, 3, '#ffcf3f', 0.34); flash(p, 1.7, '#ffffff', 0.2); st.fx.emit(40, p, { colors: [GOLD, '#ffffff', '#ff8a1f'], speed: 5, up: 3.6, size: 0.17, life: 0.75, gravity: 6 }); st.fx.ring(new V(row[2], 0.05, 0), 2.6, '#ffe48a', 0.7); c?.cheer(1.3); }
    if (kind === 'last' && row) { const p = reach(row, 0.3); late = 0.2; st.shake = 0.9; flash(p, 2.6, '#ffffff', 0.3); st.fx.emit(34, p, { colors: [GOLD, '#ffffff', a?.color ?? CORAL], speed: 4.4, up: 3.2, size: 0.15, life: 0.8, gravity: 4 }); c?.cheer(1.9); }
    if (kind === 'broken' && row) { const p = reach(row, 0.65); flash(p, 2.2, '#8fe6ff', 0.3); st.fx.emit(26, p, { colors: ['#8fe6ff', '#ffffff', '#5fc8ff'], speed: 5, up: 2.4, size: 0.12, life: 0.7, gravity: 7 }); }
    if (kind === 'saved' && row) flash(reach(row, 0.2, 1.9), 1.6, '#5fe36a', 0.3);
    if (kind === 'hay' && row) { const p = new V(row[2], WATER + 0.8, row[3]); st.shake = Math.max(st.shake, 0.4); st.fx.emit(60, p, { colors: ['#ffe08a', '#f2cf63', '#dcb347'], speed: 3, up: 6, size: 0.13, life: 1.6, gravity: 6, drag: 1, flat: 0.25 }); c?.cheer(1.4); }
    if (kind === 'hot' && row) { const p = new V(row[2], WATER, row[3]); st.shake = Math.max(st.shake, 0.4); st.fx.emit(34, p, { colors: ['#ffd257', '#ff8a1f', '#ff5a24'], speed: 2.4, up: 7, size: 0.16, life: 1, gravity: 10 }); st.fx.emit(22, p, { colors: ['#e9dede', '#c9b8bc'], speed: 0.9, up: 3.4, size: 0.34, life: 1.8, gravity: -0.6, drag: 1.6, delay: 0.3 }); st.fx.ring(p, 2.2, '#ffe08a', 0.9); c?.cheer(1.4); }
    if (kind === 'full' && row) st.fx.ring(new V(row[2], 0.05, 0), 1.3, '#ffd23f', 0.6);
    if (kind === 'stun' && row) st.fx.emit(8, reach(row, 0, 1.9), { colors: ['#ffd83a', '#ffffff'], speed: 1.2, up: 1.4, size: 0.08, life: 0.5, gravity: 2 });
    if (kind === 'splash') { const p = row ? new V(row[2], WATER, row[3]) : new V(0, WATER, -6); st.shake = Math.max(st.shake, 0.35); st.fx.emit(46, p, { colors: ['#ffffff', '#c9f6f4', '#8fe6e0'], speed: 2.1, up: 7.5, size: 0.17, life: 1.15, gravity: 11 }); st.fx.emit(26, p, { colors: ['#ffffff', '#dffbf8'], speed: 4, up: 3, size: 0.2, life: 0.8, gravity: 9 }); st.fx.ring(p, 2.2, '#ffffff', 0.9); st.fx.ring(p, 3.6, '#e2fffb', 1.4, 0.18); c?.cheer(1.4); }
    if (kind === 'boss') st.shake = 0.7; if (kind === 'wave' || kind === 'go') c?.cheer(0.8);
    if (kind === 'fall') { c?.cheer(1.2); st.shake = Math.max(st.shake, 0.35); if (row) st.fx.emit(16, new V(row[2], Math.max(0, row[5]), row[3]), { colors: ['#fff3da', '#ffffff'], speed: 2, up: 1.3, size: 0.17, life: 0.6, gravity: 1.5, drag: 2 }); }
    if (kind === 'wrong' && row) st.fx.emit(7, reach(row, 1.1), { colors: ['#8d8a9e', '#c9c6d6'], speed: 1, up: 1, size: 0.12, life: 0.45, gravity: 1 });
    if (kind === 'bomb') boom(row ? reach(row, 1.3) : new V(0, 1.3, -1.3));
    if (kind === 'over') { c?.cheer(1.9); const [x, z] = row ? [row[2], row[3]] : [0, middle]; for (const k of [-1.6, 0, 1.6]) st.fx.emit(46, { x: x + k, y: 0, z: z + Math.abs(k) * 0.3 }, { colors: [GOLD, CORAL, TEAL, '#ffffff', '#ff8fb8', '#8a63e8'], speed: 2.4, up: 8, size: 0.1, life: 2.8, gravity: 4.5, drag: 1.1, flat: 0.25, delay: 0.7 }); }
  }
  return { render, event, stage: st, resize: () => st.resize(), dispose() { if (st.dead) return; hud?.dispose(); if (fight) for (const b of built.values()) { b.p.undo(); b.sun.shadow.dispose?.(); b.sun.dispose?.(); } else place.undo(); for (const a of own) { a.mat.dispose(); a.edge.dispose(); a.skin.skeleton.dispose(); if (!cast.list.includes(a.c)) a.c.dispose(); } cast.dispose(); halo.dispose(); shield.dispose(); for (const g of Object.values(blades)) g.dispose(); st.dispose(); } };
}
