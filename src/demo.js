'use strict';
// Synthetic signals for checking the screens without a camera or API key.
class DemoSource {
  constructor() { this.h = {}; this.phase = 0; this.hold = false; this.smile = 0; this.react = null; }
  on(e, f) { this.h[e] = f; return this; }
  async start() {
    this.last = Date.now() / 1000; this.br = 0; this.h.processingStatus?.(3); this.h.validationStatus?.(0, 0, 'demo');
    this.timer = setInterval(() => this.tick(), 100);
  }
  async stop() { clearInterval(this.timer); }
  destroy() { clearInterval(this.timer); }
  tick() {
    const now = Date.now() / 1000, m = { breathing: { upperTrace: [], rate: [] }, cardio: { arterialPressureTrace: [], pulseRate: [] }, face: { expression: [] } };
    for (let t = this.last + 1 / 30; t <= now; t += 1 / 30) {
      const re = this.react && t - this.react > 0.4 && t - this.react < (this.reactFor || 9);
      this.phase += (72 - (re ? 7 : 0)) / 60 / 30;
      const p = this.phase % 1, us = Math.round(t * 1e6);
      this.br += (this.hold ? 0 : 1) * 2 * Math.PI * 0.25 / 30;
      const b = Math.sin(this.br) * (re ? 0.6 : 1);
      m.cardio.arterialPressureTrace.push({ value: Math.exp(-((p - 0.25) ** 2) / 0.012) + 0.35 * Math.exp(-((p - 0.55) ** 2) / 0.01) + (this.hold ? 0 : 0.5 * b) + (Math.random() - 0.5) * 0.25, confidence: this.hold ? 70 : 45, timestamp: us });
      m.breathing.upperTrace.push({ value: b + (Math.random() - 0.5) * 0.05, timestamp: us });
      this.last = t;
    }
    const us = Math.round(now * 1e6);
    m.cardio.pulseRate.push({ value: 72, confidence: 70, timestamp: us });
    m.breathing.rate.push({ value: 15, confidence: 70, timestamp: us });
    m.face.expression.push({ timestamp: us, scores: [{ type: 5, confidence: this.smile + Math.random() }, { type: 6, confidence: 90 - this.smile }] });
    this.h.metrics?.(m);
  }
}
module.exports = { DemoSource };
