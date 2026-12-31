import test from 'node:test';
import { spotOf } from '../js/groups.js';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import { CATALOG } from '../js/catalog.js';
import { HOOD_GATES, createPlaza, solidsOf } from '../js/plaza.js';
import { buildSigns, buildHoodSigns, SPORT_SIGN, HOOD_SIGN } from '../js/plaza-signs.js';

function withCanvas(fn) {
  const savedDoc = globalThis.document, savedImage = globalThis.Image;
  const context = () => {
    const c = {
      font: '10px sans-serif',
      save() {}, restore() {}, translate() {}, beginPath() {}, roundRect() {}, fill() {}, drawImage() {}, fillText() {},
      measureText(text) { return { width: String(text).length * parseFloat(this.font.split(' ')[1]) * 0.62 }; },
    };
    return c;
  };
  globalThis.document = { createElement() { const c = context(); return { width: 0, height: 0, getContext: () => c }; } };
  globalThis.Image = class {};
  try { return fn(); } finally { globalThis.document = savedDoc; globalThis.Image = savedImage; }
}

function build() {
  const plaza = createPlaza(CATALOG.map((s) => s.id));
  const spots = plaza.spots.map((s) => {
    const sport = CATALOG.find((q) => q.id === s.id);
    return sport ? { ...s, name: sport.name, color: sport.color, icon: sport.icon } : { ...s, icon: '' };
  });
  return withCanvas(() => ({ plaza, sports: buildSigns(spots), hoods: buildHoodSigns(), spots }));
}

function signsOf({ sports, hoods }) {
  const out = [];
  sports.boards.forEach((b) => {
    const p = sports.mesh.geometry.attributes.position;
    out.push({ id: b.id, corners: [0, 1, 2, 3].map((k) => new THREE.Vector3().fromBufferAttribute(p, b.n + k)) });
  });
  hoods.group.updateMatrixWorld(true);
  for (const board of hoods.boards) {
    const { width, height } = board.geometry.parameters;
    out.push({
      id: board.name,
      corners: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => board.localToWorld(new THREE.Vector3(u * width / 2, v * height / 2, 0))),
    });
  }
  return out;
}

function checkFacing(all, camera) {
  for (const s of all) {
    const [bl, br, , tl] = s.corners;
    const center = bl.clone().add(s.corners[2]).multiplyScalar(0.5);
    const normal = br.clone().sub(bl).cross(tl.clone().sub(bl)).normalize();
    const toward = new THREE.Vector3(camera.x - center.x, 0, camera.z - center.z).normalize();
    const flat = new THREE.Vector3(normal.x, 0, normal.z).normalize();
    const degrees = Math.acos(Math.max(-1, Math.min(1, flat.dot(toward)))) * 180 / Math.PI;
    assert.ok(degrees <= 30, `${s.id} is ${degrees.toFixed(1)} degrees away from the camera`);
    assert.ok(Math.abs(normal.y) < 1e-6, s.id + ' stays upright');
    assert.ok(Math.abs(bl.y - br.y) < 1e-6 && tl.y > bl.y, s.id + ' is level and the right way up');
    assert.ok(Math.min(...s.corners.map((p) => p.y)) >= 2.4, s.id + ' is above the players');
  }
}

test('every park sign faces the shared camera and keeps turning toward it', () => {
  const built = build();
  const initial = signsOf(built);
  assert.equal(initial.length, CATALOG.filter((s) => spotOf(s.id) === s.id).length + HOOD_GATES.length + built.spots.filter((s) => !CATALOG.some((q) => q.id === s.id)).length);
  checkFacing(initial, { x: 0, z: 38 });
  for (const camera of [{ x: 0, y: 20, z: 38 }, { x: -30, y: 12, z: 30 }, { x: 32, y: 12, z: 28 }, { x: -10, y: 18, z: -5 }, { x: 20, y: 10, z: 5 }]) {
    built.sports.update(camera); built.hoods.update(camera);
    checkFacing(signsOf(built), camera);
  }
});

