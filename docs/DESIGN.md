# Pocket Sports: design and module contract

Static site on GitHub Pages at `/pocket-sports/`. **All URLs must be relative.** Plain ES modules, no build step, no CDN.
`index.html` = big screen. `phone.html` = controller. Phones and screens connect by WebRTC (PeerJS).

- 1-4 players, one phone each, taking turns on one screen. Phones may be anywhere on the internet.
- A friend elsewhere can open `index.html?watch=CODE` to mirror the host's screen.
- The host screen is authoritative: it runs physics and rules, and sends snapshots.
- Phones detect swings locally and send a finished swing, so network lag never affects a shot.

## Coordinates
Metres. `x` = right, `y` = up, `z` = toward the camera; the hole is played toward **-z**. Tee at x=0,z=0.
Aim is radians: 0 = straight along -z, **positive = right (+x)**. Direction = (sin a, 0, -cos a).

## js/swing.js (pure, no DOM)
```js
new SwingDetector({ fullRate = 800 })      // deg/s peak that counts as a full swing
det.setClub(clubId)                         // the putter needs a smaller backswing and lower speeds
det.push({ t, rx, ry, rz, gx, gy, gz })     // t ms; device-axis gyro deg/s; accelerationIncludingGravity m/s^2
  // -> null | {type:'armed'} | {type:'top', angle} | {type:'swing', rate, power, faceDeg, tempo} | {type:'reset', reason}
det.state  // 'waiting' | 'armed' | 'backswing' | 'downswing'
det.angle  // signed degrees from address, for animating the on-screen club; backswing positive
```
Phone is gripped at the bottom with its top edge (+y) pointing at the floor, like a club.
Android and iOS report gravity with OPPOSITE SIGNS, so only use |gy|.
Hold still about 0.5 s pointing down -> armed (address orientation captured, everything relative to it).
Integrate gyro as a quaternion. Impact = the club axis passing back through address during the downswing.
`rate` = peak rotation rate perpendicular to the long axis (deg/s) in the downswing. `power` = rate/fullRate, 0..1.1.
`faceDeg` = twist about +y at impact relative to address; positive = face open = ball goes RIGHT.
Works for left- and right-handed swings. Never emits a swing for walking about, lowering the phone, or a slow return.

## js/course.js (pure, no DOM)
```js
HOLES: [{ name, par, tee:{x,z}, cup:{x,z}, bounds:{minX,maxX,minZ,maxZ}, trees:[{x,z,h}], water:[...], bunkers:[...] }] // 3 holes
surfaceAt(hole, x, z) // 'tee'|'fairway'|'rough'|'bunker'|'green'|'water'|'out'
heightAt(hole, x, z)  // metres, smooth; greens nearly flat; water is level and in a dip
```
## js/physics.js (pure, no DOM)
```js
CLUBS: { driver, iron, wedge, putter }      // {id, name, carry, ...}
suggestClub(hole, pos) ; suggestAim(hole, pos)
launch({ hole, pos:{x,y,z}, club, power, faceDeg, aim }) // -> ball state {x,y,z,vx,vy,vz,spin..., mode:'fly'|'roll'|'rest'|'holed'|'water'|'out'}
stepBall(hole, ball, dt)                     // mutates; fixed 1/120 s steps; ball.events gets 'bounce','splash','holed','tree'
```
## js/rules.js (pure, no DOM)
```js
createGame(players)  // players: [{id,name,color}]
// game: {phase:'lobby'|'ready'|'flight'|'result'|'holeOver'|'gameOver', holeIndex, turn, players:[{id,name,color,pos,strokes,scores:[],done,club,aim,connected}], message}
currentPlayer(game); startGame(game); addPlayer(game,p); setConnected(game,id,bool)
setClub(game,id,club); nudgeAim(game,id,delta)
applySwing(game,id,{power,faceDeg}) // -> ball | null when it is not that player's turn or phase is not 'ready'
finishShot(game, ball)  // adds penalties, picks the next turn (farthest from cup), moves the phase on
advance(game)           // result->ready, holeOver->next hole or gameOver, gameOver->new game
```
Water/out = +1 penalty and replay from the previous spot. Pick up at par+5. Disconnected players are skipped.
`game` is plain JSON.

## js/scene.js (Three.js; browser only)
```js
const view = createScene(canvas)
view.setHole(hole)
view.update({ ball:{x,y,z,mode}|null, player:{pos,color,club,aim}, others:[{pos,color}], phase, swingAngle, dt })
view.resize()
```
Blocky, colourful characters (Roblox-like). Camera sits behind the ball at address and follows it in flight.

## js/net.js
```js
host({ onOpen(code), onPhone(phone), onWatcher(w), onError })  // phone: {id, send(msg), on(msg)=>, onClose()=>}
joinAsPhone(code, { name, id, onOpen, onMessage, onClose })    // -> {send(msg), close()}
joinAsWatcher(code, { onMessage, onClose })
```
Messages, phone -> host: `{t:'hello',name,id}` `{t:'swing',seq,power,rate,faceDeg}` `{t:'pose',angle,state}` (~20 Hz)
`{t:'club',club}` `{t:'aim',delta}` (radians) `{t:'start'}` `{t:'next'}`
Host -> phone: `{t:'you',color,name}` `{t:'state', phase, yourTurn, turnName, club, clubs:[{id,name}], distance, par, hole, strokes, message}` `{t:'swingAck',seq}` `{t:'impact',quality}`
Host -> watcher: `{t:'snap', game, ball, swingAngle}`

## Addition: avatars and wind
`js/avatar.js` (done): `AVATAR_OPTIONS`, `COLOR_PARTS`, `randomAvatar()`, `cleanAvatar(raw)`. An avatar is a flat object, one value per part.
Phone: `hello` carries `avatar`; `{t:'avatar',avatar}` updates it later (allowed in the lobby and between shots). joinAsPhone takes `avatar` too.
Players in `game.players` carry `avatar` and rules must preserve it, including into a new game.
`js/scene-character.js`: `createCharacter(avatar, color) -> {group, setAvatar(avatar), pose(swingAngle, club), dispose()}` and
`createAvatarPreview(canvas) -> {setAvatar(avatar), resize(), dispose()}` (slowly turning character, transparent background; used by the phone page).
scene `update`: `player` and every entry of `others` also has `avatar` and `id`; there is also `wind`.
`game.wind = {x, z}` in m/s (direction the wind blows TOWARD), 0-7 m/s, newly picked for each hole by rules (`createGame(players, {random})`). `launch({..., wind})`; no effect on putts.

## Decision: phones
The controller runs on iPhones and Android phones. Android's gravity is flipped to the iPhone's sign in `onMotion`, so detectors only know one convention. Tablets, TVs and computers are big screens (`?screen` forces that on a phone).
