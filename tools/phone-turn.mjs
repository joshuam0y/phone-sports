// Does the page stay the same way up when a phone is turned in the middle of a game, and do fingers still land where they should?
//   node tools/phone-turn.mjs [--shots DIR] [game ...]      needs Chrome and puppeteer-core, as tools/phone-fit.mjs
import http from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const puppeteer = (await import(pathToFileURL(createRequire(process.env.PUPPETEER ? join(process.env.PUPPETEER, 'x.js') : import.meta.url).resolve('puppeteer-core')).href)).default;
const args = process.argv.slice(2), at = args.indexOf('--shots'), shots = at < 0 ? null : args.splice(at, 2)[1];
/** Each game, and whether its page must stay. In karts the phone is held sideways, so its words lie on their side on a page that stays upright. */
const GAMES = { golf: true, bowling: true, tennis: true, airhockey: true, karts: true, tower: false }, games = args.length ? args : Object.keys(GAMES);
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => { let f = join(process.cwd(), normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith('/')) f += 'index.html'; if (!existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' }); r.end(readFileSync(f)); });
await new Promise((r) => server.listen(0, '127.0.0.1', r)); const BASE = `http://127.0.0.1:${server.address().port}/`;
const chrome = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) Safari/604.1';
let bad = 0; const check = (ok, what) => { if (!ok) { bad++; console.log(`  WRONG  ${what}`); } };
const asPhone = () => { localStorage.setItem('phone-golf-name', 'Ann'); localStorage.setItem('phone-golf-avatar', JSON.stringify({ skin: '#e0a878' })); DeviceMotionEvent.requestPermission = async () => 'granted'; window.__pull = [0, -9, -3.5]; window.__spin = []; setInterval(() => { const [x, y, z] = window.__pull, [alpha, beta, gamma] = window.__spin.shift() ?? [0, 0, 0]; dispatchEvent(new DeviceMotionEvent('devicemotion', { rotationRate: { alpha, beta, gamma }, accelerationIncludingGravity: { x, y, z }, interval: 16 })); }, 16); };
const open = async (setup) => { const p = await (await chrome.createBrowserContext()).newPage(); p.setDefaultTimeout(25000); p.on('pageerror', (e) => check(false, `error: ${e.message}`)); if (setup) await p.evaluateOnNewDocument(setup); return p; };
/** Whatever a move asks for: a press, a slide, a swing, a tilt of the wheel. */
const tryAll = (n) => {
  const pad = document.querySelector('#tryMovePad'), box = document.querySelector('#tryIt'); if (!box?.checkVisibility()) return;
  const r = pad.getBoundingClientRect(), to = (type, x) => pad.dispatchEvent(new PointerEvent(type, { pointerId: 7, bubbles: true, cancelable: true, clientX: r.x + r.width * x, clientY: r.y + r.height / 2 })), turn = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0]][n % 4];
  if (pad.checkVisibility()) { to('pointerdown', 0.1); for (let i = 1; i < 9; i++) to('pointermove', i % 2 ? 0.9 : 0.1); setTimeout(() => to('pointerup', 0.5), 900); }
  window.__spin = Array.from({ length: 50 }, (_, i) => turn.map((k) => k * (i < 20 ? -150 * Math.sin(i / 20 * Math.PI) : 800 * Math.sin((i - 20) / 30 * Math.PI))));
  if (/wheel|Tilt|sideways|Drift|Item|flip/i.test(box.innerText)) window.__pull = [[-9, 0, -3.5], [-6, -6, -3.5], [-6, 6, -3.5]][n % 3];
};
const tap = (p, q) => p.evaluate((q) => { const b = document.querySelector(q); if (b?.checkVisibility()) b.click(); }, q);

