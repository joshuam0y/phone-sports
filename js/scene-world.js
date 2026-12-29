// Terrain, sky, trees, flag: everything that belongs to one hole.
import * as THREE from '../vendor/three.module.js';
import { surfaceAt, heightAt, offshore, onPath } from './course.js';
import { clamp, lerp, smooth, rng, noise2, mergeColored, disposeTree } from './scene-util.js';

export const HORIZON = 0xcdeeff;
export const CUP_RADIUS = 0.22; // larger than life, to match the forgiving cup in physics.js

const glsl = (hex) => {
  const c = new THREE.Color(hex);
  return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`;
};

let noiseTexture = null; // shared by all holes for the life of the page
function getNoise() {
  if (noiseTexture) return noiseTexture;
  const N = 256, d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4;
    const f = (p, o) => noise2((x / N) * p + o * p, (y / N) * p, p);
    d[i] = 255 * (0.55 * f(8, 0) + 0.3 * f(16, 1) + 0.15 * f(32, 2));
    d[i + 1] = 255 * (0.5 * f(16, 3) + 0.5 * f(64, 4));
    d[i + 2] = 255 * f(128, 5);
    d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return (noiseTexture = t);
}

const CODE = { rough: 0, fairway: 1, green: 2, bunker: 3, water: 4, tee: 5, out: 6, rock: 7 };

/**
 * Surface map painted from surfaceAt. Stored as softened coverage masks; the
 * shader thresholds them, which keeps edges crisp even a metre from the camera.
 */
function paintMasks(hole, spots, margin) {
  const b = hole.bounds;
  const x0 = b.minX - margin, z0 = b.minZ - margin;
  const sx = b.maxX - b.minX + margin * 2, sz = b.maxZ - b.minZ + margin * 2;
  const texel = Math.max(0.3, sx / 2048, sz / 2048);
  const W = Math.ceil(sx / texel), H = Math.ceil(sz / texel);
  const cls = new Uint8Array(W * H).fill(255);
  const kind = (x, z) => {
    const s = surfaceAt(hole, x, z);
    return s === 'rough' && hole.sea?.face > 3 && offshore(hole, x, z) > 0.8 ? 'rock' : s;
  };
  const at = (i, j) => {
    const k = j * W + i;
    if (cls[k] === 255) cls[k] = CODE[kind(x0 + (i + 0.5) * sx / W, z0 + (j + 0.5) * sz / H)] ?? 0;
    return cls[k];
  };
  // Sample coarsely and only refine blocks that contain an edge.
  const S = 4;
  for (let j = 0; j < H; j += S) for (let i = 0; i < W; i += S) {
    const i1 = Math.min(i + S, W - 1), j1 = Math.min(j + S, H - 1);
    const c = at(i, j);
    const flat = c === at(i1, j) && c === at(i, j1) && c === at(i1, j1) && c === at((i + i1) >> 1, (j + j1) >> 1);
    for (let y = j; y < Math.min(j + S, H); y++) for (let x = i; x < Math.min(i + S, W); x++) {
      if (flat) cls[y * W + x] = c; else at(x, y);
    }
  }
  // Two passes of a separable 5-tap box blur, with running sums.
  const src = new Float32Array(W * H), tmp = new Float32Array(W * H);
  const blur = (from, to, n, m, step, line) => {
    for (let l = 0; l < m; l++) {
      const o = l * line, v = (i) => from[o + clamp(i, 0, n - 1) * step];
      let s = v(-3) + v(-2) + v(-1) + v(0) + v(1);
      for (let i = 0; i < n; i++) { s += v(i + 2) - v(i - 3); to[o + i * step] = s / 5; }
    }
  };
  const mask = (test, out, ch) => {
    for (let k = 0; k < src.length; k++) src[k] = test(cls[k]) ? 1 : 0;
    for (let pass = 0; pass < 2; pass++) { blur(src, tmp, W, H, 1, W); blur(tmp, src, H, W, W, 1); }
    for (let k = 0; k < src.length; k++) out[k * 4 + ch] = clamp(Math.round(src[k] * 255), 0, 255);
  };
  const a = new Uint8Array(W * H * 4), c = new Uint8Array(W * H * 4).fill(255);
  mask((v) => v === 1 || v === 2 || v === 5, a, 0);
  mask((v) => v === 2, a, 1);
  mask((v) => v === 3, a, 2);
  mask((v) => v === 4, a, 3);
  mask((v) => v === 5, c, 0);
  mask((v) => v === 6, c, 1);
  mask((v) => v === 7, c, 3);
  // Contact shade under trees, so far-away trees still look planted.
  for (const t of spots) {
    const pr = t.r * 1.5 / texel, cx = (t.x + t.r * 0.3 - x0) / sx * W, cz = (t.z - t.r * 0.25 - z0) / sz * H;
    for (let y = Math.max(0, Math.ceil(cz - pr)); y <= Math.min(H - 1, cz + pr); y++)
      for (let x = Math.max(0, Math.ceil(cx - pr)); x <= Math.min(W - 1, cx + pr); x++) {
        const d = Math.hypot(x - cx, y - cz) / pr;
        if (d < 1) { const k = (y * W + x) * 4 + 2; c[k] = Math.min(c[k], 255 * lerp(0.5, 1, smooth(0.35, 1, d))); }
      }
  }
  // The outermost texels are repeated to the horizon, so keep them plain.
  for (let k = 0; k < W * H; k++) { const x = k % W, y = (k / W) | 0; if (x < 2 || y < 2 || x > W - 3 || y > H - 3) c[k * 4 + 2] = 255; }
  const tex = (data) => {
    const t = new THREE.DataTexture(data, W, H);
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
    return t;
  };
  return { a: tex(a), b: tex(c), rect: new THREE.Vector4(x0, z0, sx, sz) };
}

function terrainMaterial(masks, time) {
  const m = new THREE.MeshLambertMaterial();
  m.userData.textures = [masks.a, masks.b];
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      mA: { value: masks.a }, mB: { value: masks.b }, mN: { value: getNoise() }, uRect: { value: masks.rect }, uTime: time,
    });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW;
      uniform sampler2D mA, mB, mN; uniform vec4 uRect; uniform float uTime;
      vec3 gGlow = vec3(0.0);
      float cov(float v, float t) { return clamp((v - t) / max(fwidth(v), 0.012) + 0.5, 0.0, 1.0); }
      // Antialiased square wave; fades to its mean when stripes get smaller than a pixel.
      float stripe(float x, float w) {
        float f = fwidth(x / w);
        float t = abs(fract(x / w * 0.5) - 0.5) * 4.0 - 1.0;
        return clamp(t / max(f * 2.0, 0.03), -1.0, 1.0) * (1.0 - smoothstep(0.35, 1.0, f));
      }`)
      .replace('#include <map_fragment>', `
      vec2 p = vW.xz;
      vec2 uvm = (p - uRect.xy) / uRect.zw;
      vec4 A = texture2D(mA, uvm), B = texture2D(mB, uvm);
      float n1 = texture2D(mN, p * 0.013).r, n2 = texture2D(mN, p * 0.09).g, n3 = texture2D(mN, p * 0.9).b;
      float n4 = texture2D(mN, p * 0.27 + 0.4).r;
      // rough and the land outside the hole
      vec3 rough = mix(${glsl(0x3f9a35)}, ${glsl(0x5cb544)}, smoothstep(0.3, 0.7, n1 * 0.5 + n4 * 0.5));
      rough *= 0.86 + 0.28 * mix(n2, n3, 0.55);
      vec3 wild = mix(${glsl(0x3b8a3a)}, ${glsl(0x67a848)}, smoothstep(0.35, 0.65, n1)) * (0.88 + 0.24 * n2);
      vec3 col = mix(rough, wild, smoothstep(0.1, 0.9, B.g) * 0.85);
      // fairway with first cut, green with collar, tee
      col = mix(col, ${glsl(0x5cb544)} * (0.92 + 0.16 * n2), cov(A.r, 0.14) * 0.75);
      vec3 fair = mix(${glsl(0x66c443)}, ${glsl(0x86dc55)}, 0.5 + 0.5 * stripe(p.x + p.y * 0.12, 5.0)) * (0.93 + 0.14 * mix(n2, n3, 0.5));
      col = mix(col, fair, cov(A.r, 0.5));
      float ck = stripe(p.x + p.y, 1.6) * 0.5 + stripe(p.x - p.y, 1.6) * 0.5;
      vec3 green = mix(${glsl(0x86e46a)}, ${glsl(0xa6f584)}, 0.5 + 0.5 * ck) * (0.96 + 0.08 * n3);
      col = mix(col, ${glsl(0x68c74a)}, cov(A.g, 0.1) * 0.9);
      col = mix(col, green, cov(A.g, 0.5));
      vec3 teeC = mix(${glsl(0x74d052)}, ${glsl(0x90e468)}, 0.5 + 0.5 * stripe(p.y, 1.0)) * (0.95 + 0.1 * n3);
      col = mix(col, teeC, cov(B.r, 0.5));
      // bunker: grass lip, shaded inner edge, raked sand
      float sandE = cov(A.b, 0.5);
      col = mix(col, ${glsl(0x4da23a)}, cov(A.b, 0.16) * (1.0 - sandE) * 0.75);
      float rake = stripe(p.y + sin(p.x * 0.9) * 0.35 + n4 * 1.2, 0.22);
      vec3 sand = ${glsl(0xf7e2a4)} * (0.95 + 0.025 * rake + 0.08 * (n3 - 0.5));
      sand = mix(${glsl(0xc99f5c)}, sand, smoothstep(0.5, 0.86, A.b));
      col = mix(col, sand, sandE);
      col *= mix(0.62, 1.0, clamp(B.b * 2.0 - 1.0, 0.0, 1.0));
      // cliffs: bands of rock that follow the height
      float band = 0.5 + 0.5 * sin(vW.y * 2.6 + n1 * 7.0 + n4 * 3.0);
      vec3 rock = mix(${glsl(0x8f7f6c)}, ${glsl(0xc9b796)}, band) * (0.78 + 0.4 * mix(n2, n3, 0.6));
      col = mix(col, rock, cov(B.a, 0.4));
      // water: sandy bank, foam line, two scrolling ripple layers
      float wE = cov(A.a, 0.5);
      col = mix(col, ${glsl(0xc9ab72)}, cov(A.a, 0.2));
      float r1 = texture2D(mN, p * 0.055 + vec2(uTime * 0.012, uTime * 0.017)).r;
      float r2 = texture2D(mN, p * 0.085 + vec2(-uTime * 0.016, uTime * 0.009)).r;
      float rip = r1 + r2 - 1.0;
      vec3 V = normalize(cameraPosition - vW);
      float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0);
      vec3 wcol = mix(${glsl(0x52d3e8)}, ${glsl(0x1f8fdc)}, smoothstep(0.5, 1.0, A.a + rip * 0.25));
      wcol = mix(wcol, ${glsl(0xb5e6ff)}, clamp(fres * 0.5 + rip * 0.35, 0.0, 0.7));
      float line = smoothstep(0.035, 0.0, abs(rip - 0.03)) * 0.4;
      float edge = A.a + rip * 0.22 + sin(uTime * 1.4 + n1 * 20.0) * 0.03;
      line = max(line, 1.0 - smoothstep(0.62, 0.68, edge));
      wcol = mix(wcol, vec3(0.95, 1.0, 1.0), line * 0.8);
      float sp = texture2D(mN, p * 0.5 + vec2(uTime * 0.05, -uTime * 0.03)).b * texture2D(mN, p * 0.41 - vec2(uTime * 0.04, 0.0)).b;
      gGlow = vec3(1.0) * smoothstep(0.7, 0.8, sp) * wE * 0.8;
      col = mix(col, wcol, wE);
      diffuseColor.rgb = col;`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gGlow;');
  };
  return m;
}