test('park signs are larger and stay at their spots without adding obstacles to paths', () => {
  const built = build();
  const { plaza, sports, hoods } = built;
  assert.ok(SPORT_SIGN.w > 2.8 && SPORT_SIGN.h > 1.75);
  assert.ok(HOOD_SIGN.w > 4.8 && HOOD_SIGN.h > 1.2);
  const solids = solidsOf(plaza.spots);
  sports.boards.forEach((b, i) => {
    const original = plaza.spots[i].board;
    assert.ok(Math.hypot(b.x - original.x, b.z - original.z) < 1e-9, b.id + ' stays at its spot');
    const posts = solids.filter((o) => o.x !== undefined && Math.abs(o.x - b.x) < 1e-9 && Math.abs(o.z - b.z) < 1e-9);
    assert.equal(posts.length, 1, b.id + ' has one solid post');
    sports.posts[i][0].computeBoundingBox();
    const box = sports.posts[i][0].boundingBox;
    assert.ok(Math.abs((box.min.x + box.max.x) / 2 - b.x) < 1e-5 && Math.abs((box.min.z + box.max.z) / 2 - b.z) < 1e-5);
  });
  hoods.boards.forEach((b, i) => {
    assert.equal(b.position.x, HOOD_GATES[i][1]);
    assert.equal(b.position.z, HOOD_GATES[i][2]);
  });
  for (let i = 0; i < sports.boards.length; i++) for (let j = i + 1; j < sports.boards.length; j++) {
    const a = sports.boards[i], b = sports.boards[j];
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > (a.w + b.w) / 2, a.id + ' and ' + b.id + ' signs do not overlap');
  }
});

test('the signs of single games stand up only where somebody is, and the big sign there folds away', () => {
  const { sports, hoods } = build(), cam = { x: 0, y: 20, z: 38 };
  sports.update(cam, ['nets'], 1); hoods.update(cam, ['nets'], 1);
  for (const b of sports.boards) assert.equal(b.up, b.hood === 'nets' ? 1 : 0, b.id);
  for (const b of hoods.boards) assert.equal(b.visible, b.userData.id !== 'nets', b.name);
});

test('seen from the fountain, no big sign stands in front of another', () => {
  const seen = HOOD_GATES.map(([id, x, z]) => ({ id, at: x / (22 - z), half: HOOD_SIGN.w / 2 / (22 - z) })).sort((a, b) => a.at - b.at);
  seen.slice(1).forEach((s, i) => assert.ok(s.at - s.half > seen[i].at + seen[i].half, `${s.id} and ${seen[i].id}`));
});

test('no sign covers another, wherever the people have taken the camera', () => {
  const { sports } = build();
  for (let x = -18; x <= 18; x += 3) for (let z = 8; z <= 38; z += 5) for (const y of [7, 10, 14, 20]) {
    const camera = { x, y, z }; for (let i = 0; i < 12; i++) sports.update(camera);
    const p = sports.mesh.geometry.attributes.position, seen = sports.boards.map((b) => { // the four corners as directions from the camera
      const c = [0, 1, 2, 3].map((k) => { const d = -(p.getZ(b.n + k) - z); return { d, u: (p.getX(b.n + k) - x) / d, v: (p.getY(b.n + k) - y) / d }; });
      return { id: b.id, front: c.every((q) => q.d > 2), l: Math.min(...c.map((q) => q.u)), r: Math.max(...c.map((q) => q.u)), low: Math.max(c[0].v, c[1].v), top: Math.min(c[2].v, c[3].v) };
    }).filter((q) => q.front && Math.abs(q.l + q.r) / 2 < 1.1);
    for (const a of seen) for (const b of seen) if (a !== b && a.l < b.l) assert.ok(Math.min(a.r, b.r) - b.l < 0.004 || Math.min(a.top, b.top) - Math.max(a.low, b.low) < 0.004, `${a.id} and ${b.id} from ${x} ${y} ${z}`);
  }
});