async function play(id) {
  console.log(id); const s = await open(); await s.setViewport({ width: 640, height: 360 }); await s.goto(BASE); await s.waitForSelector('#qr svg'); const url = await s.$eval('#joinLink', (a) => a.href);
  const p = await open(asPhone), cdp = await p.createCDPSession(); await p.setUserAgent(UA);
  const turn = async (angle) => { const [width, height] = angle ? [740, 331] : [390, 664]; await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true, screenOrientation: { angle: (angle + 360) % 360, type: angle === 90 ? 'landscapePrimary' : angle ? 'landscapeSecondary' : 'portraitPrimary' } }); await p.evaluate((a) => { window.__pull = a === 90 ? [-9, 0, -3.5] : a ? [9, 0, -3.5] : [0, -9, -3.5]; }, angle); await wait(1400); };
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true }); await turn(0); await p.goto(url); await p.waitForSelector('#home:not([hidden])'); await wait(300); await tap(p, '#join'); await p.waitForFunction(() => document.querySelector('#play')?.checkVisibility()); await wait(600);
  check(!await p.evaluate(() => document.documentElement.dataset.turned), 'upright pages are left alone');
  await turn(90); check(await p.evaluate(() => document.documentElement.dataset.turned) === '90', 'menus stay upright'); await turn(0);
  await s.evaluate((a) => window.__screenTest.pick(a), id); await wait(500); await tap(p, '#start');
  const begun = () => p.evaluate((id) => (id === 'karts' ? document.querySelector('#kartPad').checkVisibility() : id === 'golf' ? document.querySelector('#play').hasAttribute('data-golf') : document.querySelector('#play').hasAttribute('data-sport')) && !['#lesson', '#tryIt', '#lineUp', '#voteCards', '#kartGarage', '#kartTracks', '#kartWays', '#kartModes'].some((q) => document.querySelector(q)?.checkVisibility()), id);
  for (let i = 0; i < 150 && !(await begun()); i++) { for (const q of ['#kartWaysNext', '#kartTracksNext', '#garageDone', '#lineUp button', '#lessonDone', '#lessonGo', '#tryMoveNext', '#voteCards button']) await tap(p, q); if (i % 12 === 11) await tap(p, '#start'); if (i % 4 === 3) await p.evaluate(tryAll, i >> 2); await wait(300); }
  check(await begun(), 'the game began'); await wait(800); const shot = async (name) => { if (shots) await p.screenshot({ path: join(shots, `${id}-${name}.png`) }); }; await shot('upright');
  for (const angle of [0, 90, -90]) {
    await turn(angle); if (angle) await shot(angle); const now = await p.evaluate(() => ({ turned: document.documentElement.dataset.turned ?? '', side: document.querySelector('#kartPad')?.dataset.side, box: (({ left, top, width, height }) => ({ left, top, width, height }))(document.body.getBoundingClientRect()), w: innerWidth, h: innerHeight }));
    check(now.turned === (!angle || GAMES[id] === false ? '' : String(angle)), `turned ${angle}: the page is turned back by "${now.turned}"`);
    check(Math.abs(now.box.left) < 2 && Math.abs(now.box.top) < 2 && Math.abs(now.box.width - now.w) < 2 && Math.abs(now.box.height - now.h) < 2, `turned ${angle}: the page fills the glass ${JSON.stringify(now)}`);
    if (id === 'karts' && angle) check(now.side === (angle === 90 ? 'left' : 'right'), `turned ${angle}: the kart buttons lie ${now.side}`);
    if (id === 'airhockey') { // a finger near the top of the phone moves the paddle up
      const spot = angle === 90 ? [now.w * 0.35, now.h * 0.3] : angle ? [now.w * 0.65, now.h * 0.7] : [now.w * 0.7, now.h * 0.35]; // the same spot of the phone
      await p.touchscreen.touchStart(...spot); await p.touchscreen.touchMove(spot[0] + 1, spot[1]); await wait(100);
      // The paddle stays inside the rink, so it is compared with where the rink says it should be: along the rink, from the finger.
      const gap = await p.evaluate(([x, y], angle) => {
        const paddle = [...document.querySelectorAll('#slidePad *')].find((e) => e.style.left.endsWith('%') && e.style.top.endsWith('%')), r = paddle.parentElement.getBoundingClientRect(), half = paddle.offsetWidth / 2;
        const [u, v, w, h] = angle === 90 ? [r.bottom - y, x - r.left, r.height, r.width] : angle ? [y - r.top, r.right - x, r.height, r.width] : [x - r.left, y - r.top, r.width, r.height], share = (q, size) => 100 * Math.min(1, Math.max(0, (q - half) / (size - 2 * half)));
        return Math.hypot(share(u, w) - parseFloat(paddle.style.left), share(v, h) - parseFloat(paddle.style.top));
      }, spot, angle); await p.touchscreen.touchEnd();
      check(gap < 4, `turned ${angle}: the paddle is ${Math.round(gap)}% of the rink from the finger`);
    }
  }
  await turn(0); await shot('again'); check(!await p.evaluate(() => document.documentElement.dataset.turned || [...document.styleSheets].some((x) => x.ownerNode.tagName === 'LINK' && x.media.mediaText === 'not all')), 'upright again: as it was');
  await Promise.all([s, p].map((x) => x.browserContext().close()));
}
for (const id of games) { try { await play(id); } catch (err) { check(false, `${id}: ${err.message}`); } }
await chrome.close(); server.close(); console.log(bad ? `${bad} wrong` : 'All good'); process.exitCode = bad ? 1 : 0;
