// Park name boards. Each board stays at its own spot and turns only about the vertical axis, toward the shared camera.
import * as THREE from '../vendor/three.module.js';
import { HOODS, HOOD_GATES } from './plaza.js';

const FONT = '"Arial Rounded MT Bold","Nunito","Trebuchet MS",system-ui,sans-serif';
const INK = '#101827', PAPER = '#fffdf3';
const USUAL_CAMERA = { x: 0, z: 38 };
const WOOD = '#ff8fb8';

export const SPORT_SIGN = { w: 3.6, h: 2.25, bottom: 2.45 };
export const HOOD_SIGN = { w: 5.6, h: 2.1, bottom: 2.8 };

/** Rotation about y that turns a board's front (+z) toward the camera. */
export function signAngle(x, z, camera) {
  const dx = camera.x - x, dz = camera.z - z;
  return Math.abs(dx) + Math.abs(dz) < 1e-6 ? 0 : Math.atan2(dx, dz);
}

/** How much bigger a board gets when the camera is far away, so it can still be read. */
export function signScale(x, z, camera) {
  const d = Math.hypot(camera.x - x, (camera.y ?? 18) - 3, camera.z - z);
  return Math.min(1.55, Math.max(1, d / 46));
}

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
    const d = Math.hypot(s.x, s.z) || 1, out = 3.6, { w, h, bottom } = SPORT_SIGN, y = bottom + h / 2;
    const x = s.x + s.x / d * out, z = s.z + s.z / d * out, n = pos.length / 3;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(x, y, z);
      uv.push((x0 + (u + 1) / 2 * W) / canvas.width, 1 - (y0 + (1 - v) / 2 * H) / canvas.height);
    }
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    posts.push([new THREE.BoxGeometry(0.26, bottom + 0.2, 0.26).translate(x, (bottom + 0.2) / 2, z), WOOD]);
    s.board = { x, y: y + h / 2, z };
    boards.push({ id: s.id, x, y, z, w, h, n, top: s.board });
  });
  const g = new THREE.BufferGeometry();
  const position = new THREE.Float32BufferAttribute(pos, 3);
  position.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', position); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide }); m.userData.textures = [texture];
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'park-sport-signs';
  let lastX = NaN, lastY = NaN, lastZ = NaN;
  function update(camera) {
    if (camera.x === lastX && camera.z === lastZ && camera.y === lastY) return;
    lastX = camera.x; lastY = camera.y; lastZ = camera.z;
    for (const b of boards) {
      const a = signAngle(b.x, b.z, camera), co = Math.cos(a), si = Math.sin(a), big = signScale(b.x, b.z, camera), low = b.y - b.h / 2;
      b.top.y = low + b.h * big;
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
export function buildHoodSigns() {
  const group = new THREE.Group(), boards = [];
  const colors = { rackets: '#e0246f', games: '#0f8f96', track: '#7a4fd0', racing: '#e8653f' };
  for (const [id, x, z] of HOOD_GATES) {
    const hood = HOODS.find((h) => h.id === id), canvas = document.createElement('canvas');
    canvas.width = 1024; canvas.height = 384;
    const c = canvas.getContext('2d');
    background(c, 1024, 384, colors[id], 76);
    writeText(c, textLayout(c, hood.name, 1024, 384, null, false, 220), 1024, '');
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    const { w, h, bottom } = HOOD_SIGN;
    const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.5 });
    material.userData.textures = [texture];
    const board = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    board.name = `park-hood-sign-${id}`;
    board.position.set(x, bottom + h / 2, z);
    board.rotation.set(0, signAngle(x, z, USUAL_CAMERA), 0);
    group.add(board); boards.push(board);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, bottom + 0.2, 0.32), new THREE.MeshLambertMaterial({ color: WOOD }));
    post.position.set(x, (bottom + 0.2) / 2, z); group.add(post);
  }
  const update = (camera) => {
    for (const board of boards) {
      const { x, z } = board.position, big = signScale(x, z, camera);
      board.rotation.set(0, signAngle(x, z, camera), 0); board.scale.setScalar(big); board.position.y = HOOD_SIGN.bottom + HOOD_SIGN.h / 2 * big;
    }
  };
  update(USUAL_CAMERA);
  return { group, boards, update };
}
