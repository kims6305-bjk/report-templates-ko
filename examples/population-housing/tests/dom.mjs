// 화면 HTML의 <script>를 그대로 실행하는 최소 DOM. 레이아웃은 흉내 내지 않는다.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const VOID = new Set(['meta', 'input', 'br', 'hr', 'img', 'link', 'wbr', 'line', 'rect', 'path', 'circle', 'polyline']);
const RAW = new Set(['script', 'style', 'textarea', 'title']);
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: '\u00a0' };
const dec = (s) => s.replace(/&(?:(amp|lt|gt|quot|nbsp)|#(\d+));/g, (_, e, n) => (e ? ENT[e] : String.fromCharCode(+n)));
const enc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const encA = (s) => enc(s).replace(/"/g, '&quot;');

class Txt { constructor(t) { this.data = t; this.parentNode = null; } get textContent() { return this.data; } }

class El {
  constructor(doc, tag) {
    Object.assign(this, { ownerDocument: doc, tagName: tag.toUpperCase(), attrs: {}, childNodes: [], parentNode: null, handlers: {}, style: {}, validity: { badInput: false }, clientWidth: doc?.layoutWidth || 0 });
    const el = this;
    this.classList = {
      list: () => (el.attrs.class || '').split(/\s+/).filter(Boolean),
      contains(c) { return this.list().includes(c); },
      add(c) { this.toggle(c, true); }, remove(c) { this.toggle(c, false); },
      toggle(c, on = !this.contains(c)) { const l = this.list().filter((x) => x !== c); if (on) l.push(c); el.attrs.class = l.join(' '); return on; },
    };
    this.dataset = new Proxy({}, {
      get: (_, k) => el.attrs['data-' + String(k).replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())],
      set: (_, k, v) => { el.attrs['data-' + String(k).replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())] = String(v); return true; },
    });
  }
  get id() { return this.attrs.id || ''; } set id(v) { this.attrs.id = v; }
  get className() { return this.attrs.class || ''; } set className(v) { this.attrs.class = v; }
  get name() { return this.attrs.name; }
  get type() { return this.attrs.type || (this.tagName === 'INPUT' ? 'text' : undefined); } set type(v) { this.attrs.type = v; }
  get hidden() { return 'hidden' in this.attrs; } set hidden(v) { if (v) this.attrs.hidden = ''; else delete this.attrs.hidden; }
  get disabled() { return 'disabled' in this.attrs; } set disabled(v) { if (v) this.attrs.disabled = ''; else delete this.attrs.disabled; }
  get children() { return this.childNodes.filter((n) => n instanceof El); }
  get previousElementSibling() { const s = this.parentNode.children; return s[s.indexOf(this) - 1] || null; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  get checked() { return this._checked ?? 'checked' in this.attrs; }
  set checked(v) {
    if (v && this.type === 'radio') this.ownerDocument.querySelectorAll(`input[name="${this.name}"]`).forEach((r) => { r._checked = false; });
    this._checked = !!v;
  }
  get value() {
    if (this.tagName === 'SELECT') {
      const o = this.querySelectorAll('option');
      const s = o.find((x) => x._sel) || o.findLast((x) => 'selected' in x.attrs) || o[0];
      return s ? s.attrs.value ?? s.textContent : '';
    }
    if (this.tagName === 'OPTION') return this.attrs.value ?? this.textContent;
    if (this._value !== undefined) return this._value;
    return this.tagName === 'TEXTAREA' ? this.textContent : this.attrs.value ?? '';
  }
  set value(v) {
    v = String(v);
    if (this.tagName === 'SELECT') this.querySelectorAll('option').forEach((o) => { o._sel = (o.attrs.value ?? o.textContent) === v; });
    else if (this.tagName === 'OPTION') this.attrs.value = v;
    else this._value = v;
  }
  appendChild(n) { n.parentNode = this; this.childNodes.push(n); return n; }
  removeChild(n) { this.childNodes = this.childNodes.filter((x) => x !== n); n.parentNode = null; return n; }
  insertBefore(n, ref) { if (!ref) return this.appendChild(n); n.parentNode = this; this.childNodes.splice(this.childNodes.indexOf(ref), 0, n); return n; }
  append(...ns) { ns.forEach((n) => this.appendChild(typeof n === 'string' ? new Txt(n) : n)); }
  before(n) { this.parentNode.insertBefore(n, this); }
  after(n) { const l = this.parentNode.childNodes; this.parentNode.insertBefore(n, l[l.indexOf(this) + 1]); }
  prepend(n) { this.insertBefore(n, this.childNodes[0]); }
  replaceChildren(...ns) { this.childNodes = []; this.append(...ns); }
  insertAdjacentHTML(pos, h) { if (pos !== 'beforeend') throw new Error('지원하지 않는 위치: ' + pos); parse(this.ownerDocument, String(h), this); }
  get firstChild() { return this.childNodes[0] || null; } get lastChild() { return this.childNodes.at(-1) || null; }
  getBoundingClientRect() { return { left: 0, top: 0, width: this.clientWidth, height: 0 }; } get offsetWidth() { return 0; }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); }
  get textContent() { return this.childNodes.map((n) => n.textContent).join(''); }
  set textContent(t) { this.childNodes = []; if (String(t) !== '') this.appendChild(new Txt(String(t))); }
  get innerHTML() { return this.childNodes.map((n) => (n instanceof Txt ? enc(n.data) : n.outerHTML)).join(''); }
  set innerHTML(h) { this.childNodes = []; parse(this.ownerDocument, String(h), this); }
  get outerHTML() {
    const t = this.tagName.toLowerCase();
    const a = Object.entries(this.attrs).map(([k, v]) => ` ${k}="${encA(v)}"`).join('');
    return `<${t}${a}>` + (VOID.has(t) ? '' : (t === 'script' || t === 'style' ? this.textContent : this.innerHTML) + `</${t}>`);
  }
  *walk() { for (const c of this.children) { yield c; yield* c.walk(); } }
  matches(sel) { return sel.split(',').some((s) => matchChain(this, s.trim().split(/\s+/))); }
  querySelectorAll(sel) { return [...this.walk()].filter((e) => e.matches(sel)); }
  querySelector(sel) { for (const e of this.walk()) if (e.matches(sel)) return e; return null; }
  closest(sel) { let e = this; while (e instanceof El) { if (e.matches(sel)) return e; e = e.parentNode; } return null; }
  addEventListener(t, f) { (this.handlers[t] ||= []).push(f); }
  dispatch(type, extra = {}) {
    const ev = { type, target: this, preventDefault() {}, stopPropagation() {}, ...extra };
    for (let n = this; n; n = n.parentNode) (n.handlers?.[type] || []).slice().forEach((f) => f.call(n, ev));
  }
  focus() { this.ownerDocument.activeElement = this; } blur() {} select() {} setSelectionRange() {}
  click() { this.dispatch('click'); }
}

