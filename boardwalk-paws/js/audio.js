// Tiny Web Audio mixer: decoded samples plus a few synthesised extras.
const VOLUME = {
  meow: 0.55, bark: 0.58, jump: 0.36, dash: 0.4, bump: 0.45, splash: 0.5, token: 0.42, jackpot: 0.55, unlock: 0.58, swap: 0.48, ui_click: 0.4,
  boing: 0.56, squawk: 0.42, goal: 0.6, paddle: 0.3, vending: 0.56, visitor_oof: 0.5, shatter: 0.5, crumble: 0.54, cooler_pop: 0.56, car_honk: 0.45,
  fountain: 0.55, foghorn: 0.58, bell: 0.56,
};
const MIN_GAP = { bump: 70, token: 45, visitor_oof: 90, car_honk: 120, squawk: 90, crumble: 60 };

export class GameAudio {
  constructor(muted) {
    this.muted = muted;
    this.ctx = null;
    this.buffers = new Map();
    this.last = {};
    this.chain = 0;
    this.chainAt = 0;
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend();
      else this.ctx.resume();
    });
  }

  /** Must be called from a tap: iOS keeps audio locked until then. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 1;
    const comp = this.ctx.createDynamicsCompressor();
    this.master.connect(comp).connect(this.ctx.destination);
    this.ctx.resume();
    const load = (key, url) =>
      fetch(url)
        .then((r) => r.arrayBuffer())
        .then((b) => new Promise((ok, no) => this.ctx.decodeAudioData(b, ok, no)))
        .then((buf) => this.buffers.set(key, buf))
        .catch(() => {}); // a missing sound should never stop the fun
    for (const key of Object.keys(VOLUME)) load(key, `assets/audio/${key}.wav`);
    load('bgm', 'assets/audio/boardwalk_bgm.mp3').then(() => {
      const buf = this.buffers.get('bgm');
      if (!buf) return;
      this.bgm = this.ctx.createBufferSource();
      this.bgm.buffer = buf;
      this.bgm.loop = true;
      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.3;
      this.bgm.connect(this.bgmGain).connect(this.master);
      this.bgm.start();
    });
  }

  setMuted(m) {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.02);
  }

  musicMood(rate, vol = 0.3) {
    if (!this.bgm) return;
    this.bgm.playbackRate.setTargetAtTime(rate, this.ctx.currentTime, 0.25);
    this.bgmGain.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.25);
  }

  play(key, { rate = 1, jitter = 0.08, vol = 1 } = {}) {
    if (!this.ctx || this.muted) return;
    const now = performance.now();
    if (now - (this.last[key] ?? -1e9) < (MIN_GAP[key] ?? 25)) return;
    this.last[key] = now;
    if (SYNTH[key]) return SYNTH[key](this, vol);
    const buf = this.buffers.get(key);
    if (!buf) return;
    if (key === 'token') {
      // Stars picked up in a row climb a scale
      this.chain = now - this.chainAt < 900 ? Math.min(12, this.chain + 1) : 0;
      this.chainAt = now;
      rate = 2 ** ([0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21][this.chain] / 24);
      jitter = 0;
    }
    const s = this.ctx.createBufferSource();
    s.buffer = buf;
    s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * jitter);
    const g = this.ctx.createGain();
    g.gain.value = (VOLUME[key] ?? 0.5) * vol;
    s.connect(g).connect(this.master);
    s.start();
  }

  tone(type, f0, f1, t0, len, vol) {
    const { ctx } = this;
    const at = ctx.currentTime + t0;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, at);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + len);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g).connect(this.master);
    o.start(at);
    o.stop(at + len + 0.02);
  }

  noise(f0, f1, t0, len, vol, q = 0.8) {
    const { ctx } = this;
    if (!this.noiseBuf) {
      this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const at = ctx.currentTime + t0;
    const s = ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, at);
    f.frequency.exponentialRampToValueAtTime(f1, at + len);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    s.connect(f).connect(g).connect(this.master);
    s.start(at);
    s.stop(at + len + 0.02);
  }
}

const SYNTH = {
  pop: (a) => { a.tone('square', 700, 120, 0, 0.09, 0.22); a.noise(2400, 700, 0, 0.09, 0.5); },
  slurp: (a) => { a.tone('sine', 260, 980, 0, 0.17, 0.3); a.noise(700, 2600, 0, 0.16, 0.18, 4); },
  throw: (a) => a.noise(500, 2400, 0, 0.24, 0.5, 1.6),
  cannon: (a) => { a.tone('sine', 170, 32, 0, 0.7, 0.9); a.noise(900, 90, 0, 0.6, 1.1, 0.5); a.noise(600, 2800, 0.12, 0.9, 0.16, 2); },
  fuse: (a) => a.noise(5200, 6200, 0, 0.8, 0.16, 3),
  whistle: (a) => a.tone('sine', 500, 1900, 0, 0.6, 0.1),
  firework: (a) => { a.tone('sine', 130, 40, 0, 0.45, 0.45); a.noise(1400, 200, 0, 0.5, 0.5, 0.6); a.noise(5000, 3500, 0.2, 0.7, 0.09, 3); },
  stomp: (a, v) => { a.tone('sine', 95, 30, 0, 0.24, 0.75 * v); a.noise(220, 60, 0, 0.16, 0.5 * v); },
  grow: (a) => { for (let i = 0; i < 6; i++) a.tone('square', 130 * 1.26 ** i, 150 * 1.26 ** i, i * 0.07, 0.11, 0.13); },
  shrink: (a) => { for (let i = 0; i < 6; i++) a.tone('square', 410 / 1.26 ** i, 390 / 1.26 ** i, i * 0.06, 0.09, 0.1); },
  zoom: (a) => { a.tone('sawtooth', 160, 900, 0, 0.45, 0.16); a.noise(500, 4500, 0, 0.5, 0.34, 1.4); },
  quack: (a) => { for (const t of [0, 0.19]) { a.tone('sawtooth', 520, 300, t, 0.14, 0.2); a.noise(1150, 850, t, 0.13, 0.5, 7); } },
  purr: (a) => { for (let i = 0; i < 16; i++) a.noise(150, 110, i * 0.07, 0.05, 0.5, 2); a.tone('sine', 660, 880, 0.05, 0.3, 0.1); a.tone('sine', 880, 1320, 0.3, 0.4, 0.1); },
  ufo: (a) => { for (let i = 0; i < 9; i++) a.tone('sine', i % 2 ? 880 : 520, i % 2 ? 520 : 880, i * 0.24, 0.24, 0.16); },
  engine: (a) => { a.tone('sawtooth', 70, 150, 0, 0.4, 0.2); a.tone('square', 45, 95, 0, 0.45, 0.12); },
  fanfare: (a) => {
    [[523, 0], [659, 0.11], [784, 0.22], [1047, 0.33], [784, 0.47], [1047, 0.58]].forEach(([f, t]) => {
      a.tone('triangle', f, f, t, 0.3, 0.3);
      a.tone('square', f * 2, f * 2, t, 0.18, 0.05);
    });
  },
};
