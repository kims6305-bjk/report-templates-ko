// dist HTML을 실제로 실행해 보기 위한 최소 가짜 DOM. 배치·색은 확인하지 못한다.
import vm from 'node:vm';

const between = (s, a, b) => { const i = s.indexOf(a); if (i < 0) throw new Error('없음: ' + a); const j = s.indexOf(b, i + a.length); return s.slice(i + a.length, j); };

export function open(page, { width = 900, confirm = true } = {}) {
  const els = {};
  const make = (id, text = '') => {
    const on = {};
    const attrs = {};
    let inner = text;
    return {
      id, value: '', hidden: false, clientWidth: width, files: [], selected: false,
      get innerHTML() { return inner; }, set innerHTML(v) { inner = String(v); },
      get textContent() { return inner; }, set textContent(v) { inner = String(v); },
      setAttribute: (k, v) => { attrs[k] = v; }, getAttribute: (k) => attrs[k],
      addEventListener: (t, f) => { (on[t] ||= []).push(f); },
      fire: async (t, e = {}) => { if (!on[t]) throw new Error(`${id}: ${t} 처리기 없음`); for (const f of on[t]) await f({ preventDefault() {}, ...e }); },
      select() { this.selected = true; }, focus() { this.focused = true; }, remove() {}, click() {},
    };
  };
  // 실제 HTML 파서처럼 첫 </script>에서 끝난다
  const js = between(page, '<script id="app-script">', '</script>');
  const shell = between(page, '<div id="app">', '</div>\n<script type="application/json"');
  for (const m of shell.matchAll(/ id="([^"]+)"/g)) els[m[1]] = make(m[1]);
  els.app = make('app', shell);
  els['app-style'] = make('app-style', between(page, '<style id="app-style">', '</style>'));
  els['app-script'] = make('app-script', js);
  els['app-state'] = make('app-state', between(page, '<script type="application/json" id="app-state">', '</script>'));
  const meta = make('csp');
  meta.setAttribute('content', between(page, 'http-equiv="Content-Security-Policy" content="', '"'));

  const downloads = [];
  let blob;
  const win = {};
  const ctx = {
    document: {
      title: '', getElementById: (id) => els[id] || null, querySelector: () => meta,
      createElement: () => ({ click() { downloads.push({ name: this.download, text: blob.text }); }, remove() {} }),
      body: { appendChild() {} },
    },
    URL: { createObjectURL: (b) => { blob = b; return 'blob:x'; }, revokeObjectURL() {} },
    Blob: class { constructor(p) { this.text = p.join(''); } },
    setTimeout: () => 0, clearTimeout() {}, confirm: () => confirm, print() {}, TextDecoder,
    addEventListener: (t, f) => { win[t] = f; },
    navigator: { clipboard: { writeText: async (s) => { win.clip = s; } } },
  };
  vm.runInNewContext(js, ctx);
  return { els, downloads, win, document: ctx.document };
}
