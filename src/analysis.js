'use strict';
// Pure signal analysis. Series are arrays of {t: seconds, v: number}.

const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const sd = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };
const median = (a) => { const b = [...a].sort((x, y) => x - y); const m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const slice = (s, a, b) => s.filter((p) => p.t >= a && p.t < b);

function resample(s, a, b, fs) {
  const n = Math.floor((b - a) * fs), out = [];
  if (s.length < 2 || s[0].t > a + 0.5 || s[s.length - 1].t < b - 0.5) return null;
  let j = 0;
  for (let i = 0; i < n; i++) {
    const t = a + i / fs;
    while (j < s.length - 2 && s[j + 1].t < t) j++;
    const p = s[j], q = s[j + 1];
    if (q.t - p.t > 0.5) return null;             // a gap: refuse rather than invent data
    const k = Math.min(1, Math.max(0, (t - p.t) / (q.t - p.t || 1)));
    out.push(p.v + (q.v - p.v) * k);
  }
  return out;
}
function movingMean(x, w) {
  const h = w >> 1, c = [0];
  for (const v of x) c.push(c[c.length - 1] + v);
  return x.map((_, i) => { const a = Math.max(0, i - h), b = Math.min(x.length, i + h + 1); return (c[b] - c[a]) / (b - a); });
}
function bandpass(x, fs) {                          // detrend over ~1.2 s, smooth over ~0.1 s
  const d = movingMean(x, Math.round(fs * 1.2));
  return movingMean(x.map((v, i) => v - d[i]), Math.max(3, Math.round(fs * 0.1)));
}

// Beat times from the pulse waveform.
function beats(series, a, b, fs = 60) {
  const r = resample(series, a, b, fs);
  if (!r) return [];
  const x = bandpass(r, fs), thr = 0.4 * sd(x), gap = 0.42 * fs, pk = [];
  for (let i = 1; i < x.length - 1; i++) {
    if (x[i] < thr || x[i] < x[i - 1] || x[i] <= x[i + 1]) continue;
    if (pk.length && i - pk[pk.length - 1] < gap) { if (x[i] > x[pk[pk.length - 1]]) pk[pk.length - 1] = i; }
    else pk.push(i);
  }
  return pk.map((i) => {
    const den = x[i - 1] - 2 * x[i] + x[i + 1];
    return a + (i + (den ? 0.5 * (x[i - 1] - x[i + 1]) / den : 0)) / fs;
  });
}
function intervals(bt) {
  const out = [];
  for (let i = 1; i < bt.length; i++) out.push({ t: bt[i], v: bt[i] - bt[i - 1] });
  if (!out.length) return out;
  const m = median(out.map((o) => o.v));
  return out.filter((o) => o.v > 0.4 && o.v < 1.6 && Math.abs(o.v - m) < 0.3 * m);
}
// 0..1: how strongly the waveform repeats at a heartbeat-like period.
function regularity(series, a, b, fs = 60) {
  const r = resample(series, a, b, fs);
  if (!r) return null;
  const x = bandpass(r, fs);
  let best = 0;
  for (let L = Math.round(0.42 * fs); L <= Math.round(1.3 * fs) && L < x.length / 2; L++) {
    let s = 0, p = 0, q = 0;
    for (let i = 0; i + L < x.length; i++) { s += x[i] * x[i + L]; p += x[i] ** 2; q += x[i + L] ** 2; }
    if (p && q) best = Math.max(best, s / Math.sqrt(p * q));
  }
  return best;
}
// Total up-and-down travel of the breathing trace per second; small = breath held back.
function breathTravel(series, a, b, fs = 15) {
  const r = resample(series, a, b, fs);
  if (!r) return null;
  const x = movingMean(r, 5);
  let s = 0;
  for (let i = 1; i < x.length; i++) s += Math.abs(x[i] - x[i - 1]);
  return s / (b - a);
}
const zs = (vals) => {
  const ok = vals.filter((v) => v != null);
  if (ok.length < 3) return vals.map(() => null);
  const m = mean(ok), s = sd(ok);
  return vals.map((v) => (v == null || !s ? null : (v - m) / s));
};

const MIN_CONF = 20;
// events: [{round, item, t}] with t = onset in seconds.
// Which item stands apart from the other four, in a consistent direction?
function oddOneOut(pulse, breath, events, items, { pre: PRE = 4, post: POST = 9, minRounds = 2, breathWeight = 1, minItems = items.length } = {}) {
  const rows = events.map((e) => {
    const iv = intervals(beats(pulse, e.t - PRE, e.t + POST));
    const pre = iv.filter((o) => o.t < e.t).map((o) => o.v);
    const post = iv.filter((o) => o.t >= e.t + POST / 6).map((o) => o.v);
    const conf = slice(pulse, e.t - PRE, e.t + POST).map((p) => p.c).filter((c) => c != null);
    const readable = !conf.length || mean(conf) >= MIN_CONF;   // a poor pulse is left out, breathing still counts
    return { ...e, conf: conf.length ? mean(conf) : null,
      ibi: readable && pre.length >= (PRE >= 4 ? 2 : 1) && post.length >= Math.round(POST / 2.25) ? (mean(post) - mean(pre)) * 1000 : null,
      breath: breathTravel(breath, e.t, e.t + POST) };
  });
  const rounds = [...new Set(rows.map((r) => r.round))];
  for (const k of ['ibi', 'breath']) for (const n of rounds) {
    const g = rows.filter((r) => r.round === n), z = zs(g.map((r) => r[k]));
    g.forEach((r, i) => { r[k + 'Z'] = z[i]; });
  }
  const table = items.map((item) => {
    const g = rows.filter((r) => r.item === item), o = { item };
    for (const k of ['ibi', 'breath']) {
      const v = g.map((r) => r[k + 'Z']).filter((x) => x != null);
      o[k + 'N'] = v.length;
      o[k] = v.length >= minRounds ? mean(v) : null;
    }
    const p = [[o.ibi, 1], [o.breath, breathWeight]].filter(([x]) => x != null), w = p.reduce((s, [, k]) => s + k, 0);
    o.score = w ? Math.sqrt(p.reduce((s, [x, k]) => s + k * x * x, 0) / w) : null;
    return o;
  });
  const ranked = table.filter((r) => r.score != null).sort((a, b) => b.score - a.score);
  return { rows, table, guess: ranked.length >= minItems ? ranked[0].item : null,
    margin: ranked.length >= minItems ? ranked[0].score - ranked[1].score : null };
}
// The smile score flickers even during a steady laugh, so a smile is a short
// burst: 3 samples at or above the line within 0.5 s. Returns its time or null.
const SMILE_LINE = 8;
function firstSmile(series, a, b) {
  const hit = slice(series, a, b).filter((p) => p.v >= SMILE_LINE);
  for (let i = 2; i < hit.length; i++) if (hit[i].t - hit[i - 2].t <= 0.5) return hit[i].t;
  return null;
}
module.exports = { SMILE_LINE, firstSmile, mean, sd, median, slice, beats, intervals, regularity, breathTravel, oddOneOut };
