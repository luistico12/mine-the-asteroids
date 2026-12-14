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
        this.master.gain.value = 0.5;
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
    else if (this.musicOn) this.startMusic();
  }

  setMusic(value) {
    this.musicOn = Boolean(value);
    if (this.musicOn) this.startMusic();
    else this.stopMusic();
  }

  tone({ type = 'sine', from = 440, to = 220, duration = 0.2, gain = 0.18, delay = 0 }) {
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

  laser() {
    this.tone({ type: 'square', from: 880, to: 180, duration: 0.13, gain: 0.09 });
  }

  impact(size = 'M') {
    const gain = size === 'L' ? 0.26 : size === 'M' ? 0.18 : 0.12;
    this.noise({ duration: size === 'L' ? 0.55 : 0.3, gain, cutoff: size === 'L' ? 620 : 1200 });
    this.tone({ type: 'sine', from: 120, to: 45, duration: 0.3, gain: gain * 0.6 });
  }

  ore() {
    this.tone({ type: 'triangle', from: 620, to: 980, duration: 0.14, gain: 0.08 });
  }

  alarm() {
    this.tone({ type: 'sawtooth', from: 180, to: 90, duration: 0.36, gain: 0.12 });
  }

  ui() {
    this.tone({ type: 'triangle', from: 420, to: 540, duration: 0.08, gain: 0.05 });
  }

  startMusic() {
    if (!this.musicOn || !this.soundOn) return;
    const ctx = this.ensure();
    if (!ctx || this.musicNodes) return;
    const a = ctx.createOscillator();
    const b = ctx.createOscillator();
    a.type = 'sawtooth';
    b.type = 'sine';
    a.frequency.value = 55;
    b.frequency.value = 82.5;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 240;
    filter.Q.value = 3;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.06;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 90;
    lfo.connect(lfoGain).connect(filter.frequency);
    a.connect(filter);
    b.connect(filter);
    filter.connect(this.musicGain);
    a.start();
    b.start();
    lfo.start();
    this.musicGain.gain.cancelScheduledValues(ctx.currentTime);
    this.musicGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    this.musicGain.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 2.5);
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
