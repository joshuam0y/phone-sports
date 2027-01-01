// Does everything on the phone fit, in every game, on every phone, upright and sideways?
//   node tools/phone-fit.mjs [--all] [--keep DIR] [--check DIR] [game ...]      needs Chrome and puppeteer-core
// Part 1 plays each game with two phones and keeps a copy of every screen a phone shows. Part 2 opens each copy in every size of SIZES and looks for
// words or buttons that are off the glass, cut off, wider than their button, or under something else. --all: every mode, not only the first of each game.
// --keep: write the copies to a folder. --check: only part 2, with copies from before. --play: only part 1. --shots DIR: a picture of everything it finds.
import http from 'node:http';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { CATALOG } from '../js/catalog.js';
const puppeteer = (await import(pathToFileURL(createRequire(process.env.PUPPETEER ? join(process.env.PUPPETEER, 'x.js') : import.meta.url).resolve('puppeteer-core')).href)).default; // PUPPETEER: a folder with node_modules in it, if this one has none

/** Movements of a phone: hold it still, back, and through. [turn x, y, z, pull x, y, z] */
const swing = (axis, fast) => Array.from({ length: 110 }, (_, i) => { const v = i < 40 ? 0 : i < 62 ? -fast * 0.25 * Math.sin((i - 40) / 22 * Math.PI) : i < 82 ? fast * Math.sin((i - 62) / 20 * Math.PI) : 0, row = [0, 0, 0, 0, -9, -3.5]; row[axis] = v; row[3] = v / 60; return row; });
const swings = { flat: swing(1, 700), over: swing(0, 600), round: swing(2, 650), up: swing(0, -600) };

/** What is left for the page inside the browser, from the smallest phone to the largest. The last number: how far the notch comes in at both ends. */
export const SIZES = [[320, 480], [360, 560], [360, 640], [375, 548], [375, 667], [390, 664], [393, 740], [412, 780], [430, 745], [430, 932], // upright
  [300, 568], [300, 640], [310, 740], [331, 667], [345, 852], // turned back while the phone is sideways (js/upright.js)
  [568, 300], [640, 300], [667, 331], [667, 375], [740, 310], [750, 320, 50], [844, 340, 47], [844, 390, 47], [852, 345, 59], [932, 380, 59]]; // sideways
const args = process.argv.slice(2), opt = (name) => { const i = args.indexOf(name); return i < 0 ? null : args.splice(i, 2)[1]; }, flag = (name) => { const i = args.indexOf(name); return i >= 0 && Boolean(args.splice(i, 1)); };
const keep = opt('--keep'), from = opt('--check'), shots = opt('--shots'), only = flag('--play'), all = flag('--all'), games = args.length ? args : ['menus', ...CATALOG.map((s) => s.id)];
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png' };
const copies = new Map(); // key: {game, html}
const server = http.createServer((q, r) => {
  const path = decodeURIComponent(q.url.split('?')[0]), copy = path.startsWith('/copy-') && copies.get(path.slice(6)); if (copy) { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(copy.html); }
  let f = join(process.cwd(), normalize(path)); if (f.endsWith('/')) f += 'index.html'; if (!existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' }); r.end(readFileSync(f));
}); await new Promise((r) => server.listen(0, '127.0.0.1', r)); const BASE = `http://127.0.0.1:${server.address().port}/`;
const chrome = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });

