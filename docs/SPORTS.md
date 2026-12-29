# Sports collection: contract for every sport

The project is becoming **Phone Sports** (repo and Pages path `/phone-sports/`): golf, tennis, pickleball, badminton, table tennis, baseball, bowling.
One lobby, one avatar per player, one phone page. Read DESIGN.md first (static site, ES modules, relative URLs, no build, iPhone-only controllers,
host is authoritative, watchers mirror). Original names and art only: nothing from Nintendo or Golden Tee.

## A sport module: `js/sports/<name>.js`
```js
export const SPORTS = [{ id, name, blurb, controller, minPlayers: 1, maxPlayers, modes: [{id, name}] }] // rally.js exports four, others one
export function createSport({ sportId, mode, canvas, players, send, toast, sound, random = Math.random, watching = false })
// players: [{id, name, color, avatar, connected}] (max 4); send(playerId, msg) -> that phone; toast(text, ms)
// sound = the js/sound.js module: sound.tone(...), sound.noise(...), sound.event(name)
-> {
  update(dt),                    // simulate (when not watching) and render one frame; clamp large dt
  input(playerId, msg, lagSec),  // phone message; lagSec = estimated one-way delay: judge timing at (now - lagSec)
  setConnected(playerId, bool),  // the game must never get stuck: a computer player takes over, or their turn is skipped
  hud(),        // -> {title, info, scores:[{name,color,text,active,off}], prompt}  plain strings, shown by the shell
  phoneState(playerId), // -> {yourTurn, detect, prompt, status, buttons:[{id,label}], handed?}  sent to the phone whenever it changes
  result(),     // -> null | {title, rows:[{name, text, winner}]} when the match is over
  snapshot(), applySnapshot(s),  // compact plain JSON at 20 Hz for watching screens; the watcher interpolates
  resize(), dispose()            // free every GPU resource and listener
}
```
Keep rules and physics in a separate pure file (`js/sports/<name>-core.js`), tested with node --test, with a bot that plays full matches.
Rendering uses `vendor/three.module.js` and `createCharacter` from `js/scene-character.js` (see DESIGN.md). Each sport owns its renderer and is given a fresh canvas.
No keyboard play: iPhones are the only controllers.

## Phone motion messages (`js/motion.js`)
`detect` tells the phone which detector to run: `null | 'golf' | 'racket' | 'bat' | 'bowl' | 'throw'`.
```
racket: {t:'racket', seq, power, side, lift, spin}   sent at the moment of peak speed
  power 0..1.1; side 'fore'|'back'|'over' (over = overhead/smash) already corrected for handedness; lift -1..1 (downward..upward path); spin -1..1 (slice..topspin)
bat:    {t:'bat', seq, power, lift}                  sent at the moment the bat crosses the front, near peak speed
bowl:   {t:'bowl', seq, power, spin, angle}          sent at release, when the thumb lifts from the hold button; spin and angle -1..1, right positive
throw:  {t:'throw', seq, power, spin}                an overhand or underhand flick
button: {t:'button', id}                             one of phoneState.buttons
```
Host -> phone `{t:'feel', kind:'hit'|'miss'|'good'|'bad'}` triggers a sound and a screen flash.

## How a sport is run
- `js/catalog.js`: the menu (names, icons, modes, how to hold the phone). Pure data shared by both pages; a test keeps it equal to the modules.
- `js/arcade.js` (big screen): menu, lazy import, a new canvas per match, HUD, results, input checks, lag, watchers. `main.js` keeps the room,
  seats and leader, and golf stays in its `lobby` phase meanwhile. Sport modules only ever get public ids (`p0`..`p3`), never a player's real id.
- `js/phone-arcade.js` (phone): choosing a sport, the play screen, `MotionDetector`, hold-to-bowl. `phone.js` keeps the connection and golf.
- Optional in a sport module: `setHanded(playerId, 'left'|'right')`. Players also carry `handed`.

Phone -> host: `{t:'pick',sport,mode}` (leader, lobby) `{t:'hand',handed}` `{t:'echo',at}`; motion and button messages carry `seq` and are answered with `swingAck`.
Host -> phone: `state` gains `menu:{sport,mode}` and, during a match, `phase:'sport'` with `sport:{id,n,loading,playing,over,title,play}`; `play` is the
module's phoneState. `{t:'sport',play}` when only that changes. `{t:'echo',at}` once a second: half the median round trip is `lagSec`.
Host -> watcher: `snap` gains `menu` and `arcade:{n,id,mode,over,players,snap}`.
