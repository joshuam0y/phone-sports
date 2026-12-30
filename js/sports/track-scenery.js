// The stadium of Track & Field in the evening: a 400 m oval with 8 lanes, the infield, stands with thousands of people, sky and lights.
// World: metres, the middle of the oval is 0,0. The home straight is at +x and is run towards -z; the finish is at z = -HALF.
import { THREE, at, box, cyl, clamp, roundedBox, rng, sign, text, FONT } from './baseball-kit.js';
import { painted, withMap, merged } from './scenery.js';

export const LANE = 1.22, KERB = 36.5, HALF = 42.195, LANES = 8, FINISH = -HALF;
const TAU = Math.PI * 2, STRAIGHT = HALF * 2, OUT = KERB + LANE * LANES, clampedColor = new THREE.Color();
/** Where the field events are: the line they are measured from, all of them go towards -z. */
export const PLACES = { long: { x: 30.4, z: 9 }, high: { x: 11, z: -57 }, shot: { x: -22, z: -22 }, discus: { x: -12, z: 50 }, javelin: { x: 0, z: 45 } };

/** Where somebody in a lane (1 to 8) is with `left` metres to go; less than 0 is past the finish. aim: 0 looks to -z, grows to the right. */
export function onTrack(lane, left, out = {}) {
  const r = KERB + (lane - 0.5) * LANE, m = KERB + (lane === 1 ? 0.3 : (lane - 1) * LANE + 0.2), bend = Math.PI * m, lap = 2 * (STRAIGHT + bend);
  if (left > -26 && left < STRAIGHT) { out.x = r; out.z = FINISH + left; out.aim = 0; return out; }
  let q = left < 0 ? left + lap : left % lap;
  if (q < STRAIGHT) { out.x = r; out.z = FINISH + q; out.aim = 0; return out; }
  q -= STRAIGHT;
  if (q < bend) { const a = q / m; out.x = Math.cos(a) * r; out.z = HALF + Math.sin(a) * r; out.aim = a; return out; } // the second bend, seen from its end
  q -= bend;
  if (q < STRAIGHT) { out.x = -r; out.z = HALF - q; out.aim = Math.PI; return out; }
  const a = (q - STRAIGHT) / m; out.x = -Math.cos(a) * r; out.z = -HALF - Math.sin(a) * r; out.aim = Math.PI + a; return out;
}
/** The straight lane goes on behind the bend: the starts of 100 m and hurdles are there. */
export function onStraight(lane, left, out = {}) { out.x = KERB + (lane - 0.5) * LANE; out.z = FINISH + left; out.aim = 0; return out; }

