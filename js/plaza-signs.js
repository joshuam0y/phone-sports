// Park name boards. Each board stays at its own spot and turns only about the vertical axis, toward the shared camera.
import * as THREE from '../vendor/three.module.js';
import { HOODS, HOOD_GATES } from './plaza.js';
import { FONT } from './fonts.js';

const INK = '#101827', PAPER = '#fffdf3';
const USUAL_CAMERA = { x: 0, z: 38 };
const WOOD = '#ff8fb8';

export const SPORT_SIGN = { w: 3.6, h: 2.25, bottom: 2.45 };
export const HOOD_SIGN = { w: 6, h: 2.8, bottom: 2.6 };

/** Rotation about y that turns a board's front (+z) toward the camera. */
export function signAngle(x, z, camera) {
  const dx = camera.x - x, dz = camera.z - z;
  return Math.abs(dx) + Math.abs(dz) < 1e-6 ? 0 : Math.atan2(dx, dz);
}

/** How much bigger a board gets when the camera is far away, so it can still be read, and how much smaller close by, so it hides nobody. */
export function signScale(x, z, camera) {
  const d = Math.hypot(camera.x - x, (camera.y ?? 18) - 3, camera.z - z);
  return Math.min(1.55, d > 46 ? d / 46 : Math.max(0.6, Math.min(1, d / 27)));
}

/** How much higher each board has to stand so that none covers another: seen from the camera, the one further away looks over the nearer one. boards: [{x, z, w, h, low}], sizes as drawn. */
export function signLifts(boards, camera) {
  const cy = camera.y ?? 18, seen = boards.map((b, i) => {
    const dx = b.x - camera.x, dz = b.z - camera.z, d = Math.max(1, Math.hypot(dx, dz));
    return { i, d, low: b.low, h: b.h, at: Math.atan2(dx, -dz), half: Math.atan(b.w / 2 / d) };
  }).sort((a, b) => a.d - b.d), lifts = boards.map(() => 0);
  seen.forEach((b, n) => {
    for (let tries = 0; tries < n; tries++) {
      const front = seen.slice(0, n).find((a) => { // both edges of both boards, as heights at the distance of this one
        const turn = Math.abs(Math.atan2(Math.sin(a.at - b.at), Math.cos(a.at - b.at))), far = (y) => cy + (y - cy) * b.d / a.d, low = b.low + lifts[b.i];
        return turn < a.half + b.half && low < far(a.low + lifts[a.i] + a.h) + GAP - 1e-6 && low + b.h > far(a.low + lifts[a.i]);
      });
      if (!front) break;
      lifts[b.i] = cy + (front.low + lifts[front.i] + front.h - cy) * b.d / front.d + GAP - b.low;
    }
  });
  return lifts;
}
const GAP = 0.15;

export const AREA_COLOR = Object.fromEntries(HOODS.map((h) => [h.id, h.color]));
const LIP = 0.085; // the thick lower edge, as a share of the height
/** A chunky painted board: a thick lower edge, a cream frame, the sport's own colour with light from above. */
function background(c, W, H, color, radius) {
  const lip = Math.round(H * LIP), b = Math.round(H * 0.045), face = H - lip;
  const plate = (fill, x, y, w, h, r) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  plate('#3a2470', 2, lip, W - 4, H - lip - 2, radius);
  plate('#2a1a5e', 2, 2, W - 4, face - 2, radius);
  const tube = Math.round(b * 0.4); plate('#8ffbf3', tube, tube, W - 2 * tube, face - 2 * tube, radius * 0.9); // a neon line round the edge
  plate(color || INK, b, b, W - 2 * b, face - 2 * b, radius * 0.72);
  plate('#ffffff24', b, b, W - 2 * b, (face - 2 * b) * 0.46, radius * 0.72);
  plate('#00000030', b, face - b - H * 0.05, W - 2 * b, H * 0.05, radius * 0.3);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffffff';
}

/** The largest text that fits, split over two lines only when that makes it clearly bigger. */
function textLayout(c, name, W, H, iconFor, extra = false, maxSize = 160) {
  const text = String(name ?? '').trim(), words = text.split(/\s+/);
  const splits = [[text]];
  for (let i = 1; i < words.length; i++) splits.push([words.slice(0, i).join(' '), words.slice(i).join(' ')]);
  let best = null;
  for (const lines of splits) {
    const icon = iconFor ? iconFor(lines.length) : 0;
    const top = icon ? H * 0.075 + icon + H * 0.03 : H * 0.1;
    const bottom = H * (1 - LIP) - (iconFor ? H * 0.06 : H * 0.1);
    const units = lines.length + (extra ? 0.65 : 0);
    let size = Math.min(maxSize, (bottom - top) / (units * 1.08));
    c.font = `900 100px ${FONT}`;
    for (const line of lines) {
      const width = c.measureText(line).width;
      if (width > 0) size = Math.min(size, (W * 0.86) * 100 / width);
    }
    const plan = { lines, size: Math.floor(size), icon, top, bottom };
    if (!best || plan.size > best.size * 1.15) best = plan;
  }
  return best;
}

