// 音はぜんぶその場で合成する。曲もここで生まれるので、配信で流しても権利の心配がない。
import { clamp, rng } from './util.js';

const HZ = (n) => 440 * 2 ** ((n - 69) / 12);
// 和音ごとの、のせてよい音。やさしい長調の 8 小節
const CHORDS = [[53, 60, 64, 69], [52, 59, 64, 67], [50, 57, 60, 65], [48, 55, 60, 64], [53, 60, 65, 69], [55, 59, 62, 67], [57, 60, 64, 67], [48, 55, 62, 64]];
const SCALE = [72, 74, 76, 79, 81, 84, 86, 88];
// タイトルの曲。和音は島の曲と同じで、メロディだけ決まっている。1 行が 1 小節、数字は [8 分音符で何番目か, 音の高さ]
// 1 小節目の 6 つの音が「は・な・し・の・た・ね」
const THEME = [
  [[0, 76], [1, 79], [2, 81], [3, 79], [4, 84], [6, 81]], [[0, 79], [4, 76], [6, 79]], [[0, 74], [1, 76], [2, 79], [3, 76], [4, 81], [6, 79]], [[0, 76], [4, 79]],
  [[0, 76], [1, 79], [2, 81], [3, 79], [4, 84], [6, 81]], [[0, 86], [3, 84], [4, 83], [6, 79]], [[0, 84], [2, 81], [4, 79], [6, 76]], [[0, 74], [2, 76], [4, 72]],
  [[0, 84], [3, 81], [4, 84], [6, 88]], [[0, 86], [4, 83], [6, 79]], [[0, 81], [3, 84], [4, 81], [6, 77]], [[0, 79], [4, 76]],
  [[0, 76], [1, 79], [2, 81], [3, 79], [4, 84], [6, 81]], [[0, 79], [2, 81], [4, 83], [6, 86]], [[0, 84], [2, 88], [4, 86], [6, 84]], [[0, 79], [4, 84]],
];