// ---- the ground: one plane, every line of it is worked out in the shader so that it stays sharp from near and far
function ground(st) {
  const grain = painted(256, 256, (c, w, h) => {
    const r = rng(5), d = c.createImageData(w, h); for (let i = 0; i < w * h; i++) { d.data[i * 4] = 90 + r() * 165; d.data[i * 4 + 1] = 40 + r() * 215; d.data[i * 4 + 2] = r() > 0.93 ? 255 : 0; d.data[i * 4 + 3] = 255; } c.putImageData(d, 0, 0);
  });
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.colorSpace = THREE.NoColorSpace;
  const u = { grain: { value: grain }, sector: { value: new THREE.Vector4(0, 0, 0, 0) }, arcs: { value: new THREE.Vector4(10, 0, 0, 0) }, marks: { value: new THREE.Vector4(-1, -1, -1, 0) }, bestColor: { value: new THREE.Color('#ffffff') } };
  const mat = withMap(new THREE.MeshLambertMaterial(), null); mat.userData.textures = [grain];
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); s.vertexShader = 'varying vec2 gp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n gp = (modelMatrix * vec4(position, 1.)).xz;');
    s.fragmentShader = `varying vec2 gp; uniform sampler2D grain; uniform vec4 sector, arcs, marks; uniform vec3 bestColor;
      float line(float d, float w) { float f = max(fwidth(d), 1e-4), W = max(w, f); return clamp((W * .5 - abs(d)) / f + .5, 0., 1.) * min(1., w / f * 1.25); }
      float inside(float d) { float f = max(fwidth(d), 1e-4); return clamp(-d / f + .5, 0., 1.); }
      float lanes(float o, float w) { float k = floor(o / ${LANE} + .5); float d = o - k * ${LANE}; float f = max(fwidth(o), 1e-4), W = max(w, f); return clamp((W * .5 - abs(d)) / f + .5, 0., 1.) * min(1., w / f * 1.25) * step(-.5, k) * step(k, ${LANES}.5); }
      vec3 paintGround(vec2 p) {
        vec3 g1 = texture2D(grain, p * .31).rgb, g2 = texture2D(grain, p * .043).rgb; float n = mix(.5, g1.r, .5) * .5 + g2.g * .22 + .52;
        float az = max(abs(p.y) - ${HALF}, 0.), r = length(vec2(p.x, az)), o = r - ${KERB}, oc = p.x - ${KERB};
        // grass in stripes, cut across
        float stripe = smoothstep(-.06, .06, sin(p.y * ${(Math.PI / 5.2).toFixed(5)}) ), cross = smoothstep(-.06, .06, sin(p.x * ${(Math.PI / 5.2).toFixed(5)}));
        vec3 grass = mix(vec3(.155, .40, .125), vec3(.215, .49, .15), stripe * .75 + cross * .25) * (.86 + g1.g * .2 + g2.r * .1);
        vec3 apron = vec3(.095, .235, .40) * (.8 + n * .28), red = vec3(.72, .205, .115) * (.74 + n * .32);
        vec3 c = grass; float white = 0.;
        // the two ends of the infield: the south one for run-ups, the north one for the high jump
        float south = max(${(HALF + 1).toFixed(3)} - p.y, 0.); float dS = max(-(p.y - ${(HALF + 0.2).toFixed(3)}), o + 1.2); c = mix(c, apron, inside(dS));
        float dN = max(max(p.y + 43.5, 1.2 - p.x), o + 1.2); dN = max(dN, length(p - vec2(${PLACES.high.x}., ${PLACES.high.z}.)) - 21.); c = mix(c, apron, inside(dN)); white += line(dN, .07) * step(o, -1.);
        // run-ups
        vec2 a = p - vec2(${PLACES.long.x}, ${PLACES.long.z}.); float way = max(max(abs(a.x) - .61, -a.y - .1), a.y - 41.); c = mix(c, red, inside(way)); white += line(max(max(abs(a.x) - .64, -a.y), a.y - 41.), .06);
        a = p - vec2(${PLACES.javelin.x}., ${PLACES.javelin.z}.); way = max(max(abs(a.x) - 2., 8. - length(a - vec2(0., 8.)) - 100. * step(0., a.y - 1.)), a.y - 32.); way = max(max(abs(a.x) - 2., a.y - 32.), -a.y + (8. - sqrt(max(64. - a.x * a.x, 0.)))); c = mix(c, red, inside(way)); white += line(way, .08);
        // outside the oval
        c = mix(c, apron * .92, inside(-(o - ${(LANE * LANES + 0.25).toFixed(3)})));
        // the oval and the two ends of the home straight
        float oval = max(-o - .32, o - ${(LANE * LANES + 0.32).toFixed(3)}), shoot = max(max(-oc - .32, oc - ${(LANE * LANES + 0.32).toFixed(3)}), abs(p.y) - 74.);
        c = mix(c, red, inside(min(oval, shoot)));
        float bendLines = lanes(o, .06), shootLines = lanes(oc, .06) * inside(shoot) * step(${HALF}, abs(p.y));
        white = max(white, max(bendLines, shootLines));
        // zebra in front of the finish, and the finish line itself
        float home = step(-.02, oc) * step(oc, ${(LANE * LANES + 0.02).toFixed(3)}); white = max(white, line(p.y - ${FINISH}, .11) * home);
        for (int i = 1; i < 4; i++) white = max(white, line(p.y - ${FINISH} - float(i) * 5., .05) * home * .35);
        // the kerb
        c = mix(c, vec3(.86), line(o + .12, .1));
        // throwing sector: two edges and an arc every few metres
        if (sector.w > 0.) {
          vec2 q = p - sector.xy; float cs = cos(sector.z), sn = sin(sector.z); q = vec2(q.x * cs + q.y * sn, -(-q.x * sn + q.y * cs)); float d = length(q), an = atan(q.x, max(q.y, .001)), in1 = step(abs(an), sector.w) * step(.1, q.y), across = (abs(an) - sector.w) * d;
          float edge = line(across, .09) * step(arcs.y, d) * step(d, arcs.z) * step(.1, q.y); float k = floor(d / arcs.x + .5), arc = line(d - k * arcs.x, .09) * in1 * step(arcs.y, k * arcs.x) * step(k * arcs.x, arcs.z + .1);
          float lit = in1 * step(arcs.y, d) * step(d, arcs.z) * .05; c += lit * vec3(.7, .9, .4); white = max(white, max(edge, arc * .88));
          c = mix(c, vec3(1., .73, .08), line(d - marks.x, .22) * in1 * step(0., marks.x)); white *= 1. - line(d - marks.x, .3) * in1 * step(0., marks.x);
          float bs = line(d - marks.y, .2) * in1 * step(0., marks.y); c = mix(c, bestColor, bs); white *= 1. - bs;
        }
        return mix(c, vec3(.93, .93, .9), clamp(white, 0., 1.));
      }\n` + s.fragmentShader.replace('#include <map_fragment>', '').replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = paintGround(gp);');
  };
  mat.map = null; const m = new THREE.Mesh(new THREE.PlaneGeometry(230, 330).rotateX(-Math.PI / 2), mat); m.receiveShadow = true; st.scene.add(m);
  return u;
}

