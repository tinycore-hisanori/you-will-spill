'use strict';
const A = require('./analysis');
const FX = require('./sound');
const chaos = require('./chaos');
const { pulsePicture } = require('./filters');
const { T } = require('./text');
const { S, now, cleanKey, openSource, saveRun } = require('./signals');
const $ = (id) => document.getElementById(id);
const ITEMS = ['pudding', 'crown', 'key', 'tuna', 'violin'];
const COLOR = { pudding: '#e0a21b', crown: '#b3261e', key: '#6b8e23', tuna: '#2a6fb0', violin: '#8e44ad' };
// Seconds. The cheeks are full, and the breath is held, for PUFF + GAG; the thing shows up inside that quiet window.
const PUFF = 0.8, GAG = chaos.BEATS.total, REST = 2.8, PRE = chaos.BEATS.what, POST = GAG - PRE;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* optional */ } } };

let info, sdk, lang = store.get('lang', 'en'), t = T[lang], code = -1, run = null, cancelled = false;
const img = (n) => `assets/${n}.webp`;
const show = (id) => { for (const p of document.querySelectorAll('main')) p.hidden = p.id !== id; window.scrollTo(0, 0); };
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sleep = (s) => new Promise((ok, no) => {
  const end = now() + s, h = setInterval(() => {
    if (cancelled) { clearInterval(h); no(new Error('cancelled')); } else if (now() >= end) { clearInterval(h); ok(); }
  }, 30);
});

function language() {
  t = T[lang]; document.documentElement.lang = lang; document.title = t.title;
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = t[e.dataset.t];
  $('consent').innerHTML = t.consent.map((x) => `<li>${x}</li>`).join('');
  $('shelf').innerHTML = ITEMS.map((i) => `<div><img src="${img(i)}" alt="">${t.items[i]}</div>`).join('');
  $('lang').textContent = lang === 'en' ? '日本語' : 'English';
  $('sim').textContent = t.simulated; keyInfo(); hint();
  if (info?.lastError) { $('err').textContent = t.err[info.lastError] || t.err.other; $('err').hidden = false; }
  if (run?.result && !$('pFile').hidden) evidence();
}
function keyInfo() { const k = cleanKey($('key').value); $('keyinfo').textContent = k ? t.chars(k.length) : ''; }
const alive = () => S.pulse.length > 30 && now() - S.pulse.at(-1).t < 6;
function hint() {
  const ok = code === 0 && alive();
  $('status').textContent = ok || code < 0 ? (ok ? '' : t.wait) : code === 0 ? t.wait : t.hint[code] || t.hint.other;
  $('stolen').disabled = !(ok && run && now() - run.opened > 1.5);
  $('warn').hidden = code <= 0; $('warn').textContent = code > 0 ? t.hint[code] || t.hint.other : '';
}

// ---- live drawing ----
function draw(cv, s, span, color) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, t0 = now() - span;
  g.clearRect(0, 0, W, H);
  let i = s.length; while (i > 0 && s[i - 1].t > t0) i--;
  const w = s.slice(i); if (w.length < 2) return;
  let lo = Infinity, hi = -Infinity; for (const p of w) { lo = Math.min(lo, p.v); hi = Math.max(hi, p.v); }
  g.beginPath(); g.lineWidth = 2; g.strokeStyle = color;
  w.forEach((p, n) => { const x = (p.t - t0) / span * W, y = H - 4 - (p.v - lo) / (hi - lo || 1) * (H - 8); if (n && p.t - w[n - 1].t < 0.5) g.lineTo(x, y); else g.moveTo(x, y); });
  g.stroke();
}
let face = '';
const setFace = (f) => { if (face !== f) { face = f; $('me').src = img('ojisan-' + f); $('me').className = f === 'strain' ? 'shake' : f === 'spit' ? 'spit' : ''; } };
function frame() {
  hint();
  if (!$('live').hidden) {
    draw($('cp'), S.pulse, 10, '#ff8f80'); const p = S.bpm.at(-1); $('lp').textContent = p ? `${p.v.toFixed(0)} bpm · ${p.c.toFixed(0)}%` : '…';
  }
  if (run?.armed !== undefined && !$('pMilk').hidden) {
    const last = S.smile.slice(-8).map((p) => p.v), peak = last.length ? Math.max(...last) : 0;
    $('bar').style.width = Math.min(100, peak / A.SMILE_LINE * 100) + '%';
    if (run.armed && !run.spitting) { if (face !== 'calm') setFace(peak > 1.5 ? 'strain' : 'full'); if (A.firstSmile(S.smile, run.since, Infinity) != null) spill(); }
  }
  requestAnimationFrame(frame);
}
async function spill() {
  run.spitting = true; run.spills.push(now()); $('count').textContent = run.spills.length;
  FX.spit(); setFace('spit'); $('burst').textContent = t.spilled; $('burst').hidden = false;
  try {
    await sleep(1.5);
  } catch { /* stopped */ }
  $('burst').hidden = true; run.armed = false; run.spitting = false;
}

