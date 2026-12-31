// Snow & Wakeboard on the big screen: a slope between pines or a bay between palms, seen from behind, one pane for everybody who sits here. Draws the plain
// frames of snow-core.js. Down the slope is -z here and +z in the core.
import { THREE, Stage, createCharacter, at, box, cyl, clamp, damp, roundedBox, pose, rng, randomAvatar, FONT } from './baseball-kit.js';
import { paintSky, painted } from './scenery.js';
import { CSS } from './pane-ui.js';
import { LINE } from './race-scene.js';
import { R, nth, TIMES, SOFT } from './snow-core.js';

const PLUM = '#43306e', TEAL = '#25bcc0', MINT = '#9fe6dc', PINK = '#ff86b4', CORAL = '#ff8f7a', GOLD = '#ffd36b', LILAC = '#c9b2f2', PEACH = '#ffc0a3';
/** The sky from top to bottom, the haze, the light; the snow in the middle, beside it and far out; the pines, their snow, the mountains and the lamps. */
const LOOKS = {
  pine: { sky: [[0, '#5b7fd6'], [0.3, '#8fb4ee'], [0.44, '#d9b8ea'], [0.52, '#ffc4c9'], [0.6, '#ffe3d2'], [1, '#ffe3d2']], fog: 0xe9d3ee, light: { sky: 0xffffff, ground: 0xb9a8e6, ambient: 1.9, sun: 0xfff0dc, power: 1.9 }, snow: ['#e9f1ff', '#cfdcfa', '#bccaf2'], pine: ['#1f8f8a', '#2aa79c'], cap: '#ffffff', hills: ['#a99be0', '#c5b4ee', '#ffffff'], sun: '#fff4d6', lamp: '#fff6da', flakes: '#ffffff' },
  neon: { sky: [[0, '#120c33'], [0.3, '#291b60'], [0.46, '#55308f'], [0.55, '#97468f'], [0.6, '#c9628f'], [1, '#c9628f']], fog: 0x4d3585, light: { sky: 0xcfc9ff, ground: 0x5a49a8, ambient: 1.8, sun: 0xc8d8ff, power: 1.5 }, snow: ['#d5d9ff', '#a9a8ea', '#8580cf'], pine: ['#2f3d86', '#3a4f9e'], cap: '#c9cdfb', hills: ['#3a2a7a', '#4d3a96', '#a9a4ee'], sun: '#fff3fb', lamp: '#7ff5ea', flakes: '#dfe4ff' },
  wake: { sky: [[0, '#5a4fb8'], [0.3, '#a56cc8'], [0.46, '#f394b0'], [0.54, '#ffb99c'], [0.6, '#ffdcb6'], [1, '#ffdcb6']], fog: 0xf5b9b4, light: { sky: 0xfff3f6, ground: 0x8fb8d8, ambient: 2.0, sun: 0xffe0bc, power: 1.7 }, snow: ['#35b9c6', '#2ba3b8', '#2792ae'], pine: ['#2fae9e', '#4fcab4'], cap: '#ffffff', hills: ['#b98ad0', '#d9a3cf', '#f3b9c4'], sun: '#fff0c4', lamp: '#fff6da', flakes: '#ffffff' },
};

