# Sports collection: contract for every sport

The project is becoming **Pocket Sports** (repo and Pages path `/pocket-sports/`): golf, tennis, pickleball, badminton, table tennis, sand volleyball, baseball, bowling, basketball, darts, boxing, archery, air hockey, frisbee.
One lobby, one avatar per player, one phone page. Read DESIGN.md first (static site, ES modules, relative URLs, no build, iPhone-only controllers,
host is authoritative, watchers mirror). Original names and art only: nothing from Nintendo or Golden Tee.

## A sport module: `js/sports/<name>.js`
```js
export const SPORTS = [{ id, name, blurb, controller, minPlayers: 1, maxPlayers, modes: [{id, name}] }] // rally.js exports four, others one
export function createSport({ sportId, mode, canvas, players, send, toast, sound, random = Math.random, watching = false })
// players: [{id, name, color, avatar, connected}] (max 8); send(playerId, msg) -> that phone; toast(text, ms)
// sound = the js/sound.js module: sound.tone(...), sound.noise(...), sound.event(name)
-> {
  update(dt),                    // simulate (when not watching) and render one frame; clamp large dt
  input(playerId, msg, lagSec),  // phone message; lagSec = estimated one-way delay: judge timing at (now - lagSec)
  setConnected(playerId, bool),  // the game must never get stuck: a computer player takes over, or their turn is skipped
  hud(),        // -> {title, info, scores:[{name,color,text,active,off}], prompt}  plain strings, shown by the shell
  phoneState(playerId), // -> {yourTurn, detect, prompt, status, buttons:[{id,label}], handed?}  sent to the phone whenever it changes
  result(),     // -> null | {title, rows:[{name, text, winner}]} when the match is over
  stats(),      // optional -> { labels, rows: [{ id, values }] } made by tallies() in js/tally.js: what everybody did, shown under the results and on each phone. Every sport has one (test/stats.test.js)
  snapshot(), applySnapshot(s),  // compact plain JSON at 20 Hz for watching screens; the watcher interpolates
  resize(), dispose()            // free every GPU resource and listener
}
```
**Courts, maps, arenas, how long, how it ends.** List them in the catalog and everything else follows: the group vote asks one question for each list, the host can pick from it, and `createSport` gets the answer, also on a friend's computer.
```js
options: [{ id: 'court', name: 'Court', ask: 'Which court?', modes: ['one'], choices: [{ id: 'beach', name: 'Beach', picture: 'assets/x.jpg' }, ...] }]
createSport({ ..., options: { court: 'beach' } })   // the first choice is the usual one; modes and picture may be left out
```
`fit: { least: { two: 4 }, most: { long: 4 }, together: ['team'] }` in the catalog keeps a mode off the vote cards when it does not suit the number of people; `together` modes (nobody can win) are not offered in tournaments. Golf is started by main.js and does not get `options` yet.

Keep rules and physics in a separate pure file (`js/sports/<name>-core.js`), tested with node --test, with a bot that plays full matches.
Rendering uses `vendor/three.module.js` and `createCharacter` from `js/scene-character.js` (see DESIGN.md). Each sport owns its renderer and is given a fresh canvas.
No keyboard play: iPhones are the only controllers.

