'use strict';
// IIR high-pass for the pulse picture: drops the very slow wander (0.x Hz: breathing, posture) and keeps the beat.
function biquad(x, [b0, b1, b2, a1, a2]) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return x.map((v) => { const y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; return y; });
}
function coef(kind, fc, fs) {                                    // 2nd-order Butterworth
  const k = Math.tan(Math.PI * fc / fs), n = 1 / (1 + Math.SQRT2 * k + k * k), a1 = 2 * (k * k - 1) * n, a2 = (1 - Math.SQRT2 * k + k * k) * n;
  return kind === 'high' ? [n, -2 * n, n, a1, a2] : [k * k * n, 2 * k * k * n, k * k * n, a1, a2];
}
// Forwards and then backwards, so the beats stay where they are in time. Mirrored ends keep the edges quiet.
function zeroPhase(x, kind, fc, fs) {
  const m = Math.min(x.length - 1, Math.round(fs * 3)), a = x[0], b = x[x.length - 1], c = coef(kind, fc, fs);
  const pad = [...x.slice(1, m + 1).reverse().map((v) => 2 * a - v), ...x, ...x.slice(-m - 1, -1).reverse().map((v) => 2 * b - v)], z = pad.reduce((s, v) => s + v, 0) / pad.length;
  const y = biquad(biquad(pad.map((v) => v - z), c).reverse(), c).reverse();
  return y.slice(m, m + x.length);
}
const HIGH = 0.7, LOW = 5, FS = 60;
// Returns { t, raw, clean } on an even time grid, or null when samples are missing.
function pulsePicture(series, from, to) {
  const s = series.filter((p) => p.t >= from - 0.3 && p.t <= to + 0.3);
  if (s.length < 30 || s[0].t > from + 0.5 || s[s.length - 1].t < to - 0.5) return null;
  const t = [], raw = []; let j = 0;
  for (let u = Math.max(from, s[0].t); u <= Math.min(to, s[s.length - 1].t); u += 1 / FS) {
    while (j < s.length - 2 && s[j + 1].t < u) j++;
    const p = s[j], q = s[j + 1]; if (q.t - p.t > 0.5) return null;
    t.push(u); raw.push(p.v + (q.v - p.v) * Math.min(1, Math.max(0, (u - p.t) / (q.t - p.t || 1))));
  }
  return { t, raw, clean: zeroPhase(zeroPhase(raw, 'high', HIGH, FS), 'low', LOW, FS) };
}
module.exports = { pulsePicture, zeroPhase };
