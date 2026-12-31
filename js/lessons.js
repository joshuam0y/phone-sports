// How to hold the phone, sport by sport: the words, and the movement the little player makes with them.
// Pure data and maths, no DOM and no 3D (coach.js draws it). test/lessons.test.js checks it.
//
// A frame is {at: seconds, step: which line is lit, h: right hand, o: left hand, top: where the top of the phone points,
// scr: where its screen faces, turn, lean, thumb: the button is held}. Player space: +z ahead, y up, the right hand is at -x.
// Left-handers get the mirror image.
import { sportById } from './catalog.js';

const F = (at, step, h, top, scr, more = {}) => ({ at, step, h, top, scr, ...more });
const BOTH = { both: true };

export const LESSONS = {
  golf: {
    title: 'Golf swing', view: 'front', ball: true,
    steps: ['Grip the bottom edge with both hands, top pointing at the floor.', 'Hold still until your phone says Ready.', 'Turn back, then swing down and through.'],
    frames: [
      F(0, 0, [-0.03, 0.8, 0.4], [0, -1, 0.12], [0, 0, 1], { ...BOTH, lean: 0.25 }), F(2.6, 1, [-0.03, 0.8, 0.4], [0, -1, 0.12], [0, 0, 1], { ...BOTH, lean: 0.25 }),
      F(4, 2, [-0.03, 0.8, 0.4], [0, -1, 0.12], [0, 0, 1], { ...BOTH, lean: 0.25 }), F(5, 2, [-0.36, 1.2, 0.34], [-0.75, 0.65, 0], [0, 0, 1], { ...BOTH, lean: 0.2, turn: -0.6 }),
      F(5.3, 2, [-0.03, 0.8, 0.4], [0, -1, 0.12], [0, 0, 1], { ...BOTH, lean: 0.25 }), F(5.65, 2, [0.36, 1.3, 0.34], [0.7, 0.7, 0], [0, 0, 1], { ...BOTH, lean: 0.05, turn: 0.7 }), F(6.8, 2, [0.36, 1.3, 0.34], [0.7, 0.7, 0], [0, 0, 1], { ...BOTH, lean: 0.05, turn: 0.7 }),
    ],
  },
  racket: {
    title: 'Racket swing', view: 'back', tv: true,
    steps: ['Hold the bottom edge like a racket handle, top pointing up.', 'Forehand: arm back, then swing through as the ring closes.', 'Ball on your other side? Swing from there. That’s a backhand.'],
    frames: [
      F(0, 0, [-0.42, 1.08, 0.4], [0, 1, 0.1], [0, 0, -1]), F(2.6, 1, [-0.42, 1.08, 0.4], [0, 1, 0.1], [0, 0, -1]),
      F(3.4, 1, [-0.85, 1.05, -0.02], [-0.6, 0.8, -0.2], [0.35, 0, -1], { turn: -0.6 }), F(3.8, 1, [-0.85, 1.05, -0.02], [-0.6, 0.8, -0.2], [0.35, 0, -1], { turn: -0.6 }),
      F(4.1, 1, [-0.2, 1.2, 0.6], [-0.1, 0.9, 0.4], [0, 0, -1], { turn: 0.1 }), F(4.4, 1, [0.24, 1.42, 0.45], [0.6, 0.8, 0], [-0.5, 0, -0.9], { turn: 0.7 }), F(5.2, 1, [0.24, 1.42, 0.45], [0.6, 0.8, 0], [-0.5, 0, -0.9], { turn: 0.7 }),
      F(5.8, 2, [-0.42, 1.08, 0.4], [0, 1, 0.1], [0, 0, -1]), F(6.6, 2, [0.24, 1.12, 0.44], [0.75, 0.65, 0], [-0.4, 0, -1], { turn: 0.75 }), F(7, 2, [0.24, 1.12, 0.44], [0.75, 0.65, 0], [-0.4, 0, -1], { turn: 0.75 }),
      F(7.3, 2, [-0.3, 1.2, 0.62], [0, 0.9, 0.4], [0, 0, -1], { turn: 0.15 }), F(7.6, 2, [-0.88, 1.36, 0.2], [-0.7, 0.7, 0], [0.5, 0, -0.9], { turn: -0.3 }), F(8.6, 2, [-0.88, 1.36, 0.2], [-0.7, 0.7, 0], [0.5, 0, -0.9], { turn: -0.3 }),
    ],
  },
  volley: {
    title: 'Bump, set, spike', view: 'back', tv: true, teaches: 'racket',
    steps: ['Bump: scoop the phone up from low.', 'Set: push it up over your head.', 'Spike: flick it up to jump, then swing down.'],
    frames: [
      F(0, 0, [-0.3, 0.8, 0.45], [0, 0.4, 1], [0, 1, -0.4]), F(1.4, 0, [-0.3, 0.8, 0.45], [0, 0.4, 1], [0, 1, -0.4]), F(1.75, 0, [-0.28, 1.3, 0.6], [0, 0.95, 0.3], [0, 0.3, -1]), F(2.8, 0, [-0.28, 1.3, 0.6], [0, 0.95, 0.3], [0, 0.3, -1]),
      F(3.5, 1, [-0.36, 1.35, 0.35], [0, 1, 0.1], [0, 0, -1]), F(4.3, 1, [-0.36, 1.35, 0.35], [0, 1, 0.1], [0, 0, -1]), F(4.65, 1, [-0.34, 1.86, 0.3], [0, 1, 0.15], [0, 0, -1]), F(5.7, 1, [-0.34, 1.86, 0.3], [0, 1, 0.15], [0, 0, -1]),
      F(6.4, 2, [-0.36, 1.1, 0.42], [0, 1, 0.1], [0, 0, -1]), F(7, 2, [-0.36, 1.1, 0.42], [0, 1, 0.1], [0, 0, -1]), F(7.25, 2, [-0.42, 1.84, 0.05], [0, 1, -0.2], [0, 0, -1]), F(7.65, 2, [-0.42, 1.84, 0.05], [0, 1, -0.2], [0, 0, -1]),
      F(7.9, 2, [-0.25, 1.35, 0.7], [0, 0.3, 1], [0, 1, -0.3]), F(8.1, 2, [-0.15, 0.95, 0.6], [0, -0.3, 1], [0, 1, 0.3]), F(9.3, 2, [-0.15, 0.95, 0.6], [0, -0.3, 1], [0, 1, 0.3]),
    ],
  },
  bat: {
    title: 'Batting', view: 'front',
    steps: ['Both hands around the bottom edge, like a bat.', 'Bring it up by your back shoulder, top pointing up.', 'Swing level, right across, when the ring closes.'],
    frames: [
      F(0, 0, [-0.2, 1.12, 0.42], [-0.15, 1, 0], [0.2, 0, 1], BOTH), F(2.6, 1, [-0.2, 1.12, 0.42], [-0.15, 1, 0], [0.2, 0, 1], BOTH),
      F(3.4, 1, [-0.34, 1.3, 0.28], [-0.3, 1, -0.15], [0.3, 0, 1], { ...BOTH, turn: -0.5 }), F(4.4, 2, [-0.34, 1.3, 0.28], [-0.3, 1, -0.15], [0.3, 0, 1], { ...BOTH, turn: -0.5 }),
      F(4.7, 2, [0, 1.08, 0.52], [-0.3, 0.05, 1], [0, 1, 0], { ...BOTH, turn: 0.1 }), F(5, 2, [0.36, 1.18, 0.36], [1, 0.2, 0.1], [0, 1, 0], { ...BOTH, turn: 0.75 }), F(6.1, 2, [0.36, 1.18, 0.36], [1, 0.2, 0.1], [0, 1, 0], { ...BOTH, turn: 0.75 }),
    ],
  },
  throw: {
    title: 'Pitching', view: 'back', tv: true,
    steps: ['Hold the bottom edge, top up. Tap a square on your phone: your spot.', 'Bring your arm back.', 'Throw over, from the side, from below, or twist: all different pitches.'],
    frames: [
      F(0, 0, [-0.4, 1.12, 0.4], [0, 1, 0.1], [0, 0, -1]), F(0.8, 0, [-0.44, 1.12, 0.4], [-0.12, 1, 0.1], [0.3, 0, -1]), F(1.6, 0, [-0.34, 1.12, 0.4], [0.12, 1, 0.1], [-0.3, 0, -1]), F(2.6, 1, [-0.4, 1.12, 0.4], [0, 1, 0.1], [0, 0, -1]),
      F(3.4, 1, [-0.62, 1.55, -0.12], [0, 0.85, -0.5], [0, -0.5, -0.85], { turn: -0.5 }), F(4, 2, [-0.62, 1.55, -0.12], [0, 0.85, -0.5], [0, -0.5, -0.85], { turn: -0.5 }),
      F(4.3, 2, [-0.34, 1.5, 0.58], [0, 0.5, 0.85], [0, 0.85, -0.5], { turn: 0.25 }), F(4.55, 2, [-0.22, 1.12, 0.62], [0, -0.35, 0.95], [0, 0.95, 0.35], { turn: 0.4, lean: 0.2 }), F(5.7, 2, [-0.22, 1.12, 0.62], [0, -0.35, 0.95], [0, 0.95, 0.35], { turn: 0.4, lean: 0.2 }),
    ],
  },
  bowl: {
    title: 'Bowling', view: 'back', tv: true, palm: true,
    steps: ['Lay it along your palm, top at the screen, thumb on the button.', 'Keep holding and swing your arm back.', 'Swing forward and lift your thumb at the bottom.'],
    frames: [
      F(0, 0, [-0.42, 0.95, 0.42], [0, 0, 1], [0, 1, 0], { thumb: true }), F(2.8, 1, [-0.42, 0.95, 0.42], [0, 0, 1], [0, 1, 0], { thumb: true }),
      F(3.4, 1, [-0.44, 0.58, 0.12], [0, -0.95, 0.25], [0, 0.25, 0.95], { thumb: true, lean: 0.15 }), F(4, 2, [-0.44, 0.8, -0.44], [0, -0.65, -0.76], [0, -0.76, 0.65], { thumb: true, lean: 0.4, turn: -0.2 }),
      F(4.5, 2, [-0.42, 0.56, 0.2], [0, -0.9, 0.45], [0, 0.45, 0.9], { thumb: true, lean: 0.35 }), F(4.85, 2, [-0.36, 1.05, 0.66], [0, 0.35, 0.94], [0, 0.94, -0.35], { lean: 0.25, turn: 0.15 }), F(6, 2, [-0.36, 1.05, 0.66], [0, 0.35, 0.94], [0, 0.94, -0.35], { lean: 0.25, turn: 0.15 }),
    ],
  },
  shoot: {
    title: 'Shooting', view: 'back', tv: true,
    steps: ['Hold the bottom edge at your chest, screen toward you.', 'Flick the phone up: you jump.', 'At the top, flick it forward at the hoop. Don’t let go!'],
    frames: [
      F(0, 0, [-0.2, 1.1, 0.42], [0, 1, 0.05], [0, 0, -1]), F(2.6, 1, [-0.2, 1.04, 0.42], [0, 1, 0.05], [0, 0, -1]), F(2.9, 1, [-0.28, 1.62, 0.42], [0, 1, 0], [0, 0, -1]), F(3.8, 2, [-0.28, 1.66, 0.42], [0, 1, -0.05], [0, 0, -1]),
      F(4.1, 2, [-0.28, 1.68, 0.42], [0, 1, 0.1], [0, 0.1, -1]), F(4.35, 2, [-0.28, 1.78, 0.5], [0, 0.25, 0.95], [0, 0.95, -0.25]), F(5.5, 2, [-0.28, 1.78, 0.5], [0, 0.25, 0.95], [0, 0.95, -0.25]),
    ],
  },
  hoops: {
    title: 'Playing 1 on 1', view: 'back', tv: true,
    steps: ['You have the ball: pump the phone down, like a dribble, to run.', 'Swipe sideways: get past them, or steal the ball.', 'Flick up, then forward: shoot. Only forward: pass.'],
    frames: [
      F(0, 0, [-0.24, 1.15, 0.42], [0, 1, 0.05], [0, 0, -1]), F(0.5, 0, [-0.24, 0.95, 0.44], [0, 1, 0.15], [0, 0.1, -1]), F(0.9, 0, [-0.24, 1.15, 0.42], [0, 1, 0.05], [0, 0, -1]), F(1.3, 0, [-0.24, 0.95, 0.44], [0, 1, 0.15], [0, 0.1, -1]), F(1.7, 0, [-0.24, 1.15, 0.42], [0, 1, 0.05], [0, 0, -1]), F(2.1, 0, [-0.24, 0.95, 0.44], [0, 1, 0.15], [0, 0.1, -1]), F(2.6, 0, [-0.24, 1.15, 0.42], [0, 1, 0.05], [0, 0, -1]),
      F(3.4, 1, [-0.5, 1.12, 0.36], [-0.2, 1, 0], [0.2, 0, -1], { turn: -0.25 }), F(3.65, 1, [0.08, 1.12, 0.48], [0.2, 1, 0], [-0.2, 0, -1], { turn: 0.3 }), F(4.5, 1, [0.08, 1.12, 0.48], [0.2, 1, 0], [-0.2, 0, -1], { turn: 0.3 }),
      F(5.2, 2, [-0.24, 1.1, 0.42], [0, 1, 0.05], [0, 0, -1]), F(5.45, 2, [-0.28, 1.68, 0.4], [0, 1, 0], [0, 0, -1]), F(6.1, 2, [-0.28, 1.68, 0.42], [0, 1, 0.1], [0, 0.1, -1]), F(6.35, 2, [-0.28, 1.78, 0.5], [0, 0.25, 0.95], [0, 0.95, -0.25]), F(7.5, 2, [-0.28, 1.78, 0.5], [0, 0.25, 0.95], [0, 0.95, -0.25]),
    ],
  },
  dart: {
    title: 'Throwing a dart', view: 'back', tv: true, palm: true,
    steps: ['Hold it like a TV remote, top at the screen, thumb on the button.', 'Keep holding. The ring goes where you point.', 'Flick forward and lift your thumb. Don’t let go!'],
    frames: [
      F(0, 0, [-0.32, 1.25, 0.42], [0, 0.05, 1], [0, 1, 0], { thumb: true }), F(2.6, 1, [-0.32, 1.25, 0.42], [0, 0.05, 1], [0, 1, 0], { thumb: true }),
      F(3.1, 1, [-0.32, 1.27, 0.42], [-0.22, 0.2, 1], [0, 1, 0], { thumb: true }), F(3.7, 1, [-0.32, 1.25, 0.42], [0.22, -0.05, 1], [0, 1, 0], { thumb: true }), F(4.2, 2, [-0.32, 1.26, 0.42], [0, 0.1, 1], [0, 1, 0], { thumb: true }),
      F(4.7, 2, [-0.34, 1.4, 0.24], [0, 0.65, 0.75], [0, 0.75, -0.65], { thumb: true }), F(4.95, 2, [-0.3, 1.34, 0.66], [0, -0.2, 1], [0, 1, 0.2]), F(6, 2, [-0.3, 1.34, 0.66], [0, -0.2, 1], [0, 1, 0.2]),
    ],
  },
  bow: {
    title: 'Shooting an arrow', view: 'back', tv: true, palm: true,
    steps: ['Hold it like a TV remote, top pointing at the screen.', 'Hold the button down. The bow draws by itself.', 'The ring goes where you point. Keep still, then lift your thumb.'],
    frames: [
      F(0, 0, [-0.3, 1.25, 0.46], [0, 0.05, 1], [0, 1, 0]), F(2.4, 1, [-0.3, 1.25, 0.46], [0, 0.05, 1], [0, 1, 0], { thumb: true }), F(3.9, 2, [-0.3, 1.26, 0.46], [0, 0.05, 1], [0, 1, 0], { thumb: true }),
      F(4.5, 2, [-0.3, 1.28, 0.46], [-0.28, 0.25, 1], [0, 1, 0], { thumb: true }), F(5.2, 2, [-0.3, 1.25, 0.46], [0.25, -0.05, 1], [0, 1, 0], { thumb: true }), F(5.8, 2, [-0.3, 1.26, 0.46], [0, 0.12, 1], [0, 1, 0], { thumb: true }),
      F(6.6, 2, [-0.3, 1.26, 0.46], [0, 0.12, 1], [0, 1, 0]), F(7.8, 2, [-0.3, 1.26, 0.46], [0, 0.12, 1], [0, 1, 0]),
    ],
  },
  sword: {
    title: 'Swordplay', view: 'back', tv: true,
    steps: ['Hold the bottom edge like a sword, top toward the screen.', 'Swing it. The slash goes the way you swing.', 'Hold it still across your body to block. Don’t let go!'],
    frames: [
      F(0, 0, [-0.2, 1.1, 0.42], [0, 0.7, 0.75], [0, 0.75, -0.7]), F(2.4, 1, [-0.2, 1.1, 0.42], [0, 0.7, 0.75], [0, 0.75, -0.7]),
      F(3, 1, [-0.5, 1.35, 0.2], [-0.8, 0.6, 0.1], [0.1, 0, -1], { turn: -0.35 }), F(3.25, 1, [0.08, 1.15, 0.52], [0.8, -0.2, 0.55], [0, 1, 0.3], { turn: 0.35 }), F(3.8, 1, [-0.2, 1.1, 0.42], [0, 0.7, 0.75], [0, 0.75, -0.7]),
      F(4.3, 1, [-0.26, 1.6, 0.28], [0, 0.9, -0.4], [0, -0.4, -0.9]), F(4.55, 1, [-0.18, 1.05, 0.6], [0, -0.2, 1], [0, 1, 0.2], { lean: 0.12 }), F(5.1, 2, [-0.2, 1.1, 0.42], [0, 0.7, 0.75], [0, 0.75, -0.7]),
      F(5.5, 2, [-0.22, 1.35, 0.46], [1, 0.05, 0.1], [0, 0, -1]), F(7, 2, [-0.22, 1.35, 0.46], [1, 0.05, 0.1], [0, 0, -1]), F(7.4, 2, [-0.1, 1.1, 0.48], [0, 1, 0], [0, 0, -1]), F(8.8, 2, [-0.1, 1.1, 0.48], [0, 1, 0], [0, 0, -1]),
    ],
  },
  track: {
    title: 'Track & Field', view: 'back', tv: true,
    steps: ['Hold it in one hand, top pointing up.', 'Pump your arm back and forth, as if you were running.', 'Flick up to jump a hurdle, jump or throw. Don’t let go!'],
    frames: [
      F(0, 0, [-0.24, 1.05, 0.36], [0, 1, 0], [0, 0, -1]), F(2.2, 0, [-0.24, 1.05, 0.36], [0, 1, 0], [0, 0, -1]),
      F(2.6, 1, [-0.3, 1.0, 0.12], [0, 1, 0], [0, 0, -1]), F(2.9, 1, [-0.26, 1.12, 0.52], [0, 1, 0], [0, 0, -1]),
      F(3.2, 1, [-0.3, 1.0, 0.12], [0, 1, 0], [0, 0, -1]), F(3.5, 1, [-0.26, 1.12, 0.52], [0, 1, 0], [0, 0, -1]),
      F(3.8, 1, [-0.3, 1.0, 0.12], [0, 1, 0], [0, 0, -1]), F(4.1, 1, [-0.26, 1.12, 0.52], [0, 1, 0], [0, 0, -1]),
      F(4.6, 2, [-0.24, 1.05, 0.36], [0, 1, 0], [0, 0, -1]), F(5.0, 2, [-0.24, 1.45, 0.5], [0, 0.7, -0.7], [0, 0.7, 0.7]), F(5.8, 2, [-0.24, 1.05, 0.36], [0, 1, 0], [0, 0, -1]), F(7, 2, [-0.24, 1.05, 0.36], [0, 1, 0], [0, 0, -1]),
    ],
  },
  steer: {
    title: 'Driving a kart', view: 'back', tv: true, wheel: true,
    steps: ['Turn the phone sideways and hold both ends, like a wheel.', 'Tilt right to go right, left to go left. No gas needed.', 'Tap Drift in a turn to slide. Tap Item to use what you found.'],
    frames: [
      F(0, 0, [-0.17, 1.2, 0.44], [1, 0, 0], [0, 0.15, -1], { o: [0.17, 1.2, 0.44] }), F(2.6, 1, [-0.17, 1.2, 0.44], [1, 0, 0], [0, 0.15, -1], { o: [0.17, 1.2, 0.44] }),
      F(3.3, 1, [-0.15, 1.11, 0.44], [0.87, 0.5, 0], [0, 0.15, -1], { o: [0.15, 1.29, 0.44], turn: -0.08 }), F(4.1, 1, [-0.15, 1.11, 0.44], [0.87, 0.5, 0], [0, 0.15, -1], { o: [0.15, 1.29, 0.44], turn: -0.08 }),
      F(5, 1, [-0.15, 1.29, 0.44], [0.87, -0.5, 0], [0, 0.15, -1], { o: [0.15, 1.11, 0.44], turn: 0.08 }), F(5.8, 2, [-0.15, 1.29, 0.44], [0.87, -0.5, 0], [0, 0.15, -1], { o: [0.15, 1.11, 0.44], turn: 0.08, thumb: true }),
      F(6.6, 2, [-0.17, 1.2, 0.44], [1, 0, 0], [0, 0.15, -1], { o: [0.17, 1.2, 0.44] }), F(8, 2, [-0.17, 1.2, 0.44], [1, 0, 0], [0, 0.15, -1], { o: [0.17, 1.2, 0.44] }),
    ],
  },
  box: {
    title: 'Punching', view: 'back', tv: true,
    steps: ['Stand it up in your fist, like a flashlight. Clear a big space.', 'Hold it still in front of your chest to guard.', 'Punch forward, sideways or up. Hold tight!'],
    frames: [
      F(0, 0, [-0.22, 1.2, 0.4], [0, 1, 0], [0, 0, -1], { o: [0.24, 1.26, 0.36] }), F(2.6, 1, [-0.22, 1.2, 0.4], [0, 1, 0], [0, 0, -1], { o: [0.24, 1.26, 0.36] }),
      F(4, 2, [-0.22, 1.2, 0.4], [0, 1, 0], [0, 0, -1], { o: [0.24, 1.26, 0.36] }), F(4.2, 2, [-0.14, 1.32, 0.68], [0, 1, 0.15], [0, 0, -1], { o: [0.24, 1.26, 0.36], turn: 0.35 }), F(4.6, 2, [-0.22, 1.2, 0.4], [0, 1, 0], [0, 0, -1], { o: [0.24, 1.26, 0.36] }),
      F(5, 2, [-0.62, 1.2, 0.3], [0, 1, 0], [0.3, 0, -1], { o: [0.24, 1.26, 0.36], turn: -0.3 }), F(5.25, 2, [0.04, 1.3, 0.56], [0, 1, 0], [-0.8, 0, -0.6], { o: [0.24, 1.26, 0.36], turn: 0.6 }), F(5.7, 2, [-0.22, 1.2, 0.4], [0, 1, 0], [0, 0, -1], { o: [0.24, 1.26, 0.36] }),
      F(6, 2, [-0.24, 0.98, 0.36], [0, 1, 0], [0, 0, -1], { o: [0.24, 1.26, 0.36], lean: 0.15 }), F(6.25, 2, [-0.18, 1.62, 0.5], [0, 1, -0.1], [0, 0, -1], { o: [0.24, 1.26, 0.36] }), F(7, 2, [-0.22, 1.2, 0.4], [0, 1, 0], [0, 0, -1], { o: [0.24, 1.26, 0.36] }),
    ],
  },
  disc: {
    title: 'Throwing a frisbee', view: 'back', tv: true, palm: true,
    steps: ['Hold the phone flat, screen up, like a frisbee.', 'Tilt it left or right: your line on the big screen bends that way.', 'Flick it sideways to throw. Don’t let go!'],
    frames: [
      F(0, 0, [-0.24, 1.08, 0.44], [0, 0, 1], [0, 1, 0]), F(2.4, 1, [-0.24, 1.08, 0.44], [0, 0, 1], [0, 1, 0]), F(3.2, 1, [-0.24, 1.08, 0.44], [0, 0, 1], [-0.5, 0.87, 0]), F(4.2, 1, [-0.24, 1.08, 0.44], [0, 0, 1], [0.5, 0.87, 0]), F(4.8, 2, [-0.24, 1.08, 0.44], [0, 0, 1], [0, 1, 0]),
      F(5.4, 2, [0.1, 1.06, 0.4], [0.9, 0, 0.45], [0, 1, 0], { turn: 0.5 }), F(5.65, 2, [-0.6, 1.16, 0.4], [-0.8, 0, 0.6], [0, 1, 0], { turn: -0.4 }), F(6.8, 2, [-0.6, 1.16, 0.4], [-0.8, 0, 0.6], [0, 1, 0], { turn: -0.4 }),
    ],
  },
  slide: {
    title: 'Air hockey', view: 'back', tv: true, palm: true,
    steps: ['Lay your phone flat in your hand, screen up.', 'Slide your thumb. Your paddle on the big screen moves the same way.', 'Push the puck into the other goal. Lift your thumb to guard.'],
    frames: [
      F(0, 0, [-0.2, 1.1, 0.42], [0, 0.35, 0.94], [0, 0.94, -0.35]), F(2.4, 1, [-0.2, 1.1, 0.42], [0, 0.35, 0.94], [0, 0.94, -0.35], { thumb: true }),
      F(3.4, 1, [-0.22, 1.1, 0.42], [-0.04, 0.35, 0.94], [0, 0.94, -0.35], { thumb: true }), F(4.4, 1, [-0.18, 1.1, 0.42], [0.04, 0.35, 0.94], [0, 0.94, -0.35], { thumb: true }),
      F(5.2, 2, [-0.2, 1.1, 0.42], [0, 0.35, 0.94], [0, 0.94, -0.35], { thumb: true }), F(5.5, 2, [-0.2, 1.12, 0.45], [0, 0.35, 0.94], [0, 0.94, -0.35], { thumb: true }), F(7, 2, [-0.2, 1.1, 0.42], [0, 0.35, 0.94], [0, 0.94, -0.35]),
    ],
  },
  run: {
    title: 'Run and jump', view: 'back', tv: true, palm: true,
    steps: ['Hold the phone sideways or upright, as you like.', 'Left thumb on the stick: push it where you want to go.', 'Right thumb on JUMP. Hold it longer to jump higher.'],
    frames: [
      F(0, 0, [-0.2, 1.1, 0.42], [0, 0.35, 0.94], [0, 0.94, -0.35]), F(2.4, 1, [-0.2, 1.1, 0.42], [0, 0.35, 0.94], [0, 0.94, -0.35], { thumb: true }),
      F(4.4, 1, [-0.2, 1.1, 0.42], [0, 0.35, 0.94], [0, 0.94, -0.35], { thumb: true }), F(5, 2, [-0.2, 1.1, 0.42], [0, 0.35, 0.94], [0, 0.94, -0.35]),
      F(5.3, 2, [-0.2, 1.12, 0.42], [0, 0.35, 0.94], [0, 0.94, -0.35], { thumb: true }), F(7, 2, [-0.2, 1.1, 0.42], [0, 0.35, 0.94], [0, 0.94, -0.35]),
    ],
  },
  point: {
    title: 'Pin the Tail', view: 'back', tv: true, teaches: 'hunt',
    steps: ['Hold it like a TV remote, top pointing at the screen.', 'Your tail goes where you point. Remember where the ring is.', 'It gets dark and the picture moves. Find the spot, then tap your phone.'],
    frames: [
      F(0, 0, [-0.22, 1.15, 0.46], [0, 0.1, 1], [0, 1, 0]), F(2.4, 1, [-0.22, 1.15, 0.46], [0, 0.1, 1], [0, 1, 0]),
      F(3.2, 1, [-0.3, 1.18, 0.46], [-0.35, 0.1, 0.93], [0, 1, 0]), F(4.2, 1, [-0.14, 1.2, 0.46], [0.35, 0.1, 0.93], [0, 1, 0]),
      F(5.2, 2, [-0.22, 1.15, 0.46], [0, 0.1, 1], [0, 1, 0]), F(7, 2, [-0.22, 1.15, 0.46], [0, 0.1, 1], [0, 1, 0]),
    ],
  },
  rod: {
    title: 'Fishing', view: 'back', tv: true,
    steps: ['Hold the bottom edge, top pointing up, like a fishing rod.', 'Flick forward to cast, then wait. Pull up when your phone says PULL UP!', 'Circle to reel, tilt against the fish. Stop when it says Stop!'],
    frames: [
      F(0, 0, [-0.24, 1.05, 0.42], [0, 1, 0], [0, 0, -1]), F(2.4, 1, [-0.24, 1.05, 0.42], [0, 1, 0], [0, 0, -1]),
      F(3, 1, [-0.3, 1.3, 0.2], [0, 0.8, -0.6], [0, 0.6, 0.8]), F(3.35, 1, [-0.2, 1.1, 0.6], [0, 0.55, 0.84], [0, 0.84, -0.55]), F(4.2, 1, [-0.24, 1.05, 0.42], [0, 1, 0], [0, 0, -1]),
      F(4.8, 2, [-0.2, 1.2, 0.46], [0, 1, 0], [0, 0, -1]), F(5.3, 2, [-0.3, 1.1, 0.46], [0, 1, 0], [0, 0, -1]), F(5.8, 2, [-0.24, 1.0, 0.46], [0, 1, 0], [0, 0, -1]), F(6.3, 2, [-0.18, 1.1, 0.46], [0, 1, 0], [0, 0, -1]), F(7.6, 2, [-0.24, 1.05, 0.42], [0, 1, 0], [0, 0, -1]),
    ],
  },
  hunt: {
    title: 'Hunting', view: 'back', tv: true,
    steps: ['Point your phone at the big screen. Upright or sideways, both work.', 'Move the phone to aim.', 'Tap your phone to shoot. Don’t shoot the ones with a heart.'],
    frames: [
      F(0, 0, [-0.22, 1.15, 0.46], [0, 0.1, 1], [0, 1, 0]), F(2.4, 1, [-0.22, 1.15, 0.46], [0, 0.1, 1], [0, 1, 0]),
      F(3.2, 1, [-0.24, 1.22, 0.46], [0, 0.4, 0.92], [0, 0.92, -0.4]), F(4.2, 1, [-0.16, 1.15, 0.46], [0.3, 0.1, 0.95], [0, 1, 0]),
      F(5, 2, [-0.22, 1.15, 0.46], [0, 0.1, 1], [0, 1, 0]), F(5.6, 2, [-0.22, 1.15, 0.46], [0, 0.1, 1], [0, 1, 0]), F(5.8, 2, [-0.22, 1.18, 0.46], [0, 0.35, 0.94], [0, 0.94, -0.35]), F(6.1, 2, [-0.22, 1.15, 0.46], [0, 0.1, 1], [0, 1, 0]), F(7, 2, [-0.22, 1.15, 0.46], [0, 0.1, 1], [0, 1, 0]),
    ],
  },
};

