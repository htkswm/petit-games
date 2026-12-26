// 画面の文字。トモのことば、本、余白帖、メニュー。
import { BOOKS, MORE } from './words.js';

const $ = (s, e = document) => e.querySelector(s), esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const KEYS = [['歩く', 'W A S D、↑ ↓(Shift で早足)。地面をクリックでも歩く'], ['見まわす', 'マウスでドラッグ、← →'], ['火をともす・読む・すわる', 'E、Enter、スペース。近くの物をクリック'], ['余白帖', 'N'], ['文字を消す・出す', 'H'], ['消音', 'M'], ['メニュー・とじる', 'Esc'], ['スマートフォン', '左の下をなぞって歩く。右をなぞって見まわす。タップでともす'], ['ゲームパッド', '左スティックで歩く、右で見まわす。A でともす、Y で余白帖、Start でメニュー']];

export class UI {
  constructor(on) {
    this.on = on; this.q = []; this.left = 0; this.pane = null; this.key = 'E'; for (const k of ['goal', 'bar', 'mark', 'say', 'toast', 'title', 'read', 'note', 'menu', 'end']) this[k] = document.getElementById(k); $('.keys').innerHTML = KEYS.map(([a, b]) => `<b>${a}</b><span>${b}</span>`).join('');
    document.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b) on(b.dataset.do); }); this.mark.addEventListener('click', () => { this.mark.blur(); on('act'); });
  }
  loading(k) { $('#load b').style.width = `${Math.round(k * 100)}%`; }
  ready(save) { $('#load').hidden = true; $('#start').hidden = false; $('#cont').hidden = !save; $('#fresh').textContent = save ? 'はじめから' : 'はじめる'; $('.how').textContent = matchMedia('(pointer: coarse)').matches ? '左の下をなぞって歩く。右をなぞって見まわす。音が出ます。' : 'W A S D で歩く。ドラッグで見まわす。E で火をともす。音が出ます。'; $('#cont').onclick = () => this.on('continue'); $('#fresh').onclick = () => this.on('fresh'); }
  fail(t) { $('#load').innerHTML = `<span>${esc(t)}</span>`; }
  play() { this.title.classList.add('off'); this.title.inert = true; this.bar.hidden = false; document.activeElement?.blur?.(); }
  goalText(t) { this.goal.hidden = !t; if (t && this.goal.textContent !== t) this.goal.textContent = t; }
  // トモのことば。続けて出したいときは、順番待ちに入れる
  sayLines(l, now = false) { if (now) { this.q = []; this.left = 0; } this.q.push(...l); }
  get talking() { return this.left > 0 || this.q.length > 0; }
  tick(dt) { if (this.left > 0) { this.left -= dt; if (this.left <= 0.5) this.say.classList.remove('on'); } else if (this.q.length && !this.pane) { const t = this.q.shift(); this.say.textContent = t; this.say.classList.add('on'); this.left = 2.5 + t.length * 0.125; this.on('talk'); } if (this.tl > 0 && (this.tl -= dt) <= 0) this.toast.classList.remove('on'); }
  note1(t) { this.toast.textContent = t; this.toast.classList.add('on'); this.tl = 2.2; }
  // 近くの物に付ける、小さな札
  tag(x, y, text) { const m = this.mark; if (text == null) { m.hidden = true; return; } if (m.hidden || this.tx !== text || this.tk !== this.key) { m.lastElementChild.textContent = this.tx = text; m.firstElementChild.textContent = this.tk = this.key; m.firstElementChild.classList.toggle('dot', !this.key); m.hidden = false; this.w = m.offsetWidth; this.h = m.offsetHeight; } x = Math.min(innerWidth - this.w - 12, Math.max(12, x - this.w / 2)); y = Math.min(innerHeight - this.h - 12, Math.max(64, y)); m.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; }
  open(p) { this.close(true); this.pane = p; this[p].hidden = false; this.goal.style.visibility = this.bar.style.visibility = 'hidden'; this.tag(0, 0, null); this.say.classList.remove('on'); setTimeout(() => ($('.main', this[p]) || $('button', this[p]))?.focus({ preventScroll: true }), 30); }
  close(quiet) { if (!this.pane) return; this[this.pane].hidden = true; const p = this.pane; this.pane = null; this.goal.style.visibility = this.bar.style.visibility = ''; document.activeElement?.blur?.(); if (!quiet) this.on('closed', p); }
  book(id, extra) { const b = BOOKS[id]; this.bk = id; this.mo = false; const r = this.read; $('h2', r).textContent = b.name; $('.text', r).innerHTML = extra ? extra.map((t) => `<small>${esc(t)}</small>`).join('') : b.text.map((t) => `<p>${esc(t)}</p>`).join(''); $('.ask p', r).textContent = b.tomo; $('[data-do=more]', r).hidden = false; this.open('read'); }
  more() { const b = BOOKS[this.bk]; this.mo = !this.mo; $('.ask p', this.read).textContent = this.mo ? b.more : b.tomo; $('[data-do=more]', this.read).textContent = this.mo ? 'さっきのお題にもどす' : 'もうひとつ聞く'; }
  notebook(read) { const l = read.flatMap((id) => { const b = BOOKS[id]; return [[b.name, b.tomo], [b.name, b.more]]; }).reverse(); this.pool = [...l, ...MORE.map((m) => ['おまかせ', m])]; $('#note ol').innerHTML = l.map(([n, t], i) => `<li><button data-i="${i}"><small>${esc(n)}</small>${esc(t)}</button></li>`).join('') || '<li><small>本を読むと、ここにお題がふえていきます。</small></li>'; for (const b of this.note.querySelectorAll('[data-i]')) b.onclick = () => { this.ask(l[+b.dataset.i]); $('.sheet', this.note).scrollTo({ top: 0, behavior: 'smooth' }); }; if (!this.asked) this.ask(l[0] || this.pick()); this.open('note'); $('[data-do=more]', this.read).textContent = 'もうひとつ聞く'; }
  pick() { this.used ??= []; let l = this.pool.filter((x) => !this.used.includes(x[1])); if (!l.length) { this.used = []; l = this.pool; } const p = l[Math.floor(Math.random() * l.length)]; this.used.push(p[1]); return p; }
  ask(p) { this.asked = p; $('.q', this.note).textContent = p[1]; $('.from', this.note).textContent = p[0] === 'おまかせ' ? '' : `『${p[0]}』より`; }
  // ゲームパッドで、開いている板の中を動く
  nav(d) { const e = this.pane ? this[this.pane] : !this.title.inert ? this.title : null; if (!e) return false; const l = [...e.querySelectorAll('button, input, select, summary')].filter((x) => x.offsetParent), i = l.indexOf(document.activeElement); if (d === 'act') { (l[i] || $('.main', e) || l[0])?.click(); return true; } const a = l[i]; if ((d === 'left' || d === 'right') && a?.type === 'range') { a[d === 'left' ? 'stepDown' : 'stepUp'](); a.dispatchEvent(new Event('input', { bubbles: true })); return true; } if ((d === 'left' || d === 'right') && a?.tagName === 'SELECT') { a.selectedIndex = Math.max(0, Math.min(a.length - 1, a.selectedIndex + (d === 'left' ? -1 : 1))); a.dispatchEvent(new Event('change', { bubbles: true })); return true; } const n = l[(Math.max(i, 0) + (d === 'up' || d === 'left' ? -1 : 1) + l.length) % l.length]; n?.focus(); return true; }
  // おわりの文字
  ending(E) { const d = $('div', this.end); d.innerHTML = `${E.lines.map((t) => `<p>${esc(t)}</p>`).join('')}<p class="s">${esc(E.tail)}</p>`; this.bar.style.visibility = 'hidden'; this.end.hidden = false; void this.end.offsetWidth; this.end.classList.add('on'); [...d.children].forEach((p, i) => setTimeout(() => p.classList.add('on'), 1400 + i * 2300)); setTimeout(() => $('button', this.end).classList.add('on'), 11500); }
  endClose() { if (this.end.hidden || !this.end.classList.contains('on')) return false; this.end.classList.remove('on'); $('button', this.end).classList.remove('on'); this.bar.style.visibility = ''; setTimeout(() => (this.end.hidden = true), 2000); return true; }
}
