// Synthesised sound only: a puttering engine, ring chimes, wind and a landing thump.
// No audio files, so the game stays fully offline.

export class Sound {
  constructor() { this.ctx = null; this.muted = false; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    // Engine: two detuned saws through a low-pass, pitch follows throttle.
    this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    this.oscA = this.ctx.createOscillator(); this.oscA.type = 'sawtooth';
    this.oscB = this.ctx.createOscillator(); this.oscB.type = 'square';
    this.oscA.connect(filter); this.oscB.connect(filter);
    filter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.oscA.start(); this.oscB.start();
  }
  engine(throttle, speed, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const hz = 42 + throttle * 68 + speed * 0.25;
    this.oscA.frequency.setTargetAtTime(hz, t, 0.08);
    this.oscB.frequency.setTargetAtTime(hz * 0.5 + 2, t, 0.08);
    this.engineGain.gain.setTargetAtTime(this.muted || !flying ? 0 : 0.05 + throttle * 0.06, t, 0.1);
  }
  tone(freq, when, dur, gain = 0.16, type = 'sine') {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }
  ring(combo) { [660, 880, 1320].forEach((f, i) => this.tone(f * (1 + combo * 0.03), i * 0.07, 0.35)); }
  miss() { this.tone(196, 0, 0.3, 0.12, 'triangle'); this.tone(147, 0.12, 0.4, 0.12, 'triangle'); }
  thump(hard) { this.tone(hard ? 55 : 82, 0, 0.4, 0.3, 'sine'); }
  fanfare() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, i * 0.13, 0.5, 0.18, 'triangle')); }
  toggleMute() { this.muted = !this.muted; if (this.master) this.master.gain.value = this.muted ? 0 : 0.5; return this.muted; }
}