/** Height everywhere: the hole itself inside its bounds, rolling hills beyond. */
function groundFn(hole) {
  const b = hole.bounds;
  return (x, z) => {
    const cx = clamp(x, b.minX, b.maxX), cz = clamp(z, b.minZ, b.maxZ);
    const h = heightAt(hole, cx, cz);
    const d = Math.hypot(x - cx, z - cz);
    if (d === 0) return h;
    if (hole.sea) return hole.sea.level;
    const roll = noise2(x * 0.011 + 40, z * 0.011 + 40), big = noise2(x * 0.0042 + 9, z * 0.0042 + 3);
    return lerp(h, 0, smooth(0, 120, d)) + smooth(4, 130, d) * (roll * 13 - 2) + smooth(110, 560, d) * (12 + big * 95);
  };
}

function buildTerrain(hole, ground, material) {
  const b = hole.bounds;
  const step = clamp(Math.sqrt((b.maxX - b.minX) * (b.maxZ - b.minZ) / 60000), 0.7, 2.2);
  const axis = (lo, hi) => {
    const n = Math.ceil((hi - lo) / step), mid = [];
    for (let i = 0; i <= n; i++) mid.push(lo + (hi - lo) * i / n);
    const outer = [];
    for (let d = step * 1.5, s = step * 1.5; d < 820; s *= 1.17, d += s) outer.push(d);
    return [...outer.map((d) => lo - d).reverse(), ...mid, ...outer.map((d) => hi + d)];
  };
  const xs = axis(b.minX, b.maxX), zs = axis(b.minZ, b.maxZ), W = xs.length, H = zs.length;
  const pos = new Float32Array(W * H * 3);
  for (let j = 0, k = 0; j < H; j++) for (let i = 0; i < W; i++) {
    pos[k++] = xs[i]; pos[k++] = ground(xs[i], zs[j]); pos[k++] = zs[j];
  }
  const idx = new Uint32Array((W - 1) * (H - 1) * 6);
  for (let j = 0, k = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
    const a = j * W + i, c = a + W;
    idx[k++] = a; idx[k++] = c; idx[k++] = a + 1; idx[k++] = a + 1; idx[k++] = c; idx[k++] = c + 1;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, material);
  mesh.receiveShadow = true;
  return mesh;
}

