// The worlds around the kart tracks (four here, four more in kart-worlds.js): sky, light, land, road, fences and everything beside it. Our own design.
// Everything that stands still is merged per square of the map, so that a pane only draws what it sees.
import { THREE, at, box, cyl, clamp, lerp, smooth, roundedBox, mergeColored, rng, FONT } from './baseball-kit.js';
import { painted } from './scenery.js';
import { noise2 } from '../scene-util.js';
import { TREES } from '../scene-trees.js';
import { WORLDS } from './kart-worlds.js';
import { buildSecret, bigRampGate } from './kart-secret.js';

const TAU = Math.PI * 2;
const LOOK = {
  day: { sky: [0xffd0de, 0xa4e4ea, 0x3fb8d8], sun: [-0.45, 0.62, 0.4], disc: 0xffe9a0, fog: [0xffd8e2, 150, 620], hemi: [0xe8f6ff, 0x9cc47a, 1.6], light: [0xfff1cf, 2.3], ground: [0x55b340, 0x7ccf55], cloud: [0xffffff, 0x9fb8d0],
    dust: ['#cdb98f', '#e6d7b0', '#a9cf7a'], road: 0xffffff, blob: 0.4 },
  night: { sky: [0x7a3ab8, 0x2a1b70, 0x0a0a30], sun: [0.35, 0.6, -0.5], disc: 0xfff0cf, fog: [0x3a2378, 90, 520], hemi: [0xbdb2ff, 0x5a3c9a, 1.9], light: [0xcfd0ff, 1.3], ground: [0x1d1d42, 0x25255a], cloud: [0x5a3f9e, 0x2a1d60],
    dust: ['#7f88c9', '#a9a4ff', '#5fe3ff'], road: 0xffffff, blob: 0.55, stars: 1 },
  sunset: { sky: [0xffcf9e, 0xff7fb6, 0x5a4fc8], sun: [-0.62, 0.42, -0.3], disc: 0xfff2b0, fog: [0xffb3ae, 160, 760], hemi: [0xffe6cf, 0xd99a6a, 1.55], light: [0xffd9a0, 2.4], ground: [0xf0cf8c, 0xffe6b0], cloud: [0xffe3c9, 0xd98a7a],
    dust: ['#f3d9a0', '#ffe9c0', '#dcb878'], road: 0xffffff, blob: 0.42 },
  space: { sky: [0xff9fd6, 0x8a4fd0, 0x2a1566], sun: [0.4, 0.7, 0.35], disc: 0xfff6d0, fog: [0xc77adf, 170, 760], hemi: [0xffe6fb, 0xc08af0, 1.8], light: [0xfff3e0, 1.9], ground: [0xffffff, 0xffffff], cloud: [0xffc4ea, 0xb070d0],
    dust: ['#ffd1ee', '#ffffff', '#b8f4ff'], road: 0xffffff, blob: 0.35, stars: 1 },
};
export const lookOf = (track) => WORLDS[track.id]?.look ?? LOOK[track.decor?.sky] ?? LOOK.day;

