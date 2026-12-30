// A small map of the hole from where the ball lies: the flag is always at the top, so left on the map is left on the course.
// Drawn on the phone and on the big screen. holeView is pure maths; drawHole needs a canvas.
import { ALL_COURSES, surfaceAt } from './course.js';
import { THEMES } from './themes.js';

/** A hole as [course, number], to name it to a phone, and back. */
export function holeKey(hole) {
  for (const [course, holes] of Object.entries(ALL_COURSES)) { const i = holes.indexOf(hole); if (i >= 0) return [course, i]; }
  return null;
}
export const holeFrom = (key) => (Array.isArray(key) && Object.hasOwn(ALL_COURSES, key[0]) ? ALL_COURSES[key[0]][key[1]] ?? null : null);

/** How the course lies on a map of w x h pixels: from the ball at the bottom to the flag at the top, bends included. */
export function holeView(hole, pos, w, h, land = null) {
  const { cup, path } = hole, far = Math.hypot(cup.x - pos.x, cup.z - pos.z), a = far > 0.5 ? Math.atan2(cup.x - pos.x, pos.z - cup.z) : 0, sin = Math.sin(a), cos = Math.cos(a);
  const turn = (x, z) => { const dx = x - pos.x, dz = pos.z - z; return [dx * cos - dz * sin, dx * sin + dz * cos]; }; // [right, ahead] in metres
  let side = Math.max(5, far * 0.12), top = Math.max(far, 6), low = 0;
  for (const p of path) { const [r, f] = turn(p.x, p.z); if (f > -hole.width && f < far + 5) side = Math.max(side, Math.abs(r) + Math.min(hole.width, far * 0.2)); }
  if (land) { const [r, f] = turn(land.x, land.z); side = Math.max(side, Math.abs(r) * 1.15); top = Math.max(top, f); low = Math.min(low, f); }
  const pad = Math.max(12, Math.min(w, h) * 0.1), sky = Math.min(34, h * 0.2), scale = Math.min((h - pad - sky) / (top - low), (w / 2 - 6) / side), y0 = h - pad + low * scale;
  return { angle: a, scale, to: (p) => { const [r, f] = turn(p.x, p.z); return [w / 2 + r * scale, y0 - f * scale]; },
    from: (x, y) => { const r = (x - w / 2) / scale, f = (y0 - y) / scale; return [pos.x + r * cos + f * sin, pos.z + r * sin - f * cos]; } };
}

const css = (n) => `#${n.toString(16).padStart(6, '0')}`;
const paper = typeof document === 'undefined' ? null : document.createElement('canvas');
let papers = new Map(); // canvas -> what its ground shows, so that aiming only redraws the line

/** what: {hole, pos, land, color, others: [{pos, color}]} */
export function drawHole(canvas, { hole, pos, land = null, color = '#ff5a36', others = [] }) {
  const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
  if (!w || !h || !hole || !pos) return;
  const W = Math.round(w * dpr), H = Math.round(h * dpr);
  // The scale follows the landing spot in steps, so the ground does not swim while somebody aims.
  const near = land && Math.hypot(land.x - pos.x, land.z - pos.z) > Math.hypot(hole.cup.x - pos.x, hole.cup.z - pos.z) * 1.05 ? { x: Math.round(land.x / 8) * 8, z: Math.round(land.z / 8) * 8 } : null;
  const v = holeView(hole, pos, w, h, near), g = canvas.getContext('2d');
  const key = [hole.name, pos.x.toFixed(1), pos.z.toFixed(1), W, H, near?.x, near?.z].join();
  let ground = papers.get(canvas);
  if (ground?.key !== key) {
    const t = THEMES[hole.theme] ?? THEMES.lake, C = { rough: t.rough[0], out: t.wild[0], fairway: t.fairway[0], green: t.green[1], bunker: t.sand[1], water: t.water[1], tee: t.tee[1] };
    const rgb = Object.fromEntries(Object.entries(C).map(([k, n]) => [k, [n >> 16, (n >> 8) & 255, n & 255]])), q = 2.5, cw = Math.ceil(w / q), ch = Math.ceil(h / q);
    paper.width = cw; paper.height = ch;
    const small = paper.getContext('2d'), img = small.createImageData(cw, ch);
    for (let j = 0, k = 0; j < ch; j++) for (let i = 0; i < cw; i++, k += 4) { const [x, z] = v.from((i + 0.5) * q, (j + 0.5) * q), c = rgb[surfaceAt(hole, x, z)] ?? rgb.rough; img.data[k] = c[0]; img.data[k + 1] = c[1]; img.data[k + 2] = c[2]; img.data[k + 3] = 255; }
    small.putImageData(img, 0, 0);
    ground = { key, picture: document.createElement('canvas') }; ground.picture.width = W; ground.picture.height = H;
    const p = ground.picture.getContext('2d'); p.scale(dpr, dpr); p.imageSmoothingEnabled = true; p.imageSmoothingQuality = 'high'; p.drawImage(paper, 0, 0, cw * q, ch * q);
    p.fillStyle = hole.theme === 'snow' ? '#5f8f86' : '#1d5a2c';
    for (const tree of hole.trees ?? []) { const [x, y] = v.to(tree); if (x < -9 || y < -9 || x > w + 9 || y > h + 9) continue; p.beginPath(); p.arc(x, y, Math.max(2, Math.min(9, tree.h * 0.2 * v.scale)), 0, 7); p.fill(); }
    p.fillStyle = '#7a5a3a'; for (const o of hole.posts ?? []) { const [x, y] = v.to(o); p.beginPath(); p.arc(x, y, Math.max(2, o.r * v.scale), 0, 7); p.fill(); }
    papers.set(canvas, ground);
  }
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(ground.picture, 0, 0); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const [bx, by] = v.to(pos), [cx, cy] = v.to(hole.cup), dot = (x, y, r, fill, line = '#12321f') => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill; g.fill(); g.lineWidth = 2; g.strokeStyle = line; g.stroke(); };
  if (land) { // where a straight shot of the marked strength ends up
    const [lx, ly] = v.to(land); g.lineCap = 'round';
    for (const [c, l] of [['#12321f', 6], ['#ffffff', 3.5]]) { g.strokeStyle = c; g.lineWidth = l; g.setLineDash([1, 8]); g.beginPath(); g.moveTo(bx, by); g.lineTo(lx, ly); g.stroke(); } g.setLineDash([]);
    for (const [c, l] of [['#12321f', 7], ['#ffd23f', 4]]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.arc(lx, ly, 9, 0, 7); g.stroke(); }
  }
  if (!hole.noFlag) {
  g.lineCap = 'butt'; g.strokeStyle = '#12321f'; g.lineWidth = 5; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy - 25); g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = 2.5; g.stroke();
  g.fillStyle = '#ff3b2f'; g.strokeStyle = '#12321f'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx + 1, cy - 26); g.lineTo(cx + 18, cy - 19); g.lineTo(cx + 1, cy - 12); g.closePath(); g.fill(); g.stroke();
  }
  for (const o of others) if (o.pos) { const [x, y] = v.to(o.pos); dot(x, y, 5, o.color); }
  dot(bx, by, 7.5, '#ffffff', color);
}
