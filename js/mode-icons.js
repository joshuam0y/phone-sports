// A drawing of its own for every way to play, map and choice (64 x 64, all our own). The catalog hangs them on its modes and choices; whoever has none shows the drawing of the sport.
const W = '#fffdf3', Y = '#ffd23f', P = '#ff86b4', T = '#22b8c4', D = '#2a1a5e', R = '#e8432e', G = '#3fc99a', L = '#a98bff', O = '#ff9f5a', B = '#5b8def', K = '#b9763f';
const o = (x, y, r, f, s = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"${s && ` stroke="${s}" stroke-width="3"`}/>`;
const q = (x, y, w, h, f, r = 2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"/>`;
const p = (d, f) => `<path d="${d}" fill="${f}"/>`;
const l = (d, s, w = 4) => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const n = (t, size = 30, y = 43, f = W, x = 32) => `<text x="${x}" y="${y}" font-size="${size}" font-weight="900" text-anchor="middle" fill="${f}">${t}</text>`;
const who = (x, y, f, k = 1) => o(x, y, 6.5 * k, '#ffd9b8') + p(`M${x - 9 * k} ${y + 25 * k}q0-17 ${9 * k}-17t${9 * k} 17z`, f); // somebody, seen from the front
const star = (x, y, k = 1, f = Y) => p(`M${x} ${y - 8 * k}l${2.4 * k} ${5.2 * k} ${5.6 * k} ${0.7 * k} -${4.1 * k} ${3.9 * k} ${1 * k} ${5.6 * k} -${4.9 * k} -${2.8 * k} -${4.9 * k} ${2.8 * k} ${1 * k} -${5.6 * k} -${4.1 * k} -${3.9 * k} ${5.6 * k} -${0.7 * k}z`, f);
const moon = (x, y) => p(`M${x} ${y}a9 9 0 1 0 8 12 8 8 0 0 1-8-12z`, W), sun = (x, y, r = 9) => o(x, y, r, Y);
const sea = (y, f = T) => p(`M2 ${y}q7.5-6 15 0t15 0 15 0 15 0V62H2z`, f) + l(`M4 ${y + 9}q7-5 14 0t14 0 14 0 14 0`, W, 2.5);
const palm = (x, y, h = 26) => l(`M${x} ${y}q-3-${h / 2} 2-${h}`, K, 5) + l(`M${x + 2} ${y - h}q-9-7-16 1M${x + 2} ${y - h}q9-7 16 1M${x + 2} ${y - h}q-8 1-10 9M${x + 2} ${y - h}q8 1 10 9`, G, 5);
const flag = (x, y, h, f = R) => l(`M${x} ${y}V${y - h}`, W, 4) + p(`M${x} ${y - h}l17 7-17 7z`, f);
const robot = (mouth, stars, f) => l('M32 14V7', W) + o(32, 6, 3.5, Y) + q(13, 14, 38, 30, f, 9) + o(24, 27, 4.5, W) + o(40, 27, 4.5, W) + l(mouth, W, 3.5) + Array.from({ length: stars }, (_, i) => star(32 + (i - (stars - 1) / 2) * 17, 54, 0.95)).join('');
const EASY = robot('M25 35q7 6 14 0', 1, G), NORMAL = robot('M25 37h14', 2, B), HARD = robot('M25 39q7-6 14 0', 3, R) + l('M19 20l8 3M45 20l-8 3', D, 3.5);
const versus = who(15, 20, R, 1.15) + who(49, 20, B, 1.15) + p('M35 12L25 34h7l-4 18 13-24h-7l5-16z', Y);
const doubles = who(11, 14, R, 0.8) + who(24, 26, R, 0.95) + who(53, 14, B, 0.8) + who(40, 26, B, 0.95) + l('M32 6v52', W, 3);
const together = who(18, 22, T, 1.15) + who(46, 22, P, 1.15) + p('M32 16q-9-13-14-4 0 7 14 15 14-8 14-15-5-9-14 4z', R);
const roof = q(6, 34, 20, 28, L) + q(38, 24, 20, 38, '#6a4fc4') + q(24, 42, 16, 20, P) + [[10, 40], [17, 40], [43, 31], [50, 31], [43, 41], [50, 41], [10, 49], [17, 49]].map(([x, y]) => q(x, y, 4, 5, Y, 1)).join('') + moon(20, 6);
const pool = palm(13, 40, 28) + sun(50, 12, 8) + q(6, 38, 52, 22, W, 11) + q(10, 42, 44, 14, T, 7) + o(38, 48, 6, P) + o(38, 48, 2.5, T);
const pier = moon(46, 5) + sea(46, '#3b6fd0') + q(4, 34, 40, 6, K) + l('M10 40v16M24 40v16M38 40v16', K, 4) + l('M34 34V20', W, 3) + o(34, 18, 4, Y);
const beach = sun(48, 14) + sea(34) + p('M2 50q30-12 60 0v12H2z', '#ffe0a8') + palm(16, 52, 32);
const runner = (x, y, f, k = 1) => o(x + 4 * k, y, 5.5 * k, '#ffd9b8') + l(`M${x + 2 * k} ${y + 8 * k}L${x - 3 * k} ${y + 20 * k}`, f, 8 * k) + l(`M${x - 3 * k} ${y + 21 * k}l${8 * k} ${6 * k} -${2 * k} ${9 * k}M${x - 4 * k} ${y + 21 * k}l-${5 * k} ${8 * k} -${8 * k} ${1 * k}M${x + 1 * k} ${y + 10 * k}l${9 * k} ${5 * k} ${5 * k}-${5 * k}M${x} ${y + 9 * k}l-${9 * k} ${3 * k} -${2 * k} ${7 * k}`, W, 4 * k);
const coin = (x, y, r) => o(x, y, r, Y, '#c98a12') + l(`M${x} ${y - r * 0.4}v${r * 0.8}`, '#c98a12', 3);
const pumpkin = (x, y, f, k = 1) => p(`M${x} ${y - 12 * k}q15-6 17 8t-17 18q-19-4-17-18t17-8z`, f) + l(`M${x} ${y - 12 * k}q0-6 5-8`, G, 4);
const target = (x, y, r) => o(x, y, r, W) + o(x, y, r * 0.75, R) + o(x, y, r * 0.5, W) + o(x, y, r * 0.24, R);
const sword = (d, f = W) => l(d, f, 5), duck = (x, y, f = Y) => p(`M${x - 13} ${y}q2 14 15 14t15-13q-6 3-10-1 5-3 4-9a7 7 0 0 0-14 0q0 7-10 9z`, f) + p(`M${x + 11} ${y - 10}l8 3-8 3z`, O) + o(x + 5, y - 9, 1.6, D);
const pin = (x, y, k = 1) => p(`M${x - 5 * k} ${y}q-4-${12 * k} 2-${20 * k} -3-${8 * k} 3-${9 * k} 6 1 3 ${9 * k} 6 ${8 * k} 2 ${20 * k}z`, W) + l(`M${x - 2 * k} ${y - 19 * k}h${4 * k}`, R, 2.5);
const ball = (x, y, r, f = O) => o(x, y, r, f) + l(`M${x - r} ${y}h${2 * r}M${x} ${y - r}v${2 * r}`, D, 2);
const hoop = (x, y) => q(x - 14, y - 16, 28, 20, W, 3) + `<rect x="${x - 6}" y="${y - 9}" width="12" height="9" fill="none" stroke="${R}" stroke-width="2.5"/>` + l(`M${x - 8} ${y + 6}h16`, R, 4) + l(`M${x - 7} ${y + 8}l3 9h8l3-9`, W, 2.5);
const ring = (x, y, f = P) => `<ellipse cx="${x}" cy="${y}" rx="10" ry="14" fill="none" stroke="${f}" stroke-width="5"/>`;
const clockFace = (t) => o(32, 34, 25, W) + q(28, 2, 8, 8, Y) + n(t, t.length > 1 ? 22 : 30, 44, D);
const lane = p('M18 62L27 6h10l9 56z', K), hill = (f) => p(`M2 60Q18 34 34 48t28-8v22H2z`, f);
const card = (t, f = W) => q(10, 6, 44, 52, f, 8) + n(t, t.length > 2 ? 26 : 34, 43, D);

export const MODE_ICONS = {
  // everybody against the computer, or each other
  '*/easy': EASY, '*/normal': NORMAL, '*/hard': HARD, '*/versus': versus, '*/doubles': doubles,
  'party/all': q(4, 4, 26, 26, T, 6) + q(34, 4, 26, 26, P, 6) + q(4, 34, 26, 26, L, 6) + q(34, 34, 26, 26, R, 6) + q(9, 18, 7, 6, W) + q(18, 12, 7, 6, W) + coin(47, 17, 8) + runner(16, 40, Y, 0.45) + o(47, 48, 7, O) + p('M47 43q-4-6 1-10 1 4 5 5 0 4-6 5z', Y),
  'party/tiles': who(18, 6, P, 1.1) + p('M4 34h26l-5 8H9z', G) + p('M9 42h16v5H9z', '#1f8f6a') + `<g transform="rotate(24 48 47)">${p('M34 44h26l-5 8H39z', R) + q(39, 52, 16, 4, '#9c2416')}</g>` + l('M40 22v9M49 17v10M58 22v9', W, 3.5),
  'party/coins': who(32, 24, T, 1.35) + coin(11, 17, 8) + coin(53, 17, 8) + coin(32, 9, 7) + l('M22 44L14 32M42 44l8-12', '#ffd9b8', 5),
  'party/tag': runner(18, 14, R) + runner(47, 14, T) + l('M27 27h8', Y, 5) + p('M33 20l9 7-9 7z', Y) + l('M3 24h6M2 34h6', W, 3),
  'party/potato': o(34, 38, 21, R) + o(26, 30, 5, '#ff9a8a') + l('M46 21q4-9 11-7', W, 4) + p('M57 4q-6 6-2 10-6-1-6 5 0 6 8 6t8-7q0-4-3-6-2-4-5-8z', Y) + p('M57 13q-4 4 0 8 4-4 0-8z', R) + p('M22 41q12 11 24 0-3 12-12 12t-12-12z', W),
  // golf
  'golf/pin': target(30, 44, 17) + flag(30, 44, 38), 'golf/drive': o(48, 16, 8, W) + l('M6 56Q14 26 38 18', Y, 5) + l('M4 40h10M10 30h12M22 50h10', W, 3), 'golf/mini': q(6, 34, 52, 24, G, 6) + p('M32 6l14 12H18z', R) + q(22, 18, 20, 26, W) + p('M27 44V34q5-6 10 0v10z', D) + l('M20 8l24 22M44 8L20 30', Y, 3.5) + o(32, 52, 4, W),
  'golf/lake': hill(G) + `<ellipse cx="36" cy="54" rx="22" ry="8" fill="${T}"/>` + flag(16, 44, 34), 'golf/adventure': p('M2 60l18-34 12 16 10-14 20 32z', G) + l('M8 58q14-10 22-4t26-4', Y, 4) + flag(42, 28, 24), 'golf/canyon': p('M2 60V28h16v12h8V22h18v16h6V30h12v30z', '#d2603a') + l('M2 40h16M26 34h18M50 42h12', O, 3) + sun(16, 12, 7),
  'golf/snow': p('M2 60l22-46 14 22 6-8 18 32z', '#9fd4f5') + p('M24 14l-9 19 7-3 5 5 4-6 6 3z', W) + flag(50, 44, 26), 'golf/night': hill('#6a4fc4') + flag(36, 48, 36, P) + moon(12, 6) + star(54, 12, 0.6), 'golf/keys': l('M34 60V36q0-8-9-8-8 0-8-8t10-8', P, 6) + o(28, 12, 5, P) + p('M31 12l8 4-9 3z', D) + `<ellipse cx="38" cy="36" rx="13" ry="9" fill="${P}"/>` + l('M40 44v16', P, 4) + sea(56),
  'golf/ocean': sea(42) + sun(14, 14) + p('M28 44q16-12 34 0z', '#ffe0a8') + flag(44, 40, 32), 'golf/one': flag(20, 56, 48) + n('1', 36, 54, W, 46), 'golf/any': n('?', 46, 50, Y, 40) + flag(14, 56, 46),
  // ball games
  'baseball/derby': l('M10 56L36 30', K, 8) + o(50, 14, 9, W) + l('M46 8q5 6 2 13', R, 2.5) + star(20, 16) + star(50, 46, 0.8), 'baseball/inning': p('M32 8l24 24-24 24L8 32z', '#d59a62') + [[32, 8], [56, 32], [32, 56], [8, 32]].map(([x, y]) => q(x - 5, y - 5, 10, 10, W)).join('') + n('1', 26, 41), 'baseball/game': p('M32 8l24 24-24 24L8 32z', '#d59a62') + [[32, 8], [56, 32], [32, 56], [8, 32]].map(([x, y]) => q(x - 5, y - 5, 10, 10, W)).join('') + p('M36 18L22 36h9l-3 12 14-18h-9z', Y), 'baseball/long': q(4, 14, 56, 36, '#1f6a5a', 5) + [0, 1, 2, 3, 4].map((i) => q(8 + i * 10, 20, 8, 10, W, 1) + q(8 + i * 10, 34, 8, 10, Y, 1)).join(''),
  'bowling/full': lane + [[32, 24], [22, 20], [42, 20]].map(([x, y]) => pin(x, y, 0.7)).join('') + o(32, 48, 10, L) + n('10', 20, 60, Y, 54), 'bowling/quick': lane + pin(32, 28, 0.8) + o(32, 48, 10, T) + n('5', 26, 60, Y, 55), 'bowling/short': pin(22, 50, 1.2) + pin(44, 50, 1.2) + o(33, 48, 9, P),
  'basketball/racks': hoop(32, 20) + q(8, 50, 48, 6, K) + [14, 26, 38].map((x) => ball(x, 46, 6)).join('') + ball(50, 46, 6, Y), 'basketball/one': who(14, 24, R) + who(50, 24, B) + hoop(32, 18) + ball(32, 50, 7), 'basketball/two': who(8, 28, R, 0.85) + who(20, 34, R, 0.85) + who(44, 34, B, 0.85) + who(56, 28, B, 0.85) + hoop(32, 18), 'basketball/mates': who(20, 32, T) + who(44, 32, T) + hoop(32, 18) + p('M32 40q-6-8-9-2 0 5 9 9 9-4 9-9-3-6-9 2z', R),
  'volleyball/easy': EASY, 'volleyball/normal': NORMAL, 'volleyball/hard': HARD,
  // aiming and fighting
  'darts/party': o(20, 20, 13, R) + o(42, 16, 11, T) + p('M20 33l-3 5h6zM42 27l-3 5h6z', W) + l('M20 38q3 8-2 18M42 32q-3 10 2 20', W, 2) + l('M58 58L46 40', Y, 5), 'darts/high': target(26, 36, 22) + l('M60 6L30 34', Y, 5) + star(52, 50), 'darts/301': card('301', Y),
  'boxing/computer': robot('M25 37h14', 0, B) + o(12, 52, 9, R) + o(52, 52, 9, R), 'boxing/versus': versus,
  'karate/belts': l('M6 26q26 10 52 0', Y, 10) + p('M26 24h12v12H26z', O) + l('M28 34L18 56M36 34l10 22', Y, 9), 'karate/last': who(32, 10, W, 1.4) + l('M22 38h20', D, 5) + l('M4 58h12M48 58h12', L, 7) + [14, 32, 50].map((x) => p(`M${x} 54q-5-6-7-1 0 4 7 8 7-4 7-8-2-5-7 1z`, R)).join(''),
  'sword/duel': sea(48) + q(8, 38, 48, 7, K) + who(18, 12, R) + who(46, 12, B) + sword('M26 26l10-10M38 26L28 16'), 'sword/fight': sword('M12 52L48 10') + sword('M52 52L16 10', Y) + l('M10 42l12 10M54 42L42 52', K, 5), 'sword/crowd': [10, 24, 40, 54].map((x) => who(x, 10, L, 0.75)).join('') + who(32, 30, R, 1.25) + sword('M44 44L56 26', Y), 'sword/slice': pumpkin(32, 34, O, 1.2) + l('M4 52L60 12', W, 5) + l('M14 54l-6 6M56 22l6-4', Y, 4), 'sword/melee': [[32, 6, R], [10, 28, T], [54, 28, B], [32, 34, P]].map(([x, y, f]) => who(x, y, f, 0.85)).join('') + star(32, 30, 0.6),
  'archery/six': target(34, 32, 24) + l('M2 40L32 32', K, 4), 'archery/three': target(14, 40, 12) + target(50, 40, 12) + target(32, 18, 14),
  'hunting/points': target(32, 32, 25) + l('M32 2v14M32 48v14M2 32h14M48 32h14', D, 4), 'hunting/team': p('M12 60q0-26 14-28-2-22 8-22t9 14q16 6 15 36z', W) + p('M22 14l-12 5 13 4z', O) + p('M28 10V1l5 5 4-6 3 6 5-4-2 9z', Y) + o(32, 17, 2, D), 'hunting/sides': q(4, 8, 26, 48, R, 6) + q(34, 8, 26, 48, B, 6) + target(17, 32, 9) + target(47, 32, 9), 'hunting/hearts': [[32, 14], [16, 36], [48, 36]].map(([x, y]) => p(`M${x} ${y}q-10-12-14-3 0 8 14 16 14-8 14-16-4-9-14 3z`, R)).join(''), 'hunting/draw': duck(28, 34) + p('M50 4L38 28h9l-5 20 17-28h-9l5-16z', Y),
  // places to run and ride
  'snow/pine': p('M2 60L26 12l12 20 7-9 17 37z', W) + p('M26 12l-9 17 7 5 5-6 6 4 3 0z', '#9fd4f5') + p('M50 26l8 14h-4l7 12H39l7-12h-4z', G) + sun(52, 12, 7), 'snow/neon': p('M2 60L26 14l12 20 7-9 17 35z', '#6a4fc4') + p('M26 14l-9 17 7 5 5-6 6 4 3 0z', '#8ffbf3') + l('M8 54q18 6 44-6', '#ff5aa5', 5) + moon(50, 4), 'wake/wake': sun(48, 14) + sea(42) + p('M8 40Q28 14 56 30l-2 6Q30 22 13 45z', P) + l('M30 27L4 8', W, 2.5),
  'dash/pier': pier.replace(W, Y) + coin(16, 24, 7), 'dash/roofs': roof + coin(32, 32, 7), 'race/pier': sun(44, 16, 11) + sea(48) + q(2, 38, 60, 6, K) + flag(46, 38, 26) + runner(18, 10, R, 0.75), 'race/night': moon(10, 4) + sea(48, '#3b6fd0') + q(2, 38, 60, 6, L) + flag(46, 38, 26, P) + runner(24, 10, T, 0.75),
  'frisbee/rings': ring(14, 22) + ring(34, 32, Y) + ring(52, 20, T) + `<ellipse cx="32" cy="55" rx="14" ry="5" fill="${R}"/>`, 'frisbee/course': l('M40 60V10', W, 4) + l('M28 14h24M30 14l6 18M50 14l-6 18M40 14v18', W, 2.5) + p('M26 34h28l-4 12H30z', Y) + `<ellipse cx="14" cy="26" rx="11" ry="5" fill="${R}" transform="rotate(-14 14 26)"/>`,
  // track and field
  'track/meet': o(32, 40, 20, Y) + l('M18 4l10 18M46 4L36 22', R, 8) + n('1', 26, 50, D), 'track/hept': o(32, 40, 20, L) + l('M18 4l10 18M46 4L36 22', B, 8) + n('7', 26, 50), 'track/100': runner(34, 6, R, 0.9) + n('100', 22, 60, Y), 'track/200': runner(34, 6, T, 0.9) + n('200', 22, 60, Y), 'track/400': runner(34, 6, L, 0.9) + n('400', 22, 60, Y),
  'track/relay': l('M8 40L56 22', Y, 9) + l('M20 35l5-2M40 28l5-2', R, 9) + o(12, 52, 8, '#ffd9b8') + o(52, 10, 8, '#ffd9b8'), 'track/hurdles': runner(32, 4, R, 0.85) + l('M12 60V42h40v18', W, 4) + q(10, 38, 44, 7, R), 'track/javelin': l('M6 50L58 10', W, 4) + p('M58 10l-10 2 6 7z', Y) + l('M26 32l8-6', R, 7), 'track/discus': `<ellipse cx="36" cy="28" rx="22" ry="12" fill="${Y}" transform="rotate(-18 36 28)"/><ellipse cx="36" cy="28" rx="9" ry="4.5" fill="#c98a12" transform="rotate(-18 36 28)"/>` + l('M4 54q10 0 16-8M14 60q12-2 18-10', W, 3.5), 'track/shot': o(42, 20, 13, '#8b93a8') + o(37, 15, 4, W) + l('M6 58q8-26 24-34', Y, 4), 'track/long': p('M2 48h60v12H2z', '#ffe0a8') + runner(34, 6, P, 0.9) + l('M6 42q12-18 24-14', Y, 3), 'track/high': l('M8 60V20M56 60V20', W, 4) + l('M8 28h48', R, 5) + q(14, 48, 36, 12, B, 4) + o(24, 14, 5.5, '#ffd9b8') + l('M29 16q9 0 14 8', P, 7),
  // lists of choices: list/choice
  'court/home': sun(46, 14) + p('M2 34h60v26H2z', '#1f7f96') + l('M8 40h48v16H8zM32 40v16', W, 3), 'court/roof': roof, 'court/pool': pool, 'court/pier': pier, 'court/moon': moon(44, 5) + sea(36, '#3b6fd0') + p('M2 52q30-10 60 0v10H2z', '#c9b2e8') + palm(16, 54, 32), 'court/beach': beach, 'court/sunset': o(32, 34, 20, O) + q(4, 34, 56, 26, '#6a4fc4') + l('M32 38v5M32 48v8', Y, 4) + q(4, 20, 12, 20, L) + q(48, 16, 12, 24, P), 'court/gym': p('M4 24L32 6l28 18v36H4z', K) + q(12, 28, 40, 32, '#e8b07a') + hoop(32, 42),
  'arena/water': sea(40) + q(10, 28, 44, 8, K) + sword('M20 24L34 8') + sword('M44 24L30 8', Y), 'arena/castle': p('M6 60V20h8v7h8v-7h8v7h4v-7h8v7h8v-7h8v40z', '#9aa3bd') + p('M26 60V46q6-8 12 0v14z', D) + flag(32, 22, 18), 'arena/volcano': p('M4 60l18-36h20l18 36z', '#7a4a5e') + p('M22 24h20l3 7-6 8-5-6-5 10-5-9-5 3z', R) + p('M32 22q-8-8-2-16 1 5 5 6 5 4-3 10z', Y), 'arena/city': roof,
  'way/race': q(8, 8, 48, 34, W, 3) + [0, 1, 2].flatMap((y) => [0, 1, 2, 3].filter((x) => (x + y) % 2 === 0).map((x) => q(8 + x * 12, 8 + y * 11.3, 12, 11.3, D, 0))).join('') + l('M8 8v52', Y, 4), 'way/battle': o(22, 22, 14, R) + o(44, 28, 12, T) + l('M22 36l6 22M44 40l-8 18', W, 2.5) + star(48, 10, 0.8), 'way/trial': o(32, 36, 24, W) + q(28, 4, 8, 9, Y) + l('M32 36V20M32 36l10 6', R, 4), 'way/teams': q(6, 12, 24, 40, R, 8) + q(34, 12, 24, 40, B, 8) + n('VS', 18, 38, Y), 'way/prix': p('M18 8h28v14q0 16-14 18-14-2-14-18z', Y) + l('M18 13H8q0 14 12 15M46 13h10q0 14-12 15', Y, 4) + l('M32 40v10', Y, 6) + q(20, 50, 24, 8, W, 3),
  'gear/board': `<g transform="rotate(45 32 32)">${q(23, 2, 18, 60, P, 9) + q(26, 18, 12, 5, D) + q(26, 40, 12, 5, D)}</g>`, 'gear/ski': `<g transform="rotate(24 32 32)">${q(18, 8, 9, 54, Y, 4) + q(37, 8, 9, 54, Y, 4) + p('M18 12q0-11 9-11v11zM37 12q0-11 9-11v11z', Y) + q(16, 32, 13, 8, R) + q(35, 32, 13, 8, R)}</g>`,
  'level/easy': EASY, 'level/normal': NORMAL, 'level/hard': HARD, 'guards/off': lane + o(32, 46, 9, L), 'guards/on': lane + l('M13 62L25 6M51 62L39 6', Y, 5) + o(32, 46, 9, L),
  'end/21': card('21'), 'end/11': card('11', Y), 'end/3min': clockFace('3'), 'end/5min': clockFace('5'), 'rounds/1': card('1'), 'rounds/3': card('3'), 'rounds/5': card('5'),
  'water/lagoon': sun(14, 12, 8) + palm(48, 44, 28) + sea(40), 'water/pier': pier, 'water/sea': sea(42, '#2f6fc0') + p('M14 38h34l-6 9H20z', R) + l('M31 38V10', W, 3) + p('M33 12l14 20H33z', W),
};
/** Hangs the drawings on the modes and the choices of every sport. A drawing of its own stays. */
export function hangIcons(catalog) {
  const hang = (x, icon) => (x.icon || !icon ? x : { ...x, icon });
  for (const s of catalog) {
    s.modes = s.modes.map((m) => hang(m, MODE_ICONS[`${s.id}/${m.id}`] ?? MODE_ICONS[`*/${m.id}`]));
    for (const list of s.options ?? []) list.choices = list.choices.map((c) => hang(c, MODE_ICONS[`${list.id}/${c.id}`]));
  }
  return catalog;
}