export function createSnowScene(canvas, { players, racers, course, gear = 'board' }) {
  const L = LOOKS[course.id] ?? LOOKS.pine, neon = course.id === 'neon', water = course.flat, st = new Stage(canvas, { far: 760, fov: 56 }), { scene, camera, renderer } = st, r = rng(course.id.length * 77 + 5), sky = paintSky(st, L.sky);
  scene.fog = new THREE.Fog(L.fog, 70, 330); st.light({ ...L.light, from: [-26, 34, 14], map: 16 }); st.sun.castShadow = false;

  // ---- the snow: one strip in stretches, brighter where it is groomed
  const tone = L.snow.map((c) => new THREE.Color(c)), snowPaint = new THREE.MeshLambertMaterial({ vertexColors: true }), ROW = 2.5, SIDE = [0, 0.3, 0.6, 0.88, 1, 1.12, 1.35, 1.8, 2.8, 4.6], across = [...SIDE.slice(1).reverse().map((v) => -v), ...SIDE], END = course.flag + 70;
  for (let z0 = -45; z0 < END; z0 += 60) {
    const rows = 60 / ROW + 1, n = across.length, pos = [], col = [], idx = [];
    for (let k = 0; k < rows; k++) { const z = z0 + k * ROW, m = course.mid(z), w = course.width(z);
      across.forEach((a, i) => { const x = m + a * w, out = Math.abs(a), lump = out > 1.2 && !water ? Math.sin(z * 0.21 + i * 2.1) * 0.5 * Math.min(1, out - 1.2) : 0; pos.push(x, course.snow(x, z) + lump + (out > 2 && !water ? (out - 2) * 2.4 : 0), -z);
        const c = tone[out < 0.99 ? 0 : out < 1.3 ? 1 : 2], q = out < 0.99 && Math.round(z / ROW) % 4 === 0 ? (water ? 1.06 : 0.93) : 1; col.push(c.r * q, c.g * q, c.b * q); }); }
    for (let k = 0; k < rows - 1; k++) for (let i = 0; i < n - 1; i++) { const a = k * n + i; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); scene.add(new THREE.Mesh(g, snowPaint));
  }
  const chunks = new Map(), still = (z, list) => { const k = Math.floor(z / 60); if (!chunks.has(k)) chunks.set(k, []); chunks.get(k).push(...list); };
  const pine = (x, y, z, k) => { const p = [[cyl(0.22 * k, 0.3 * k, 1.2 * k, x, y + 0.5 * k, z, 7), PLUM]]; for (let i = 0; i < 3; i++) { const s = (1.9 - i * 0.48) * k, h = y + (1.7 + i * 1.25) * k; p.push([new THREE.ConeGeometry(s, 2 * k, 8).translate(x, h, z), L.pine[i % 2]], [new THREE.ConeGeometry(s * 0.62, 0.95 * k, 8).translate(x, h + 0.56 * k, z), L.cap]); } return p; };
  const palm = (x, z, k) => { const h = 7.5 * k, p = [[cyl(3.2 * k, 4.4 * k, 1, x, 0.1, z, 16), '#ffe6cf']]; let tx = x, ty = 0.4; for (let i = 0; i < 5; i++) { p.push([at(cyl(0.2, 0.26, h / 5 + 0.1, 0, 0, 0, 7), tx, ty + h / 10, z, 0, 0, -i * 0.05), LILAC]); tx += i * 0.05 * h / 5; ty += h / 5; } for (let i = 0; i < 7; i++) p.push([new THREE.ConeGeometry(0.5, 3.4, 4).scale(1, 1, 0.25).translate(0, 1.7, 0).rotateX(1.95).rotateY(i / 7 * 6.28).translate(tx, ty, z), L.pine[i % 2]]); return p; };
  if (water) for (let z = -20; z < END; z += 17) for (const s of [-1, 1]) still(z, palm(course.mid(z) + s * (course.width(z) + SOFT + 6 + r() * 16), -z, 0.85 + r() * 0.5));
  else for (let z = -30; z < END; z += 5.2) for (const s of [-1, 1]) { const w = course.width(z), x = course.mid(z) + s * (w + SOFT + 2.5 + r() ** 1.6 * 26); still(z, pine(x, course.snow(x, z) - 0.3, -z, 0.85 + r() * 0.75)); }
  // poles along both sides, so that the way is plain from afar: pink on the right, teal on the left
  for (let z = 6; z < course.flag; z += 12) for (const s of [-1, 1]) { const x = course.mid(z) + s * (course.width(z) + 0.7), y = course.snow(x, z), c = s > 0 ? PINK : TEAL; if (water) still(z, [[new THREE.SphereGeometry(0.45, 12, 9).translate(x, 0.15, -z), s > 0 ? PINK : GOLD], [cyl(0.12, 0.12, 0.5, x, 0.65, -z, 8), '#ffffff']]); else still(z, [[cyl(0.07, 0.07, 1.7, x, y + 0.8, -z, 6), '#ffffff'], [cyl(0.11, 0.11, 0.5, x, y + 1.5, -z, 8), c]]); }
  // jumps: a wedge of packed snow with a bright lip and arrows to it
  const word = (text, w, h, color, back) => { const map = painted(512, Math.round(512 * h / w), (g, a, b) => { g.fillStyle = back; g.beginPath(); g.roundRect(4, 4, a - 8, b - 8, b * 0.3); g.fill(); g.fillStyle = color; g.font = `800 ${b * 0.62}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, a / 2, b * 0.54, a * 0.9); }), mat = new THREE.MeshBasicMaterial({ map, transparent: true }); mat.userData.textures = [map]; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); scene.add(m); return m; };
  const wedge = (j) => { const n = 7, p = [], put = (x, y, z) => { p.push(x, y, -z); }, top = (x, i) => { const z = j.z + j.len * i / n; return [x, course.snow(x, z) + j.h * (i / n) ** 1.5 + 0.03, z]; }, low = (x, i) => { const z = j.z + j.len * i / n; return [x, course.snow(x, z) - 0.5, z]; }, a = j.x - j.w / 2, b = j.x + j.w / 2, quad = (q, s, t, u) => { put(...q); put(...s); put(...t); put(...q); put(...t); put(...u); };
    for (let i = 0; i < n; i++) { quad(top(a, i), top(b, i), top(b, i + 1), top(a, i + 1)); quad(low(a, i), top(a, i), top(a, i + 1), low(a, i + 1)); quad(top(b, i), low(b, i), low(b, i + 1), top(b, i + 1)); } quad(low(b, n), low(a, n), top(a, n), top(b, n));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; };
  const ice = new THREE.MeshLambertMaterial({ color: water ? '#fff1e2' : neon ? '#8f8df0' : '#bfe9f5', side: THREE.DoubleSide }), arrow = new THREE.MeshBasicMaterial({ color: neon ? '#ff7ac0' : '#ff8f7a', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  for (const j of course.jumps) {
    scene.add(new THREE.Mesh(wedge(j), ice)); const lip = j.z + j.len, y = course.ground(j.x, lip), k = 0.32;
    for (const u of [0.25, 0.55]) { const s = new THREE.Shape(); s.moveTo(-1.3, 0); s.lineTo(0, 1.1); s.lineTo(1.3, 0); s.lineTo(1.3, 0.7); s.lineTo(0, 1.8); s.lineTo(-1.3, 0.7); const z = j.z + j.len * u, m = new THREE.Mesh(new THREE.ShapeGeometry(s), arrow), y0 = course.ground(j.x, z), y1 = course.ground(j.x, z + 1); m.position.set(j.x, y0 + 0.08, -z); m.rotation.x = -Math.PI / 2 + Math.atan(y1 - y0); scene.add(m); }
    still(lip, [[box(j.w, k, k, j.x, y - 0.1, -lip), neon ? '#7ff5ea' : CORAL], ...[-1, 1].map((s) => [cyl(0.1, 0.1, 1.5, j.x + s * (j.w / 2 + 0.1), y + 0.4, -lip, 8), GOLD])]);
  }
  // gates: two poles with a banner to ride under
  for (const q of course.gates) { const c = q.i % 2 ? TEAL : PINK, y = course.snow(q.x, q.z); for (const s of [-1, 1]) { const x = q.x + s * q.w / 2; still(q.z, [[cyl(0.13, 0.13, 3.4, x, course.snow(x, q.z) + 1.6, -q.z, 10), '#ffffff'], [new THREE.SphereGeometry(0.26, 12, 9).translate(x, y + 3.35, -q.z), c]]); } still(q.z, [[roundedBox(q.w, 0.75, 0.12, 0.05, 2).translate(q.x, y + 2.85, -q.z), c], ...[-1, 0, 1].map((i) => [at(new THREE.ConeGeometry(0.24, 0.36, 3), q.x + i * 1.5, y + 2.85, -q.z + 0.09, 0, 0, Math.PI), '#ffffff'])]); }
  for (const b of course.blocks) { const y = course.snow(b.x, b.z), z = -b.z;
    if (b.kind === 'man' && water) still(b.z, [[at(new THREE.TorusGeometry(0.75, 0.34, 10, 22).rotateX(Math.PI / 2), b.x, 0.22, z), CORAL], [new THREE.ConeGeometry(0.7, 2.3, 16).translate(b.x, 1.35, z), '#ffffff'], [cyl(0.36, 0.5, 0.5, b.x, 1.3, z, 16), PINK], [new THREE.SphereGeometry(0.24, 12, 9).translate(b.x, 2.6, z), GOLD]]);
    else if (b.kind === 'man') still(b.z, [[new THREE.SphereGeometry(0.85, 16, 12).translate(b.x, y + 0.65, z), '#ffffff'], [new THREE.SphereGeometry(0.58, 16, 12).translate(b.x, y + 1.65, z), '#ffffff'], [new THREE.SphereGeometry(0.4, 14, 10).translate(b.x, y + 2.35, z), '#ffffff'], [at(new THREE.ConeGeometry(0.09, 0.5, 8), b.x, y + 2.35, z + 0.6, Math.PI / 2), CORAL], ...[-1, 1].map((s) => [new THREE.SphereGeometry(0.06, 8, 6).translate(b.x + s * 0.15, y + 2.47, z + 0.36), '#2b1b4d']), [cyl(0.62, 0.62, 0.2, b.x, y + 2.02, z, 16), PINK], [cyl(0.5, 0.5, 0.08, b.x, y + 2.66, z, 16), PLUM], [cyl(0.32, 0.34, 0.5, b.x, y + 2.9, z, 16), PLUM]]);
    else { for (let i = 0; i < 8; i++) { const w = b.half * 2 / 8; still(b.z, [[at(cyl(0.42, 0.42, w, 0, 0, 0, 12), b.x - b.half + w * (i + 0.5), y + 0.28, z, 0, 0, Math.PI / 2), i % 2 ? '#ffffff' : CORAL]]); } } }
  // the cable that pulls everybody over the water, or the lift, with chairs that hang still
  if (water) { for (let z = -20; z < END; z += 40) { const m = course.mid(z), w = course.width(z) + 2.2; still(z, [...[-1, 1].map((s) => [cyl(0.24, 0.34, 11, m + s * w, 5, -z, 10), PLUM]), [box(w * 2 + 0.6, 0.3, 0.3, m, 10.4, -z), TEAL]]); for (const s of [-1, 1]) { const o = new THREE.Object3D(), n = z + 40, m2 = course.mid(n), dx = m2 - m, len = Math.hypot(dx, 40); o.position.set(m + s * 2, 10.2, -z); o.lookAt(m2 + s * 2, 10.2, -n); o.updateMatrix(); still(z, [[cyl(0.06, 0.06, len, 0, len / 2, 0, 5).rotateX(Math.PI / 2).applyMatrix4(o.matrix), PLUM]]); } } }
  else { const pts = []; for (let z = -20; z < END; z += 44) { const x = course.mid(z) + course.width(z) + SOFT + 9, y = course.snow(x, z); pts.push([x, y + 9.4, -z]); still(z, [[cyl(0.24, 0.34, 10.6, x, y + 4.4, -z, 10), TEAL], [box(3.4, 0.24, 0.3, x, y + 9.6, -z), PLUM]]); }
    for (let i = 1; i < pts.length; i++) { const [a, b, c] = pts[i - 1], [d, e, f] = pts[i], len = Math.hypot(d - a, e - b, f - c), g = new THREE.CylinderGeometry(0.05, 0.05, len, 5).translate(0, len / 2, 0).rotateX(Math.PI / 2); const o = new THREE.Object3D(); o.position.set(a + 1.5, b, c); o.lookAt(d + 1.5, e, f); o.updateMatrix(); still(-c, [[g.applyMatrix4(o.matrix), PLUM]]);
      for (const u of [0.3, 0.75]) { const x = a + (d - a) * u + 1.5, y = b + (e - b) * u, z = c + (f - c) * u; still(-z, [[cyl(0.05, 0.05, 1.7, x, y - 0.85, z, 6), PLUM], [roundedBox(1.7, 0.16, 0.7, 0.07, 2).translate(x, y - 1.75, z), i % 2 ? PINK : GOLD], [roundedBox(1.7, 0.8, 0.14, 0.06, 2).translate(x, y - 1.35, z + 0.32), i % 2 ? PINK : GOLD]]); } } }
  // the way out and the way home
  const arch = (z, text) => { const m = course.mid(z), y = course.fall(z), w = 7.2; still(z, [...[-1, 1].map((s) => [cyl(0.42, 0.5, 6.6, m + s * w, y + 3.1, -z, 14), CORAL]), [box(w * 2 + 0.8, 0.5, 0.6, m, y + 6.4, -z), PLUM]]); word(text, 9, 1.9, '#fff', PLUM).position.set(m, y + 5.2, -z + 0.4); };
  arch(3.5, 'START'); arch(course.flag, 'FINISH'); { const z = course.flag, m = course.mid(z); still(z, Array.from({ length: 26 }, (_, i) => [box(1.1, 0.06, 1.1, m - 6.6 + (i % 13) * 1.1, course.snow(m, z + (i < 13 ? -0.55 : 0.55)) + 0.05, -z + (i < 13 ? 0.55 : -0.55)), (i + (i < 13 ? 0 : 1)) % 2 ? PLUM : '#ffffff'])); }
  { // huts at the end
    const z = course.flag + 44; for (const [dx, c] of [[-15, PINK], [0, PEACH], [15, TEAL]]) { const x = course.mid(z) + dx, y = course.fall(z); still(z, [...(water ? [[box(13, 1, 12, x, 0.1, -z), '#ffe6cf']] : []), [box(8, 4.4, 6, x, y + 2, -z), c], [at(new THREE.ConeGeometry(6.6, 3.4, 4), x, y + 5.8, -z, 0, Math.PI / 4), '#ffffff'], [box(1.5, 2.6, 0.2, x, y + 1.2, -z + 3.05), PLUM], ...[-2.5, 2.5].map((q) => [box(1.4, 1.3, 0.2, x + q, y + 2.4, -z + 3.05), '#fff0b8'])]); } }
  if (neon) for (let z = 20; z < course.flag; z += 24) { const m = course.mid(z), w = course.width(z) + 1.6; for (const s of [-1, 1]) { const x = m + s * w, y = course.snow(x, z), c = s > 0 ? '#ff7ac0' : '#5ff0e6', g = new THREE.Mesh(roundedBox(0.28, 5.4, 0.28, 0.1, 2), new THREE.MeshBasicMaterial({ color: c })); g.position.set(x, y + 2.6, -z); scene.add(g); } }
  for (const list of chunks.values()) st.solid(list);
  if (water) { const n = 420, m = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.6, 0.13).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#d9fbff', transparent: true, opacity: 0.5, depthWrite: false }), n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { const z = -30 + i / n * (END + 20); o.position.set(course.mid(z) + (r() - 0.5) * 56, 0.03, -z); o.scale.set(0.4 + r() * 1.3, 1, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.frustumCulled = false; scene.add(m); }
  // far away: mountains, a sun or moon, falling snow. They go along with whoever is shown.
  const back = new THREE.Group(), hills = []; for (let i = 0; i < 13; i++) { const x = -330 + i * 55 + (r() - 0.5) * 30, h = 70 + r() * 80, w = 60 + r() * 40, z = -430 - r() * 60, c = L.hills[i % 2]; hills.push([new THREE.ConeGeometry(w, h, 6).rotateY(r() * 3).translate(x, h / 2 - 50, z), c], [new THREE.ConeGeometry(w * 0.36, h * 0.36, 6).rotateY(r() * 3).translate(x, h * 0.83 - 50, z + 1), L.hills[2]]); }
  { const paint = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false }), m = st.solid(hills, { material: paint, parent: back, flat: true }); m.frustumCulled = false; const sun = new THREE.Mesh(new THREE.CircleGeometry(neon ? 16 : 24, 40), new THREE.MeshBasicMaterial({ color: L.sun, fog: false })); sun.position.set(90, neon ? 120 : 74, -520); back.add(sun); } scene.add(back);
  const FL = 420, drift = new Float32Array(FL * 3); for (let i = 0; i < FL * 3; i++) drift[i] = r(); const flakes = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: L.flakes, size: 0.16, transparent: true, opacity: 0.85, depthWrite: false })); flakes.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FL * 3), 3)); flakes.frustumCulled = false; scene.add(flakes);
  function snowfall(t) { const p = flakes.geometry.attributes.position, box3 = [44, 22, 44], c = camera.position; for (let i = 0; i < FL; i++) { const f = [drift[i * 3] * 44 + Math.sin(t * 0.8 + i) * 0.6, drift[i * 3 + 1] * 22 - t * 2.6, drift[i * 3 + 2] * 44], o = [c.x, c.y, c.z]; for (let q = 0; q < 3; q++) p.array[i * 3 + q] = o[q] + ((((f[q] - o[q]) % box3[q]) + box3[q]) % box3[q]) - box3[q] / 2; } p.needsUpdate = true; }

  // ---- the racers. Each stands on a board or on skis; the whole of it follows the slope and leans.
  const shade = new THREE.CircleGeometry(0.6, 22).rotateX(-Math.PI / 2), hoop = new THREE.RingGeometry(0.66, 0.84, 26).rotateX(-Math.PI / 2);
  const tag = (name, color) => { const map = painted(256, 64, (g) => { g.font = `800 38px ${FONT}`; const w = Math.min(244, g.measureText(name).width + 34); g.fillStyle = '#1c1530d0'; g.beginPath(); g.roundRect(128 - w / 2, 4, w, 56, 28); g.fill(); g.lineWidth = 5; g.strokeStyle = color; g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 128, 34, 226); }), mat = new THREE.SpriteMaterial({ map, depthTest: false, transparent: true }); mat.userData.textures = [map]; const s = new THREE.Sprite(mat); s.renderOrder = 40; scene.add(s); return s; };
  const planks = (color) => (gear === 'ski' ? [-1, 1].flatMap((s) => [[roundedBox(0.17, 0.06, 1.9, 0.03, 2).translate(s * 0.17, 0.04, 0.1), color], [at(roundedBox(0.17, 0.06, 0.42, 0.03, 2), s * 0.17, 0.12, 1.2, -0.45), color], [box(0.14, 0.08, 0.4, s * 0.17, 0.1, 0), '#ffffff']]) : [[roundedBox(0.42, 0.07, 1.6, 0.035, 2).translate(0, 0.04, 0), color], ...[-1, 1].map((s) => [at(roundedBox(0.42, 0.07, 0.42, 0.035, 2), 0, 0.11, s * 0.95, -s * 0.42), color]), ...[-1, 1].map((s) => [box(0.44, 0.03, 0.16, 0, 0.085, s * 0.3), '#ffffff'])]);
  const cast = racers.map((a) => {
    const c = createCharacter(a.who >= 0 ? players[a.who].avatar : { ...randomAvatar(r, { full: true }), shirt: a.color }, a.color), all = new THREE.Group(), tilt = new THREE.Group(); all.rotation.order = 'YXZ'; all.add(tilt); tilt.add(c.group); st.solid(planks(a.color), { parent: tilt }); c.group.position.set(0, 0.07, 0); c.group.rotation.y = gear === 'ski' ? 0 : 1.15; scene.add(all);
    const under = new THREE.Mesh(shade, new THREE.MeshBasicMaterial({ color: '#3a2a6a', transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8 })), ring = new THREE.Mesh(hoop, new THREE.MeshBasicMaterial({ color: a.color, transparent: true, opacity: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8 })); scene.add(under, ring);
    const pole = gear === 'ski' && !water ? [-1, 1].map((s) => { const m = st.solid([[cyl(0.03, 0.03, 1.15, 0, -0.5, 0, 6), '#ffffff'], [cyl(0.09, 0.09, 0.03, 0, -0.98, 0, 10), a.color]], { parent: tilt }); m.position.set(s * 0.48, 0.92, 0.16); m.rotation.x = 0.7; return m; }) : [];
    const rope = water ? new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 5).translate(0, 0.5, 0).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff6ec' })) : null; if (rope) scene.add(rope);
    return { rope, a, c, all, tilt, pole, under, ring, tag: tag(a.name.slice(0, 12), a.color), look: JSON.stringify(a.who >= 0 ? players[a.who].avatar : null), dir: 0, pitch: 0, x: 0, y: 0, z: 0, row: null, near: true, squash: 0, spray: 0, tumble: 0 };
  });
  function racer(m, row, t, dt) {
    const { c } = m, x = row[R.x], y = row[R.y], z = -row[R.z], speed = Math.hypot(row[R.vx], row[R.vz]), air = row[R.air] > 0.5, stun = row[R.stun] > 0.5, home = row[R.done] > 0.5; m.x = x; m.y = y; m.z = z; m.row = row; m.speed = speed;
    if (m.a.who >= 0) { const look = JSON.stringify(players[m.a.who].avatar); if (look !== m.look) { m.look = look; c.setAvatar(players[m.a.who].avatar); } }
    const lean = row[R.lean], steep = course.steep(row[R.z]), want = home && speed < 3 ? Math.PI : speed > 0.5 ? Math.atan2(row[R.vx], row[R.vz]) : 0; m.dir += Math.atan2(Math.sin(want - m.dir), Math.cos(want - m.dir)) * damp(home ? 4 : 10, dt);
    m.pitch += ((air ? clamp(-row[R.vy] * 0.03, -0.35, 0.5) : Math.atan(steep) * Math.cos(m.dir)) - m.pitch) * damp(air ? 4 : 14, dt); m.tumble = stun ? m.tumble + dt * 9 : 0; m.squash = Math.max(0, m.squash - dt * 4.5);
    m.all.position.set(x, y, z); m.all.rotation.set(m.pitch, Math.PI - m.dir + (row[R.spin] > 0 ? (1 - row[R.spin]) * Math.PI * 2 : 0) + Math.sin(m.tumble) * (stun ? 0.9 : 0), 0); m.tilt.rotation.z = lean * (air ? 0.2 : 0.5); m.all.scale.set(1 + m.squash * 0.1, 1 - m.squash * 0.16, 1 + m.squash * 0.1);
    if (m.rope) { m.pulled = !home && !stun; const ahead = -z + 13; m.rope.position.set(x, y + 1.1, z - 0.35); m.rope.lookAt(course.mid(ahead) + (m.a.i % 2 ? 2 : -2), 10.1, -ahead); m.rope.scale.z = Math.hypot(course.mid(ahead) - x, 9 - y, 13); }
    if (!m.near) return;
    const low = air ? 0.62 : 0.4 + Math.abs(lean) * 0.18 + (row[R.boost] ? 0.14 : 0), bend = gear === 'ski' ? [[low * 0.55, -0.05], [low * 0.55, 0.05]] : [[0.22, -0.34], [0.22, 0.34]];
    if (home && speed < 6) pose(c, { right: [-0.5, 1.5 + Math.sin(t * 9) * 0.12, 0.1], left: [0.5, 1.5 - Math.sin(t * 9) * 0.12, 0.1], lift: 0, drop: 0, head: [-0.12, 0] });
    else if (stun) pose(c, { right: [-0.7, 1.35, 0.1], left: [0.7, 1.3, 0.1], legs: [[0.3, -0.3], [-0.2, 0.3]], drop: 0.05 });
    else if (row[R.spin] > 0) pose(c, { lean: 0.5, right: [-0.3, 0.5, 0.35], left: [0.62, 1.3, -0.1], legs: bend, drop: 0.16, head: [-0.3, 0] });
    else if (water) { const h = air ? 1.25 : 1.05, q = gear === 'ski' ? 0 : -0.75; pose(c, { lean: -0.18, turn: q, right: [-0.12 + q * -0.1, h, 0.5], left: [0.16 + q * -0.1, h, 0.5], legs: bend, drop: 0.12, head: [0, q * 0.4] }); }
    else if (gear === 'ski') pose(c, { lean: low, right: [-0.46, air ? 1.1 : 0.8, 0.3], left: [0.46, air ? 1.1 : 0.8, 0.3], legs: bend, drop: 0.08 + low * 0.1, head: [-low * 0.7, 0] });
    else pose(c, { lean: low * 0.6, turn: -0.5, right: [-0.72, air ? 1.25 : 0.95 - lean * 0.2, 0.05], left: [0.72, air ? 1.25 : 0.95 + lean * 0.2, 0.05], legs: bend, drop: 0.12, head: [-low * 0.3, -0.6] });
    m.spray -= dt; if (!air && !home && speed > 8 && m.spray < 0 && (water || Math.abs(lean) > 0.35 || row[R.boost] || Math.abs(x - course.mid(-z)) > course.width(-z))) { m.spray = 0.05; st.fx.emit(2, { x: x - lean * 0.3, y: y + 0.1, z: z + 0.7 }, { colors: row[R.boost] ? [GOLD, '#fff', PINK] : ['#fff', '#e6ecff'], speed: 2.2, up: 2, size: 0.1, life: 0.45, gravity: 6 }); }
  }

  // ---- the panes
  const ui = document.createElement('div'); ui.className = 'kart-ui race-ui'; const css = document.createElement('style'); css.textContent = CSS + LINE; ui.append(css); canvas.after(ui);
  const el = (cls, parent = ui, tagName = 'div') => { const e = document.createElement(tagName); e.className = cls; parent.append(e); return e; }, count = el('count t'), late = el('late t'), rank = el('rank', ui, 'ul');
  let ranked = '', fits = 8, panes = [], shown = '', W = 1, H1 = 1, lastCount = -1, frames = 0;
  const say = (e, text) => { if (e.textContent !== text) e.textContent = text; };
  function layout(view) {
    const old = new Map(panes.map((p) => [p.k, p.cam])); for (const p of panes) p.el.remove(); const n = view.length, [cols, rows] = n <= 1 ? [1, 1] : n === 2 ? (W > H1 * 1.1 ? [2, 1] : [1, 2]) : n <= 4 ? [2, 2] : n <= 6 ? [3, 2] : [4, 2];
    panes = view.map((k, i) => {
      const w = W / cols, h = H1 / rows, x = (i % cols) * w, y = Math.floor(i / cols) * h, e = el(cols > 1 && i % cols >= cols / 2 ? 'pane r' : 'pane'), u = clamp(Math.min(h / 760, w / 900), 0.42, 1.25); if (y + h > H1 - 4 && x + w > W - 480) e.classList.add('low');
      e.style.cssText = `--me:${racers[k].color};left:${x}px;top:${y}px;width:${w}px;height:${h}px;--u:${u}px`; const top = el('lap', e), who = el('who', top); who.textContent = racers[k].name.slice(0, 14); who.style.display = n > 1 ? '' : 'none';
      const way = el('way', e), dots = racers.map((a) => { const d = el(a.i === k ? 'me' : '', way, 'i'); d.style.setProperty('--c', a.color); return d; }); el('t', way, 'b').textContent = '⚑';
      return { k, x, y, w, h, el: e, place: el('place t', e), big: el('big t', e), dots, cam: old.get(k) ?? null };
    });
    const free = cols * rows > n; rank.style.display = free ? '' : 'none'; ranked = ''; // three, five or seven people: the empty place says how everybody is doing, above the code of the room
    if (free) { const w = W / cols, h = H1 / rows, room = h - 90; fits = clamp(Math.floor(room / 30), 3, 8); const z = clamp(room / (fits * 36), 0.7, 1.5); rank.style.zoom = z; rank.style.width = `${Math.min(300, w * 0.7 / z)}px`; rank.style.left = `${(W - w / 2) / z - Math.min(300, w * 0.7 / z) / 2}px`; rank.style.top = `${(H1 - h + 14) / z}px`; }
    ui.classList.toggle('many', n > 1); shown = view.join() + `/${W}x${H1}`; if (n > 3) resize();
  }
  function follow(p, dt, f) {
    const m = cast[p.k], home = m.row[R.done] > 0.5, z = -m.z, fast = m.row[R.boost] > 0.5; if (!p.cam || Math.abs(m.z - p.cam.z) > 30) p.cam = { x: m.x, y: m.y, z: m.z, dir: 0, fov: 56 };
    const c = p.cam; c.x += (m.x - c.x) * damp(6, dt); c.z = m.z; const up = m.y - c.y; c.y += up * damp(Math.abs(up) > 2.4 || m.row[R.air] < 0.5 ? 9 : 5, dt); c.dir += (clamp(m.dir, -0.8, 0.8) * 0.45 - c.dir) * damp(3, dt); c.fov += ((fast ? 64 : 56) - c.fov) * damp(4, dt);
    const tall = p.w / p.h < 1 ? 1.25 : 1, shake = p.shake = Math.max(0, (p.shake ?? 0) - dt * 2.4), s = shake * shake * 0.25, b = (home ? 6.4 : 7.6) * tall, g = course.steep(z), sd = Math.sin(c.dir), cd = Math.cos(c.dir);
    camera.position.set(c.x - sd * b + Math.sin(f.t * 60) * s, c.y + b * g + (home ? 1.8 : 2.7) + Math.cos(f.t * 47) * s, c.z + cd * b); camera.lookAt(c.x + sd * 9, c.y + (home ? 1 : 0.4) - (home ? 0 : 9 * g), c.z - (home ? 0 : cd * 9)); camera.rotateZ(-c.dir * 0.12);
    camera.aspect = p.w / p.h; camera.fov = c.fov * (tall > 1 ? 1.15 : 1); camera.updateProjectionMatrix(); back.position.set(camera.position.x, camera.position.y - 60, camera.position.z);
  }
  const flash = (k, text, color = GOLD) => { const p = panes.find((q) => q.k === k); if (!p) return; p.big.textContent = text; p.big.style.color = color; p.big.classList.remove('go'); void p.big.offsetWidth; p.big.classList.add('go'); };
  function resize() { st.resize(); if (panes.length > 3) renderer.setPixelRatio(renderer.getPixelRatio() * (panes.length > 4 ? 0.8 : 0.88)); W = canvas.clientWidth || canvas.width || 1280; H1 = canvas.clientHeight || canvas.height || 720; ui.style.cssText = `left:${canvas.offsetLeft}px;top:${canvas.offsetTop}px;right:auto;bottom:auto;width:${W}px;height:${H1}px`; const own = getComputedStyle(canvas); if (own.position === 'fixed') ui.style.position = 'fixed'; if (own.zIndex !== 'auto') ui.style.zIndex = own.zIndex; }
  resize();
  const point = (m, y = m.y) => ({ x: m.x, y, z: m.z });
  return {
    stage: st,
    event(kind, text, who) {
      const m = cast[who];
      if (kind === 'go') for (const p of panes) flash(p.k, 'GO!', MINT);
      if (!m) return;
      if (kind === 'land') { m.squash = 1; if (m.near) st.fx.emit(9, point(m), { colors: ['#fff', '#e6ecff'], speed: 3, up: 1.6, size: 0.12, life: 0.45 }); }
      if (kind === 'clean') { flash(who, Number(text) > 1 ? 'Double trick!' : 'Trick!', GOLD); st.fx.ring(point(m), 2.6, GOLD, 0.5); }
      if (kind === 'gate' && m.a.who >= 0) { st.fx.emit(10, point(m, m.y + 1.6), { colors: [GOLD, MINT, '#fff'], speed: 3, up: 3, size: 0.14, life: 0.5 }); if (Number(text) > 1) flash(who, `${text} gates in a row!`, MINT); }
      if (kind === 'hit') { const p = panes.find((q) => q.k === who); if (p) p.shake = 1; st.fx.emit(20, point(m, m.y + 0.9), { colors: ['#fff', '#e6ecff', '#fff'], speed: 4, up: 4, size: 0.15, life: 0.6 }); flash(who, 'Bonk!', CORAL); }
      if (kind === 'home') { for (const s of [-1, 1]) st.fx.emit(26, { x: m.x + s * 3, y: m.y + 2.5, z: m.z }, { colors: [PINK, GOLD, MINT, '#fff', LILAC], speed: 3, up: 6, size: 0.16, life: 2.2, gravity: 4, drag: 1.2, flat: 0.3 }); flash(who, `${nth(m.row?.[R.place] ?? 1)} place!`); }
    },
    render(f, dt) {
      frames++; if (shown !== f.view.join() + `/${W}x${H1}`) layout(f.view); st.time += dt; st.fx.update(dt, { x: 0, y: 0 }); if (st.tune()) resize();
      for (const row of f.r) { const m = cast[Math.round(row[0])]; if (m) { m.near = !m.row || !panes[0]?.cam || panes.some((p) => p.cam && Math.abs(m.z - p.cam.z) < 60); racer(m, row, st.time, dt); } }
      for (const m of cast) if (m.row) { const g = course.ground(m.x, -m.z), high = clamp((m.y - g) / 4, 0, 1), s = 1 + high * 0.4, tip = -Math.atan(course.steep(-m.z)); for (const q of [m.under, m.ring]) { q.position.set(m.x, g + 0.05, m.z); q.rotation.x = tip; q.scale.set(s, 1, s); } m.under.material.opacity = 0.42 - high * 0.14; m.air = high > 0.12 && m.a.who >= 0; }
      const many = panes.length > 1; renderer.setScissorTest(many); if (panes.length % 2 && many) { renderer.setViewport(0, 0, W, H1); renderer.setScissor(0, 0, W, H1); renderer.setClearColor(0x3a2a66, 1); renderer.clear(); }
      const see = panes.length > 4 ? 40 : panes.length > 2 ? 60 : 110; flakes.visible = panes.length < 5 && !water;
      for (const p of panes) {
        follow(p, dt, f); if (flakes.visible) snowfall(st.time); const y = H1 - p.y - p.h; renderer.setViewport(p.x, y, p.w, p.h); if (many) renderer.setScissor(p.x, y, p.w, p.h);
        for (const m of cast) if (m.row) { const d = Math.hypot(m.x - camera.position.x, m.z - camera.position.z), own = m.a.i === p.k, inWay = !own && m.z > cast[p.k].z + 1.4 && d < 6; m.all.visible = own || d < see && !inWay; if (own && m.row[R.safe] > 0.5 && m.row[R.stun] < 0.5 && Math.sin(st.time * 26) > 0.5) m.all.visible = false; m.under.visible = own || d < see && !inWay; if (m.rope) m.rope.visible = m.pulled && m.all.visible && (own || d < 40 && m.z < cast[p.k].z); m.ring.visible = m.air && m.under.visible; m.tag.visible = m.all.visible && (!own || panes.length < 2 && f.ph === 'intro') && d < 55; const k = clamp(d * 0.075, 0.75, 2.8); m.tag.scale.set(k * 2.3, k * 0.58, 1); m.tag.position.set(m.x, m.y + 2.45 + k * 0.2, m.z); }
        renderer.render(scene, camera);
        if (frames % 3 === 0) {
          const row = cast[p.k].row, n = Math.round(row[R.place]), th = nth(n); if (p.said !== th + f.ph) { p.said = th + f.ph; p.place.innerHTML = f.ph === 'intro' ? '' : `${n}<small>${th.slice(String(n).length)}</small>`; p.place.style.color = n === 1 ? GOLD : n === 2 ? '#e8eef7' : n === 3 ? '#ffb48f' : '#fff6e3'; }
          for (const m of cast) if (m.row) p.dots[m.a.i].style.left = `${(clamp(-m.z / course.flag, 0, 1) * 100).toFixed(1)}%`;
        }
      }
      if (rank.style.display !== 'none' && frames % 10 === 0) { const all = cast.filter((m) => m.row).sort((a, b) => a.row[R.place] - b.row[R.place]), list = all.filter((m, i) => m.a.who >= 0 || all.slice(0, i).filter((q) => q.a.who < 0).length < fits - players.length), key = list.map((m) => m.a.i + ':' + m.row[R.place]).join() + f.ph; if (key !== ranked && f.ph !== 'intro') { ranked = key; rank.replaceChildren(...list.map((m) => { const li = document.createElement('li'), dot = document.createElement('i'), name = document.createElement('span'); li.className = m.a.who >= 0 ? 'real' : 'cpu'; li.style.setProperty('--c', m.a.color); dot.style.background = m.a.color; name.textContent = m.a.name.slice(0, 12); li.append(String(Math.round(m.row[R.place])), dot, name); return li; })); } }
      if (f.count !== lastCount) { lastCount = f.count; say(count, f.ph === 'intro' && f.count <= 3 && f.count > 0 ? String(f.count) : ''); }
      say(late, f.ph === 'race' && f.left >= 0 && f.left <= TIMES.LAST - 2 ? `Race ends in ${Math.ceil(f.left)}` : '');
    },
    resize() { resize(); shown = ''; },
    dispose() { ui.remove(); cast.forEach((m) => { m.c.dispose(); }); sky(); st.dispose(); },
  };
}
