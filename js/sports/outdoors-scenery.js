// The fish: one friendly shape that turns into every kind.
import { THREE } from './baseball-kit.js';

/** A friendly cartoon fish that swims towards +x. userData.look({color, belly, long, bill, sail, arms, glow}) makes it another kind: long = stretched like an eel, bill = a sword at the front. */
export function makeFish(q = 1) {
  const g = new THREE.Group(), skin = new THREE.MeshLambertMaterial(), fin = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), belly = new THREE.MeshLambertMaterial({ color: '#fff6e0' }), white = new THREE.MeshBasicMaterial({ color: '#ffffff' }), ink = new THREE.MeshBasicMaterial({ color: '#1c1530' });
  const add = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x * q, y * q, z * q); g.add(o); return o; };
  add(new THREE.SphereGeometry(0.3 * q, 18, 12).scale(1.55, 0.85, 0.6), skin); const under = add(new THREE.SphereGeometry(0.27 * q, 16, 10).scale(1.4, 0.62, 0.62), belly, 0.03, -0.075);
  const tri = (pts) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x * q, y * q))); return new THREE.ShapeGeometry(s); };
  add(tri([[0, 0], [-0.32, 0.27], [-0.22, 0], [-0.32, -0.27]]), fin, -0.4); add(tri([[-0.2, 0], [0.16, 0], [-0.14, 0.2]]), fin, 0, 0.22); add(tri([[0, 0], [-0.2, -0.13], [-0.03, -0.16]]), fin, 0.08, -0.06, 0.2);
  for (const s of [-1, 1]) { add(new THREE.SphereGeometry(0.062 * q, 10, 8), white, 0.29, 0.07, s * 0.115); add(new THREE.SphereGeometry(0.034 * q, 8, 6), ink, 0.325, 0.075, s * 0.145); }
  const bill = add(new THREE.ConeGeometry(0.045 * q, 0.55 * q, 8).rotateZ(-Math.PI / 2), fin, 0.7, 0.02), sail = add(tri([[-0.36, 0], [0.24, 0], [0.12, 0.42], [-0.12, 0.5], [-0.3, 0.34]]), fin, 0, 0.18);
  const arms = [0, 1, 2, 3, 4].map((i) => add(new THREE.CapsuleGeometry(0.035 * q, 0.36 * q, 3, 7).rotateZ(Math.PI / 2 + (i - 2) * 0.16), skin, -0.62, (i - 2) * 0.075, (i % 2 ? 0.07 : -0.07)));
  const c = new THREE.Color();
  g.userData.look = (k) => {
    if (g.userData.now === k) return; g.userData.now = k;
    skin.color.set(k.color); fin.color.set(k.fin ?? c.set(k.color).multiplyScalar(0.72)); belly.color.set(k.belly ?? '#fff6ee');
    skin.emissive.set(k.color).multiplyScalar(k.glow ?? 0.12); fin.emissive.copy(fin.color).multiplyScalar(k.glow ?? 0.12);
    bill.visible = Boolean(k.bill); sail.visible = Boolean(k.sail); for (const a of arms) a.visible = Boolean(k.arms); under.visible = !k.arms;
    g.userData.long = k.long ?? 1;
  };
  return g;
}
