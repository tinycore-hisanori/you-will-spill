'use strict';
const A = require('./analysis');
const { DemoSource } = require('./demo');
const { MetricType, breathingMetrics } = require('@smartspectra/node-sdk/renderer');
const { decodeMetrics } = require('@smartspectra/node-sdk/messages');
const $ = (id) => document.getElementById(id);
const HAPPY = 5;
const ITEMS = [['🍮', 'プリン'], ['👑', '王冠'], ['🔑', '金の鍵'], ['🐟', '高級マグロ'], ['🎻', 'バイオリン']];
const DECOY = ['🍎', 'りんご'];
const HINTS = { 0: '測れています。', 1: '顔が見つかりません。カメラの正面に来てください。', 2: '顔が2つ以上映っています。1人にしてください。',
  3: '顔を左右の中央に合わせてください。', 5: '暗すぎます。顔に光を当ててください。', 6: '明るすぎます。', 7: '胸が映っていません。少し離れてください。',
  10: 'カメラの調整中です。', 11: 'カメラのコマ数が足りません。部屋を明るくしてください。', 12: '動きすぎです。じっとしてください。',
  13: '近すぎます。少し離れてください。', 14: '遠すぎます。少し近づいてください。', 15: '顔が上すぎます。', 16: '顔が下すぎます。', 17: '顔をカメラにまっすぐ向けてください。' };
const ERRORS = { 2: 'このAPIキーは通りませんでした。Presageのページでキーをもう一度コピーし、貼り直してください。', 4: '利用枠を使い切りました。', 5: 'ネットワークにつながりません。', 7: 'カメラを使えません。ほかのアプリが使っていないか確認してください。', 13: 'このキーでは使えない信号があります。' };

let info, sdk, failed = false, busy = false, cancelled = false, stream = null;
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

function draw(id, s, span, lo, hi) {
  const cv = $(id), g = cv.getContext('2d'), W = cv.width, H = cv.height, t1 = now(), t0 = t1 - span;
  g.clearRect(0, 0, W, H);
  let i = s.length; while (i > 0 && s[i - 1].t > t0) i--;
  const w = s.slice(i); if (w.length < 2) return;
  if (lo === undefined) { lo = Infinity; hi = -Infinity; for (const p of w) { if (p.v < lo) lo = p.v; if (p.v > hi) hi = p.v; } }
  const k = (H - 12) / (hi - lo || 1);
  g.beginPath(); g.lineWidth = 2; g.strokeStyle = '#b5372a';
  w.forEach((p, n) => { const x = (p.t - t0) / span * W, y = H - 6 - (p.v - lo) * k; if (n && p.t - w[n - 1].t < 0.5) g.lineTo(x, y); else g.moveTo(x, y); });
  g.stroke();
}
function paint() {
  if (!$('lab').hidden && $('stage').hidden) {
    draw('cPulse', S.pulse, 12); draw('cBreath', S.breath, 30); draw('cSmile', S.smile, 30, 0, 100);
    const p = S.bpm.at(-1), b = S.breathConf.at(-1), s = S.smile.at(-1), l = S.lag.slice(-20);
    $('pNow').textContent = p ? `${p.v.toFixed(0)} 拍/分・信頼度 ${p.c.toFixed(0)}（40以上が目安）` : '12秒ほどで出ます';
    $('bNow').textContent = b ? `${b.v.toFixed(0)} 回/分・信頼度 ${b.c.toFixed(0)}（45以上が目安）` : '30秒ほどで出ます';
    $('sNow').textContent = s ? `${s.v.toFixed(0)} / 100` : '';
    $('lag').textContent = l.length ? `波形が届くまでの遅れ：${A.median(l.map((x) => x.v)).toFixed(1)} 秒` : '';
  }
  requestAnimationFrame(paint);
}

