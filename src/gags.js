'use strict';
// Five four-second jokes. Each one is a wait and then a payoff: the picture alone is not funny, the timing has to be.
const FX = require('./sound');
const anim = (el, frames, ms, delay = 0, easing = 'linear') => el.animate(frames, { duration: ms, delay, easing, fill: 'forwards' });
const reset = (...els) => els.forEach((e) => e.getAnimations().forEach((a) => a.cancel()));

// k: { pic, fly, img(name), show(name, caption), caption(text), at(seconds, fn) }
const GAGS = [
  function balloon(k, c) {                                    // it does what you are doing, only worse
    k.show('ojisan-full', c[0]);
    const s = [1, 1.18, 1.38, 1.62];
    for (let i = 1; i < 4; i++) k.at(0.5 * i, () => { FX.squeak(i); anim(k.pic, [{ transform: `scale(${s[i - 1]},${1 + (s[i - 1] - 1) * 0.4})` }, { transform: `scale(${s[i] + 0.1},${1 + (s[i] - 1) * 0.4})`, offset: 0.7 }, { transform: `scale(${s[i]},${1 + (s[i] - 1) * 0.4})` }], 260); });
    k.at(2.15, () => {
      k.pic.hidden = true; k.fly.src = k.img('ojisan-full'); k.fly.hidden = false; FX.raspberry(1.7); k.caption('');
      const p = [[0, 0, 0, 1.3], [38, -22, 200, 1.1], [-40, -8, 480, 0.95], [30, 34, 760, 0.8], [-26, 22, 1080, 0.6], [6, -30, 1400, 0.4], [44, -52, 1800, 0.12]];
      anim(k.fly, p.map(([x, y, r, z]) => ({ transform: `translate(calc(-50% + ${x}vw), calc(-50% + ${y}vh)) rotate(${r}deg) scale(${z})` })), 1700);
    });
  },
  function helicopter(k, c) {
    k.show('gag5', c[1]); FX.solemn();
    k.at(1.7, () => { FX.rotor(2.2); k.caption(''); anim(k.pic, Array.from({ length: 41 }, (_, i) => ({ transform: `translateY(${i > 24 ? -0.62 * (i - 24) ** 2 : 0}%) scaleX(${Math.cos((i / 40) ** 1.8 * 60).toFixed(3)})` })), 2200); });
  },
  function reverse(k, c) {
    k.show('gag3', ''); FX.engine(1);
    anim(k.pic, [{ transform: 'translateX(130%)' }, { transform: 'translateX(-130%)' }], 1100);
    k.at(1.9, () => { FX.backup(5); k.caption(c[2]); anim(k.pic, [{ transform: 'translateX(-130%)' }, { transform: 'translateX(0)' }], 2000, 0, 'steps(9)'); });
  },
  function results(k, c) {
    k.show('gag0', c[3]);
    [['1.0', '50% 50%', 1], ['1.7', '30% 40%', 1.5], ['3.6', '73% 38%', 2]].forEach(([z, o, s], i) => k.at(s, () => { FX.sting(i); k.pic.style.transformOrigin = o; anim(k.pic, [{ transform: `scale(${z})` }, { transform: `scale(${Number(z) + 0.12})` }], 900); if (i === 2) k.caption(''); }));
    k.at(3.3, () => FX.raspberry(0.25));
  },
  function vase(k, c) {                                       // nearly three seconds of nothing at all
    k.show('gag2', '');
    k.at(2.7, () => { FX.raspberry(0.16, 0.18); anim(k.pic, [{ transform: 'none' }, { transform: 'translateY(-4%)' }, { transform: 'none' }], 140); });
    k.at(3.1, () => k.caption(c[4]));
  },
];
module.exports = { GAGS, reset };
