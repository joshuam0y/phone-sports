import test from 'node:test';
import assert from 'node:assert/strict';
import { askAndroid, isAndroid, linkFor, openSensors, otherBrowser } from '../js/sensors.js';

const CH = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
const SA = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36';
const DESK = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
const after = (ms, v) => new Promise((r) => setTimeout(r, ms, v));

test('a phone set to Desktop site is still a phone; a Linux computer is not', () => {
  assert.ok(isAndroid(CH) && isAndroid(SA) && isAndroid(DESK, 5, 412));
  assert.ok(!isAndroid(DESK, 0, 412) && !isAndroid(DESK, 10, 1080));
  assert.ok(!isAndroid('Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) Safari/604.1', 5, 390));
});

test('the other browser: Samsung sends to Chrome, Chrome on a Galaxy to Samsung, elsewhere nothing', () => {
  assert.equal(otherBrowser(SA, 'SM-F731U').name, 'Chrome');
  assert.equal(otherBrowser(CH, 'SM-F731U').name, 'Samsung Internet');
  assert.equal(otherBrowser(CH, 'Pixel 9'), null);
  assert.equal(linkFor('https://joshuamoy.com/pocketsports/phone.html?room=ABC123#x', otherBrowser(SA)),
    'intent://joshuamoy.com/pocketsports/phone.html?room=ABC123#Intent;scheme=https;package=com.android.chrome;end');
});

test('asking: yes, no, a no that still passes sensors on, and a question that never comes', async () => {
  const none = (ms) => after(ms, false), soon = () => after(5, true), t = { wait: 60, last: 10 };
  assert.equal(await askAndroid(null, none, t), 'granted');
  assert.equal(await askAndroid(async () => 'granted', none, t), 'granted');
  assert.equal(await askAndroid(async () => 'denied', none, t), 'denied');
  assert.equal(await askAndroid(async () => { throw new Error('closed'); }, none, t), 'denied');
  assert.equal(await askAndroid(() => { throw new Error('not allowed'); }, soon, t), 'granted');
  assert.equal(await askAndroid(() => new Promise(() => {}), soon, t), 'granted');
  assert.equal(await askAndroid(() => new Promise(() => {}), none, t), 'denied');
});

test('separate sensors give degrees and stop when refused', () => {
  const made = [];
  class S extends EventTarget { constructor() { super(); made.push(this); } start() { this.on = true; } stop() { this.on = false; } }
  const got = [];
  openSensors((s) => got.push(s), { Gyroscope: class extends S {}, Accelerometer: class extends S {} });
  const [pull, turn] = made;
  Object.assign(pull, { x: 0, y: 9.8, z: 0 }); Object.assign(turn, { x: Math.PI, y: 0, z: -Math.PI / 2, timestamp: 5 });
  turn.dispatchEvent(new Event('reading'));
  assert.deepEqual(got, [{ t: 5, rx: 180, ry: 0, rz: -90, gx: 0, gy: 9.8, gz: 0 }]);
  turn.dispatchEvent(new Event('error'));
  assert.ok(!pull.on && !turn.on);
  openSensors(() => {}, {})(); // a browser without them
});