## Phone motion messages (`js/motion.js`)
`detect` tells the phone which detector to run: `null | 'golf' | 'racket' | 'bat' | 'bowl' | 'throw' | 'shoot' | 'dart' | 'bow' | 'box' | 'sword'`.
```
racket: {t:'racket', seq, power, side, lift, spin}   sent at the moment of peak speed
  power 0..1.1; side 'fore'|'back'|'over' (over = overhead/smash) already corrected for handedness; lift -1..1 (downward..upward path); spin -1..1 (slice..topspin)
bat:    {t:'bat', seq, power, lift}                  sent at the moment the bat crosses the front, near peak speed
bowl:   {t:'bowl', seq, power, spin, angle}          sent at release, when the thumb lifts from the hold button; spin and angle -1..1, right positive
throw:  {t:'throw', seq, power, spin}                an overhand or underhand flick
shoot:  {t:'shoot', seq, power}                      an upward and forward flick
dart:   {t:'dart', seq, power, x, y}                 a flick with the button held; x, y -1..1 is where it aimed
bow:    {t:'bow', seq, x, y, draw, steady}           the thumb lifts after a hold; draw and steady 0..1
box:    {t:'box', seq, punch, power}                 punch 'jab'|'hook'|'upper'
aim:    {t:'aim', on, x, y, draw, steady}            20 times a second while the button of dart or bow is held; on:false when let go without a shot
sword:  {t:'sword', seq, power, dir}                 dir in radians: where the tip travels, 0 = right, PI/2 = up
blade:  {t:'blade', x, y, f, on}                     where the sword points (right, up, ahead), 20 times a second while it moves; on = a block. Not answered
disc:   {t:'disc', seq, power, x}                    a flick round the upright axis; x -1..1: how far the phone was tipped to a side before it, right positive. aim carries the same x while it is held
run:    {t:'run', x, y, j, k}                        obstacle race: the stick (right, ahead), is JUMP down, how often it was pressed so far; many times a second (n is the number stream() gives every message). No seq
slide:  {t:'slide', on, x, y}                        air hockey: the thumb on the drawing of your half, -1..1, right and away; many times a second, on:false when it lifts. No seq
steer:  {t:'steer', x}                               karts: the phone as a wheel, -1..1, right positive; when it changes, no seq
guard:  {t:'guard', on}                              boxing, when it changes. aim and guard carry no seq and are not answered
button: {t:'button', id}                             one of phoneState.buttons
```
`phoneState` may add `stroke: 'over' | 'under' | 'serve'` when a racket game expects a serve or a high ball ('serve': volleyball, from below or above), or `'point'` when a sword should point at the screen. docs/MOTION.md compares every motion with the real one.

Swordplay's Fight has its own rules (`sword-fight-core.js`) and draws its bars and big words itself (`sword-fight-hud.js`); which blade stops which slash is shared (`sword-rules.js`). Its arenas are a plain list, `ARENAS` in `sword-arenas.js` (id, name); `createSport({ arena: id })` fixes one, otherwise every fight is somewhere else.
Host -> phone `{t:'feel', kind:'hit'|'miss'|'good'|'bad'}` triggers a sound and a screen flash. With `say` it also shows those words; a core that uses `shell.js` writes `g.event('feel', 'miss|A bit softer', id)`.

## Basketball
Three point contest: five racks of five, a ball is 1, the last of a rack 2, one rack of your choice is all money balls, two far balls are 3, 70 seconds, 40 at most. 1 on 1 and 2 on 2: players run by themselves, people make the moves; 2 and 3 points; computers fill the teams, more people take turns.
How a game ends and which court are lists in `votes` of js/catalog.js; `createSport({ end, court })` takes one id of each (without them: first to 21, any court). A new court is one entry in `PLACES` of js/sports/basketball-court.js and one in the catalog.

## Basketball, darts, boxing, archery
`js/sports/match.js` (pure: players, phases, events, result rows) and `js/sports/shell.js` (update, input, watchers, cleaning of snapshots, best solo score of the session,
`great` = worth a replay) are shared, so such a sport is a core, a scene and a short module with `hud`, `phoneState`, `react` and `replay`. `js/motion-more.js` has their detectors; `createDetector` picks the right one.

## Karts
`kart-tracks.js` (pure: the roads and `near`, `ground`, `spot`), `kart-scenery.js` and `kart-worlds.js` (the land and the looks). The list of tracks for the menus is `KART_TRACKS` in `catalog.js`; pictures and films are `assets/tracks/<id>.jpg` and `.mp4`, `kart-core.js` (driving, computers, items, laps; speeds in `DRIVE`, item odds in `FRONT` and `BACK`), `karts.js`, `kart-scene.js`.
Items: `ITEMS` and `FUN` in `kart-core.js`, their pictures in `kart-items.js` (screen and phone button), the newer 3D shapes in `kart-fun.js`. Catch-up items (fishing line, flamingo ride) are never for the leader.
What to play is the option `way` (`KART_WAYS` in `catalog.js`); the host picks it on the phone (`#kartWays`), then the track. Battle: eight karts with three hearts in the arena (`ARENA` in `kart-tracks.js`, its look in `kart-arena.js`), rules in `wound` and `FIGHT`. Time trial: people only, `GHOSTS` holds the best lap per track as long as the page is open. Teams: `TEAMS` and `POINTS`. Grand prix: `createPrix` in `karts.js` plays four races one after the other, each on a canvas of its own, with the points of `kart-prix.js` between them; friends' screens follow `prix.leg` in the snapshot.
Twelve karts in a race; computers fill the seats. On the phone `motion-kart.js` turns gravity and gyro into the wheel and `phone-kart.js` shows two thumb buttons, turned along when the page stays upright.
Each lap place is `s` in metres; pass the last `s` to `near`, so a bridge is never taken for the road below.

