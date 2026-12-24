// curated HTML의 <script>를 그대로 실행하기 위한 작은 DOM. 화면 배치는 흉내 내지 않는다.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const CURATED = process.env.CURATED_DIR || path.join(ROOT, 'curated');

const VOID = new Set(['area', 'base', 'br', 'col', 'hr', 'img', 'input', 'link', 'meta', 'source', 'wbr']);
const RAW = new Set(['script', 'style', 'textarea', 'title']);
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: '\u00a0' };
const decode = s => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) =>
  e[0] === '#' ? String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m);
const encode = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const camel = s => s.replace(/-(\w)/g, (_, c) => c.toUpperCase());
const kebab = s => s.replace(/[A-Z]/g, c => '-' + c.toLowerCase());

class Text {
  constructor(t) { this.data = t; this.parentNode = null; }
  get textContent() { return this.data; }
}

class El {
  constructor(tag, doc, ns = 'http://www.w3.org/1999/xhtml') {
    this.localName = tag; this.ownerDocument = doc; this.namespaceURI = ns;
    this.attrs = new Map(); this.childNodes = []; this.parentNode = null; this.listeners = {};
    this.style = {}; this.clientWidth = 800;
    this.dataset = new Proxy({}, {
      get: (_, k) => typeof k === 'string' ? this.attrs.get('data-' + kebab(k)) : undefined,
      set: (_, k, v) => { this.setAttribute('data-' + kebab(k), v); return true; },
    });
    const list = () => (this.getAttribute('class') || '').split(/\s+/).filter(Boolean);
    this.classList = {
      contains: c => list().includes(c),
      add: c => { if (!list().includes(c)) this.className = [...list(), c].join(' '); },
      remove: c => { this.className = list().filter(x => x !== c).join(' '); },
      toggle: (c, on = !list().includes(c)) => { this.classList[on ? 'add' : 'remove'](c); return on; },
    };
  }
  get tagName() { return this.localName.toUpperCase(); }
  getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
  setAttribute(k, v) { this.attrs.set(k, String(v)); }
  removeAttribute(k) { this.attrs.delete(k); }
  hasAttribute(k) { return this.attrs.has(k); }
  get children() { return this.childNodes.filter(n => n instanceof El); }
  get firstChild() { return this.childNodes[0] ?? null; }
  get lastChild() { return this.childNodes.at(-1) ?? null; }
  appendChild(n) { n.parentNode?.removeChild(n); n.parentNode = this; this.childNodes.push(n); return n; }
  removeChild(n) { this.childNodes = this.childNodes.filter(x => x !== n); n.parentNode = null; return n; }
  remove() { this.parentNode?.removeChild(this); }
  get textContent() { return this.childNodes.map(n => n.textContent).join(''); }
  set textContent(t) { this.childNodes = []; if (String(t) !== '') this.appendChild(new Text(String(t))); }
  get innerHTML() { return this.childNodes.map(n => n instanceof Text ? encode(n.data) : n.outerHTML).join(''); }
  set innerHTML(h) { this.childNodes = []; build(String(h), this, this.ownerDocument); }
  get outerHTML() {
    const a = [...this.attrs].map(([k, v]) => ` ${k}="${v.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`).join('');
    return `<${this.localName}${a}>${VOID.has(this.localName) ? '' : this.innerHTML + `</${this.localName}>`}`;
  }
  get className() { return this.getAttribute('class') || ''; }
  set className(v) { this.setAttribute('class', v); }
  get value() {
    if (this._value !== undefined) return this._value;
    if (this.localName === 'textarea') return this.textContent;
    if (this.localName === 'option') return this.getAttribute('value') ?? this.textContent;
    if (this.localName === 'select') {
      const o = this.querySelectorAll('option');
      return (o.find(x => x.hasAttribute('selected')) ?? o[0])?.value ?? '';
    }
    return this.getAttribute('value') ?? '';
  }
  set value(v) { this._value = String(v); }
  get checked() { return this._checked ?? this.hasAttribute('checked'); }
  set checked(v) { this._checked = !!v; }
  addEventListener(t, f) { (this.listeners[t] ??= []).push(f); }
  closest(s) { for (let e = this; e instanceof El; e = e.parentNode) if (e.matches(s)) return e; return null; }
  matches(s) { return s.split(',').some(p => match(this, p.trim().split(/\s+/))); }
  querySelectorAll(s) {
    const out = [];
    const walk = n => n.children.forEach(c => { if (c.matches(s)) out.push(c); walk(c); });
    walk(this);
    return out;
  }
  querySelector(s) { return this.querySelectorAll(s)[0] ?? null; }
  get tHead() { return this.querySelector('thead'); }
  get tBodies() { return this.querySelectorAll('tbody'); }
  get labels() { return this.id ? this.ownerDocument.querySelectorAll(`label[for="${this.id}"]`) : []; }
  focus() { this.ownerDocument.activeElement = this; }
  select() {} blur() {} scrollIntoView() {}
  click() { fire(this, 'click'); }
}
for (const k of ['id', 'type', 'title', 'href', 'download']) Object.defineProperty(El.prototype, k, {
  get() { return this.getAttribute(k) ?? ''; }, set(v) { this.setAttribute(k, v); },
});
for (const k of ['hidden', 'disabled', 'open']) Object.defineProperty(El.prototype, k, {
  get() { return this.hasAttribute(k); }, set(v) { v ? this.setAttribute(k, '') : this.removeAttribute(k); },
});

