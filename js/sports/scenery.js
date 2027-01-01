// Small pieces shared by the basketball, darts, boxing and archery screens.
import { THREE, createCharacter, mergeColored, FONT } from './baseball-kit.js';
export { DAY, DUSK } from '../look.js';

/** A painted sky behind everything: colours from top to bottom. */
export function paintSky(st, stops) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const g = c.getContext('2d'), k = g.createLinearGradient(0, 0, 0, 256);
  stops.forEach(([at, color]) => k.addColorStop(at, color)); g.fillStyle = k; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; st.scene.background = t;
  return () => t.dispose();
}
/** Everybody's character; keep(i) follows changes of clothes. */
export function createCast(st, players) {
  const list = players.map((p) => { const c = createCharacter(p.avatar, p.color); c.look = JSON.stringify(p.avatar); c.who = p.id; c.handed = p.handed === 'left' || p.left ? -1 : 1; st.scene.add(c.group); return c; });
  return {
    list,
    keep(i) { const c = list[i], look = JSON.stringify(players[i].avatar); if (c.look !== look) { c.look = look; c.setAvatar(players[i].avatar); } return c; },
    dispose() { list.forEach((c) => c.dispose()); },
  };
}
/** Where something held at a local place of a character is in the world. */
export const fromBody = (c, x, y, z, out) => { c.group.updateMatrixWorld(true); return c.body.localToWorld(out.set(x, y, z)); };
/** A name on a card in somebody's own colour, so that it can be read in front of anything. x, y: the middle; px: how tall the letters are. */
export function nameCard(g, name, color, x, y, most, px) {
  const words = String(name ?? ''); g.font = `800 ${px}px ${FONT}`; const room = most - px, w = Math.min(room, g.measureText(words).width) + px, h = px * 1.38;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.fillStyle = typeof color === 'number' ? `#${color.toString(16).padStart(6, '0')}` : color; g.strokeStyle = '#fffdf3'; g.lineWidth = px * 0.11; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, h * 0.42); g.fill(); g.stroke();
  g.strokeStyle = '#00000060'; g.lineWidth = px * 0.135; g.strokeText(words, x, y + px * 0.04, room); g.fillStyle = '#ffffff'; g.fillText(words, x, y + px * 0.04, room);
}
/** A texture painted once on a canvas. */
export function painted(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export const withMap = (material, map) => { material.map = map; material.userData.textures = [map]; return material; };

/** A name that floats over somebody: players on a card in their own colour, the computer's people small and dark so that they stay in the background. */
export function nameSign(scene, name, color, human) {
  const map = human ? painted(512, 128, (g) => nameCard(g, name, color, 256, 64, 500, 82)) : painted(256, 64, (g) => {
    g.font = `800 38px ${FONT}`; const w = Math.min(244, g.measureText(name).width + 34); g.fillStyle = '#1c1530d0'; g.beginPath(); g.roundRect(128 - w / 2, 4, w, 56, 28); g.fill(); g.lineWidth = 5; g.strokeStyle = color; g.stroke();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 128, 34, 226);
  }), s = new THREE.Sprite(withMap(new THREE.SpriteMaterial({ depthTest: false, transparent: true }), map));
  s.renderOrder = human ? 41 : 40; scene.add(s); return s;
}

/** Flat meters that always face the camera: bars[i].set(0..1). */
export function meter(st, { w = 1, rows = [['#5fe36a', 0.13]] } = {}) {
  const group = new THREE.Group(), h = rows.reduce((a, r) => a + r[1] + 0.03, 0.03);
  const flat = (color, order) => new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.06, h), flat('#1c1530')); back.renderOrder = 60; group.add(back);
  let y = h / 2 - 0.03;
  const bars = rows.map(([color, tall]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, tall).translate(w / 2, 0, 0), flat(color)); m.position.set(-w / 2, y - tall / 2, 0.001); m.renderOrder = 61; group.add(m); y -= tall + 0.03;
    return { mesh: m, set: (v) => { m.scale.x = Math.max(0.001, v); m.visible = v > 0.005; } };
  });
  st.scene.add(group);
  return { group, bars, face() { group.quaternion.copy(st.camera.quaternion); } };
}
export const merged = (parts, flat = false) => mergeColored(parts, flat);
