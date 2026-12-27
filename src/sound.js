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
const gagSounds = [
  () => { tone('sawtooth', 110, 104, 0.35, 0.16); tone('sawtooth', 98, 70, 0.7, 0.16, 0.4); },
  () => { for (let i = 0; i < 4; i++) tone('square', 1100, 900, 0.09, 0.07, i * 0.14); tone('triangle', 420, 300, 0.4, 0.2, 0.7); },
  () => { tone('sine', 300, 1300, 0.5, 0.18); tone('sine', 1300, 200, 0.5, 0.18, 0.55); },
  () => { tone('square', 330, 320, 0.18, 0.1); tone('square', 262, 255, 0.4, 0.1, 0.25); },
  () => { for (const [i, f] of [392, 392, 523, 659].entries()) tone('triangle', f, f, 0.22, 0.2, i * 0.2); },
  () => { for (const [i, f] of [523, 587, 659, 698, 784].entries()) tone('sine', f, f, 0.16, 0.16, i * 0.16); tone('sine', 784, 60, 0.7, 0.2, 0.95); },
];
module.exports = {
  wake: () => ctx().resume(),
  gag: (i) => gagSounds[i % gagSounds.length](),
  calm: () => tone('sine', 440, 440, 0.6, 0.05),              // the same soft note for every picture
  spit: () => { tone('sine', 180, 90, 0.12, 0.3); noise(0.9, 2600, 500, 0.7, 0.08); noise(0.5, 900, 300, 0.3, 0.5); },
  refill: () => { for (let i = 0; i < 7; i++) tone('sine', 260 + i * 60, 330 + i * 70, 0.09, 0.12, i * 0.11); },
  cheer: () => { for (const [i, f] of [523, 659, 784, 1047].entries()) tone('triangle', f, f, 0.3, 0.2, i * 0.13); },
  dark: () => { noise(0.25, 200, 60, 1.2); tone('sine', 90, 34, 1.4, 0.6); },
  accuse: () => { for (const f of [147, 175, 208]) tone('sawtooth', f, f * 0.98, 1.3, 0.12); },
  blip: () => tone('square', 150 + Math.random() * 40, 120, 0.035, 0.05),
  sad: () => { for (const [i, f] of [311, 294, 277, 262].entries()) tone('sawtooth', f, f * (i === 3 ? 0.9 : 1), i === 3 ? 0.9 : 0.28, 0.1, i * 0.3); },
};
