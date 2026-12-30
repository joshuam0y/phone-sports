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
