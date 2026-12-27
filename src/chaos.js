'use strict';
// When / where / who / did what: four random parts, one sentence, one picture.
// The picture is assembled from parts, so every combination has one, with no waiting and no network.
const FX = require('./sound');

const WHERE = ['toilet', 'moon', 'wedding', 'meeting', 'spring', 'freezer'];
const WHO = ['grandma', 'sumo', 'worker', 'samurai', 'cow', 'baby', 'author', 'penguin', 'chicken', 'ninja', 'alien', 'principal'];
const run = (el, frames, ms, easing = 'ease-in') => el.animate(frames, { duration: ms, easing, fill: 'forwards' });
const tf = (...a) => a.map((transform) => ({ transform }));

// Every punchline happens to one of the five things. s: { who, thing(css), prop(name, css), at, box, group }
const L = 'translateX(-32%)', SIDE = 'right:4%;bottom:7%;width:46%';
const WHAT = {
  married: (s) => { s.thing(SIDE); run(s.who, tf('none', L), 350); FX.wedding(); s.at(1.5, () => { run(s.who, tf(L, L + ' rotate(34deg)'), 450); FX.kiss(); }); },
  sorry: (s) => { s.thing(SIDE); run(s.who, tf('none', L), 300); [0.6, 1.3, 2].forEach((x) => s.at(x, () => { FX.sting(1); run(s.who, tf(L, L + ' rotate(72deg)', L), 520, 'ease-in-out'); })); },
  hugged: (s) => { s.thing(SIDE); run(s.who, tf('none', L), 300); s.at(1.2, () => run(s.who, tf(L, 'translateX(6%) rotate(14deg)'), 450)); s.at(1.65, () => { FX.scream(); run(s.who, tf('translateX(6%)', 'translate(-20%,-190%) rotate(-30deg)'), 500, 'ease-out'); }); },
  swallowed: (s) => { const x = s.thing(SIDE); run(s.who, tf('none', L), 300); s.at(1, () => { run(x, tf('none', 'translateX(-70%) scale(.1)'), 280); FX.gulp(); }); s.at(1.5, () => { FX.squeak(2); run(s.who, tf(L, 'scale(1.6,1.05)'), 500); }); s.at(2.4, () => FX.raspberry(0.9)); },
  takeoff: (s) => { const x = s.thing(SIDE); run(s.who, tf('none', L), 300); FX.rotor(2.4); for (const [e, base] of [[s.who, L], [x, '']]) run(e, Array.from({ length: 45 }, (_, i) => ({ transform: `${base} translateY(${i > 24 ? -0.34 * (i - 24) ** 2 : 0}%) scaleX(${Math.cos((i / 44) ** 1.8 * 60).toFixed(3)})` })), 2600, 'linear'); },
  sank: (s) => { const x = s.thing(SIDE); run(s.who, tf('none', L), 300); FX.solemn(); s.at(0.5, () => { run(s.who, tf(L, L + ' translateY(125%)'), 2500, 'linear'); run(x, tf('none', 'translateY(150%)'), 2500, 'linear'); }); },
  multiplied: (s) => { s.thing(SIDE); run(s.who, tf('none', L), 300); for (let i = 0; i < 13; i++) s.at(0.5 + i * 0.16, () => { FX.squeak(i % 4); run(s.thing(`left:${(i * 37) % 80 - 6}%;bottom:${(i * 29) % 62}%;width:34%`), tf('scale(0)', 'scale(1.2)', 'scale(1)'), 160); }); },
  pigeons: (s) => { const x = s.thing(SIDE), p = s.prop('pigeons', 'left:12%;top:-62%;width:76%'); run(s.who, tf('none', L), 300); FX.flap(2.6); run(p, tf('none', 'translateY(125%)'), 1000); s.at(1.3, () => { run(p, tf('translateY(125%)', 'translateY(-100%)'), 1500); run(s.who, tf(L, L + ' translateY(-150%) rotate(-8deg)'), 1500); run(x, tf('none', 'translateY(-260%) rotate(12deg)'), 1500); }); },
  tricycle: (s) => { s.who.style.visibility = 'hidden'; const g = s.group(); FX.bell(); run(g, tf('translateX(70%)', 'translateX(0)', 'translateX(-115%)'), 3000, 'linear'); },
  smuggled: (s) => { const x = s.thing(SIDE); run(s.who, tf('none', L), 300); s.at(1, () => { run(x, tf('none', 'translate(-68%,-10%) scale(.55)'), 350); FX.tick(0); }); s.at(1.9, () => { FX.raspberry(0.2, 0.2); run(x, tf('translate(-68%,-10%) scale(.55)', 'translate(-68%,60%) scale(.55)'), 260); }); },
};

const pick = (a, used) => { const free = a.filter((x) => !used.has(x)), v = free[Math.floor(Math.random() * free.length)]; used.add(v); return v; };
// One sentence for each entry of `things`; parts repeat only once every choice has been used.
function deal(things, whenCount) {
  const pools = [[...Array(whenCount).keys()], WHERE, WHO, Object.keys(WHAT)], used = pools.map(() => new Set());
  const next = (k) => { if (used[k].size === pools[k].length) used[k].clear(); return pick(pools[k], used[k]); };
  return things.map((thing) => ({ when: next(0), where: next(1), who: next(2), what: next(3), thing }));
}
const size = () => WHERE.length * WHO.length * Object.keys(WHAT).length;

// The words arrive one at a time; the action is held back.
const BEATS = { where: 0.6, who: 1.2, what: 2.2, total: 6 };
function play(c, t, thingWord, box, caption, img, at, reveal) {
  const words = [t.when[c.when], t.where[c.where], t.who[c.who], t.what[c.what].replace('{x}', thingWord)];
  const wait = (n) => words.slice(0, n).join(t.gap).replace(/[,、]$/, '') + '…';
  const add = (src, css, cls = '') => { const e = new Image(); e.src = img(src); e.alt = ''; e.className = cls; e.style.cssText = css; box.append(e); return e; };
  box.replaceChildren(); box.hidden = false; caption(wait(1)); FX.tick(0); let who;
  at(BEATS.where, () => { add('where-' + c.where, '', 'bg'); caption(wait(2)); FX.tick(1); });
  at(BEATS.who, () => { who = add('who-' + c.who, '', 'who'); run(who, tf('translateY(-120%)', 'none', 'translateY(-5%)', 'none'), 320); caption(wait(3)); FX.tick(2); });
  at(BEATS.what, () => {
    reveal(); caption(words.join(t.gap) + t.stop);
    WHAT[c.what]({ who, box, thing: (css) => add('thing-' + c.thing, css, 'thing'), prop: (n, css) => add('prop-' + n, css), at,
      group: () => { const g = document.createElement('div'); g.className = 'group'; const w = who.cloneNode(); w.style.cssText = 'left:-22%;right:0;margin:auto;bottom:22%;height:58%;width:auto;visibility:visible'; const p = new Image(); p.src = img('prop-tricycle'); p.style.cssText = 'left:10%;bottom:2%;width:52%'; const x = new Image(); x.src = img('thing-' + c.thing); x.className = 'thing'; x.style.cssText = 'right:2%;bottom:20%;width:38%'; g.append(w, p, x); box.append(g); return g; } });
  });
}
module.exports = { deal, play, size, BEATS, WHERE, WHO, WHAT };