## How a sport is run
- `js/catalog.js`: the menu (names, icons, modes, how to hold the phone). Pure data shared by both pages; a test keeps it equal to the modules.
- `js/arcade.js` (big screen): menu, lazy import, a new canvas per match, HUD, results, input checks, lag, watchers. `main.js` keeps the room,
  seats and leader, and golf stays in its `lobby` phase meanwhile. Sport modules only ever get public ids (`p0`..`p7`), never a player's real id.
- `js/phone-arcade.js` (phone): choosing a sport, the play screen, the detectors, the hold button. `phone.js` keeps the connection and golf.
- Optional in a sport module: `setHanded(playerId, 'left'|'right')`. Players also carry `handed`.

Phone -> host: `{t:'pick',sport,mode}` (leader, lobby) `{t:'hand',handed}` `{t:'echo',at}`; motion and button messages carry `seq` and are answered with `swingAck`.
Host -> phone: `state` gains `menu:{sport,mode}` and, during a match, `phase:'sport'` with `sport:{id,n,loading,playing,over,title,play}`; `play` is the
module's phoneState. `{t:'sport',play}` when only that changes. `{t:'echo',at}` once a second: half the median round trip is `lagSec`.
Host -> watcher: `snap` gains `menu` and `arcade:{n,id,mode,over,players,snap}`.

## Frisbee
`frisbee-core.js`, `frisbee.js`, `frisbee-scene.js`, detector `js/motion-disc.js`. Everybody throws at the same time. `flyAt` is the one law of flight, used for the disc and for the dotted line: straight along `face`, bent to the side of the tilt, pushed by the wind.
Rings: three rounds of 30 seconds, each further ring of one throw counts once more. Disc golf: four holes (three from six people on), `lineFrom` faces a little beside the basket or past a tree in the way, so the tilt matters; `tiltFor` is the right tilt. Any normal flick goes the right distance; after 16 seconds a disc flies by itself, so nobody holds the others up.

## Martial Arts
`karate-core.js`, `karate-scene.js`, `karate.js`. The phone is the fist of boxing (`detect: 'box'`): straight = punch, across = chop, up = kick, guard = block. Everybody plays at once. `notes` in the frame are `[id, at, kind]` on the match's own `clock`; a move is judged by `clock - lag`, so somebody far away is not late (`players[].far` makes the core wait for them). Two modes: `belts` (three rounds, boards after each) and `last` (three hearts, faster and faster).

## Ski & Snowboard
`snow-core.js` (two mountains in `SLOPES`, laid out by a seed), `snow-scene.js`, `snow.js`. Two sports on one mountain, chosen by the option `gear`: `board` has ramps, and a flick of the phone off a ramp is a trick (a hop on flat snow is too low for one and ends in a tumble); `ski` is a slalom with sharper turns and no tricks, where every gate in a row makes you faster. The phone is the wheel of the karts with one big field: `phoneState` says `slope: true`, and `phone-kart.js` sends `{t:'steer', x, k, f}`, k = how often it was tapped, f = how often it was flicked. One movement has one meaning: never give a tap and a flick the same job. A ramp is solid (`rampAt`): up its front, or along its side. A friend's own racer runs ahead with `race-near.js`, so the first fifteen numbers of a row are those of the obstacle race. The mountain in the park is `plaza-snow.js`.