function writeText(c, plan, W, extra) {
  const units = plan.lines.length + (extra ? 0.65 : 0);
  const lineH = plan.size * 1.08;
  let y = (plan.top + plan.bottom) / 2 - units * lineH / 2;
  c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `900 ${plan.size}px ${FONT}`;
  const drop = Math.max(3, plan.size * 0.06);
  for (const line of plan.lines) {
    c.fillStyle = '#00000073'; c.fillText(line, W / 2, y + lineH / 2 + drop); // stands out from the board
    c.fillStyle = '#ffffff'; c.fillText(line, W / 2, y + lineH / 2); y += lineH;
  }
  if (extra) { c.font = `800 ${Math.floor(plan.size * 0.55)}px ${FONT}`; c.fillText(extra, W / 2, y + lineH * 0.325); }
}

/** Name boards for every sport, in one texture and one mesh. */
export function buildSigns(spots) {
  const W = 640, H = 400, cols = 4, rows = Math.max(1, Math.ceil(spots.length / cols)), canvas = document.createElement('canvas');
  canvas.width = W * cols; canvas.height = H * rows;
  const c = canvas.getContext('2d'), texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  const pos = [], uv = [], idx = [], posts = [], boards = [];
  spots.forEach((s, i) => {
    const x0 = i % cols * W, y0 = Math.floor(i / cols) * H;
    c.save(); c.translate(x0, y0);
    background(c, W, H, s.color, 64);
    const plan = textLayout(c, s.name, W, H, (n) => s.soon ? (n === 1 ? 110 : 76) : (n === 1 ? 168 : 112), Boolean(s.soon), 158);
    const iconY = H * 0.075;
    for (const [fill, down] of [['#00000045', 6], [PAPER, 0]]) { c.fillStyle = fill; c.beginPath(); c.roundRect(W / 2 - plan.icon / 2 - 16, iconY - 6 + down, plan.icon + 32, plan.icon + 12, plan.icon * 0.3); c.fill(); }
    writeText(c, plan, W, s.soon ? 'Coming soon' : '');
    c.restore();
    const icon = new Image();
    icon.onload = () => { c.drawImage(icon, x0 + W / 2 - plan.icon / 2, y0 + iconY, plan.icon, plan.icon); texture.needsUpdate = true; };
    icon.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="168" height="168" viewBox="0 0 64 64">${s.icon}</svg>`)}`;

    // Grow upward from above the players' heads, and keep one post on the middle of the existing sign.
    const out = 3.6, { w, h, bottom } = SPORT_SIGN, y = bottom + h / 2;
    const x = s.x + s.out[0] * out, z = s.z + s.out[1] * out, n = pos.length / 3;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(x, y, z);
      uv.push((x0 + (u + 1) / 2 * W) / canvas.width, 1 - (y0 + (1 - v) / 2 * H) / canvas.height);
    }
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    posts.push([new THREE.BoxGeometry(0.26, bottom + 0.2, 0.26).translate(x, (bottom + 0.2) / 2, z), WOOD]);
    s.board = { x, y: y + h / 2, z };
    boards.push({ id: s.id, hood: s.hood, up: 1, lift: 0, x, y, z, w, h, n, top: s.board });
  });
  const g = new THREE.BufferGeometry();
  const position = new THREE.Float32BufferAttribute(pos, 3);
  position.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', position); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide }); m.userData.textures = [texture];
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'park-sport-signs';
  // The posts go down into the ground with their boards.
  const poles = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ color: WOOD }), Math.max(1, boards.length)), pole = new THREE.Object3D();
  poles.name = 'park-sport-posts'; poles.count = boards.length; poles.frustumCulled = false; mesh.add(poles);
  const plant = () => { boards.forEach((b, i) => { pole.position.set(b.x, 0, b.z); pole.scale.set(0.26, Math.max(0.001, (SPORT_SIGN.bottom + 0.2 + b.lift) * b.up), 0.26); pole.updateMatrix(); poles.setMatrixAt(i, pole.matrix); }); poles.instanceMatrix.needsUpdate = true; };
  let lastX = NaN, lastY = NaN, lastZ = NaN;
  /** near: the areas somebody is close to (null: all). The signs of the others fold away, so the park stays easy to read. */
  function update(camera, near = null, dt = 1) {
    let moving = false;
    for (const b of boards) { const to = !near || near.includes(b.hood) ? 1 : 0, was = b.up; b.up = to > was ? Math.min(to, was + dt * 3) : Math.max(to, was - dt * 3); moving ||= b.up !== was; }
    const lifts = signLifts(boards.map((b) => { const big = signScale(b.x, b.z, camera); return { x: b.x, z: b.z, w: b.w * big, h: b.up ? b.h * big : 0, low: b.y - b.h / 2 }; }), camera), first = Number.isNaN(lastX);
    boards.forEach((b, i) => { const was = b.lift, to = lifts[i]; b.lift = first ? to : to > was ? Math.min(to, was + dt * 5) : Math.max(to, was - dt * 5); moving ||= b.lift !== was; });
    if (moving || first) plant();
    if (!moving && camera.x === lastX && camera.z === lastZ && camera.y === lastY) return;
    lastX = camera.x; lastY = camera.y; lastZ = camera.z;
    for (const b of boards) {
      const a = signAngle(b.x, b.z, camera), co = Math.cos(a), si = Math.sin(a), full = signScale(b.x, b.z, camera), big = full * b.up * b.up * (3 - 2 * b.up), low = b.y - b.h / 2 + b.lift * b.up;
      b.top.y = low + b.h * full;
      let k = b.n;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const along = u * b.w / 2 * big;
        position.setXYZ(k++, b.x + along * co, low + (v + 1) / 2 * b.h * big, b.z - along * si);
      }
    }
    position.needsUpdate = true;
    g.computeBoundingBox(); g.computeBoundingSphere();
  }
  update(USUAL_CAMERA);
  return { mesh, posts, boards, update };
}

