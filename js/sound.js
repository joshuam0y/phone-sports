// All sounds are synthesised, so there are no audio files to load. Browsers stay silent until the first click
// or tap: everything here does nothing until unlock() has worked, and says so through onChange.
import { renderSong } from './music.js';
import { mixFor, renderTrack, trackFor } from './venue-music.js';
import { VOICE_DUCK } from './voice.js';
import { browserSay, createAnnouncer } from './announcer.js';

const KEY = 'pocket-sports-muted';
let ctx, master, fx, songBus, venueBus, room, hiss, musicDuck;
let muted = false;
let voiceDuck = 1;
/** Lower the music a little while someone is talking on voice chat. */
export function duckMusicForVoice(on) {
  const next = on ? VOICE_DUCK : 1;
  if (next === voiceDuck) return;
  voiceDuck = next;
  paintDuck();
  if (on) announcer.hush(0); // friends come first
}
const LINE_DUCK = 0.35; let lineDuck = 1;
const paintDuck = (speed = 0.2) => musicDuck?.gain.setTargetAtTime(Math.min(voiceDuck, lineDuck), ctx.currentTime, speed);
const ANNOUNCER_KEY = 'pocket-sports-announcer';
const announcer = createAnnouncer({
  say: browserSay, duck(on) { lineDuck = on ? LINE_DUCK : 1; paintDuck(on ? 0.05 : 0.3); },
  may: () => ready() && !muted && voiceDuck === 1, now: () => performance.now() / 1000,
  later(fn, seconds) { const t = setTimeout(fn, seconds * 1000); return () => clearTimeout(t); },
});
try { announcer.on = localStorage.getItem(ANNOUNCER_KEY) !== '0'; } catch { /* private browsing */ }
/** Say a line of js/announcer.js, if this is a moment for it. */
export const announce = (id) => (id ? announcer.announce(id) : false);
/** Nobody talks for so many seconds: a start, or the moment to jump. */
export const hush = (seconds) => { if (seconds > 0) announcer.hush(seconds); };
export const announcerOn = () => announcer.on;
/** remember: false on a friend's computer, which does what the host says. */
export function setAnnouncer(on, remember = true) {
  if (announcer.on === (on === true)) return;
  announcer.set(on === true);
  if (remember) try { localStorage.setItem(ANNOUNCER_KEY, on ? '1' : '0'); } catch { /* not remembered */ }
  tellAll();
}
try { muted = localStorage.getItem(KEY) === '1'; } catch { /* private browsing */ }
const listeners = new Set();
const tellAll = () => { for (const fn of listeners) fn(); };

function build() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  const limit = ctx.createDynamicsCompressor(); // a cheer, a crash and a jingle at once must not crackle
  limit.threshold.value = -14; limit.ratio.value = 5;
  master = ctx.createGain(); master.gain.value = muted ? 0 : 1;
  master.connect(limit).connect(ctx.destination);
  fx = ctx.createGain(); fx.connect(master);
  musicDuck = ctx.createGain(); musicDuck.gain.value = Math.min(voiceDuck, lineDuck); musicDuck.connect(master); // lowered while someone talks
  songBus = ctx.createGain(); songBus.gain.value = 0; songBus.connect(musicDuck);
  venueBus = ctx.createGain(); venueBus.connect(musicDuck);
  // A little open-air echo on everything that happens in a game.
  const length = Math.ceil(ctx.sampleRate * 0.9), tail = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = tail.getChannelData(c); for (let i = 0; i < length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 4; }
  room = ctx.createConvolver(); room.buffer = tail;
  const wet = ctx.createGain(); wet.gain.value = 0.16;
  fx.connect(room).connect(wet).connect(master);
  hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  ctx.onstatechange = () => { tellAll(); if (ready()) { playMusic(); playVenue(); playAmbience(); } };
}
const ready = () => ctx?.state === 'running';