export class Audio {
  constructor() { this.vol = { bgm: 0.5, se: 0.7 }; this.muted = false; this.night = 0; this.r = rng(2026); this.scene = 'title'; }
  get on() { return this.ctx?.state === 'running'; }
  // ブラウザは、人が画面にふれるまで音を止めておくことがある。そのときは、ふれたあとにもう一度呼ぶと鳴りだす
  start() {
    if (this.ctx) { if (!this.on) this.ctx.resume().catch(() => {}); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = (this.ctx = new C());
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; this.master = c.createGain(); this.master.connect(comp).connect(c.destination);
    this.bgm = c.createGain(); this.se = c.createGain(); this.amb = c.createGain(); this.bgm.connect(this.master); this.se.connect(this.master); this.amb.connect(this.master);
    // 部屋の響き
    const L = c.sampleRate * 2.2, ir = c.createBuffer(2, L, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / L) ** 3.2; }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.32; this.rev.connect(rg).connect(this.bgm); this.srev = c.createConvolver(); this.srev.buffer = ir; const sg = c.createGain(); sg.gain.value = 0.22; this.srev.connect(sg).connect(this.se);
    // 波と風
    const nb = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), nd = nb.getChannelData(0); let b = 0; for (let i = 0; i < nd.length; i++) { b = b * 0.97 + (Math.random() * 2 - 1) * 0.03; nd[i] = b * 7; } this.noise = nb;
    const n = c.createBufferSource(); n.buffer = nb; n.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520; const g = c.createGain(); g.gain.value = 0.06; const lfo = c.createOscillator(); lfo.frequency.value = 0.11; const lg = c.createGain(); lg.gain.value = 0.035; lfo.connect(lg).connect(g.gain); n.connect(f).connect(g).connect(this.amb); n.start(); lfo.start();
    this.next = c.currentTime + 0.4; this.beat = 0; this.set();
  }
  set() { if (!this.ctx) return; const t = this.ctx.currentTime, m = this.muted ? 0 : 1; this.master.gain.setTargetAtTime(m, t, 0.05); this.bgm.gain.setTargetAtTime(this.vol.bgm * 1.5, t, 0.08); this.amb.gain.setTargetAtTime(this.vol.se * 0.8, t, 0.08); this.se.gain.setTargetAtTime(this.vol.se, t, 0.05); }
  tone(f, t, len, v, { type = 'sine', to, out, bend, attack = 0.004, wet } = {}) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (bend) o.frequency.exponentialRampToValueAtTime(bend, t + len * 0.8); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(out || to || this.se); if (wet) g.connect(wet); o.start(t); o.stop(t + len + 0.03); }
  // 親指ピアノのような音
  pluck(n, t, v) { const f = HZ(n), o = { out: this.bgm, wet: this.rev }; this.tone(f, t, 1.5, v, o); this.tone(f * 2, t, 0.7, v * 0.28, o); this.tone(f * 5.4, t, 0.09, v * 0.2, o); }
  // エンディングの曲。タイトルの曲を、はじめの小節から 1 回だけ、だんだん音を重ねて弾く
  ending() { this.scene = 'end'; this.cue = true; }
  music() {
    const c = this.ctx, S = 60 / 76 / 2;
    while (this.next < c.currentTime + 0.5) {
      if (this.cue) { this.cue = false; this.beat = 0; }
      const k = this.beat % 64, bar = CHORDS[Math.floor(k / 8)], s = k % 8, r = this.r, t = this.next + (s % 2 ? S * 0.12 : 0), q = this.night;
      if (s === 0) { this.tune = this.scene; /* 曲が替わるのは小節の頭。和音は続いているので、切れ目なくつながる */ this.pluck(bar[0] - 12, t, 0.2); for (const n of bar.slice(1)) this.tone(HZ(n), t, S * 9, 0.022, { type: 'triangle', out: this.bgm, wet: this.rev, attack: S * 2 }); }
      if (this.tune === 'title') {
        const m = THEME[Math.floor(this.beat / 8) % THEME.length].find((x) => x[0] === s);
        if (m) { this.pluck(m[1], t, s ? 0.15 : 0.17); this.tone(HZ(m[1] + 12), t, 2.2, 0.02, { out: this.bgm, wet: this.rev }); } else if (s % 2) this.pluck(bar[1 + ((s >> 1) % 3)], t, 0.06);
        this.next += S; this.beat++; continue;
      }
      if (this.tune === 'end') {
        const n = Math.floor(this.beat / 8), m = n < 16 && THEME[n].find((x) => x[0] === s), o = { out: this.bgm, wet: this.rev };
        if (m) { this.pluck(m[1], t, 0.15); this.tone(HZ(m[1] + 12), t, 2.6, n < 4 ? 0.03 : 0.02, o); if (n > 7) { const h = Math.max(...bar.flatMap((x) => [x, x + 12, x + 24]).filter((x) => x < m[1] - 2)); this.pluck(h, t, 0.07); this.tone(HZ(h), t, 1.8, 0.014, { ...o, type: 'triangle', attack: 0.05 }); } }
        if (s % 2 && n > 3) this.pluck(bar[1 + ((s >> 1) % 3)], t, n > 11 ? 0.075 : 0.06); if (n > 15 && s === 4) this.pluck(bar[2], t, 0.05); if (n === 15 && s === 4) [72, 76, 79, 88].forEach((x, i) => this.tone(HZ(x), t + 0.1 + i * 0.16, 3.6, 0.03, o));
        this.next += S; this.beat++; continue;
      }
      if ([2, 5].includes(s) || (s === 7 && r() < 0.3)) this.pluck(bar[1 + Math.floor(r() * 3)], t, 0.085);
      const play = s % 2 === 0 ? 0.68 - q * 0.25 : 0.2 - q * 0.12, phrase = Math.floor(this.beat / 64) % 4 === 3 ? 0.35 : 1;
      if (r() < play * phrase) { this.idx = clamp((this.idx ?? 3) + Math.round((r() - 0.5) * 3.4), 0, SCALE.length - 1); let n = SCALE[this.idx]; if (s === 0) n = bar.map((x) => x + 12).reduce((a, x) => (Math.abs(x - n) < Math.abs(a - n) ? x : a)); this.pluck(n - (q > 0.5 ? 12 : 0), t, 0.13 + r() * 0.05); }
      this.next += S; this.beat++;
    }
  }
  update() { if (!this.on) return; if (this.next < this.ctx.currentTime - 1) this.next = this.ctx.currentTime + 0.05; this.music(); }
  puff(t, len, f, v, q = 1) { const c = this.ctx, n = c.createBufferSource(); n.buffer = this.noise; const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); n.connect(b).connect(g).connect(this.se); n.start(t, Math.random() * 3); n.stop(t + len + 0.02); }
  play(name, a = 0) {
    if (!this.ctx) return; const t = this.ctx.currentTime + 0.005, w = { wet: this.srev }, T = (n, d, l, v, o) => this.tone(HZ(n), t + d, l, v, { ...w, ...o });
    ({
      step: () => { this.tone(170 + Math.random() * 50, t, 0.08, 0.09, { bend: 80 }); this.puff(t, 0.05, 900, 0.05); },
      wood: () => { this.tone(300 + Math.random() * 60, t, 0.07, 0.12, { bend: 190 }); this.puff(t, 0.03, 1500, 0.06); },
      hop: () => this.tone(260, t, 0.2, 0.14, { bend: 560 }), land: () => { this.tone(150, t, 0.13, 0.2, { bend: 70 }); this.puff(t, 0.08, 500, 0.12); },
      talk: () => { const f = 250 * a * (0.9 + Math.random() * 0.35); this.tone(f, t, 0.085, 0.085, { type: 'triangle', bend: f * (0.85 + Math.random() * 0.4), attack: 0.012 }); },
      open: () => { T(79, 0, 0.18, 0.08); T(84, 0.06, 0.25, 0.08); }, close: () => { T(84, 0, 0.14, 0.06); T(79, 0.05, 0.2, 0.06); }, tick: () => T(86, 0, 0.09, 0.05),
      seed: () => [72, 76, 79, 84, 88].forEach((n, i) => T(n, i * 0.075, 0.5, 0.12)), plant: () => { this.tone(120, t, 0.16, 0.25, { bend: 60 }); this.puff(t, 0.12, 400, 0.2); },
      bloom: () => { [60, 67, 72, 76, 79, 83, 86, 91].forEach((n, i) => T(n, i * 0.06, 1.3, 0.085)); this.tone(200, t, 0.35, 0.1, { bend: 800 }); }, shake: () => [0, 0.12, 0.24].forEach((d) => this.puff(t + d, 0.11, 2300, 0.22, 0.7)),
      poke: () => this.tone(520, t, 0.1, 0.14, { bend: 340 }), sniff: () => [0, 0.16].forEach((d) => this.puff(t + d, 0.09, 1700, 0.16, 1.5)), splash: () => { this.puff(t, 0.5, 900, 0.35, 0.6); [0.1, 0.2, 0.32].forEach((d) => this.tone(500 + Math.random() * 500, t + d, 0.1, 0.05, { bend: 1200 })); },
      lamp: () => [64, 71, 76, 83].forEach((n, i) => T(n, i * 0.11, 1.2, 0.1)), star: () => { for (let i = 0; i < 14; i++) T(100 - i * 2, i * 0.055, 0.35, 0.05); T(84, 0.95, 1.2, 0.14); }, soft: () => this.puff(t, 0.16, 600, 0.12, 0.5),
      whale: () => { this.tone(98, t, 2.6, 0.07, { ...w, bend: 147, attack: 0.5 }); this.tone(196, t + 1.5, 2.4, 0.04, { ...w, bend: 131, attack: 0.5 }); }, chirp: () => [0, 0.16, 0.42].forEach((d, i) => this.tone(1500 + i * 180, t + d, 0.11, 0.022, { ...w, bend: 2100, attack: 0.02 })), float: () => [79, 86, 91].forEach((n, i) => T(n, i * 0.16, 1.4, 0.028)),
      party: () => [60, 64, 67, 72, 76, 79, 84, 88, 91, 96].forEach((n, i) => T(n, i * 0.09, 1.8, 0.1)),
    })[name]?.();
  }
}
