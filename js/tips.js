// What the "get ready" screen says besides how to hold the phone. Pure data. test/tips.test.js checks it.
import { lessonsFor } from './lessons.js';

// One rule for the whole game: only press when you hold something that you let go of.
const PRESS = {
  bowl: 'Press and hold, then let go', dart: 'Press and hold, then let go', bow: 'Press and hold, then let go',
  steer: 'Tilt to steer. Tap the big buttons', snow: 'Tilt to steer. Tap to jump', run: 'Left thumb runs, right thumb jumps', dash: 'Left thumb runs, right thumb jumps', board: 'Tap ROLL. Then left thumb runs, right thumb jumps', slide: 'Slide your thumb on the screen', disc: 'No pressing. Tilt, then flick sideways', shoot: 'No pressing. Flick up, then forward', hoops: 'No pressing. Pump, swipe and flick', throw: 'No pressing. Just throw', box: 'No pressing. Just punch', karate: 'No pressing. Punch, chop, kick', sword: 'No pressing. Just slash', track: 'No pressing. Just pump and flick',
};
/** Does this motion need a thumb on the screen? In words, for one lesson. */
export const pressWords = (kind) => PRESS[kind] ?? 'No pressing. Just swing';
export const pressFor = (sport, mode) => pressWords(lessonsFor(sport, mode)[0]);