/** Runs in every page: all clocks go faster, so that a whole game takes seconds. */
const faster = (k) => {
  const now = performance.now.bind(performance), date = Date.now, zero = now(), day = date(), raf = window.requestAnimationFrame.bind(window), st = window.setTimeout.bind(window), si = window.setInterval.bind(window);
  performance.now = () => zero + (now() - zero) * k; Date.now = () => Math.round(day + (date() - day) * k); window.requestAnimationFrame = (f) => raf(() => f(performance.now())); window.setTimeout = (f, ms = 0, ...a) => st(f, ms / k, ...a); window.setInterval = (f, ms = 0, ...a) => si(f, Math.max(4, ms / k), ...a); window.__slow = { st, si };
};
/** On a phone: name, movement, and a copy of every screen that looks different from those before. */
const asPhone = (name) => {
  if (location.protocol === 'about:') return; localStorage.setItem('phone-golf-name', name); localStorage.setItem('phone-golf-avatar', JSON.stringify({ skin: '#e0a878' })); DeviceMotionEvent.requestPermission = async () => 'granted';
  window.__q = []; window.__idle = [0, 0, 0, 0, -9, -3.5]; window.__slow.si(() => { const v = window.__q.shift() ?? window.__idle; dispatchEvent(new DeviceMotionEvent('devicemotion', { rotationRate: { alpha: v[0], beta: v[1], gamma: v[2] }, accelerationIncludingGravity: { x: v[3], y: v[4], z: v[5] }, acceleration: { x: 0, y: 0, z: 0 }, interval: 1 / 60 })); }, 1000 / 60);
  const seen = new Set(), copies = []; window.__copies = () => copies.splice(0);
  const look = () => {
    if (!document.body) return; const parts = [];
    for (const e of document.body.querySelectorAll('*')) { if (/^(SCRIPT|STYLE|PATH|G|CIRCLE|RECT)$/i.test(e.tagName) || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue; const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data.trim()).join(' ').trim(); if (own || e.tagName === 'BUTTON') parts.push(`${e.id || e.className?.baseVal || e.className || e.tagName}:${own.replace(/\d+/g, '0').slice(0, 60)}`); }
    const key = parts.join('|'); if (!key || seen.has(key)) return; seen.add(key);
    const box = document.documentElement.cloneNode(true); box.querySelectorAll('script,noscript,video,audio').forEach((e) => e.remove()); copies.push(`<!DOCTYPE html>${box.outerHTML}`);
  };
  window.__slow.si(look, 70);
};
/** On a phone, a few times a second: what somebody might press now. */
const press = (n) => {
  const shown = (q) => [...document.querySelectorAll(q)].filter((b) => b.checkVisibility() && !b.disabled), one = (l) => l[Math.floor(Math.random() * l.length)], act = (b, id = 9) => { if (!b) return; b.setPointerCapture = () => {}; const r = b.getBoundingClientRect(), at = { pointerId: id, bubbles: true, cancelable: true, clientX: r.x + r.width * Math.random(), clientY: r.y + r.height * Math.random() }; b.dispatchEvent(new PointerEvent('pointerdown', at)); b.dispatchEvent(new PointerEvent('pointermove', { ...at, clientX: at.clientX + 40 })); window.__slow.st(() => { b.dispatchEvent(new PointerEvent('pointerup', at)); b.click(); }, 90 + Math.random() * 300); };
  if (n % 2) { const go = shown('#lineUp button')[0] ?? shown('#tryIt button').find((b) => /Skip|Next|Go/.test(b.textContent)) ?? shown('#lesson:not([hidden]) #lessonDone, #kartWaysNext, #kartTracksNext, #garageDone')[0] ?? one(shown('#voteCards button')); if (go) return go.click(); }
  const pad = shown('#arcade button, #arcade [role=button], #arcade [role=application], #kartPad [data-id], #clubs button, #tryMovePad').filter((b) => !/pause|menu|leave|quit|settings|end game|restart/i.test(b.textContent + b.id)); act(one(pad));
};
/** Everything that broke while playing: words of the error, and where. */
const broken = new Map(); const broke = (what, where) => { if (!broken.has(what)) { broken.set(what, new Set()); process.exitCode = 1; } broken.get(what).add(where); };
const open = async (setup, ...a) => { const p = await (await chrome.createBrowserContext()).newPage(); p.setDefaultTimeout(40000); p.game = 'joining'; p.on('pageerror', (e) => broke(`${e.message} ${/[\w-]+\.js[^\s)]*/.exec(e.stack ?? '')?.[0].replace(/\?v=[\d.]+/, '') ?? ''}`, p.game)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|WebSocket/.test(m.text())) broke(`said: ${m.text().slice(0, 160)}`, p.game); }); await p.evaluateOnNewDocument(faster, 3); if (setup) await p.evaluateOnNewDocument(setup, ...a); return p; };
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) Safari/604.1', tap = (p, q) => p.evaluate((q) => document.querySelector(q)?.click(), q);
let count = 0; const take = async (game, p) => { for (const html of await p.evaluate(() => window.__copies())) copies.set(`${game}-${String(count++).padStart(4, '0')}`, { game, html }); };
async function room(people) {
  const s = await open(); await s.setViewport({ width: 480, height: 270 }); await s.goto(BASE); await s.waitForSelector('#qr svg'); const url = await s.$eval('#joinLink', (a) => a.href), phones = [];
  for (let i = 0; i < people; i++) { const p = await open(asPhone, ['Maximilian Joe', 'Wilhelmina Mo'][i]); await p.setUserAgent(UA); await p.setViewport({ width: 390, height: 664, isMobile: true, hasTouch: true }); await p.goto(url); await p.waitForSelector('#home:not([hidden])'); await wait(200); await tap(p, '#join'); await p.waitForFunction(() => document.querySelector('#play')?.checkVisibility()); phones.push(p); }
  return { s, phones, close: () => Promise.all([s, ...phones].map((p) => p.browserContext().close())) };
}
async function play(id, mode, people, seconds) {
  const { s, phones, close } = await room(people), names = Object.keys(swings), title = `${id} ${mode ?? ''} with ${people}`; for (const p of [s, ...phones]) p.game = title;
  try {
    await wait(500); await s.evaluate((a, b) => window.__screenTest.pick(a, b), id, people > 1 ? undefined : mode); await wait(400); await tap(phones[0], '#start'); let over = 0;
    const first = Date.now(); for (let n = 0, t0 = first; Date.now() - t0 < seconds * 1000 && over < 12; n++) {
      if (id !== 'golf' && n % 5 === 4 && Date.now() - first < 60000 && await s.evaluate(() => !window.__screenTest.debug()?.phase || /grid|garage/.test(window.__screenTest.debug().phase))) t0 = Date.now(); // the time counts from when it begins
      await Promise.all(phones.map(async (p, i) => { await p.evaluate(press, n + i); if (n % 7 === 3) await p.evaluate((l) => { window.__q = l.slice(); }, swings[names[Math.floor(n / 7 + i) % names.length]]); }));
      if (id === 'golf' ? await s.evaluate(() => window.__screenTest.golf()?.phase === 'gameOver') : await s.evaluate(() => window.__screenTest.debug()?.phase === 'over')) over++;
      if (n % 24 === 23 && id !== 'golf' && await s.evaluate(() => !window.__screenTest.active)) await tap(phones[0], '#start'); // the first press came too early
      if (n === 90) await tap(phones[0], '#endGame, .ac-menu, #arcade [data-act=menu]'); if (n === 92) await tap(phones[0], '#endNo'); await wait(180);
    }
    const state = over ? 'to the end' : await s.evaluate((golf) => (golf ? window.__screenTest.golf() : window.__screenTest.debug())?.phase ?? 'not begun', id === 'golf'); if (state === 'not begun') broke('the game never began', title); console.log(`${title}: ${state}`);
  } finally { for (const p of phones) await take(id, p); await close(); }
}
async function menus() { // everything that opens from the park and while joining
  const { s, phones, close } = await room(2), [p] = phones, go = async (...list) => { for (const q of list) { await tap(p, q); await wait(260); } };
  await wait(1500); await go('#openPeople', '#closePeople', '#openChat', '#closeChat', '#openVoice', '#rename', '#nameSheet button', '#endGame', '#endNo', '#howTo'); for (let i = 0; i < 5; i++) await go('#lessonDone');
  await go('#sportCard'); for (const c of CATALOG) { await go(`#pickTiles [data-sport="${c.id}"]`); await tap(p, '#pickBack'); await wait(200); if (!await p.evaluate(() => document.querySelector('#sports')?.checkVisibility())) await go('#sportCard'); } for (let i = 0; i < 4; i++) await go('#pickBack');
  await go('#tourButton'); await go('#tourSheet button'); await p.evaluate(() => document.querySelector('#tourSheet') && (document.querySelector('#tourSheet').hidden = true));
  await go('#openSettings'); for (const t of ['swing', 'game', 'me', 'room']) await go(`#setTabs [data-tab="${t}"]`); const tabs = await p.$$eval('#setTabs button', (l) => l.length); for (let i = 1; i <= tabs; i++) await go(`#setTabs button:nth-child(${i})`); await go('#closeSettings');
  await go('#editCharacter'); const n = await p.$$eval('#tabs button', (l) => l.length); for (let i = 1; i <= n; i++) await go(`#tabs button:nth-child(${i})`); await go('#makerDone');
  for (const id of ['sorry', 'tooOld', 'home', 'menu', 'problem', 'settings']) { await p.evaluate((id) => { const e = document.getElementById(id); if (e) { e.dataset.was = e.hidden; e.hidden = false; } }, id); await wait(250); await p.evaluate((id) => { const e = document.getElementById(id); if (e) e.hidden = e.dataset.was === 'true'; }, id); }
  await take('menus', p); await take('menus', phones[1]); await close(); void s;
}

