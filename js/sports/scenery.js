// Small pieces shared by the basketball, darts, boxing and archery screens.
import { THREE, createCharacter, mergeColored } from './baseball-kit.js';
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
/** A texture painted once on a canvas. */
export function painted(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export const withMap = (material, map) => { material.map = map; material.userData.textures = [map]; return material; };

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
