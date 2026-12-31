// A small, calm sign on the big screens while the line to a friend's computer is bad, so nobody wonders about the game or their phone.
const BAD = 0.32, FINE = 0.24; // seconds from the game to the friend's picture. Two cities on a good line are around 0.1 to 0.2
const SILENT = 2500, AFTER = 4000, UNTIL = 5000; // ms: nothing heard at all; how long it has to be bad, and fine again

/** One for every friend's computer. push(late, heard, now): true while the sign belongs there. Pure. */
export function createSlowWatch() {
  let slow = false, since = null;
  return { push(late, heard, now) {
    const quiet = heard !== null && now - heard > SILENT, other = slow ? !quiet && late < FINE : quiet || late > BAD;
    since = other ? since ?? now : null;
    if (since !== null && now - since >= (slow ? UNTIL : AFTER)) { slow = !slow; since = null; }
    return slow;
  } };
}

/** What it says; names: the people there. */
export function slowWords(names) {
  if (!names.length) return 'A friend’s connection is slow';
  const last = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
  return names.length > 1 ? `${last} have a slow connection` : `${last}’s connection is slow`;
}

export function createSlowSign(root = document.body) {
  const box = document.createElement('p'); box.id = 'slowSign'; box.hidden = true; box.setAttribute('role', 'status');
  box.style.cssText = 'position:fixed;left:22px;top:26vh;z-index:9;margin:0;padding:.35em .9em;border-radius:99px;background:#ffffffd9;color:#5b3a78;font:700 clamp(12px,2.1vh,22px)/1.3 inherit;font-family:inherit;pointer-events:none';
  root.append(box);
  return { show(words) { box.hidden = !words; if (words && box.textContent !== words) box.textContent = words; } };
}