// ---- the bowl: a rounded rectangle, walked round once
const BX = 51.4, BZ = 97, BR = 30, STEP = 2.4;
/** Points on the inner edge of the stands with their outward direction, clockwise seen from above starting at the middle of the home straight. */
function ring() {
  const list = [], add = (x, z, nx, nz) => list.push({ x, z, nx, nz }), sx = BX - BR, sz = BZ - BR, side = (n, f) => { for (let i = 0; i < n; i++) f(i / n); };
  const nz = Math.round(sz * 2 / STEP), nx = Math.round(sx * 2 / STEP), nc = 12;
  side(nz / 2 | 0, (t) => add(BX, sz * t, 1, 0)); side(nc, (t) => { const a = t * Math.PI / 2; add(sx + Math.cos(a) * BR, sz + Math.sin(a) * BR, Math.cos(a), Math.sin(a)); });
  side(nx, (t) => add(sx - 2 * sx * t, BZ, 0, 1)); side(nc, (t) => { const a = Math.PI / 2 + t * Math.PI / 2; add(-sx + Math.cos(a) * BR, sz + Math.sin(a) * BR, Math.cos(a), Math.sin(a)); });
  side(nz, (t) => add(-BX, sz - 2 * sz * t, -1, 0)); side(nc, (t) => { const a = Math.PI + t * Math.PI / 2; add(-sx + Math.cos(a) * BR, -sz + Math.sin(a) * BR, Math.cos(a), Math.sin(a)); });
  side(nx, (t) => add(-sx + 2 * sx * t, -BZ, 0, -1)); side(nc, (t) => { const a = Math.PI * 1.5 + t * Math.PI / 2; add(sx + Math.cos(a) * BR, -sz + Math.sin(a) * BR, Math.cos(a), Math.sin(a)); });
  side(nz / 2 | 0, (t) => add(BX, -sz + sz * t, 1, 0)); list.push({ ...list[0] }); let s = 0; list.forEach((p, i) => { if (i) s += Math.hypot(p.x - list[i - 1].x, p.z - list[i - 1].z); p.s = s; }); return list;
}
/** Sweeps a profile [out, up, colour of the stretch to the next point] along the ring. keep(p) picks the pieces. */
function sweep(pts, profile, keep = () => true) {
  const pos = [], col = [], c = clampedColor;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1]; if (!keep(a) || !keep(b)) continue;
    for (let k = 0; k < profile.length - 1; k++) {
      const [o0, y0, color] = profile[k], [o1, y1] = profile[k + 1]; if (!color) continue; c.set(typeof color === 'function' ? color(i, a) : color);
      const P = (p, o, y) => [p.x + p.nx * o, y, p.z + p.nz * o], q = [P(a, o0, y0), P(b, o0, y0), P(b, o1, y1), P(a, o1, y1)];
      for (const j of [0, 2, 1, 0, 3, 2]) { pos.push(...q[j]); col.push(c.r, c.g, c.b); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
const ROW = 0.86, LOW = { n: 11, y: 1.75, o: 1.3, up: 0.44 }, HIGH = { n: 10, y: 9.2, o: 12.4, up: 0.62 };
const northEnd = (p) => p.nz < -0.6 && Math.abs(p.x) < 47, covered = (p) => !(p.nz < -0.05);

function stands(st, pts) {
  const seat = ['#3c4f9e', '#35468f'], stair = '#8f8fae', low = [[0, 0, '#262a4d'], [0, 1.15, '#d9dbea'], [0.3, 1.15, '#4b4f7c'], [LOW.o - 0.3, 1.15, '#4b4f7c']];
  const rows = (t, list) => { for (let i = 0; i < t.n; i++) { const c = (j) => (j % 9 === 0 ? stair : seat[i % 2]); list.push([t.o + i * ROW - 0.3, t.y + i * t.up, c], [t.o + (i + 1) * ROW - 0.3, t.y + i * t.up, c]); } };
  rows(LOW, low); const top = low.at(-1); low.push([top[0], top[1] + 1.3, '#565a86'], [top[0] + 1.6, top[1] + 1.3, '#565a86'], [top[0] + 1.6, 0, null]);
  const high = [[HIGH.o - 1.5, 7.2, '#22264a'], [HIGH.o - 1.5, 9.5, '#e4e5f2'], [HIGH.o - 1.2, 9.5, '#4b4f7c'], [HIGH.o - 1.2, HIGH.y - 0.2, '#4b4f7c']]; rows(HIGH, high); const t2 = high.at(-1); high.push([t2[0], t2[1] + 3, '#2b3059'], [t2[0] + 0.6, t2[1] + 3, '#3a3f70'], [t2[0] + 0.6, 0, null]);
  const m = (g, opts = {}) => { const mesh = new THREE.Mesh(g, opts.material ?? st.paint); st.scene.add(mesh); return mesh; };
  m(sweep(pts, low)); m(sweep(pts, high, covered));
  // roof over everything but the north end, where the sun goes down; its lower side is lit
  m(sweep(pts, [[8, 19.2, '#eef0fb'], [8, 19.9, '#ffffff'], [23.4, 23, '#cfd3ea'], [23.4, 22.4, '#8d93bd'], [8, 19.2, null]], covered));
  const glow = new THREE.MeshBasicMaterial({ color: '#fff3cf' }); m(sweep(pts, [[8.5, 19.24, '#fff'], [9.3, 19.4, null], [13.5, 20.2, '#fff'], [14, 20.32, null]], (p) => covered(p)), { material: glow });
  const poles = []; pts.forEach((p, i) => { if (i % 6 === 0 && covered(p)) poles.push([at(new THREE.CylinderGeometry(0.16, 0.2, 13, 6), p.x + p.nx * 20.7, 15.8, p.z + p.nz * 20.7), '#c5c9e4']); }); st.solid(poles, { cast: false, receive: false });
}

// ---- the people: one shape, thousands of places; jumping and raising their arms happens in the shader
function person() {
  const parts = [], add = (g, c, arm = 0) => { const q = g.toNonIndexed(), n = q.attributes.position.count; parts.push([q, c, arm, n]); g.dispose(); };
  const open = (w, h, d, x, y, z, faces) => { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), P = g.attributes.position.array, N = g.attributes.normal.array, p = [], n = []; for (const f of faces) for (let i = f * 18; i < f * 18 + 18; i++) { p.push(P[i]); n.push(N[i]); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.dispose(); return o.translate(x, y, z); };
  const sides = [0, 1, 4], cap = [0, 1, 2, 4]; const list = [[open(0.5, 0.62, 0.32, 0, 0.52, 0, cap), [1, 0, 0], 0], [open(0.36, 0.36, 0.34, 0, 1.03, 0, sides), [0, 1, 0], 0], [open(0.4, 0.15, 0.4, 0, 1.24, -0.02, cap), [0, 0, 1], 0], [open(0.22, 0.05, 0.01, 0, 1.05, 0.18, [4]), [0.05, 0, 0.1], 0], [open(0.14, 0.46, 0.15, -0.33, 0.62, 0.04, sides), [1, 0, 0], -1], [open(0.14, 0.46, 0.15, 0.33, 0.62, 0.04, sides), [1, 0, 0], 1]];
  const pos = [], nor = [], col = [], arm = []; for (const [g, c, a] of list) { const n = g.attributes.position.count; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (let i = 0; i < n; i++) { col.push(...c); arm.push(a); } g.dispose(); }
  const g = new THREE.BufferGeometry(); for (const [k, v, n] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['arm', arm, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n)); return g;
}
function spectators(st, pts, u) {
  const r = rng(77), shirts = ['#ff6b4a', '#ffd23f', '#38c6a8', '#4d86f0', '#ff7fb2', '#fff4e0', '#9a6be0', '#ff9a3c', '#e8455a', '#6fd3ff', '#f4f4fb'], skins = ['#ffdfc4', '#f0c08d', '#d99e6a', '#b97a4b', '#8d5524', '#5c3a21'], hairs = ['#1d1a1a', '#4e2f1c', '#8a5a2b', '#d9b45b', '#b3402a', '#e8432e', '#2878e0', '#fff6e3'];
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), base = person(), groups = new Map(), total = pts.at(-1).s;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); s.vertexShader = 'attribute float arm; attribute vec2 who; attribute vec3 skin, hair, shirt; uniform float time, cheer, wave;\n' + s.vertexShader
      .replace('#include <color_vertex>', 'vColor = vec4(color.r * shirt + color.g * skin + color.b * hair, 1.);')
      .replace('#include <begin_vertex>', `vec3 transformed = position; float q = fract(who.x * 7.31), mine = smoothstep(q * .75, q * .75 + .25, cheer), run = 1. - smoothstep(0., .035, abs(fract(who.y - wave + .5) - .5)); run *= step(0., wave);
        float up = max(mine, run), beat = time * (6.5 + q * 2.5) + who.x * 40.;
        if (arm != 0.) { float a = arm * (up * 2.75 + sin(beat) * .18 * up); vec2 d = transformed.xy - vec2(arm * .27, .8); transformed.xy = vec2(arm * .27, .8) + vec2(d.x * cos(a) - d.y * sin(a), d.x * sin(a) + d.y * cos(a)); }
        transformed.y += abs(sin(beat)) * .26 * mine + run * .22 + sin(time * 1.3 + who.x * 60.) * .012;`);
  };
  const seat = (p, o, y, s) => { const key = `${Math.floor(s / total * 12)}`; if (!groups.has(key)) groups.set(key, []); groups.get(key).push([p.x + p.nx * o, y, p.z + p.nz * o, Math.atan2(-p.nx, -p.nz), s / total]); };
  const fill = (t, keep, dense) => { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; if (i % 9 === 0 || !keep(a)) continue; for (let k = 0; k < t.n; k++) { const o = t.o + k * ROW, len = Math.hypot(b.x + b.nx * o - a.x - a.nx * o, b.z + b.nz * o - a.z - a.nz * o), n = Math.max(1, Math.floor(len / 0.76)); for (let j = 0; j < n; j++) { if (r() > dense) continue; const v = (j + 0.5 + (r() - 0.5) * 0.25) / n, p = { x: a.x + (b.x - a.x) * v, z: a.z + (b.z - a.z) * v, nx: a.nx + (b.nx - a.nx) * v, nz: a.nz + (b.nz - a.nz) * v }; seat(p, o + 0.05, t.y + k * t.up - 0.12, a.s + (b.s - a.s) * v); } } } };
  fill(LOW, () => true, 0.86); fill(HIGH, covered, 0.74);
  const o = new THREE.Object3D(), c = new THREE.Color(), pick = (l) => l[Math.floor(r() * l.length)]; let count = 0;
  for (const list of groups.values()) {
    const g = base.clone(), n = list.length; count += n; const m = new THREE.InstancedMesh(g, mat, n), who = new Float32Array(n * 2), sets = { skin: skins, hair: hairs, shirt: shirts };
    list.forEach(([x, y, z, a, s], i) => { o.position.set(x, y, z); o.rotation.y = a + (r() - 0.5) * 0.5; o.scale.setScalar(0.9 + r() * 0.2); o.updateMatrix(); m.setMatrixAt(i, o.matrix); who[i * 2] = r(); who[i * 2 + 1] = s; });
    g.setAttribute('who', new THREE.InstancedBufferAttribute(who, 2)); for (const k in sets) { const v = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c.set(pick(sets[k])); if (k === 'shirt') c.multiplyScalar(0.82); v.set([c.r, c.g, c.b], i * 3); } g.setAttribute(k, new THREE.InstancedBufferAttribute(v, 3)); }
    m.computeBoundingSphere(); m.boundingSphere.radius += 1; st.scene.add(m);
  }
  base.dispose();
  // cameras flashing in the stands
  const n = 420, pos = new Float32Array(n * 3), ph = new Float32Array(n); const all = [...groups.values()].flat(); for (let i = 0; i < n; i++) { const [x, y, z] = pick(all); pos.set([x * 0.998, y + 1.1, z * 0.998], i * 3); ph[i] = r(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('ph', new THREE.BufferAttribute(ph, 1));
  const flash = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { time: u.time, cheer: u.cheer, flash: u.flash, px: u.px },
    vertexShader: 'attribute float ph; uniform float time, cheer, flash, px; varying float a; void main(){ float t = fract(time * (.23 + ph * .2) + ph * 13.); float on = step(ph * .98, .06 + min(1., cheer * .55 + flash)); a = on * (1. - smoothstep(0., .035, t)); vec4 q = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * q; gl_PointSize = a > .01 ? min(px * 1.9 / -q.z, 46. * px / 800.) : 0.; }',
    fragmentShader: 'varying float a; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float d = length(q), s = max(0., 1. - abs(q.x) * abs(q.y) * 26. - d) * .7 + smoothstep(.45, 0., d); gl_FragColor = vec4(1., .98, .92, 1.) * s * a; }' })); flash.frustumCulled = false; flash.renderOrder = 5; st.scene.add(flash);
  return count;
}