// ---- the game ----
function steal() {
  cancelled = false; run = { opened: now(), spills: [], events: [], holds: [], spitting: false, armed: undefined };
  $('live').hidden = !store.get('live', false); show('pSteal'); hint();
}
const say = (m) => { $('pic').hidden = true; $('msg').hidden = false; $('msg').textContent = m; };
const caption = (c) => { const s = document.createElement('span'); s.textContent = c; $('cap').replaceChildren(...(c ? [s] : [])); };
const picture = (n, cap) => { $('pic').src = img(n); $('pic').hidden = false; $('msg').hidden = true; caption(cap); };
let cues = [];
function clearJoke() { cues.forEach(clearTimeout); cues = []; $('scene').hidden = true; $('scene').replaceChildren(); }
function joke(c) {
  clearJoke(); $('pic').hidden = true; $('msg').hidden = true;
  // A laugh freezes the scene, so no later cue may draw over the spill.
  chaos.play(c, t.chaos, t.items[c.thing], $('scene'), caption, img, (sec, f) => cues.push(setTimeout(() => { if (run.armed && !run.spitting && !cancelled) f(); }, sec * 1000)), () => { const e = { round: c.round, item: c.thing, t: now() }; run.events.push(e); if (info.demo && e.item === info.demoItem) { sdk.react = e.t; sdk.reactFor = POST; } });
}
// Never start a round deaf: if the pulse has stopped arriving, wait for it (it needs a while to come back).
async function findHeart() {
  const lost = () => !S.pulse.length || now() - S.pulse.at(-1).t > 3.5;
  if (!lost()) return;
  const from = now(); run.lost = (run.lost || 0) + 1; say(t.lostHeart); while (lost() && now() - from < 25) await sleep(0.2);
  if (!lost()) await sleep(2.5);
}
async function milk() {
  FX.wake(); $('count').textContent = '0'; $('bar').style.width = '0'; $('cap').textContent = ''; setFace('calm'); show('pMilk');
  try {
    run.from = now(); run.armed = false; say(t.ready); caption(t.readyP); await sleep(3);
    // The milk is there to quiet the breath, because a held breath makes the pulse readable. So the things appear only then.
    const first = shuffle(ITEMS); let second; do second = shuffle(ITEMS); while (second[0] === first[4]);
    run.jokes = chaos.deal([...first, ...second], t.chaos.when.length).map((c, k) => ({ ...c, round: k < 5 ? 0 : 1 }));
    for (const [k, c] of run.jokes.entries()) {
      say(t.puff); caption(t.left(run.jokes.length - k)); FX.refill(); setFace('full'); if (info.demo) sdk.hold = true; await sleep(PUFF);
      run.since = now(); run.armed = true; run.holds.push([now(), now() + GAG]); joke(c);
      if (info.demo && k === 3) { setTimeout(() => { sdk.smile = 60; }, 3500); setTimeout(() => { sdk.smile = 0; }, 4500); }
      const end = now() + GAG; while (now() < end && !run.spitting) await sleep(0.05);
      while (run.spitting) await sleep(0.05);
      clearJoke(); if (info.demo) sdk.hold = false;
      say(t.gulp); caption(''); setFace('calm'); FX.gulp(); await sleep(0.7); run.armed = false; await sleep(REST - 0.7); await findHeart();
    }
    run.armed = false; $('cap').textContent = ''; const n = run.spills.length;
    say(n ? t.some(n) : t.clean); setFace(n ? 'calm' : 'proud'); FX.cheer(); await sleep(1.8);
    room();
  } catch (e) { clearJoke(); if (e.message !== 'cancelled') console.error(e); steal(); }
}
function judge() {
  // A picture seen near a spill says nothing about guilt, so it is dropped.
  const dirty = (e) => run.spills.some((x) => x > e.t - PRE && x < e.t + POST);
  const ev = run.events.filter((e) => !dirty(e));
  run.result = A.oddOneOut(S.pulse, [], ev, ITEMS, { pre: PRE, post: POST, minRounds: 1, minItems: 4 }); run.dropped = run.events.length - ev.length;
  // Did the milk do its job? Pulse confidence with the breath held, against the rests of the same game.
  const inHold = (x) => run.holds.some(([a, b]) => x > a + 1 && x < b), inRest = (x) => run.holds.some(([, b]) => x > b + 0.5 && x < b + REST);
  const avg = (f) => { const v = S.pulse.filter((p) => p.c != null && f(p.t)).map((p) => p.c); return v.length > 30 ? A.mean(v) : null; };
  run.milk = { held: avg(inHold), rest: avg(inRest) };
}

