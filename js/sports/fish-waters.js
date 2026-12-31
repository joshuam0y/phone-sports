// The three waters to fish in: a sunny lagoon, a neon pier at night and the open sea from a white boat. Everything that stands still is
// merged into a few meshes. build(st, parent, wide) -> {sky, fog, light, spray, update(t, dt)}; wide: metres everybody needs side by side.
import { THREE, at, box, cyl, rng, roundedBox } from './baseball-kit.js';
import { TREES } from '../scene-trees.js';

const ball = (q, x, y, z, a = 14, b = 10) => at(new THREE.SphereGeometry(q, a, b), x, y, z);

/** Water that glitters. near, far: its colours; glow: what lies in it far away; spark: the glitter; swell: how high the waves go. */
function water({ near, far, glow, spark, swell = 0, lights = 0 }) {
  const c = (v) => ({ value: new THREE.Color(v) });
  const m = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, near: c(near), far: c(far), glow: c(glow), spark: c(spark), swell: { value: swell }, lights: { value: lights } },
    vertexShader: `varying vec2 p; uniform float time, swell; void main(){ vec3 q=position; p=q.xz;
      q.y+=swell*(sin(p.x*.32+time*.9)+sin(p.y*.42-time*.7+p.x*.12))*smoothstep(3.,-8.,p.y); gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.); }`,
    fragmentShader: `uniform float time, lights; uniform vec3 near, far, glow, spark; varying vec2 p;
      void main(){
        float d=smoothstep(4.,-30.,p.y);
        vec3 c=mix(near,far,d);
        float bend=sin(p.x*.8+time*.6)*.7+sin(p.x*2.3-time*.9)*.25;
        c=mix(c,glow,smoothstep(-12.,-40.,p.y+bend)*.6);
        float a=sin(p.x*1.1+time*.8+sin(p.y*1.7+time*.5)*1.8), b=sin(p.y*(3.2-d*1.6)-time*1.1+sin(p.x*.9)*1.4), w=a*b;
        c+=spark*.1*w*(1.-d*.5);
        c+=spark*smoothstep(.86,.98,w)*(.2+d*.3);
        if(lights>.5){ float k=floor(p.x/3.4), x=fract(p.x/3.4)-.5+sin(p.y*1.4+time*1.3)*.12; vec3 n=mod(k,3.)<.5?vec3(1.,.25,.7):mod(k,3.)<1.5?vec3(.15,.85,1.):vec3(.65,.4,1.);
          c+=n*smoothstep(.34,0.,abs(x))*smoothstep(-2.,-22.,p.y)*(.28+.16*sin(p.y*3.-time*2.)); }
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }` });
  return new THREE.Mesh(new THREE.PlaneGeometry(180, 120, swell ? 90 : 1, swell ? 60 : 1).rotateX(-Math.PI / 2).translate(0, 0, -44), m);
}
function clouds(st, parent, seed, y, z, color, shade) {
  const r = rng(seed), puffs = [];
  for (let i = 0; i < 7; i++) { const x = -66 + i * 22 + r() * 8, h = y + r() * 10, q = 1.8 + r() * 1.8; for (let k = 0; k < 4; k++) puffs.push([ball(q * (k % 3 ? 1 : 1.35), 0, 0, 0, 12, 8).scale(1.4, 0.7, 1).translate(x + k * q * 1.3, h + r() * 0.8, z), color]); }
  const g = new THREE.Group(); parent.add(g); st.solid(puffs, { cast: false, receive: false, flat: false, parent: g, material: new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: shade }) }); return g;
}
function palms(parent, list, tint = 0xffffff) {
  const m = new THREE.InstancedMesh(TREES.palm(), new THREE.MeshLambertMaterial({ vertexColors: true, color: tint }), list.length), o = new THREE.Object3D();
  list.forEach(([x, y, z, q], i) => { o.position.set(x, y, z); o.rotation.y = i * 2.1; o.scale.setScalar(q); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.frustumCulled = false; parent.add(m);
}
/** What everybody stands on: boards from x -wide/2 to wide/2, posts and a rope. */
function pier(wide, { boards, beam, post, cap, rope }) {
  const out = [], n = Math.round(wide / 0.42);
  for (let i = 0; i < n; i++) out.push([box(wide / n - 0.03, 0.12, 3.1, -wide / 2 + (i + 0.5) * wide / n, 0.64, 4.2), boards[(i * 7) % boards.length]]);
  out.push([box(wide + 0.1, 0.2, 0.16, 0, 0.5, 2.7), beam], [box(wide + 0.1, 0.2, 0.16, 0, 0.5, 5.7), beam]);
  for (const s of [-1, 1]) {
    const x = s * (wide / 2 - 0.05);
    for (const z of [2.75, 5.6]) out.push([cyl(0.13, 0.15, 1.9, x, 0.45, z, 10), post], [ball(0.19, x, 1.46, z), cap]);
    out.push([new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[1.25, 2.75], [0.98, 4.2], [1.25, 5.6]].map(([y, z]) => new THREE.Vector3(x, y, z))), 12, 0.035, 6), rope]);
  }
  const bx = wide / 2 - 0.55; out.push([cyl(0.2, 0.15, 0.32, bx, 0.86, 5, 14), '#39c6cf'], [cyl(0.21, 0.21, 0.04, bx, 1.02, 5, 14), '#e6fbff'], [at(roundedBox(0.5, 0.24, 0.3, 0.05), -bx, 0.82, 5.05), '#ff6fa8'], [box(0.52, 0.06, 0.32, -bx, 0.96, 5.05), '#fff3ea']);
  return out;
}