// ---- sky and what stands behind the stadium
function sky(st) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(480, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); }',
    fragmentShader: `varying vec3 d;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
      void main(){ vec3 n = normalize(d); float y = n.y, sun = max(0., dot(n, normalize(vec3(-.16, .035, -1.)))), west = n.z * -.5 + .5;
        vec3 low = mix(vec3(.55, .42, .66), vec3(1., .58, .34), west), mid = mix(vec3(.27, .29, .60), vec3(.87, .42, .53), west), top = vec3(.10, .13, .36), high = vec3(.21, .22, .53);
        vec3 c = mix(low, mid, smoothstep(.0, .17, y)); c = mix(c, high, smoothstep(.12, .42, y)); c = mix(c, top, smoothstep(.38, .95, y));
        vec2 q = n.xz / max(.09, y + .12); float cl = vn(q * vec2(.55, 1.6)) * .6 + vn(q * vec2(1.3, 3.7) + 7.) * .3 + vn(q * vec2(3., 8.)) * .1; cl = smoothstep(.5, .82, cl) * smoothstep(.02, .12, y) * (1. - smoothstep(.45, .85, y));
        c = mix(c, mix(vec3(.62, .40, .66), vec3(1., .66, .47), west), cl * .72);
        c += vec3(1., .62, .25) * pow(sun, 26.) * .42 + vec3(1., .85, .55) * pow(sun, 520.) * 1.1;
        vec2 g = n.xz / max(.2, y) * 46.; vec2 id = floor(g); float s = h(id); c += step(.988, s) * smoothstep(.13, .0, length(fract(g) - .5)) * smoothstep(.34, .7, y) * (1. - cl) * .85;
        gl_FragColor = vec4(c, 1.); }` })); dome.frustumCulled = false; dome.renderOrder = -1000; st.scene.add(dome);
  // hills and a town in the last light, all round
  const town = painted(4096, 256, (c, w, h) => {
    const r = rng(31), hill = (base, amp, color, seed) => { c.fillStyle = color; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 8) { const a = x / w * TAU; c.lineTo(x, h - base - amp * (Math.sin(a * 5 + seed) * 0.5 + Math.sin(a * 11 + seed * 2) * 0.3 + Math.sin(a * 23 + seed * 3) * 0.2)); } c.lineTo(w, h); c.fill(); };
    hill(96, 46, '#7a5f97', 1); hill(66, 26, '#5b4a86', 4);
    for (let x = 0; x < w; x += 0) { const bw = 14 + r() * 30, near = 1 - Math.min(1, Math.abs((x / w) - 0.5) * 3), bh = 26 + r() * (34 + near * 88); c.fillStyle = r() > 0.5 ? '#3f3a72' : '#4a417c'; c.fillRect(x, h - bh, bw, bh); if (r() > 0.75) c.fillRect(x + bw / 2 - 1, h - bh - 14, 2, 14); for (let y = h - bh + 5; y < h - 4; y += 7) for (let i = 4; i < bw - 4; i += 6) if (r() > 0.6) { c.fillStyle = r() > 0.3 ? '#ffd98a' : '#ffb27a'; c.fillRect(x + i, y, 2.6, 3.4); } x += bw + (r() > 0.8 ? 14 : 0); }
  }); town.wrapS = THREE.RepeatWrapping;
  const far = new THREE.Mesh(new THREE.CylinderGeometry(430, 430, 66, 64, 1, true).rotateY(0), withMap(new THREE.MeshBasicMaterial({ side: THREE.BackSide, blending: THREE.CustomBlending, depthWrite: false, depthTest: false, fog: false }), town) /* not `transparent`: that would draw it last, over everybody in front of it */); far.position.y = 25; far.renderOrder = -999; far.frustumCulled = false; st.scene.add(far);
}

