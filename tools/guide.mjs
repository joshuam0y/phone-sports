// node tools/guide.mjs
// Writes guide.html, the "How to play" page, from the game's own menu and lessons so that the two always say the same.
import { writeFileSync } from 'node:fs';
import { CATALOG, iconOf } from '../js/catalog.js';
import { LESSONS } from '../js/lessons.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const PICK = { golf: 'golf', volleyball: 'volley', baseball: 'bat', basketball: 'shoot', karate: 'karate', snow: 'snow', wake: 'wake', dash: 'dash' };
export const lessonOf = (s) => LESSONS[PICK[s.id]] ?? LESSONS[s.id] ?? LESSONS[s.inputs[0]];
const GROUPS = [
  ['Ball and racket games', ['golf', 'tennis', 'pickleball', 'badminton', 'tabletennis', 'volleyball', 'baseball', 'basketball', 'bowling']],
  ['Aim and throw', ['darts', 'archery', 'frisbee', 'fishing', 'hunting', 'airhockey']],
  ['Fight', ['boxing', 'karate', 'sword']],
  ['Race and ride', ['karts', 'snow', 'wake', 'track']],
  ['Party games', ['dash', 'race', 'tower', 'party', 'board']],
];
const sport = (id) => CATALOG.find((s) => s.id === id);
const FAQ = [
  ['Is it free?', 'Yes. There is nothing to buy, install or sign up for.'],
  ['What do I need?', 'A computer, tablet or TV with a web browser for the big screen, and an iPhone or Android phone for each player.'],
  ['How many people can play?', 'Up to 8 on one screen, each with their own phone. You can also play alone against the computer.'],
  ['Can friends join from somewhere else?', 'Yes. Send them the invite link or the room code.'],
  ['My phone will not connect.', 'Put the phone and the big screen on the same home Wi-Fi. Some school and work networks block the connection. A hotspot works too.'],
  ['My phone does not feel my swing.', 'Allow motion access when your phone asks. On an iPhone use Safari, and on Android use Chrome.'],
  ['How do I keep my phone safe?', 'Hold on tight, use a case or a strap, and clear some space around you. Never let go of the phone.'],
];
const title = 'How to play Pocket Sports: 27 free games with your phone as the controller';
const text = 'Turn your phone into a tennis racket, golf club or steering wheel. How to set up Pocket Sports on a computer or TV, and how to play all 27 games. Free, nothing to install.';
const named = (n) => String(n).replace('27', CATALOG.length);

const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${named(title)}</title>
<meta name="description" content="${named(text)}">
<link rel="canonical" href="https://joshuamoy.com/pocketsports/guide.html">
<meta property="og:title" content="${named(title)}">
<meta property="og:description" content="${named(text)}">
<meta property="og:image" content="https://joshuamoy.com/pocketsports/logo.png">
<meta name="theme-color" content="#2b1b4d">
<link rel="icon" href="logo.svg" type="image/svg+xml">
<link rel="stylesheet" href="css/fonts.css">
<style>
/* The How to play page: a normal page to read, in the game's colours. */
* { box-sizing:border-box; }
body { margin:0; background:#170f31; color:#f3eaff; font:600 17px/1.5 var(--display); }
header, main, footer { max-width:1160px; margin:0 auto; padding:0 20px; }
header { padding-top:48px; padding-bottom:12px; }
h1 { font-size:clamp(34px,6vw,58px); line-height:1.05; font-weight:900; margin:0 0 12px; color:#fffafc; text-wrap:balance; }
header p { font-size:20px; max-width:34em; margin:0 0 22px; }
h2 { font-size:28px; font-weight:900; margin:44px 0 16px; color:#fffafc; }
h3 { display:flex; align-items:center; gap:12px; font-size:21px; font-weight:800; margin:0 0 8px; color:#fffafc; }
h3 span { flex:none; width:48px; height:48px; border-radius:12px; padding:7px; } h3 svg { display:block; width:100%; height:100%; }
p { margin:0 0 10px; }
a { color:#6ff0e6; }
.play { display:inline-block; background:#ff86b4; color:#2b1b4d; font-weight:900; font-size:20px; text-decoration:none; padding:13px 30px; border-radius:14px; }
.play:focus-visible, a:focus-visible { outline:3px solid #fffafc; outline-offset:3px; }
.sports { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%,330px),1fr)); gap:16px; }
article, .setup, dl { background:#2b1b4d; border-radius:16px; padding:20px; margin:0; }
ol { margin:0; padding-left:24px; } li { margin:5px 0; } li::marker { color:#6ff0e6; font-weight:800; }
.setup { padding-left:44px; font-size:19px; } .setup li { margin:8px 0; overflow-wrap:anywhere; }
dt { font-weight:800; color:#fffafc; } dd { margin:2px 0 18px; } dd:last-child { margin-bottom:0; }
footer { padding-top:36px; padding-bottom:48px; } footer p { margin-top:20px; }
</style>
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'VideoGame', name: 'Pocket Sports', url: 'https://joshuamoy.com/pocketsports/', description: named(text), genre: 'Sports', gamePlatform: 'Web browser', applicationCategory: 'Game', operatingSystem: 'Any', author: { '@type': 'Person', name: 'Joshua Moy', url: 'https://joshuamoy.com' }, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } })}</script>
</head>
<body>
<header>
  <h1>How to play Pocket Sports</h1>
  <p>${CATALOG.length} games on your computer or TV. Your phone is the racket, the club and the steering wheel.</p>
  <a class="play" href="./">Play now</a>
</header>
<main>
<section>
  <h2>Set up in a minute</h2>
  <ol class="setup">
    <li>On a computer, tablet or TV browser, open <b>joshuamoy.com/pocketsports</b></li>
    <li>Point your phone’s camera at the code on the screen, and open the link.</li>
    <li>Allow motion access if your phone asks.</li>
    <li>Make your character. The first person to join picks a sport and starts it.</li>
  </ol>
</section>
${GROUPS.map(([name, ids]) => `<section>
  <h2>${name}</h2>
  <div class="sports">
${ids.map(sport).map((s) => `    <article id="${s.id}"><h3><span style="background:${s.color}">${iconOf(s)}</span>${esc(s.name)}</h3><p>${esc(s.blurb)}</p><ol>${lessonOf(s).steps.map((t) => `<li>${esc(t)}</li>`).join('')}</ol></article>`).join('\n')}
  </div>
</section>`).join('\n')}
<section>
  <h2>Questions</h2>
  <dl>${FAQ.map(([q, a]) => `<dt>${esc(q)}</dt><dd>${esc(a)}</dd>`).join('')}</dl>
</section>
</main>
<footer><a class="play" href="./">Play now</a><p>Made by <a href="https://joshuamoy.com">Joshua Moy</a></p></footer>
</body>
</html>
`;
const all = GROUPS.flatMap(([, ids]) => ids);
if (all.length !== CATALOG.length || CATALOG.some((s) => !all.includes(s.id) || !lessonOf(s))) throw new Error('Every game on the menu needs a place in GROUPS and a lesson');
export const html = page;
if (process.argv[1]?.endsWith('guide.mjs')) { writeFileSync(new URL('../guide.html', import.meta.url), page); console.log(`Wrote guide.html with ${CATALOG.length} games`); }
