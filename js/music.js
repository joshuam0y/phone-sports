// The tune in the plaza, written for this game. It is rendered once into a loop, so playing it costs nothing.
const BPM = 112, BEAT = 60 / BPM, BARS = 16, RATE = 24000;
const hz = (note) => 440 * 2 ** ((note - 69) / 12);

// One chord a bar: [bass, three notes for the strum].
const C = [36, 60, 64, 67], AM = [33, 57, 60, 64], F = [29, 57, 60, 65], G = [31, 59, 62, 67], EM = [28, 59, 64, 67], DM = [26, 57, 62, 65];
export const CHORDS = [C, AM, F, G, C, EM, F, G, F, G, EM, AM, DM, G, C, G];
// Melody: [beat, note, beats]. Sixteen bars of four.
export const MELODY = [
  [0, 76, 0.5], [0.5, 79, 0.5], [1.5, 79, 0.5], [2, 81, 0.5], [2.5, 79, 1], [4, 76, 0.5], [4.5, 72, 0.5], [5.5, 74, 0.5], [6, 76, 1.5],
  [8, 77, 0.5], [8.5, 81, 0.5], [9.5, 81, 0.5], [10, 79, 0.5], [10.5, 77, 1], [12, 74, 0.5], [12.5, 79, 0.5], [13.5, 77, 0.5], [14, 74, 1.5],
  [16, 76, 0.5], [16.5, 79, 0.5], [17.5, 79, 0.5], [18, 84, 0.5], [18.5, 83, 1], [20, 79, 0.5], [20.5, 76, 0.5], [21.5, 78, 0.5], [22, 79, 1.5],
  [24, 81, 0.5], [24.5, 84, 0.5], [25.5, 81, 0.5], [26, 79, 0.5], [26.5, 77, 0.5], [27.5, 76, 0.5], [28, 74, 1], [29, 71, 0.5], [30, 74, 1.5],
  [32, 81, 1], [33.5, 79, 0.5], [34, 77, 1], [35.5, 76, 0.5], [36, 74, 1], [37.5, 76, 0.5], [38, 79, 1.5],
  [40, 79, 1], [41.5, 76, 0.5], [42, 71, 1], [43.5, 74, 0.5], [44, 72, 0.5], [44.5, 76, 0.5], [45, 81, 2],
  [48, 77, 0.5], [48.5, 74, 0.5], [49, 77, 0.5], [50, 81, 0.5], [50.5, 77, 0.5], [51, 81, 0.5], [52, 83, 0.5], [52.5, 79, 0.5], [53, 83, 0.5], [54, 86, 1],
  [56, 84, 0.5], [57, 79, 0.5], [57.5, 81, 0.5], [58, 79, 0.5], [58.5, 76, 0.5], [59.5, 72, 1], [61, 71, 0.5], [61.5, 74, 0.5], [62, 79, 1],
];
export const LENGTH = BARS * 4 * BEAT;

const CHUNK = 2, TAIL = 1.2; // bars rendered at a time, and seconds for their last notes to ring out

/** An AudioBuffer that repeats without a seam: what rings on after the end is added to the beginning. */
export async function renderSong() {
  const n = Math.round(LENGTH * RATE), whole = new Float32Array(n);
  // In small pieces: a browser gets much slower with thousands of notes waiting in one context.
  for (let bar = 0; bar < BARS; bar += CHUNK) {
    const part = (await renderBars(bar, bar + CHUNK)).getChannelData(0), from = Math.round(bar * 4 * BEAT * RATE);
    for (let i = 0; i < part.length; i++) whole[(from + i) % n] += part[i];
  }
  const loop = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: RATE });
  loop.copyToChannel(whole, 0);
  return loop;
}

function renderBars(first, end) {
  const ctx = new OfflineAudioContext(1, Math.ceil(((end - first) * 4 * BEAT + TAIL) * RATE), RATE), out = ctx.createGain();
  out.gain.value = 0.55; out.connect(ctx.destination);
  const hiss = ctx.createBuffer(1, RATE, RATE), h = hiss.getChannelData(0);
  for (let i = 0; i < h.length; i++) h[i] = Math.random() * 2 - 1;
  const pluck = (t, note, length, gain, type, attack = 0.004, bend = 1) => {
    const o = ctx.createOscillator(), a = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(hz(note) * bend, t); if (bend !== 1) o.frequency.exponentialRampToValueAtTime(hz(note), t + 0.05);
    a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(gain, t + attack); a.gain.exponentialRampToValueAtTime(0.0004, t + length);
    o.connect(a).connect(out); o.start(t); o.stop(t + length + 0.01);
  };
  const tick = (t, length, freq, gain) => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), a = ctx.createGain();
    s.buffer = hiss; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2;
    a.gain.setValueAtTime(gain, t); a.gain.exponentialRampToValueAtTime(0.0004, t + length);
    s.connect(f).connect(a).connect(out); s.start(t, (t * 7) % 0.8); s.stop(t + length + 0.01);
  };
  const at = (beat) => (beat - first * 4) * BEAT, here = (beat) => beat >= first * 4 && beat < end * 4;
  for (const [beat, note, beats] of MELODY) { // half marimba, half whistle
    if (!here(beat)) continue;
    const t = at(beat), long = beats * BEAT + 0.22;
    pluck(t, note, long, 0.2, 'triangle'); pluck(t, note + 12, 0.16, 0.07, 'sine'); pluck(t, note, long, 0.09, 'sine', 0.05, 0.985);
  }
  CHORDS.forEach(([bass, ...notes], bar) => {
    const b = bar * 4;
    if (!here(b)) return;
    for (const [beat, up] of [[0, 0], [1.5, 0], [2, 7], [3, 12]]) pluck(at(b + beat), bass + up, 0.42, 0.34, 'triangle');
    for (const beat of [0.5, 1, 1.5, 2.5, 3, 3.5]) notes.forEach((n, i) => pluck(at(b + beat) + i * 0.012, n, beat % 1 ? 0.2 : 0.3, 0.055, 'triangle'));
    for (let i = 0; i < 8; i++) tick(at(b + i / 2), 0.045, 6200, i % 2 ? 0.1 : 0.05);          // shaker
    for (const beat of [1, 3]) { tick(at(b + beat), 0.09, 1700, 0.26); }                       // finger snap
    for (const beat of [0, 2, 2.5]) pluck(at(b + beat), 31, 0.16, beat === 2.5 ? 0.22 : 0.42, 'sine', 0.002, 2.4); // soft drum
  });
  return ctx.startRendering();
}