function lagoon(st, parent, wide) {
  const r = rng(12), soft = [], solid = [], sea = water({ near: '#0a93a8', far: '#5fe0dc', glow: '#b7f3ec', spark: '#ffffff' }); parent.add(sea);
  for (const [x, z, w, h, d] of [[-27, -9, 14, 1, 22], [28, -11, 14.5, 1.1, 24], [0, -46, 66, 1.9, 10], [-16, -42, 15, 2.6, 6], [20, -43, 17, 3, 6]]) soft.push([at(new THREE.SphereGeometry(1, 28, 10).scale(w, h, d), x, -0.25, z), '#ffe6cd'], [at(new THREE.SphereGeometry(1, 26, 10).scale(w * 0.86, h * 1.7, d * 0.84), x, -0.5, z), '#63cf9c']);
  for (const [x, z, w, h, c] of [[-46, -88, 36, 12, '#8fdcc8'], [6, -100, 48, 16, '#a9e3da'], [54, -90, 38, 13, '#94d9d2']]) soft.push([at(new THREE.SphereGeometry(1, 26, 12).scale(w, h, w * 0.6), x, -h * 0.12, z), c]);
  const trees = []; for (let i = 0; i < 16; i++) trees.push([-38 + i * 5 + r() * 2, 1.6, -42 - r() * 5, 6 + r() * 3.5]); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) trees.push([s * (17.5 + r() * 6), 0.6, 1 - i * 3.2 - r() * 2, 5.5 + r() * 3]); palms(parent, trees);
  // three huts on stilts in pink, white and turquoise
  [[-9.5, -30, '#ff9fc4'], [-3.6, -33, '#fff6ee'], [9.6, -31, '#5fd6d0']].forEach(([x, z, c], i) => {
    solid.push([at(roundedBox(4, 2.5, 3, 0.25), x, 2.7, z), c], [at(new THREE.ConeGeometry(3.4, 1.9, 4).rotateY(Math.PI / 4), x, 4.9, z), i === 1 ? '#ff8f7a' : '#fff6ee'], [at(roundedBox(5, 0.2, 4.4, 0.08), x, 1.35, z + 0.5), '#fff3ea'], [at(roundedBox(0.9, 1.6, 0.1, 0.04), x - 0.8, 2.25, z + 1.52), i === 1 ? '#39c6cf' : '#ffffff'], [at(roundedBox(1, 0.8, 0.1, 0.04), x + 0.9, 2.85, z + 1.52), '#c9f4ff']);
    for (const a of [-2.1, 2.1]) for (const b of [-1.3, 2.4]) solid.push([cyl(0.12, 0.12, 2, x + a, 0.4, z + b, 7), '#ffe9d8']);
  });
  solid.push(...pier(wide, { boards: ['#ffe3d0', '#ffd6c2', '#fff0e4'], beam: '#f3b8a6', post: '#ffffff', cap: '#ff6fa8', rope: '#39c6cf' }));
  st.solid(soft, { cast: false, receive: false, flat: false, parent }); st.solid(solid, { parent });
  // flamingos wade at the edge; a small sailing boat
  const bird = [[new THREE.CapsuleGeometry(0.26, 0.34, 4, 12).rotateZ(1.35).translate(0, 1.35, 0), '#ff7fb4'], [ball(0.13, 0.52, 2.18, 0), '#ff8fbe'], [at(new THREE.ConeGeometry(0.06, 0.24, 7).rotateZ(-2.1), 0.68, 2.1, 0), '#2b2140'], [new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.24, 1.4], [0.5, 1.62], [0.32, 1.94], [0.5, 2.18]].map(([x, y]) => new THREE.Vector3(x, y, 0))), 12, 0.06, 7), '#ff8fbe'], [cyl(0.03, 0.03, 1.2, 0.05, 0.6, 0.1, 5), '#ff5c96'], [cyl(0.03, 0.03, 1.2, -0.05, 0.6, -0.1, 5), '#ff5c96']];
  const birds = [[-9.4, -2, 0.4], [-10.6, -4, -0.6], [-8.9, -6.2, 0.2], [10.2, -3.4, 3], [9.4, -6, 2.4]].map(([x, z, a]) => { const g = new THREE.Group(); st.solid(bird.map(([q, c]) => [q.clone(), c]), { parent: g, flat: false }); g.position.set(x, -0.15, z); g.rotation.y = a; parent.add(g); return g; });
  const boat = sailboat(st, parent, '#ff6fa8', 1.25), sky = clouds(st, parent, 5, 19, -82, '#ffffff', '#8f8a9c');
  return { sky: [[0, '#3fc2dc'], [0.5, '#a4ecee'], [0.8, '#ffe3da'], [1, '#ffc9d8']], fog: ['#ffe4e4', 55, 190], light: { sky: 0xf2fdff, ground: 0xbfe0c4, ambient: 1.9, sun: 0xfff0d8, power: 2.1 }, spray: ['#ffffff', '#d5fbff', '#8fe9ea'],
    update(t) { sea.material.uniforms.time.value = t; birds.forEach((b, i) => { b.rotation.z = Math.sin(t * 0.7 + i * 2) * 0.05; }); boat.position.set(-6 + Math.sin(t * 0.05) * 9, 0.1 + Math.sin(t * 1.1) * 0.06, -20); boat.rotation.z = Math.sin(t * 0.9) * 0.04; sky.position.x = Math.sin(t * 0.012) * 9; } };
}
function sailboat(st, parent, color, q) {
  const g = new THREE.Group(), sail = new THREE.Shape([[0, 0], [2.1, 0], [0, 3.6]].map((p) => new THREE.Vector2(...p))), jib = new THREE.Shape([[0, 0], [-1.2, 0], [0, 2.8]].map((p) => new THREE.Vector2(...p)));
  st.solid([[ball(1, 0, 0, 0, 18, 10).scale(2.1, 0.55, 0.8).translate(0, 0.35, 0), '#fffaf4'], [ball(1, 0, 0, 0, 18, 6).scale(2.14, 0.16, 0.83).translate(0, 0.5, 0), color], [cyl(0.05, 0.05, 4.2, 0, 2.6, 0, 7), '#ffffff'], [new THREE.ExtrudeGeometry(sail, { depth: 0.04, bevelEnabled: false }).translate(0.1, 0.95, 0), color], [new THREE.ExtrudeGeometry(jib, { depth: 0.04, bevelEnabled: false }).translate(-0.1, 0.95, 0), '#ffffff']], { parent: g, cast: false, flat: false });
  g.scale.setScalar(q); parent.add(g); return g;
}

