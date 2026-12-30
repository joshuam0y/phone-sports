// Voice chat on the big screen: plays phones that are talking, shows a mic by their name,
// and lowers the music while someone talks. Voice problems never touch the game.
import { createTalkers } from './voice.js';
import * as sound from './sound.js';

const talkers = createTalkers();
const calls = new Map();  // player id -> media call
const audio = new Map();  // player id -> <audio>
let names = () => new Map(); // id -> name
let unlocked = false;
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
  unlocked = true;
  playAll();
}

function paint() {
  const talking = new Set(talkers.ids().map((id) => names().get(id)).filter(Boolean));
  const mark = (el, on) => {
    const dot = el.querySelector(':scope > .voice-dot');
    if (on && !dot) { const s = document.createElement('span'); s.className = 'voice-dot'; s.setAttribute('aria-label', 'talking'); el.append(s); }
    if (!on && dot) dot.remove();
    el.classList.toggle('talking', on);
  };
  for (const li of document.querySelectorAll('#players li, #scores li')) {
    const text = [...li.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim().replace(/ \(leader\)$/, '');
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

function drop(id, call) {
  if (call && calls.get(id) !== call) return;
  calls.delete(id);
  const el = audio.get(id);
  if (el) { el.pause(); el.srcObject = null; el.remove(); audio.delete(id); }
  talkers.set(id, false);
  schedule();
}

export function startScreenVoice({ playerNames }) {
  if (playerNames) names = playerNames;
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, characterData: true });
  for (const type of ['pointerdown', 'keydown', 'touchend']) addEventListener(type, unlock, true);
}

/** A phone is calling with its microphone. */
export function answerVoice(call) {
  try {
    const id = typeof call.metadata?.id === 'string' ? call.metadata.id.slice(0, 64) : '';
    if (call.metadata?.role !== 'voice' || !id) { call.close(); return; }
    drop(id, null);
    calls.set(id, call);
    call.answer(); // listen only; the big screen sends nothing back
    call.on('stream', (remote) => {
      if (calls.get(id) !== call) return;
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
      if (unlocked) playAll(); else showPrompt(true);
    });
    call.on('close', () => drop(id, call));
    call.on('error', () => drop(id, call));
  } catch { try { call.close(); } catch { /* ignore */ } }
}

/** A phone said it started or stopped talking. Returns true if the message was about voice. */
export function voiceMessage(id, msg) {
  if (msg?.t !== 'voice') return false;
  talkers.set(id, msg.on === true);
  schedule();
  return true;
}

export function voiceLeft(id) {
  drop(id, null);
}
