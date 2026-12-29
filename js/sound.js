// All sounds are synthesised, so there are no audio files to load.
let ctx;

export function unlock() {
  ctx ??= new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
}

export function tone(freq, length, { type = 'sine', gain = 0.2, to = freq, delay = 0 } = {}) {
  if (ctx?.state !== 'running') return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.001, t + length);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + length);
}

export function noise(length, freq, gain) {
  if (ctx?.state !== 'running') return;
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2;
  const src = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const amp = ctx.createGain();
  src.buffer = buffer;
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ctx.destination);
  src.start();
}

export function hit(club, power) {
  if (club === 'putter') return tone(900, 0.07, { type: 'triangle', to: 500, gain: 0.25 });
  noise(0.35, 900, 0.3 * power); // whoosh
  noise(0.08, 2600, 0.9);
  tone(club === 'driver' ? 1500 : 1000, 0.12, { type: 'triangle', to: 300, gain: 0.4 });
}

export function event(name) {
  if (name === 'wall') tone(420, 0.07, { to: 210, gain: 0.25 });
  if (name === 'bounce') tone(170, 0.09, { to: 80, gain: 0.25 });
  if (name === 'bump') tone(240, 0.14, { type: 'square', to: 120, gain: 0.08 });
  if (name === 'tree') noise(0.3, 1800, 0.6);
  if (name === 'splash') noise(0.8, 700, 1);
  if (name === 'holed') {
    tone(300, 0.12, { type: 'triangle', to: 180, gain: 0.3 });
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, { type: 'triangle', gain: 0.2, delay: 0.2 + i * 0.12 }));
  }
}
