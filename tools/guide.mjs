// node tools/guide.mjs
// Writes guide.html, the "How to play" page, from the game's own menu and lessons so that the two always say the same.
import { writeFileSync } from 'node:fs';
import { CATALOG, iconOf } from '../js/catalog.js';
import { LESSONS } from '../js/lessons.js';
import { TIPS } from '../js/tips.js';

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
// Which game to start with: [who is playing, game ids, why].
const FIRST = [
  ['Never played before', ['bowling', 'tennis'], 'Everybody knows the move already. Swing your arm like you would with a real ball or racket.'],
  ['Just you', ['golf', 'karts', 'boxing'], 'Play a round of golf, race the computer karts, or go three rounds in the ring.'],
  ['Two people', ['tabletennis', 'sword', 'airhockey'], 'Quick games against each other, easy to play again.'],
  ['A full living room', ['karts', 'party', 'dash', 'board'], 'Everybody plays at the same time, so nobody has to wait for a turn.'],
  ['Little room to swing', ['airhockey', 'race', 'tower', 'hunting'], 'These use your thumbs, or you just point. No big arm swings.'],
];
const list = (a) => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} or ${a.at(-1)}`;
/** The ways to play one game, from its menu: "Computer: easy", "Computer: hard" become one entry. */
const ways = (s) => {
  const levels = new Map(), rows = [];
  for (const { name } of s.modes) {
    const [, who, level] = /^(.+): (easy|normal|hard)$/.exec(name) ?? [, name];
    levels.set(who, [...(levels.get(who) ?? []), ...(level ? [level] : [])]);
  }
  const names = [...levels].map(([who, l]) => `${who === 'Computer' ? 'Against the computer' : who.replace(':', '')}${l.length ? ` (${list(l)})` : ''}`);
  if (names.length > 1) rows.push([['karts', 'snow', 'dash', 'race'].includes(s.id) ? 'Places' : 'Ways to play', names]);
  for (const o of s.options ?? []) rows.push([{ Computers: 'Computer players', Play: 'Kinds of race' }[o.name] ?? o.name, o.choices.map((c) => c.name.replace(':', ' for'))]);
  return rows.map(([k, v]) => `<p class="ways"><b>${esc(k)}:</b> ${esc(list(v))}.</p>`).join('');
};
const FAQ = [
  ['Is it free?', 'Yes. There is nothing to buy, install or sign up for.'],
  ['What do I need?', 'A computer, tablet or TV with a web browser for the big screen, and an iPhone or Android phone for each player.'],
  ['How many people can play?', 'Up to 8 on one screen, each with their own phone. You can also play alone against the computer.'],
  ['Can friends join from somewhere else?', 'Yes. Send them the invite link or the room code.'],
  ['How do I get it on my TV?', 'Open the page in the browser on your TV, or plug a laptop into the TV with an HDMI cable. Mirroring your screen works too, but it can add a small delay.'],
  ['Do we all have to be good at it?', 'No. In most games you can set the computer players to easy, and bowling has gutter guards. Each game shows you the move before it starts.'],
  ['What do I do while I wait for my turn?', 'Walk your character around the waiting area, jump, and bump into your friends.'],
  ['Does it save my name?', 'Your name and character are stored only on your phone, and sent to the room you join. There is no account.'],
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
h4 { font-size:17px; font-weight:800; margin:16px 0 6px; color:#6ff0e6; }
.ways { margin:12px 0 0; } .ways b { color:#fffafc; }
ul { margin:0; padding-left:22px; } ul li::marker { color:#ff86b4; }
.jump { display:flex; flex-wrap:wrap; gap:10px; list-style:none; padding:0; } .jump li { margin:0; } .jump a { display:block; padding:8px 14px; border-radius:12px; background:#2b1b4d; text-decoration:none; }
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
<section>
  <h2>How to hold your phone</h2>
  <ul class="setup">
    <li>Hold it by the bottom edge, like a handle, and keep a tight grip.</li>
    <li><b>Golf:</b> point the top at the floor, hold still until it says READY, then swing.</li>
    <li><b>Rackets and bats:</b> point the top up.</li>
    <li><b>Bowling:</b> hold the button, swing your arm, and let go of the button. Never let go of the phone.</li>
    <li><b>Karts:</b> turn it sideways and hold it with both hands, like a steering wheel.</li>
    <li>You almost never press a button to swing. Your phone feels the move.</li>
  </ul>
</section>
<section>
  <h2>Which game first?</h2>
  <dl>${FIRST.map(([who, ids, why]) => `<dt>${esc(who)}</dt><dd>${ids.map((id) => `<a href="#${id}">${esc(sport(id).name)}</a>`).join(', ')}. ${esc(why)}</dd>`).join('')}</dl>
</section>
<section>
  <h2>Find a game</h2>
  <ul class="jump">${GROUPS.flatMap(([, ids]) => ids).map((id) => `<li><a href="#${id}">${esc(sport(id).name)}</a></li>`).join('')}</ul>
</section>
${GROUPS.map(([name, ids]) => `<section>
  <h2>${name}</h2>
  <div class="sports">
${ids.map(sport).map((s) => `    <article id="${s.id}"><h3><span style="background:${s.color}">${iconOf(s)}</span>${esc(s.name)}</h3><p>${esc(s.blurb)}</p><ol>${lessonOf(s).steps.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>${ways(s)}<h4>Tips</h4><ul>${TIPS[s.id].map((t) => `<li>${esc(t)}</li>`).join('')}</ul></article>`).join('\n')}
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