// ---- the interrogation ----
const speak = (text) => new Promise((ok) => {
  const p = $('line'); p.textContent = ''; $('next').hidden = true; let i = 0;
  const skip = () => { i = text.length - 1; }; $('pRoom').addEventListener('click', skip, { once: true });
  const h = setInterval(() => { p.textContent = text.slice(0, ++i); if (i % 2 && text[i - 1] !== ' ') FX.blip(); if (i >= text.length) { clearInterval(h); $('pRoom').removeEventListener('click', skip); ok(); } }, lang === 'ja' ? 60 : 32);
});
const press = () => new Promise((ok) => {
  $('next').hidden = false;
  const go = (e) => { if (e.type === 'keydown' && ![' ', 'Enter'].includes(e.key)) return; if (e.target.closest?.('button')) return; e.preventDefault(); $('pRoom').removeEventListener('click', go); document.removeEventListener('keydown', go); $('next').hidden = true; ok(); };
  $('pRoom').addEventListener('click', go); document.addEventListener('keydown', go);
});
const choose = (opts) => new Promise((ok) => {
  $('choice').replaceChildren(...opts.map(([v, label]) => { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { $('choice').replaceChildren(); ok(v); }; return b; }));
});
async function room() {
  $('live').hidden = true; $('black').classList.add('on'); FX.dark(); await sleep(1); judge();
  $('next').hidden = true; $('room').src = img('room'); $('line').textContent = ''; $('choice').replaceChildren(); show('pRoom'); $('black').classList.remove('on'); await sleep(0.4);
  const guess = run.result.guess, pick = () => choose(ITEMS.map((i) => [i, t.items[i]]));
  for (const l of t.lines) { await speak(l); await press(); }
  if (guess) { const x = run.result.table.find((r) => r.item === guess); await speak(t.clue(t.items[guess], x.ibi > 0 ? 'slow' : 'fast')); await press(); }
  if (guess) {
    FX.accuse(); await speak(t.accuse(t.items[guess]));
    if (await choose([[1, t.yes], [0, t.no]])) { run.truth = guess; FX.cheer(); await speak(t.solved); }
    else { await speak(t.which); run.truth = await choose(ITEMS.filter((i) => i !== guess).map((i) => [i, t.items[i]])); $('room').src = img('room-wrong'); FX.sad(); await speak(t.wrong(t.items[run.truth])); }
  } else { await speak(run.dropped >= 4 ? t.escaped : t.blind); await press(); await speak(t.blind2); run.truth = await pick(); $('room').src = img('room-wrong'); FX.sad(); await speak(t.none(t.items[run.truth])); }
  await press();
  const k = info.demo ? 'record-demo' : 'record', rec = store.get(k, { n: 0, hit: 0 });
  if (guess) { rec.n++; if (guess === run.truth) rec.hit++; store.set(k, rec); }
  run.record = rec; run.savedId = null; $('saved').textContent = ''; $('save').disabled = false; show('pFile'); evidence();
}
// A canvas that is sharp at whatever size the layout gives it. Returns [context, width, height] in CSS pixels.
function sheet(id) {
  const cv = $(id), r = cv.parentElement.getBoundingClientRect(), k = devicePixelRatio || 1, W = Math.max(1, r.width - 6), H = Math.max(1, r.height - 6);
  cv.width = Math.round(W * k); cv.height = Math.round(H * k); const g = cv.getContext('2d'); g.scale(k, k); g.lineJoin = 'round'; return [g, W, H];
}
// The heartbeat itself, for the accused thing: as the camera gave it, and after the slow wander is filtered out.
function heartPicture() {
  const item = run.result.guess || run.truth, [g, W, H] = sheet('heart'), u = Math.max(12, H / 15);
  const counted = (e) => +(run.result.rows.find((r) => r.t === e.t)?.ibi != null);   // show a round that was used in the accusation
  const best = run.events.filter((e) => e.item === item).map((e) => { const a = e.t - PRE, b = e.t + POST, p = pulsePicture(S.pulse, a, b), c = A.slice(S.pulse, a, b).map((x) => x.c ?? 0); return p && { e, a, b, p, conf: c.length ? A.mean(c) : 0 }; }).filter(Boolean).sort((x, y) => counted(y.e) - counted(x.e) || y.conf - x.conf)[0];
  $('hearttitle').textContent = t.heart(t.items[item]);
  const word = (s, x, y) => { g.font = `700 ${u}px "Trebuchet MS","Yu Gothic UI",sans-serif`; g.lineWidth = u / 3; g.strokeStyle = '#fff'; g.strokeText(s, x, y); g.fillStyle = '#17130f'; g.fillText(s, x, y); };
  if (!best) { word(t.nothing, u, H / 2); return; }
  const { a, b, p, e } = best, X = (s) => u + (s - a) / (b - a) * (W - 2 * u);
  g.fillStyle = COLOR[item]; g.globalAlpha = 0.2; g.fillRect(X(e.t), 0, W - X(e.t), H); g.globalAlpha = 1;
  const strip = (v, top, h, color, width) => { const lo = Math.min(...v), hi = Math.max(...v), Y = (x) => top + h - (x - lo) / (hi - lo || 1) * h; g.beginPath(); g.strokeStyle = color; g.lineWidth = width; v.forEach((x, i) => (i ? g.lineTo(X(p.t[i]), Y(x)) : g.moveTo(X(p.t[i]), Y(x)))); g.stroke(); return Y; };
  strip(p.raw, H * 0.13, H * 0.2, '#8a8172', 2); const Y = strip(p.clean, H * 0.5, H * 0.43, '#c8321f', 4);
  for (const s of A.beats(S.pulse, a, b)) { const i = Math.round((s - p.t[0]) * 60); if (p.clean[i] === undefined) continue; g.beginPath(); g.fillStyle = '#17130f'; g.arc(X(s), Y(p.clean[i]), Math.max(5, H / 45), 0, 7); g.fill(); }
  word(t.raw, u, u * 1.3); word(t.filtered, u, H * 0.45); word('▼ ' + t.items[item], X(e.t) - u * 0.4, u * 1.3);
}
// One short line per held breath: the time from each heartbeat to the next.
function beatPicture() {
  const [g, W, H] = sheet('trace'), n = run.events.length, w = W / n, lines = run.events.map((e, k) => ({ e, k, p: A.intervals(A.beats(S.pulse, e.t - PRE, e.t + POST)) }));
  const all = lines.flatMap((x) => (x.p.length > 1 ? x.p.map((q) => q.v) : [])), lo = Math.min(...all) - 0.02, hi = Math.max(...all) + 0.02, bar = H * 0.1, Y = (v) => H * 0.82 - (v - lo) / (hi - lo) * H * 0.72;
  for (const { e, k, p } of lines) {
    const X = (s) => (k + 0.08 + (s - e.t + PRE) / (PRE + POST) * 0.84) * w;
    g.fillStyle = COLOR[e.item]; g.globalAlpha = 0.28; g.fillRect(X(e.t), 0, X(e.t + POST) - X(e.t), H); g.globalAlpha = 1;
    const h = e.item === run.truth ? bar : bar * 0.3; g.fillRect(X(e.t), H - h, X(e.t + POST) - X(e.t), h);
    if (p.length < 2) { g.fillStyle = '#17130f'; g.globalAlpha = 0.45; g.font = `700 ${H * 0.13}px sans-serif`; g.textAlign = 'center'; g.fillText('×', (k + 0.5) * w, H * 0.5); g.globalAlpha = 1; g.textAlign = 'left'; continue; }
    g.beginPath(); g.strokeStyle = g.fillStyle = '#17130f'; g.lineWidth = 2; p.forEach((q, i) => (i ? g.lineTo(X(q.t), Y(q.v)) : g.moveTo(X(q.t), Y(q.v)))); g.stroke();
    for (const q of p) { g.beginPath(); g.arc(X(q.t), Y(q.v), Math.max(2.5, H / 55), 0, 7); g.fill(); }
  }
}
function evidence() {
  const R = run.result, top = Math.max(0.01, ...R.table.map((x) => x.score || 0)), hit = R.guess && R.guess === run.truth, m = run.milk, used = run.events.length - run.dropped;
  $('vpic').src = img(R.guess || run.truth); $('vsaid').textContent = R.guess ? t.items[R.guess] : t.nothing; $('vtook').textContent = t.items[run.truth];
  $('stamp').textContent = hit ? t.guilty : R.guess ? t.framed : t.perfect;
  $('rows').innerHTML = [...R.table].sort((a, b) => (b.score ?? -1) - (a.score ?? -1)).map((x) => `<div class="r ${x.item === R.guess ? 'hit' : ''} ${x.item === run.truth ? 'true' : ''}"><img src="${img(x.item)}" alt=""><b>${t.items[x.item]}</b><div class="b"><i style="width:${(x.score || 0) / top * 100}%"></i></div></div>`).join('');
  const ok = m.held != null && m.rest != null;
  const read = run.events.map((e) => A.intervals(A.beats(S.pulse, e.t - PRE, e.t + POST)).length).filter((n) => n > 1);
  $('nMilk').textContent = ok ? `${m.rest.toFixed(0)}→${m.held.toFixed(0)}` : '—'; $('cMilk').textContent = ok ? t.cMilk(m.held > m.rest + 3 ? 'up' : m.rest >= 80 && m.held >= 80 ? 'full' : 'no') : '';
  $('nHeld').textContent = `${read.length} / ${run.events.length}`; $('cHeld').textContent = t.cHeard(read.reduce((u, v) => u + v + 1, 0));
  $('nDull').textContent = `${used} / ${run.events.length}`; $('cDull').textContent = t.cDull;
  $('record').textContent = run.record.n ? t.record(run.record.hit, run.record.n) : '';
  heartPicture(); beatPicture();
}
async function save() {
  $('save').disabled = true; const R = run.result, rel = (x) => ({ ...x, t: x.t - run.from });
  run.savedId = await saveRun(info, 'game', run.from, { spills: run.spills.map((x) => x - run.from), events: run.events.map(rel), dropped: run.dropped, milk: run.milk, holds: run.holds.map((h) => h.map((x) => x - run.from)), rows: R.rows.map(rel), table: R.table, guess: R.guess, margin: R.margin, truth: run.truth, hit: R.guess === run.truth });
  $('saved').textContent = t.saved;
}

