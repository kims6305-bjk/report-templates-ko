'use strict';
// HTML을 읽어 나무로 만들고 그 안의 <script>를 그대로 vm에서 돌리는 작은 대역. "내 자료 넣기" 흐름(붙여넣기 → 확인 → 적용 → 새로 고침 → 저장)을 시험한다.
// harness.js는 querySelectorAll이 늘 비어 있어 이 흐름을 볼 수 없다. 배치와 색은 여기서도 검사하지 못한다.
const vm = require('node:vm');
const VOID = new Set(['meta', 'link', 'br', 'hr', 'img', 'input', 'col']), RAW = new Set(['script', 'style']);
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: '\u00a0' };
const dec = s => s.replace(/&(#\d+|\w+);/g, (m, k) => k[0] === '#' ? String.fromCodePoint(+k.slice(1)) : ENT[k] || m);
const enc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const camel = s => s.replace(/-(\w)/g, (_, c) => c.toUpperCase());

class Node {
  constructor(tag, doc) {
    this.tag = tag; this.doc = doc; this.kids = []; this.parentNode = null; this.attrs = {}; this.on = {}; this.data = '';
    this.style = {}; this._value = null; this.checked = false; this.clientWidth = 640; this.clientHeight = 340; this.open = false;
    this.dataset = new Proxy({}, { get: (_, k) => this.attrs['data-' + String(k).replace(/[A-Z]/g, c => '-' + c.toLowerCase())] });
    this.classList = { has: c => this.className.split(/\s+/).includes(c), toggle: (c, f) => { const s = new Set(this.className.split(/\s+/).filter(Boolean)); (f === undefined ? !s.has(c) : f) ? s.add(c) : s.delete(c); this.className = [...s].join(' '); }, add: c => this.classList.toggle(c, true), remove: c => this.classList.toggle(c, false) };
  }
  get tagName() { return this.tag.toUpperCase(); }
  get children() { return this.kids.filter(k => k.tag[0] !== '#'); }
  get firstChild() { return this.kids[0] || null; }
  get firstElementChild() { return this.children[0] || null; }
  get tBodies() { return this.children.filter(k => k.tag === 'tbody'); }
  get tHead() { return this.children.find(k => k.tag === 'thead') || null; }
  get tFoot() { return this.children.find(k => k.tag === 'tfoot') || null; }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'checked') this.checked = true; }
  removeAttribute(k) { delete this.attrs[k]; }
  get value() {
    if (this.tag === 'select') { const o = this.querySelectorAll('option'), s = o.find(x => x.picked) || o.find(x => 'selected' in x.attrs) || o[0]; return s ? s.value : ''; }
    if (this._value !== null) return this._value;
    return this.tag === 'option' && !('value' in this.attrs) ? this.textContent : this.attrs.value || '';
  }
  set value(v) { v = String(v); if (this.tag === 'select') this.querySelectorAll('option').forEach(o => { o.picked = o.value === v; }); else if (this.tag === 'option') this.attrs.value = v; else this._value = v; }
  get textContent() { return this.tag === '#text' ? this.data : this.tag === '#comment' ? '' : this.kids.map(k => k.textContent).join(''); }
  set textContent(v) { if (this.tag === '#text') this.data = String(v); else this.replaceChildren(...(String(v) ? [String(v)] : [])); }
  /** 화면에 보이는 글자. 숨긴 곳, 스크립트, 스타일은 뺀다. */
  get seen() { return this.tag === '#text' ? this.data : this.tag === '#comment' || RAW.has(this.tag) || this.hidden || this.style.display === 'none' ? '' : this.kids.map(k => k.seen).join(''); }
  get innerHTML() { return this.kids.map(k => k.outerHTML).join(''); }
  set innerHTML(v) { this.replaceChildren(); parseInto(this, String(v)); }
  get outerHTML() {
    if (this.tag === '#text') return this.parentNode && RAW.has(this.parentNode.tag) ? this.data : enc(this.data);
    if (this.tag === '#comment') return `<!--${this.data}-->`;
    const a = Object.entries(this.attrs).map(([k, v]) => ` ${k}="${enc(v).replace(/"/g, '&quot;')}"`).join('');
    return `<${this.tag}${a}>` + (VOID.has(this.tag) ? '' : this.innerHTML + `</${this.tag}>`);
  }
  put(list, i) { list.forEach((c, n) => { if (!(c instanceof Node)) { const t = new Node('#text', this.doc); t.data = String(c); c = t; } c.remove(); c.parentNode = this; this.kids.splice(i + n, 0, c); }); }
  append(...c) { c.forEach(x => this.put([x], this.kids.length)); }
  prepend(...c) { this.put(c, 0); }
  appendChild(c) { this.append(c); return c; }
  removeChild(c) { c.remove(); return c; }
  replaceChildren(...c) { this.kids.forEach(k => { k.parentNode = null; }); this.kids = []; this.append(...c); }
  before(...c) { const p = this.parentNode; c.forEach(x => { x.remove(); p.put([x], p.kids.indexOf(this)); }); }
  after(...c) { const p = this.parentNode; c.reverse().forEach(x => { x.remove(); p.put([x], p.kids.indexOf(this) + 1); }); }
  remove() { const p = this.parentNode; if (p) { p.kids.splice(p.kids.indexOf(this), 1); this.parentNode = null; } }
  *walk() { for (const k of this.kids) { yield k; yield* k.walk(); } }
  matches(sel) { return sel.split(',').some(s => chain(this, s.trim().split(/\s+/))); }
  closest(sel) { for (let n = this; n; n = n.parentNode) if (n.tag[0] !== '#' && n.matches(sel)) return n; return null; }
  querySelectorAll(sel) { return [...this.walk()].filter(n => n.tag[0] !== '#' && n.matches(sel)); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  addEventListener(t, f) { (this.on[t] = this.on[t] || []).push(f); }
  fire(type, extra) {
    const ev = { type, target: this, preventDefault() {}, clientX: 200, clientY: 50, ...extra };
    for (let n = this; n; n = n.parentNode) { if (n['on' + type]) n['on' + type](ev); (n.on[type] || []).forEach(f => f.call(n, ev)); }
  }
  click() {
    if (this.disabled) return;
    if (this.tag === 'a' && this.download) this.doc.saved.push({ name: this.download, blob: this.doc.blobs[this.href] });
    if (this.type === 'checkbox') { this.checked = !this.checked; this.fire('change'); }
    this.fire('click');
  }
  enter(v) { this.value = v; this.fire('input'); }
  pick(v) { this.value = v; this.fire('change'); }
  focus() {} select() {}
  getBoundingClientRect() { return { left: 0, top: 0, width: this.clientWidth, height: this.clientHeight }; }
}
for (const k of ['id', 'type', 'download', 'href', 'title']) Object.defineProperty(Node.prototype, k, { get() { return this.attrs[k] || ''; }, set(v) { this.attrs[k] = String(v); } });
Object.defineProperty(Node.prototype, 'className', { get() { return this.attrs.class || ''; }, set(v) { this.attrs.class = String(v); } });
for (const k of ['hidden', 'disabled']) Object.defineProperty(Node.prototype, k, { get() { return k in this.attrs; }, set(v) { if (v) this.attrs[k] = ''; else delete this.attrs[k]; } });

function one(n, s) {
  let ok = true;
  const rest = s.replace(/\[([\w-]+)(?:="([^"]*)")?\]/g, (_, k, v) => { if (!(k in n.attrs) || (v !== undefined && n.attrs[k] !== v)) ok = false; return ''; })
    .replace(/#([\w-]+)/g, (_, k) => { if (n.id !== k) ok = false; return ''; }).replace(/\.([\w-]+)/g, (_, k) => { if (!n.classList.has(k)) ok = false; return ''; });
  if (/[^\w*-]/.test(rest)) throw new Error('dom.js가 모르는 선택자: ' + s);
  return ok && (!rest || rest === '*' || rest === n.tag);
}
function chain(n, parts) {
  if (!one(n, parts[parts.length - 1])) return false;
  if (parts.length === 1) return true;
  for (let p = n.parentNode; p; p = p.parentNode) if (chain(p, parts.slice(0, -1))) return true;
  return false;
}
function parseInto(root, html) {
  const re = /<!--([\s\S]*?)-->|<!DOCTYPE[^>]*>|<\/([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)((?:\s+[^\s=>\/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>/gi;
  let at = 0, cur = root, m;
  const add = (tag) => { const n = new Node(tag, root.doc); n.parentNode = cur; cur.kids.push(n); return n; };
  const text = s => { if (s) add('#text').data = dec(s); };
  while ((m = re.exec(html))) {
    text(html.slice(at, m.index)); at = re.lastIndex;
    if (m[1] !== undefined) add('#comment').data = m[1];
    else if (m[2]) { let n = cur; while (n && n !== root && n.tag !== m[2].toLowerCase()) n = n.parentNode; if (!n || n === root) throw new Error('짝이 없는 </' + m[2] + '>'); cur = n.parentNode; }
    else if (m[3]) {
      const n = add(m[3].toLowerCase());
      for (const a of m[4].matchAll(/([^\s=>\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) n.setAttribute(a[1], dec(a[2] ?? a[3] ?? a[4] ?? ''));
      (n.attrs.style || '').split(';').forEach(d => { const i = d.indexOf(':'); if (i > 0) n.style[camel(d.slice(0, i).trim())] = d.slice(i + 1).trim(); });
      if (RAW.has(n.tag)) { const e = html.indexOf('</' + n.tag, at); const t = new Node('#text', root.doc); t.data = html.slice(at, e); t.parentNode = n; n.kids.push(t); at = html.indexOf('>', e) + 1; re.lastIndex = at; }
      else if (!m[5] && !VOID.has(n.tag)) cur = n;
    }
  }
  text(html.slice(at));
  if (cur !== root) throw new Error('닫히지 않은 <' + cur.tag + '>');
}

/** 화면을 연다. storage를 넘기면 새로 고침한 것처럼 임시 저장이 이어진다. */
function open(html, { storage = new Map(), width = 640 } = {}) {
  const doc = new Node('#document', null); doc.doc = doc; doc.saved = []; doc.blobs = {};
  parseInto(doc, html);
  const root = doc.querySelector('html'), title = doc.querySelector('title'), win = {}, copied = [], errors = [];
  let reloads = 0, urls = 0;
  for (const n of doc.walk()) n.clientWidth = width;
  Object.assign(doc, { documentElement: root, head: doc.querySelector('head'), body: doc.querySelector('body'), activeElement: null,
    getElementById: id => { for (const n of doc.walk()) if (n.attrs.id === id) return n; return null; },
    createElement: t => { const n = new Node(t, doc); n.clientWidth = width; return n; }, createElementNS: (_, t) => new Node(t, doc),
    createTextNode: s => { const n = new Node('#text', doc); n.data = String(s); return n; } });
  Object.defineProperty(doc, 'title', { get: () => title.textContent, set: v => { title.textContent = v; } });
  class Url extends URL {}
  Url.createObjectURL = b => { const u = 'blob:' + ++urls; doc.blobs[u] = b; return u; }; Url.revokeObjectURL = () => {};
  const ctx = Object.assign(win, { document: doc, console, URL: Url, innerWidth: width,
    Blob: class { constructor(p) { this.text = p.join(''); } }, ResizeObserver: class { observe() {} },
    navigator: { clipboard: { writeText: async s => { copied.push(s); } } }, location: { pathname: '/x.html', reload: () => { reloads++; } },
    sessionStorage: { getItem: k => storage.has(k) ? storage.get(k) : null, setItem: (k, v) => storage.set(k, String(v)), removeItem: k => storage.delete(k) },
    setTimeout() {}, clearTimeout() {}, print() {}, listeners: {}, addEventListener(t, f) { (win.listeners[t] = win.listeners[t] || []).push(f); } });
  ctx.window = ctx; vm.createContext(ctx);
  for (const s of doc.querySelectorAll('script')) try { vm.runInContext(s.textContent, ctx, { filename: 'page.html' }); } catch (e) { errors.push(e); (win.listeners.error || []).forEach(f => f({ message: e.message })); }
  doc.fire('DOMContentLoaded');
  const $ = id => doc.getElementById(id);
  return { ctx, doc, $, storage, errors, copied, get reloads() { return reloads; }, all: s => doc.querySelectorAll(s), q: s => doc.querySelector(s),
    button: t => doc.querySelectorAll('button').find(b => b.textContent === t || b.getAttribute('aria-label') === t),
    resize: () => (win.listeners.resize || []).forEach(f => f({})),
    /** 본문에 보이는 글자. "내 자료 넣기" 상자는 뺀다. */
    text: () => doc.body.kids.filter(k => !(k.className || '').split(' ').includes('pst')).map(k => k.seen).join(' ').replace(/\s+/g, ' ').trim() };
}
module.exports = { open };
