// Optional voice chat. Off unless a player turns it on. Pure state, shared by the phone and the tests.

/** How loud the music is while someone is talking (1 = normal). */
export const VOICE_DUCK = 0.45;

export const createVoice = () => ({ on: false, talking: false, problem: '' });

export const DENIED = 'The microphone is blocked. Allow the microphone for this page in your browser settings, then try again.';
export const MISSING = 'Voice chat can’t use the microphone on this phone. The game still works.';

/** Turning voice chat on only sticks once the microphone is allowed. */
export function micAllowed(state) {
  return { ...state, on: true, talking: false, problem: '' };
}
export function micRefused(state, why = 'denied') {
  return { ...state, on: false, talking: false, problem: why === 'missing' ? MISSING : DENIED };
}
export function turnOff(state) {
  return { ...state, on: false, talking: false, problem: '' };
}

/** Hold to talk: only while voice chat is on. */
export function pressTalk(state) {
  if (!state.on || state.talking) return state;
  return { ...state, talking: true };
}
export function releaseTalk(state) {
  if (!state.talking) return state;
  return { ...state, talking: false };
}

/** Music volume multiplier for the big screen. */
export const musicLevel = (talkingCount) => (talkingCount > 0 ? VOICE_DUCK : 1);

/** Who is talking on the big screen, by player id. */
export function createTalkers() {
  const ids = new Set();
  return {
    set(id, on) { if (!id) return; if (on) ids.add(id); else ids.delete(id); },
    has: (id) => ids.has(id),
    get size() { return ids.size; },
    ids: () => [...ids],
    clear() { ids.clear(); },
  };
}

/** The addresses a connection is seen from on the internet: the same for everything on one Wi-Fi. Only compared here, never sent on. */
export function homesOf(sdp) {
  const out = new Set();
  for (const [, ip, type] of String(sdp ?? '').matchAll(/^a=candidate:\S+ \d+ \S+ \d+ (\S+) \d+ typ (\S+)/gm)) {
    if (/^[23][0-9a-f]{0,3}:/i.test(ip)) { // IPv6: the first half is the home, the rest the device
      const [head, tail] = ip.toLowerCase().split('::'), left = head.split(':'), right = tail ? tail.split(':') : [];
      const all = tail === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
      if (type !== 'relay') out.add(all.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, '')).join(':'));
    } else if (type === 'srflx' && /^\d+(\.\d+){3}$/.test(ip)) out.add(ip);
  }
  return out;
}
export const sameHome = (a, b) => [...a].some((x) => b.has(x));
