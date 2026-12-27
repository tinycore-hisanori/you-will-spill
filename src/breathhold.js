'use strict';
// Was the breath really held? The recipe the author used as a graduate student: take out the wander of
// the baseline (then with an IIR filter that removed the very low frequencies), full-wave rectify, take the envelope,
// and look at its peak.
// There a breath was held for about 30 s. Here it is 7 s, too short for that filter to settle (on a real
// recording it mixed held and normal stretches up), so the average of the stretch serves as its baseline.
// The low-pass filter below only smooths out camera noise.
const FS = 30, CUTOFF = 0.5, ENVELOPE = 0.2;

function lowpass(x, fc = CUTOFF, fs = FS) {                    // 2nd-order Butterworth
  const k = Math.tan(Math.PI * fc / fs), n = 1 / (1 + Math.SQRT2 * k + k * k);
  const a0 = k * k * n, b1 = 2 * (k * k - 1) * n, b2 = (1 - Math.SQRT2 * k + k * k) * n;
  let x1 = x[0], x2 = x[0], y1 = x[0], y2 = x[0];
  return x.map((v) => { const y = a0 * (v + 2 * x1 + x2) - b1 * y1 - b2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; return y; });
}
function sway(series, a, b) {                                   // peak of the envelope; null when data is missing
  const s = series.filter((p) => p.t >= a - 3 && p.t <= b);
  if (s.length < 2 || s[0].t > a + 0.3 || s[s.length - 1].t < b - 0.5) return null;
  const from = s[0].t, x = []; let j = 0;
  for (let t = from; t <= Math.min(b, s[s.length - 1].t); t += 1 / FS) {
    while (j < s.length - 2 && s[j + 1].t < t) j++;
    const p = s[j], q = s[j + 1]; if (q.t - p.t > 0.5) return null;
    x.push(p.v + (q.v - p.v) * Math.min(1, Math.max(0, (t - p.t) / (q.t - p.t || 1))));
  }
  const y = lowpass(x).filter((_, i) => from + i / FS >= a), m = y.reduce((u, v) => u + v, 0) / y.length;
  const once = lowpass(y.map((v) => Math.abs(v - m)), ENVELOPE).reverse();
  return Math.max(...lowpass(once, ENVELOPE));                  // forwards and backwards: no delay
}
// holds: [[from, to]]; rest: [from, to] of ordinary breathing in the same session.
const LINE = 0.2;                                               // under a fifth of the usual breathing counts as held
function heldBreaths(series, holds, rest) {
  const usual = rest[1] - rest[0] >= 6 ? sway(series, rest[0], rest[1]) : null;
  if (!usual) return null;
  const r = holds.map(([a, b]) => sway(series, a + 1.2, b)).filter((v) => v != null);   // the last breath in is still finishing at first
  return r.length ? { usual, peaks: r, held: r.filter((v) => v < LINE * usual).length, of: r.length } : null;
}
module.exports = { lowpass, sway, heldBreaths };