/** Call from a click, tap or key. */
export function unlock() {
  try {
    if (!ctx) build();
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    else { playMusic(); playVenue(); playAmbience(); }
  } catch { /* no sound on this computer */ }
}
export const isMuted = () => muted;
/** Muted, or still waiting for the first click? */
export const state = () => (muted ? 'muted' : ready() ? 'on' : 'waiting');
export const onChange = (fn) => listeners.add(fn);
export function setMuted(on) {
  muted = on === true; if (muted) announcer.hush(0);
  try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch { /* not remembered */ }
  master?.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.03);
  mixVenue();
  tellAll();
}

// ---------- building blocks (also used by the sports) ----------
// Keep the music loud, but dip it for a moment so hits, punches and cheers come through.
let duckTimer = null, duckUntil = 0, duckDepth = 1;
function makeRoom(length, depth = 0.7) {
  if (!venue || !venueBus || venueWant.lobby || muted) return;
  const now = ctx.currentTime;
  const active = now < duckUntil;
  const next = active ? Math.min(depth, duckDepth) : depth;
  duckUntil = Math.max(active ? duckUntil : now, now + Math.min(3.5, Math.max(0.16, length)));
  if (!active || next < duckDepth) venueBus.gain.setTargetAtTime(next, now, 0.008);
  duckDepth = next;
  if (!duckTimer) restoreMusic();
}
function restoreMusic() {
  const remaining = duckUntil - ctx.currentTime;
  duckTimer = setTimeout(() => {
    duckTimer = null;
    if (ctx.currentTime < duckUntil - 0.01) { restoreMusic(); return; }
    duckDepth = 1;
    venueBus.gain.setTargetAtTime(1, ctx.currentTime, 0.2);
  }, Math.max(0, remaining) * 1000 + 10);
}
export function tone(freq, length, { type = 'sine', gain = 0.2, to = freq, delay = 0 } = {}) {
  if (!ready() || muted) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.linearRampToValueAtTime(gain, t + 0.003);
  amp.gain.exponentialRampToValueAtTime(0.0005, t + length);
  if (gain >= 0.1) makeRoom(delay + Math.min(length, 0.8), 0.7);
  osc.connect(amp).connect(fx);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

/** A slice of hiss through a filter; attack and delay in seconds. */
function puff(length, freq, gain, { q = 1, attack = 0.002, delay = 0, to = freq, type = 'bandpass' } = {}) {
  const t = ctx.currentTime + delay, src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), amp = ctx.createGain();
  src.buffer = hiss; src.loop = true;
  filter.type = type; filter.Q.value = q; filter.frequency.setValueAtTime(freq, t);
  if (to !== freq) filter.frequency.exponentialRampToValueAtTime(to, t + length);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.linearRampToValueAtTime(gain, t + attack);
  amp.gain.exponentialRampToValueAtTime(0.0005, t + length);
  if (gain >= 0.1) makeRoom(delay + Math.min(length, 1), 0.7);
  src.connect(filter).connect(amp).connect(fx);
  src.start(t, Math.random() * 1.5);
  src.stop(t + length + 0.02);
}

/** A long, bright noise has always meant applause in the sports, so it becomes a real crowd here. */
export function noise(length, freq, gain) {
  if (!ready() || muted) return;
  if (length >= 1 && freq > 1000) cheer(Math.min(1, gain * 3.2), length);
  else puff(length, freq, gain);
}

