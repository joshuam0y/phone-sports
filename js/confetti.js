// Paper raining over the results. One flat canvas, removed when the last piece has landed.
import { pageSize } from './upright.js';
const COLORS = ['#ff5a36', '#ffd23f', '#2878e0', '#4fb553', '#8a44cf', '#ff7fae', '#fffdf3'];
let running = null;

/** before: the element the paper must stay behind. */
export function throwConfetti(before, count = 170) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  running?.();
  const canvas = document.createElement('canvas'), draw = canvas.getContext('2d');
  if (!draw) return;
  canvas.style.pointerEvents = 'none';
  canvas.setAttribute('aria-hidden', 'true');
  const { w, h } = pageSize(), W = canvas.width = Math.min(1280, w), H = canvas.height = Math.round(W * h / w), size = Math.max(5, W / 110);
  before.before(canvas);
  const bits = Array.from({ length: count }, (_, i) => {
    const side = i % 3; // two cannons from below, and some from above
    return side < 2
      ? { x: side ? W : 0, y: H * 0.9, vx: (side ? -1 : 1) * W * (0.15 + Math.random() * 0.5), vy: -H * (0.75 + Math.random() * 0.75), wait: Math.random() * 0.5 }
      : { x: Math.random() * W, y: -20, vx: (Math.random() - 0.5) * W * 0.1, vy: H * 0.1, wait: Math.random() * 2.2 };
  }).map((b, i) => ({ ...b, color: COLORS[i % COLORS.length], turn: Math.random() * 6, spin: 3 + Math.random() * 7, w: size * (0.7 + Math.random() * 0.7) }));
  let last = performance.now(), id = 0;
  const stop = () => { cancelAnimationFrame(id); canvas.remove(); if (running === stop) running = null; };
  running = stop;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    draw.setTransform(1, 0, 0, 1, 0, 0);
    draw.clearRect(0, 0, W, H);
    let left = 0;
    for (const b of bits) {
      if (b.y > H + 30) continue;
      left++;
      if ((b.wait -= dt) > 0) continue;
      const drag = Math.exp(-dt * 1.6);
      b.vx *= drag; b.vy = b.vy * drag + H * 0.75 * dt;
      b.x += b.vx * dt + Math.sin(b.turn) * size * 4 * dt; b.y += b.vy * dt; b.turn += b.spin * dt;
      draw.setTransform(Math.cos(b.turn * 0.6), Math.sin(b.turn * 0.6), -Math.sin(b.turn * 0.6) * Math.cos(b.turn), Math.cos(b.turn * 0.6) * Math.cos(b.turn), b.x, b.y);
      draw.fillStyle = b.color;
      draw.fillRect(-b.w / 2, -b.w / 3, b.w, b.w * 0.66);
    }
    if (left) id = requestAnimationFrame(frame); else stop();
  }
  id = requestAnimationFrame(frame);
}
export const stopConfetti = () => running?.();
