// The page stays the same way up as the phone while somebody swings or steers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boxIn, pointIn, swapped, turnOf } from '../js/upright.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('upright: how the browser turned the page', () => {
  assert.equal(turnOf({ wide: false, orientation: 90 }), 0); assert.equal(turnOf({ wide: true, orientation: 90 }), 90); assert.equal(turnOf({ wide: true, orientation: -90 }), -90);
  assert.equal(turnOf({ wide: true, angle: 270 }), -90); assert.equal(turnOf({ wide: true, angle: 90 }), 90); assert.equal(turnOf({ wide: true }), 90);
  assert.equal(turnOf({ wide: true, orientation: 0 }), 0, 'an opened folding phone, or a keyboard over half of the page');
});

test('upright: a finger and a box are where the page sees them', () => {
  // A glass of 800 x 400, turned with the top of the phone to the left: the top left corner of the page is at the bottom left of the glass.
  assert.deepEqual(pointIn(90, 0, 400, 800, 400), { x: 0, y: 0 }); assert.deepEqual(pointIn(90, 800, 0, 800, 400), { x: 400, y: 800 });
  assert.deepEqual(pointIn(-90, 800, 0, 800, 400), { x: 0, y: 0 }); assert.deepEqual(pointIn(-90, 0, 400, 800, 400), { x: 400, y: 800 });
  assert.deepEqual(pointIn(0, 3, 4, 800, 400), { x: 3, y: 4 });
  for (const turn of [90, -90]) {
    const box = { left: 100, top: 50, width: 200, height: 30 }, b = boxIn(turn, box, 800, 400), p = pointIn(turn, 150, 60, 800, 400);
    assert.deepEqual([b.width, b.height], [30, 200]); assert.ok(p.x > b.left && p.x < b.left + b.width && p.y > b.top && p.y < b.top + b.height, 'a finger in the box stays in the box');
  }
});

test('upright: a style sheet for the turned page', () => {
  const s = (css) => swapped(css, 'https://a.b/c/css/x.css');
  assert.equal(s('@media (orientation:landscape) and (max-height:560px) { a { width:12vw; height:calc(100dvh - 2svh); } }'), '@media (orientation:portrait) and (max-width:560px) { a { width:12vh; height:calc(100dvw - 2svw); } }');
  assert.equal(s('@media (min-aspect-ratio:13/10) { a { min-height:3px; } }'), '@media (max-aspect-ratio:10/13) { a { min-height:3px; } }');
  assert.equal(s('a { top:env(safe-area-inset-top); left:env(safe-area-inset-left,0px); }'), 'a { top:var(--edge-top); left:var(--edge-left); }');
  assert.equal(s('a { background:url("../assets/i.svg"); mask:url(#m); } b { background:url(data:x); }'), 'a { background:url("https://a.b/c/assets/i.svg"); mask:url(#m); } b { background:url(data:x); }');
  assert.equal(s('a { font-size:min(4cqw,3cqh,2svmin); }'), 'a { font-size:min(4cqw,3cqh,2svmin); }');
});

test('upright: every style sheet of the phone swaps, and back again is the same', () => {
  for (const [, file] of read('phone.html').matchAll(/href="(css\/[\w-]+\.css)/g)) {
    if (file === 'css/upright.css') continue;
    const css = read(file), once = swapped(css, 'https://a.b/css/x.css');
    assert.doesNotMatch(once, /env\(safe/, file); assert.doesNotMatch(css, /@media[^{]*(width|height|aspect-ratio)\s*[<>=]/, `${file}: write min-width or max-width, js/upright.js reads only those`);
    const plain = (x) => x.replace(/env\(\s*safe-area-inset-(\w+)[^)]*\)/g, 'var(--edge-$1)').replace(/url\([^)]*\)/g, 'url()').replace(/orientation\s*:\s*/g, 'orientation:').replace(/aspect-ratio\s*:\s*(?=\d+\/)/g, 'aspect-ratio:');
    assert.equal(plain(swapped(once, 'https://a.b/css/x.css')), plain(css), file);
  }
});

test('upright: nothing on the phone asks the glass where a finger is', () => {
  for (const file of ['phone.js', 'phone-run.js', 'phone-slide.js', 'phone-kart.js', 'try-sheet.js']) {
    assert.doesNotMatch(read(`js/${file}`), /\.client[XY]|innerWidth|getBoundingClientRect/, `${file}: use pagePoint, pageBox and pageSize`);
  }
});

test('home screen: the phone page can be opened without the browser around it', () => {
  const html = read('phone.html'), app = JSON.parse(read('phone.webmanifest'));
  assert.match(html, /rel="manifest" href="phone\.webmanifest"/); assert.match(html, /apple-mobile-web-app-capable/); assert.equal(app.start_url, 'phone.html'); assert.equal(app.display, 'standalone');
  for (const icon of app.icons) { const png = readFileSync(new URL(`../${icon.src}`, import.meta.url)); assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icon.sizes); }
});