## Wakeboard
`wake-core.js`, `wake-scene.js`, `wake.js`. No race: a motorboat pulls everybody over the open sea for about 75 seconds, each pane with a sea of its own, and tricks are points. `o` = metres beside the middle of the wake; the wave stands at `SEA.wave` on each side. Speed over the wave and the moment of the flick give the height, the height gives the trick (`TRICKS`); a level phone lands it, a tilted one splashes. A flick away from the wave blocks the next one for a moment, so flicking all the time gets nobody up. Floating ramps throw highest; buoys have to be ridden round. The rope (`SEA.edge`) keeps everybody behind the boat. Same messages as on the snow, without the tap.
## Obstacle race
`runner-core.js` (how a person runs and jumps, for every game with the stick and JUMP), `runner-brain.js` (a computer that finds its own way on any course), `race-courses.js` (courses as data: Sunset Pier, and Midnight Marina for those who know it; a new one needs a line in `COURSES`, in `MODES`, in the catalog and in `LOOKS` of the scene), `race-core.js`, `race-near.js`, `race-scene.js`, `race.js`, and on the phone `phone-run.js`: `phoneState().run = {color, big, status, done}` opens the stick and JUMP.

`tower-core.js`, `tower-scene.js`, `tower.js`: the tower climb. What games with the stick share: `runner-match.js` (eight runners, input, frames, friends' computers) and `runner-stage.js` (people, shadows, panes, words, sounds). A friend's computer builds the same tower from `frame().seed`.

`party-core.js` (the roof, the order, the points), one file for each small game (`party-tiles.js`, `party-coins.js`, `party-tag.js`, `party-potato.js`; a new one goes into `GAMES` and the catalog), `party-scene.js`, `party.js`: the party games.

Treasure Walk (`board.js`) is the same match with `mode: 'board'`: before every party game comes the board (`party-board.js`, `party-board-scene.js`), three or five times. On the board nobody runs: everybody rolls at once with JUMP, which says ROLL there (`run.roll`), and the board moves them. Coins: the spaces, the chest (10), the place in the party game (`PRIZES`, double the last time). `frame().which` says which game it is, because the order is drawn by lot.


## Team Dash
`dash-levels.js` (levels as short lists of stretches, left to right), `dash-core.js` (one picture for the group: `focus`; who falls or is left behind floats back in a bubble; coins, creatures), `dash-scene.js` (3D from the side), `dash.js`. The moves are those of `runner-core.js`, the way ahead is its z. The first fourteen numbers of a row are those of the race, so `race-near.js` serves both.

## Air hockey
`airhockey-core.js` (table, pucks, paddles, computers, teams), `airhockey.js`, `airhockey-scene.js`, and on the phone `phone-slide.js`: `phoneState().rink = {side, color, big, status}` opens the thumb pad.
One against one with two people, two a side from three on; with more than four the rest wait on the bench and change in every 15 seconds and after each goal. A paddle nobody holds guards its goal by itself. First to 7 or the lead after 3 minutes; the last 45 seconds have two pucks, and a tie is settled by the next goal.

## Somebody new while a game is running
A sport lets them in with one function, `join(player)`, on the sport object (in `createShell` sports: `g.join` in the core, the shell passes it on). player: as in `players`, with the next public id.
It answers `true` (they are in: `g.players` has them now), `false` (not at this moment, ask again; the big screen asks in every frame) or `null` (this match goes on without them). Without `join` they always wait for the next game.
- In turns: from the round that is going on, with 0 for what they missed; where fewer is better, the most one round can cost (golf `mostStrokes`, disc golf 6 a hole). Say `true` only between two turns, never while somebody aims or a ball moves.
- Everybody at once with scores of their own: at once, or from the next round. Not in the last seconds. One against one, teams, hearts and races: `null`.
- After `true` the arcade throws the picture away and calls `createSport({ ..., players, game, started })` again: `game` is the match that is going on (`sport.game`), so write `const g = game ?? createX(...)`. Scenes never have to grow. `g.add(player)` in `match.js` makes the new entry and keeps old events quiet.
- `started`: how many people the match began with. Everything that depends on the number of people (rounds, arrows, frames) uses it, so the length stays the same and a friend's computer shows the same.
- Let in now: golf, bowling, darts, archery, home run derby, pin the tail, fishing, frisbee, three point contest (next group), hunting (most points, together, quick draw), sword "Slice it" and "Beat the crowd" (next stage).
- Three different people: somebody new (above); somebody who dropped keeps their seat and score (`setConnected`); somebody the host removed can only ask (`js/door.js`), the host's phone has "Let back in". The question on the host's phone is `hostQuestion` in `js/door.js`, the words on phones are in `js/join-phone.js`.

## Cups, and people who wait
- **Cup**: a sport for two becomes a knockout cup when 3 to 8 people play it one against one (racket sports, boxing). `js/bracket.js` (pure) has the draw, byes, places and the flow
  (`createCup`: `tick(dt)` answers `'start'`, `'walkover'` or `'forfeit'`; the sport plays `pair()` and calls `finish(side, score)`). `js/cup-stage.js` `withCup` wraps the sport object: board, phones, snapshots.
- **Waiting**: `js/waiting.js` (pure) limits what people throw and counts right guesses; `js/waiting-scene.js` draws it, `js/cup-board.js` is the bracket and the cheers in HTML. A sport with turns gets the same four
  buttons with `withWaiting(sport, {players, canvas, sound, watching, root, size, land, from})`: `land(u, v)` must be a place that never hides a ball, a target or a player.
- Buttons in `phoneState` may carry `group: 'guess' | 'fun'` and `color`.

## The plaza, tournaments, replays and sound
- **Plaza** (the lobby): `js/plaza.js` walking rules (pure), `js/plaza-pieces.js` one set piece per sport, `js/plaza-scene.js` the 3D park, `js/lobby.js` ties them to
  the page. It draws with golf's renderer (`view.draw`), so there is no second WebGL context; it is built when the lobby opens and disposed when a game starts. The golf
  course is built when golf first shows. A new catalog entry gets a spot, a sign and a tile by itself; without an entry in `PIECES` its piece is a trophy.
- **Tournament**: `js/tournament.js` rules (pure), `js/party.js` flow and panel. A sport can help with, all optional:
  catalog `crowd: 'modeId'` or `{3: 'modeId', 5: ...}` (the usual mode from that many people on; plain text = from five), `tour: 'modeId'` or `{2: 'modeId', 3: ...}` (the mode for that many players); `result().places` = `[[ids of the winners], [second], ...]` (real ids, so not for a module, which only knows `p0`..), otherwise the rows are read
  by name (`A & B` is a team); `result().lowWins: true` when a lower number is better (needed for the solo tour; with a winner row it is noticed).
- `result().headline: true`: the result card shows the title as it is; without it a win for the computer reads "You lost to ...".
- **Replays** (`js/replay.js`): needs `view: {render(frame, dt), event(kind, ...), stage?}` on the sport object. Plans for bowling, baseball and the racket sports are in `PLANS`; a new sport
  exports `replay = {on(...event), from(...event), lead, tail, speed(s), camera?(frame, s, view), view?(frames)}` next to `createSport` (`state: true` when its view draws straight from `debug`, the match). The match is not updated while a replay is on, so nothing can get out of step.
- **Sound** (`js/sound.js`): `tone`, `noise` (long and bright = a cheering crowd), `cheer(level)`, `event(name)`, `music(on)` (`js/music.js`, only in the plaza), `ambience(name)`. Muting is remembered.

Phone -> host: `{t:'move',x,y}` `{t:'jump'}` `{t:'emote',name}` (lobby); `{t:'tour',act:'plan'|'toggle'|'surprise'|'stop',sport}` and `{t:'start'}` = the lobby's big button (leader); `{t:'skip'}` (replay); `{t:'mute',on}` (leader).
State for phones adds `tour`, `action {label, ready}`, `sound`, `replay`; snapshots for watching screens add `plaza` (people by public id, see `cleanPeople`), `tour` (see `cleanView`) and `replay`.

## Levels (`js/levels.js`: every game)

Each phone keeps a level for each game in localStorage. A finished game gives 10 points, a win 5 more, the way to the goal up to 5, and a reached goal 15. There is always one goal, made from a column of `stats()`; a reached goal comes back bigger, one missed three times makes way for the next. A new game adds a line to `GOALS`; without one its goal is to win.

## Help and streaks (`knack.js`: volleyball and badminton)

Help: from the second missed ball in a row the moment to hit gets longer (up to 35%) and the ball that comes to that person flies slower (up to 22%). Every hit takes some of it away. Never in hard mode, and time never slows down. It travels as `contact.help`, so a friend's screen reads a swing the same way.
Streak: a perfect hit makes the row longer, a good one keeps it, a poor one or a miss ends it. From two in a row the word says so ("Perfect x3!", `row` on the `hit` event and on `feel`), the phone buzzes once for each, and attacks get stronger up to five in a row. A shot unlike the last one (drop after smash, soft after power) is harder for the computer to reach.

## Sand volleyball (`volley-core.js`, `volley-scene.js`, `volley-players.js`, `volley.js`)
Two a side (more with more than 4 people), first to 7, computers fill the empty places. The player runs by themselves; the phone plays bump and set (`stroke: 'under'`, any lift counts, see `scoop` in `js/motion.js`) and spike (`'over'`, a flick up is the jump, the swing down the hit). Too early never costs anything. A spike goes where the hitter was turned to at the jump (`aimOf`), straight ahead finds the open spot; a person's block works best turned the way it goes. After 14 hits a rally heats up so that it ends.
How hard: `stepOf(power)` gives soft (drops short), normal and hard (power spike); screen, phone (`feel` with `say`) and ball use the same step. With the phone raised a full swing is `overRate`, about twice `fullRate` of a scoop. A serve asks for `stroke: 'serve'`: taking the arm back (lift below 0) is not the serve, a flick up first is a jump serve. Time never slows down in play. `worthReplay` picks the few winning spikes that are shown again (`replay` in `volley.js`). `LEVEL` holds the three difficulties, `FRIENDS` what changes for two people or more.

## Bodies follow the phone (`js/arm-live.js`)
The phone sends where it points and how far its player has turned (`turn`, radians to the right). `bodyTurn` and `seenFrom` turn a character's hips and shoulders with it. In badminton and volleyball a serve also goes where the player is turned to.

## Boxing: knock-downs
At no health a boxer goes down (`down` in boxing-core.js): the round clock stands still, `countAt` counts to ten, and the phone gets `stroke: 'shake'`, so any shake or swing counts (`SHAKES`: how many it takes, more the second time). Ten, or a third knock-down in one round, is a knockout: `ko` in the frame says who lies there (slot + 1, 0 = nobody) and the other one has won the round. Computers get up again as often as `rises` says.

## Bowling: guards and strikes
Gutter guards are a list in the catalog (`guards`, off is the usual one); the ball bounces off them (`rail`). After a strike `FUN` says which celebration comes next, never the same twice in a row; `celebrate` in bowling-scene.js draws it. The third part of `last` in the frame carries its name, so watching screens show the same one.

## Golf: the shot, the quick games and mini golf

- `js/advice.js` works out the help before a shot: `powerNeeded` (the green mark), `puttLine` (the way a putt rolls), `slopeWords` and `swingWords`. main.js sends it as `aid` to friends' computers and as `need` and `slope` to the phone, so all of them show the same words.
- A slow putt within `CATCH` (js/physics.js) of the hole curls in. Chips and quick putts do not.
- `js/golf-games.js`: closest to the pin (`pin`) and long drive (`drive`). The course is one hole, `p.tries` holds the metres of each shot (null: does not count), `p.mark` the best ball, `game.shots` how many each. rules.js runs the turns, `quickPlaces` says who won.
- `ALL_COURSES` (js/course.js) has mini golf and the two quick games; `COURSES` only the rounds that a surprise may draw. A mini golf hole can have `posts` (bumpers, or windmill legs with `mill`), `bumps` (`h` below 0 is a bowl), `loops` and `decor`.

## Does it fit on every phone?

Run this after every change to the phone's screens (needs Chrome and puppeteer-core; `PUPPETEER` is a folder with it in its node_modules):

    node tools/phone-fit.mjs --keep copies snow wake     # plays these games, keeps every phone screen, looks at each in 20 sizes
    node tools/phone-fit.mjs --check copies              # after changing only css: looks at the same screens again, without playing

    node tools/phone-turn.mjs golf karts tower           # turns a phone in the middle of these games

Menus, swings and the wheel keep the page upright when the phone is turned; games with a stick turn along (`held` in `js/phone-arcade.js`, `js/upright.js`). For touches use `pagePoint`, `pageBox` and `pageSize` from there, never `clientX` or `innerWidth`.

It lists every word and button that is off the glass, cut off, wider than its box, under something else, or only there after scrolling. The list should be empty. A new sport is included by itself, from the catalog. `test/bounds.test.js` does the same for the big screen: nobody may leave the course, whatever they do.