(async () => {
  info = await window.lab.info(); $('ver').textContent = 'v' + info.version; info.demoItem = ITEMS[Math.floor(Math.random() * ITEMS.length)];
  if (info.demo) { $('sim').hidden = false; $('keyrow').hidden = true; } else { const k = await window.lab.loadKey(); if (k) { $('key').value = k; $('remember').checked = true; } }
  if (info.lastError) $('remember').checked = true;
  language();
  $('lang').onclick = () => { lang = lang === 'en' ? 'ja' : 'en'; store.set('lang', lang); language(); };
  $('key').oninput = keyInfo; $('key').onkeydown = (e) => { if (e.key === 'Enter') $('start').click(); };
  $('showkey').onchange = (e) => { $('key').type = e.target.checked ? 'text' : 'password'; };
  $('start').onclick = async () => {
    const key = cleanKey($('key').value);
    if (!info.demo && !key) { $('err').textContent = t.needKey; $('err').hidden = false; $('key').focus(); return; }
    $('start').disabled = true; info.lastError = ''; FX.wake();
    if (!info.demo && !$('remember').checked) await window.lab.forgetKey();
    sdk = openSource({ demo: info.demo, key, handlers: { valid: (c) => { code = c; }, firstData: () => { if (!info.demo && $('remember').checked) window.lab.saveKey(key); } } });
    steal();
    try { await sdk.start(); } catch (e) { console.error(e); window.lab.restart(7); }
  };
  $('stolen').onclick = milk; $('cancel').onclick = () => { cancelled = true; };
  $('again').onclick = steal; $('save').onclick = save; $('quit').onclick = () => window.lab.quit();
  document.addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 's' && sdk && e.target.tagName !== 'INPUT') { const v = $('live').hidden; $('live').hidden = !v; store.set('live', v); } });
  let wait; window.addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(() => { if (run?.result && !$('pFile').hidden) evidence(); }, 120); });
  requestAnimationFrame(frame);
})();