function neon(st, parent, wide) {
  const r = rng(31), solid = [], lit = [], sea = water({ near: '#251a80', far: '#5236b4', glow: '#b04fd8', spark: '#ffb4ea', lights: 1 }); parent.add(sea);
  const NEON = ['#ff3fb4', '#29e6ff', '#b388ff', '#ff8fd0', '#7affe4'];
  // the row of small hotels across the water, rounded corners, a band of light on every floor
  for (let i = 0; i < 15; i++) {
    const w = 5 + r() * 3, h = 6 + r() * 9 + (i % 4 === 1 ? 7 : 0), x = -52 + i * 7.6, z = -44 - r() * 4, c = NEON[i % 5], e = NEON[(i + 2) % 5];
    solid.push([at(roundedBox(w, h, 5, 0.9, 3), x, h / 2, z), ['#4b2f8f', '#3b2a80', '#5b3a9c'][i % 3]], [at(roundedBox(w * 0.3, h * 0.35, 1.2, 0.35), x, h * 0.98, z + 1.8), '#6a45b0']);
    for (let y = 2; y < h - 0.8; y += 2) lit.push([box(w * 0.94, 0.13, 0.1, x, y + 0.75, z + 2.55), y % 4 ? e : c]);
    for (let y = 1.6; y < h - 1; y += 2) for (let k = 0; k < 4; k++) if (r() < 0.6) lit.push([box(w * 0.14, 0.75, 0.08, x + (k - 1.5) * w * 0.22, y + 0.1, z + 2.54), r() < 0.5 ? '#ffd9a8' : '#ffc4e6']);
    lit.push([box(0.2, h * 0.32, 0.12, x, h * 1.0, z + 2.5), c]);
  }
  solid.push([box(130, 1.2, 6, 0, 0, -42), '#2b2068']); for (let i = 0; i < 26; i++) lit.push([ball(0.2, -50 + i * 4, 1.5, -39.2, 8, 6), i % 2 ? '#fff0d0' : '#ff9ad8']);
  // side piers with lamps, so that the light is near as well
  for (const s of [-1, 1]) { solid.push([box(3, 0.3, 30, s * 15.5, 0.75, -10), '#5a469f']); for (let i = 0; i < 5; i++) { const z = 2 - i * 6; solid.push([cyl(0.09, 0.12, 4.2, s * 14.3, 2.7, z, 8), '#c9b8ff']); lit.push([ball(0.34, s * 14.3, 4.9, z), i % 2 ? '#29e6ff' : '#ff6fc4']); } lit.push([box(0.12, 0.12, 30, s * 14, 0.95, -10), s < 0 ? '#ff3fb4' : '#29e6ff']); }
  solid.push(...pier(wide, { boards: ['#8a75d6', '#7f69cb', '#9583df'], beam: '#5a469f', post: '#e9e0ff', cap: '#ff6fc4', rope: '#7affe4' }));
  lit.push([box(wide, 0.09, 0.09, 0, 0.72, 2.6), '#ff3fb4'], [box(wide, 0.09, 0.09, 0, 0.5, 2.6), '#29e6ff']);
  st.solid(solid, { parent, flat: false }); st.solid(lit, { parent, cast: false, receive: false, material: new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }) });
  const trees = []; for (let i = 0; i < 14; i++) trees.push([-46 + i * 7.2 + r() * 2, 0.6, -39.5, 6 + r() * 3]); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) trees.push([s * (19 + r() * 3), 0, -2 - i * 8, 7 + r() * 2]); palms(parent, trees, 0xb58cff);
  // the moon and the stars
  const moon = new THREE.Mesh(new THREE.CircleGeometry(5.2, 40), new THREE.MeshBasicMaterial({ color: '#fff0dc', fog: false })); moon.position.set(17, 31, -100); parent.add(moon);
  const pts = []; for (let i = 0; i < 160; i++) pts.push(-90 + r() * 180, 16 + r() * 50, -108); const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), new THREE.PointsMaterial({ color: '#ffe9ff', size: 0.42, fog: false })); parent.add(stars);
  return { sky: [[0, '#130c3f'], [0.45, '#3b1d7d'], [0.8, '#a03aa5'], [1, '#ff7fb8']], fog: ['#5a2f98', 60, 220], light: { sky: 0xe6d8ff, ground: 0x8a5fc8, ambient: 2.1, sun: 0xffd0ee, power: 1.5 }, spray: ['#ffffff', '#ff9ad8', '#7fe9ff'],
    update(t) { sea.material.uniforms.time.value = t; stars.material.opacity = 1; } };
}

