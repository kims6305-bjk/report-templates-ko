'use strict';
// 브라우저 없이 curated HTML의 <script>를 그대로 실행하기 위한 작은 DOM.
// 계산은 하나도 들어 있지 않다. 화면 파일이 실제로 가진 함수와 이벤트만 돌린다.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const VOID = new Set(['meta', 'link', 'br', 'hr', 'input', 'img', 'col', 'path', 'rect', 'line', 'circle']);
const RAW = new Set(['script', 'style', 'textarea', 'title']);
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: '\u00a0', times: '×' };
const decode = (s) => s.replace(/&(#\d+|\w+);/g, (m, k) => (k[0] === '#' ? String.fromCodePoint(+k.slice(1)) : ENT[k] ?? m));
const camel = (s) => s.replace(/-(\w)/g, (_, c) => c.toUpperCase());

class Text {
  constructor(t) { this.data = t; this.parentNode = null; }
  get textContent() { return this.data; }
}

class El {
  constructor(tag, doc) {
    this.localName = tag.toLowerCase();
    this.tagName = tag.toUpperCase();
    this.doc = doc;
    this.childNodes = [];
    this.attrs = {};
    this.parentNode = null;
    this.listeners = {};
    this.style = {};
    this.selectionStart = 0;
    this.clientWidth = 800;
    const self = this;
    const names = () => (self.attrs.class || '').split(/\s+/).filter(Boolean);
    this.classList = {
      contains: (c) => names().includes(c),
      add: (...c) => { self.attrs.class = [...new Set([...names(), ...c])].join(' '); },
      remove: (...c) => { self.attrs.class = names().filter((x) => !c.includes(x)).join(' '); },
      toggle(c, on) { const want = on === undefined ? !this.contains(c) : !!on; if (want) this.add(c); else this.remove(c); return want; },
    };
    this.dataset = new Proxy({}, {
      get: (_, k) => { const n = Object.keys(self.attrs).find((a) => a.startsWith('data-') && camel(a.slice(5)) === k); return n && self.attrs[n]; },
      set: (_, k, v) => { self.attrs['data-' + k] = String(v); return true; },
    });
  }
  get children() { return this.childNodes.filter((n) => n instanceof El); }
  get lastElementChild() { return this.children.at(-1) || null; }
  get id() { return this.attrs.id || ''; }
  set id(v) { this.attrs.id = v; }
  get className() { return this.attrs.class || ''; }
  set className(v) { this.attrs.class = v; }
  get type() { return this.attrs.type || (this.localName === 'input' ? 'text' : ''); }
  set type(v) { this.attrs.type = v; }
  get hidden() { return 'hidden' in this.attrs; }
  set hidden(v) { if (v) this.attrs.hidden = ''; else delete this.attrs.hidden; }
  get disabled() { return 'disabled' in this.attrs; }
  set disabled(v) { if (v) this.attrs.disabled = ''; else delete this.attrs.disabled; }
  get checked() { return this._checked ?? 'checked' in this.attrs; }
  set checked(v) {
    if (v && this.type === 'radio') this.doc.querySelectorAll('input').forEach((x) => { if (x.attrs.name === this.attrs.name) x._checked = false; });
    this._checked = !!v;
  }
  get value() {
    if (this._value !== undefined) return this._value;
    if (this.localName === 'select') { const o = this.querySelectorAll('option'); return (o.find((x) => 'selected' in x.attrs) || o[0])?.value ?? ''; }
    if (this.localName === 'option') return this.attrs.value ?? this.textContent;
    if (this.localName === 'textarea') return this.textContent;
    return this.attrs.value ?? '';
  }
  set value(v) { this._value = String(v); }
  get validity() { return { badInput: !!this.badInput }; }
  getAttribute(k) { return this.attrs[k] ?? null; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  removeAttribute(k) { delete this.attrs[k]; }
  appendChild(n) { n.parentNode = this; this.childNodes.push(n); return n; }
  removeChild(n) { this.childNodes = this.childNodes.filter((x) => x !== n); n.parentNode = null; return n; }
  remove() { this.parentNode?.removeChild(this); }
  get textContent() { return this.childNodes.map((n) => n.textContent).join(''); }
  set textContent(v) { this.childNodes = []; if (v !== '') this.appendChild(new Text(String(v))); }
  get innerHTML() { return this._html ?? ''; }
  set innerHTML(v) { this._html = String(v); this.childNodes = []; parse(this._html, this, this.doc); }
  get tBodies() { return this.children.filter((c) => c.localName === 'tbody'); }
  get rows() { return this.querySelectorAll('tr'); }
  querySelectorAll(sel) { return walk(this).filter((e) => sel.split(',').some((s) => matches(e, s.trim(), this))); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  closest(sel) { let e = this; while (e instanceof El && !matches(e, sel)) e = e.parentNode; return e instanceof El ? e : null; }
  addEventListener(t, f) { (this.listeners[t] ||= []).push(f); }
  setSelectionRange() {}
  select() {}
  focus() { this.doc.activeElement = this; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 800, height: 300 }; }
  click() { this.fire('click'); }
  /** 이벤트를 위로 올려 보낸다. 핸들러의 반환값(Promise 포함)을 모아 준다. */
  fire(type, init = {}) {
    const ev = { type, target: this, key: '', isComposing: false, preventDefault() {}, ...init };
    const out = [];
    for (let n = this; n; n = n.parentNode) {
      if (type === 'click' && this.disabled) break;
      if (typeof n['on' + type] === 'function') out.push(n['on' + type](ev));
      (n.listeners?.[type] || []).forEach((f) => out.push(f.call(n, ev)));
    }
    return Promise.all(out);
  }
}

function walk(root) { return root.children.flatMap((c) => [c, ...walk(c)]); }

function simple(e, s) {
  const re = /^([\w*-]+)|#([\w-]+)|\.([\w-]+)|\[([\w-]+)(?:="?([^"\]]*)"?)?\]|:(checked)/g;
  let m; let used = 0;
  while ((m = re.exec(s))) {
    used += m[0].length;
    if (m[1] && m[1] !== '*' && e.localName !== m[1]) return false;
    if (m[2] && e.id !== m[2]) return false;
    if (m[3] && !e.classList.contains(m[3])) return false;
    if (m[4] && !(m[4] in e.attrs)) return false;
    if (m[4] && m[5] !== undefined && e.attrs[m[4]] !== m[5]) return false;
    if (m[6] && !e.checked) return false;
  }
  if (used !== s.length) throw new Error('mini-dom이 모르는 선택자: ' + s);
  return true;
}
function matches(e, sel) {
  const parts = sel.split(/\s+(?![^[]*\])/);
  if (!simple(e, parts.pop())) return false;
  let n = e.parentNode;
  while (parts.length) {
    while (n instanceof El && !simple(n, parts.at(-1))) n = n.parentNode;
    if (!(n instanceof El)) return false;
    parts.pop(); n = n.parentNode;
  }
  return true;
}

function parse(html, root, doc) {
  const re = /<!--[\s\S]*?-->|<!doctype[^>]*>|<\/([\w-]+)\s*>|<([\w-]+)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>/gi;
  let cur = root; let pos = 0; let m;
  const text = (t) => { if (t) cur.appendChild(new Text(decode(t))); };
  while ((m = re.exec(html))) {
    text(html.slice(pos, m.index)); pos = re.lastIndex;
    if (m[1]) {
      let n = cur; const t = m[1].toLowerCase();
      while (n !== root && n.localName !== t) n = n.parentNode;
      if (n !== root) cur = n.parentNode;
    } else if (m[2]) {
      const e = new El(m[2], doc);
      for (const a of m[3].matchAll(/([^\s=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|(\S+)))?/g)) e.attrs[a[1].toLowerCase()] = decode(a[2] ?? a[3] ?? a[4] ?? '');
      // 닫는 태그를 생략한 <option>, <li> 같은 형제를 바로잡는다
      if (e.localName === 'option' && cur.localName === 'option') cur = cur.parentNode;
      cur.appendChild(e);
      if (RAW.has(e.localName) && !m[4]) {
        const end = html.toLowerCase().indexOf('</' + e.localName, pos);
        const body = html.slice(pos, end);
        e.childNodes = [new Text(/script|style/.test(e.localName) ? body : decode(body))];
        re.lastIndex = pos = html.indexOf('>', end) + 1;
      } else if (!m[4] && !VOID.has(e.localName)) cur = e;
    }
  }
  text(html.slice(pos));
}

const ROOT = path.join(__dirname, '..');

/** 화면을 열고 스크립트를 실행한다. mutate를 주면 메모리 안에서만 HTML을 바꾼다. */
function openFile(file, { mutate } = {}) {
  let html = fs.readFileSync(path.join(ROOT, file), 'utf8');
  if (mutate) html = mutate(html);
  const doc = new El('#document');
  doc.doc = doc;
  parse(html, doc, doc);
  doc.getElementById = (id) => walk(doc).find((e) => e.id === id) || null;
  doc.createElement = (t) => new El(t, doc);
  doc.createElementNS = (_, t) => new El(t, doc);
  doc.createTextNode = (t) => new Text(String(t));
  doc.execCommand = () => false;
  doc.body = doc.querySelector('body');
  doc.activeElement = doc.body;
  const clipboard = { text: null, writeText: async (t) => { clipboard.text = t; } };
  const blobs = [];
  const win = {
    document: doc, console, navigator: { clipboard }, isSecureContext: true,
    setTimeout: () => 0, clearTimeout() {}, addEventListener() {}, print() {},
    ResizeObserver: class { observe() {} },
    Blob: class { constructor(p) { this.text = p.join(''); blobs.push(this.text); } },
    URL: { createObjectURL: () => 'blob:', revokeObjectURL() {} },
  };
  win.window = win;
  vm.createContext(win);
  doc.querySelectorAll('script').forEach((s) => vm.runInContext(s.textContent, win, { filename: file }));

  const $ = (sel) => { const e = /^[\w-]+$/.test(sel) ? doc.getElementById(sel) : doc.querySelector(sel); if (!e) throw new Error('요소 없음: ' + sel); return e; };
  const type = (sel, v) => { const e = typeof sel === 'string' ? $(sel) : sel; e.value = v; e.fire('input'); e.fire('change'); return e; };
  const pick = (sel) => { const e = $(sel); e.checked = true; e.fire('input'); e.fire('change'); };
  const text = (sel) => $(sel).textContent;
  /** 표의 각 행을 글자 배열로 */
  const cells = (sel) => $(sel).querySelectorAll('tr').map((r) => r.children.map((c) => c.textContent.trim()));
  return { html, doc, win, $, type, pick, text, cells, clipboard, blobs };
}
const open = (slug, opt) => openFile(`curated/${slug}.html`, opt);

module.exports = { open, openFile, ROOT };
