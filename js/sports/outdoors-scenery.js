// Everything that stands still (or nearly) around the lake and in the woods. Merged into a few meshes, so it costs little.
import { THREE, at, box, cyl, rng } from './baseball-kit.js';

const LEAF = ['#4f9e4a', '#5db055', '#438c48', '#6cbb58'], WOOD = '#80553a', CREAM = '#fff6e0', RED = '#e8483a', GOLD = '#ffd23f';

/** Round and pointed trees into `out` as [geometry, colour] pairs. */
function tree(out, r, x, y, z, q, pointed = false) {
  out.push([cyl(0.15 * q, 0.26 * q, 1.7 * q, x, y + 0.85 * q, z, 7), WOOD]);
  if (pointed) { for (const [h, w, up] of [[1.9, 1.25, 1.9], [1.7, 1, 2.9], [1.5, 0.7, 3.8]]) out.push([at(new THREE.ConeGeometry(w * q, h * q, 8), x, y + up * q, z, 0, r() * 3), LEAF[(up * 10 | 0) % 3]]); return; }
  const c = Math.floor(r() * 3);
  for (const [a, b, d, s] of [[0, 2.5, 0, 1.2], [0.75, 2.1, 0.2, 0.8], [-0.7, 2.2, -0.1, 0.85], [0.1, 3.3, 0, 0.8]]) out.push([at(new THREE.IcosahedronGeometry(s * q, 1), x + a * q, y + b * q, z + d * q), LEAF[(c + (b > 3 ? 1 : 0)) % 4]]);
}
function clouds(st, parent, seed, y, z, wide = 60) {
  const r = rng(seed), puffs = [];
  for (let i = 0; i < 6; i++) { const x = -wide + i * wide * 0.4 + r() * 6, h = y + r() * 9, q = 1.6 + r() * 1.6; for (let k = 0; k < 4; k++) puffs.push([at(new THREE.SphereGeometry(q * (k % 3 ? 1 : 1.35), 12, 8).scale(1.4, 0.7, 1), x + k * q * 1.3, h + r() * 0.8, z), '#ffffff']); }
  const g = new THREE.Group(); parent.add(g);
  st.solid(puffs, { cast: false, receive: false, flat: false, parent: g, material: new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: '#7f8a9c' }) });
  return g;
}