/** A piece of road surface from s0 to s1, between two offsets, lifted a little. uv: across 0..1, along 0..1. */
export function strip(track, s0, s1, l, r, lift = 0.03, across = 6) {
  const n = Math.max(1, Math.ceil((s1 - s0) / 1)), pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) for (let k = 0; k <= across; k++) {
    const s = s0 + (s1 - s0) * Math.min(i / n, 0.99999), off = l + (r - l) * k / across, p = track.spot(s, off);
    pos.push(p.x, p.y + lift, p.z); uv.push(k / across, i / n);
    if (i < n && k < across) { const a = i * (across + 1) + k, b = a + across + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export function buildWorld(st, track) {
  const L = lookOf(track), D = track.decor, id = track.id, { scene } = st, r = rng(id.length * 977 + 5), time = { value: 0 }, cheer = { value: 0 };
  const W = track.w, V = track.verge, EDGE = W + V, pts = track.points, floats = id === 'candy', own = WORLDS[id] ?? null;
  // deck: the road is a slab of its own that may stand high. up(s): here it stands free of the land.
  const deck = id === 'city' || floats || Boolean(own?.deck), up = own ? (s) => Boolean(own.up?.(track, s)) : (s) => id === 'city' && track.at(s).y > 1, isGap = (s, t = s) => track.jumps.length > 0 && Boolean(track.gapAt(track.mod(s)) || track.gapAt(track.mod(t)));
  const X = pts.map((p) => p.x), Z = pts.map((p) => p.z), box0 = [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)], mid = [(box0[0] + box0[1]) / 2, (box0[2] + box0[3]) / 2];
  /** Metres to the soft fence of the nearest road (negative: on the road). */
  const lane = []; for (const q of [track.cut, track.secret]) if (q) for (let u = 6; u < q.len - 6; u += 4) { const p = track.spot(q.s0 + u, q.side * (W + q.extra - 3)); lane.push([p.x, p.z]); } // the shortcuts are road as well
  const free = []; for (const q of [track.split ? null : track.cut, track.secret]) if (q) for (let u = 8; u < q.len - 8; u += 2) for (let o = W + 2.9; o < EDGE + q.extra - 2.4; o += 1.8) { const p = track.spot(q.s0 + u, q.side * o); free.push([p.x, p.z]); }
  const inLane = (x, z) => free.some(([a, b]) => (a - x) ** 2 + (b - z) ** 2 < 4.6), beside = (s) => track.cutRoom(track.mod(s), 99) + track.cutRoom(track.mod(s), -99) > 0; // nothing may stand where karts drive
  /** Metres from the middle of the road to its fence on this side; wider where the shortcut runs. */
  const rim = (s, k) => EDGE + track.cutRoom(track.mod(s), k * EDGE);
  const clear = (x, z) => { let b = 1e9; for (const [lx, lz] of lane) b = Math.min(b, (lx - x) ** 2 + (lz - z) ** 2); for (let i = 0; i < pts.length; i += 2) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < b) b = d; } return Math.sqrt(b) - EDGE; };
  const updates = [], keep = (tex) => { extra.push(tex); return tex; }, extra = [];
  const pickOf = (a) => a[Math.floor(r() * a.length)];

  // ---- materials
  const solid = st.paint, glow = new THREE.MeshBasicMaterial({ vertexColors: true }), soft = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const jump = new THREE.MeshLambertMaterial({ vertexColors: true });
  jump.onBeforeCompile = (s) => { s.uniforms.time = time; s.uniforms.cheer = cheer; s.vertexShader = 'attribute float hop; uniform float time, cheer;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y += abs(sin(time * (5.0 + fract(hop) * 3.0) + hop * 6.0)) * (0.1 + cheer * 0.4);'); };

  // ---- sky
  const sunDir = new THREE.Vector3(...L.sun).normalize(), col = (c) => ({ value: new THREE.Color(c) });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sun: { value: sunDir }, low: col(L.sky[0]), mid: col(L.sky[1]), top: col(L.sky[2]), disc: col(L.disc), stars: { value: L.stars || 0 }, space: { value: floats ? 1 : 0 } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 d; uniform vec3 sun, low, mid, top, disc; uniform float stars, space;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      void main(){ vec3 n = normalize(d); float h = space > 0.5 ? abs(n.y) : max(n.y, 0.0);
      vec3 c = mix(mix(low, mid, smoothstep(0.0, 0.24, h)), top, smoothstep(0.14, 0.75, h));
      float s = max(dot(n, sun), 0.0); c += disc * (smoothstep(0.9975, 0.9982, s) * 0.9 + pow(s, 30.0) * (stars > 1.5 ? 0.03 : stars > 0.5 ? 0.12 : 0.28));
      if (space > 0.5) { float a = sin(n.x * 4.0 + n.y * 6.0 + sin(n.z * 5.0) * 1.4); c += vec3(0.1, 0.35, 0.45) * pow(max(a, 0.0), 4.0) * 0.5; c += vec3(0.5, 0.2, 0.1) * pow(max(sin(n.z * 5.0 - n.y * 7.0 + 2.0), 0.0), 6.0) * 0.4; }
      if (stars > 0.5) { vec3 q = n * 110.0, i = floor(q); float r = hash(i); c += vec3(1.0, 0.96, 0.9) * step(stars > 1.5 ? 0.972 : 0.984, r) * smoothstep(0.4, 0.08, length(fract(q) - 0.5)) * (stars > 1.5 ? 1.0 : smoothstep(0.04, 0.3, h)) * (0.4 + 0.8 * hash(i + 3.0)); }
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
      }` }));
  dome.position.set(mid[0], 0, mid[1]); dome.renderOrder = -10; dome.frustumCulled = false; scene.add(dome);
  scene.fog = new THREE.Fog(...L.fog);
  // One big shadow picture of the whole world, drawn once.
  const span = Math.max(box0[1] - box0[0], box0[3] - box0[2]) / 2 + 45;
  st.light({ sky: L.hemi[0], ground: L.hemi[1], ambient: L.hemi[2], sun: L.light[0], power: L.light[1], from: sunDir.clone().multiplyScalar(330).toArray(), area: span, map: 3072 });
  Object.assign(st.sun.shadow.camera, { near: 20, far: 720 }); st.sun.shadow.normalBias = 0.12; st.sun.shadow.bias = -0.0008; st.shadowAt(...mid);

  // ---- batches: [geometry, colour] pairs collected per square of the map
  const CELL = 84, batches = new Map();
  const put = (x, z, geo, color, material = solid, cast = true) => {
    if (inLane(x, z)) return;
    const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`; let b = batches.get(material); if (!b) batches.set(material, b = new Map());
    let c = b.get(key); if (!c) b.set(key, c = { parts: [], cast }); c.parts.push([geo, color]);
  };
  /** A small building kit at one spot: add(geometry, colour, material). */
  const kit = (x, y, z, turn = 0, scale = 1) => { const m = new THREE.Matrix4().makeRotationY(turn).scale(new THREE.Vector3(scale, scale, scale)).setPosition(x, y, z); return (geo, color, material = solid, cast = true) => put(x, z, geo.applyMatrix4(m), color, material, cast); };
  const flush = () => { for (const [material, cells] of batches) for (const c of cells.values()) { const m = new THREE.Mesh(mergeColored(c.parts, false), material); m.castShadow = c.cast && material === solid; m.receiveShadow = material === solid; if (material === soft) m.renderOrder = 4; scene.add(m); } batches.clear(); };
  /** Copies of one shape: list of [x, y, z, size, turn, tint?]; split per square as well. */
  const scatter = (geo, list, { material = solid, cast = true, stretch = 0, small = false } = {}) => {
    const cells = new Map(), o = new THREE.Object3D(), c = new THREE.Color();
    for (const p of list) { if (inLane(p[0], p[2])) continue; const k = `${Math.floor(p[0] / 120)},${Math.floor(p[2] / 120)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(p); }
    for (const l of cells.values()) {
      const m = new THREE.InstancedMesh(geo, material, l.length); m.castShadow = cast; m.receiveShadow = false; if (small) m.layers.set(1);
      l.forEach(([x, y, z, k, turn, tint], i) => { o.position.set(x, y, z); o.rotation.y = turn; o.scale.set(k, k * (1 + stretch * (r() - 0.5)), k); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(tint ?? 0xffffff)); });
      scene.add(m);
    }
  };

  // ---- the shape of the land
  const peak = D.peak && { x: D.peak.x, z: D.peak.z, y: D.peak.y };
  const high = pts.map((p, k) => { const s = k * track.length / pts.length; return own ? up(s) || isGap(s) : id === 'city' && p.y > 2.4; }), base = own?.base?.({ track, clear, r, box0, mid, noise2, high });
  const land = (x, z) => {
    if (floats) return -0.06;
    let b = 1e9, i = 0; for (let k = 0; k < pts.length; k++) { if (high[k]) continue; const d = (X[k] - x) ** 2 + (Z[k] - z) ** 2; if (d < b) { b = d; i = k; } }
    const s = i * track.length / pts.length, c = track.at(s), off = (x - c.x) * Math.cos(c.dir) + (z - c.z) * Math.sin(c.dir), d = Math.sqrt(b) - rim(s, Math.sign(off) || 1);
    const road = c.y + track.lift(s) - Math.sin(c.bank) * clamp(off, -W - 1, W + 1);
    if (base) return base(x, z, d, road, i);
    if (id === 'city') { const y = d < 0.6 ? road - (d < -3.4 ? 0.6 : 0.14) : lerp(road - 0.14, -0.06, smooth(0.6, 7, d)); return c.y > 0.7 ? Math.min(y, -0.06) : y; }
    if (d < -2.6) return road - 0.9; if (d < 0) return road - 0.12;
    const n = noise2(x * 0.021 + 9, z * 0.021 + 4), out = Math.hypot(Math.max(box0[0] - x, 0, x - box0[1]), Math.max(box0[2] - z, 0, z - box0[3]));
    if (id === 'park') { const pond = 1 - smooth(P.r * 0.72, P.r * 1.05, Math.hypot(x - P.x, z - P.z)); return lerp(lerp(road - 0.1, n * 11 - 1.5 + smooth(30, 120, out) * (6 + noise2(x * 0.012, z * 0.012) * 26), smooth(1, 34, d)), -2.4, pond); }
    let y = lerp(road - 0.1, 0.6 + n * 1.6, smooth(3, 34, d)); y = lerp(y, -5, smooth(16, 40, d + n * 10 - 4) * (out > 0 || road < 3 ? 1 : 0.0));
    if (peak) { const q = Math.hypot(x - peak.x, z - peak.z) * (0.92 + noise2(x * 0.09, z * 0.09) * 0.16), top = q < 7 ? peak.y - 7 + q * 0.4 : peak.y * Math.pow(clamp(1 - (q - 7) / 34, 0, 1), 1.35) + 8; y = q < 44 ? lerp(y, Math.max(y, top), smooth(5, 13, d)) : y; } // the ground is drawn in big pieces: nearer, its slope would lie in the road
    return y;
  };
  /** The widest empty places, biggest first: for ponds, wheels and other landmarks. */
  const spots = []; { const all = []; for (let x = box0[0] - 10; x <= box0[1] + 10; x += 6) for (let z = box0[2] - 10; z <= box0[3] + 10; z += 6) all.push([clear(x, z), x, z]); all.sort((a, b) => b[0] - a[0]);
    for (const [d, x, z] of all) if (d > 9 && spots.every((q) => Math.hypot(q.x - x, q.z - z) > q.r + d * 0.8)) spots.push({ x, z, r: d }); }
  const P = id === 'park' ? { ...spots[0], r: Math.min(26, spots[0].r) } : null;

  const detail = keep(painted(512, 512, (g) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 512);
    if (own) own.grain(g, r);
    else if (id === 'park') { g.fillStyle = '#e4efdc'; g.fillRect(0, 0, 256, 512); for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? '#d3e6c4' : '#fbfff2'; g.fillRect(r() * 512, r() * 512, 3, 9); } }
    else if (id === 'city') { g.strokeStyle = '#8f90c8'; g.lineWidth = 6; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, 512); g.moveTo(0, i * 128); g.lineTo(512, i * 128); g.stroke(); } for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(150,150,220,${r() * 0.35})`; g.fillRect((r() * 4 | 0) * 128, (r() * 4 | 0) * 128, 128, 128); } }
    else for (let i = 0; i < 1500; i++) { g.fillStyle = r() < 0.5 ? '#ecd9b8' : '#fffdf2'; g.fillRect(r() * 512, r() * 512, 3, 3); }
  })); detail.wrapS = detail.wrapT = THREE.RepeatWrapping;
  const TILE = own ? own.tile ?? 14 : id === 'park' ? 18 : id === 'city' ? 16 : 12, dirt = new THREE.MeshLambertMaterial({ vertexColors: true, map: detail });
  const A = new THREE.Color(L.ground[0]), B = new THREE.Color(L.ground[1]), rock = new THREE.Color(0x6a4a48), dark = new THREE.Color(0x46303a), wet = new THREE.Color(0xd9a860), tmp = new THREE.Color();
  const shade = (x, y, z, steep) => {
    tmp.copy(A).lerp(B, smooth(0.25, 0.75, noise2(x * 0.045 + 3, z * 0.045 + 7)));
    if (id === 'volcano') { const q = Math.hypot(x - peak.x, z - peak.z); tmp.lerp(rock, Math.max(smooth(0.35, 0.7, steep), smooth(4, 12, y) * 0.85)); tmp.lerp(dark, Math.max(smooth(20, 38, y), smooth(46, 30, q) * smooth(18, 24, y))); if (q > 60) tmp.lerp(wet, smooth(0.6, -0.8, y)); }
    if (own) return own.shade(tmp, x, y, z, steep);
    if (P) tmp.lerp(wet, (1 - smooth(P.r * 0.98, P.r * 1.1, Math.hypot(x - P.x, z - P.z))) * 0.8);
    return tmp;
  };
  if (!floats) {
    const M = id === 'city' ? 170 : 135, step = 4.4, nx = Math.ceil((box0[1] - box0[0] + 2 * M) / step), nz = Math.ceil((box0[3] - box0[2] + 2 * M) / step);
    const g = new THREE.PlaneGeometry(nx * step, nz * step, nx, nz).rotateX(-Math.PI / 2).translate(mid[0], 0, mid[1]), p = g.attributes.position, c = new Float32Array(p.count * 3), uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { p.setY(i, land(p.getX(i), p.getZ(i))); uv.setXY(i, p.getX(i) / TILE, p.getZ(i) / TILE); }
    g.computeVertexNormals(); for (let i = 0; i < p.count; i++) shade(p.getX(i), p.getY(i), p.getZ(i), 1 - g.attributes.normal.getY(i)).toArray(c, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const m = new THREE.Mesh(g, dirt); m.receiveShadow = true; m.castShadow = id === 'volcano' || Boolean(own?.castLand); scene.add(m);
  }

  // ---- the road: verge, kerbs, surface and a skirt below
  const surface = keep(painted(512, 1024, (g, w, h) => {
    const base = D.road, dots = (n, colors, q) => { for (let i = 0; i < n; i++) { g.fillStyle = pickOf(colors); g.fillRect(r() * w, r() * h, q, q); } };
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    if (own) { own.surface(g, w, h, r, dots, pickOf); return; }
    if (id === 'park') { dots(5000, ['#747b85', '#69707a', '#7c838d'], 3); g.fillStyle = 'rgba(40,44,54,.13)'; for (const x of [150, 330]) g.fillRect(x, 0, 34, h); }
    if (id === 'city') { dots(5000, ['#30354f', '#262a3f', '#3b4163'], 3); const e = (x, c, dir) => { const k = g.createLinearGradient(x, 0, x + dir * 130, 0); k.addColorStop(0, c); k.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = k; g.fillRect(Math.min(x, x + dir * 130), 0, 130, h); }; e(0, 'rgba(41,230,255,.42)', 1); e(w, 'rgba(255,63,180,.42)', -1);
      for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${pickOf(['120,200,255', '255,120,220', '190,170,255'])},${0.04 + r() * 0.07})`; const y = r() * h; g.fillRect(60 + r() * 380, y, 8 + r() * 26, 60 + r() * 190); } }
    if (id === 'volcano') { for (let i = 0; i < 420; i++) { g.fillStyle = pickOf(['#93765f', '#806552', '#9b7f68', '#7b604e']); g.globalAlpha = 0.45; g.beginPath(); g.ellipse(r() * w, r() * h, 8 + r() * 22, 16 + r() * 50, 0, 0, 7); g.fill(); } g.globalAlpha = 1; g.fillStyle = 'rgba(74,50,40,.16)'; for (const x of [128, 322]) g.fillRect(x, 0, 62, h); for (let i = 0; i < 26; i++) { g.fillStyle = '#ffe9c6'; g.beginPath(); g.arc(r() * w, r() * h, 3 + r() * 3, 0, 7); g.fill(); } }
    if (id === 'candy') { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ff8dcd' : '#ffa8dc'; g.fillRect(0, i * 128, w, 128); } for (let i = 0; i < 210; i++) { g.save(); g.translate(r() * w, r() * h); g.rotate(r() * 7); g.fillStyle = pickOf(['#fff', '#7af0ff', '#ffe45e', '#a6ff9e', '#b48cff']); g.beginPath(); g.roundRect(-9, -3, 18, 6, 3); g.fill(); g.restore(); } }
    const line = id === 'city' ? '#e9f7ff' : id === 'volcano' ? '#fff1c9' : '#ffffff';
    g.fillStyle = line; g.globalAlpha = id === 'park' ? 0.92 : 0.8; for (const x of [22, w - 32]) g.fillRect(x, 0, 10, h); // side lines
    if (id !== 'volcano') for (let y = 0; y < h; y += 256) g.fillRect(w / 2 - 6, y + 40, 12, 130); g.globalAlpha = 1;
  })); surface.wrapT = THREE.RepeatWrapping;
  { const n = Math.round(track.length), pos = [], uv = [], idx = [], reps = Math.round(track.length / 18);
    for (let i = 0; i <= n; i++) { const s = i / n * track.length, c = track.at(s); for (let k = 0; k <= 8; k++) { const off = (k / 4 - 1) * c.w, y = c.y + track.lift(s) - Math.sin(c.bank) * off; pos.push(c.x + Math.cos(c.dir) * off, y, c.z + Math.sin(c.dir) * off); uv.push(k / 8, i / n * reps); if (i < n && k < 8 && !isGap(s, s + 1)) { const a = i * 9 + k; idx.push(a, a + 1, a + 9, a + 1, a + 10, a + 9); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, own?.gloss ? new THREE.MeshPhongMaterial({ map: surface, specular: own.gloss, shininess: 45, ...(own.lit && { emissive: 0xffffff, emissiveMap: surface, emissiveIntensity: own.lit }) }) : id === 'city' || floats ? new THREE.MeshPhongMaterial({ map: surface, specular: floats ? 0x553355 : 0x6a6ab0, shininess: floats ? 60 : 38 }) : new THREE.MeshLambertMaterial({ map: surface })); m.receiveShadow = true; m.castShadow = deck; m.material.side = deck ? THREE.DoubleSide : THREE.FrontSide; m.material.shadowSide = THREE.FrontSide; scene.add(m);
  }
  const quads = (list, material, { cast = false, uv = false } = {}) => { // list of [a, b, c, d, colour] with points [x, y, z]
    const pos = [], cl = [], q = [], c = new THREE.Color();
    for (const [a, b, d, e, color] of list) { for (const p of [a, b, d, b, e, d]) { pos.push(...p); if (uv) q.push(p[0] / TILE, p[2] / TILE); } for (let i = 0; i < 6; i++) { if (color.length === 2) c.copy(i === 0 || i === 2 || i === 5 ? color[0] : color[1]); else c.set(color); cl.push(c.r, c.g, c.b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(q, 2)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, material); m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m;
  };
  const side = (s, off, dy = 0) => { const c = track.at(s), y = c.y + track.lift(s) - Math.sin(c.bank) * clamp(off, -c.w - 1, c.w + 1); return [c.x + Math.cos(c.dir) * off, y + dy, c.z + Math.sin(c.dir) * off]; };
  { const verge = [], kerb = [], skirt = [], n = Math.round(track.length / 1.6), KW = Math.min(0.75, V * 0.7), white = new THREE.Color(D.edge[0]).getHex(), hot = new THREE.Color(D.edge[1]).getHex();
    const under = own ? own.under : id === 'city' ? 0x3d3f74 : floats ? 0xd9945a : 0x9a7a52, frost = 0xffffff;
    for (let i = 0; i < n; i++) { const s = i / n * track.length, t = (i + 1) / n * track.length, c = (i >> 1) % 2 ? white : hot; if (isGap(s, t)) continue; const free = own && up(s);
      for (const k of [-1, 1]) {
        const more = rim(s, k) - EDGE, next = rim(t, k) - EDGE, e = (a, b, y0, y1, color, to) => { const p = [side(s, k * (a >= EDGE ? a + more : a), y0), side(s, k * (b >= EDGE ? b + more : b), y1), side(t, k * (a >= EDGE ? a + next : a), y0), side(t, k * (b >= EDGE ? b + next : b), y1)]; to.push(k > 0 ? [...p, color] : [p[1], p[0], p[3], p[2], color]); };
        e(W, W + 0.12, 0, 0.13, c, kerb); e(W + 0.12, W + KW, 0.13, 0.1, c, kerb);
        const g0 = side(s, k * EDGE), col0 = own?.verge ? new THREE.Color(own.verge) : floats ? new THREE.Color(0xfff3fb) : id === 'city' ? new THREE.Color(0x4a4c8a) : shade(g0[0], g0[1], g0[2], 0).clone();
        if (own) { e(W + KW, W + 1, 0.05, 0.04, '#' + col0.getHexString(), verge); e(W + 1, EDGE + 0.5, 0.04, 0.03, '#' + col0.getHexString(), verge); } else e(W + KW, EDGE + 0.5, 0.05, 0.03, '#' + col0.getHexString(), verge);
        const deep = id === 'city' && track.at(s).y < 0.4 ? 0.2 : floats ? 1.1 : id === 'city' ? 0.9 : free ? 1 : 0.5;
        if (floats) { const drip = 0.45 + 0.35 * Math.abs(Math.sin(i * 0.9)) + 0.2 * Math.sin(i * 2.3); e(EDGE + 0.5, EDGE + 0.52, 0.03, -drip, frost, skirt); e(EDGE + 0.4, EDGE + 0.1, -0.2, -deep - 0.3, under, skirt); } else e(EDGE + 0.5, EDGE + 0.35, 0.03, -deep, under, skirt);
      } }
    quads(kerb, id === 'city' || own?.glowKerb ? glow : solid); { const plain = floats || id === 'city' || own?.verge; quads(verge, plain ? solid : dirt, { uv: !plain }); } quads(skirt, solid, { cast: true });
    if (deck) { const belly = []; for (let i = 0; i < n; i++) { const s = i / n * track.length, t = (i + 1) / n * track.length, q = floats ? 1.4 : id === 'city' ? 0.9 : 1; if (!floats && !up(s) || isGap(s, t)) continue; belly.push([side(s, rim(s, 1) + 0.3, -q), side(s, -rim(s, -1) - 0.3, -q), side(t, rim(t, 1) + 0.3, -q), side(t, -rim(t, -1) - 0.3, -q), under]); } if (belly.length) quads(belly, solid); }
  }

  // ---- the soft fence: posts and a round rail
  { const F = { park: [2.6, 0.95, '#ffffff', '#ff5a36'], city: [6, 0.85, '#3a3c78', '#29e6ff'], volcano: [3.4, 0.95, '#a8743f', '#fff1c9'], candy: [4, 0.95, '#ffffff', '#ff4f8b'] }[id] ?? own.fence;
    const [gap, tall, post, rail] = F, n = Math.round(track.length / gap), sides = 6, rad = id === 'candy' ? 0.17 : id === 'park' ? 0.12 : 0.1, rails = [];
    for (let i = 0; i < n; i++) for (const k of [-1, 1]) { const s = i / n * track.length; if (isGap(s)) continue; const p = side(s, k * (rim(s, k) + 0.1)), add = kit(p[0], p[1], p[2], -track.at(s).dir);
      if (own) own.post(add, i, tall);
      else if (id === 'park') { add(box(0.3, tall + 0.25, 0.16, 0, tall / 2, 0), post); add(at(new THREE.SphereGeometry(0.17, 8, 6), 0, tall + 0.24, 0), i % 2 ? rail : '#ffcf3f'); }
      else if (id === 'city') { add(box(0.18, tall, 0.18, 0, tall / 2, 0), post); }
      else if (id === 'volcano') { add(at(new THREE.CylinderGeometry(0.13, 0.17, tall + 0.35, 7), 0, tall / 2, 0, 0.06 * Math.sin(i * 3), 0, 0.09 * Math.sin(i * 5)), i % 2 ? post : '#8f5f34'); }
      else { add(cyl(0.13, 0.13, tall, 0, tall / 2, 0, 8), post); add(at(new THREE.SphereGeometry(0.26, 10, 8), 0, tall + 0.12, 0), ['#ff4f8b', '#7af0ff', '#ffe45e', '#a6ff9e'][i % 4]); } }
    const m = Math.round(track.length / 1.6), heights = id === 'park' ? [0.42, 0.8] : id === 'volcano' ? [0.75] : [0.8];
    for (const h of heights) for (const k of [-1, 1]) for (let i = 0; i < m; i++) { const s = i / m * track.length, t = (i + 1) / m * track.length, c0 = 0, sag = id === 'volcano' ? (u) => -0.16 * Math.sin((u / gap % 1) * Math.PI) : () => 0;
      void c0; if (isGap(s, t)) continue;
      const c = own ? (Array.isArray(rail) ? rail[(i >> 1) % rail.length] : rail) : id === 'candy' ? ((i % 2) ? '#ffffff' : '#ff4f8b') : id === 'city' ? (k < 0 ? '#29e6ff' : '#ff3fb4') : id === 'park' ? '#ffffff' : rail;
      for (let q = 0; q < sides; q++) { const a = q / sides * TAU, b = (q + 1) / sides * TAU, f = (u, g) => side(u, k * (rim(u, k) + 0.1) + Math.cos(g) * rad, h + sag(u) + Math.sin(g) * rad); rails.push([f(s, b), f(s, a), f(t, b), f(t, a), c]); } }
    quads(rails, id === 'city' || own?.glowRail ? glow : solid);
  }

  // ---- boards with arrows on the outside of the bends
  { const art = keep(painted(256, 128, (g, w, h) => { const c = { park: ['#ff5a36', '#fff'], city: ['#120f33', '#ffe96b'], volcano: ['#7a4a2a', '#ffd23f'], candy: ['#7af0ff', '#ff4f8b'] }[id] ?? own.board; g.fillStyle = c[1]; g.fillRect(0, 0, w, h); g.fillStyle = c[0]; g.fillRect(6, 6, w - 12, h - 12); g.strokeStyle = c[1]; g.lineWidth = 22; g.lineJoin = 'miter'; for (const x of [46, 118, 190]) { g.beginPath(); g.moveTo(x - 14, 26); g.lineTo(x + 24, 64); g.lineTo(x - 14, 102); g.stroke(); } }));
    const pos = [], uv = [], step = 11; let quiet = 0;
    for (let s = 20; s < track.length - 20; s += step) { if (isGap(s)) continue; const c = track.at(s), b = c.bend ?? 0; if (Math.abs(b) < 0.021) { quiet = 0; continue; } if (quiet++ % 5 === 4) continue;
      const k = b > 0 ? -1 : 1, o = side(s, k * (rim(s, k) + 1.6), 0), a = c.dir - k * 0.55, cx = Math.cos(a), sx = Math.sin(a), w = 1.75, y0 = o[1] + 0.75, y1 = y0 + 1.7, flipIt = k > 0; // facing the drivers who arrive
      const L0 = [o[0] - cx * w, o[2] - sx * w], R0 = [o[0] + cx * w, o[2] + sx * w], u0 = flipIt ? 1 : 0, u1 = 1 - u0;
      for (const [q, y, u, v] of [[L0, y0, u0, 0], [R0, y0, u1, 0], [L0, y1, u0, 1], [R0, y0, u1, 0], [R0, y1, u1, 1], [L0, y1, u0, 1]]) { pos.push(q[0], y, q[1]); uv.push(u, v); }
      for (const q of [-1.2, 1.2]) put(o[0], o[2], cyl(0.09, 0.09, 1.8, o[0] + cx * q - sx * -0.12, o[1] + 0.7, o[2] + sx * q + cx * -0.12 * -1, 6), id === 'candy' ? '#ffffff' : '#5a4a48'); }
    if (pos.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); const m = new THREE.Mesh(g, id === 'city' || own?.dark ? new THREE.MeshBasicMaterial({ map: art, side: THREE.DoubleSide }) : new THREE.MeshLambertMaterial({ map: art, side: THREE.DoubleSide })); m.castShadow = true; scene.add(m); }
  }

  // ---- the start: chequered line, gate with lamps, stand with people
  const lamps = [];
  { const chess = keep(painted(256, 64, (g) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 16; x++) { g.fillStyle = (x + y) % 2 ? '#22262e' : '#ffffff'; g.fillRect(x * 16, y * 16, 16, 16); } }));
    const line = new THREE.Mesh(strip(track, 0, 2.4, -W, W, 0.02, 8), new THREE.MeshLambertMaterial({ map: chess, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); line.receiveShadow = true; scene.add(line);
    const o = track.at(1), add = kit(o.x, o.y, o.z, -o.dir), H = 7.2, q = EDGE + 1.4, pc = { park: ['#ff5a36', '#ffffff'], city: ['#3a2f8a', '#29e6ff'], volcano: ['#8f5f34', '#ffd23f'], candy: ['#ffffff', '#ff4f8b'] }[id] ?? own.gate;
    for (const k of [-1, 1]) { for (let i = 0; i < 9; i++) add(cyl(0.55, 0.55, H / 9 + 0.01, k * q, H / 9 * (i + 0.5), 0, 14), pc[i % 2]); add(at(new THREE.SphereGeometry(0.95, 16, 12), k * q, H + 1.9, 0), pc[1]); add(at(roundedBox(1.9, 0.6, 1.9, 0.2), k * q, 0.2, 0), pc[0]); }
    add(at(roundedBox(q * 2 + 1.6, 2.1, 0.7, 0.3), 0, H + 0.2, 0), pc[0]);
    const words = keep(painted(2048, 220, (g, w, h) => { g.fillStyle = own ? own.words[0] : id === 'city' ? '#0d0b2a' : id === 'volcano' ? '#5a351f' : pc[0]; g.fillRect(0, 0, w, h); for (let y = 0; y < 2; y++) for (let x = 0; x < 74; x++) { g.fillStyle = (x + y) % 2 ? '#22262e' : '#ffffff'; g.fillRect(x * 28, h - 56 + y * 28, 28, 28); } g.font = `800 128px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 22; g.lineJoin = 'round'; g.strokeStyle = own ? own.words[1] : id === 'city' ? '#ff3fb4' : '#22262e'; g.strokeText(track.name.toUpperCase(), w / 2, 84); g.fillStyle = own ? own.words[2] : id === 'candy' ? '#ffe45e' : '#fff8e6'; g.fillText(track.name.toUpperCase(), w / 2, 84); }));
    const board = new THREE.Mesh(new THREE.PlaneGeometry(q * 2 - 1.6, (q * 2 - 1.6) * 220 / 2048), new THREE.MeshBasicMaterial({ map: words })); board.position.set(o.x - Math.sin(o.dir) * 0.37, o.y + H + 0.2, o.z + Math.cos(o.dir) * 0.37); board.rotation.y = -o.dir; scene.add(board);
    add(at(roundedBox(4.6, 1.3, 0.6, 0.25), 0, H - 1.6, 0.1), '#22262e');
    for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 12), new THREE.MeshBasicMaterial({ color: '#4a4f5c' })); m.position.set(o.x + Math.cos(o.dir) * (i - 1) * 1.35 - Math.sin(o.dir) * 0.42, o.y + H - 1.6, o.z + Math.sin(o.dir) * (i - 1) * 1.35 + Math.cos(o.dir) * 0.42); scene.add(m); lamps.push(m); }
  }
  const people = []; { // spectators: whole little people in one mesh, they hop in the shader
    const skins = own?.skins ?? ['#ffdfc4', '#f0c08d', '#d99e6a', '#b97a4b', '#8d5524'], shirts = ['#ff7a59', '#ffd23f', '#4cc9b0', '#5b8def', '#f58fc0', '#fff6e3', '#9b6ae0'], hairs = ['#1d1a1a', '#4e2f1c', '#8a5a2b', '#d9b45b', '#b3402a'];
    const parts = [], hop = [], person = (x, y, z, a) => { const m = new THREE.Matrix4().makeRotationY(a).scale(new THREE.Vector3(1.15, 1.15, 1.15)).setPosition(x, y, z), n0 = parts.length, sh = pickOf(shirts), up = r() < 0.45, hp = r() * 7;
      const p = (g, c) => { g.applyMatrix4(m); parts.push([g, c]); const n = (g.index ? g.index.count : g.attributes.position.count); for (let i = 0; i < n; i++) hop.push(hp); };
      p(new THREE.CylinderGeometry(0.2, 0.31, 0.72, 7).translate(0, 0.55, 0), sh); for (const k of [-1, 1]) p(up ? at(new THREE.BoxGeometry(0.15, 0.55, 0.15), k * 0.4, 1.15, 0, 0, 0, -k * 0.3) : at(new THREE.BoxGeometry(0.15, 0.45, 0.15), k * 0.34, 0.6, 0.08), sh); const sk = pickOf(skins); p(new THREE.BoxGeometry(0.44, 0.42, 0.4).translate(0, 1.13, 0), sk); p(at(new THREE.BoxGeometry(0.5, 0.2, 0.47), 0, 1.36, -0.03), own?.skins ? sk : pickOf(hairs)); if (own?.skins) for (const k of [-1, 1]) p(at(new THREE.SphereGeometry(0.09, 5, 4), k * 0.16, 1.66, 0), '#fff27a'); for (const k of [-1, 1]) p(box(0.06, 0.1, 0.02, k * 0.1, 1.15, 0.215), '#222'); return n0; };
    const stand = (s, k, n, rows) => { const c = track.at(s), len = n * 0.95, a = -c.dir - k * Math.PI / 2; const o = side(s, k * (EDGE + 2.6)), add = kit(o[0], c.y, o[2], -c.dir), roof = { park: '#ff5a36', city: '#ff3fb4', volcano: '#f0b860', candy: '#ff9ad5' }[id] ?? own.gate[0];
      for (let q = 0; q < rows; q++) { add(at(roundedBox(1.3, 0.7 + q * 0.7, len + 0.8, 0.08, 2), k * q * 1.25, (0.7 + q * 0.7) / 2 - 0.2, 0), ['#fff6e3', '#ffe3b8'][q % 2]); for (let i = 0; i < n; i++) if (r() < 0.86) { const x = k * q * 1.25, z = (i - n / 2 + 0.5) * 0.95, cx = Math.cos(c.dir), sx = Math.sin(c.dir); person(o[0] + cx * x - sx * z, c.y + 0.5 + q * 0.7, o[2] + sx * x + cx * z, a); } }
      const back = k * (rows * 1.25), top = rows * 0.7 + 4; for (const z of [-len / 2, 0, len / 2]) add(cyl(0.14, 0.14, top, back, top / 2, z, 8), '#ffffff'); for (let i = 0; i < 10; i++) add(at(roundedBox(rows * 1.25 + 2.2, 0.22, len / 10 + 0.12, 0.08, 2), k * (rows * 0.62 - 0.2), top, (i - 4.5) * (len / 10 + 0.1), 0, 0, k * 0.14), i % 2 ? '#fffaf0' : roof); };
    if (!floats) { stand(12, 1, 22, 4); stand(track.length - 26, -1, 18, 3); }
    else { stand(12, 1, 18, 3); }
    // Small groups along the way.
    for (let i = 1; i < 12; i++) { const s = i / 12 * track.length + r() * 20, k = r() < 0.5 ? -1 : 1, o = side(s, k * (rim(s, k) + 2)); if (own ? up(s) || isGap(s) || up(s + 6) || up(track.mod(s - 6)) : id === 'city' ? track.at(s).y > 0.5 : floats) continue; for (let q = 0; q < 5; q++) { const z = (q - 2) * 1 + r() * 0.3, c = track.at(s), x = o[0] - Math.sin(c.dir) * z + Math.cos(c.dir) * k * r(), y = o[2] + Math.cos(c.dir) * z + Math.sin(c.dir) * k * r(); person(x, land(x, y) - 0.05, y, -c.dir - k * Math.PI / 2); } }
    const g = mergeColored(parts, false); g.setAttribute('hop', new THREE.Float32BufferAttribute(hop, 1)); const m = new THREE.Mesh(g, jump); m.receiveShadow = true; scene.add(m); people.push(m);
  }

  // ---- what makes each world itself
  const ctx = { st, scene, track, L, r, rim, put, kit, scatter, land, clear, side, spots, P, updates, time, glow, soft, solid, keep, pickOf, EDGE, W, box0, mid, peak, quads, cheer, up, high, isGap, beside, tools: { clouds, sow, tinted, puff, balloons, bunting } };
  buildSecret(ctx);
  bigRampGate(ctx, () => keep(painted(1024, 128, (g, w, h) => { g.fillStyle = D.edge[1]; g.fillRect(0, 0, w, h); g.fillStyle = '#1c1530'; g.fillRect(0, 10, w, h - 20); g.fillStyle = '#ffffff'; g.font = `800 84px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BIG JUMP!', w / 2, h / 2 + 4); })));
  (own?.build ?? { park, city, volcano, candy }[id])?.(ctx); if (own ? own.clouds : id !== 'candy') clouds(ctx); flush();
  st.renderer.shadowMap.needsUpdate = true;
  return { L, lamps, land, updates, time, cheer, spots,
    update(dt) { time.value += dt; cheer.value = Math.max(0, cheer.value - dt * 0.3); for (const f of updates) f(dt, time.value); },
    /** The sky travels with the camera. */
    aim(cam) { dome.position.set(cam.position.x, 0, cam.position.z); },
    /** 2: everything. 1: no flowers and other small things (three or four panes). 0: far places are left out as well. */
    detail(cam, on) { if (on > 1) cam.layers.enable(1); else cam.layers.disable(1); const wide = on || floats || own?.wide; cam.far = wide ? 1300 : 330; dome.scale.setScalar(wide ? 1 : 0.34); scene.fog.far = wide ? L.fog[2] : 300; scene.fog.near = on ? L.fog[1] : 90; },
    lights(n) { const on = n > 0 ? 4 - n : 0; // 4 = all dark, 3 2 1 = one more lamp each, 0 = go
      lamps.forEach((m, i) => m.material.color.set(n === 0 ? '#57f06a' : n > 0 && i < on ? '#ff4636' : '#4a4f5c')); },
    dispose() { extra.forEach((t) => t.dispose()); } };
}

const puff = () => new THREE.IcosahedronGeometry(1, 2);
function clouds({ scene, r, L, mid, updates }) {
  const list = []; for (let i = 0; i < 20; i++) { const a = i / 20 * TAU + r() * 0.2, R = 380 + r() * 260, y = 90 + r() * 130, s = 14 + r() * 16, n = 4 + (r() * 3 | 0); for (let k = 0; k < n; k++) { const t = (k / (n - 1) - 0.5) * 2, w = s * (1.05 - Math.abs(t) * 0.5) * (0.85 + r() * 0.3); list.push([Math.cos(a) * R - Math.sin(a) * t * s * 2, y + w * 0.28, Math.sin(a) * R + Math.cos(a) * t * s * 2, w]); } }
  const m = new THREE.InstancedMesh(puff(), new THREE.MeshLambertMaterial({ color: L.cloud[0], emissive: L.cloud[1], fog: false }), list.length), o = new THREE.Object3D(), g = new THREE.Group();
  list.forEach(([x, y, z, w], i) => { o.position.set(x, y, z); o.scale.set(w, w * 0.6, w); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.frustumCulled = false; g.add(m); g.position.set(mid[0], 0, mid[1]); scene.add(g); updates.push((dt) => { g.rotation.y += dt * 0.004; });
}
/** Trees and the like: try n random places at least `gap` metres outside the fence. */
function sow({ r, clear, land, box0, spots }, n, gap, reach, size, { near = 0, low = -0.3, avoid = [] } = {}) {
  const out = []; for (let i = 0; i < n * 6 && out.length < n; i++) { const x = lerp(box0[0] - reach, box0[1] + reach, r()), z = lerp(box0[2] - reach, box0[3] + reach, r()), d = clear(x, z); if (d < gap || (near && d > near && r() < 0.8)) continue; if (avoid.some((q) => Math.hypot(q.x - x, q.z - z) < q.r)) continue; const y = land(x, z); if (y < low) continue; out.push([x, y - 0.15, z, size[0] + r() * (size[1] - size[0]), r() * TAU]); } return out;
}
const tinted = (list, r, a) => list.map((p) => [...p.slice(0, 5), a[Math.floor(r() * a.length)]]);

// ---------------------------------------------------------------- Sunny Park
function park(c) {
  const { r, kit, scatter, land, spots, P, updates, scene, pickOf, track, side, EDGE, soft } = c, avoid = [P, ...spots.slice(1, 6).map((q) => ({ ...q, r: Math.min(q.r, 13) }))];
  scatter(TREES.round(), tinted(sow(c, 230, 3.2, 90, [5.5, 10], { near: 26, avoid }), r, [0xffffff, 0xf4ffd8, 0xdcf5d0, 0xffe9b0]), { stretch: 0.3 });
  scatter(TREES.pine(), sow(c, 90, 12, 110, [8, 15], { avoid }), { stretch: 0.2 });
  scatter(TREES.round(), tinted(sow(c, 26, 3, 20, [5, 7], { near: 12, avoid }), r, [0xffb0d6, 0xffc4e2]), {}); // blossom
  const flower = mergeColored([...[0, 1, 2, 3, 4].map((i) => [at(new THREE.SphereGeometry(0.16, 6, 4).scale(1, 0.5, 1), Math.cos(i * 1.256) * 0.2, 0.42, Math.sin(i * 1.256) * 0.2), '#ffffff']), [at(new THREE.SphereGeometry(0.13, 6, 4), 0, 0.46, 0), '#ffd23f'], [cyl(0.03, 0.03, 0.42, 0, 0.2, 0, 4), '#3f9a3a']], false);
  const beds = []; for (let i = 0; i < 46; i++) { const s = r() * track.length, k = r() < 0.5 ? -1 : 1, tint = pickOf(['#ff5f7e', '#ffd23f', '#ffffff', '#ff9ad5', '#b48cff', '#ff8a3c']); for (let q = 0; q < 9; q++) { const p = side(s + r() * 5, k * (EDGE + 0.9 + r() * 2.2)); beds.push([p[0], land(p[0], p[2]), p[2], 1.1 + r() * 0.8, r() * 6, tint]); } } scatter(flower, beds, { cast: false, small: true });
  // pond with a fountain and ducks
  const water = new THREE.Mesh(new THREE.CircleGeometry(P.r * 1.02, 48).rotateX(-Math.PI / 2), new THREE.MeshPhongMaterial({ color: 0x4cc4ea, emissive: 0x0d4a6a, specular: 0xffffff, shininess: 90, transparent: true, opacity: 0.9 })); water.position.set(P.x, -0.75, P.z); scene.add(water);
  const f = kit(P.x, -0.8, P.z); f(cyl(3.2, 3.6, 0.9, 0, 0.4, 0, 24), '#fff1dc'); f(cyl(0.5, 0.8, 2.4, 0, 1.6, 0, 14), '#fff1dc'); f(cyl(1.8, 0.7, 0.5, 0, 2.8, 0, 20), '#ffe0b8'); f(at(new THREE.LatheGeometry([[0, 5.4], [0.25, 5.3], [0.7, 4.6], [1.3, 3.7], [1.7, 2.9], [1.5, 2.9], [0.4, 4]].map((q) => new THREE.Vector2(...q)), 18), 0, 0.2, 0), '#bfe9ff', soft);
  const duck = new THREE.Mesh(mergeColored([[at(new THREE.SphereGeometry(0.6, 12, 8).scale(0.8, 0.6, 1.1), 0, 0.2, 0), '#ffd23f'], [at(new THREE.SphereGeometry(0.36, 12, 8), 0, 0.75, 0.45), '#ffd23f'], [at(roundedBox(0.3, 0.1, 0.3, 0.04), 0, 0.7, 0.85), '#ff8a3c'], [box(0.07, 0.1, 0.05, 0.17, 0.85, 0.76), '#222'], [box(0.07, 0.1, 0.05, -0.17, 0.85, 0.76), '#222']], false), c.solid), ducks = [0, 1, 2, 3].map((i) => { const m = i ? duck.clone() : duck; m.scale.setScalar(i ? 1 : 1.7); scene.add(m); return m; });
  updates.push((dt, t) => ducks.forEach((m, i) => { const a = -t * 0.14 - i * 0.2, q = P.r * 0.6; m.position.set(P.x + Math.cos(a) * q, -0.75 + Math.sin(t * 2 + i) * 0.05, P.z + Math.sin(a) * q); m.rotation.y = -a + Math.PI; }));
  // a windmill, a bandstand, picnics
  const mill = spots[1]; if (mill) { const y = land(mill.x, mill.z) - 0.3, a = kit(mill.x, y, mill.z); for (let i = 0; i < 5; i++) a(cyl(2.7 - i * 0.28, 3 - i * 0.28, 2.6, 0, 1.3 + i * 2.6, 0, 12), i % 2 ? '#ff7a59' : '#fff6e3'); a(at(new THREE.SphereGeometry(1.9, 16, 10, 0, TAU, 0, Math.PI / 2), 0, 13, 0), '#5b8def'); a(at(roundedBox(1.5, 2.6, 0.3, 0.1), 0, 1.3, 2.8), '#8a5a34');
    const w = new THREE.Mesh(mergeColored([0, 1, 2, 3].flatMap((i) => [[at(roundedBox(0.3, 8, 0.2, 0.08), 0, 4, 0).rotateZ(i * Math.PI / 2), '#8a5a34'], [at(roundedBox(1.7, 6, 0.12, 0.05), 0.8, 4.8, 0).rotateZ(i * Math.PI / 2), i % 2 ? '#ffd23f' : '#ffffff']]).concat([[at(new THREE.SphereGeometry(0.6, 12, 8), 0, 0, 0.1), '#ff5a36']]), false), c.solid); const turn = Math.atan2(c.track.at(20).x - mill.x, c.track.at(20).z - mill.z); w.position.set(mill.x + Math.sin(0) * 2.6, y + 12.4, mill.z + 2.7); scene.add(w); void turn; updates.push((dt) => { w.rotation.z -= dt * 0.7; }); }
  for (const q of spots.slice(2, 6)) { const y = land(q.x, q.z); const a = kit(q.x, y, q.z, r() * 6); a(box(4, 0.06, 4, 0, 0.12, 0), '#ff5a5a'); for (let i = -1; i <= 1; i++) { a(box(0.5, 0.07, 4, i * 1.3, 0.125, 0), '#ffffff'); a(box(4, 0.075, 0.5, 0, 0.126, i * 1.3), '#ffd9d9'); } a(at(roundedBox(1, 0.6, 0.7, 0.12), 0.8, 0.45, 0.6), '#c98f5c'); a(at(new THREE.SphereGeometry(0.45, 12, 9), -0.8, 0.5, 0.2), '#4fb445'); a(cyl(0.07, 0.07, 4, 2.6, 2, -1.6, 6), '#ffffff'); for (let i = 0; i < 8; i++) a(at(new THREE.SphereGeometry(2.6, 3, 5, i * TAU / 8, TAU / 8, 0, 1.15).scale(1, 0.55, 1), 2.6, 2.7, -1.6), i % 2 ? '#ffffff' : '#5b8def'); }
  balloons(c, 7, 34, 80); bunting(c, [0.05, 0.22, 0.58, 0.9], ['#ff5a36', '#ffd23f', '#4cc9b0', '#5b8def', '#ff9ad5']);
}
function balloons({ scene, r, mid, updates, solid }, n, low, reach) {
  const sets = [['#ff5a36', '#fff6e3'], ['#ffd23f', '#5b8def'], ['#4cc9b0', '#ffffff'], ['#b48cff', '#ffd23f'], ['#ff9ad5', '#ffffff']];
  for (let i = 0; i < n; i++) { const [a, b] = sets[i % 5], parts = []; for (let k = 0; k < 12; k++) parts.push([new THREE.SphereGeometry(6, 2, 12, k * TAU / 12, TAU / 12, 0, 2.5).scale(1, 1.12, 1), k % 2 ? a : b]); parts.push([at(roundedBox(1.9, 1.5, 1.9, 0.25), 0, -8.6, 0), '#a8743f']); for (const x of [-0.8, 0.8]) for (const z of [-0.8, 0.8]) parts.push([at(new THREE.CylinderGeometry(0.05, 0.05, 3.4, 4), x * 1.4, -6.5, z * 1.4), '#6d4a35']);
    const m = new THREE.Mesh(mergeColored(parts, false), solid), an = i / n * TAU + r(), q = 40 + r() * reach, y = low + r() * 34; scene.add(m); updates.push((dt, t) => { const u = an + t * 0.006; m.position.set(mid[0] + Math.cos(u) * (q + 60), y + Math.sin(t * 0.4 + i) * 1.6, mid[1] + Math.sin(u) * (q + 60)); m.rotation.y = t * 0.1 + i; }); }
}
/** Strings of little flags across the road. */
function bunting({ track, put, solid, EDGE, beside }, places, colors) {
  for (const f of places) { if (beside(f * track.length)) continue; const s = f * track.length, c = track.at(s), a = [c.x - Math.cos(c.dir) * (EDGE + 1), c.z - Math.sin(c.dir) * (EDGE + 1)], b = [c.x + Math.cos(c.dir) * (EDGE + 1), c.z + Math.sin(c.dir) * (EDGE + 1)], n = 20;
    for (const p of [a, b]) { put(p[0], p[1], cyl(0.13, 0.17, 8.4, p[0], c.y + 3.6, p[1], 8), '#ffffff'); put(p[0], p[1], at(new THREE.SphereGeometry(0.3, 10, 8), p[0], c.y + 7.9, p[1]), colors[0]); }
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, y = c.y + 7.6 - Math.sin(u * Math.PI) * 1.5, x = lerp(a[0], b[0], u), z = lerp(a[1], b[1], u), g = new THREE.CylinderGeometry(0.42, 0.42, 0.05, 3).rotateX(Math.PI / 2).rotateZ(Math.PI).scale(1, 1.25, 1).rotateY(-c.dir).translate(x, y - 0.3, z); put(c.x, c.z, g, colors[i % colors.length], solid); } }
}

// ---------------------------------------------------------------- Neon City
function city(c) {
  const { r, kit, put, scene, track, keep, clear, glow, soft, side, EDGE, box0, mid, spots, updates, pickOf } = c, NEON = ['#29e6ff', '#ff3fb4', '#ffe96b', '#9d7bff', '#5dff9b', '#ff8a3c'];
  const windows = keep(painted(512, 512, (g) => { g.fillStyle = '#17153f'; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const on = r(); g.fillStyle = on < 0.42 ? pickOf(['#ffd98a', '#ffe9b8', '#ffc36a', '#8fe9ff', '#ff9fe0']) : on < 0.6 ? '#3a3480' : '#211e58'; g.fillRect(x * 32 + 7, y * 32 + 6, 18, 20); } })); windows.wrapS = windows.wrapT = THREE.RepeatWrapping;
  const pos = [], uv = [], nor = [], wall = (x0, z0, x1, z1, y0, y1) => { const w = Math.round(Math.hypot(x1 - x0, z1 - z0) / 2.2) / 16, h = Math.round((y1 - y0) / 2.6) / 16, a = (r() * 16 | 0) / 16, b = (r() * 16 | 0) / 16, l = Math.hypot(x1 - x0, z1 - z0), n = [(z1 - z0) / l * -1, 0, (x1 - x0) / l]; for (const [x, y, z, u, v] of [[x0, y0, z0, 0, 0], [x1, y0, z1, w, 0], [x0, y1, z0, 0, h], [x1, y0, z1, w, 0], [x1, y1, z1, w, h], [x0, y1, z0, 0, h]]) { pos.push(x, y, z); uv.push(u + a, v + b); nor.push(...n); } };
  const signs = [], done = [];
  const tower = (x, z, w, d, h, near) => { const hw = w / 2, hd = d / 2; done.push([x, z, Math.max(w, d) * 0.72]); let y0 = -2.5, k = 1; const steps = h > 30 ? 2 : 1;
    for (let i = 0; i < steps; i++) { const y1 = i === steps - 1 ? h : h * 0.62, a = hw * k, b = hd * k; wall(x - a, z + b, x + a, z + b, y0, y1); wall(x + a, z + b, x + a, z - b, y0, y1); wall(x + a, z - b, x - a, z - b, y0, y1); wall(x - a, z - b, x - a, z + b, y0, y1); put(x, z, box(a * 2 + 0.5, 0.5, b * 2 + 0.5, x, y1, z), '#2b2566'); const n = pickOf(NEON); for (const [px, pz, lx, lz] of [[0, b + 0.2, a * 2 + 0.6, 0.25], [0, -b - 0.2, a * 2 + 0.6, 0.25], [a + 0.2, 0, 0.25, b * 2 + 0.6], [-a - 0.2, 0, 0.25, b * 2 + 0.6]]) put(x, z, box(lx, 0.28, lz, x + px, y1 + 0.3, z + pz), n, glow); y0 = y1; k = 0.72; }
    if (r() < 0.4) { put(x, z, cyl(0.12, 0.25, 9, x, h + 4.5, z, 6), '#4a448f'); put(x, z, at(new THREE.SphereGeometry(0.5, 8, 6), x, h + 9, z), '#ff4f6a', glow); }
    if (near) signs.push([x, z, hw, hd, h]); };
  // Houses along the street first, then taller ones behind.
  for (let s = 8; s < track.length; s += 9) for (const k of [-1, 1]) { const w = 9 + r() * 6, o = side(s, k * (EDGE + 5.5 + w / 2)), rad = w * 0.72; if (clear(o[0], o[2]) < w / 2 + 3.4 || done.some((q) => Math.hypot(q[0] - o[0], q[1] - o[2]) < q[2] + rad) || (s < 44 || s > track.length - 44)) continue; tower(o[0], o[2], w, w, 9 + r() * 17, true); }
  const wheel = spots.find((q) => q.r > 17); if (wheel) done.push([wheel.x, wheel.z, 21]);
  for (let i = 0; i < 900 && done.length < 190; i++) { const x = lerp(box0[0] - 85, box0[1] + 85, r()), z = lerp(box0[2] - 85, box0[3] + 85, r()), w = 11 + r() * 10; if (clear(x, z) < w * 0.72 + 9 || done.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2] + w * 0.66)) continue; tower(x, z, w, w, 20 + r() * 46); }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: windows, side: THREE.DoubleSide })); m.castShadow = false; scene.add(m); }
  // Neon signs, all from one picture.
  const WORDS = ['NOODLES', 'ARCADE', 'DINER', 'OPEN 24H', 'KARAOKE', 'BOWL-O', 'PIZZA', 'HOTEL', 'RECORDS', 'TACOS', 'ROBOTS', 'MILKSHAKE'], atlas = keep(painted(1024, 1024, (g) => WORDS.forEach((w, i) => { const x = i % 2 * 512, y = (i / 2 | 0) * 170, n = NEON[i % 6], m = NEON[(i + 2) % 6]; g.fillStyle = '#100d30'; g.fillRect(x + 4, y + 4, 504, 162); g.strokeStyle = m; g.lineWidth = 9; g.shadowColor = m; g.shadowBlur = 18; g.beginPath(); g.roundRect(x + 18, y + 18, 476, 134, 26); g.stroke(); g.font = `800 84px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = n; g.shadowBlur = 22; g.fillStyle = n; g.fillText(w, x + 256, y + 88, 430); g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,.75)'; g.fillText(w, x + 256, y + 88, 430); g.fillStyle = n; g.globalAlpha = 0.55; g.fillText(w, x + 256, y + 88, 430); g.globalAlpha = 1; })));
  const sp = [], su = []; signs.forEach(([x, z, hw, hd, h], i) => { const n = track.near(x, z), t = track.at(n.s), dx = t.x - x, dz = t.z - z, ax = Math.abs(dx) > Math.abs(dz), sg = Math.sign(ax ? dx : dz), w = Math.min(hw * 1.7, 9), hh = w * 0.33, y = Math.min(h - hh, 5 + r() * 5), e = (ax ? hw : hd) + 0.45, k = i % 12, u = k % 2 / 2, v = 1 - ((k / 2 | 0) + 1) * 170 / 1024;
    const p = (a, b, q, m) => { sp.push(...(ax ? [x + sg * e, y + b * hh / 2, z - sg * a * w / 2] : [x + sg * a * w / 2, y + b * hh / 2, z + sg * e])); su.push(u + q * 0.5, v + m * 170 / 1024); }; p(-1, -1, 0, 0); p(1, -1, 1, 0); p(-1, 1, 0, 1); p(1, -1, 1, 0); p(1, 1, 1, 1); p(-1, 1, 0, 1);
    const n2 = NEON[(i * 5 + 1) % 6]; for (const j of [-1, 1]) put(x, z, ax ? box(0.2, 0.2, hd * 1.9, x + sg * (e - 0.3), 3 + (j + 1) * 0.35, z) : box(hw * 1.9, 0.2, 0.2, x, 3 + (j + 1) * 0.35, z + sg * (e - 0.3)), n2, glow); });
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2)); scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: atlas }))); }
  // Street lamps with a cone of light and a pool on the road.
  for (let s = 14, i = 0; s < track.length - 8; s += 21, i++) { if (c.beside(s)) continue; const k = i % 2 ? 1 : -1, t = track.at(s), p = side(s, k * (EDGE + 0.8)), add = kit(p[0], p[1], p[2], -t.dir + (k > 0 ? Math.PI : 0)), n = i % 3 === 0 ? '#ffd98a' : i % 3 === 1 ? '#7ff0ff' : '#ff9fe6';
    add(cyl(0.12, 0.2, 7, 0, 3.5, 0, 8), '#4a4694'); add(at(roundedBox(3.4, 0.2, 0.3, 0.08), 1.5, 7, 0), '#4a4694'); add(at(roundedBox(1.5, 0.2, 0.6, 0.08), 2.7, 6.85, 0), n, glow); add(at(new THREE.CylinderGeometry(0.4, 2.9, 6.6, 14, 1, true), 2.7, 3.5, 0), new THREE.Color(n).multiplyScalar(0.011), soft); add(at(new THREE.CircleGeometry(3.6, 20).rotateX(-Math.PI / 2), 3.2, 0.16, 0), new THREE.Color(n).multiplyScalar(0.035), soft); }
  // Pillars and glowing arches of the bridge.
  for (let s = 0, last = -99; s < track.length; s += 1) { const t = track.at(s); if (t.y < 3 || s - last < 14) continue; const under = track.near(t.x, t.z, 0); let low = 1e9; for (const p of track.points) if (p.y < 2) low = Math.min(low, Math.hypot(p.x - t.x, p.z - t.z)); void under; last = s; if (low > EDGE + 3) for (const k of [-1, 1]) { const p = side(s, k * (EDGE - 1.5)); put(p[0], p[2], cyl(0.7, 0.9, t.y - 0.9, p[0], (t.y - 0.9) / 2, p[2], 12), '#4a4694'); put(p[0], p[2], at(new THREE.TorusGeometry(0.82, 0.09, 6, 18).rotateX(Math.PI / 2), p[0], t.y * 0.5, p[2]), k > 0 ? '#ff3fb4' : '#29e6ff', glow); } }
  for (let i = 0; i < 7; i++) { const s = track.length * (0.11 + i * 0.125); if (c.beside(s)) continue; const t = track.at(s), a = kit(t.x, t.y, t.z, -t.dir), n = NEON[i % 6]; for (let q = 0; q < 24; q++) { const u = q / 24 * Math.PI, v = (q + 1) / 24 * Math.PI, R = EDGE + 1.2, x0 = Math.cos(u) * R, y0 = Math.sin(u) * 8.6, x1 = Math.cos(v) * R, y1 = Math.sin(v) * 8.6, l = Math.hypot(x1 - x0, y1 - y0); if (track.at(s).y < 1.5 || true) a(at(new THREE.BoxGeometry(l + 0.1, 0.26, 0.26).rotateZ(Math.atan2(y1 - y0, x1 - x0)), (x0 + x1) / 2, (y0 + y1) / 2, 0), n, glow); } }
  if (wheel) { const g = new THREE.Group(), R = Math.min(15, wheel.r + 1), parts = [[new THREE.TorusGeometry(R, 0.3, 6, 48), '#29e6ff'], [new THREE.TorusGeometry(R * 0.82, 0.18, 6, 48), '#ff3fb4'], [new THREE.CylinderGeometry(1.3, 1.3, 1.4, 16).rotateX(Math.PI / 2), '#ffe96b']]; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; parts.push([new THREE.BoxGeometry(0.2, R, 0.2).translate(0, R / 2, 0).rotateZ(a), '#8a7bff'], [new THREE.IcosahedronGeometry(1.2, 1).translate(Math.sin(a) * R, Math.cos(a) * R, 0), NEON[i % 6]]); } g.add(new THREE.Mesh(mergeColored(parts, false), glow)); g.position.set(wheel.x, R + 3, wheel.z); g.rotation.y = 0.5; scene.add(g); const a = kit(wheel.x, 0, wheel.z, 0.5); for (const k of [-1, 1]) for (const q of [-1, 1]) a(at(new THREE.CylinderGeometry(0.3, 0.4, R + 4.4, 8), q * 3.4, (R + 3) / 2, k * 1.7, 0, 0, q * 0.36), '#4a4694'); updates.push((dt) => { g.children[0].rotation.z += dt * 0.16; }); }
  // An airship with a light belly crosses the sky.
  const ship = new THREE.Mesh(mergeColored([[new THREE.SphereGeometry(6, 20, 14).scale(2.1, 1, 1), '#ff7ac8'], [new THREE.SphereGeometry(6.04, 20, 3, 0, TAU, 1.35, 0.42).scale(2.1, 1, 1), '#ffe96b'], [at(roundedBox(5, 1.7, 2.4, 0.6), 0, -6.3, 0), '#29e6ff'], [box(4, 6, 0.4, -11.6, 0, 0), '#9d7bff'], [box(4, 0.4, 6, -11.6, 0, 0), '#9d7bff']], false), c.solid); scene.add(ship); updates.push((dt, t) => { const a = t * 0.025 + 1; ship.position.set(mid[0] + Math.cos(a) * 80, 62, mid[1] + Math.sin(a) * 80); ship.rotation.y = -a - Math.PI / 2; });
}

