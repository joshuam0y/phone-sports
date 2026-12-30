// Race music for the karts, written for this game: one loop for each track, in two layers.
// The first layer plays all race; the second (extra drums, a faster bass, a higher line) comes in when it gets exciting.
const RATE = 22050, BARS = 8;
const hz = (n) => 440 * 2 ** ((n - 69) / 12);

// Each track: tempo, chords (bass note, chord notes), a melody as scale steps per half beat (null = rest), and the sound.
const SONGS = {
  park: { bpm: 138, voice: 'triangle', bass: 'triangle', drums: 'pop', chords: [[48, 60, 64, 67], [43, 59, 62, 67], [45, 57, 60, 64], [41, 57, 60, 65], [48, 60, 64, 67], [43, 59, 62, 67], [41, 57, 60, 65], [43, 59, 62, 67]],
    scale: [72, 74, 76, 77, 79, 81, 83, 84, 86, 88], tune: [0, 2, 4, null, 4, 5, 4, 2, 1, null, 1, 2, 4, 2, 1, 0, 0, 2, 4, 7, 6, 5, 4, null, 5, 4, 2, 1, 2, null, null, null,
      4, 5, 7, null, 7, 6, 5, 4, 5, null, 5, 6, 7, 6, 5, 4, 3, 4, 5, 3, 2, 3, 4, null, 1, 2, 3, 2, 0, null, null, null] },
  city: { bpm: 128, voice: 'sawtooth', bass: 'sawtooth', drums: 'electro', chords: [[45, 57, 60, 64], [41, 57, 60, 65], [48, 60, 64, 67], [43, 59, 62, 67], [45, 57, 60, 64], [41, 57, 60, 65], [38, 57, 62, 65], [40, 56, 59, 64]],
    scale: [69, 71, 72, 74, 76, 77, 79, 81, 83, 84], tune: [7, null, 7, 6, 4, null, 4, 2, 4, null, 2, null, 0, null, null, null, 5, null, 5, 4, 2, null, 2, 0, 2, 4, 5, 7, 4, null, null, null,
      7, null, 7, 9, 7, 6, 4, null, 6, null, 6, 7, 6, 4, 2, null, 3, null, 3, 5, 3, 2, 0, null, 1, 2, 4, 2, 0, null, null, null] },
  volcano: { bpm: 116, voice: 'square', bass: 'triangle', drums: 'tropical', chords: [[48, 60, 64, 67], [45, 57, 60, 64], [50, 57, 62, 65], [43, 59, 62, 67], [48, 60, 64, 67], [52, 59, 64, 67], [41, 57, 60, 65], [43, 59, 62, 67]],
    scale: [72, 74, 76, 77, 79, 81, 83, 84, 86, 88], tune: [4, null, 4, 2, 0, 2, 4, null, 5, 4, 2, null, 2, null, null, null, 7, null, 5, 4, 5, null, 4, 2, 4, 2, 1, 2, 0, null, null, null,
      4, 5, 7, 5, 4, null, 2, 4, 6, null, 6, 4, 2, 4, 6, null, 5, 4, 2, 0, 2, 4, 5, 7, 6, 4, 2, 1, 0, null, null, null] },
  candy: { bpm: 144, voice: 'sine', bass: 'triangle', drums: 'pop', chords: [[53, 60, 65, 69], [50, 62, 65, 69], [46, 62, 65, 70], [48, 60, 64, 67], [53, 60, 65, 69], [45, 60, 64, 69], [46, 62, 65, 70], [48, 60, 64, 67]],
    scale: [72, 74, 76, 77, 79, 81, 82, 84, 86, 88], tune: [7, 6, 7, 9, 7, null, 4, null, 5, 6, 5, 4, 2, null, null, null, 4, 5, 4, 2, 4, null, 7, null, 6, 7, 6, 4, 2, null, null, null,
      9, 8, 9, 7, 6, 7, 9, null, 8, 7, 6, 5, 4, null, null, null, 5, 6, 7, 8, 9, null, 7, null, 6, 4, 2, 4, 0, null, null, null] },
  // floating, with a lot of air between the notes
  moon: { bpm: 122, voice: 'sine', bass: 'triangle', drums: 'electro', chords: [[50, 62, 66, 69], [52, 64, 68, 71], [47, 62, 66, 71], [43, 62, 67, 71], [50, 62, 66, 69], [52, 64, 68, 71], [43, 62, 67, 71], [45, 61, 64, 69]],
    scale: [74, 76, 78, 80, 81, 83, 85, 86, 88, 90], tune: [4, null, null, 7, null, null, 5, null, 6, null, 5, null, 3, null, null, null, 5, null, null, 7, null, null, 9, null, 7, null, 5, null, 4, null, null, null,
      4, null, 5, 7, null, 9, null, null, 8, null, 6, 5, null, 3, null, null, 5, null, 4, 3, null, 2, null, 5, 4, null, 2, null, 1, null, null, null] },
  // fast and low, always climbing
  crater: { bpm: 150, voice: 'sawtooth', bass: 'sawtooth', drums: 'pop', chords: [[40, 59, 64, 67], [40, 59, 64, 67], [43, 59, 62, 67], [45, 57, 60, 64], [40, 59, 64, 67], [48, 60, 64, 67], [45, 57, 60, 64], [47, 59, 63, 66]],
    scale: [64, 66, 67, 69, 71, 72, 74, 76, 78, 79], tune: [0, 0, 2, 0, 3, 0, 4, 3, 2, 0, 2, 3, 0, null, null, null, 2, 2, 4, 2, 6, 4, 5, 4, 3, 2, 3, 4, 5, null, 5, 6,
      7, 7, 9, 7, 6, 4, 6, 7, 5, 4, 5, 7, 5, 4, 2, null, 3, 3, 5, 3, 7, 5, 6, 5, 4, null, 4, 5, 6, null, 8, null] },
  // tiptoes and an old clock
  castle: { bpm: 126, voice: 'square', bass: 'triangle', drums: 'tropical', chords: [[45, 57, 60, 64], [45, 57, 60, 64], [50, 57, 62, 65], [40, 56, 59, 64], [45, 57, 60, 64], [41, 57, 60, 65], [50, 57, 62, 65], [40, 56, 59, 64]],
    scale: [69, 71, 72, 74, 76, 77, 80, 81, 83, 84], tune: [0, null, 2, null, 4, null, 2, null, 0, 2, 4, 7, 6, null, 4, null, 5, null, 3, null, 5, 4, 3, null, 4, 3, 2, 1, 1, null, null, null,
      7, null, 6, 7, 4, null, 2, null, 5, 4, 5, 7, 5, null, null, null, 3, 4, 5, 3, 7, null, 5, 3, 4, null, 6, null, 7, null, null, null] },
  // a fair organ in a hurry
  coaster: { bpm: 148, voice: 'triangle', bass: 'triangle', drums: 'pop', chords: [[43, 59, 62, 67], [43, 59, 62, 67], [50, 57, 60, 66], [50, 57, 60, 66], [43, 59, 62, 67], [48, 60, 64, 67], [50, 57, 60, 66], [43, 59, 62, 67]],
    scale: [74, 76, 78, 79, 81, 83, 84, 86, 88, 90], tune: [5, 4, 5, 3, null, 3, 5, 7, 8, 7, 5, null, 5, null, 3, null, 4, 3, 4, 2, null, 2, 4, 6, 7, 6, 4, null, 2, 3, 4, null,
      5, 4, 5, 3, null, 3, 5, 7, 6, 7, 8, 6, null, 8, 7, 6, 4, 5, 6, 4, 2, 3, 4, 2, 3, null, 5, null, 3, null, null, null] },
};
export const TRACK_SONGS = Object.keys(SONGS);

