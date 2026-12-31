// Reactions and short messages between players. Shared by the phone page and the big screen.
export const REACTIONS = ['Nice!', 'Wow!', 'Haha', 'Let’s go!', 'Oh no', 'So good'];
export const QUICK = ['Nice shot!', 'So close!', 'Oops', 'Hurry up!', 'My turn next', 'Good game!'];
export const MAX_TEXT = 60;

export function cleanText(raw) {
  // Control and direction-override characters could garble the screen.
  return typeof raw === 'string' ? Array.from(raw.slice(0, 400).replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim()).slice(0, MAX_TEXT).join('') : '';
}

/** For people who only watch a game. */
export const FAN = { burst: 1, every: 6000 };

/** Allows short bursts, then about one message every 1.2 s. */
export function createLimiter({ burst = 5, every = 1200 } = {}) {
  let tokens = burst;
  let last = 0;
  return (now) => {
    tokens = Math.min(burst, tokens + (now - last) / every);
    last = now;
    if (tokens < 1) return false;
    tokens--;
    return true;
  };
}

/**
 * Where a cheer goes up while the results are on the screen: in the free strip beside them, never over the numbers.
 * card: { left, right }, wide: the screen, both in pixels; n: how many came before. -> { left, width }, or null when both strips are too narrow.
 */
export function besideCard(card, wide, n = 0) {
  const strips = [{ left: 0, width: card.left }, { left: card.right, width: wide - card.right }].filter((s) => s.width >= 64);
  return strips.length ? strips[n % strips.length] : null;
}
