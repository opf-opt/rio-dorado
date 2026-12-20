// TURBO CAOS — sonido sintetizado (sin archivos, pesa 0 KB)
export class Sfx {
  constructor() { this.ctx = null; this.on = true; this.vol = 0.7; }
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = this.on ? this.vol : 0; this.master.connect(c.destination);
    // motor
    this.eng = c.createOscillator(); this.eng.type = 'sawtooth'; this.eng.frequency.value = 50;
    this.eng2 = c.createOscillator(); this.eng2.type = 'square'; this.eng2.frequency.value = 25;
    this.engF = c.createBiquadFilter(); this.engF.type = 'lowpass'; this.engF.frequency.value = 500;
    this.engG = c.createGain(); this.engG.gain.value = 0;
    this.eng.connect(this.engF); this.eng2.connect(this.engF); this.engF.connect(this.engG); this.engG.connect(this.master);
    this.eng.start(); this.eng2.start();
    // ruido para boost
    const len = c.sampleRate * 1.5, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    this.bst = c.createBufferSource(); this.bst.buffer = buf; this.bst.loop = true;
    this.bstF = c.createBiquadFilter(); this.bstF.type = 'bandpass'; this.bstF.frequency.value = 900; this.bstF.Q.value = 0.7;
    this.bstG = c.createGain(); this.bstG.gain.value = 0;
    this.bst.connect(this.bstF); this.bstF.connect(this.bstG); this.bstG.connect(this.master); this.bst.start();
  }
  setOn(on, vol) { this.on = on; if (vol != null) this.vol = vol; if (this.master) this.master.gain.value = on ? this.vol : 0; }
  engine(speed, boosting, active) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.eng.frequency.setTargetAtTime(45 + speed * 5.5, t, 0.05);
    this.eng2.frequency.setTargetAtTime(22 + speed * 2.75, t, 0.05);
    this.engF.frequency.setTargetAtTime(350 + speed * 40, t, 0.05);
    this.engG.gain.setTargetAtTime(active ? 0.05 + speed * 0.003 : 0, t, 0.08);
    this.bstG.gain.setTargetAtTime(active && boosting ? 0.22 : 0, t, 0.04);
  }
  tone(f, dur, type = 'sine', g = 0.3, slide = 0, delay = 0) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(), gg = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + dur);
    gg.gain.setValueAtTime(g, t); gg.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(gg); gg.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }
  burst(dur, f, g = 0.4, q = 1) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = f; fl.Q.value = q;
    const gg = c.createGain(); gg.gain.setValueAtTime(g, t); gg.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(fl); fl.connect(gg); gg.connect(this.master); s.start(t, Math.random()); s.stop(t + dur);
  }
  hit(s) { const v = Math.min(1, s / 30); this.burst(0.15, 600 + v * 1800, 0.25 + v * 0.45); this.tone(90 + v * 60, 0.18, 'sine', 0.3 + v * 0.3, 0.5); }
  bounce(s) { const v = Math.min(1, s / 25); this.tone(70, 0.15, 'sine', 0.15 * v, 0.6); }
  jump() { this.burst(0.08, 900, 0.12); }
  flip() { this.burst(0.18, 2200, 0.15, 2); }
  pad(big) { this.tone(big ? 520 : 760, 0.12, 'triangle', 0.15, 1.6); }
  goal() {
    this.burst(1.2, 400, 0.6);
    [0, 0.12, 0.24, 0.36].forEach((d, i) => this.tone([392, 494, 587, 784][i], 0.9 - d, 'sawtooth', 0.12, 1, d));
    this.tone(55, 1.2, 'sine', 0.6, 0.5);
  }
  demo() { this.burst(0.6, 1200, 0.6); this.tone(60, 0.6, 'square', 0.25, 0.4); }
  beep(hi) { this.tone(hi ? 880 : 440, hi ? 0.5 : 0.18, 'square', 0.1); }
  event() { [0, 0.1, 0.2].forEach((d, i) => this.tone([300, 450, 900][i], 0.25, 'square', 0.1, 1, d)); }
  click() { this.tone(1200, 0.04, 'square', 0.05); }
  reveal(level) {
    const notes = [523, 659, 784, 1047, 1319, 1568];
    for (let i = 0; i <= level + 1; i++) this.tone(notes[i % notes.length], 0.5, 'triangle', 0.15, 1, i * 0.07);
    if (level >= 3) this.burst(1, 3000, 0.25);
  }
  tick() { this.tone(1800 + Math.random() * 400, 0.03, 'square', 0.03); }
}