/** Big signs where each path leaves the fountain, naming the neighbourhood. */
export function buildHoodSigns(spots = []) {
  const group = new THREE.Group(), boards = [];
  const colors = AREA_COLOR;
  for (const [id, x, z] of HOOD_GATES) {
    const hood = HOODS.find((h) => h.id === id), canvas = document.createElement('canvas');
    canvas.width = 1024; canvas.height = 480;
    const c = canvas.getContext('2d');
    background(c, 1024, 480, colors[id], 76);
    c.font = `900 100px ${FONT}`; writeText(c, { lines: [hood.name], size: Math.floor(Math.min(150, 88000 / Math.max(1, c.measureText(hood.name).width))), top: 40, bottom: 240 }, 1024, '');
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    // What is there, as little pictures under the name.
    const games = spots.filter((s) => s.hood === id && s.icon), size = Math.min(150, 940 / Math.max(1, games.length) - 22);
    games.forEach((s, i) => {
      const left = 512 + (i - (games.length - 1) / 2) * (size + 22) - size / 2, y = 252, icon = new Image();
      c.fillStyle = PAPER; c.beginPath(); c.roundRect(left, y, size, size, size * 0.26); c.fill();
      icon.onload = () => { c.drawImage(icon, left + size * 0.08, y + size * 0.08, size * 0.84, size * 0.84); texture.needsUpdate = true; };
      icon.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="168" height="168" viewBox="0 0 64 64">${s.icon}</svg>`)}`;
    });
    const { w, h, bottom } = HOOD_SIGN;
    const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.5 });
    material.userData.textures = [texture];
    const board = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    board.name = `park-hood-sign-${id}`;
    board.position.set(x, bottom + h / 2, z);
    board.rotation.set(0, signAngle(x, z, USUAL_CAMERA), 0);
    board.userData = { id, up: 1 }; group.add(board); boards.push(board);
    const post = board.userData.post = new THREE.Mesh(new THREE.BoxGeometry(0.32, bottom + 0.2, 0.32), new THREE.MeshLambertMaterial({ color: WOOD }));
    post.geometry.translate(0, (bottom + 0.2) / 2, 0); post.position.set(x, 0, z); group.add(post);
  }
  /** near: the areas somebody is in. Their big sign has done its job and folds away, so nobody walks behind it. */
  const update = (camera, near = [], dt = 1) => {
    for (const board of boards) {
      const u = board.userData, to = near.includes(u.id) ? 0 : 1; u.up = to > u.up ? Math.min(to, u.up + dt * 3) : Math.max(to, u.up - dt * 3); board.visible = u.up > 0.01; u.post.scale.y = Math.max(0.001, u.up);
      const { x, z } = board.position, big = Math.max(0.01, signScale(x, z, camera) * u.up * u.up * (3 - 2 * u.up));
      board.rotation.set(0, signAngle(x, z, camera), 0); board.scale.setScalar(big); board.position.y = HOOD_SIGN.bottom + HOOD_SIGN.h / 2 * big;
    }
  };
  update(USUAL_CAMERA);
  return { group, boards, update };
}