let cheeredAt = -9;
/** People clapping and whooping; level 0..1. */
export function cheer(level = 1, length = 1.4 + level) {
  if (!ready() || muted || ctx.currentTime - cheeredAt < 0.25) return;
  cheeredAt = ctx.currentTime;
  const long = Math.min(4, length * 1.4);
  if (level >= 0.3) makeRoom(Math.min(long, 2.5), 0.5);
  puff(long, 700, 0.22 * level, { q: 0.6, attack: 0.16 });
  puff(long * 0.85, 1900, 0.13 * level, { q: 0.8, attack: 0.22 });
  for (let i = 0; i < 6 + 5 * level; i++) { // voices: a buzzing throat through a mouth-shaped filter
    const t = ctx.currentTime + Math.random() * 0.45, len = 0.5 + Math.random() * long * 0.45, base = 170 + Math.random() * 260;
    const osc = ctx.createOscillator(), mouth = ctx.createBiquadFilter(), amp = ctx.createGain();
    osc.type = 'sawtooth'; osc.frequency.setValueAtTime(base, t); osc.frequency.linearRampToValueAtTime(base * (1.25 + Math.random() * 0.4), t + len * 0.35); osc.frequency.linearRampToValueAtTime(base * 0.95, t + len);
    mouth.type = 'bandpass'; mouth.Q.value = 3; mouth.frequency.value = 650 + Math.random() * 900;
    amp.gain.setValueAtTime(0.0001, t); amp.gain.linearRampToValueAtTime(0.05 * level, t + 0.09); amp.gain.exponentialRampToValueAtTime(0.0005, t + len);
    osc.connect(mouth).connect(amp).connect(fx); osc.start(t); osc.stop(t + len + 0.02);
  }
  const claps = Math.round(16 * level * long);
  for (let i = 0; i < claps; i++) puff(0.035, 1100 + Math.random() * 1300, (0.1 + Math.random() * 0.16) * level, { q: 1.4, delay: 0.1 + Math.random() * long * (0.5 + Math.random() * 0.5) });
}

export function hit(club, power) {
  if (!ready() || muted) return;
  if (club === 'putter') { tone(1150, 0.05, { type: 'triangle', to: 620, gain: 0.28 }); puff(0.025, 2400, 0.35); return; }
  puff(0.3, 500, 0.3 * power, { q: 0.8, attack: 0.1, to: 1700 });          // the swish
  puff(0.03, 3600, 1.1, { q: 0.7, delay: 0.09 });                          // the click of the face
  tone(club === 'driver' ? 1750 : 1150, 0.16, { type: 'triangle', to: club === 'driver' ? 900 : 420, gain: 0.34, delay: 0.09 });
  tone(210, 0.09, { to: 80, gain: 0.4, delay: 0.09 });                     // and its weight
}

