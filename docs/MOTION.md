# Motion: is it the movement of the real game?

How each sport was checked: a jointed arm (`test/arm-model.js`: trunk, shoulder, elbow, forearm, wrist) performs the stroke, for a right- and a
left-hander, and becomes gyro and accelerometer readings for the real detectors. **It is a model, not recordings of people.** The speeds are plausible for a relaxed
adult in a living room; no published figures for casual players were found. `fullRate` (the turn speed that counts as 100%) is therefore an estimate, and
"Swing strength" in Settings scales it. Turn it into fact by playing: the numbers are `RACKETS` and `TUNING` in `js/motion.js`.

Everywhere: easy first. Direction comes from the path of the hand, a small twist of the wrist costs little, and a left-hander gets the mirror image, on screen too.

| Sport | Real motion | How to hold the phone | What is measured | What changed |
|---|---|---|---|---|
| Golf, full swing | Turn away, over the top, back through the ball | Bottom edge, top at the floor | Angle and speed in the plane of the player's own backswing; hit where it comes back through address | Detector was right and is unchanged (it is not harder). The golfer on screen now stands on the other side for a left-hander |
| Golf, wedge | The same, half as far | The same | The same, with a smaller smallest backswing | Unchanged |
| Golf, putter | A pendulum from the shoulders | The same | The same, slow and small; power scaled for putting | Unchanged |
| Tennis | Low to high across the body; serve from behind the head | Like a racket handle, top up | Peak turn, the side it comes from, lift, topspin or slice; `over` for serve and smash | Serves with a racket drop were taken for forehands. The game now says when it expects a serve. Full at 1100 deg/s |
| Pickleball | Compact drives, soft dinks, underhand serve | The same | The same | Dinks were often missed (backhand 54 to 70% felt). Smaller smallest swing; the serve is a real underhand one, on screen too. Full at 880 |
| Badminton | Wrist whip overhead, flat drives, low short serve | The same | The same | Flat drives were hardly felt (13 to 16%). Upright strokes carried round by the arm now count; an upward overhead is a clear, not a smash; underhand serve. Full at 1000 |
| Table tennis | Short strokes from the elbow | The same | The same, never overhead | Most drives were read as overhead and small forehands not felt at all. Overhead is off, the smallest stroke is much smaller. Full at 950 |
| Baseball, batting | Off the shoulder, then level round the body | Both hands, top up behind the shoulder | Turn round the vertical, the right way round, at its peak | Easier: full at 1150 (was 1300), a slightly tilted swing counts |
| Baseball, pitching | Over the shoulder, wrist last | Bottom edge, top up | Peak of the forward flick, spin of the wrist | Left-handed pitchers now throw with the left arm on screen |
| Bowling | Pendulum back, then forward, let go at the bottom | Along the palm, thumb on the button | Speed of the forward swing around the moment the thumb lifts, wrist turn, direction | Later thumbs forgiven (260 ms, was 170), a small wrist turn no longer hooks, a backswing cannot be a release. Left-handers mirrored |
| Basketball | Up from the chest, wrist over the top | Bottom edge in front of the chest, screen to you | `shoot`: peak of the forward-over turn after the arm rises. With a flick up first (`leap`) it is a jump shot, best at the top | New. The first shot tells the game how hard this player flicks; after that being steady counts |
| Basketball 1 on 1, 2 on 2 | Pump down to dribble, flick up then forward to shoot, swipe to steal or get past, arm up to block | As above | `hoops` (js/motion-hoops.js): `pump`, `swipe` with its side, `leap`, `shoot` | A pump never shoots: a shot needs the flick up first |
| Darts | Steady, forearm forward, let go | Like a TV remote, thumb on the button | `dart`: tilt while the button is held moves the aim; the aim is read from before the flick, so the flick does not spoil it | New. A flick with the thumb still down is a throw as well |
| Frisbee | Drawn across the body, then a snap of the wrist round to the front | Flat, screen up, top at the screen | `disc`: peak of the turn round the upright axis, with or without drawing back; the bend is the sideways tip from before the arm moved | New. Backhand, forehand, either hand; tilting to aim never throws |
| Air hockey | Pushing a paddle about | Flat in the hand, screen up | `slide`: no motion at all, the thumb on the screen is the paddle | New. Lift the thumb and the paddle guards the goal |
| Karts | Turning a steering wheel | Sideways, a hand at each end | `steer`: which way is up in the plane of the screen, made quick with the gyro; full at 38 deg, straight within 2.5 | New. Either way round works; held upright it goes straight and says so |
| Boxing, jab | Fist straight out | Upright in the fist like a torch | `box`: speed of the fist from the accelerometer, forward | New. Pulling the fist back is not a second punch |
| Boxing, hook | Round from the side with a turning body | The same | The same, with a turn round the vertical toward the other side | New |
| Boxing, uppercut | Down a little, then drive up | The same | The same, upward | New |
| Boxing, guard | Fists up and still | The same | Upright and still for 0.2 s | New. Told to the game only when it changes |
| Archery | Draw to the chin, settle, let go | Like a TV remote, thumb on the button | `bow`: holding the button draws the bow (no pull needed: players never did it), tilt aims once it is drawn, steadiness from the trembling, thumb up is the release | New. The pull itself does not move the aim |
| Swordplay, slash | Wind up, then cut through | Bottom edge, top toward the screen | `sword`: which way the tip travels, told about 30 ms after the swing gets fast, so before its peak; the power is an estimate | New. The slower way back is not a second slash, a fast left-right-left is three |
| Swordplay, block | The blade held across the body | The same | Still for 0.11 s and lying across the front, with its direction | New. A blade that points at the screen is just ready |

## Results with the model
Strokes felt: tennis 100%, pickleball 92 to 100%, badminton 95 to 100%, table tennis 92 to 100%; the right side at least 95%. Jabs 88 to 100%, hooks 95 to 100%,
uppercuts 100%, the right punch at least 97% when single and over 90% in combinations. Golf: driver, wedge and putter 37 to 40 of 40 at two speeds, both hands.

Sword: all slashes felt, 80 to 100% within 45 degrees of where the tip really went, in eight directions with both hands; left-right-left told as three in 18 of 20. An upward wind-up that is very fast can count as a slash (2 in 160).

False alarms that are left: walking about while reading the phone gave a "punch" in 5 of 30 tries of 8 s, lowering the phone in 3 of 30. Both only matter while a round runs.

## Only a real phone can tell
Real speeds and so every `fullRate`; how long real thumbs take to lift; whether an iPhone's accelerometer keeps up with a hard punch (it is limited to a few g on some
phones); whether 60 readings a second are steady in a warm phone; how tired an arm gets; whether the grip is safe. Boxing asks for a strap or a grippy case and clear space for that reason.
