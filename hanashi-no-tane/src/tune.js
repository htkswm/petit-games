// 重いときに、絵の細かさ(scale)を自動で下げる係。
// こまの間隔だけを見ると、「描くのが重い」と「画面や録画ソフトが 30 こまに抑えている」の区別がつかない。
// そこで、いったん思いきり下げてみて、速くならなければ「重いせいではない」と見て元に戻す。
const SLOW = 1 / 44, LOW = 0.6, MID = 0.8;
const middle = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];

export class Tune {
  constructor() { this.scale = 1; this.f = []; this.slow = 0; this.test = null; this.cap = 0; this.time = 0; }
  // 1 こまの間隔(秒)を渡す。scale を変えたときだけ true を返す
  push(dt) {
    this.f.push(dt); if (this.f.length < (this.test ? 45 : 90)) return false;
    const m = (this.time = middle(this.f)), t = this.test; this.f.length = 0;
    if (t?.step === 'low') {
      if (m > t.time * 0.85) { this.cap = t.time; this.scale = t.from; this.test = null; return true; } // 速くならない。元に戻して、もっと遅くなるまで試さない
      if (t.from <= MID) { this.test = null; return false; }
      this.scale = MID; this.test = { step: 'mid' }; return true; // 効いた。下げすぎないよう、中くらいでも足りるか見る
    }
    if (t?.step === 'mid') { this.test = null; if (m <= SLOW) return false; this.scale = LOW; return true; }
    if (m <= Math.max(SLOW, this.cap * 1.25) || this.scale <= LOW) { this.slow = 0; return false; }
    if (++this.slow < 2) return false;
    this.slow = 0; this.test = { step: 'low', from: this.scale, time: m }; this.scale = LOW; return true;
  }
}
