'use strict';
// When / where / who / did what: four random parts, one sentence, one picture.
// The picture is assembled from parts, so every combination has one, with no waiting and no network.
const FX = require('./sound');

const WHERE = ['toilet', 'moon', 'wedding', 'meeting', 'spring', 'freezer'];
const WHO = ['grandma', 'sumo', 'worker', 'samurai', 'cow', 'baby', 'author', 'penguin', 'chicken', 'ninja', 'alien', 'principal'];
const run = (el, frames, ms, easing = 'ease-in') => el.animate(frames, { duration: ms, easing, fill: 'forwards' });
const tf = (...a) => a.map((transform) => ({ transform }));

// Each one moves the character for about two and a half seconds. s: { who, prop(name, style), at, box }
const WHAT = {
  pop: (s) => { run(s.who, tf('none', 'scale(1.25)', 'scale(1.15)', 'scale(1.4)'), 900); FX.squeak(2); s.at(0.9, () => { s.who.style.visibility = 'hidden'; s.prop('smoke', 'left:35%;bottom:14%;width:30%'); FX.pop(); }); },
  helicopter: (s) => { FX.rotor(2.2); run(s.who, Array.from({ length: 45 }, (_, i) => ({ transform: `translateY(${i > 22 ? -0.3 * (i - 22) ** 2 : 0}%) scaleX(${Math.cos((i / 44) ** 1.8 * 60).toFixed(3)})` })), 2300, 'linear'); },
  toot: (s) => { s.at(1, () => { FX.raspberry(0.2, 0.2); run(s.who, tf('none', 'translateY(-6%)', 'none'), 160); }); s.at(1.7, () => { FX.raspberry(0.9); run(s.who, tf('none', 'translateY(-14%) rotate(3deg)', 'translateY(-11%) rotate(-3deg)', 'translateY(-15%) rotate(3deg)', 'none'), 900); }); },
  balloon: (s) => { FX.squeak(1); run(s.who, tf('none', 'scale(1.5,1.05)'), 600); s.at(0.8, () => { FX.raspberry(1.6); run(s.who, tf('scale(1.5,1.05)', 'translate(60%,-50%) rotate(200deg) scale(1.1)', 'translate(-70%,-20%) rotate(480deg) scale(.9)', 'translate(50%,10%) rotate(800deg) scale(.7)', 'translate(-40%,-60%) rotate(1200deg) scale(.4)', 'translate(90%,-110%) rotate(1700deg) scale(.1)'), 1600, 'linear'); }); },
  sink: (s) => { FX.solemn(); run(s.who, tf('none', 'translateY(125%)'), 2600, 'linear'); },
  clones: (s) => { for (let i = 0; i < 11; i++) s.at(0.3 + i * 0.17, () => { FX.squeak(i % 4); const c = s.who.cloneNode(); c.style.cssText = `left:${(i * 37) % 80 - 12}%;bottom:${(i * 23) % 46}%;height:42%;width:auto`; s.box.append(c); run(c, tf('scale(0)', 'scale(1.2)', 'scale(1)'), 160); }); },
  daikon: (s) => { run(s.who, tf('none', 'translateX(-32%)'), 500); s.prop('daikon', 'right:6%;bottom:6%;height:56%'); FX.wedding(); s.at(1.5, () => { run(s.who, tf('translateX(-32%)', 'translateX(-32%) rotate(38deg)'), 500); FX.kiss(); }); },
  pigeons: (s) => { const p = s.prop('pigeons', 'left:12%;top:-62%;width:76%'); run(p, tf('none', 'translateY(125%)'), 900); FX.flap(2.4); s.at(1.1, () => { run(p, tf('translateY(125%)', 'translateY(-100%)'), 1500); run(s.who, tf('none', 'translateY(-150%) rotate(-8deg)'), 1500); }); },
  tricycle: (s) => { s.who.style.visibility = 'hidden'; const g = s.group(['tricycle', 'left:22%;bottom:2%;width:56%']); FX.bell(); run(g, tf('translateX(110%)', 'translateX(-110%)'), 2500, 'linear'); },
  sausage: (s) => { run(s.who, tf('none', 'translateX(-30%)'), 300); s.prop('sausage', 'right:8%;bottom:6%;height:66%'); [0.6, 1.3, 2].forEach((x) => s.at(x, () => { FX.sting(1); run(s.who, tf('translateX(-30%)', 'translateX(-30%) rotate(72deg)', 'translateX(-30%)'), 520, 'ease-in-out'); })); },
  cactus: (s) => { run(s.who, tf('none', 'translateX(-32%)'), 300); s.prop('cactus', 'right:4%;bottom:6%;height:58%'); s.at(1.2, () => { run(s.who, tf('translateX(-32%)', 'translateX(6%) rotate(14deg)'), 450); }); s.at(1.65, () => { FX.scream(); run(s.who, tf('translateX(6%)', 'translate(-20%,-190%) rotate(-30deg)'), 500, 'ease-out'); }); },
};

const pick = (a, used) => { const free = a.filter((x) => !used.has(x)), v = free[Math.floor(Math.random() * free.length)]; used.add(v); return v; };
// Five sentences for one game; no part is used twice.
function deal(n, whenCount) {
  const u = [new Set(), new Set(), new Set(), new Set()], whens = [...Array(whenCount).keys()];
  return Array.from({ length: n }, () => ({ when: pick(whens, u[0]), where: pick(WHERE, u[1]), who: pick(WHO, u[2]), what: pick(Object.keys(WHAT), u[3]) }));
}
const size = () => WHERE.length * WHO.length * Object.keys(WHAT).length;

// The words arrive one at a time; the action is held back.
const BEATS = { where: 0.7, who: 1.4, what: 2.35, total: 5.2 };
function play(c, t, box, caption, img, at) {
  const words = [t.when[c.when], t.where[c.where], t.who[c.who], t.what[c.what]], add = (src, css, cls = '') => { const e = new Image(); e.src = img(src); e.alt = ''; e.className = cls; e.style.cssText = css; box.append(e); return e; };
  box.replaceChildren(); box.hidden = false; caption(words[0] + '…'); FX.tick(0); let who;
  at(BEATS.where, () => { add('where-' + c.where, '', 'bg'); caption(words.slice(0, 2).join(t.gap) + '…'); FX.tick(1); });
  at(BEATS.who, () => { who = add('who-' + c.who, '', 'who'); run(who, tf('translateY(-120%)', 'none', 'translateY(-5%)', 'none'), 320); caption(words.slice(0, 3).join(t.gap) + '…'); FX.tick(2); });
  at(BEATS.what, () => {
    caption(words.join(t.gap) + t.stop);
    WHAT[c.what]({ who, box, prop: (n, css) => add('prop-' + n, css), at,
      group: ([n, css]) => { const g = document.createElement('div'); g.className = 'group'; const w = who.cloneNode(); w.style.cssText = 'left:0;right:0;margin:auto;bottom:22%;height:62%;width:auto;visibility:visible'; const p = new Image(); p.src = img('prop-' + n); p.style.cssText = css; g.append(w, p); box.append(g); return g; } });
  });
}
module.exports = { deal, play, size, BEATS, WHERE, WHO, WHAT };