function lights(st) {
  const parts = [], bulbs = [], spots = [];
  for (const [x, z] of [[63, 84], [-63, 84], [66, -82], [-66, -82]]) {
    const y = 40, a = Math.atan2(-x, -z), side = (u, v, d = 0) => [x + Math.cos(a) * u + Math.sin(a) * d, y + v, z - Math.sin(a) * u + Math.cos(a) * d];
    parts.push([cyl(0.45, 0.8, y, x, y / 2, z, 8), '#aab0d2'], [at(new THREE.BoxGeometry(9.4, 6, 0.5), x, y, z, 0, a), '#59608f']);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) bulbs.push([at(new THREE.CircleGeometry(0.58, 10), ...side((i - 2.5) * 1.5, (j - 1.5) * 1.42, 0.3), 0, a), '#fffbe8']); spots.push(side(0, 0, 1));
  }
  st.solid(parts, { cast: false, receive: false }); st.solid(bulbs, { cast: false, receive: false, material: new THREE.MeshBasicMaterial({ vertexColors: true }) });
  const halo = painted(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 2, 64, 64, 64); g.addColorStop(0, 'rgba(255,250,225,.9)'); g.addColorStop(0.18, 'rgba(255,240,200,.42)'); g.addColorStop(0.5, 'rgba(255,220,190,.1)'); g.addColorStop(1, 'rgba(255,210,190,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  const mat = withMap(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), halo); for (const p of spots) { const s = new THREE.Sprite(mat); s.position.set(...p); s.scale.set(34, 26, 1); s.renderOrder = 4; st.scene.add(s); }
}