// ---------------------------------------------------------------- Lava Beach
function volcano(c) {
  const { r, kit, put, scatter, scene, track, land, box0, mid, peak, updates, spots, side, EDGE, glow, time, pickOf, keep } = c;
  const shore = (list) => list.filter((p) => p[1] < 7);
  scatter(TREES.palm(), shore(sow(c, 190, 2.4, 60, [7, 12], { near: 18, low: 0.2 })), { stretch: 0.25 });
  scatter(new THREE.IcosahedronGeometry(1, 0).scale(1.2, 0.8, 1), tinted(sow(c, 190, 1.6, 60, [0.6, 2.4], { near: 16, low: -1 }), r, [0x8a6a5c, 0x6f5450, 0xa8866a]), { material: new THREE.MeshLambertMaterial({ flatShading: true }), stretch: 0.5 });
  const bush = mergeColored([0, 1, 2, 3, 4, 5].map((i) => [new THREE.ConeGeometry(0.16, 1.1, 4).translate(0, 0.5, 0).rotateX(0.7).rotateY(i * 1.05), i % 2 ? 0x4fae4a : 0x7cc653]).concat([[at(new THREE.SphereGeometry(0.16, 6, 5), 0, 0.75, 0), 0xff5f7e]]), false); scatter(bush, shore(sow(c, 200, 1.2, 40, [1, 2.2], { near: 9, low: 0.2 })), { cast: false, small: true });
  // sea: the colour and the foam come from the depth of the bottom
  { const M = 330, n = 92, g = new THREE.PlaneGeometry(box0[1] - box0[0] + 2 * M, box0[3] - box0[2] + 2 * M, n, n).rotateX(-Math.PI / 2).translate(mid[0], -0.9, mid[1]), p = g.attributes.position, d = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), o = Math.max(box0[0] - x, x - box0[1], box0[2] - z, z - box0[3]); d[i] = o > 110 ? 6 : -0.9 - land(x, z); } g.setAttribute('deep', new THREE.BufferAttribute(d, 1));
    const m = new THREE.MeshPhongMaterial({ color: 0xffffff, specular: 0xffd9a8, shininess: 70, transparent: true }); m.onBeforeCompile = (s) => { s.uniforms.time = time; s.vertexShader = 'attribute float deep; varying float vDeep; varying vec2 vSea;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vDeep = deep; vSea = position.xz;');
      s.fragmentShader = 'uniform float time; varying float vDeep; varying vec2 vSea;\n' + s.fragmentShader.replace('#include <color_fragment>', `float w = sin(vSea.x * 0.35 + time * 0.9 + sin(vSea.y * 0.22 + time * 0.5) * 1.6) * 0.5 + sin(vSea.y * 0.5 - time * 0.7) * 0.5; float dd = vDeep + w * 0.22;
        vec3 sea = mix(vec3(0.16, 0.78, 0.72), vec3(0.02, 0.28, 0.55), smoothstep(0.3, 4.6, dd)); sea = mix(sea, sea * 1.25 + 0.03, smoothstep(0.55, 0.95, w));
        float foam = smoothstep(0.34, 0.2, dd) + smoothstep(0.1, 0.0, abs(dd - 0.95 - sin(time * 0.6) * 0.25)) * 0.65; diffuseColor = vec4(mix(sea, vec3(1.0), clamp(foam, 0.0, 1.0)), mix(0.82, 1.0, smoothstep(0.2, 2.0, dd)));`); };
    const sea = new THREE.Mesh(g, m); sea.receiveShadow = false; scene.add(sea); }
  // lava: streams from the crater, glowing pools, one lake below
  const lava = keep(painted(256, 256, (g) => { g.fillStyle = '#ff5a14'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 90; i++) { const x = r() * 256, y = r() * 256, q = 8 + r() * 26; g.fillStyle = pickOf(['#ff8a1c', '#ffb52e', '#ffe25e', '#e03a10', '#c42a10']); for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) { g.beginPath(); g.ellipse(x + dx, y + dy, q * 0.6, q, 0, 0, 7); g.fill(); } } })); lava.wrapS = lava.wrapT = THREE.RepeatWrapping;
  const hot = new THREE.MeshBasicMaterial({ map: lava, side: THREE.DoubleSide }), pos = [], uv = [];
  for (const [a0, len, w] of [[0.2, 34, 5], [0.95, 28, 3.4], [1.7, 34, 5.4], [2.5, 30, 3.6], [3.3, 34, 5.2], [4.1, 28, 3.4], [4.9, 34, 5.2], [5.6, 30, 3.8]]) { let prev = null; for (let i = 0; i <= 14; i++) { const q = 4 + i / 14 * len, a = a0 + Math.sin(i * 0.5) * 0.09, x = peak.x + Math.cos(a) * q, z = peak.z + Math.sin(a) * q, ww = w * (1 - i / 19) * 0.5 + 0.3, nx = -Math.sin(a) * ww, nz = Math.cos(a) * ww, A = [x + nx, land(x + nx, z + nz) + 0.6, z + nz], B = [x - nx, land(x - nx, z - nz) + 0.6, z - nz], y = Math.max(A[1], B[1]); A[1] = B[1] = y; if (c.clear(x, z) < 1.5) break; if (prev) for (const [p, u, v] of [[prev[0], 0, i - 1], [prev[1], 1, i - 1], [A, 0, i], [prev[1], 1, i - 1], [B, 1, i], [A, 0, i]]) { pos.push(...p); uv.push(u * 0.5, v * 0.22); } prev = [A, B]; } }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); scene.add(new THREE.Mesh(g, hot)); const lake = new THREE.Mesh(new THREE.CircleGeometry(8.4, 28).rotateX(-Math.PI / 2), hot); lake.position.set(peak.x, peak.y - 3.6, peak.z); scene.add(lake); updates.push((dt) => { lava.offset.y -= dt * 0.09; }); }
  { const list = []; for (let i = 0, s = 0; i < 26; i++) { s += track.length / 26; const t = track.at(s); if (t.y < 7) continue; for (const k of [-1, 1]) { const o = side(s, k * (EDGE + 3 + r() * 2)); const y = land(o[0], o[2]); if ([[2, 0], [-2, 0], [0, 2], [0, -2]].some(([a, b]) => Math.abs(land(o[0] + a, o[2] + b) - y) > 0.8)) continue; list.push([o, y]); put(o[0], o[2], at(new THREE.TorusGeometry(1.7, 0.45, 6, 12).rotateX(Math.PI / 2), o[0], y + 0.15, o[2]), '#4a3238'); put(o[0], o[2], at(new THREE.CircleGeometry(1.6, 14).rotateX(-Math.PI / 2), o[0], y + 0.32, o[2]), '#ff8a1c', glow); put(o[0], o[2], at(new THREE.CircleGeometry(0.9, 12).rotateX(-Math.PI / 2), o[0], y + 0.36, o[2]), '#ffd84a', glow); } } }
  // smoke over the crater
  const N = 16, smoke = new THREE.InstancedMesh(puff(), new THREE.MeshLambertMaterial({ color: 0x9a7f86, emissive: 0x5a3030 }), N), o = new THREE.Object3D(); smoke.frustumCulled = false; scene.add(smoke);
  updates.push((dt, t) => { for (let i = 0; i < N; i++) { const u = (t * 0.045 + i / N) % 1, q = 3.5 + u * 15; o.position.set(peak.x + Math.sin(i * 2.4) * 3 + u * u * 34, peak.y - 1 + u * 62, peak.z + Math.cos(i * 1.7) * 3 + u * 8); o.scale.setScalar(q * smooth(0, 0.12, u) * (1 - smooth(0.75, 1, u))); o.rotation.y = i; o.updateMatrix(); smoke.setMatrixAt(i, o.matrix); } smoke.instanceMatrix.needsUpdate = true; });
  // beach life: parasols, towels, boards, huts, a boat
  const beach = sow(c, 40, 3, 6, [1, 1], { near: 14, low: 0.2 }).filter((p) => p[1] < 4);
  beach.forEach((p, i) => { const a = kit(p[0], p[1] + 0.1, p[2], p[4]); if (i % 4 === 3) { for (let k = 0; k < 2; k++) { a(at(new THREE.SphereGeometry(1, 12, 10).scale(0.42, 1.9, 0.1), k * 1.1, 1.7, 0, 0.12, 0, 0.06), ['#4cc9b0', '#ff7a59', '#ffd23f', '#5b8def'][(i + k) % 4]); a(at(new THREE.BoxGeometry(0.08, 3.2, 0.24), k * 1.1, 1.7, 0, 0.12, 0, 0.06), '#ffffff'); } return; }
    const q = ['#ff5a36', '#19b5b1', '#ff9ad5', '#5b8def'][i % 4]; a(cyl(0.07, 0.07, 3.6, 0, 1.8, 0, 6), '#ffffff'); for (let k = 0; k < 8; k++) a(at(new THREE.SphereGeometry(2.4, 3, 4, k * TAU / 8, TAU / 8, 0, 1.15).scale(1, 0.55, 1), 0, 2.5, 0), k % 2 ? '#ffffff' : q); a(at(roundedBox(1.1, 0.08, 2.4, 0.03), 1.6, 0.12, 0.3), q); a(box(1.12, 0.09, 0.3, 1.6, 0.12, 0.9), '#ffffff'); });
  spots.slice(0, 8).forEach((q) => { const y = land(q.x, q.z); if (y > -1.5 && y < 5) return; if (y < -1.5) { const g = new THREE.Group(), m = new THREE.Mesh(mergeColored([[at(new THREE.SphereGeometry(1, 16, 8, 0, TAU, Math.PI / 2, Math.PI / 2).scale(1.5, 1.2, 3.4), 0, 0.9, 0), '#ffffff'], [at(new THREE.CylinderGeometry(1, 1, 0.16, 24).scale(1.52, 1, 3.42), 0, 0.92, 0), '#ff7a59'], [cyl(0.09, 0.09, 6, 0, 3.8, 0.3, 6), '#a8743f'], [at(new THREE.CylinderGeometry(0.02, 2.2, 4.6, 3, 1).scale(0.06, 1, 1), 0, 4, -0.9), '#ffd23f']], false), c.solid); g.add(m); scene.add(g); updates.push((dt, t) => { g.position.set(q.x, -0.95 + Math.sin(t * 1.1 + q.x) * 0.12, q.z); g.rotation.set(Math.sin(t * 0.8) * 0.05, q.x + t * 0.02, Math.sin(t * 1.3) * 0.07); }); } });
  for (let i = 0; i < 9; i++) { const s = (0.02 + i / 9) * track.length + 26, t = track.at(s); if (t.y > 4 || c.beside(s)) continue; const k = i % 2 ? 1 : -1, p = side(s, k * (EDGE + 6.5)), y = land(p[0], p[2]); if (y < 0 || c.clear(p[0], p[2]) < 4) continue; const a = kit(p[0], y, p[2], -t.dir - k * Math.PI / 2); for (const x of [-2, 2]) for (const z of [-1.5, 1.5]) a(cyl(0.16, 0.18, 3.4, x, 1.7, z, 7), '#8f5f34'); a(at(roundedBox(4.6, 1.2, 0.5, 0.12), 0, 0.7, 1.6), '#c98f5c'); a(at(roundedBox(4.9, 0.2, 0.9, 0.08), 0, 1.35, 1.7), '#ffe0a8'); a(at(roundedBox(4.4, 2.6, 0.3, 0.1), 0, 1.4, -1.6), '#b87b48'); for (let q = 0; q < 3; q++) a(at(new THREE.ConeGeometry(4 - q * 0.9, 1.5, 9), 0, 3.7 + q * 0.75, 0), ['#d9a850', '#e8bd66', '#f2cf80'][q]); for (let q = -1; q <= 1; q++) a(at(new THREE.SphereGeometry(0.28, 10, 8), q * 1.2, 1.7, 1.7), ['#ff7a59', '#ffd23f', '#7cc653'][q + 1]); }
  // torches at the fence on the mountain
  for (let s = 0; s < track.length; s += 24) { if (track.at(s).y < 5) continue; for (const k of [-1, 1]) { const p = side(s, k * (EDGE + 0.5)); put(p[0], p[2], cyl(0.12, 0.18, 2.8, p[0], p[1] + 1.4, p[2], 7), '#5a3a2a'); put(p[0], p[2], at(new THREE.ConeGeometry(0.34, 1, 8), p[0], p[1] + 3.2, p[2]), '#ffb52e', glow); put(p[0], p[2], at(new THREE.ConeGeometry(0.2, 0.6, 8), p[0], p[1] + 3.1, p[2]), '#fff2a0', glow); } }
  bunting(c, [0.03, 0.62, 0.86], ['#ff7a2f', '#ffd23f', '#19b5b1', '#fff1c9']);
}

