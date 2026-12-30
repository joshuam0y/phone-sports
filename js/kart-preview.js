// The garage on the phone in 3D: the player's own character in their own kart on a slowly turning stand, and the little
// pictures on the buttons. One renderer draws all of it. The parts are the ones of the race (sports/kart-scene.js).
import { THREE, mergeColored } from './sports/baseball-kit.js';
import { TRIM, kartParts, kartGeometry, kartPaint, wheelShape, wheelTint, placeWheel, extraShape } from './sports/kart-scene.js';

const SHOT = 176; // pixels of a picture on a button
const trim = TRIM[0];

/** canvas: a new one every time. lost(): the phone took the picture away. */
export function createKartPreview(canvas, lost) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 0.1, 40), lens = new THREE.PerspectiveCamera(22, 1, 0.1, 40);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9a8fc0, 2.2));
  const sun = new THREE.DirectionalLight(0xfff4e0, 2.1); sun.position.set(-3, 5, 5); scene.add(sun);
  const tyre = wheelShape(), rubber = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x444444, shininess: 40 });

  /** A kart that can be changed part by part. bare: without the driver, for the pictures. */
  function makeKart(bare) {
    const group = new THREE.Group(), paint = bare ? new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x777777, shininess: 60 }) : kartPaint(0xe8f6ff);
    const body = new THREE.Mesh(new THREE.BufferGeometry(), paint), wheels = new THREE.InstancedMesh(tyre, rubber, 4), o = new THREE.Object3D();
    body.frustumCulled = wheels.frustumCulled = false; group.add(body, wheels); scene.add(group);
    let shape = '', extra = null, bolted = 0;
    const dropExtra = () => { if (!extra) return; group.remove(extra); extra.geometry.dispose(); extra.material.dispose(); extra = null; };
    return {
      group, body, wheels, u: paint.userData.u, get extra() { return extra; },
      set(look, color, avatar) {
        const key = `${look.body}|${color}|${bare ? '' : JSON.stringify(avatar)}`;
        if (key !== shape) { shape = key; body.geometry.dispose(); body.geometry = bare ? mergeColored(kartParts(look.body, color, trim), false) : kartGeometry(look.body, color, trim, avatar ?? {}); }
        for (let j = 0; j < 4; j++) { placeWheel(o, look.body, look.wheels, j, bare ? 0 : 0.35); wheels.setMatrixAt(j, o.matrix); wheels.setColorAt(j, wheelTint(look.wheels, color)); }
        wheels.instanceMatrix.needsUpdate = wheels.instanceColor.needsUpdate = true;
        if (look.extra !== bolted) { bolted = look.extra; dropExtra(); if (bolted > 0) { extra = extraShape(bolted); group.add(extra); } }
      },
      dispose() { dropExtra(); body.geometry.dispose(); paint.dispose(); wheels.dispose(); },
    };
  }
  const mine = makeKart(false), model = makeKart(true); model.group.visible = false;
  const stand = new THREE.Group(), disc = (r, y, color, opacity) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })); m.position.y = y; m.renderOrder = y * 100; stand.add(m); };
  disc(2.02, -0.03, 0xffd23f, 0.9); disc(1.9, -0.02, 0x4a3b7c, 1); disc(1.25, -0.01, 0x120c22, 0.35); scene.add(stand);

  let raf = 0, last = 0, time = 0, turn = -0.75, pop = 0, cheer = 0, happy = false, dead = false, shown = '', width = 300, height = 300, jobs = [];
  const fit = () => {
    width = canvas.clientWidth || 300; height = canvas.clientHeight || 300;
    renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2)); renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const d = Math.max(3.55 / 2, 4.2 / 2 / camera.aspect) / Math.tan(13 * Math.PI / 180); // the tallest hat, or the stand on a narrow screen
    camera.position.set(0, 0.95 + d * 0.27, d * 0.96); camera.lookAt(0, 0.82, 0); camera.updateProjectionMatrix();
  };
  const draw = () => renderer.render(scene, camera);

  /** One picture on a button: the kart without a driver, or only the part that the button is about. */
  function snap({ canvas: to, part, value, look, color }) {
    const seen = { body: part === 'body' ? value : look.body, wheels: part === 'wheels' ? value : part === 'body' ? 0 : look.wheels, extra: part === 'extra' ? value : 0 };
    mine.group.visible = stand.visible = false; model.group.visible = true;
    model.set(seen, color);
    const wheel = part === 'wheels';
    model.body.visible = !wheel; model.wheels.count = wheel ? 1 : 4;
    if (wheel) { const o = new THREE.Object3D(); placeWheel(o, 0, value, 1); o.position.set(0, 0, 0); o.updateMatrix(); model.wheels.setMatrixAt(0, o.matrix); model.wheels.instanceMatrix.needsUpdate = true; lens.position.set(1.9, 0.5, 1.65); lens.lookAt(0, 0, 0); }
    else if (part === 'extra') { if (value === 4) lens.position.set(2.6, 5, 5.2); else lens.position.set(4.3, 3.1, -5.6); lens.lookAt(0, 0.95, value === 4 ? 0.1 : -0.2); }
    else { lens.position.set(4.3, 2.4, 5); lens.lookAt(0, 0.62, 0.05); }
    lens.updateProjectionMatrix();
    renderer.setPixelRatio(1); renderer.setSize(SHOT, SHOT, false); renderer.render(scene, lens);
    to.width = to.height = SHOT; to.getContext('2d').drawImage(canvas, 0, 0, SHOT, SHOT); to.dataset.ready = 'true';
    model.body.visible = true; model.wheels.count = 4; model.group.visible = false; mine.group.visible = stand.visible = true;
    fit(); draw(); // back to the big picture before anybody sees the small one
  }
  const loop = (now) => {
    if (dead) return;
    raf = requestAnimationFrame(loop);
    if (now - last < 30) return; // about 30 fps saves battery
    const dt = Math.min(0.1, (now - last) / 1000); last = now; time += dt; turn += dt * 0.55;
    pop = Math.max(0, pop - dt * 3.2); cheer += ((happy ? 1 : 0) - cheer) * Math.min(1, dt * 7);
    const b = Math.sin(pop * Math.PI) * 0.09;
    mine.group.rotation.y = stand.rotation.y = turn; mine.group.scale.set(1 - b * 0.4, 1 + b, 1 - b * 0.4);
    mine.u.steer.value = 0.35 + Math.sin(time * 1.3) * 0.25; mine.u.cheer.value = cheer * (0.84 + Math.sin(time * 9) * 0.16);
    const job = jobs.shift(); if (job) snap(job); else draw();
  };
  const gone = (e) => { e.preventDefault(); if (!dead) lost?.(); };
  canvas.addEventListener('webglcontextlost', gone);
  fit(); raf = requestAnimationFrame(loop);
  return {
    /** look: {body, wheels, extra}, color: of the car. Cheap when nothing changed. */
    set(look, color, avatar) {
      const key = [look.body, look.wheels, look.extra, color, JSON.stringify(avatar)].join('|');
      if (key === shown) return;
      if (shown) pop = 1;
      shown = key; mine.set(look, color, avatar);
    },
    /** Pictures to draw, one a frame: [{canvas, part, value, look, color}]. Replaces what was still waiting. */
    pictures(list) { jobs = list; },
    cheer(on) { happy = on; },
    resize() { if (!dead) { fit(); draw(); } },
    dispose() {
      if (dead) return;
      dead = true; jobs = []; cancelAnimationFrame(raf); canvas.removeEventListener('webglcontextlost', gone);
      mine.dispose(); model.dispose(); tyre.dispose(); rubber.dispose(); stand.children.forEach((m) => { m.geometry.dispose(); m.material.dispose(); });
      renderer.dispose(); renderer.forceContextLoss(); // phones allow few contexts
    },
  };
}
