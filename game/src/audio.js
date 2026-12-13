// Synthesized sound effects with WebAudio: no audio files, no network.
// Short oscillator envelopes for UI, movement, hits, misses, heals and
// the nova; M mutes. Everything is created lazily on first user input
// so browsers never block an AudioContext.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx && typeof AudioContext !== 'undefined') {
      this.ctx = new AudioContext();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, gain = 0.1, delay = 0) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const amp = ctx.createGain();
    amp.gain.value = gain;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    src.connect(filter).connect(amp).connect(ctx.destination);
    src.start(t0);
  }

  select() { this.tone(660, 0.07, 'triangle', 0.06); }
  move() { this.tone(300, 0.09, 'sine', 0.05, 420); }
  swing() { this.noise(0.12, 0.07); this.tone(900, 0.1, 'sawtooth', 0.03, 240); }
  hit() { this.noise(0.16, 0.14); this.tone(150, 0.18, 'square', 0.09, 70); }
  crit() { this.hit(); this.tone(1180, 0.22, 'triangle', 0.12, 1560, 0.04); }
  miss() { this.tone(520, 0.14, 'sine', 0.06, 260); }
  heal() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.22, 'sine', 0.07, null, i * 0.08)); }
  nova() { this.noise(0.55, 0.2); this.tone(90, 0.55, 'sawtooth', 0.14, 40); }
  ko() { this.tone(392, 0.3, 'triangle', 0.1, 98); }
  turn() { this.tone(440, 0.12, 'triangle', 0.07); this.tone(587, 0.16, 'triangle', 0.07, null, 0.1); }
  win() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.1, null, i * 0.13)); }
  lose() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.36, 'triangle', 0.1, null, i * 0.16)); }
  toggleMute() { this.muted = !this.muted; return this.muted; }
}
