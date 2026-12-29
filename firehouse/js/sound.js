'use strict';
// ---------- every sound is made here, there are no audio files ----------
const Snd = {
  ctx: null,
  loops: {},
  bank: {},
  last: 0,
  creakAt: 0,
  start() {
    if (this.ctx) {
      if (sound && this.ctx.state != 'running') this.ctx.resume();
      return;
    }
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A || !sound) return;
    try {
      this.ctx = new A();
    } catch (e) {
      return;
    }
    const c = this.ctx,
      m = c.createDynamicsCompressor();
    m.threshold.value = -16;
    m.ratio.value = 5;
    m.connect(c.destination);
    this.out = c.createGain();
    this.out.gain.value = 0.9;
    this.out.connect(m);
    const jobs = [
      () => this.loop('rush', 4, (t, N) => this.water(N, 24000, 230, 300, 2600, 0.1)),
      () => this.loop('roar', 5, (t, N) => this.roar(N, 24000)),
      () => this.loop('crack', 5, (t, N) => this.crack(N, 24000)),
      () =>
        this.loop('chop', 2, (t, N) => {
          const L = new Float32Array(N);
          let a = 0;
          for (let i = 0; i < N; i++) {
            const q = ((i / 24000) * 11) % 1;
            a += (Math.random() * 2 - 1 - a) * 0.1;
            L[i] = (a * 2.6 + 0.5 * Math.sin(q * 18)) * Math.exp(-q * 5);
          }
          return L;
        }),
    ];
    for (let v = 0; v < 5; v++)
      jobs.push(() => {
        for (const k of [0, 1, 2, 3, 4, 't', 'c']) (this.bank[k] ??= []).push(this.hit(k, v));
      });
    jobs.forEach((j, i) => setTimeout(j, 20 + i * 45));
  },
  buf(L, sr) {
    const b = this.ctx.createBuffer(1, L.length, sr);
    b.getChannelData(0).set(L);
    return b;
  },
  loop(k, sec, f) {
    const sr = 24000,
      L = f(0, (sec * sr) | 0);
    let e = 0;
    for (const x of L) e += x * x;
    const g0 = 0.12 / Math.sqrt(e / L.length);
    for (let i = 0; i < L.length; i++) L[i] = Math.tanh(L[i] * g0);
    const s = this.ctx.createBufferSource(),
      g = this.ctx.createGain();
    s.buffer = this.buf(L, sr);
    s.loop = true;
    g.gain.value = 0;
    s.connect(g).connect(this.out);
    s.start();
    this.loops[k] = g;
  },
  water(n, sr, rate, lo, hi, noise) {
    const L = new Float32Array(n);
    for (let j = 0, N = ((rate * n) / sr) | 0; j < N; j++) {
      const f = lo * Math.pow(hi / lo, Math.random()),
        r = 3 / f,
        d = 0.13 / r + 0.0072 * Math.pow(r, -1.5),
        xi = Math.random() < 0.4 ? Math.random() * 0.1 : 0,
        A = Math.pow(Math.random(), 2.2) * (0.35 + 70 * r),
        at = (Math.random() * n) | 0,
        len = Math.min(((5 / d) * sr) | 0, n);
      let p = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        p += (6.2832 * f * (1 + xi * d * t)) / sr;
        L[(at + i) % n] += A * Math.sin(p) * Math.exp(-d * t) * Math.min(1, i / 12);
      }
    }
    let a = 0,
      b = 0;
    for (let i = 0; i < n; i++) {
      a += (Math.random() * 2 - 1 - a) * 0.3;
      b += (a - b) * 0.03;
      L[i] += (a - b) * noise * 7;
    }
    return L;
  },
  crack(n, sr) {
    const L = new Float32Array(n);
    for (let j = 0, N = ((26 * n) / sr) | 0; j < N; j++) {
      const at = (Math.random() * n) | 0,
        len = ((0.002 + 0.012 * Math.random() ** 2) * sr) | 0,
        a = Math.random() ** 3 * 1.6 + 0.1,
        lp = 0.25 + 0.7 * Math.random();
      let q = 0;
      for (let i = 0; i < len * 5; i++) {
        q += (Math.random() * 2 - 1 - q) * lp;
        L[(at + i) % n] += q * a * Math.exp(-i / len);
      }
    }
    return L;
  },
  roar(n, sr) {
    const L = new Float32Array(n);
    let a = 0,
      b = 0,
      c = 0;
    const X = (sr * 0.5) | 0,
      T = new Float32Array(n + X);
    for (let i = 0; i < n + X; i++) {
      const w = Math.random() * 2 - 1;
      a += (w - a) * 0.05;
      b += (a - b) * 0.05;
      c += (w - c) * 0.22;
      T[i] = b * 9 + (c - a) * 0.55;
    }
    for (let i = 0; i < n; i++) L[i] = i < X ? (T[i] * i) / X + T[n + i] * (1 - i / X) : T[i];
    return L;
  },
  hit(k, v) {
    const sr = 24000,
      sec = { 0: 0.34, 1: 0.3, 2: 0.55, 3: 0.3, 4: 0.3, t: 0.5, c: 0.7 }[k],
      n = (sec * sr) | 0,
      L = new Float32Array(n),
      R = Math.random;
    const modes = (fs, amp) => {
        for (const [f, d, a] of fs) {
          const w = (6.2832 * f * (0.93 + 0.14 * R())) / sr,
            ph = R() * 6;
          for (let i = 0; i < n; i++) L[i] += a * amp * Math.sin(w * i + ph) * Math.exp((-i / sr) * d);
        }
      },
      burst = (at, len, lp, amp) => {
        let a = 0;
        const s = (at * sr) | 0;
        for (let i = 0; i < len * sr && s + i < n; i++) {
          a += (R() * 2 - 1 - a) * lp;
          L[s + i] += a * amp * Math.pow(1 - i / (len * sr), 2.5);
        }
      };
    if (k === 0) {
      let t = 0;
      for (let q = 0; q < 3 + v; q++) {
        burst(t, 0.018 + R() * 0.03, 0.75, 1 - 0.12 * q);
        t += 0.006 + R() * 0.035;
      }
      modes(
        [
          [310, 34, 0.5],
          [720, 48, 0.45],
          [1450, 70, 0.3],
          [190, 24, 0.4],
        ],
        0.8,
      );
    } else if (k === 1) {
      burst(0, 0.05, 0.35, 1.2);
      burst(0.02, 0.16, 0.12, 1.2);
      modes(
        [
          [140, 30, 0.6],
          [330, 48, 0.3],
          [900, 90, 0.16],
        ],
        0.9,
      );
      for (let q = 0; q < 5; q++) burst(0.03 + R() * 0.18, 0.012, 0.6, 0.35);
    } else if (k === 2) {
      burst(0, 0.012, 0.95, 0.8);
      for (let q = 0; q < 16; q++) {
        const f = 2100 + R() * 6400,
          at = (R() * R() * 0.3 * sr) | 0,
          d = 16 + R() * 34,
          a = 0.14 + 0.16 * R();
        for (let i = 0; at + i < n; i++) L[at + i] += a * Math.sin((6.2832 * f * i) / sr) * Math.exp((-i / sr) * d);
      }
    } else if (k === 3) {
      modes(
        [
          [980, 42, 0.5],
          [1720, 50, 0.4],
          [2900, 70, 0.25],
        ],
        0.7,
      );
      burst(0, 0.02, 0.8, 0.6);
      burst(0.05 + R() * 0.05, 0.02, 0.7, 0.35);
    } else if (k === 4) {
      for (let q = 0; q < 12; q++) burst(R() * 0.16, 0.02 + R() * 0.03, 0.4, 0.55 * R() + 0.2);
      modes([[120, 28, 0.35]], 0.7);
    } else if (k === 't') {
      modes(
        [
          [52, 9, 0.9],
          [84, 13, 0.6],
          [131, 20, 0.3],
        ],
        1,
      );
      burst(0, 0.12, 0.06, 2.4);
    } else {
      let p = 0;
      for (let i = 0; i < n; i++) {
        const u = i / n,
          f = (150 + v * 28) * (1 + 0.5 * u + 0.12 * Math.sin(u * 40));
        p += f / sr;
        if (p > 1) {
          p -= 1;
          for (let j = 0; j < 220 && i + j < n; j++)
            L[i + j] += 0.5 * Math.sin((6.2832 * (760 + v * 90) * j) / sr) * Math.exp(-j / 45) * Math.sin(Math.PI * u) * (0.6 + 0.4 * R());
        }
      }
    }
    let m = 0;
    for (const x of L) m = Math.max(m, Math.abs(x));
    for (let i = 0; i < n; i++) L[i] *= 0.8 / m;
    return this.buf(L, sr);
  },
  play(k, vol, rate = 1) {
    const b = this.bank[k];
    if (!b || !sound || this.ctx.state != 'running') return;
    const s = this.ctx.createBufferSource(),
      g = this.ctx.createGain();
    s.buffer = b[(Math.random() * b.length) | 0];
    s.playbackRate.value = rate * (0.86 + 0.28 * Math.random()) * (slow ? 0.6 : 1);
    g.gain.value = vol;
    s.connect(g).connect(this.out);
    s.start(this.ctx.currentTime + Math.random() * 0.012);
  },
  hits(t) {
    if (!this.ctx) return;
    const now = performance.now();
    if (now - this.last < 40) return;
    this.last = now;
    let big = 0;
    const M = [0, 1, 4, 3, 1];
    for (const k in t) {
      const hit = +k >= 10,
        m = M[+k % 10] ?? 0,
        s = t[k];
      big += s * (+k % 10 == 4 ? 4 : 1) * (hit ? 0.5 : 1);
      const vol = Math.min(0.7, (hit ? 0.1 : 0.16) + 0.07 * s);
      this.play(m, vol, hit ? 0.75 : 1);
      if (s > 4) this.play(m, vol * 0.7, 0.85);
    }
    if (big > 5) this.play('t', Math.min(0.8, 0.2 + big * 0.025));
  },
  tone(f, at = 0) {
    if (!this.ctx || !sound) return;
    const c = this.ctx,
      o = c.createOscillator(),
      g = c.createGain(),
      t = c.currentTime + at;
    o.type = 'triangle';
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.2, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + 0.35);
  },
  hiss() {
    if (!this.ctx || !sound) return;
    const c = this.ctx,
      n = (c.sampleRate * 0.9) | 0,
      b = c.createBuffer(1, n, c.sampleRate),
      d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    const s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    f.type = 'highpass';
    f.frequency.value = 2600;
    g.gain.value = 0.4;
    s.buffer = b;
    s.connect(f).connect(g).connect(this.out);
    s.start();
  },
  ding(ok) {
    if (!this.ctx || !sound) return;
    const c = this.ctx;
    (ok ? [0, 4, 7, 12] : [5, 0]).forEach((n, i) => {
      const o = c.createOscillator(),
        g = c.createGain(),
        t = c.currentTime + i * 0.11;
      o.type = 'triangle';
      o.frequency.value = 392 * 2 ** (n / 12);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      o.connect(g).connect(this.out);
      o.start(t);
      o.stop(t + 0.55);
    });
  },
  fire(f, w, h, p) {
    if (!this.ctx || !this.loops.rush) return;
    const t = this.ctx.currentTime,
      on = sound ? 1 : 0,
      S = (k, v, T = 0.15) => this.loops[k]?.gain.setTargetAtTime(on * v, t, T);
    S('rush', w * 0.5);
    S('roar', f * 1.0, 0.3);
    S('crack', Math.min(1, f * 1.6), 0.25);
    S('chop', h * 0.8 + p * 0.35, 0.5);
  },
};
document.addEventListener('visibilitychange', () => {
  if (Snd.ctx) document.hidden ? Snd.ctx.suspend() : sound && Snd.ctx.resume();
});