/** Water that glitters: bright far away, deeper close by, with the far bank mirrored in it. */
function water(w, d, z) {
  const m = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 } },
    vertexShader: 'varying vec2 p; void main(){ p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float time; varying vec2 p;
      void main(){
        float far=smoothstep(4.,-24.,p.y);
        vec3 c=mix(vec3(.035,.29,.42),vec3(.22,.60,.70),far);
        float bend=sin(p.x*.8+time*.6)*.7+sin(p.x*2.3-time*.9)*.25;
        c=mix(c,vec3(.10,.33,.20),smoothstep(-15.,-24.,p.y+bend)*.62);
        float a=sin(p.x*1.1+time*.8+sin(p.y*1.7+time*.5)*1.8), b=sin(p.y*(3.2-far*1.6)-time*1.1+sin(p.x*.9)*1.4);
        float w=a*b;
        c+=vec3(.05,.10,.11)*w*(1.-far*.5);
        c+=vec3(.75,.85,.8)*smoothstep(.86,.98,w)*(.22+far*.3);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }` });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(0, 0, z), m);
  return mesh;
}

export function buildLake(st, parent, pierW) {
  const r = rng(12), solid = [], soft = [], tiny = [];
  const lake = water(90, 60, -14); parent.add(lake);
  // Banks: behind the pier, on both sides and across the lake.
  for (const [x, z, w, h, d] of [[-24, -8, 13, 1, 22], [25, -10, 13.5, 1.1, 24], [0, -34, 60, 1.7, 9], [-14, -31, 14, 2.4, 5], [17, -32, 16, 2.8, 5]]) soft.push([at(new THREE.SphereGeometry(1, 28, 10).scale(w, h, d), x, -0.25, z), '#7cc356']);
  for (const [x, z, w, h, d] of [[-24, -8, 13.5, 0.55, 22.6], [25, -10, 14, 0.6, 24.6], [0, -34, 61, 0.7, 9.8]]) soft.push([at(new THREE.SphereGeometry(1, 28, 8).scale(w, h, d), x, -0.25, z), '#ecd9a0']);
  for (const [x, z, w, h, c] of [[-42, -70, 34, 13, '#6cab63'], [4, -84, 46, 17, '#62a06a'], [48, -72, 36, 14, '#73b268'], [-14, -100, 60, 25, '#7fb09a'], [60, -104, 60, 27, '#86b5a4']]) soft.push([at(new THREE.SphereGeometry(1, 26, 12).scale(w, h, w * 0.6), x, -h * 0.12, z), c]);
  for (let i = 0; i < 26; i++) tree(solid, r, -34 + i * 2.8 + r() * 1.4, 0.9, -29 - r() * 6, 0.95 + r() * 0.7, r() < 0.45);
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) tree(solid, r, s * (14.8 + r() * 6), 0.45, 0 - i * 3 - r() * 2, 0.9 + r() * 0.7, r() < 0.35);
  // A red cabin with its own little jetty.
  const cx = 8.2, cz = -25.6;
  solid.push([box(4.2, 2.3, 3, cx, 2.2, cz), '#c9533f'], [box(4.5, 0.16, 3.2, cx, 1.05, cz), CREAM], [box(0.8, 1.5, 0.1, cx - 0.9, 1.85, cz + 1.53), CREAM], [box(0.9, 0.8, 0.1, cx + 0.95, 2.35, cz + 1.53), '#bfe9f7'], [box(1.1, 0.12, 0.16, cx + 0.95, 1.9, cz + 1.56), CREAM], [box(0.5, 1.3, 0.5, cx + 1.3, 4.5, cz - 0.4), '#a59a90']);
  for (const s of [-1, 1]) solid.push([box(2.9, 0.18, 3.6, 0, 0, 0).rotateZ(-s * 0.62).translate(cx + s * 1.13, 4.05, cz), '#5a4a52']);
  solid.push([box(1.1, 0.14, 4.4, cx - 0.9, 0.42, cz + 3.6), '#b98a57']); for (const z of [2, 5.5]) solid.push([cyl(0.09, 0.09, 1, cx - 1.3, 0.1, cz + z, 6), WOOD], [cyl(0.09, 0.09, 1, cx - 0.5, 0.1, cz + z, 6), WOOD]);
  // Rocks, reeds and flowers along the near banks.
  for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1, q = 0.25 + r() * 0.4; solid.push([at(new THREE.IcosahedronGeometry(q, 0).scale(1.3, 0.8, 1), s * (10.8 + r() * 1.4), 0.05, 1.5 - i * 0.9), i % 3 ? '#a9adb0' : '#8f9599']); }
  for (let i = 0; i < 70; i++) { const s = i % 2 ? 1 : -1, x = s * (9.3 + r() * 2.6), z = 3.2 - r() * 9, h = 0.8 + r() * 0.9; tiny.push([at(new THREE.CylinderGeometry(0.015, 0.03, h, 4), x, h / 2, z, 0, 0, (r() - 0.5) * 0.25), '#5c9a46']); if (i % 2) tiny.push([at(new THREE.CapsuleGeometry(0.045, 0.2, 2, 6), x, h, z), '#7a4a2c']); }
  st.solid(soft, { cast: false, receive: false, flat: false, parent }); st.solid(solid, { cast: false, parent }); st.solid(tiny, { cast: false, receive: false, parent });
  // Lily pads
  const pads = [];
  for (const [x, z] of [[-7.6, 0.4], [-8.3, -1], [-6.9, -1.7], [-8.8, -2.6], [7.7, 0.1], [8.5, -1.3], [7.2, -2.4], [9, -3.2], [-7.4, -4.2], [8.1, -4.8]]) { const q = 0.36 + r() * 0.2; pads.push([at(new THREE.CylinderGeometry(q, q, 0.03, 14, 1, false, 0.4, 5.7), x, 0.03, z, 0, r() * 6), '#4fa653']); if (r() < 0.6) for (let k = 0; k < 6; k++) pads.push([at(new THREE.SphereGeometry(0.09, 6, 5).scale(0.6, 1, 0.6), x + Math.cos(k) * 0.08, 0.13, z + Math.sin(k) * 0.08), k % 2 ? '#ff9ec4' : '#ffd6e6']); }
  const padMesh = st.solid(pads, { cast: false, receive: false, parent });
  // The pier: planks, posts with rope, a bucket and a tackle box.
  const pier = [], n = Math.round(pierW / 0.42);
  for (let i = 0; i < n; i++) pier.push([box(pierW / n - 0.03, 0.12, 3.1, -pierW / 2 + (i + 0.5) * pierW / n, 0.64, 4.2), ['#c08a54', '#b57f4a', '#c99561'][(i * 7) % 3]]);
  pier.push([box(pierW + 0.1, 0.2, 0.16, 0, 0.5, 2.7), '#8a5d38'], [box(pierW + 0.1, 0.2, 0.16, 0, 0.5, 5.7), '#8a5d38']);
  for (const s of [-1, 1]) {
    for (const z of [2.75, 5.6]) pier.push([cyl(0.13, 0.15, 1.9, s * (pierW / 2 - 0.05), 0.45, z, 8), '#7a5230'], [cyl(0.16, 0.16, 0.1, s * (pierW / 2 - 0.05), 1.42, z, 8), CREAM]);
    const rope = new THREE.CatmullRomCurve3([[0, 1.25, 2.75], [0, 0.98, 4.2], [0, 1.25, 5.6]].map(([, y, z]) => new THREE.Vector3(s * (pierW / 2 - 0.05), y, z))); pier.push([new THREE.TubeGeometry(rope, 12, 0.035, 6), '#efe0b8']);
  }
  const bx = pierW / 2 - 0.55; pier.push([cyl(0.2, 0.15, 0.32, bx, 0.86, 5.0, 14), '#5b8def'], [cyl(0.21, 0.21, 0.04, bx, 1.02, 5.0, 14), '#dfe9ff'], [box(0.5, 0.24, 0.3, -bx, 0.82, 5.05, 0.3), RED], [box(0.52, 0.06, 0.32, -bx, 0.96, 5.05, 0.3), GOLD]);
  st.solid(pier, { parent });
  // Things that move a little: a rowing boat, ducks, clouds.
  const boat = new THREE.Group(); boat.position.set(-7.5, 0.1, -11.5); boat.rotation.y = 0.5; parent.add(boat);
  st.solid([[at(new THREE.SphereGeometry(1, 16, 8, 0, 7, Math.PI / 2, Math.PI / 2).scale(1.9, 0.6, 0.75), 0, 0.42, 0), RED], [at(new THREE.TorusGeometry(1, 0.06, 6, 28).rotateX(Math.PI / 2).scale(1.9, 1, 0.75), 0, 0.42, 0), CREAM], [at(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2).scale(1.8, 1, 0.7), 0, 0.3, 0), '#a8673a'], [box(0.3, 0.07, 1.3, -0.4, 0.44, 0), '#d8a368'], [box(0.3, 0.07, 1.2, 0.7, 0.44, 0), '#d8a368'], [at(new THREE.CylinderGeometry(0.03, 0.03, 2.6, 6).rotateX(1.35), 0.1, 0.55, 0.9), '#d8a368']], { parent: boat, cast: false });
  const ducks = [0, 1, 2].map((i) => { const g = new THREE.Group(), q = i ? 0.55 : 1; st.solid([[at(new THREE.SphereGeometry(0.3, 12, 8).scale(1.35, 0.75, 0.9), 0, 0.14, 0), i ? GOLD : '#fffaf0'], [at(new THREE.SphereGeometry(0.17, 10, 8), 0.34, 0.44, 0), i ? '#ffe27a' : '#3f9a55'], [at(new THREE.ConeGeometry(0.07, 0.18, 6).rotateZ(-Math.PI / 2), 0.55, 0.42, 0), '#f2a33d'], [at(new THREE.ConeGeometry(0.12, 0.25, 5).rotateZ(1.1), -0.42, 0.26, 0), i ? GOLD : '#fffaf0']], { parent: g, cast: false, flat: false }); g.scale.setScalar(q); parent.add(g); return g; });
  const sky = clouds(st, parent, 5, 17, -75);
  return {
    update(t, dt) {
      lake.material.uniforms.time.value = t;
      boat.position.y = 0.06 + Math.sin(t * 1.1) * 0.05; boat.rotation.z = Math.sin(t * 0.9) * 0.03; padMesh.position.y = Math.sin(t * 1.3) * 0.012;
      ducks.forEach((d, i) => { const a = t * 0.16 - i * 0.24, x = 6.4 + Math.cos(a) * 2.6, z = -8.5 + Math.sin(a) * 2; d.position.set(x, Math.sin(t * 2.2 + i) * 0.03, z); d.rotation.y = -a - Math.PI / 2; });
      sky.position.x = Math.sin(t * 0.012) * 9;
    },
  };
}

export function buildWoods(st, parent) {
  const r = rng(31), soft = [], solid = [], far = [], tiny = [];
  soft.push([box(140, 0.2, 90, 0, -0.1, -22), '#86cc5c']);
  // A path that winds into the trees, and the hills behind them.
  for (let i = 0; i < 16; i++) soft.push([at(new THREE.CylinderGeometry(1.7 - i * 0.06, 1.7 - i * 0.06, 0.02, 18).scale(1.35, 1, 0.8), Math.sin(i * 0.45) * 1.6 + 0.6, 0.012 + i * 0.001, 4.5 - i * 1.35), '#e2c98f']);
  for (const [x, z, w, h, c] of [[-34, -52, 30, 10, '#8cc58a'], [8, -60, 42, 13, '#97cc9b'], [46, -54, 32, 11, '#8ac38c']]) soft.push([at(new THREE.SphereGeometry(1, 24, 12).scale(w, h, w * 0.5), x, -h * 0.12, z), c]);
  // Pale trees far away, clearer ones closer: the middle stays calm so that the animals stand out.
  for (let i = 0; i < 24; i++) { const x = -30 + i * 2.6 + r(), z = -23 - r() * 7, q = 1.2 + r() * 0.8; far.push([cyl(0.2 * q, 0.3 * q, 2 * q, x, q, z, 6), '#8fa57e'], [at(r() < 0.5 ? new THREE.ConeGeometry(1.2 * q, 4 * q, 7) : new THREE.IcosahedronGeometry(1.5 * q, 1), x, 3.2 * q, z), ['#8cc48b', '#80bb84', '#98cc92'][i % 3]]); }
  for (let i = 0; i < 13; i++) tree(solid, r, -17 + i * 2.85 + r() * 0.9, 0, -9.5 - r() * 4.5, 0.95 + r() * 0.5, i % 3 === 1);
  for (const [x, z, q] of [[-9.6, -2.2, 1.55], [9.9, -2.6, 1.6], [-12.4, -5.5, 1.5], [12.6, -5, 1.45]]) tree(solid, r, x, 0, z, q);
  // Bushes, logs, stones, mushrooms, ferns
  for (const [x, z, q] of [[-6.8, -4.6, 0.8], [-5.8, -5.2, 0.55], [7.1, -4.8, 0.85], [6, -5.4, 0.5], [-1.9, -7.2, 0.6], [2.7, -7.6, 0.7], [-8.6, 1.6, 0.6], [8.8, 1.4, 0.65]]) for (const [a, b, s] of [[0, 0.5, 1], [0.8, 0.35, 0.7], [-0.75, 0.38, 0.75]]) solid.push([at(new THREE.IcosahedronGeometry(s * q, 1).scale(1.1, 0.9, 1), x + a * q, b * q, z), LEAF[(x + 20 | 0) % 4]]);
  solid.push([at(new THREE.CylinderGeometry(0.42, 0.46, 3, 12).rotateZ(Math.PI / 2).rotateY(0.25), -6.4, 0.4, -1.9), '#8f623f'], [at(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 12).rotateZ(Math.PI / 2).rotateY(0.25), -4.93, 0.4, -2.27), '#e8c791'], [cyl(0.55, 0.68, 0.6, 6.6, 0.3, -2.1, 12), '#8f623f'], [cyl(0.5, 0.5, 0.04, 6.6, 0.61, -2.1, 12), '#e8c791']);
  for (let i = 0; i < 9; i++) { const s = i % 2 ? 1 : -1; solid.push([at(new THREE.IcosahedronGeometry(0.2 + r() * 0.3, 0).scale(1.3, 0.8, 1), s * (4.4 + r() * 5), 0.08, -3 - r() * 4), '#a9adb0']); }
  for (const [x, z, q] of [[-5.5, -1.1, 1], [-5.1, -0.9, 0.7], [5.8, -1.2, 1.1], [6.2, -0.9, 0.7], [-7.9, 0.4, 0.9], [7.7, 0.2, 0.8]]) { tiny.push([cyl(0.06 * q, 0.08 * q, 0.26 * q, x, 0.13 * q, z, 8), CREAM], [at(new THREE.SphereGeometry(0.2 * q, 12, 6, 0, 7, 0, Math.PI / 2), x, 0.24 * q, z), RED]); for (let k = 0; k < 4; k++) tiny.push([at(new THREE.SphereGeometry(0.03 * q, 5, 4), x + Math.cos(k * 1.7) * 0.12 * q, 0.38 * q, z + Math.sin(k * 1.7) * 0.12 * q), '#ffffff']); }
  for (let i = 0; i < 190; i++) { const x = (r() - 0.5) * 24, z = 4 - r() * 13, h = 0.16 + r() * 0.2; for (const a of [-0.35, 0, 0.35]) tiny.push([at(new THREE.ConeGeometry(0.03, h, 3), x + a * 0.16, h / 2, z, 0, 0, -a), i % 2 ? '#66b04a' : '#74bd52']); }
  for (let i = 0; i < 110; i++) { const s = r() < 0.5 ? -1 : 1; tiny.push([at(new THREE.OctahedronGeometry(0.06 + r() * 0.04), s * (2.6 + r() * 8), 0.16 + r() * 0.1, 3 - r() * 10), ['#ff7fa8', '#ffffff', GOLD, '#b58cff'][i % 4]]); }
  st.solid(soft, { cast: false, flat: false, parent }); st.solid(far, { cast: false, receive: false, parent }); st.solid(solid, { parent }); st.solid(tiny, { cast: false, receive: false, parent });
  // Sunbeams between the trees
  const beam = new THREE.MeshBasicMaterial({ color: '#fff3c0', transparent: true, opacity: 0.09, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }), beams = [];
  for (const [x, z, w] of [[-6, -7, 1.6], [-1.6, -8, 1], [3.8, -7.4, 1.9], [8.2, -8, 1.2]]) { const g = new THREE.PlaneGeometry(w, 15); g.attributes.position.setX(2, -w); g.attributes.position.setX(3, w); const m = new THREE.Mesh(g, beam.clone()); m.position.set(x, 5, z); m.rotation.z = -0.32; parent.add(m); beams.push(m); }
  const sky = clouds(st, parent, 8, 15, -62, 50);
  const flies = [0, 1, 2, 3].map((i) => { const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: ['#ff9f43', '#5b8def', '#ff7ac8', '#ffe27a'][i], side: THREE.DoubleSide }); for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.CircleGeometry(0.09, 8).translate(s * 0.08, 0, 0), m); g.add(w); } parent.add(g); return g; });
  return {
    update(t) {
      sky.position.x = Math.sin(t * 0.015) * 8;
      beams.forEach((b, i) => { b.material.opacity = 0.07 + Math.sin(t * 0.5 + i * 1.7) * 0.035; });
      flies.forEach((g, i) => { const a = t * 0.5 + i * 1.7; g.position.set((i % 2 ? 1 : -1) * 6.5 + Math.sin(a) * 1.4, 0.8 + Math.sin(a * 2.3) * 0.3, 0.6 + Math.cos(a * 1.3)); g.children[0].rotation.y = Math.sin(t * 16 + i) * 1.1; g.children[1].rotation.y = -g.children[0].rotation.y; });
    },
  };
}

/** A friendly cartoon fish that swims towards +x. userData.paint(colour) recolours it. */
export function makeFish(q = 1) {
  const g = new THREE.Group(), skin = new THREE.MeshLambertMaterial(), fin = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), belly = new THREE.MeshLambertMaterial({ color: '#fff6e0' }), white = new THREE.MeshBasicMaterial({ color: '#ffffff' }), ink = new THREE.MeshBasicMaterial({ color: '#1c1530' });
  const add = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x * q, y * q, z * q); g.add(o); return o; };
  add(new THREE.SphereGeometry(0.3 * q, 18, 12).scale(1.55, 0.85, 0.6), skin); add(new THREE.SphereGeometry(0.27 * q, 16, 10).scale(1.4, 0.62, 0.62), belly, 0.03, -0.075);
  const tri = (pts) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x * q, y * q))); return new THREE.ShapeGeometry(s); };
  add(tri([[0, 0], [-0.32, 0.27], [-0.22, 0], [-0.32, -0.27]]), fin, -0.4); add(tri([[-0.2, 0], [0.16, 0], [-0.14, 0.2]]), fin, 0, 0.22); add(tri([[0, 0], [-0.2, -0.13], [-0.03, -0.16]]), fin, 0.08, -0.06, 0.2);
  for (const s of [-1, 1]) { add(new THREE.SphereGeometry(0.062 * q, 10, 8), white, 0.29, 0.07, s * 0.115); add(new THREE.SphereGeometry(0.034 * q, 8, 6), ink, 0.325, 0.075, s * 0.145); }
  const c = new THREE.Color();
  g.userData.paint = (color) => { skin.color.set(color); fin.color.copy(c.set(color).multiplyScalar(0.72)); };
  return g;
}
