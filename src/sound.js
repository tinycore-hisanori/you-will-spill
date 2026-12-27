'use strict';
// All effects are synthesised here; no audio files.
let ac;
const ctx = () => (ac ||= new AudioContext());
function tone(type, f0, f1, dur, vol = 0.2, at = 0) {
  const c = ctx(), t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, f0, f1, vol = 0.4, at = 0) {
  const c = ctx(), t = c.currentTime + at, b = c.createBuffer(1, c.sampleRate * dur, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = b; f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(c.destination); s.start(t);
}
// A lip-flap: a buzzy tone chopped at an uneven 20-40 Hz.
function raspberry(dur, vol = 0.32) {
  const c = ctx(), t = c.currentTime, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
  o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 900; g.gain.setValueAtTime(0, t);
  for (let x = 0; x < dur; x += 0.02 + Math.random() * 0.018) { const k = x / dur; o.frequency.setValueAtTime(150 - 70 * k + Math.random() * 45 + 30 * Math.sin(x * 9), t + x); g.gain.setValueAtTime(vol, t + x); g.gain.linearRampToValueAtTime(vol * 0.12, t + x + 0.017); }
  g.gain.linearRampToValueAtTime(0, t + dur + 0.03); o.connect(f).connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
}
module.exports = {
  wake: () => ctx().resume(),
  raspberry,
  squeak: (i) => { tone('sine', 500 + i * 180, 900 + i * 260, 0.13, 0.22); tone('sine', 850 + i * 200, 700 + i * 200, 0.1, 0.14, 0.13); },
  solemn: () => { for (const [i, f] of [392, 440, 494].entries()) { tone('triangle', f, f, 0.55, 0.14, i * 0.5); tone('triangle', f / 2, f / 2, 0.55, 0.1, i * 0.5); } },
  rotor: (d) => { let x = 0, gap = 0.2; while (x < d) { noise(0.06, 300, 120, 0.8, x); x += gap; gap = Math.max(0.045, gap * 0.87); } tone('sawtooth', 60, 260, d, 0.08); },
  tick: (i) => tone('triangle', [330, 392, 494][i], [330, 392, 494][i], 0.18, 0.22),
  pop: () => { tone('sine', 900, 300, 0.07, 0.3); },
  wedding: () => { for (const [i, f] of [392, 523, 523, 523].entries()) tone('triangle', f, f, [0.35, 0.2, 0.12, 0.6][i], 0.2, [0, 0.38, 0.66, 0.8][i]); },
  kiss: () => { tone('sine', 1500, 700, 0.09, 0.2, 0.45); tone('sine', 600, 1700, 0.08, 0.2, 0.55); },
  flap: (d) => { for (let x = 0; x < d; x += 0.13) noise(0.07, 700, 300, 0.35, x); },
  bell: () => { for (const x of [0, 0.16, 1.2, 1.36]) tone('sine', 2100, 2090, 0.3, 0.12, x); for (let x = 0; x < 2.4; x += 0.3) tone('sine', 1300, 1500, 0.08, 0.05, x); },
  scream: () => tone('sawtooth', 500, 1600, 0.6, 0.12),
  engine: (d) => { tone('sawtooth', 120, 70, d, 0.14); tone('square', 420, 415, 0.12, 0.12, 0.15); tone('square', 420, 415, 0.25, 0.12, 0.33); },
  backup: (n) => { for (let i = 0; i < n; i++) tone('square', 1000, 1000, 0.2, 0.08, i * 0.42); },
  sting: (i) => { for (const f of [[98, 147], [98, 147], [92, 139, 185]][i]) tone('sawtooth', f, f, i === 2 ? 1.2 : 0.35, 0.18); noise(0.12, 200, 80, 0.8); },
  calm: () => tone('sine', 440, 440, 0.6, 0.05),              // the same soft note for every picture
  spit: () => { tone('sine', 180, 90, 0.12, 0.3); noise(0.9, 2600, 500, 0.7, 0.08); noise(0.5, 900, 300, 0.3, 0.5); },
  gulp: () => { tone('sine', 420, 120, 0.16, 0.3); tone('sine', 300, 90, 0.2, 0.25, 0.14); },
  refill: () => { for (let i = 0; i < 7; i++) tone('sine', 260 + i * 60, 330 + i * 70, 0.09, 0.12, i * 0.11); },
  cheer: () => { for (const [i, f] of [523, 659, 784, 1047].entries()) tone('triangle', f, f, 0.3, 0.2, i * 0.13); },
  dark: () => { noise(0.25, 200, 60, 1.2); tone('sine', 90, 34, 1.4, 0.6); },
  accuse: () => { for (const f of [147, 175, 208]) tone('sawtooth', f, f * 0.98, 1.3, 0.12); },
  blip: () => tone('square', 150 + Math.random() * 40, 120, 0.035, 0.05),
  sad: () => { for (const [i, f] of [311, 294, 277, 262].entries()) tone('sawtooth', f, f * (i === 3 ? 0.9 : 1), i === 3 ? 0.9 : 0.28, 0.1, i * 0.3); },
};