/** Boards round the track with short words; not one of them is a real company. */
function boards(st, pts) {
  const words = [['POCKET SPORTS', '#ff5a36', '#fffdf3'], ['RUN  JUMP  THROW', '#1c2050', '#ffd23f'], ['HAVE FUN', '#ffd23f', '#26233d'], ['GO GO GO', '#1f9d8c', '#ffffff'], ['PLAY FAIR', '#7a4fd0', '#ffffff'], ['ONE MORE TRY', '#2878e0', '#ffffff']];
  const map = painted(2048, 384, (c, w, h) => words.forEach(([t, bg, fg], i) => { const x = (i % 2) * w / 2, y = Math.floor(i / 2) * h / 3; c.fillStyle = bg; c.fillRect(x, y, w / 2, h / 3); c.fillStyle = 'rgba(255,255,255,.13)'; for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(x + w / 2 - 40 - k * 46, y); c.lineTo(x + w / 2 - 18 - k * 46, y); c.lineTo(x + w / 2 - 58 - k * 46, y + h / 3); c.lineTo(x + w / 2 - 80 - k * 46, y + h / 3); c.fill(); } text(c, t, x + w / 4, y + h / 6 + 4, 84, fg, 'center', w / 2 - 60); }));
  const pos = [], uv = [], LEN = 9.2; let from = 0, k = 0;
  const where = (s) => { let i = 1; while (i < pts.length - 1 && pts[i].s < s) i++; const a = pts[i - 1], b = pts[i], v = clamp((s - a.s) / (b.s - a.s || 1), 0, 1); return [a.x + (b.x - a.x) * v - (a.nx + (b.nx - a.nx) * v) * 0.12, a.z + (b.z - a.z) * v - (a.nz + (b.nz - a.nz) * v) * 0.12]; };
  for (; from + LEN < pts.at(-1).s; from += LEN + 0.12, k++) for (let j = 0; j < 4; j++) {
    const p = where(from + LEN * j / 4), q = where(from + LEN * (j + 1) / 4), w = (k * 5) % 6, u0 = (w % 2) / 2, v0 = 1 - (Math.floor(w / 2) + 1) / 3, U = (t) => u0 + (0.002 + 0.996 * t) * 0.5, a = [p[0], p[1], U(j / 4)], b = [q[0], q[1], U((j + 1) / 4)];
    for (const [e, y] of [[a, 0.06], [a, 1.12], [b, 0.06], [b, 0.06], [a, 1.12], [b, 1.12]]) { pos.push(e[0], y, e[1]); uv.push(e[2], v0 + (y > 1 ? 0.331 : 0.002)); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); st.scene.add(new THREE.Mesh(g, withMap(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, color: '#e9e9f2' }), map)));
}