// Pasted keys often carry spaces, line breaks or quotes.
const cleanKey = () => $('key').value.replace(/[\s"'`\u200b\ufeff]/g, '');
function keyInfo() { const k = cleanKey(); $('keyinfo').textContent = k ? `${k.length} 文字` : ''; }
async function start() {
  const key = cleanKey();
  if (!info.demo && !key) { $('keyerr').textContent = 'APIキーを貼ってください。'; $('keyerr').hidden = false; $('key').focus(); return; }
  $('agree').disabled = true; $('keyerr').hidden = true;
  if (!info.demo && !$('remember').checked) await window.lab.forgetKey();
  let keyOk = false;
  for (const k in S) S[k].length = 0;
  if (info.demo) sdk = new DemoSource();
  else {
    const { SmartSpectraSDK } = require('@smartspectra/node-sdk/renderer');
    sdk = new SmartSpectraSDK({ apiKey: key, enableTelemetry: false,
      requestedMetrics: [...breathingMetrics, MetricType.PULSE_RATE, MetricType.ARTERIAL_PRESSURE_TRACE, MetricType.EXPRESSIONS] });
    sdk.on('streamAvailable', (s) => { stream = s; $('cam').srcObject = s; });
  }
  sdk.on('validationStatus', (code) => {
    if (failed) return;
    if (S.valid.at(-1)?.v !== code) S.valid.push({ t: now(), v: code });
    $('hint').textContent = HINTS[code] || `調整してください（コード ${code}）`; $('hint').className = 'hint' + (code === 0 ? ' ok' : '');
  });
  sdk.on('processingStatus', () => {});
  sdk.on('error', async (code, msg) => {
    if (failed) return;
    failed = true; cancelled = true; console.error('SDK error', code, msg);
    if (code === 2) await window.lab.forgetKey();
    window.lab.restart(code);
  });
  sdk.on('metrics', (buf) => { if (!keyOk) { keyOk = true; if (!info.demo && $('remember').checked) window.lab.saveKey(key); } try { onMetrics(info.demo ? buf : decodeMetrics(buf)); } catch (e) { console.error(e); } });
  $('consent').hidden = true; $('lab').hidden = false; $('hint').textContent = '準備中…'; $('hint').className = 'hint'; $('result').innerHTML = '';
  try { await sdk.start(); } catch (e) { $('hint').textContent = `始められませんでした：${e.message}`; $('hint').className = 'hint err'; }
}
const stop = () => window.lab.restart();

const sleep = (s) => new Promise((ok, no) => {
  const end = now() + s;
  const h = setInterval(() => {
    if (cancelled) { clearInterval(h); no(new Error('cancelled')); } else if (now() >= end) { clearInterval(h); ok(); }
  }, 40);
});
function show(big, sub = '', text = false) { $('big').textContent = big; $('big').className = text ? 'text' : ''; $('sub').textContent = sub; $('count').textContent = ''; }
async function phase(label, sub, s) {
  show(label, sub, true); const a = now();
  for (let k = s; k > 0; k--) { $('count').textContent = `あと ${k} 秒`; await sleep(1); }
  return [a, now()];
}
async function run(name, fn) {
  if (busy) return;
  if (S.pulse.length < 30 || now() - S.pulse.at(-1).t > 6) { $('result').textContent = '脈の波形がまだ届いていません。上のグラフが動き出してから押してください。'; return; }
  busy = true; cancelled = false; $('result').innerHTML = ''; $('stage').hidden = false; $('cancel').focus();
  try { await fn(); } catch (e) { $('result').textContent = e.message === 'cancelled' ? '中止しました。' : `エラー：${e.message}`; }
  finally { busy = false; $('stage').hidden = true; $('result').scrollIntoView({ block: 'start' }); if (info.demo) { sdk.hold = false; sdk.smile = 0; sdk.react = null; } }
}
const stamp = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`; };
async function save(name, from, summary) {
  const id = (info.demo ? 'demo-' : '') + stamp() + '-' + name, rows = ['signal,t_seconds,value,confidence'];
  for (const k of ['pulse', 'bpm', 'breath', 'breathConf', 'smile', 'valid']) for (const p of S[k]) if (p.t >= from - 10) rows.push(`${k === 'breathConf' ? 'breath_rate' : k},${(p.t - from).toFixed(4)},${p.v},${p.c ?? ''}`);
  await window.lab.save(id + '.csv', rows.join('\n') + '\n');
  await window.lab.save(id + '.json', JSON.stringify({ app: info.version, demo: info.demo, test: name, startedAt: new Date(from * 1000).toISOString(), ...summary }, null, 1));
  return id;
}
const f = (v, n = 0) => (v == null || Number.isNaN(v) ? '—' : v.toFixed(n));
const avg = (a) => { const b = a.filter((x) => x != null); return b.length ? A.mean(b) : null; };
const table = (head, rows) => `<table><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`;
const TAIL = 4;                                              // wait for late samples before analysing

async function testHold() {
  const from = now(), free = [], hold = [];
  await phase('ふつうに息をして、じっとする', '', 5);
  for (let k = 0; k < 3; k++) {
    free.push(await phase('ふつうに息をする', `${k + 1} / 3 回目`, 10));
    if (info.demo) sdk.hold = true;
    hold.push(await phase('息を止める', '苦しくなったら、すぐ吸ってください', 6));
    if (info.demo) sdk.hold = false;
  }
  show('集計中', '', true); await sleep(TAIL);
  // Compare equal 5 s windows, so window length cannot favour either side.
  const m = (w) => { const a = w[1] - 5.2, b = w[1] - 0.2; return { reg: A.regularity(S.pulse, a, b), conf: avg(A.slice(S.pulse, a, b).map((p) => p.c)), travel: A.breathTravel(S.breath, a, b) }; };
  const F = free.map(m), H = hold.map(m);
  await save('hold', from, { free: free.map((w, i) => ({ from: w[0] - from, to: w[1] - from, ...F[i] })), hold: hold.map((w, i) => ({ from: w[0] - from, to: w[1] - from, ...H[i] })) });
  const col = (k, X) => X.map((x) => x[k]), r0 = avg(col('reg', F)), r1 = avg(col('reg', H));
  $('result').innerHTML = `<p class="verdict">${r0 == null || r1 == null ? '波形が途切れて比べられませんでした' : r1 > r0 + 0.05 ? '息を止めた方が、脈の波形がきれいでした' : r1 < r0 - 0.05 ? '息を止めた方が、脈の波形が乱れました' : 'はっきりした差はありませんでした'}</p>`
    + table(['', 'ふつうの息', '息止め'], [['脈の規則正しさ（1が最高）', f(r0, 2), f(r1, 2)], ['SDKの信頼度', f(avg(col('conf', F))), f(avg(col('conf', H)))], ['胸の動きの量', f(avg(col('travel', F)), 2), f(avg(col('travel', H)), 2)]]);
}
async function testFace() {
  const from = now(), W = {};
  W.plain = await phase('ふつうの顔', '', 9);
  W.cheeks = await phase('頬をふくらませる', '牛乳を含んだつもりで。鼻で息をしてOK', 9);
  await phase('ふつうの顔', 'いったん戻す', 4);
  if (info.demo) sdk.smile = 75;
  W.smile = await phase('思いきり笑う', '', 9);
  if (info.demo) sdk.smile = 0;
  show('集計中', '', true); await sleep(TAIL);
  const R = {};
  for (const k in W) { const a = W[k][0] + 2, b = W[k][1], s = A.slice(S.smile, a, b).map((p) => p.v); R[k] = { smile: s.length ? A.median(s) : null, max: s.length ? Math.max(...s) : null, at: (() => { const x = A.firstSmile(S.smile, W[k][0], b); return x == null ? null : x - W[k][0]; })(), conf: avg(A.slice(S.pulse, a, b).map((p) => p.c)), reg: A.regularity(S.pulse, a, b) }; }
  await save('face', from, { result: R });
  const good = R.smile.at != null && R.cheeks.at == null && R.plain.at == null;
  $('result').innerHTML = `<p class="verdict">${R.smile.smile == null ? '表情が取れませんでした' : good ? '頬をふくらませた顔と笑顔を見分けられます' : R.smile.at == null ? '笑顔を拾えませんでした。もっと大きく笑ってみてください' : '笑っていない顔も、笑顔と判定されました'}</p>`
    + table(['', 'ふつう', '頬ふくらませ', '笑顔'], [['笑顔と判定', ...['plain', 'cheeks', 'smile'].map((k) => (R[k].at == null ? 'なし' : `${f(R[k].at, 1)} 秒後`))], ['笑顔の値（中央）', ...['plain', 'cheeks', 'smile'].map((k) => f(R[k].smile))], ['笑顔の値（最大）', ...['plain', 'cheeks', 'smile'].map((k) => f(R[k].max))], ['脈の信頼度', ...['plain', 'cheeks', 'smile'].map((k) => f(R[k].conf))], ['脈の規則正しさ', ...['plain', 'cheeks', 'smile'].map((k) => f(R[k].reg, 2))]]);
}
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
async function testItem() {
  const from = now(), ev = [], names = ITEMS.map((x) => x[1]);
  show(ITEMS.map((x) => x[0]).join(' '), '1つだけ、心の中で「盗んで」ください。アプリには教えません。');
  for (let k = 12; k > 0; k--) { $('count').textContent = `あと ${k} 秒で始まります`; await sleep(1); }
  await phase('顔に出さず、じっとする', '盗んだ物が出ても、平気なふりをしてください', 6);
  let prev = null;
  for (let r = 0; r < 3; r++) {
    let o; do { o = shuffle(ITEMS); } while (o[0][1] === prev); prev = o[4][1];
    for (const [e, n] of [DECOY, ...o]) {                      // the first picture always gets a reaction, so it is not scored
      show(e, n); const t = now();
      if (n !== DECOY[1]) ev.push({ round: r, item: n, t });
      if (info.demo && n === names[2]) sdk.react = t;
      await sleep(4); show('＋', ''); await sleep(6 + Math.random());
    }
  }
  show('集計中', '', true); await sleep(TAIL);
  const R = A.oddOneOut(S.pulse, S.breath, ev, names);
  R.rows.forEach((x) => { x.smileMax = Math.max(0, ...A.slice(S.smile, x.t, x.t + 6).map((p) => p.v)); });
  const id = await save('items', from, { events: ev.map((e) => ({ ...e, t: e.t - from })), rows: R.rows.map((x) => ({ ...x, t: x.t - from })), table: R.table, guess: R.guess, margin: R.margin, truth: null });
  $('result').innerHTML = `<p class="verdict">${R.guess ? `盗んだのは「${R.guess}」ですね？` : '信号が足りず、当てられませんでした'}</p>`
    + table(['品物', '拍の間隔のずれ', '呼吸のずれ', '浮き具合'], R.table.map((x) => [x.item, `${f(x.ibi, 2)}（${x.ibiN}/3回）`, `${f(x.breath, 2)}（${x.breathN}/3回）`, f(x.score, 2)]))
    + `<p>本当に盗んだのは？（正直に押してください）</p><div class="pick">${names.map((n) => `<button data-n="${n}">${n}</button>`).join('')}</div><p id="tally"></p>`;
  $('result').querySelectorAll('.pick button').forEach((b) => b.addEventListener('click', async () => {
    const truth = b.dataset.n; $('result').querySelectorAll('.pick button').forEach((x) => { x.disabled = true; });
    await window.lab.save(id + '-answer.json', JSON.stringify({ guess: R.guess, truth, hit: R.guess === truth }));
    const key = info.demo ? 'tally-demo' : 'tally', T = JSON.parse(localStorage.getItem(key) || '{"n":0,"hit":0,"none":0}');
    T.n++; if (R.guess === truth) T.hit++; if (!R.guess) T.none++; localStorage.setItem(key, JSON.stringify(T));
    $('tally').textContent = `${R.guess === truth ? '的中！' : R.guess ? 'はずれ。冤罪でした。' : '判定なし。'} これまで ${T.n} 回中 ${T.hit} 回的中（あてずっぽうなら ${(T.n / 5).toFixed(1)} 回）`;
  }));
}

(async () => {
  info = await window.lab.info();
  $('ver').textContent = 'v' + info.version; if (info.demo) { $('mode').textContent = '模擬信号で動作中（実測ではありません）'; $('keyrow').hidden = true; }
  else { const k = await window.lab.loadKey(); if (k) { $('key').value = k; $('remember').checked = true; } }
  if (info.lastError) {
    $('keyerr').textContent = `${ERRORS[info.lastError] || '測定が止まりました。もう一度始めてください。'}（コード ${info.lastError}）`;
    $('keyerr').hidden = false; $('remember').checked = true; $('key').focus();
  }
  keyInfo(); $('key').oninput = keyInfo; $('key').onkeydown = (e) => { if (e.key === 'Enter') start(); };
  $('showkey').onchange = (e) => { $('key').type = e.target.checked ? 'text' : 'password'; };
  $('agree').onclick = start; $('stop').onclick = stop; $('cancel').onclick = () => { cancelled = true; };
  $('folder').onclick = () => window.lab.openData();
  $('showcam').onchange = (e) => { $('cam').hidden = !e.target.checked; };
  $('tHold').onclick = () => run('hold', testHold); $('tFace').onclick = () => run('face', testFace); $('tItem').onclick = () => run('items', testItem);
  paint();
})();