const fanfare = (notes, step, gain = 0.2) => notes.forEach((f, i) => { tone(f, 0.4, { type: 'triangle', gain, delay: i * step }); tone(f * 2, 0.25, { gain: gain * 0.3, delay: i * step }); });
export function event(name, { n = 0 } = {}) {
  if (!ready() || muted) return;
  switch (name) {
    case 'bounce': tone(150, 0.09, { to: 62, gain: 0.3 }); puff(0.05, 900, 0.16); break;
    case 'wall': tone(420, 0.07, { type: 'triangle', to: 210, gain: 0.25 }); puff(0.03, 1200, 0.2); break;
    case 'bump': tone(260, 0.13, { type: 'triangle', to: 130, gain: 0.22 }); puff(0.05, 700, 0.2); break;
    case 'tree': for (let i = 0; i < 5; i++) puff(0.09, 1500 + Math.random() * 1800, 0.4, { delay: i * 0.05 }); tone(240, 0.08, { type: 'triangle', to: 150, gain: 0.2 }); break;
    case 'splash': puff(0.16, 1400, 0.9, { q: 0.6 }); puff(0.8, 800, 0.6, { attack: 0.05, to: 260, delay: 0.05 }); for (let i = 0; i < 5; i++) tone(500 + Math.random() * 700, 0.07, { to: 1300, gain: 0.07, delay: 0.25 + Math.random() * 0.5 }); break;
    case 'holed': for (let i = 0; i < 4; i++) tone(420 - i * 40, 0.05, { type: 'triangle', to: 260, gain: 0.3, delay: i * 0.07 }); setTimeout(() => cheer(0.8), 250); fanfare([523, 659, 784, 1047], 0.12); break;
    case 'rim': tone(620, 0.06, { type: 'triangle', to: 430, gain: 0.26 }); tone(540, 0.05, { type: 'triangle', to: 380, gain: 0.18, delay: 0.07 }); break;
    case 'rattle': tone(380 + Math.random() * 90, 0.05, { type: 'triangle', to: 240, gain: 0.26 }); break;
    case 'flag': tone(1250, 0.35, { type: 'triangle', to: 1180, gain: 0.2 }); tone(300, 0.07, { to: 160, gain: 0.25 }); break;
    case 'goal': fanfare([523, 659, 784], 0.1, 0.22); cheer(0.9, 1.8); break;
    case 'bell': for (let i = 0; i < 3; i++) { tone(1180, 0.6, { type: 'triangle', gain: 0.22, delay: i * 0.22 }); tone(2360, 0.3, { gain: 0.08, delay: i * 0.22 }); } cheer(0.6, 1.4); break;
    case 'boing': tone(180, 0.28, { to: 560, gain: 0.2 }); break;
    case 'kick': tone(170, 0.1, { to: 70, gain: 0.3 }); puff(0.04, 1100, 0.2); break;
    case 'step': tone(660, 0.09, { type: 'triangle', to: 780, gain: 0.16 }); break;
    case 'note': { const f = 523.25 * 2 ** ([0, 2, 4, 5, 7, 9, 11, 12][n] / 12); tone(f, 0.7, { type: 'triangle', gain: 0.24 }); tone(f * 2, 0.35, { gain: 0.07 }); break; } // the piano in the park
    case 'whistle': tone(2300, 0.16, { type: 'triangle', gain: 0.12 }); tone(2300, 0.42, { type: 'triangle', to: 2150, gain: 0.12, delay: 0.22 }); break;
    case 'pistol': // a starter's gun: a dry crack with some weight, then the stands throw it back three times
      puff(0.045, 2400, 1.7, { q: 0.5, attack: 0.0006, type: 'highpass' }); puff(0.15, 950, 1, { q: 0.4, attack: 0.001, to: 380 });
      tone(1900, 0.025, { type: 'square', to: 500, gain: 0.14 }); tone(190, 0.13, { to: 55, gain: 0.45 });
      [[0.19, 0.34, 1500], [0.37, 0.19, 1000], [0.62, 0.1, 680]].forEach(([delay, gain, freq]) => puff(0.24, freq, gain, { q: 0.5, attack: 0.004, to: freq * 0.5, delay })); break;
    case 'jump': tone(300, 0.14, { to: 620, gain: 0.1 }); break;
    case 'join': fanfare([523, 659, 784, 1047], 0.08, 0.2); break;
    case 'pick': fanfare([659, 880], 0.07, 0.12); break;
    case 'replay': puff(0.45, 300, 0.4, { attack: 0.2, to: 2400 }); break;
    case 'slow hit': tone(120, 0.5, { to: 45, gain: 0.5 }); puff(0.4, 420, 0.5, { to: 160 }); break;
    case 'win': fanfare([523, 523, 523, 698, 880, 1047], 0.13, 0.22); cheer(1, 2.4); break;
    case 'trophy': fanfare([392, 523, 659, 784, 659, 784, 1047], 0.16, 0.24); setTimeout(() => cheer(1, 3), 300); break;
  }
}

// ---------- music: the lobby tune where the players wait, a venue's own tune during a game ----------
let song = null, songSource = null, wantMusic = false, rendering = false;
export function music(on) { if (wantMusic !== on) { wantMusic = on; playMusic(); } scene({ lobby: on }); }