/** Renders [base, extra] loops for a track. Both are the same length and start together. */
export async function renderKartSong(mode) {
  const song = SONGS[mode] ?? SONGS.park, beat = 60 / song.bpm, length = BARS * 4 * beat, n = Math.round(length * RATE);
  const layers = [];
  for (const extra of [false, true]) {
    const whole = new Float32Array(n);
    for (let bar = 0; bar < BARS; bar += 2) {
      const part = (await renderBars(song, beat, bar, bar + 2, extra)).getChannelData(0), from = Math.round(bar * 4 * beat * RATE);
      for (let i = 0; i < part.length; i++) whole[(from + i) % n] += part[i];
    }
    // keep it loud but never clipped
    let peak = 0; for (const v of whole) peak = Math.max(peak, Math.abs(v));
    for (let i = 0; i < n; i++) whole[i] = Math.tanh(whole[i] * 2.2 / (peak || 1) * 1.1);
    const buf = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: RATE });
    buf.copyToChannel(whole, 0); layers.push(buf);
  }
  return layers;
}

function renderBars(song, beat, first, end, extra) {
  const ctx = new OfflineAudioContext(1, Math.ceil(((end - first) * 4 * beat + 1) * RATE), RATE), out = ctx.createGain();
  out.gain.value = 0.8; out.connect(ctx.destination);
  const hiss = ctx.createBuffer(1, RATE, RATE), h = hiss.getChannelData(0);
  for (let i = 0; i < h.length; i++) h[i] = Math.random() * 2 - 1;
  const note = (t, midi, length, gain, type, cutoff = 0) => {
    const o = ctx.createOscillator(), a = ctx.createGain();
    o.type = type; o.frequency.value = hz(midi);
    a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(gain, t + 0.008); a.gain.exponentialRampToValueAtTime(0.0004, t + length);
    if (cutoff) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; o.connect(f).connect(a); } else o.connect(a);
    a.connect(out); o.start(t); o.stop(t + length + 0.01);
  };
  const drum = (t, kind, gain) => {
    if (kind === 'kick') { const o = ctx.createOscillator(), a = ctx.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12); a.gain.setValueAtTime(gain, t); a.gain.exponentialRampToValueAtTime(0.0004, t + 0.22); o.connect(a).connect(out); o.start(t); o.stop(t + 0.24); return; }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), a = ctx.createGain();
    s.buffer = hiss; f.type = kind === 'snare' ? 'bandpass' : 'highpass'; f.frequency.value = kind === 'snare' ? 1900 : kind === 'shaker' ? 7000 : 5500;
    const len = kind === 'snare' ? 0.14 : kind === 'shaker' ? 0.05 : 0.035;
    a.gain.setValueAtTime(gain, t); a.gain.exponentialRampToValueAtTime(0.0004, t + len);
    s.connect(f).connect(a).connect(out); s.start(t, (t * 7) % 0.8); s.stop(t + len + 0.01);
  };
  const at = (b) => (b - first * 4) * beat;
  for (let bar = first; bar < end; bar++) {
    const [bass, ...chord] = song.chords[bar % song.chords.length], b0 = bar * 4;
    for (let e = 0; e < 8; e++) { // eighth-note melody
      const step = song.tune[(bar * 8 + e) % song.tune.length];
      if (step == null) continue;
      const m = song.scale[Math.min(step, song.scale.length - 1)];
      note(at(b0 + e / 2), m, beat * 0.48, song.voice === 'sine' ? 0.26 : 0.13, song.voice, song.voice === 'sawtooth' ? 2200 : song.voice === 'square' ? 2600 : 0);
      if (song.voice === 'sine') note(at(b0 + e / 2), m + 12, beat * 0.2, 0.08, 'sine'); // sparkle
    }
    for (let q = 0; q < 8; q++) note(at(b0 + q / 2), bass + (q % 2 && song.drums !== 'electro' ? 12 : 0), beat * 0.4, 0.3, song.bass, song.bass === 'sawtooth' ? 700 : 0);
    for (const q of [0, 2]) chord.forEach((m) => note(at(b0 + q), m, beat * 1.6, 0.05, 'triangle'));
    if (song.drums === 'tropical') {
      for (const q of [0, 1.5, 2.5]) drum(at(b0 + q), 'kick', 0.8);
      for (const q of [1, 3]) drum(at(b0 + q), 'snare', 0.3);
      for (let e = 0; e < 16; e++) drum(at(b0 + e / 4), 'shaker', e % 2 ? 0.12 : 0.07);
    } else {
      for (const q of song.drums === 'electro' ? [0, 1, 2, 3] : [0, 2, 2.5]) drum(at(b0 + q), 'kick', 0.8);
      for (const q of [1, 3]) drum(at(b0 + q), 'snare', 0.32);
      for (let e = 0; e < 8; e++) drum(at(b0 + e / 2 + 0.25), 'hat', 0.1);
    }
    if (!extra) continue;
    // the exciting layer: a fast bass, busy hats, and the tune an octave up
    for (let s = 0; s < 16; s++) note(at(b0 + s / 4), bass + 12, beat * 0.2, 0.16, 'sawtooth', 900);
    for (let s = 0; s < 16; s++) drum(at(b0 + s / 4), 'hat', 0.12);
    for (let e = 0; e < 8; e++) { const step = song.tune[(bar * 8 + e) % song.tune.length]; if (step != null) note(at(b0 + e / 2), song.scale[Math.min(step, song.scale.length - 1)] + 12, beat * 0.3, 0.06, 'triangle'); }
    if (bar % 4 === 3) for (let s = 0; s < 8; s++) drum(at(b0 + 3 + s / 8), 'snare', 0.12 + s * 0.02);
  }
  return ctx.startRendering();
}