/** Figures painted flat on the ground: [text, x, z, size, turn, colour]. */
function groundText(st, list, px = 128) {
  const cols = 8, rows = Math.ceil(list.length / cols), map = painted(cols * px, rows * px, (c) => list.forEach(([t, , , , , color = '#fffdf3'], i) => text(c, t, (i % cols + 0.5) * px, (Math.floor(i / cols) + 0.53) * px, px * (String(t).length > 2 ? 0.44 : 0.72), color, 'center', px * 0.94)));
  const pos = [], uv = []; list.forEach(([, x, z, size, a = 0], i) => { const u = i % cols / cols, v = 1 - (Math.floor(i / cols) + 1) / rows, C = Math.cos(a), S = Math.sin(a); for (const [e, f] of [[-1, 1], [1, 1], [1, -1], [-1, 1], [1, -1], [-1, -1]]) { const X = e * size / 2, Z = f * size / 2; pos.push(x + X * C - Z * S, 0.02, z + X * S + Z * C); uv.push(u + (e > 0 ? 1 : 0) / cols, v + (f < 0 ? 1 : 0) / rows); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const m = new THREE.Mesh(g, withMap(new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8 }), map)); m.renderOrder = -40; m.receiveShadow = true; st.scene.add(m); return m;
}

export function buildStadium(st) {
  const u = { time: { value: 0 }, cheer: { value: 0 }, wave: { value: -1 }, flash: { value: 0 }, px: { value: 800 } }, pts = ring(), { scene } = st;
  sky(st); const lawn = ground(st); stands(st, pts); const count = spectators(st, pts, u); lights(st); boards(st, pts);
  scene.fog = new THREE.Fog('#8b6a93', 120, 620);
  st.light({ sky: 0xd9dcff, ground: 0x9a6f78, ambient: 1.75, sun: 0xfff2da, power: 2.15, from: [15, 34, 21], area: 15, map: 2048 });

  // starts, lane numbers, handover zones
  const marks = [], figures = [], P = {}, line = (lane, left, color, straight, w = 0.07, wide = LANE - 0.06) => { (straight ? onStraight : onTrack)(lane, left, P); marks.push([at(new THREE.PlaneGeometry(wide, w).rotateX(-Math.PI / 2), 0, 0, 0, 0, -P.aim).translate(P.x, 0, P.z), color]); };
  for (let l = 1; l <= LANES; l++) {
    line(l, 100, '#fffdf3', true); line(l, 110, '#fffdf3', true); line(l, 200, '#fffdf3'); line(l, 400, '#fffdf3');
    for (const zone of [300, 200, 100]) for (const e of [20, -10]) line(l, zone + e, e > 0 ? '#ffd23f' : '#ffd23f', false, 0.1);
    figures.push([l, KERB + (l - 0.5) * LANE, FINISH + 1.1, 1.05], [l, KERB + (l - 0.5) * LANE, FINISH + 98.4, 1.05]); for (const d of [200, 400]) { onTrack(l, d - 1.7, P); figures.push([l, P.x, P.z, 0.95, P.aim]); }
  }
  // the board of the long jump: white, with a red strip right behind it
  const L = PLACES.long; marks.push([at(new THREE.PlaneGeometry(1.22, 0.2).rotateX(-Math.PI / 2), L.x, 0, L.z + 0.1), '#ffffff'], [at(new THREE.PlaneGeometry(1.22, 0.1).rotateX(-Math.PI / 2), L.x, 0, L.z - 0.05), '#22b573']);
  st.decal(merged(marks), '#ffffff', 2).material.vertexColors = true; groundText(st, figures);

  // sand pit: 3 m by 11 m, with a rim; lines across it every metre are little boards beside it
  const parts = [], soft = [], W = 1.5, z0 = L.z - 2.4, z1 = z0 - 9.4, zm = (z0 + z1) / 2, len = z0 - z1;
  const sandMap = painted(256, 512, (c, w, h) => { const r = rng(9); c.fillStyle = '#ecc98b'; c.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { c.fillStyle = ['#d9b06d', '#f7deaa', '#e3bd7d', '#c99f5f'][Math.floor(r() * 4)]; c.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2); } c.strokeStyle = 'rgba(180,135,75,.28)'; c.lineWidth = 2; for (let y = 6; y < h; y += 9) { c.beginPath(); for (let x = 0; x <= w; x += 16) c.lineTo(x, y + Math.sin(x * 0.05 + y) * 2.4); c.stroke(); } });
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, len).rotateX(-Math.PI / 2), withMap(new THREE.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 }), sandMap)); sand.position.set(L.x, 0.025, zm); sand.receiveShadow = true; scene.add(sand);
  for (const s of [-1, 1]) parts.push([box(0.14, 0.09, len + 0.28, L.x + s * (W + 0.07), 0.045, zm), '#f4f1ea']); for (const z of [z0 + 0.07, z1 - 0.07]) parts.push([box(W * 2, 0.09, 0.14, L.x, 0.045, z), '#f4f1ea']);
  // circles for shot put and discus: a white rim round grey concrete
  for (const [p, r] of [[PLACES.shot, 1.07], [PLACES.discus, 1.25]]) { const cz = p.z + r; parts.push([at(new THREE.CylinderGeometry(r, r, 0.02, 40), p.x, 0.012, cz), '#b9b6bd'], [at(new THREE.TorusGeometry(r + 0.03, 0.035, 6, 48).rotateX(Math.PI / 2), p.x, 0.02, cz), '#ffffff']); for (const s of [-1, 1]) parts.push([box(0.75, 0.012, 0.06, p.x + s * (r + 0.42), 0.012, cz), '#ffffff']); }
  { const p = PLACES.shot, r = 1.12; for (let i = -4; i <= 4; i++) { const a = i * 0.066; parts.push([at(new THREE.BoxGeometry(0.085, 0.11, 0.13), p.x + Math.sin(a) * r, 0.055, p.z + 1.07 - Math.cos(a) * r, 0, -a), '#ffffff']); } }
  // the cage round the discus circle
  const D = PLACES.discus, cz = D.z + 1.25, cage = [[-3.3, -6.2], [-4.1, -2.6], [-4.1, 1.4], [-2.3, 4.6], [2.3, 4.6], [4.1, 1.4], [4.1, -2.6], [3.3, -6.2]], tall = 6; for (const [x, z] of cage) parts.push([cyl(0.07, 0.09, tall, D.x + x, tall / 2, cz + z, 8), '#e8ebf5']);
  { const pos = [], uv = [], add = (a, b) => { const w = Math.hypot(b[0] - a[0], b[1] - a[1]); for (const [p, y, e] of [[a, 0, 0], [b, 0, w], [b, tall, w], [a, 0, 0], [b, tall, w], [a, tall, 0]]) { pos.push(D.x + p[0], y, cz + p[1]); uv.push(e / 0.5, y / 0.5); } }; for (let i = 0; i < cage.length - 1; i++) add(cage[i], cage[i + 1]);
    const net = painted(64, 64, (c) => { c.strokeStyle = 'rgba(245,247,255,.95)'; c.lineWidth = 3; c.strokeRect(0, 0, 64, 64); }); net.wrapS = net.wrapT = THREE.RepeatWrapping; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); const m = new THREE.Mesh(g, withMap(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, color: '#dfe3f3' }), net)); m.renderOrder = 6; scene.add(m); }
  // high jump: a thick mat and two posts; the bar belongs to the event
  const H = PLACES.high; soft.push([at(roundedBox(6.2, 0.62, 4.2, 0.12), H.x, 0.33, H.z - 2.3), '#2f6fe0'], [at(roundedBox(6.24, 0.12, 4.24, 0.05), H.x, 0.62, H.z - 2.3), '#ffd23f'], [at(roundedBox(6.0, 0.08, 4.0, 0.03), H.x, 0.68, H.z - 2.3), '#3f86ff']);
  for (const s of [-1, 1]) parts.push([box(0.5, 0.06, 0.9, H.x + s * 2.08, 0.03, H.z + 0.05), '#d3d7ea'], [cyl(0.045, 0.045, 2.75, H.x + s * 2.08, 1.4, H.z + 0.05, 10), '#f7f8ff']);
  // finish: posts with cameras on both sides, a clock, small boxes with the lane numbers behind the start
  for (const s of [KERB - 1, OUT + 1.1]) parts.push([cyl(0.06, 0.07, 3.1, s, 1.55, FINISH, 10), '#ffffff'], [box(0.34, 0.26, 0.5, s, 3.15, FINISH), '#2a2e55']);
  parts.push([box(3.6, 0.16, 0.9, KERB - 3.6, 0.08, FINISH - 1), '#59608f'], [box(3.3, 1.2, 0.34, KERB - 3.6, 0.9, FINISH - 1.05), '#20244a']);
  // people who work here have tables, umbrellas and benches on the grass
  const r = rng(12); for (const [x, z, c] of [[22, 27, '#ff6b4a'], [22, -6, '#ffd23f'], [-31, 8, '#38c6a8'], [-15, -14, '#4d86f0'], [22, -44, '#ff7fb2']]) { parts.push([cyl(0.04, 0.04, 2.3, x, 1.15, z, 6), '#ffffff'], [at(new THREE.ConeGeometry(1.35, 0.5, 10), x, 2.4, z), c], [box(1.5, 0.07, 0.7, x, 0.74, z), '#fffdf3'], [box(1.3, 0.7, 0.05, x, 0.37, z + 0.25), c]); }
  for (const [x, z] of [[24.5, 34], [24.5, 38], [-31, 14], [6, -46]]) parts.push([box(0.45, 0.07, 2.4, x, 0.45, z), '#e8ebf5'], [box(0.35, 0.42, 0.08, x, 0.21, z - 1), '#8f95b8'], [box(0.35, 0.42, 0.08, x, 0.21, z + 1), '#8f95b8']);
  st.solid(parts, { flat: true }); st.solid(soft, { flat: false });
  // flags along the edge of the north stand, moving in the wind
  const flags = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.5, 1.5, 8, 1).translate(1.25, 0, 0), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 22), o = new THREE.Object3D(), poles = [], tone = new THREE.Color(), FC = ['#ff5a36', '#ffd23f', '#2fb8a6', '#4d86f0', '#ff7fb2', '#fffdf3', '#8a63e8'];
  flags.material.onBeforeCompile = (s) => { s.uniforms.time = u.time; s.vertexShader = 'uniform float time;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n { float q = instanceMatrix[3][0] * .7; transformed.z += sin(position.x * 2.6 - time * 5. + q) * .16 * position.x; transformed.y -= position.x * .09; }'); };
  for (let i = 0; i < 22; i++) { const x = (i - 10.5) * 3.9, z = -BZ - 11.7 + (Math.abs(x) > 21 ? 0 : 0); const e = Math.max(0, Math.abs(x) - (BX - BR)), bz = -(BZ - BR) - Math.sqrt(Math.max(0, (BR + 11.6) ** 2 - e * e)); poles.push([cyl(0.05, 0.07, 5.4, x, 10, bz, 6), '#eef0fb']); o.position.set(x, 11.9, bz); o.rotation.set(0, -0.35, 0); o.updateMatrix(); flags.setMatrixAt(i, o.matrix); flags.setColorAt(i, tone.set(FC[i % 7])); }
  flags.frustumCulled = false; scene.add(flags); st.solid(poles, { cast: false, receive: false });

  // the big screen over the north stand, and the clock at the finish
  st.solid([[box(27.4, 10.6, 0.8, 9, 14.6, -112.6), '#20244a'], [box(0.9, 12, 0.9, -1, 6, -113), '#59608f'], [box(0.9, 12, 0.9, 19, 6, -113), '#59608f'], [box(27.8, 0.3, 1, 9, 20, -112.5), '#ffd23f']], { cast: false, receive: false });
  const screen = (draw) => { const m = sign(st, 26.4, 9.7, 1056, draw); m.position.set(9, 14.6, -112.1); m.material.fog = false; return m; }, clock = (draw) => { const m = sign(st, 3.1, 1.02, 384, draw); m.position.set(KERB - 3.6, 0.9, FINISH - 1.05 + 0.18); return m; };

  let away = 9;
  return {
    count, lawn, screen, clock, uniforms: u, figures: groundText, sandAt: { x: L.x, z0, z1 },
    cheer(v = 1) { u.cheer.value = Math.max(u.cheer.value, v); }, wave() { if (away > 8) away = 0; }, flash(v = 1) { u.flash.value = Math.max(u.flash.value, v); },
    update(dt) { u.time.value += dt; u.cheer.value = Math.max(0, u.cheer.value - dt * 0.24); u.flash.value = Math.max(0, u.flash.value - dt * 0.5); away += dt; u.wave.value = away < 8 ? away / 8 : -1; u.px.value = st.renderer.domElement.height; },
  };
}