// ---- trees -------------------------------------------------------------

// Unit trees: 1 m tall, scaled by height.
export function pineGeometry() {
  const cone = (r, h, y) => new THREE.ConeGeometry(r, h, 7).rotateY(y * 9).translate(0, y, 0);
  return mergeColored([
    [new THREE.CylinderGeometry(0.03, 0.045, 0.26, 6).translate(0, 0.12, 0), 0x8a5a34],
    [cone(0.25, 0.38, 0.36), 0x2a8443], [cone(0.2, 0.34, 0.57), 0x33974c], [cone(0.14, 0.32, 0.84), 0x40ab58],
  ]);
}
export function roundGeometry() {
  const blob = (r, x, y, z) => new THREE.IcosahedronGeometry(r, 1).rotateY(x * 7 + y).translate(x, y, z);
  return mergeColored([
    [new THREE.CylinderGeometry(0.035, 0.055, 0.45, 6).translate(0, 0.21, 0), 0x94623a],
    [blob(0.225, 0, 0.64, 0), 0x4fb445], [blob(0.16, 0.12, 0.52, 0.06), 0x45a63e],
    [blob(0.15, -0.12, 0.54, -0.07), 0x4aad42], [blob(0.17, 0.02, 0.83, 0.02), 0x62c652],
  ]);
}

