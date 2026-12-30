// Voice chat on the big screen: plays phones that are talking, shows a mic by their name,
// and lowers the music while someone talks. Voice problems never touch the game.
import { createTalkers, homesOf } from './voice.js';
import * as sound from './sound.js';

const talkers = createTalkers();
const calls = new Map();  // player id -> media call
const audio = new Map();  // player id -> <audio>
/** A short name for this computer. It is in the link of its own code, so a phone's voice is not played back in the room it comes from. */
export const SCREEN = (() => { // kept when the page is refreshed: the phones still have the old link
  const made = Math.random().toString(36).slice(2, 5).padEnd(3, '0');
  try { const old = sessionStorage.getItem('pocket-screen'); if (/^[a-z0-9]{3}$/.test(old ?? '')) return old; sessionStorage.setItem('pocket-screen', made); } catch { /* private mode */ }
  return made;
})();
const told = new Set();    // players who sit by this friend's computer, as the host's computer said
const voices = new Map();  // player id -> { stream, at }: what the host's computer hears
const heard = new Map();   // player id -> name, as the host's computer told it
const screens = new Map(); // friend's computer -> { call(stream, options), calls: Map(player id -> call) }
let names = () => new Map(); // id -> name
let near = () => false;      // is this player in the room with this computer?
let volumeOf = () => 1;      // in the park, people far away are softer
let prompt = null;

function showPrompt(show) {
  if (!prompt) {
    prompt = document.createElement('button');
    prompt.type = 'button';
    prompt.id = 'voicePrompt';
    prompt.textContent = 'Tap to hear voice chat';
    prompt.onclick = () => { unlock(); };
    document.body.append(prompt);
  }
  prompt.hidden = !show;
}

function playAll() {
  let blocked = false;
  for (const el of audio.values()) {
    const p = el.play();
    if (p?.catch) p.catch(() => { blocked = true; showPrompt(true); });
  }
  if (!blocked && audio.size) showPrompt(false);
}

export function unlock() {
  playAll();
}

function paint() {
  const talking = new Set(talkers.ids().map((id) => names().get(id) ?? heard.get(id)).filter(Boolean));
  const mark = (el, on) => {
    const dot = el.querySelector(':scope > .voice-dot');
    if (on && !dot) { const s = document.createElement('span'); s.className = 'voice-dot'; s.setAttribute('aria-label', 'talking'); el.append(s); }
    if (!on && dot) dot.remove();
    el.classList.toggle('talking', on);
  };
  for (const li of document.querySelectorAll('#players li, #scores li')) {
    const text = [...li.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
    mark(li, talking.has(text));
  }
  // Name tags over the players' heads in the park, and the tag over whoever is swinging in golf.
  for (const tag of document.querySelectorAll('#tags .name-tag, #nameTag')) {
    const text = [...tag.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
    mark(tag, !tag.hidden && talking.has(text));
  }
  sound.duckMusicForVoice?.(talkers.size > 0);
}

let queued = false;
function schedule() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; try { paint(); } catch { /* never break the picture */ } });
}

/** Only somebody who is talking, and is not in this room, is heard. While somebody in this room talks the others are soft, so their voices do not go back into that phone. */
function mix() {
  const here = new Set([...audio.keys()].filter((id) => told.has(id) || near(id)));
  const busy = talkers.ids().some((id) => here.has(id));
  for (const [id, el] of audio) { el.muted = here.has(id) || !talkers.has(id); el.volume = (busy ? 0.2 : 1) * Math.max(0, Math.min(1, volumeOf(id))); }
}
/** The Wi-Fi somebody calls from, and the one a friend's computer is called on: also known when their game goes through the relay. */
export const voiceNet = (id) => homesOf(calls.get(id)?.peerConnection?.remoteDescription?.sdp);
export const voiceNetOf = (w) => new Set([...screens.get(w)?.calls.values() ?? []].flatMap((c) => [...homesOf(c.peerConnection?.remoteDescription?.sdp)]));

function drop(id, call) {
  if (call && calls.get(id) !== call) return;
  calls.delete(id);
  const el = audio.get(id);
  if (el) { el.pause(); el.srcObject = null; el.remove(); audio.delete(id); }
  voices.delete(id); told.delete(id);
  for (const s of screens.values()) { try { s.calls.get(id)?.close(); } catch { /* already closed */ } s.calls.delete(id); }
  talkers.set(id, false);
  schedule();
}

/** The host's computer passes a voice on to a friend's computer, unless the speaker sits right there. */
function pass(w, id) {
  const s = screens.get(w), v = voices.get(id);
  if (!s || !v || !w.peerId || s.calls.has(id) && s.calls.get(id).open || (v.at && v.at === w.screen)) return;
  try { s.calls.get(id)?.close(); } catch { /* already closed */ }
  try { const c = s.call(v.stream, { metadata: { role: 'voice', id } }); if (c) s.calls.set(id, c); } catch { /* the game goes on without it */ }
}
export function voiceScreen(w, call) { screens.set(w, { call, calls: new Map() }); for (const id of voices.keys()) pass(w, id); }
export function voiceScreenLeft(w) { for (const c of screens.get(w)?.calls.values() ?? []) { try { c.close(); } catch { /* already closed */ } } screens.delete(w); }

export function startScreenVoice({ playerNames, isNear, volume }) {
  if (isNear) near = isNear;
  if (volume) volumeOf = volume;
  if (playerNames) names = playerNames;
  setInterval(() => { if (talkers.size) mix(); }, 150); // which Wi-Fi a phone is on may only be known a moment later
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, characterData: true });
  for (const type of ['pointerdown', 'keydown', 'touchend']) addEventListener(type, unlock, true);
}

/** A phone is calling with its microphone. */
export function answerVoice(call) {
  try {
    const id = typeof call.metadata?.id === 'string' ? call.metadata.id.slice(0, 64) : '';
    if (call.metadata?.role !== 'voice' || !id) { call.close(); return; }
    const at = String(call.metadata.at ?? '').slice(0, 4);
    drop(id, null);
    calls.set(id, call);
    call.answer(); // listen only; the big screen sends nothing back
    call.on('stream', (remote) => {
      if (calls.get(id) !== call) return;
      voices.set(id, { stream: remote, at });
      for (const w of screens.keys()) pass(w, id);
      let el = audio.get(id);
      if (!el) {
        el = document.createElement('audio');
        el.autoplay = true;
        el.setAttribute('playsinline', '');
        el.hidden = true;
        document.body.append(el);
        audio.set(id, el);
      }
      el.srcObject = remote;
      mix(); // even without a sound it has to play, or nothing is passed on
      playAll(); // the button only shows when the browser really refuses
    });
    call.on('close', () => drop(id, call));
    call.on('error', () => drop(id, call));
  } catch { try { call.close(); } catch { /* ignore */ } }
}

/** A phone said it started or stopped talking. Returns true if the message was about voice. */
export function voiceMessage(id, msg) {
  if (msg?.t !== 'voice') return false;
  if (typeof msg.name === 'string') heard.set(id, msg.name.slice(0, 20)); // a friend's computer does not know the ids
  talkers.set(id, msg.on === true);
  if (msg.here === true) told.add(id); else told.delete(id);
  mix();
  schedule();
  return true;
}

export function voiceLeft(id) {
  drop(id, null);
}
