'use strict';
// One place that turns SDK packets into plain time series.
const { MetricType, breathingMetrics } = require('@smartspectra/node-sdk/renderer');
const { decodeMetrics } = require('@smartspectra/node-sdk/messages');
const { DemoSource } = require('./demo');
const HAPPY = 5;
const S = { pulse: [], pulseConf: [], bpm: [], breath: [], breathConf: [], smile: [], valid: [], lag: [] };
const now = () => Date.now() / 1000;
const num = (t) => (t && typeof t.toNumber === 'function' ? t.toNumber() : Number(t || 0)) / 1e6;

function add(key, t, v, c) {
  const s = S[key], last = s.length ? s[s.length - 1].t : -Infinity;
  if (!(t > last) || !Number.isFinite(v)) return;          // drop repeats and out-of-order samples
  s.push(c === undefined ? { t, v } : { t, v, c });
}
function onMetrics(m) {
  const c = m.cardio || {}, b = m.breathing || {}, f = m.face || {};
  for (const x of c.arterialPressureTrace || []) add('pulse', num(x.timestamp), x.value, x.confidence);
  for (const x of c.pulseRate || []) add('bpm', num(x.timestamp), x.value, x.confidence);
  for (const x of b.upperTrace || []) add('breath', num(x.timestamp), x.value);
  for (const x of b.rate || []) add('breathConf', num(x.timestamp), x.value, x.confidence);
  for (const x of f.expression || []) add('smile', num(x.timestamp), (x.scores || []).find((s) => s.type === HAPPY)?.confidence ?? 0);
  const p = S.pulse[S.pulse.length - 1];
  if (p && (c.arterialPressureTrace || []).length) S.lag.push({ t: now(), v: now() - p.t });
}
// Pasted keys often carry spaces, line breaks or quotes.
const cleanKey = (raw) => raw.replace(/[\s"'`\u200b\ufeff]/g, '');

// handlers: { stream, valid(code), firstData() }. Fatal errors restart the app (see main.js).
// breathing: also ask for the chest traces. That makes the SDK insist on seeing the chest, and on a real
// recording the pulse was lost each time a puff of the cheeks moved the chest out of view. The game goes without.
function openSource({ demo, key, breathing = false, handlers = {} }) {
  for (const k in S) S[k].length = 0;
  let failed = false, seen = false, sdk;
  if (demo) sdk = new DemoSource();
  else {
    const { SmartSpectraSDK } = require('@smartspectra/node-sdk/renderer');
    sdk = new SmartSpectraSDK({ apiKey: key, enableTelemetry: false,
      requestedMetrics: [...(breathing ? breathingMetrics : []), MetricType.PULSE_RATE, MetricType.ARTERIAL_PRESSURE_TRACE, MetricType.EXPRESSIONS] });
    sdk.on('streamAvailable', (s) => handlers.stream?.(s));
  }
  sdk.on('validationStatus', (code) => {
    if (S.valid.at(-1)?.v !== code) S.valid.push({ t: now(), v: code });
    handlers.valid?.(code);
  });
  sdk.on('processingStatus', () => {});
  sdk.on('error', async (code, msg) => {
    if (failed) return;
    failed = true; console.error('SDK error', code, msg);
    if (code === 2) await window.lab.forgetKey();
    window.lab.restart(code);
  });
  sdk.on('metrics', (buf) => {
    if (!seen) { seen = true; handlers.firstData?.(); }
    try { onMetrics(demo ? buf : decodeMetrics(buf)); } catch (e) { console.error(e); }
  });
  return sdk;
}
const stamp = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`; };
async function saveRun(info, name, from, summary) {
  const id = (info.demo ? 'demo-' : '') + stamp() + '-' + name, rows = ['signal,t_seconds,value,confidence'];
  for (const k of ['pulse', 'bpm', 'breath', 'breathConf', 'smile', 'valid']) for (const p of S[k]) if (p.t >= from - 10) rows.push(`${k === 'breathConf' ? 'breath_rate' : k},${(p.t - from).toFixed(4)},${p.v},${p.c ?? ''}`);
  await window.lab.save(id + '.csv', rows.join('\n') + '\n');
  await window.lab.save(id + '.json', JSON.stringify({ app: info.version, demo: info.demo, test: name, startedAt: new Date(from * 1000).toISOString(), ...summary }, null, 1));
  return id;
}
module.exports = { S, now, cleanKey, openSource, saveRun };