LESSONS.karate = { ...LESSONS.box, title: 'Martial arts', teaches: 'box', steps: ['Stand it up in your fist, like a flashlight. Clear a big space.', 'Hold it still in front of your chest to block.', 'Forward is a punch, across is a chop, up is a kick.'] };
LESSONS.snow = { ...LESSONS.steer, title: 'Riding the snow', teaches: 'steer', steps: ['Turn the phone sideways and hold both ends, like a wheel.', 'Tilt right to go right, left to go left. Tap anywhere to jump.', 'Snowboard: flick the phone toward you off a ramp for a trick.'] };
LESSONS.wake = { ...LESSONS.steer, title: 'Wakeboarding', teaches: 'steer', steps: ['Turn the phone sideways and hold both ends, like a wheel.', 'Tilt toward the white wave. On top, flick the phone toward you.', 'Hold the phone level to land. Every trick is points.'] };
LESSONS.dash = { ...LESSONS.run, teaches: 'run', steps: ['Left thumb on the stick: push it right to run.', 'Right thumb on JUMP. Hold it longer to jump higher.', 'Run into a gift box, then tap the big pink button to use it.'] };

/** Which lessons a sport needs, in order. The home run derby has no pitching. */
export function lessonsFor(sportId, mode) {
  const sport = sportById(sportId);
  if (!sport) return [];
  if (sportId === 'baseball') return mode === 'derby' ? ['bat'] : ['bat', 'throw'];
  if (sportId === 'basketball') return ['one', 'two', 'mates'].includes(mode) ? ['shoot', 'hoops'] : ['shoot'];
  if (sportId === 'volleyball') return ['volley'];
  if (sportId === 'dash') return ['dash'];
  if (sportId === 'snow' || sportId === 'wake') return [sportId];
  if (sportId === 'karate') return ['karate'];
  return [sport.inputs[0] ?? 'golf'];
}

/** What somebody has learned after seeing it. Each sport counts once, and so does each new part of it. */
export const lessonKeys = (sportId, mode) => lessonsFor(sportId, mode).map((kind) => `${sportId}/${kind}`);

/** The two frames around a moment of the loop, and how far it is between them (eased). */
export function momentOf(lesson, seconds) {
  const { frames } = lesson, t = seconds % frames.at(-1).at;
  let i = 0;
  while (i < frames.length - 2 && frames[i + 1].at <= t) i++;
  const a = frames[i], b = frames[i + 1], u = Math.max(0, Math.min(1, (t - a.at) / (b.at - a.at)));
  return { a, b, k: u * u * (3 - 2 * u), step: a.step };
}