// ---------------------------------------------------------------- Candy Cosmos
function candy(c) {
  const { r, kit, put, scatter, scene, track, side, EDGE, clear, box0, mid, updates, pickOf, solid, soft } = c, SWEET = ['#ff4f8b', '#7af0ff', '#ffe45e', '#a6ff9e', '#b48cff', '#ff9f4a'];
  const swirl = (a, x, y, z, q, c1, c2) => { a(at(new THREE.CylinderGeometry(q, q, q * 0.32, 26).rotateX(Math.PI / 2), x, y, z), c1); for (const d of [-1, 1]) for (let i = 0; i < 34; i++) { const t = i / 34, an = t * 13, rr = q * (0.1 + t * 0.82); a(at(new THREE.SphereGeometry(q * (0.06 + t * 0.05), 5, 4).scale(1, 1, 0.5), x + Math.cos(an * d) * rr, y + Math.sin(an * d) * rr, z + d * q * 0.16), c2); } };
  const lolly = (a, x, z, h, q, i) => { a(cyl(0.16, 0.16, h, x, h / 2, z, 8), '#ffffff'); swirl(a, x, h + q * 0.7, z, q, SWEET[i % 6], '#ffffff'); };
  const cane = (a, x, z, h, flipX = 1) => { for (let i = 0; i < 12; i++) a(at(new THREE.CylinderGeometry(0.28, 0.28, h / 12 + 0.02, 10), x, h / 12 * (i + 0.5), z), i % 2 ? '#ffffff' : '#ff4f6a'); for (let i = 0; i < 9; i++) { const u = i / 9 * Math.PI, v = (i + 1) / 9 * Math.PI, q = 1.1, x0 = x + flipX * (q - Math.cos(u) * q), y0 = h + Math.sin(u) * q, x1 = x + flipX * (q - Math.cos(v) * q), y1 = h + Math.sin(v) * q; a(at(new THREE.CylinderGeometry(0.28, 0.28, Math.hypot(x1 - x0, y1 - y0) + 0.12, 10).rotateZ(Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2), (x0 + x1) / 2, (y0 + y1) / 2, z), i % 2 ? '#ff4f6a' : '#ffffff'); } };
  const gum = (a, x, z, q, col) => a(at(new THREE.SphereGeometry(q, 16, 9, 0, TAU, 0, Math.PI / 2).scale(1, 1.25, 1), x, 0, z), col);
  const cup = (a, x, z, q, i) => { a(cyl(q, q * 0.72, q * 1.1, x, q * 0.55, z, 16), SWEET[(i + 1) % 6]); for (let k = 0; k < 3; k++) a(at(new THREE.SphereGeometry(q * (1.12 - k * 0.3), 16, 9).scale(1, 0.55, 1), x, q * (1.25 + k * 0.42), z), i % 2 ? '#fff3fb' : '#ffb3e0'); a(at(new THREE.SphereGeometry(q * 0.26, 12, 9), x, q * 2.45, z), '#ff3355'); };
  const cone = (a, x, z, q, i) => { a(at(new THREE.ConeGeometry(q, q * 2.6, 14), x, q * 1.3, z, 0, 0, 0).rotateX(0), '#e0a55c'); };
  // islands: big cookies with sweets on top
  const isle = (x, y, z, q, seed) => { const a = kit(x, y, z, seed * 1.7); a(at(new THREE.CylinderGeometry(q, q * 0.9, 1.5, 26), 0, -0.75, 0), '#e0a25e'); a(at(new THREE.CylinderGeometry(q * 0.93, q * 0.95, 0.3, 26), 0, 0, 0), '#ffe3f5'); a(at(new THREE.ConeGeometry(q * 0.82, q * 1.1, 12).rotateX(Math.PI), 0, -1.5 - q * 0.5, 0), '#c98548'); for (let i = 0; i < 9; i++) { const an = i / 9 * TAU + seed; a(at(new THREE.SphereGeometry(0.42, 8, 6).scale(1, 0.6, 1), Math.cos(an) * q * 0.98, -0.7, Math.sin(an) * q * 0.98), '#5a3324'); }
    const n = seed % 5; if (n === 0) { lolly(a, 0, 0, q * 1.1, q * 0.42, seed); gum(a, q * 0.5, q * 0.3, 1.1, SWEET[(seed + 2) % 6]); gum(a, -q * 0.5, -q * 0.2, 0.8, SWEET[(seed + 4) % 6]); } else if (n === 1) { cane(a, -0.6, 0, q * 1.1); cane(a, 1.4, q * 0.35, q * 0.75, -1); gum(a, q * 0.45, -q * 0.4, 1, SWEET[seed % 6]); } else if (n === 2) { cup(a, 0, 0, q * 0.4, seed); gum(a, q * 0.6, 0.6, 0.8, SWEET[(seed + 1) % 6]); } else if (n === 3) for (let i = 0; i < 5; i++) gum(a, Math.cos(i * 1.26) * q * 0.5, Math.sin(i * 1.26) * q * 0.5, 0.9 + (i % 3) * 0.45, SWEET[(seed + i) % 6]); else { lolly(a, -q * 0.3, 0, q * 0.8, q * 0.3, seed + 1); lolly(a, q * 0.35, q * 0.2, q * 1.15, q * 0.34, seed + 3); cup(a, 0, -q * 0.5, q * 0.22, seed); } };
  let n = 0; for (let s = 14; s < track.length; s += 15) { const k = n % 2 ? 1 : -1, q = 4.5 + r() * 3.5, o = side(s, k * (EDGE + q + 1.5 + r() * 5)); if (s < 40 && k > 0) continue; if (clear(o[0], o[2]) < q + 0.5) { n++; continue; } isle(o[0], o[1] - 0.6 - r() * 1.6, o[2], q, n++); }
  for (let i = 0; i < 26; i++) { const x = lerp(box0[0] - 80, box0[1] + 80, r()), z = lerp(box0[2] - 80, box0[3] + 80, r()), q = 6 + r() * 8; if (clear(x, z) < q + 8) continue; isle(x, -12 + r() * 34, z, q, 40 + i); }
  // cotton candy far below, sprinkles in the air
  const fluff = []; for (let i = 0; i < 130; i++) { const a = r() * TAU, q = Math.sqrt(r()) * 330; fluff.push([mid[0] + Math.cos(a) * q, -34 - r() * 14, mid[1] + Math.sin(a) * q, 14 + r() * 20, 0, pickOf(['#ffb3e0', '#ff9fd8', '#d9b0ff', '#b8dcff', '#ffd1ee'])]); } scatter(puff().scale(1, 0.55, 1), fluff, { cast: false, material: new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x7a4a90 }) });
  const bits = []; for (let i = 0; i < 260; i++) { const x = lerp(box0[0] - 40, box0[1] + 40, r()), z = lerp(box0[2] - 40, box0[3] + 40, r()); bits.push([x, 1 + r() * 38, z, 0.8 + r() * 0.9, r() * 6, pickOf(SWEET)]); } scatter(mergeColored([[new THREE.CapsuleGeometry(0.16, 0.7, 3, 7).rotateZ(1.1), '#ffffff']], false), bits.filter((b) => clear(b[0], b[2]) > 1 || b[1] > 26), { cast: false, small: true });
  // planets: a doughnut, a striped gumball with a ring, a bitten biscuit moon
  const planet = (parts, x, y, z, s, spin) => { const m = new THREE.Mesh(mergeColored(parts, false), new THREE.MeshLambertMaterial({ vertexColors: true, fog: false })); m.position.set(mid[0] + x, y, mid[1] + z); m.scale.setScalar(s); m.rotation.set(0.6, 0, 0.35); scene.add(m); updates.push((dt) => m.rotateOnAxis(UP, dt * spin)); };
  const donut = (icing) => { const p = [[new THREE.TorusGeometry(1, 0.46, 18, 40).rotateX(Math.PI / 2), '#e0a25e'], [new THREE.TorusGeometry(1, 0.47, 18, 40).rotateX(Math.PI / 2).scale(1.005, 0.86, 1.005).translate(0, 0.09, 0), icing]]; for (let i = 0; i < 70; i++) { const a = r() * TAU, b = 0.5 + r() * 2.1, q = 1 + Math.cos(b) * 0.47; p.push([new THREE.CapsuleGeometry(0.028, 0.09, 2, 5).rotateX(1.5).rotateY(r() * 6).translate(Math.cos(a) * q, 0.09 + Math.sin(b) * 0.42, Math.sin(a) * q), pickOf(SWEET.concat('#ffffff'))]); } return p; };
  planet(donut('#ff6fb5'), 60, 120, -330, 62, 0.05); planet(donut('#7a4a34'), -330, 80, 90, 40, -0.06); planet(donut('#7af0ff'), 300, 60, 150, 30, 0.08);
  const ball = []; for (let i = 0; i < 8; i++) ball.push([new THREE.SphereGeometry(1, 32, 3, 0, TAU, i * Math.PI / 8, Math.PI / 8), i % 2 ? '#fff3fb' : '#7ad9ff']); ball.push([new THREE.RingGeometry(1.4, 1.9, 48).rotateX(-Math.PI / 2), '#ffe45e'], [new THREE.RingGeometry(1.4, 1.9, 48).rotateX(Math.PI / 2), '#ffe45e']); planet(ball, -210, 130, -250, 40, 0.06); planet([[new THREE.SphereGeometry(1, 28, 18), '#ffb060'], ...Array.from({ length: 16 }, () => { const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); return [new THREE.SphereGeometry(0.17, 8, 6).translate(v.x * 0.93, v.y * 0.93, v.z * 0.93), '#7a4428']; })], 230, 150, -160, 28, 0.05);
  // arches of candy canes over the road
  for (const f of [0.17, 0.4, 0.6, 0.93]) { const s = f * track.length; if (c.beside(s)) continue; const t = track.at(s), a = kit(t.x, t.y, t.z, -t.dir), R = EDGE + 1.1; for (let q = 0; q < 26; q++) { const u = q / 26 * Math.PI, v = (q + 1) / 26 * Math.PI, x0 = Math.cos(u) * R, y0 = Math.sin(u) * 8.8, x1 = Math.cos(v) * R, y1 = Math.sin(v) * 8.8; a(at(new THREE.CylinderGeometry(0.42, 0.42, Math.hypot(x1 - x0, y1 - y0) + 0.2, 10).rotateZ(Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2), (x0 + x1) / 2, (y0 + y1) / 2, 0), q % 2 ? '#ffffff' : ['#ff4f6a', '#39c6e0', '#b48cff', '#ff9f4a'][Math.round(f * 10) % 4]); } swirl(a, 0, 8.9, 0.2, 1.5, '#ffe45e', '#ff4f8b'); }
  void cone; void soft; void put; void solid;
}
const UP = new THREE.Vector3(0, 1, 0);
