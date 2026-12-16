// Small WebAudio synth. No files, no network, no console noise when the
// browser blocks audio until the first gesture.

export class AudioBus {
  constructor(settings = {}) {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.musicNodes = null;
    this.soundOn = settings.sound !== false;
    this.musicOn = settings.music !== false;
  }

  ensure() {
    try {
      if (!this.ctx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        this.ctx = new Ctx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.45;
        this.master.connect(this.ctx.destination);
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 0;
        this.musicGain.connect(this.master);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return this.ctx;
    } catch {
      return null;
    }
  }

  setSound(value) {
    this.soundOn = Boolean(value);
    if (!this.soundOn) this.stopMusic();
    else if (this.musicOn && this.ctx) this.startMusic();
  }

  setMusic(value) {
    this.musicOn = Boolean(value);
    if (this.musicOn && this.ctx) this.startMusic();
    else this.stopMusic();
  }

  tone({ type = 'sine', from = 440, to = 220, duration = 0.2, gain = 0.15, delay = 0 }) {
    if (!this.soundOn) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), now + duration);
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(gain, now + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(amp).connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  noise({ duration = 0.3, gain = 0.12, cutoff = 900 } = {}) {
    if (!this.soundOn) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const length = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const amp = ctx.createGain();
    amp.gain.value = gain;
    source.connect(filter).connect(amp).connect(this.master);
    source.start();
  }

  mine(kind = 'strike') {
    if (kind === 'burst') this.noise({ duration: 0.5, gain: 0.22, cutoff: 520 });
    else if (kind === 'stream') this.noise({ duration: 0.2, gain: 0.12, cutoff: 1500 });
    else this.noise({ duration: 0.13, gain: 0.13, cutoff: 2200 });
    this.tone({ type: 'square', from: kind === 'strike' ? 210 : 130, to: 60, duration: 0.1, gain: 0.06 });
  }

  ore() {
    this.tone({ type: 'triangle', from: 640, to: 960, duration: 0.12, gain: 0.07 });
  }

  step() {
    this.noise({ duration: 0.08, gain: 0.05, cutoff: 700 });
  }

  shot() {
    this.tone({ type: 'sawtooth', from: 420, to: 90, duration: 0.18, gain: 0.07 });
    this.noise({ duration: 0.12, gain: 0.06, cutoff: 1800 });
  }

  blast() {
    this.noise({ duration: 0.6, gain: 0.2, cutoff: 480 });
    this.tone({ type: 'sine', from: 90, to: 36, duration: 0.5, gain: 0.14 });
  }

  cash() {
    this.tone({ type: 'triangle', from: 520, to: 780, duration: 0.12, gain: 0.07 });
    this.tone({ type: 'triangle', from: 780, to: 1040, duration: 0.14, gain: 0.06, delay: 0.1 });
  }

  alarm() {
    this.tone({ type: 'sawtooth', from: 180, to: 90, duration: 0.4, gain: 0.11 });
  }

  success() {
    this.tone({ type: 'triangle', from: 392, to: 523, duration: 0.18, gain: 0.08 });
    this.tone({ type: 'triangle', from: 523, to: 659, duration: 0.18, gain: 0.08, delay: 0.16 });
    this.tone({ type: 'triangle', from: 659, to: 784, duration: 0.24, gain: 0.07, delay: 0.32 });
  }

  fail() {
    this.tone({ type: 'sawtooth', from: 196, to: 82, duration: 0.55, gain: 0.08 });
    this.tone({ type: 'sine', from: 123, to: 55, duration: 0.65, gain: 0.08, delay: 0.1 });
  }

  ui() {
    this.tone({ type: 'triangle', from: 420, to: 540, duration: 0.07, gain: 0.04 });
  }

  startMusic() {
    if (!this.musicOn || !this.soundOn) return;
    const ctx = this.ensure();
    if (!ctx || this.musicNodes) return;
    const a = ctx.createOscillator();
    const b = ctx.createOscillator();
    a.type = 'sawtooth';
    b.type = 'sine';
    a.frequency.value = 48;
    b.frequency.value = 72;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 210;
    filter.Q.value = 2.5;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.05;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 70;
    lfo.connect(lfoGain).connect(filter.frequency);
    a.connect(filter);
    b.connect(filter);
    filter.connect(this.musicGain);
    a.start();
    b.start();
    lfo.start();
    this.musicGain.gain.cancelScheduledValues(ctx.currentTime);
    this.musicGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    this.musicGain.gain.linearRampToValueAtTime(0.13, ctx.currentTime + 3);
    this.musicNodes = { a, b, lfo, filter };
  }

  stopMusic() {
    if (!this.musicNodes || !this.ctx) return;
    const { a, b, lfo } = this.musicNodes;
    const now = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setTargetAtTime(0.0001, now, 0.3);
    try {
      a.stop(now + 1.2);
      b.stop(now + 1.2);
      lfo.stop(now + 1.2);
    } catch {
      // already stopped
    }
    this.musicNodes = null;
  }
}
