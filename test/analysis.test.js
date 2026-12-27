'use strict';
const test = require('node:test'), assert = require('node:assert');
const A = require('../src/analysis');
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
function synth({ T = 190, bpm = 72, noise = 0.3, react = [], drop = 0 }) {
  const pulse = [], breath = []; let ph = 0;
  for (let t = 0; t < T; t += 1 / 30) {
    const r = react.some((e) => t > e + 1 && t < e + 9);
    ph += (bpm - (r ? drop : 0)) / 60 / 30; const p = ph % 1, b = Math.sin(2 * Math.PI * 0.25 * t) * (r && drop ? 0.6 : 1);
    pulse.push({ t, v: Math.exp(-((p - 0.25) ** 2) / 0.012) + 0.35 * Math.exp(-((p - 0.55) ** 2) / 0.01) + 0.5 * b + noise * rnd() });
    breath.push({ t, v: b + 0.05 * rnd() });
  }
  return { pulse, breath };
}
test('beat intervals match known heart rates', () => {
  for (const bpm of [52, 72, 95, 120]) {
    const { pulse } = synth({ T: 30, bpm });
    const got = 60 / A.mean(A.intervals(A.beats(pulse, 2, 28)).map((x) => x.v));
    assert.ok(Math.abs(got - bpm) < 1.5, `${bpm} -> ${got}`);
  }
});
test('regularity separates pulse from noise', () => {
  const { pulse } = synth({ T: 12, noise: 0.1 });
  const n = pulse.map((p) => ({ t: p.t, v: rnd() }));
  assert.ok(A.regularity(pulse, 1, 11) > 0.8); assert.ok(A.regularity(n, 1, 11) < 0.5);
});
test('a flickering laugh counts as a smile, one stray spike does not', () => {
  const s = []; for (let t = 0; t < 10; t += 1 / 30) s.push({ t, v: t > 5 && Math.sin(t * 6) > 0 ? 40 : 0.1 });
  assert.ok(Math.abs(A.firstSmile(s, 0, 10) - 5.3) < 0.8);
  assert.equal(A.firstSmile(s, 0, 5), null);
  assert.equal(A.firstSmile([{ t: 1, v: 90 }, { t: 1.03, v: 0 }, { t: 3, v: 90 }], 0, 5), null);
});
test('missing data is refused, not invented', () => {
  const { pulse } = synth({ T: 20 });
  assert.deepEqual(A.beats(pulse.filter((p) => p.t < 8 || p.t > 11), 2, 18), []);
  assert.equal(A.regularity([], 0, 5), null);
});
const items = ['a', 'b', 'c', 'd', 'e'];
function run(target, drop) {
  const ev = []; let t = 8;
  for (let r = 0; r < 3; r++) { const o = [...items].sort(() => rnd()); for (const item of o) { ev.push({ round: r, item, t }); t += 11; } t += 11; }
  const s = synth({ T: t + 12, react: ev.filter((e) => e.item === target).map((e) => e.t), drop });
  return A.oddOneOut(s.pulse, s.breath, ev, items).guess;
}
test('finds a planted reaction', () => { for (const it of items) assert.equal(run(it, 6), it); });
test('a pulse change inside a held breath is found with the game timing', () => {
  let ok = 0;
  for (let n = 0; n < 20; n++) {
    const target = items[n % 5], ev = []; let t = 8;
    for (let r = 0; r < 2; r++) for (const item of [...items].sort(() => rnd())) { ev.push({ round: r, item, t }); t += 9.6; }
    const pulse = []; let ph = 0;
    for (let x = 0; x < t; x += 1 / 30) { const on = ev.some((e) => e.item === target && x > e.t + 0.4 && x < e.t + 3.8); ph += (on ? 65 : 72) / 1800; const p = ph % 1; pulse.push({ t: x, v: Math.exp(-((p - 0.25) ** 2) / 0.012) + 0.25 * rnd() }); }
    if (A.oddOneOut(pulse, [], ev, items, { pre: 2.2, post: 3.8, minRounds: 1, breathWeight: 0.3, minItems: 4 }).guess === target) ok++;
  }
  assert.ok(ok >= 16, String(ok));
});
test('with no reaction, no item is favoured', () => {
  const c = {}; for (let i = 0; i < 60; i++) { const g = run('c', 0); c[g] = (c[g] || 0) + 1; }
  assert.ok(Math.max(...Object.values(c)) <= 24, JSON.stringify(c));
});
test('every chaos part has words in both languages, and a deal never repeats one', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../src/chaos.js'), 'utf8').replace("require('./sound')", '{}');
  const m = { exports: {} }; new Function('module', src)(m); const C = m.exports, { T } = require('../src/text');
  for (const l of ['en', 'ja']) for (const [k, ids] of [['where', C.WHERE], ['who', C.WHO], ['what', Object.keys(C.WHAT)]]) assert.deepEqual(Object.keys(T[l].chaos[k]).sort(), [...ids].sort());
  assert.equal(T.en.chaos.when.length, T.ja.chaos.when.length);
  for (let i = 0; i < 50; i++) { const d = C.deal([...items, ...items], 10); for (const k of ['when', 'who', 'what']) assert.equal(new Set(d.map((x) => x[k])).size, 10); }
  console.log(C.size() * T.en.chaos.when.length * items.length, 'combinations');
});