// The venue music: one track at a time, each with a normal loop and a dramatic loop that play together,
// so moving between them is only a change of volume. Everything goes through the one shared AudioContext.
let venueWant = { lobby: true, sport: null, intensity: 0, replay: false };
let venue = null;          // { track, normal, hype, gainN, gainH, started }
const venueCache = new Map(); // track -> Promise of its loops (the last two, so going back is quick)
let venueLoading = null;
export function scene(next) {
  const merged = { ...venueWant, ...next };
  if (merged.lobby === venueWant.lobby && merged.sport === venueWant.sport && merged.intensity === venueWant.intensity && merged.replay === venueWant.replay) return;
  venueWant = merged;
  playVenue();
}
/** What is playing, for tests and debugging. */
export const sceneNow = () => ({ ...venueWant, track: venue?.track ?? null });

async function playVenue() {
  if (!ready()) return;
  const track = venueWant.lobby ? null : trackFor(venueWant.sport);
  const id = track && track !== 'lobby' ? track : null;
  if (id && venue?.track !== id && venueLoading !== id) {
    venueLoading = id;
    if (!venueCache.has(id)) {
      venueCache.set(id, renderTrack(id).catch(() => null));
      for (const k of venueCache.keys()) if (venueCache.size > 2 && k !== id) { venueCache.delete(k); break; }
    }
    const loops = await venueCache.get(id);
    if (venueLoading === id) venueLoading = null;
    const stillWanted = !venueWant.lobby && trackFor(venueWant.sport) === id;
    if (loops && stillWanted && venue?.track !== id) startVenue(id, loops);
  }
  if (!id && venue) stopVenue();
  mixVenue();
}
function startVenue(id, loops) {
  if (venue) stopVenue(0.6);
  const t = ctx.currentTime;
  const mk = (buffer) => {
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buffer; src.loop = true; g.gain.value = 0; src.connect(g).connect(venueBus); src.start(t);
    return { src, g };
  };
  const a = mk(loops.normal), b = mk(loops.hype);
  venue = { track: id, normal: a, hype: b };
}
function stopVenue(fade = 0.8) {
  const old = venue; venue = null;
  if (!old) return;
  for (const part of [old.normal, old.hype]) { part.g.gain.setTargetAtTime(0, ctx.currentTime, fade / 3); try { part.src.stop(ctx.currentTime + fade + 0.2); } catch { /* already stopped */ } }
}
function mixVenue() {
  if (!ready()) return;
  const track = venueWant.lobby ? null : trackFor(venueWant.sport);
  const mix = mixFor({ lobby: venueWant.lobby, track: track && track !== 'lobby' ? track : null, intensity: venueWant.intensity, replay: venueWant.replay, muted });
  const t = ctx.currentTime, level = venueWant.intensity | 0;
  // fade between the lobby tune and the game music
  songBus.gain.setTargetAtTime(venueWant.lobby && wantMusic ? 0.36 : mix.lobby, t, mix.lobby ? 0.5 : 0.35);
  if (!venue) return;
  const share = level >= 2 ? 1 : level === 1 ? 0.45 : 0; // how much of the dramatic loop is heard
  const on = venue.track === track;
  venue.normal.g.gain.setTargetAtTime(on ? mix.venue * (1 - share * 0.55) : 0, t, 0.6);
  venue.hype.g.gain.setTargetAtTime(on ? mix.venue * share : 0, t, 0.6);
}
async function playMusic() {
  if (!ready()) return;
  if (wantMusic && !song && !rendering) {
    rendering = true;
    try { song = await renderSong(); } catch { song = null; } finally { rendering = false; }
    if (!song) { wantMusic = false; return; }
  }
  if (wantMusic && song && !songSource) {
    songSource = ctx.createBufferSource(); songSource.buffer = song; songSource.loop = true; songSource.connect(songBus); songSource.start();
  }
  if (venueWant.lobby) songBus.gain.setTargetAtTime(wantMusic ? 0.36 : 0, ctx.currentTime, wantMusic ? 0.5 : 0.25);
  if (!wantMusic && songSource) { const old = songSource; songSource = null; old.stop(ctx.currentTime + 1.5); }
}