function match(el, parts) {
  if (!simple(el, parts.at(-1))) return false;
  const rest = parts.slice(0, -1);
  if (!rest.length) return true;
  for (let p = el.parentNode; p instanceof El; p = p.parentNode) if (match(p, rest)) return true;
  return false;
}
function simple(el, sel) {
  const re = /^([\w-]+|\*)|#([\w-]+)|\.([\w-]+)|\[([\w-]+)(?:="?([^"\]]*)"?)?\]/g;
  let m, used = 0;
  while ((m = re.exec(sel))) {
    used += m[0].length;
    if (m[1] && m[1] !== '*' && el.localName !== m[1]) return false;
    if (m[2] && el.getAttribute('id') !== m[2]) return false;
    if (m[3] && !el.classList.contains(m[3])) return false;
    if (m[4] && (m[5] === undefined ? !el.hasAttribute(m[4]) : el.getAttribute(m[4]) !== m[5])) return false;
  }
  if (used !== sel.length) throw new Error('지원하지 않는 선택자: ' + sel);
  return true;
}
function build(html, root, doc) {
  let cur = root, i = 0;
  const text = t => { if (t) cur.appendChild(new Text(decode(t))); };
  while (i < html.length) {
    const lt = html.indexOf('<', i);
    if (lt < 0) { text(html.slice(i)); break; }
    text(html.slice(i, lt));
    if (html.startsWith('<!--', lt)) { i = html.indexOf('-->', lt) + 3; continue; }
    const m = /^<(\/?)([a-zA-Z!][\w-]*)((?:\s+[^\s=>\/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>/.exec(html.slice(lt));
    if (!m) { text('<'); i = lt + 1; continue; }
    i = lt + m[0].length;
    const tag = m[2].toLowerCase();
    if (tag[0] === '!') continue;
    if (m[1]) {
      for (let e = cur; e !== root.parentNode && e; e = e.parentNode) if (e.localName === tag && e !== root) { cur = e.parentNode; break; }
      continue;
    }
    // 닫는 태그를 생략한 행·칸은 쓰지 않는 화면들이라 별도로 처리하지 않는다
    const el = new El(tag, doc, tag === 'svg' || cur.namespaceURI?.includes('svg') ? 'http://www.w3.org/2000/svg' : undefined);
    for (const a of m[3].matchAll(/([^\s=>\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) el.setAttribute(a[1], decode(a[2] ?? a[3] ?? a[4] ?? ''));
    cur.appendChild(el);
    if (RAW.has(tag)) {
      const end = html.toLowerCase().indexOf('</' + tag, i);
      const raw = html.slice(i, end);
      if (raw) el.appendChild(new Text(tag === 'script' || tag === 'style' ? raw : decode(raw)));
      i = html.indexOf('>', end) + 1;
    } else if (!VOID.has(tag) && !m[4]) cur = el;
  }
}

export function fire(el, type, extra = {}) {
  const ev = { type, target: el, key: undefined, isComposing: false, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...extra };
  for (let n = el; n; n = n.parentNode ?? (n === el.ownerDocument ? null : n.ownerDocument)) {
    ev.currentTarget = n;
    n['on' + type]?.call(n, ev);
    for (const f of n.listeners?.[type] ?? []) f.call(n, ev);
    if (type === 'focus' || type === 'blur') break;
    if (n === el.ownerDocument) break;
  }
  return ev;
}

export function load(slug, { today = '2027-01-06', dir = CURATED, file } = {}) {
  const html = fs.readFileSync(file || path.join(dir, slug + '.html'), 'utf8');
  const doc = new El('#document', null);
  doc.ownerDocument = doc;
  build(html, doc, doc);
  doc.getElementById = id => doc.querySelector(`[id="${id}"]`);
  doc.createElement = t => new El(t, doc);
  doc.createElementNS = (ns, t) => new El(t, doc, ns);
  doc.createTextNode = t => new Text(String(t));
  doc.execCommand = () => false;
  doc.body = doc.querySelector('body');
  const files = [], store = new Map(), clip = [];
  const win = {
    document: doc, console, Intl, __TODAY__: today,
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    navigator: { clipboard: { writeText: t => { clip.push(t); return Promise.resolve(); } } },
    Blob: class { constructor(p) { this.text = p.join(''); this.size = this.text.length; } },
    URL: { createObjectURL: b => { files.push(b.text); return 'blob:x'; }, revokeObjectURL() {} },
    setTimeout: () => 0, clearTimeout() {}, addEventListener() {}, print() {},
  };
  win.window = win;
  const ctx = vm.createContext(win);
  for (const s of doc.querySelectorAll('script')) vm.runInContext(s.textContent, ctx, { filename: slug + '.html' });
  const $ = id => { const e = doc.getElementById(id); if (!e) throw new Error('없는 id: ' + id); return e; };
  return {
    html, doc, win, files, clip, $,
    text: id => $(id).textContent.replace(/\s+/g, ' ').trim(),
    q: s => doc.querySelector(s), qa: s => doc.querySelectorAll(s),
    // 사용자가 칸을 고치고 떠나는 순서
    type(el, v, { leave = true } = {}) {
      el = typeof el === 'string' ? $(el) : el;
      fire(el, 'focus'); fire(el, 'focusin');
      el.value = v; fire(el, 'input');
      if (leave) { fire(el, 'change'); fire(el, 'blur'); fire(el, 'focusout'); }
    },
    check(el, on) { el.checked = on; fire(el, 'change'); },
    click(el) { fire(typeof el === 'string' ? $(el) : el, 'click'); },
  };
}

export const plain = x => JSON.parse(JSON.stringify(x));
export const csvRows = t => t.replace(/^\uFEFF/, '').trimEnd().split('\r\n').map(l => l.split(','));
