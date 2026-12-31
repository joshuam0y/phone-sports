// Easy to start, worth getting good at: help for somebody who keeps missing, and a reward for good timing in a row. Volleyball and badminton. Pure.
// Help only makes the moment to hit longer and the ball that comes to them slower. Time itself never slows down, and hard mode has none of it.
import { add, most } from '../tally.js';

/** window: how much longer the moment to hit gets with full help, slow: how much longer the ball is on its way. from: misses in a row before it starts. */
export const HELP = { from: 2, window: 0.35, slow: 0.22 };
const FIRE = { from: 2, full: 5 }; // good timing this often in a row: the shots get stronger

/** They missed a ball they could have had. */
export function missed(p, hard = false) {
  p.row = 0; p.misses = (p.misses ?? 0) + 1;
  if (!hard && p.misses >= HELP.from) p.help = Math.min(1, (p.help ?? 0) + 0.5);
}
/** They hit it: 'perfect' makes the row longer, 'good' keeps it, 'poor' ends it. Help fades with every hit, faster with good ones. Returns the row. */
export function hit(p, how) {
  p.misses = 0; p.help = Math.max(0, (p.help ?? 0) - (how === 'poor' ? 0.2 : 0.35));
  p.row = how === 'perfect' ? (p.row ?? 0) + 1 : how === 'good' ? p.row ?? 0 : 0;
  if (how === 'perfect') { add(p, 'perfect'); most(p, 'perfectRow', p.row); }
  return p.row;
}
export const helpOf = (p) => (p && !p.bot ? p.help ?? 0 : 0);
/** 0 to 1: how much stronger their attacks are right now. */
export const fire = (p) => (p && !p.bot ? Math.max(0, Math.min(1, ((p.row ?? 0) - FIRE.from + 1) / (FIRE.full - FIRE.from + 1))) : 0);
/** The words with the row in them, the same on the big screen and the phone: "Perfect!" -> "Perfect x3!" */
export const withRow = (label, row = 0) => (label && row >= FIRE.from ? `${label.replace(/!$/, '')} x${row}!` : label);