/** What golf says in its big field comes and goes in a moment, so all of it is put into one of the copies. */
const SAYS = [['idle', 'Hold still', 'Grip here and point the top of the phone at the ball. Practice is on, so swings don’t count.'], ['ready', 'READY', 'Practice: this won’t count'], ['swing', 'Swing!', ''], ['hit', 'Great shot!', 'Watch the big screen. That one didn’t count.'], ['idle', 'Swing again', 'That one didn’t reach the big screen.'], ['idle', 'Stand back', 'Wilhelmina Mo is swinging. Walk around while you wait!'], ['idle', 'Watch it fly', 'Look at the big screen.'], ['idle', 'Good game', 'Look at the big screen.']];
function golfSays() {
  const base = [...copies].filter(([, c]) => c.game === 'golf' && /id="status"[^>]*>(Hold still|Stand back|READY)</.test(c.html) && !/<body[^>]* data-voice/.test(c.html)).slice(-3); // with the clubs, with somebody else's turn
  base.forEach(([key, c], b) => SAYS.forEach(([look, status, hint], i) => copies.set(`${key}s${b}${i}`, { game: 'golf', html: c.html.replace(/data-look="[^"]*"/, `data-look="${look}"`).replace(/(id="status"[^>]*>)[^<]*/, `$1${status}`).replace(/(id="hint"[^>]*>)[^<]*/, `$1${hint}`) })));
}

/** In a copy: everything that does not fit. */
const measure = () => {
  const LINES = 'button,#tryMovePad,#bar > div,#board', W = innerWidth, H = innerHeight, out = [], seen = new Set(), name = (e) => e.id ? `#${e.id}` : `${e.closest('[id]') ? `#${e.closest('[id]').id} ` : ''}${e.tagName.toLowerCase()}${typeof e.className === 'string' && e.className ? `.${e.className.trim().split(/\s+/)[0]}` : ''}`;
  const tell = (what, e, extra = '') => { const k = `${what} ${name(e)}`; if (!seen.has(k)) { seen.add(k); out.push(`${k} "${(e.innerText || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40)}"${extra && ` ${extra}`}`); } };
  const scrolls = (e, axis) => { for (let p = e.parentElement; p; p = p.parentElement) { const c = getComputedStyle(p), o = axis === 'y' ? c.overflowY : c.overflowX; if (/auto|scroll/.test(o) && (axis === 'y' ? p.scrollHeight > p.clientHeight + 1 : p.scrollWidth > p.clientWidth + 1)) return p; if (c.position === 'fixed') return null; } return null; };
  const floats = (e) => e.closest('#heard, #joined, #voiceSaid, [aria-hidden=true], #toast, .toast, [role=status].float, .version'); // a message that floats by for a moment
  for (const e of document.body.querySelectorAll('*')) {
    if (e.closest('svg') || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || floats(e)) continue;
    const texts = [...e.childNodes].filter((n) => n.nodeType === 3 && n.data.trim()), button = e.matches('button,input,[role=button],[role=application]'); if (!texts.length && !button) continue;
    const box = e.getBoundingClientRect(); if (box.width < 2 || box.height < 2) continue; if (getComputedStyle(e).clipPath !== 'none' && box.width < 4) continue;
    const range = document.createRange(), rects = texts.flatMap((n) => { range.selectNodeContents(n); return [...range.getClientRects()]; }).filter((r) => r.width > 1); if (button) rects.push(box); if (!rects.length) continue;
    const r = { l: Math.min(...rects.map((q) => q.left)), r: Math.max(...rects.map((q) => q.right)), t: Math.min(...rects.map((q) => q.top)), b: Math.max(...rects.map((q) => q.bottom)) }, sx = scrolls(e, 'x'), sy = scrolls(e, 'y'), dots = getComputedStyle(e).textOverflow === 'ellipsis';
    if (!sx && !dots && (r.l < -1.5 || r.r > W + 1.5)) tell('off the side', e, `${Math.round(Math.max(-r.l, r.r - W))}px`);
    if (r.t < -1.5 || r.b > H + 1.5) { if (!sy) tell('off the top or bottom', e, `${Math.round(Math.max(-r.t, r.b - H))}px`); else if (sy.closest('#play') && !sy.closest('.sheet') && button) tell('only after scrolling', e, `${Math.round(r.b - H)}px`); }
    let hidden = false; for (let p = e; p && p !== document.body; p = p.parentElement) { const c = getComputedStyle(p), q = p.getBoundingClientRect(); if (dots && p === e) { if (e.scrollWidth > e.clientWidth + 2 && e.clientWidth < 40) tell('cut to nothing', e); continue; }
      const cx = c.overflowX !== 'visible' && !/auto|scroll/.test(c.overflowX), cy = c.overflowY !== 'visible' && !/auto|scroll/.test(c.overflowY), sX = /auto|scroll/.test(c.overflowX) && p.scrollWidth <= p.clientWidth + 1, sY = /auto|scroll/.test(c.overflowY) && p.scrollHeight <= p.clientHeight + 1;
      if (((cx || sX) && (r.l < q.left - 2 || r.r > q.right + 2)) || ((cy || sY) && (r.t < q.top - 4 || r.b > q.bottom + 4))) { tell('cut off', e, `by ${name(p)}`); hidden = true; break; }
      if (/auto|scroll/.test(c.overflowX + c.overflowY) && (r.b < q.top + 3 || r.t > q.bottom - 3 || r.r < q.left + 3 || r.l > q.right - 3)) hidden = true; // further down in a list
      if (/auto|scroll/.test(c.overflowY) && !p.closest('.sheet') && p.closest('#play') && button && r.b > q.bottom + 4 && p.scrollHeight > p.clientHeight + 4) { tell('only after scrolling', e, `in ${name(p)}`); hidden = true; } }
    const card = texts.length && e.closest('button,.card,#grip,#board,#turnLine,p,li'); if (card && !dots) { const q = card.getBoundingClientRect(); if (r.l < q.left - 3 || r.r > q.right + 3 || ((card.matches('button') || card.id === 'grip') && (r.t < q.top - 3 || r.b > q.bottom + 3))) tell('wider than its box', e, `in ${name(card)}`); }
    if (hidden) continue;
    const xs = [r.l + 3, (r.l + r.r) / 2, r.r - 3], ys = [r.t + (r.b - r.t) * 0.25, (r.t + r.b) / 2, r.b - (r.b - r.t) * 0.25];
    for (const [x, y] of [[xs[0], ys[1]], [xs[1], ys[0]], [xs[1], ys[1]], [xs[1], ys[2]], [xs[2], ys[1]]]) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue; if (sy) { const q = sy.getBoundingClientRect(); if (y < q.top || y > q.bottom) continue; }
      const top = document.elementsFromPoint(x, y).find((q) => !floats(q)); if (sy && top) { let bar = false; for (let q = top; q && q !== sy; q = q.parentElement) bar ||= getComputedStyle(q).position === 'sticky'; if (bar) continue; } // a bar that stays while the rest scrolls
      if (!top || top === e || e.contains(top) || top.contains(e) || (e.closest(LINES) && e.closest(LINES) === top.closest(LINES))) continue; const over = top.closest('svg') ?? top;
      let layer = over; while (layer.parentElement && layer.parentElement !== document.body && !layer.parentElement.contains(e)) layer = layer.parentElement; const q = layer.getBoundingClientRect(); if (q.width >= W * 0.95 && q.height >= H * 0.95) break; // a whole page over another
      if (over.closest('canvas,svg') && !over.textContent.trim() && getComputedStyle(over).pointerEvents === 'none') continue; tell('under something', e, `under ${name(over)}`); break;
    }
  }
  return out;
};
/** Two copies with the same things on them and words of about the same length look the same. */
const shape = () => [...document.body.querySelectorAll('*')].filter((e) => !e.closest('svg') && e.checkVisibility({ opacityProperty: true, visibilityProperty: true })).map((e) => { const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data.trim()).join(' ').trim(); return own || e.tagName === 'BUTTON' ? `${e.id || e.tagName}:${Math.ceil(own.length / 9)}` : ''; }).filter(Boolean).join('|') + [...document.querySelectorAll('[data-side],[data-look],[data-slope],[data-golf]')].map((e) => JSON.stringify({ ...e.dataset }).replace(/\d+|"tip":"[^"]*"/g, '')).join('');
const problems = new Map(), shapes = new Set(); let looked = 0, alike = 0;
async function check(list) {
  const p = await (await chrome.createBrowserContext()).newPage(); await p.setJavaScriptEnabled(true); const cdp = await p.createCDPSession();
  for (;;) {
    const key = list.shift(); if (!key) break; await p.goto(`${BASE}copy-${key}`, { waitUntil: 'load' });
    await p.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important;pointer-events:auto!important}' }); const kind = await p.evaluate(shape); if (shapes.has(kind)) { alike++; continue; } shapes.add(kind); await p.evaluate(() => document.fonts.ready);
    for (const [w, h, notch = 0] of SIZES) {
      await p.setViewport({ width: w, height: h, isMobile: true, hasTouch: true }); await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: notch, right: notch, bottom: notch ? 21 : 0, top: 0, leftMax: notch, rightMax: notch, bottomMax: notch ? 21 : 0, topMax: 0 } }).catch(() => {});
      looked++; await p.evaluate(() => { // what the page itself does when a phone is turned
        document.documentElement.style.setProperty('--seen', `${innerHeight}px`); for (const e of document.querySelectorAll('[data-side],[data-was-side]')) { e.dataset.wasSide ??= e.dataset.side; if (/left|right|flat/.test(e.dataset.wasSide)) e.dataset.side = innerWidth > innerHeight ? 'flat' : e.dataset.wasSide; } });
      const found = await p.evaluate(measure);
      for (const f of found) { const what = f.replace(/ "[\s\S]*$/, ''), e = problems.get(what) ?? { sizes: new Set(), games: new Set(), example: f, key, size: `${w}x${h}` }; if (!problems.has(what)) { problems.set(what, e); if (shots) await p.screenshot({ path: join(shots, `${String(problems.size).padStart(3, '0')}-${key}-${w}x${h}.png`) }); } e.sizes.add(`${w}x${h}`); e.games.add(copies.get(key).game); }
    }
  }
}
if (shots) mkdirSync(shots, { recursive: true });
if (from) for (const f of readdirSync(from).filter((f) => f.endsWith('.html') && (!args.length || games.includes(f.replace(/-\d+\.html$/, ''))))) copies.set(f.slice(0, -5), { game: f.replace(/-\d+\.html$/, ''), html: readFileSync(join(from, f), 'utf8') });
else {
  const jobs = games.flatMap((id) => { if (id === 'menus') return [() => menus()]; const list = CATALOG.find((s) => s.id === id).modes.map((m) => m.id); return (all ? list : list.slice(0, 1)).flatMap((m, i) => [() => play(id, m, 1, 30), ...(i ? [] : [() => play(id, m, 2, 30)])]); });
  await Promise.all(Array.from({ length: 2 }, async () => { for (;;) { const j = jobs.shift(); if (!j) return; await j().catch((e) => { console.log('could not play:', e.message.split('\n')[0]); process.exitCode = 1; }); } }));
  if (keep) { mkdirSync(keep, { recursive: true }); for (const [k, c] of copies) writeFileSync(join(keep, `${k}.html`), c.html); }
}
for (const [what, where] of broken) console.log(`BROKEN ${what}\n      ${[...where].slice(0, 6).join(', ')}`);
if (only) { console.log(`${copies.size} screens kept`); chrome.process().kill(); process.exit(process.exitCode ?? 0); }
golfSays(); const list = [...copies.keys()]; console.log(`${list.length} screens`); await Promise.all(Array.from({ length: 3 }, () => check(list)));
for (const [what, e] of [...problems].sort()) console.log(`${e.example}\n      ${e.sizes.size > 6 ? `${e.sizes.size} sizes, first ${e.size}` : [...e.sizes].join(' ')} | ${[...e.games].join(' ')} | ${e.key}`);
console.log(`${copies.size} screens, ${copies.size - alike} of them different, ${looked} looks, ${problems.size} problems`); server.close(); chrome.process().kill(); process.exit(problems.size ? 1 : process.exitCode ?? 0);
