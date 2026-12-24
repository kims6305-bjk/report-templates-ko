'use strict';
// curated HTML 안의 <script>를 그대로 vm에서 실행한다. 계산 코드를 복사하지 않는다.
// DOM은 값·글자·이벤트만 흉내 내는 대역이다. 배치·색·글자 폭은 검사하지 못한다.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const DIR = process.env.CURATED_DIR || path.join(__dirname, '..', 'curated');

class El {
  constructor(tag = 'div') {
    this.tagName = tag; this.kids = []; this.attrs = {}; this.on = {}; this.memo = {};
    this.value = ''; this.className = ''; this.style = {}; this.dataset = {}; this.hidden = false;
    this.disabled = false; this.checked = false; this.html = ''; this.own = ''; this.clientWidth = 358; this.clientHeight = 260;
  }
  set textContent(v) { this.kids = []; this.html = ''; this.own = String(v); }
  get textContent() { return this.own + this.html.replace(/<[^>]*>/g, '') + this.kids.map(k => k.textContent).join(''); }
  set innerHTML(v) { this.kids = []; this.own = ''; this.html = String(v); }
  get innerHTML() { return this.html; }
  get firstChild() { return this.kids[0] || (this.html || this.own ? new El() : null); }
  get firstElementChild() { return this.sub('first'); }
  get tBodies() { return [this.sub('tbody')]; }
  get tHead() { return this.sub('thead'); }
  get tFoot() { return this.sub('tfoot'); }
  sub(k) { return this.memo[k] || (this.memo[k] = new El()); }
  appendChild(c) { this.kids.push(c); return c; }
  removeChild(c) { const i = this.kids.indexOf(c); if (i >= 0) this.kids.splice(i, 1); else { this.html = ''; this.own = ''; } return c; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  addEventListener(t, f) { (this.on[t] = this.on[t] || []).push(f); }
  fire(t, target) { const ev = { type: t, target: target || this, preventDefault() {} }; (this.on[t] || []).forEach(f => f.call(this, ev)); }
  querySelector(s) { return this.sub(s); }
  querySelectorAll() { return []; }
  getBoundingClientRect() { return { left: 0, top: 0, width: this.clientWidth, height: this.clientHeight }; }
  closest() { return this; }
  focus() {} click() {} remove() {}
}

function read(slug) { return fs.readFileSync(path.join(DIR, slug + '.html'), 'utf8'); }

function load(slug) {
  const html = read(slug), ids = {}, sels = {};
  const $ = id => {
    if (!ids[id]) {
      ids[id] = new El();
      const tag = html.match(new RegExp('<[a-z]+[^>]*\\sid="' + id + '"[^>]*>'));
      const v = tag && tag[0].match(/\svalue="([^"]*)"/);
      if (v) ids[id].value = v[1]; // HTML에 적힌 기본 입력값
    }
    return ids[id];
  };
  const document = { addEventListener() {}, // "내 자료 넣기" 부품이 부른다
    getElementById: $, querySelector: s => sels[s] || (sels[s] = new El()), querySelectorAll: () => [],
    createElement: t => new El(t), createElementNS: (_, t) => new El(t),
    createTextNode: t => { const e = new El('#text'); e.textContent = t; return e; },
    body: new El('body'), documentElement: new El('html'), activeElement: null,
  };
  const ctx = { document, console, innerWidth: 390, addEventListener() {}, setTimeout() {}, clearTimeout() {},
    ResizeObserver: class { observe() {} } };
  ctx.window = ctx;
  vm.createContext(ctx);
  const scripts = [...html.matchAll(/<script(?![^>]*json)[^>]*>([\s\S]*?)<\/script>/g)];
  if (!scripts.length) throw new Error(slug + ': script 없음');
  scripts.forEach(m => vm.runInContext(m[1], ctx, { filename: slug + '.html' }));
  return { ctx, $, q: document.querySelector, text: id => $(id).textContent,
    type(id, v) { $(id).value = v; $(id).fire('input'); } };
}
// 표 HTML을 [[칸, 칸], …] 글자로 바꾼다
function cells(html) {
  return [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map(r =>
    [...r[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map(c => c[1].replace(/<[^>]*>/g, '').trim()));
}
module.exports = { load, read, cells, DIR };