function open(st, parent, wide) {
  const sea = water({ near: '#0a5fa8', far: '#2f9fd6', glow: '#ffc4c0', spark: '#fff3ea', swell: 0.16 }); sea.position.y = -0.22; parent.add(sea);
  // a white boat: deck, a rounded side, a rail with pink balls
  const out = [[at(roundedBox(wide + 1.2, 0.7, 4.4, 0.3, 3), 0, 0.33, 4.5), '#fffaf4'], [at(roundedBox(wide + 1.3, 0.2, 4.5, 0.09), 0, 0.36, 4.5), '#ff6fa8'], [at(roundedBox(wide + 0.8, 0.08, 4, 0.03), 0, 0.68, 4.5), '#ffe3d0']];
  for (const s of [-1, 1]) { for (const z of [2.6, 4.3, 6]) out.push([cyl(0.045, 0.045, 0.9, s * (wide / 2 + 0.35), 1.1, z, 7), '#ffffff'], [ball(0.1, s * (wide / 2 + 0.35), 1.58, z), '#ff6fa8']); out.push([box(0.07, 0.07, 3.5, s * (wide / 2 + 0.35), 1.45, 4.3), '#ffffff'], [at(new THREE.TorusGeometry(0.3, 0.1, 10, 22).rotateY(Math.PI / 2), s * (wide / 2 + 0.42), 1.02, 3.5), '#ff6fa8']); }
  st.solid(out, { parent, flat: false });
  const boats = [['#39c6cf', 1.5, -24, -46], ['#ff8f7a', 1.2, 20, -36], ['#b388ff', 1.8, 4, -66]].map(([c, q, x, z]) => { const b = sailboat(st, parent, c, q); b.position.set(x, 0, z); return b; });
  // two dolphins jump far out, and the sun stands low
  const fins = [0, 1].map(() => { const g = new THREE.Group(); st.solid([[new THREE.CapsuleGeometry(0.3, 1.1, 5, 14).rotateZ(Math.PI / 2), '#6fa9e8'], [at(new THREE.ConeGeometry(0.13, 0.42, 10).rotateZ(-Math.PI / 2), 1, -0.04, 0), '#8cbcf0'], [at(new THREE.ConeGeometry(0.2, 0.45, 8).rotateZ(0.5), -0.1, 0.38, 0), '#5a93d6'], [at(roundedBox(0.3, 0.07, 0.9, 0.03), -0.95, 0, 0), '#5a93d6']], { parent: g, cast: false, flat: false }); parent.add(g); return g; });
  const sun = new THREE.Mesh(new THREE.CircleGeometry(8, 44), new THREE.MeshBasicMaterial({ color: '#fff2c8', fog: false })); sun.position.set(-20, 10, -112); parent.add(sun);
  const sky = clouds(st, parent, 9, 17, -92, '#fff0ea', '#b9808e');
  return { sky: [[0, '#4a9be0'], [0.45, '#9fd8f0'], [0.75, '#ffd3c4'], [1, '#ff9fb8']], fog: ['#ffc9c4', 60, 200], light: { sky: 0xfff4f0, ground: 0x9fc4e8, ambient: 1.9, sun: 0xffe2c0, power: 2.1 }, spray: ['#ffffff', '#cfeaff', '#8fd0f5'],
    update(t) {
      sea.material.uniforms.time.value = t; boats.forEach((b, i) => { b.position.y = 0.1 + Math.sin(t * 0.9 + i) * 0.16; b.rotation.z = Math.sin(t * 0.7 + i * 2) * 0.06; b.position.x += Math.sin(t * 0.03 + i) * 0.002; });
      fins.forEach((f, i) => { const u = (t * 0.42 + i * 0.16) % 3.2, on = u < 1; f.visible = on; f.position.set(6 + i * 1.6 + u * 5, Math.sin(u * Math.PI) * 2 - 0.5, -21 - i * 1.4); f.rotation.z = Math.cos(u * Math.PI) * 0.9; }); sky.position.x = Math.sin(t * 0.012) * 9;
    } };
}
/** In the order of WATERS in outdoors-core.js. */
export const BUILD = [lagoon, neon, open];
/** Frees everything a water put into its group. */
export function clear(group) { group.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material].flat()) if (m && m !== group.userData.keep) m.dispose?.(); }); group.removeFromParent(); }