// ---------- the murmur of a stadium, or birds on the golf course ----------
let place = null, murmur = null, birds;
/** 'crowd', 'park' or null. */
export function ambience(name) { if (place !== name) { place = name; playAmbience(); } }
function playAmbience() {
  if (!ready() || murmur?.place === place) return;
  if (murmur) { const { amp, stop } = murmur; amp.gain.setTargetAtTime(0, ctx.currentTime, 0.3); setTimeout(stop, 1500); murmur = null; }
  clearInterval(birds);
  if (!place) return;
  const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), amp = ctx.createGain(), slow = ctx.createOscillator(), depth = ctx.createGain(), park = place === 'park';
  src.buffer = hiss; src.loop = true; src.playbackRate.value = 0.7;
  filter.type = 'bandpass'; filter.frequency.value = park ? 420 : 560; filter.Q.value = park ? 0.4 : 1.1;
  amp.gain.setValueAtTime(0, ctx.currentTime); amp.gain.setTargetAtTime(park ? 0.018 : 0.04, ctx.currentTime, 0.8);
  slow.frequency.value = park ? 0.13 : 0.31; depth.gain.value = park ? 0.008 : 0.012;
  slow.connect(depth).connect(amp.gain); src.connect(filter).connect(amp).connect(master); src.start(); slow.start();
  murmur = { place, amp, stop() { src.stop(); slow.stop(); amp.disconnect(); } };
  if (park) birds = setInterval(() => {
    if (Math.random() < 0.55 || document.hidden) return;
    const f = 2300 + Math.random() * 1600, n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) tone(f * (1 + (i % 2) * 0.12), 0.07, { to: f * 1.25, gain: 0.018, delay: i * 0.11 });
  }, 1700);
}

// ---------- kart race music: loud, and louder and busier when it gets exciting ----------
let kartBus = null, kart = null, kartWant = null, kartLoading = null;
const kartSongs = new Map();
/** Play the race music for a track (its id, as in kart-tracks.js), or stop it with null. */
export function kartMusic(mode) {
  kartWant = mode;
  if (!ready()) return;
  if (!kartBus) { kartBus = ctx.createGain(); kartBus.gain.value = 0; kartBus.connect(musicDuck ?? master); }
  if (!mode) { if (kart) { const old = kart; kart = null; kartBus.gain.setTargetAtTime(0, ctx.currentTime, 0.3); setTimeout(() => { try { old.a.stop(); old.b.stop(); } catch { /* already stopped */ } }, 1500); } return; }
  if (kart?.mode === mode) return;
  if (kart) { const old = kart; kart = null; try { old.a.stop(); old.b.stop(); } catch { /* already stopped */ } }
  if (!kartSongs.has(mode)) {
    if (kartLoading === mode) return;
    kartLoading = mode;
    import('./kart-music.js').then((m) => m.renderKartSong(mode)).then((layers) => { kartSongs.set(mode, layers); kartLoading = null; if (kartWant === mode) kartMusic(mode); }).catch(() => { kartLoading = null; });
    return;
  }
  const [base, extra] = kartSongs.get(mode), t = ctx.currentTime;
  const a = ctx.createBufferSource(), b = ctx.createBufferSource(), ga = ctx.createGain(), gb = ctx.createGain();
  a.buffer = base; b.buffer = extra; a.loop = b.loop = true; ga.gain.value = 1; gb.gain.value = 0;
  a.connect(ga).connect(kartBus); b.connect(gb).connect(kartBus); a.start(t); b.start(t);
  kart = { mode, a, b, gb };
}
/** level 0..1 loudness, heat 0..1 how much of the exciting layer is heard. */
export function kartMood(level, heat) {
  if (!ready() || !kartBus) return;
  kartBus.gain.setTargetAtTime(level * 1.0, ctx.currentTime, 0.4);
  kart?.gb.gain.setTargetAtTime(heat, ctx.currentTime, 0.6);
}