/** Vertex-coloured material that leans and sways with the wind (env.wind, m/s). */
function swayMaterial(env, avoidBall) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: env.time, uWind: env.wind, uBall: env.ball });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform vec2 uWind; uniform vec3 uBall;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 io = instanceMatrix[3].xyz;
        ${avoidBall ? 'transformed *= smoothstep(0.7, 2.0, distance(io.xz, uBall.xz));' : ''}
        float sw = sin(uTime * (1.1 + length(uWind) * 0.2) + io.x * 0.35 + io.z * 0.21);
        vec2 push = (vec2(0.012, 0.008) * sw + uWind * (0.004 + 0.003 * sw)) * position.y * position.y * ${avoidBall ? '14.0' : '1.0'};
        // instances are only rotated about y, so undo that rotation
        vec2 cs = normalize(vec2(instanceMatrix[0].x, instanceMatrix[0].z));
        transformed.x += dot(push, cs); transformed.z += dot(push, vec2(-cs.y, cs.x));`);
  };
  m.customProgramCacheKey = () => `sway${avoidBall}`;
  return m;
}

function buildTrees(spots, ground, env) {
  const group = new THREE.Group();
  const mat = swayMaterial(env, false);
  const o = new THREE.Object3D(), c = new THREE.Color();
  const kinds = [pineGeometry(), roundGeometry()];
  for (const far of [false, true]) for (let kind = 0; kind < 2; kind++) {
    const list = spots.filter((t) => t.far === far && t.kind === kind);
    if (!list.length) continue;
    const mesh = new THREE.InstancedMesh(kinds[kind], mat, list.length);
    list.forEach((t, i) => {
      o.position.set(t.x, ground(t.x, t.z) - 0.15, t.z);
      o.rotation.y = t.rnd * 6.28;
      o.scale.set(t.h * t.fat, t.h * 1.03, t.h * t.fat);
      o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
      const v = 0.86 + t.rnd * 0.26;
      mesh.setColorAt(i, c.setRGB(v * (0.94 + 0.16 * ((t.rnd * 7) % 1)), v, v * 0.94));
    });
    mesh.castShadow = !far;
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  return group;
}

function treeSpots(hole) {
  const r = rng(77 + Math.round(hole.cup.x * 31 + hole.cup.z * 17));
  const spots = hole.trees.map((t) => {
    const kind = r() < 0.5 ? 0 : 1;
    return { x: t.x, z: t.z, h: t.h, kind, fat: 0.95 + r() * 0.15, r: t.h * 0.26, rnd: r(), far: false };
  });
  // Woodland around the hole; purely decorative, so it stays out of bounds.
  const b = hole.bounds, w = b.maxX - b.minX, l = b.maxZ - b.minZ;
  for (let i = 0; i < 1600 && spots.length < hole.trees.length + 420; i++) {
    const spread = r() < 0.6 ? 45 : 230;
    const x = b.minX - spread + r() * (w + spread * 2), z = b.minZ - spread + r() * (l + spread * 2);
    const d = Math.hypot(x - clamp(x, b.minX, b.maxX), z - clamp(z, b.minZ, b.maxZ));
    if (hole.sea || d < 5 || noise2(x * 0.03, z * 0.03) < 0.42) continue;
    if (Math.hypot(x - hole.tee.x, z - hole.tee.z) < 26) continue;
    const h = 7 + r() * 8;
    spots.push({ x, z, h, kind: noise2(x * 0.02 + 5, z * 0.02) < 0.5 ? 0 : 1, fat: 1.05 + r() * 0.35, r: h * 0.3, rnd: r(), far: true });
  }
  return spots;
}

function buildTufts(hole, ground, env) {
  const r = rng(5), b = hole.bounds;
  const blades = [];
  for (let i = 0; i < 5; i++) {
    const g = new THREE.BufferGeometry(), a = i * 1.257, w = 0.045;
    const dx = Math.cos(a), dz = Math.sin(a);
    g.setAttribute('position', new THREE.Float32BufferAttribute([
      dx * 0.03 - dz * w, 0, dz * 0.03 + dx * w, dx * 0.03 + dz * w, 0, dz * 0.03 - dx * w, dx * 0.17, 0.3 + (i % 2) * 0.09, dz * 0.17], 3));
    blades.push([g, i % 2 ? 0x63b848 : 0x52a53d]);
  }
  const geo = mergeColored(blades);
  // Light the blades like the ground, not like tiny walls.
  const n = geo.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  const mat = swayMaterial(env, true);
  const N = 3800, mesh = new THREE.InstancedMesh(geo, mat, N), o = new THREE.Object3D(), c = new THREE.Color();
  mat.side = THREE.DoubleSide;
  const blooms = [0xffffff, 0xffe14d, 0xff8fc0];
  const flowers = [];
  let k = 0;
  for (let i = 0; i < N * 5 && k < N; i++) {
    const x = lerp(b.minX, b.maxX, r()), z = lerp(b.minZ, b.maxZ, r());
    if (surfaceAt(hole, x, z) !== 'rough' || noise2(x * 0.12, z * 0.12) < 0.42 || (hole.sea && offshore(hole, x, z) > -0.5)) continue;
    o.position.set(x, ground(x, z) - 0.02, z); o.rotation.y = r() * 6;
    const s = 0.7 + r() * 0.8; o.scale.set(s, s, s); o.updateMatrix(); mesh.setMatrixAt(k, o.matrix);
    const v = 0.85 + r() * 0.35;
    mesh.setColorAt(k++, c.setRGB(v, v, v));
    if (r() < 0.12) flowers.push([x + 0.3, z + 0.2, blooms[(r() * 3) | 0], 0.8 + r() * 0.5]);
  }
  mesh.count = k; mesh.frustumCulled = false; mesh.receiveShadow = true;
  mesh.name = 'grass'; mesh.userData.full = k;
  const bloom = [[new THREE.IcosahedronGeometry(0.035, 0).translate(0, 0.24, 0), 0xffc21a]];
  for (let i = 0; i < 5; i++) bloom.push([new THREE.IcosahedronGeometry(0.042, 0).scale(1, 0.5, 1).translate(Math.cos(i * 1.257) * 0.06, 0.235, Math.sin(i * 1.257) * 0.06), 0xffffff]);
  bloom.push([new THREE.CylinderGeometry(0.008, 0.01, 0.23, 4).translate(0, 0.115, 0), 0x3f8f35]);
  const fl = new THREE.InstancedMesh(mergeColored(bloom), mat, Math.max(1, flowers.length));
  flowers.forEach(([x, z, color, s], i) => {
    o.position.set(x, ground(x, z), z); o.rotation.y = x; o.scale.setScalar(s); o.updateMatrix(); fl.setMatrixAt(i, o.matrix); fl.setColorAt(i, c.set(color));
  });
  fl.count = flowers.length; fl.frustumCulled = false;
  const g = new THREE.Group(); g.add(mesh, fl);
  return g;
}

// ---- pin ---------------------------------------------------------------

function buildPin(hole, ground, env) {
  const g = new THREE.Group();
  const { x, z } = hole.cup;
  g.position.set(x, ground(x, z), z);
  const flat = (geo, color, y, order) => {
    const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, polygonOffset: true, polygonOffsetFactor: -order, polygonOffsetUnits: -order * 4 }));
    m.position.y = y; m.renderOrder = order; g.add(m); return m;
  };
  const R = CUP_RADIUS;
  flat(new THREE.CircleGeometry(R * 1.16, 40), 0xffffff, 0.012, 1);
  flat(new THREE.CircleGeometry(R, 40), 0x35603a, 0.014, 2); // lit far wall of the cup
  flat(new THREE.CircleGeometry(R * 0.84, 40), 0x0a170d, 0.016, 3).position.z = R * 0.14;

  const pin = new THREE.Group(); g.add(pin);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 3, 10).translate(0, 1.5, 0), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x555555 }));
  pole.castShadow = true;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8).translate(0, 3.02, 0), new THREE.MeshLambertMaterial({ color: 0xffd23c, emissive: 0x443300 }));
  const cloth = new THREE.PlaneGeometry(1.1, 0.7, 14, 4).translate(0.55, 0, 0);
  const p = cloth.attributes.position; // taper into a pennant
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * (1 - 0.55 * p.getX(i) / 1.1));
  const mat = new THREE.MeshLambertMaterial({ color: 0xff3b30, emissive: 0x8a1a10, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: env.time, uWind: env.wind });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform vec2 uWind; varying float vFold;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float force = clamp(length(uWind) / 6.0, 0.0, 1.0);
        float ph = position.x * mix(4.5, 7.5, force) - uTime * mix(3.0, 13.0, force);
        float droop = mix(0.95, 0.04, sqrt(force)); // hangs in calm air, stands out in a breeze
        transformed.x = position.x * cos(droop); transformed.y = position.y - position.x * sin(droop);
        transformed.z += sin(ph) * 0.12 * position.x;
        transformed.y += sin(ph * 0.7 + 1.0) * 0.05 * position.x;
        vFold = cos(ph) * min(position.x * 1.5, 1.0);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFold;')
      .replace('#include <map_fragment>', 'diffuseColor.rgb *= 1.0 + 0.28 * vFold;');
  };
  const flag = new THREE.Mesh(cloth, mat); flag.position.y = 2.62; flag.castShadow = true;
  pin.add(pole, knob, flag);

  // Bobbing marker above a distant pin.
  const marker = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.9, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0xffd21f, fog: false }));
  marker.add(new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.2, 4).rotateX(Math.PI).translate(0, 0.02, 0), new THREE.MeshBasicMaterial({ color: 0x7a3c00, fog: false, side: THREE.BackSide })));
  g.add(marker);
  return { pinGroup: g, pin, flag, marker };
}

// ---- mini golf ---------------------------------------------------------

/** Low walls round the lane and a windmill over it. Returns {group, turn(dt)}. */
function buildMini(hole, ground) {
  const group = new THREE.Group(), at = [], W = hole.width + 0.12, step = 0.42;
  const tryAt = (x, z, turn) => { const c = onPath(hole.path, x, z); if (Math.hypot(x - c.x, z - c.z) > W - 0.02) at.push([x, z, turn]); };
  for (let i = 1; i < hole.path.length; i++) {
    const a = hole.path[i - 1], b = hole.path[i], len = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / len, uz = (b.z - a.z) / len;
    for (let d = 0; d <= len; d += step) for (const s of [-1, 1]) tryAt(a.x + ux * d - uz * W * s, a.z + uz * d + ux * W * s, Math.atan2(-uz, ux));
  }
  for (const p of hole.path) for (let a = 0; a < 6.283; a += step / W) tryAt(p.x + Math.cos(a) * W, p.z + Math.sin(a) * W, -a - Math.PI / 2);
  const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(step * 1.25, 0.34, 0.24), new THREE.MeshLambertMaterial({ color: 0xffffff }), at.length);
  const o = new THREE.Object3D(), c = new THREE.Color();
  at.forEach(([x, z, turn], i) => { o.position.set(x, 0.12, z); o.rotation.y = turn; o.updateMatrix(); walls.setMatrixAt(i, o.matrix); walls.setColorAt(i, c.set(0xff6b4a)); });
  walls.castShadow = walls.receiveShadow = true; walls.frustumCulled = false; group.add(walls);

  const paint = (color) => new THREE.MeshLambertMaterial({ color });
  const add = (parent, geo, color, x, y, z) => { const m = new THREE.Mesh(geo, paint(color)); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  const [l, r] = hole.posts, mx = (l.x + r.x) / 2, mz = l.z, mill = new THREE.Group();
  mill.position.set(mx, ground(mx, mz), mz); group.add(mill);
  for (const p of hole.posts) add(mill, new THREE.CylinderGeometry(p.r, p.r, 1.5, 20), 0xfff3dc, p.x - mx, 0.7, 0);
  const top = new THREE.Group(); mill.add(top);
  add(top, new THREE.CylinderGeometry(1.75, 2.15, 0.35, 8), 0x2f7dd1, 0, 1.6, 0);
  add(top, new THREE.CylinderGeometry(1.05, 1.6, 2.5, 8), 0xfff3dc, 0, 3, 0);
  add(top, new THREE.ConeGeometry(1.45, 1.25, 8), 0xe8432e, 0, 4.85, 0);
  add(top, new THREE.CircleGeometry(0.34, 20), 0x5b3a22, 0, 2.6, 1.5).rotation.x = -0.2;
  const sails = new THREE.Group(); sails.position.set(0, 3.9, 1.6); top.add(sails);
  add(sails, new THREE.SphereGeometry(0.2, 14, 10), 0xffc83d, 0, 0, 0.06);
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group(); arm.rotation.z = i * Math.PI / 2; sails.add(arm);
    add(arm, new THREE.BoxGeometry(0.09, 2, 0.07), 0x7a4a26, 0, 1, 0);
    add(arm, new THREE.BoxGeometry(0.52, 1.45, 0.04), i % 2 ? 0xffffff : 0xffc83d, 0.3, 1.2, 0);
  }
  return { group, turn: (dt, eye) => { sails.rotation.z -= dt * 0.9; top.visible = Math.hypot(eye.x - mx, eye.z - mz) > 6.5; } }; // it steps aside for the camera
}

function buildMarkers(hole, ground) {
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(0.17, 14, 10), mat = new THREE.MeshLambertMaterial({ color: 0xff4438, emissive: 0x3a0800 });
  for (const s of hole.mini ? [] : [-1, 1]) {
    const m = new THREE.Mesh(geo, mat), x = hole.tee.x + s * 2.4, z = hole.tee.z - 0.3;
    m.position.set(x, ground(x, z) + 0.12, z);
    m.castShadow = true; g.add(m);
  }
  if (hole.sea || hole.mini) return g;
  // White posts mark the edge of play.
  const b = hole.bounds, pts = [];
  for (let z = b.minZ; z <= b.maxZ; z += 16) pts.push([b.minX, z], [b.maxX, z]);
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 1.1, 0.16), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x333333 }), pts.length);
  const m4 = new THREE.Matrix4();
  pts.forEach(([x, z], i) => posts.setMatrixAt(i, m4.makeTranslation(x, ground(x, z) + 0.5, z)));
  posts.frustumCulled = false; g.add(posts);
  return g;
}

/** Build everything for one hole. env: shared uniforms {time, wind, ball}. */
export function buildHole(scene, hole, env) {
  const root = new THREE.Group();
  const ground = groundFn(hole);
  const trees = treeSpots(hole);
  root.add(buildTerrain(hole, ground, terrainMaterial(paintMasks(hole, trees, 24), env.time)));
  root.add(buildTrees(trees, ground, env), buildTufts(hole, ground, env), buildMarkers(hole, ground));
  const pin = buildPin(hole, ground, env);
  root.add(pin.pinGroup);
  const mini = hole.mini ? buildMini(hole, ground) : null;
  if (mini) root.add(mini.group);
  scene.add(root);
  return { hole, turn: mini?.turn, root, ground, trees, ...pin, dispose: () => disposeTree(root) };
}

/** Sky dome and clouds; shared by all holes. */
export function buildSky(sunDir) {
  const g = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1100, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { sun: { value: sunDir } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 d; uniform vec3 sun; void main(){ vec3 n = normalize(d); float h = max(n.y, 0.0);
      vec3 c = mix(${glsl(HORIZON)}, ${glsl(0x7fd0ff)}, smoothstep(0.0, 0.22, h));
      c = mix(c, ${glsl(0x2f8df0)}, smoothstep(0.12, 0.75, h));
      float s = max(dot(n, sun), 0.0); c += vec3(1.0, 0.9, 0.6) * (pow(s, 900.0) * 2.0 + pow(s, 24.0) * 0.18);
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
      }`,
  }));
  dome.renderOrder = -10; dome.frustumCulled = false; g.add(dome);

  const r = rng(21), puffs = [];
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * 6.283 + r() * 0.2, R = 480 + r() * 380, y = 120 + r() * 170, s = 16 + r() * 18, n = 4 + (r() * 3 | 0);
    for (let k = 0; k < n; k++) {
      const t = (k / (n - 1) - 0.5) * 2, w = s * (1.05 - Math.abs(t) * 0.5) * (0.85 + r() * 0.3);
      puffs.push([Math.cos(a) * R - Math.sin(a) * t * s * 2, y + w * 0.28, Math.sin(a) * R + Math.cos(a) * t * s * 2, w, Math.cos(a) * R, Math.sin(a) * R]);
    }
  }
  const clouds = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x9db6cc, fog: false }), puffs.length);
  clouds.frustumCulled = false; g.add(clouds);
  const o = new THREE.Object3D(), drift = new THREE.Vector2();
  /** Clouds move with the wind and wrap around far away. */
  g.userData.update = (dt, wind) => {
    drift.x += (wind.x * 2.2 + 0.8) * dt; drift.y += wind.y * 2.2 * dt;
    const wrap = (v) => ((v + 900) % 1800 + 1800) % 1800 - 900;
    puffs.forEach(([x, y, z, w, mx, mz], i) => {
      const cx = wrap(mx + drift.x), cz = wrap(mz + drift.y);
      const k = smooth(900, 760, Math.max(Math.abs(cx), Math.abs(cz))) + 0.001, s = w * k; // whole clouds shrink away at the seam
      o.position.set(cx + (x - mx) * k, y, cz + (z - mz) * k); o.scale.set(s, s * 0.62, s); o.updateMatrix(); clouds.setMatrixAt(i, o.matrix);
    });
    clouds.instanceMatrix.needsUpdate = true;
  };
  return g;
}