function matchOne(e, s) {
  const parts = s.match(/^[a-zA-Z][\w-]*|#[\w-]+|\.[\w-]+|\[[^\]]+\]|:[\w-]+/g);
  if (!parts || parts.join('') !== s) throw new Error('지원하지 않는 선택자: ' + s);
  return parts.every((p) => {
    if (p[0] === '#') return e.id === p.slice(1);
    if (p[0] === '.') return e.classList.contains(p.slice(1));
    if (p === ':checked') return e.checked;
    if (p[0] === '[') { const m = /^\[([\w-]+)(?:=["']?([^"'\]]*)["']?)?\]$/.exec(p); return m[2] === undefined ? m[1] in e.attrs : e.attrs[m[1]] === m[2]; }
    return e.tagName === p.toUpperCase();
  });
}
function matchChain(e, chain) {
  if (!matchOne(e, chain.at(-1))) return false;
  const rest = chain.slice(0, -1);
  if (!rest.length) return true;
  for (let p = e.parentNode; p instanceof El; p = p.parentNode) if (matchChain(p, rest)) return true;
  return false;
}
function parse(doc, html, root) {
  let cur = root, i = 0;
  const re = /<!--[\s\S]*?-->|<!doctype[^>]*>|<(\/?)([a-zA-Z][\w-]*)((?:\s+[^\s=>\/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>/gi;
  for (let m; (m = re.exec(html)); ) {
    if (m.index > i) cur.appendChild(new Txt(dec(html.slice(i, m.index))));
    i = re.lastIndex;
    if (!m[2]) continue;
    const tag = m[2].toLowerCase();
    if (m[1]) { for (let p = cur; p && p !== root; p = p.parentNode) if (p.tagName === tag.toUpperCase()) { cur = p.parentNode; break; } continue; }
    const el = new El(doc, tag);
    for (const a of m[3].matchAll(/([^\s=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) el.attrs[a[1]] = dec(a[2] ?? a[3] ?? a[4] ?? '');
    cur.appendChild(el);
    if (RAW.has(tag)) {
      const end = html.toLowerCase().indexOf('</' + tag, i);
      if (end > i) el.appendChild(new Txt(tag === 'textarea' || tag === 'title' ? dec(html.slice(i, end)) : html.slice(i, end)));
      i = re.lastIndex = html.indexOf('>', end) + 1;
    } else if (!VOID.has(tag) && !m[4]) cur = el;
  }
  if (i < html.length) cur.appendChild(new Txt(dec(html.slice(i))));
}

export function parseHtml(html, width = 0) {
  const doc = new El(null, '#document');
  doc.layoutWidth = width; // 모든 상자의 clientWidth. 0이면 화면이 정한 기본 폭을 쓴다
  doc.ownerDocument = doc;
  parse(doc, html, doc);
  doc.getElementById = (id) => { for (const e of doc.walk()) if (e.id === id) return e; return null; };
  doc.createElement = (t) => new El(doc, t);
  doc.createElementNS = (_, t) => new El(doc, t);
  doc.createTextNode = (t) => new Txt(String(t));
  doc.execCommand = () => false;
  doc.activeElement = null;
  doc.head = doc.querySelector('head');
  Object.defineProperty(doc, 'title', { get: () => (doc.querySelector('title')?.textContent || ''), set: (v) => { doc.querySelector('title').textContent = v; } });
  doc.body = doc.querySelector('body');
  doc.documentElement = doc.querySelector('html');
  return doc;
}

const END = '/* DATA 끝 */';
export const curated = (slug) => new URL(`../curated/${slug}.html`, import.meta.url);

/** 화면을 열고 script를 실행한다. editData(DATA)를 주면 사람이 DATA를 고친 것처럼 화면이 읽기 전에 값을 바꾼다.
 *  file에 HTML 글자를 바로 주어도 된다. extra는 창에 더할 것(sessionStorage, location 등).
 *  MUTATE_FROM/TO 환경변수는 tests/mutate.mjs가 쓴다. */
export function open(file, editData, width, extra) {
  let html = String(file).includes('<') ? file : readFileSync(file, 'utf8');
  const { MUTATE_FROM: from, MUTATE_TO: to, MUTATE_SLUG: slug } = process.env;
  if (from && String(file).includes(slug)) {
    if (html.split(from).length !== 2) throw new Error('바꿀 식이 정확히 한 번 나와야 한다: ' + from);
    html = html.replace(from, () => to);
  }
  if (editData) {
    if (html.split(END).length !== 2) throw new Error('DATA 끝 표시가 정확히 한 번 있어야 한다');
    html = html.replace(END, () => END + ' globalThis.__editData(DATA);');
  }
  const document = parseHtml(html, width);
  const blobs = [];
  const noNet = () => { throw new Error('네트워크 호출'); };
  const win = {
    document, console, Intl, navigator: {}, innerWidth: 390, isSecureContext: false, handlers: {},
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    addEventListener() {}, confirm: () => true, print() {}, setTimeout: () => 0, clearTimeout() {},
    fetch: noNet, XMLHttpRequest: noNet, WebSocket: noNet,
    Blob: class { constructor(p) { this.text = p.join(''); } },
    URL: { createObjectURL(b) { blobs.push(b.text); return 'blob:x'; }, revokeObjectURL() {} },
    localStorage: { m: {}, getItem(k) { return this.m[k] ?? null; }, setItem(k, v) { this.m[k] = v; } },
  };
  Object.assign(win, extra);
  win.window = win;
  win.__editData = editData;
  const ctx = vm.createContext(win);
  for (const s of document.querySelectorAll('script')) vm.runInContext(s.textContent, ctx);
  const $ = (id) => { const e = document.getElementById(id); if (!e) throw new Error('없는 id: ' + id); return e; };
  return {
    win, document, $, blobs,
    get: (expr) => vm.runInContext(expr, ctx),          // 화면 전역의 실제 함수
    text: (id) => $(id).textContent.replace(/\s+/g, ' ').trim(),
    set(id, v) { const e = $(id); e.value = v; e.dispatch('input'); e.dispatch('change'); },
    check(id, on = true) { const e = $(id); e.checked = on; e.dispatch('input'); e.dispatch('change'); },
    click: (id) => $(id).click(),
  };
}

/** SVG 글자의 대략적인 상자. 한글은 글자 크기만큼, 나머지는 0.62배로 어림한다(실제 글꼴 폭이 아니다) */
export function textBox(t) {
  const size = parseFloat(t.getAttribute('font-size') || (/\bt14\b/.test(t.className) ? 14 : 12));
  const w = [...t.textContent].reduce((s, c) => s + (c.charCodeAt(0) >= 0x1100 && !'−–—▲▼'.includes(c) ? 1 : 0.62), 0) * size;
  const x = parseFloat(t.getAttribute('x')), y = parseFloat(t.getAttribute('y')), a = t.getAttribute('text-anchor');
  const l = a === 'middle' ? x - w / 2 : a === 'end' ? x - w : x;
  return { s: t.textContent, l, r: l + w, t: y - size * 0.8, b: y + size * 0.2 };
}
export const hit = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
/** 좌표가 px인 SVG마다 [폭, 글자 상자들] */
export const svgTexts = (p) => p.document.querySelectorAll('svg').filter((s) => s.getAttribute('viewBox') && !s.closest('button'))
  .map((s) => ({ W: +s.getAttribute('viewBox').split(' ')[2], id: s.id || s.parentNode.id, boxes: s.querySelectorAll('text').filter((t) => !/%/.test(t.getAttribute('x'))).map(textBox) }));
