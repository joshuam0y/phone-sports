// The little player who shows how to hold the phone: their own character, with a big phone in the hand.
// First a close look at the grip, then the movement. The words and the frames are in lessons.js.
import * as THREE from '../vendor/three.module.js';
import { Character } from './scene-character.js';
import { momentOf } from './lessons.js';

const PHONE = { w: 0.21, h: 0.42, d: 0.034 };
const VIEWS = { // camera for the grip and for the whole movement: [from, look at]; the close one is relative to the phone
  front: { near: [-0.35, 0.3, 1.75], far: [[-0.9, 1.75, 4.3], [0, 0.98, 0]] },
  back: { near: [-0.75, 0.75, -1.35], far: [[-3.5, 1.95, -1.75], [0, 1.18, 0.72]] },
};

const v = new THREE.Vector3(), right = new THREE.Vector3(), basis = new THREE.Matrix4();
/** The way a phone lies when its top points along `top` and its screen faces about `scr`. */
function lie([tx, ty, tz], [sx, sy, sz], out) {
  const y = new THREE.Vector3(tx, ty, tz).normalize(), z = new THREE.Vector3(sx, sy, sz);
  z.addScaledVector(y, -z.dot(y)).normalize();
  return out.setFromRotationMatrix(basis.makeBasis(right.crossVectors(y, z), y, z));
}