/**
 * How loud and how exciting the music should be, from a kart frame.
 * level: 0 silent .. 1 loud. heat: 0 normal .. 1 the exciting layer fully in.
 */
export function musicMood(f, laps, memory = {}) {
  if (!f || !Array.isArray(f.k)) return { level: 0, heat: 0 };
  const K = { lap: 14, place: 15, done: 16 };
  if (f.ph === 'garage') return { level: 0.45, heat: 0 };
  if (f.ph === 'grid') return { level: 0.8, heat: 0.7 }; // the countdown
  if (f.ph === 'over') return { level: 0.5, heat: 0 };
  if (f.ph !== 'race') return { level: 0, heat: 0 };
  let level = 0.85, heat = 0;
  const [frac, gap, total] = Array.isArray(f.run) ? f.run : [0, 9, laps];
  const leader = f.k.find((k) => k[K.place] === 1);
  const lastLap = !!leader && leader[K.lap] >= (total ?? laps) && !leader[K.done];
  if (lastLap) heat = 0.6; // last lap
  if (lastLap && frac > 0.7) heat = 1; // the final stretch
  if (lastLap && gap < 1.0) heat = 1; // a close finish
  // someone taking 1st
  const who = leader ? f.k.indexOf(leader) : -1;
  if (memory.leader !== undefined && who !== memory.leader && f.t > 3) memory.took = f.t;
  memory.leader = who;
  if (memory.took !== undefined && f.t - memory.took < 4) heat = Math.max(heat, 0.9);
  if (heat > 0.5) level = 1;
  return { level, heat };
}
