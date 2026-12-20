// Small WebAudio synth for UI and world sounds. No external assets.
class AudioSys {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.volume = 0.7;
    this.enabled = true;
    this.noiseBuf = null;
    this.loops = {};
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? this.volume : 0;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 1.2;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch { this.ctx = null; }
  }

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.value = this.enabled ? v : 0;
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.master) this.master.gain.value = on ? this.volume : 0;
  }

  tone(freq, dur, { type = 'sine', vol = 0.2, slide = 0, delay = 0 } = {}) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  noise(dur, { vol = 0.2, freq = 1200, q = 0.8, type = 'bandpass', delay = 0, slide = 0 } = {}) {
    if (!this.ctx || !this.enabled || !this.noiseBuf) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (slide) f.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.03);
  }

  click() { this.tone(520, 0.06, { type: 'triangle', vol: 0.14 }); }
  hover() { this.tone(680, 0.04, { type: 'sine', vol: 0.06 }); }
  open() { this.tone(420, 0.08, { type: 'triangle', vol: 0.14 }); this.tone(630, 0.1, { type: 'triangle', vol: 0.12, delay: 0.06 }); }
  close() { this.tone(520, 0.08, { type: 'triangle', vol: 0.12 }); this.tone(340, 0.1, { type: 'triangle', vol: 0.1, delay: 0.05 }); }
  deny() { this.tone(180, 0.14, { type: 'square', vol: 0.08 }); this.tone(140, 0.16, { type: 'square', vol: 0.08, delay: 0.1 }); }
  buy() {
    this.tone(523, 0.1, { type: 'triangle', vol: 0.16 });
    this.tone(659, 0.1, { type: 'triangle', vol: 0.16, delay: 0.08 });
    this.tone(784, 0.18, { type: 'triangle', vol: 0.18, delay: 0.16 });
    this.noise(0.12, { vol: 0.08, freq: 3200, delay: 0.16 });
  }
  sell() {
    this.tone(880, 0.07, { type: 'square', vol: 0.06 });
    this.tone(1175, 0.12, { type: 'square', vol: 0.06, delay: 0.06 });
    this.noise(0.1, { vol: 0.07, freq: 5200, delay: 0.02 });
  }
  loot() { this.tone(740, 0.07, { type: 'triangle', vol: 0.12 }); this.tone(990, 0.09, { type: 'triangle', vol: 0.1, delay: 0.05 }); }
  rockBreak() {
    this.noise(0.32, { vol: 0.24, freq: 420, q: 0.6, type: 'lowpass', slide: -260 });
    this.tone(110, 0.22, { type: 'sine', vol: 0.2, slide: -50 });
  }
  swing(kind) {
    if (kind === 'sledge') this.noise(0.2, { vol: 0.1, freq: 520, q: 0.7, slide: -260 });
    else this.noise(0.12, { vol: 0.07, freq: 820, q: 0.8, slide: -380 });
  }
  explode() {
    this.noise(0.5, { vol: 0.3, freq: 240, q: 0.5, type: 'lowpass', slide: -170 });
    this.tone(70, 0.38, { type: 'sine', vol: 0.26, slide: -38 });
  }
  launch() {
    this.noise(0.26, { vol: 0.16, freq: 1400, q: 0.9, slide: -950 });
    this.tone(320, 0.2, { type: 'sawtooth', vol: 0.07, slide: -200 });
  }
  rocket() {
    this.noise(1.5, { vol: 0.2, freq: 420, q: 0.6, type: 'lowpass', slide: 900 });
    this.tone(90, 1.1, { type: 'sawtooth', vol: 0.1, slide: 160 });
    this.tone(180, 0.9, { type: 'sine', vol: 0.08, slide: 260, delay: 0.1 });
  }
  jump() { this.tone(240, 0.12, { type: 'sine', vol: 0.1, slide: 180 }); }
  land() { this.noise(0.12, { vol: 0.14, freq: 240, q: 0.7, type: 'lowpass' }); }
  step() { this.noise(0.05, { vol: 0.045, freq: 380 + Math.random() * 160, q: 1.2, type: 'lowpass' }); }
  alarm() { this.tone(880, 0.12, { type: 'square', vol: 0.07 }); this.tone(880, 0.12, { type: 'square', vol: 0.07, delay: 0.18 }); }
  respawn() {
    this.tone(330, 0.3, { type: 'sawtooth', vol: 0.1, slide: -220 });
    this.noise(0.5, { vol: 0.16, freq: 900, slide: -700 });
  }
  unlock() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.16, { type: 'triangle', vol: 0.14, delay: i * 0.08 }));
  }
  wormhole() {
    // Pull-in whoosh rising into the jump, then a deep boom at the midpoint.
    this.noise(1.75, { vol: 0.2, freq: 160, q: 0.8, type: 'bandpass', slide: 2500 });
    this.tone(48, 1.75, { type: 'sawtooth', vol: 0.1, slide: 360 });
    this.tone(220, 1.7, { type: 'sine', vol: 0.06, slide: 520 });
    this.noise(0.45, { vol: 0.2, freq: 1100, q: 0.6, type: 'lowpass', delay: 1.68 });
    this.tone(76, 0.65, { type: 'sine', vol: 0.24, slide: -34, delay: 1.72 });
    this.noise(1.5, { vol: 0.13, freq: 520, q: 0.7, type: 'bandpass', slide: -420, delay: 1.78 });
  }

  startLoop(name, kind) {
    if (!this.ctx || this.loops[name]) return;
    const g = this.ctx.createGain();
    g.gain.value = 0.0001;
    g.connect(this.master);
    const nodes = [];
    if (kind === 'mine') {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = 92;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 520;
      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 17;
      const lg = this.ctx.createGain();
      lg.gain.value = 26;
      lfo.connect(lg).connect(o.frequency);
      o.connect(f).connect(g);
      o.start(); lfo.start();
      nodes.push(o, lfo);
    } else if (kind === 'jet') {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 700;
      f.Q.value = 0.5;
      src.connect(f).connect(g);
      src.start();
      nodes.push(src);
    }
    this.loops[name] = { g, nodes, target: 0 };
  }

  setLoop(name, level) {
    const l = this.loops[name];
    if (!l || !this.ctx) return;
    const t = this.ctx.currentTime;
    l.g.gain.setTargetAtTime(Math.max(0.0001, level), t, 0.05);
  }

  stopAllLoops() {
    for (const k of Object.keys(this.loops)) this.setLoop(k, 0);
  }
}

export const audio = new AudioSys();