function makePhone() {
  const g = new THREE.Group(), box = (w, h, d, color, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  const { w, h, d } = PHONE;
  box(w, h, d, '#1d232c', 0, 0, 0);
  box(w - 0.025, h - 0.03, 0.004, '#ffd23f', 0, 0, d / 2 + 0.002);
  g.button = box(w - 0.055, 0.115, 0.008, '#1f7a3b', 0, -h / 2 + 0.085, d / 2 + 0.006); // the hold area
  box(0.075, 0.075, 0.012, '#5b6470', -w / 2 + 0.06, h / 2 - 0.06, -d / 2 - 0.006); // the camera, so the back is clear
  // An arrow on both sides: this end is the top.
  const arrow = new THREE.Shape([[0, 0.085], [0.07, 0], [0.028, 0], [0.028, -0.075], [-0.028, -0.075], [-0.028, 0], [-0.07, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
  for (const side of [1, -1]) {
    const m = new THREE.Mesh(new THREE.ShapeGeometry(arrow), new THREE.MeshBasicMaterial({ color: side > 0 ? '#12321f' : '#ffd23f' }));
    m.position.set(0, side > 0 ? 0.09 : 0.02, side * (d / 2 + 0.008));
    if (side < 0) m.rotation.y = Math.PI;
    g.add(m);
  }
  return g;
}

const READ = 3.4; // seconds
/** onStep(n): which line of the lesson is being shown. */
export function createCoach(canvas, { avatar, color, onStep }) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.1, 30);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9c7a8, 2.2));
  const sun = new THREE.DirectionalLight(0xfff4e0, 1.8); sun.position.set(-3, 4, -1); scene.add(sun);
  const who = new Character(avatar, color); scene.add(who.group);
  const flat = (geometry, props) => { const m = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial(props)); scene.add(m); return m; };
  flat(new THREE.CircleGeometry(0.55, 32).rotateX(-Math.PI / 2), { color: 0x12321f, transparent: true, opacity: 0.18 });
  const phone = makePhone(); scene.add(phone);
  const ball = flat(new THREE.SphereGeometry(0.06, 20, 14), { color: 0xffffff }); ball.position.set(0, 0.06, 0.62);
  const tv = new THREE.Group(); scene.add(tv);
  for (const [w, h, z, c] of [[1.5, 0.92, 0, '#12321f'], [1.38, 0.8, -0.045, '#8fd3f4'], [1.38, 0.34, -0.05, '#4ac45f']]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), new THREE.MeshBasicMaterial({ color: c })); m.position.set(0, h < 0.5 ? -0.23 : 0, z); tv.add(m);
  }
  tv.position.set(0.1, 1.5, 2.5);

  let age = 0, lesson = null, time = 0, last = 0, raf = 0, shown = -1, close = 1, dead = false;
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), hand = new THREE.Vector3(), eye = new THREE.Vector3(), look = new THREE.Vector3(), eye2 = new THREE.Vector3(), look2 = new THREE.Vector3();

  function pose(m, dt) {
    const mix = (key, d) => (m.a[key] ?? d) + ((m.b[key] ?? d) - (m.a[key] ?? d)) * m.k;
    who.animate('idle', time, dt);
    who.upper.rotation.set(mix('lean', 0), mix('turn', 0), 0);
    who.head.rotation.set(lesson.ball ? 0.35 : 0.02, -mix('turn', 0) * 0.8, 0);
    hand.set(...m.a.h).lerp(v.set(...m.b.h), m.k);
    lie(m.a.top, m.a.scr, qa); lie(m.b.top, m.b.scr, qb);
    phone.quaternion.slerpQuaternions(qa, qb, m.k);
    const along = v.set(0, 1, 0).applyQuaternion(phone.quaternion).clone(), out = v.set(0, 0, 1).applyQuaternion(phone.quaternion).clone();
    const [mine, other] = who.arms; // -x is the right hand
    mine.pos.copy(hand);
    if (m.a.both) other.pos.copy(hand).addScaledVector(along, -0.02).addScaledVector(v.set(1, 0, 0), 0.1);
    else other.pos.set(...(m.a.o ?? [0.42, 0.66, 0.1])).lerp(v.set(...(m.b.o ?? [0.42, 0.66, 0.1])), m.k);
    who.limb(mine, -0.6, -1, -0.3); who.limb(other, 0.6, -1, -0.3);
    // In the palm it lies on the hand; otherwise the hand goes round the bottom edge.
    phone.position.copy(hand).addScaledVector(along, lesson.palm ? 0.13 : 0.17).addScaledVector(out, lesson.palm ? 0.1 : 0.05).multiplyScalar(who.size);
    if (lesson.wheel) phone.position.copy(hand).add(other.pos).multiplyScalar(0.5).addScaledVector(out, 0.06).multiplyScalar(who.size); // a hand at each end
    phone.button.material.color.set(m.a.thumb ? '#ff5a36' : '#1f7a3b');
    phone.button.position.z = PHONE.d / 2 + (m.a.thumb ? 0.004 : 0.008);
  }

  function aim(m, dt) {
    const { near, far } = VIEWS[lesson.view];
    close += ((m.step === 0 ? 1 : 0) - close) * (dt ? 1 - Math.exp(-dt * 5) : 1);
    const wide = Math.max(1, 1.05 / camera.aspect); // step back on a narrow canvas
    look.copy(phone.position); look.y -= 0.03;
    eye.set(...near).multiplyScalar(wide * 1.05).add(look);
    look2.set(...far[1]);
    eye2.set(...far[0]).sub(look2).multiplyScalar(wide).add(look2);
    camera.position.lerpVectors(eye2, eye, close);
    camera.lookAt(look2.lerp(look, close));
  }

  function draw(dt) {
    if (!lesson) return;
    const m = momentOf(lesson, time);
    pose(m, dt);
    aim(m, dt);
    if (m.step !== shown) onStep?.(shown = m.step);
    renderer.render(scene, camera);
  }
  const loop = (now) => {
    if (dead) return;
    raf = requestAnimationFrame(loop);
    if (now - last < 24) return; // about 40 fps is plenty, and saves battery
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    // Each step stays long enough to read its line: the player holds the last pose until then.
    age += dt;
    if (!lesson || momentOf(lesson, time + dt).step === shown || age >= READ) { if (lesson && momentOf(lesson, time + dt).step !== shown) age = 0; time += dt; }
    draw(dt);
  };
  const resize = () => {
    const w = canvas.clientWidth || 300, h = canvas.clientHeight || 260;
    renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  raf = requestAnimationFrame(loop);
  return {
    show(next, left) {
      lesson = next; time = age = 0; shown = -1; close = 1;
      tv.visible = Boolean(next.tv); ball.visible = Boolean(next.ball);
      canvas.style.transform = left ? 'scaleX(-1)' : '';
    },
    seek(seconds) { time = seconds; close = momentOf(lesson, time).step === 0 ? 1 : 0; draw(0); }, // for the tests
    resize,
    dispose() {
      if (dead) return;
      dead = true;
      cancelAnimationFrame(raf);
      who.dispose();
      scene.traverse((o) => { if (o.isMesh) { o.geometry?.dispose(); o.material?.dispose?.(); } });
      renderer.dispose(); renderer.forceContextLoss(); // phones allow few contexts
    },
  };
}