export const TIPS = {
  golf: ['The mark on the power bar shows how hard to swing.', 'Pick a shorter club instead of swinging softly.', 'Check the wind arrow, then aim a little into it.', 'Putting? Keep your swing short and smooth.'],
  tennis: ['Swing as the ring closes, not before.', 'Ball on your other side? A backhand is stronger there.', 'On your serve, swing at the top of the toss.', 'A calm swing on time beats a hard one that is late.', 'Swing a little early or late to aim your shot.'],
  pickleball: ['Serve from below, like tossing a ball underhand.', 'Soft shots near the net are hard to attack.', 'Backhands are quick here. Keep your wrist relaxed.', 'Swing a little early or late to aim your shot.'],
  badminton: ['Flick up to jump, then swing down: a jump smash!', 'Reach up and smash when the shuttle floats high.', 'It slows down a lot in the air, so wait for it.', 'A light flick is enough near the net.', 'Swing a little early or late to aim your shot.'],
  tabletennis: ['Small swings. This is all in the wrist.', 'Get back to ready right after every hit.', 'Swing across the ball from the side it comes to.', 'Swing a little early or late to aim your shot.'],
  volleyball: ['Spike: flick up to jump, then swing down.', 'Swing as the ring closes. Too early? Just swing again.', 'At the net? Flick up to block their spike.', 'Turn left or right, then jump, to aim your spike.', 'Swing faster for a power spike. A soft one drops short.', 'Big serve: flick up to jump, then swing down.'],
  baseball: ['Swing when the ring closes on the ball.', 'Swing a little upward for a home run.', 'Let the bad pitches go by.'],
  bowling: ['Let go at the bottom of your swing.', 'Turn your wrist as you let go to curve the ball.', 'A smooth swing works better than a hard one.'],
  basketball: ['Contest: a normal ball is 1 point. Striped money balls are 2.', 'Contest: pick a rack you like. All its balls count double.', 'A harder flick goes farther. A softer one falls short.', 'Flick forward at the top of your jump. It is steadier there.', '1 on 1: get past them first. A crowded shot is hard.', '1 on 1: jump right at the rim for a dunk.', '1 on 1: swipe when the ball glows.'],
  darts: ['Get the ring on it first. Then any flick will do.', 'Hit with all three darts for 30 extra points.', 'Golden balloons are small, but worth 50.', 'On the real board, the triple ring beats the bullseye.'],
  karate: ['Do the move when the ring touches the sign.', 'Punch goes forward, a chop goes across, a kick goes up.', 'For a block, hold the phone upright and keep still.', 'Many right moves in a row give extra points.', 'The harder you swing, the more boards break.'],
  boxing: ['Hold the phone up by your chin to block.', 'Wait for the wind-up, block it, then hit back.', 'Mix straight punches, hooks and uppercuts.', 'Knocked down? Shake the phone before the count is ten.'],
  sword: ['Flat blade stops a chop. Upright stops a side cut.', 'A clean block makes them dizzy. Hit back!', 'Mix your directions for a combo!', 'Their guard is up? Slash along their blade.', 'Fight: one big swing beats five little ones.', 'Fight: hits and blocks fill your bar. Full? Swing big!', 'Fight: a super hit breaks any block. Hit first to stop it!'],
  karts: ['Tap Drift in a turn, then steer straight for a boost.', 'Tap Drift just before Go! for a rocket start.', 'Tap Drift in the air off a ramp for a boost.', 'Leading? Keep a bubble shield for later.', 'Aim for the glowing arrows on the road.', 'Every track has a shortcut. Look for the signs.', 'Big jump: flick the phone toward you for a flip and a boost.', 'Rings on the road? A rock lands there. Steer around it.', 'Low gravity: long jumps. Flip as soon as you fly.', 'Swinging moons are low in the middle. Take the side.', 'Far behind? You may find a flamingo. It drives for you!', 'Three ducks around you catch three hits.', 'Battle: drop a trap when someone is behind you.', 'Fishing line: it pulls you to the kart in front.'],
  snow: ['Ride through the gates. Each one makes you faster.', 'Tap once more in the air for a trick. Land it for a boost.', 'Jump over the striped logs. Go round everything tall.', 'It is slow at the side. Stay between the markers.', 'Behind? You ride a little faster until you catch up.'],
  frisbee: ['The dotted line shows where it will fly.', 'Two rings in one throw? The second counts double.', 'Any normal flick is strong enough. Aim matters more.', 'Disc golf: tilt a little into the wind.', 'A tree in the way? Tilt and bend it around.'],
  tower: ['Stand under the next floor and hold JUMP to go through it.', 'Pink pads throw you two floors up.', 'Purple floors fall a moment after you land. Jump on!', 'The water is slow at first. Get a good start.', 'A bubble lifts you out of the water once.'],
  dash: ['Hold JUMP to jump higher.', 'Jump on the creatures. They bounce you up.', 'In a bubble? Tap JUMP to pop out next to the others.', 'A big coin counts five.', 'A star makes everybody fast, and nothing can hurt you.', 'First at the flag gets 10 extra coins.'],
  party: ['Falling tiles: do not stand still. Jump over the holes.', 'Coin grab: the big coin on a box counts three.', 'Tag: you glow? Touch somebody and they are it.', 'Hot ball: the faster it beats, the sooner it pops.', 'Jump on a box when somebody is after you.'],
  board: ['The chest is worth 10 coins. Walking onto it is enough.', 'A spring sends you 3 on, a wave 3 back.', 'The magnet takes coins from whoever is in front.', 'The last party game pays double. Never give up!', 'Winning the party game is worth more than most spaces.'],
  race: ['Jump just before the edge. A little late still counts.', 'Hold JUMP to jump higher.', 'The dark spot under you shows where you will land.', 'Tiles fall a moment after you step on them. Keep going!', 'The golden stones are the quick way, if you dare.'],
  airhockey: ['Stay in front of your goal, then strike.', 'Push through the puck for a fast shot.', 'Bounce it off the side wall to get past them.', 'Lift your thumb and your paddle guards the goal.', 'The last 45 seconds have two pucks!'],
  donkey: ['Look where the ring is on the animal. The picture moves in the dark.', 'The bright line shows where the picture is now.', 'Lost? Wait a little. You get one quick peek.'],
  fishing: ['Cast farther to find bigger fish.', 'Wait for PULL UP! A nibble is not the bite.', 'Tilt away from a pulling fish. Stop when the line is red.'],
  hunting: ['Hit five in a row and your points double.', 'Pop the purple balloons: they hold a surprise.', 'Don’t shoot the ones with a pink heart.', 'Shoot the pinecones before they reach the cart.'],
  track: ['Pump faster to run faster. Keep a steady beat.', 'Wait for the bang before you start.', 'Flick up right at the board or the hurdle.', 'Shot put: one, two, push on the big beat!', 'Javelin: run, then throw at the line.', 'Discus: spin around, then throw on green.'],
  archery: ['Hold until the bow is fully drawn.', 'Aim a little into the wind.', 'Let go gently. A sudden move throws it off.'],
};
/** A different tip every time: n is any number that goes up. */
export const tipOf = (sport, n) => { const list = TIPS[sport] ?? ['Make sure you have room, and hold on tight.']; return list[Math.abs(Math.floor(n)) % list.length]; };
