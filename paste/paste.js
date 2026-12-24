/* 통계 화면 공용 "내 자료 넣기". 화면의 PASTE = { tables, write, read }와 함께 돈다. 만드는 법은 paste/README.md */
(function (DATA, PASTE, MINE) {
  'use strict';
  /*CORE*/
  const LIMIT_ROWS = 5000, LIMIT_COLS = 200;
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const label = (s) => toAscii(String(s == null ? '' : s)).replace(/\s+/g, '').toLowerCase();
  const short = (s) => { const a = [...String(s).replace(/\s+/g, ' ').trim()]; return a.length > 24 ? a.slice(0, 23).join('') + '…' : a.join(''); };
  const two = (n) => String(n).padStart(2, '0');
  const PERIOD = {
    year: { hint: '2026처럼 적어 주세요', gap: '해', parse(s) { const m = /^(\d{4})년?$/.exec(s); return m && { n: +m[1], v: +m[1] }; } },
    quarter: { hint: '2026-Q1처럼 적어 주세요', gap: '분기', parse(s) {
      const m = /^(\d{4})[-./년]?(?:Q([1-4])|([1-4])Q|([1-4])분기|([1-4])\/4)$/i.exec(s), k = /^(?:([1-4])Q|Q([1-4]))[-'/]?(\d{4}|\d{2})$/i.exec(s);
      const y = m ? +m[1] : k ? +(k[3].length === 2 ? '20' + k[3] : k[3]) : 0, q = m ? +(m[2] || m[3] || m[4] || m[5]) : k ? +(k[1] || k[2]) : 0;
      return y ? { n: y * 4 + q, v: `${y}-Q${q}` } : null; } },
    month: { hint: '2026년 1월처럼 적어 주세요', gap: '달', parse(s) {
      const e = /^([a-z]{3})-?(\d{2}|\d{4})$/i.exec(s), k = e ? 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(e[1].toLowerCase()) : -1;
      if (k >= 0 && k % 3 === 0) s = `${e[2].length === 2 ? '20' + e[2] : e[2]}-${k / 3 + 1}`; // 엑셀은 2026-01을 날짜로 보고 Jan-26으로 바꾼다
      const m = /^(\d{4})(?:[-./]|년)?(\d{1,2})월?\.?$/.exec(s) || /^(\d{4})[-./](\d{1,2})[-./]0?1$/.exec(s);
      return m && +m[2] >= 1 && +m[2] <= 12 ? { n: +m[1] * 12 + +m[2], v: `${m[1]}-${two(m[2])}` } : null; } },
    date: { hint: '2026-01-31처럼 적어 주세요', gap: '날', parse(s) {
      const m = /^(\d{4})[-./년]?(\d{1,2})[-./월]?(\d{1,2})[일.]?$/.exec(s); if (!m) return null;
      const t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
      return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? { n: t / 864e5, v: `${m[1]}-${two(m[2])}-${two(m[3])}` } : null; } },
  };

  /** 붙여넣은 글자 → { heads, rows }. 열 순서는 상관없고 이름으로 찾는다. */
  function readTable(def, text, errs) {
    const at = (row, col, name, msg, v) => errs.push(`${def.name} ${row}행 ${col}열${name ? `(${short(name)})` : ''}${v == null || v === '' ? '' : ` “${short(v)}”`}: ${msg}`);
    const src = normalizeText(text), { rows: recs, errors } = splitRecords(src, detectDelim(src));
    if (errors.length) { errors.forEach((e) => at(e.row, e.col, '', e.message)); return null; }
    const all = recs.map((c, i) => ({ no: i + 1, c })).filter((r) => r.c.some((x) => x.trim() !== ''));
    if (all.length < 2) { errs.push(`${def.name}: 첫 줄 머리글과 그 아래 자료를 함께 복사해 붙여넣으세요`); return null; }
    if (all.length - 1 > LIMIT_ROWS) { errs.push(`${def.name}: 자료가 ${LIMIT_ROWS}행을 넘습니다`); return null; }
    const head = all[0], width = Math.max(...all.map((r) => r.c.length));
    if (width > LIMIT_COLS) { errs.push(`${def.name}: 열이 ${LIMIT_COLS}개를 넘습니다`); return null; }
    const cols = new Map(), n0 = errs.length;
    for (let i = 0; i < width; i++) {
      const name = (head.c[i] || '').replace(/\s+/g, ' ').trim(), used = all.slice(1).find((r) => (r.c[i] || '').trim() !== '');
      if (!name) { if (used) at(used.no, i + 1, '', '이 열에 머리글이 없습니다. 1,000처럼 쉼표가 든 숫자를 쉼표로 나눈 자료에 쓰면 이렇게 됩니다', used.c[i]); continue; }
      if (cols.has(label(name))) at(head.no, i + 1, name, '같은 이름의 열이 두 개입니다'); else cols.set(label(name), { i, name });
    }
    for (const h of def.head) if (!cols.has(label(h))) errs.push(`${def.name}: “${h}” 열이 없습니다. 첫 줄 머리글을 양식과 같게 적어 주세요`);
    const known = new Set(def.head.map(label)), extra = [...cols].filter(([k]) => !known.has(k)).map(([, c]) => c);
    if (!def.more && extra.length) errs.push(`${def.name}: 양식에 없는 열입니다: ${extra.map((c) => short(c.name)).join(', ')}`);
    if (def.more && !extra.length) errs.push(`${def.name}: ${def.more} 열이 하나도 없습니다`);
    if (errs.length > n0) return null;
    const rows = all.slice(1).map((r) => {
      const get = (name) => { const c = cols.get(label(name)); return { raw: c ? r.c[c.i] || '' : '', at: (msg, v) => at(r.no, c ? c.i + 1 : 0, name, msg, v) }; };
      return { get, no: r.no };
    });
    /* more: 양식에 정해 두지 않은 열(품목, 연도처럼 늘고 주는 것). 머리글 칸도 값처럼 읽을 수 있다. */
    const more = extra.map((c) => ({ name: c.name, head: { raw: c.name, at: (msg, v) => at(head.no, c.i + 1, c.name, msg, v) } }));
    return { rows, more, fail: (msg) => errs.push(`${def.name}: ${msg}`) };
  }

  /** 칸 읽기. 틀린 칸은 0으로 바꾸지 않고 오류로 모은다. */
  const H = {
    /** o: { min, max, int, blank(빈칸이면 null) } */
    num(cell, o) {
      o = o || {};
      const p = parseNumber(cell.raw);
      const bad = (m) => { cell.at(m, cell.raw); return NaN; };
      if (p.kind === 'blank') return o.blank ? null : bad('빈칸입니다. 0이면 0을 적어 주세요');
      if (p.kind === 'bad') return bad(p.hint);
      if (p.dash) return bad('“-”로는 0인지 자료가 없는 것인지 알 수 없습니다. 0이면 0을 적어 주세요');
      if (o.int && !Number.isInteger(p.value)) return bad('정수로 적어 주세요');
      if (o.min != null && p.value < o.min) return bad(`${o.min} 이상이어야 합니다`);
      if (o.max != null && p.value > o.max) return bad(`${o.max} 이하여야 합니다`);
      return p.value;
    },
    /** 이름과 문구. 화면 코드가 깨지지 않게 꺾쇠와 따옴표를 비슷한 글자로 바꾼다. o: { blank, oneOf:[...] } */
    text(cell, o) {
      o = o || {};
      const s = cell.raw.replace(/\s+/g, ' ').trim().replace(/[<>"'`]/g, (c) => ({ '<': '＜', '>': '＞', '"': '”', "'": '’', '`': '’' })[c]);
      if (!s && !o.blank) { cell.at('빈칸입니다'); return ''; }
      if (s.length > 200) cell.at('200자를 넘습니다', s);
      if (/^(__proto__|constructor|prototype)$/.test(s)) cell.at('쓸 수 없는 이름입니다', s);
      if (s && o.oneOf && !o.oneOf.includes(s)) cell.at(`${o.oneOf.slice(0, 12).join(', ')} 중 하나여야 합니다`, s);
      return s;
    },
    /** kind: year | quarter | month | date → 2026 | '2026-Q1' | '2026-01' | '2026-01-31' */
    period(kind, cell) {
      const p = PERIOD[kind].parse(toAscii(cell.raw).replace(/\s+/g, ''));
      if (!p) { cell.at(PERIOD[kind].hint, cell.raw); return kind === 'year' ? NaN : ''; }
      return p.v;
    },
    /** 기간 여러 개. 오래된 것부터, 빠짐없이. gaps가 true면 빠진 기간을 허용한다. */
    periods(kind, cells, gaps) {
      let prev = null;
      return cells.map((c) => {
        const p = PERIOD[kind].parse(toAscii(c.raw).replace(/\s+/g, ''));
        if (!p) { c.at(PERIOD[kind].hint, c.raw); return ''; }
        if (prev !== null && p.n <= prev) c.at('오래된 것부터 차례로, 겹치지 않게 적어 주세요', c.raw);
        else if (prev !== null && !gaps && p.n !== prev + 1) c.at(`앞줄과 이 줄 사이에 빠진 ${PERIOD[kind].gap}가 있습니다`.replace(/(분기|해)가/, '$1가').replace(/(달|날)가/, '$1이'), c.raw);
        prev = p.n;
        return p.v;
      });
    },
    /** 줄을 이름으로 묶는다. 처음 나온 순서를 지킨다. → Map(이름 → 줄들) */
    group(rows, name) { const m = new Map(); for (const r of rows) { const k = H.text(r.get(name)); if (!m.has(k)) m.set(k, []); m.get(k).push(r); } return m; },
    /** 묶음마다 key 값의 목록이 첫 묶음과 같은지. (빠지거나 겹친 줄 찾기) → 첫 묶음의 목록 */
    same(t, groups, keyOf, what) {
      const es = [...groups], base = es.length ? es[0][1].map(keyOf) : [];
      if (new Set(base).size !== base.length) t.fail(`${es[0][0]}에 같은 ${what}이(가) 두 번 있습니다`);
      for (const [g, rs] of es.slice(1)) if (rs.map(keyOf).join('\u0001') !== base.join('\u0001')) t.fail(`${g}의 ${what} 목록이 ${es[0][0]}과(와) 다릅니다. 빠지거나 순서가 바뀐 줄이 없는지 보세요`);
      return base;
    },
    /** 이진 소수 찌꺼기 제거. 12.3/100 같은 환산에 쓴다. */
    clean: (x) => Number(Number(x).toPrecision(12)),
  };

  const cellOut = (v) => { const s = v == null ? '' : String(v); return /[\t\n"]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const toText = (rows) => rows.map((r) => r.map(cellOut).join('\t')).join('\n');
  /** texts: { 표 id: 붙여넣은 글자 }. 비운 표는 지금 자료를 쓴다. */
  function parse(texts, cur) {
    const errs = [], now = PASTE.write(cur || DATA), T = {}, info = [];
    for (const def of PASTE.tables) {
      const own = (texts[def.id] || '').trim() !== '';
      T[def.id] = readTable(def, own ? texts[def.id] : toText(now[def.id]), errs);
      if (own && T[def.id]) info.push(`${def.name}: ${T[def.id].rows.length}줄${def.more ? `, ${def.more} ${T[def.id].more.length}개` : ''}`);
      else if (!own) info.push(`${def.name}: 비워 두어 지금 자료를 그대로 씁니다`);
    }
    if (errs.length) return { errs, info };
    let next;
    try { next = PASTE.read(T, H, clone(cur || DATA)); } catch (e) { if (!errs.length) errs.push(`자료 모양이 양식과 달라 읽지 못했습니다(${e.message}). 양식을 다시 복사해 견주어 보세요`); }
    if (errs.length) return { errs, info };
    const odd = []; (function walk(v, p) { if (typeof v === 'number' ? !Number.isFinite(v) : v === undefined) odd.push(p); else if (v && typeof v === 'object') for (const k of Object.keys(v)) walk(v[k], p + '/' + k); })(next, '');
    if (odd.length) errs.push('자료를 다 채우지 못했습니다. 줄이나 열이 빠지지 않았는지 보세요');
    return { errs, info, data: next };
  }
  const api = { parse, toText, write: PASTE.write, H, PERIOD };
  if (typeof module === 'object' && module && module.exports) module.exports = api;
  if (typeof window === 'undefined' || typeof document === 'undefined' || !document.documentElement) return;
  window.PASTE_API = api;

  // ───────── 화면 ─────────
  let store = null, KEY = '';
  try { store = window.sessionStorage; KEY = 'paste:' + location.pathname; } catch (e) { store = null; }
  const page = document.documentElement.outerHTML; // 그리기 전의 원본. 저장할 때 DATA만 갈아 끼운다.
  let mine = MINE, broken = '';
  if (store) {
    let s = store.getItem(KEY);
    /* 크롬이 새로고침할 때 sessionStorage의 쓰기와 지우기를 드물게 잃는다(실측). 그래서 창 이름에 같은 내용을 두고 그쪽을 먼저 믿는다.
       되돌리기를 누르면 빈 내용이 들어 있다. 다른 사이트로 옮겨 가면 브라우저가 창 이름을 비운다. */
    const spare = String(window.name || '');
    if (spare.startsWith(KEY + '\n')) {
      s = spare.slice(KEY.length + 1);
      try { if (s) store.setItem(KEY, s); else store.removeItem(KEY); } catch (e) { /* 이 화면에서는 그대로 쓴다 */ }
    }
    if (s) try {
      const o = JSON.parse(s);
      for (const k of Object.keys(DATA)) delete DATA[k];
      Object.assign(DATA, o.data); mine = { at: o.at, left: o.left || [] };
    } catch (e) { store.removeItem(KEY); }
  }
  if (mine) window.addEventListener('error', (e) => { broken = broken || e.message || '알 수 없는 오류'; });

  const CSS = '.pst{border:0;padding:0;background:none;max-width:1200px;margin:0 auto 14px;font-size:14px;line-height:1.6;font-weight:400;grid-column:1/-1;text-align:left;color:inherit;word-break:keep-all;overflow-wrap:anywhere}.pst *{box-sizing:border-box}.pst summary{cursor:pointer;display:inline-block;min-height:44px;padding:9px 14px;border:1px solid currentColor;border-radius:4px;font-weight:700}.pst summary:focus-visible,.pst button:focus-visible,.pst textarea:focus-visible{outline:3px solid currentColor;outline-offset:2px}.pst .in{border:1px solid currentColor;border-radius:4px;padding:14px;margin-top:8px}.pst p{margin:0 0 10px;font-size:14px}.pst .tb1{margin:0 0 16px}.pst .tb1 b{display:block;font-size:15px}.pst textarea{display:block;width:100%;height:112px;margin:6px 0 0;padding:8px;font:13px/1.5 ui-monospace,Menlo,Consolas,monospace;white-space:pre;overflow:auto;color:inherit;background:transparent;border:1px solid currentColor;border-radius:4px;resize:vertical}.pst button{font:inherit;color:inherit;background:transparent;border:1px solid currentColor;border-radius:4px;min-height:44px;padding:8px 14px;margin:0 8px 8px 0;cursor:pointer}.pst button:disabled{opacity:.45;cursor:default}.pst ul,.pst ol{margin:0 0 10px;padding-left:20px;font-size:14px}.pst [hidden]{display:none}@media print{.pst{display:none}}';
  function el(tag, text, props) { const e = document.createElement(tag); if (text) e.textContent = text; return Object.assign(e, props || {}); }
  function fileText(data, who) {
    const js = (x) => JSON.stringify(x).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
    const out = page.replace(/(\bconst\s+DATA = )[\s\S]*?(;\n(?:\/\/ DATA 끝\n)?\/\* DATA 끝 \*\/)/, (m, a, b) => a + js(data) + b).replace(/(\n\}\)\(DATA, PASTE, ).*(\);\n\/\* 붙여넣기 끝 \*\/)/, (m, a, b) => a + js(who) + b);
    return '<!DOCTYPE html>\n' + out + '\n';
  }
  function mount() {
    const names = () => PASTE.tables.map((d) => d.name);
    const box = el('details', '', { className: 'pst' }), body = el('div', '', { className: 'in' }), areas = {};
    document.head.append(el('style', CSS));
    box.append(el('summary', '내 자료 넣기'), body);
    const how = el('ol'); ['양식을 복사해 엑셀 빈 시트에 붙여넣습니다.', '숫자와 이름을 바꾸고, 머리글까지 다시 복사해 아래 칸에 붙여넣습니다.', '내용 확인을 누릅니다. 고칠 곳이 없으면 적용과 저장 단추가 켜집니다.'].forEach((x) => how.append(el('li', x)));
    body.append(how, el('p', '자료는 이 파일 밖으로 나가지 않습니다.'));
    const msg = el('div'); msg.setAttribute('role', 'status'); msg.setAttribute('aria-live', 'polite');
    const say = (title, list) => { msg.replaceChildren(el('p', title)); if (list && list.length) { const u = el('ul'); list.slice(0, 12).forEach((x) => u.append(el('li', x))); if (list.length > 12) u.append(el('li', `그 밖에 ${list.length - 12}건`)); msg.append(u); } };
    let ready = null, left = []; // left: 비워 두어 아직 가상 자료인 표
    const reset = () => { ready = null; apply.disabled = save.disabled = true; };
    for (const def of PASTE.tables) {
      const d = el('div', '', { className: 'tb1' }), ta = el('textarea', '', { spellcheck: false, placeholder: '여기에 붙여넣기. 바꿀 것이 없으면 비워 두세요.' }), cp = el('button', '양식 복사', { type: 'button' });
      ta.setAttribute('aria-label', def.name + ' 붙여넣는 칸');
      cp.setAttribute('aria-label', def.name + ' 양식 복사');
      cp.onclick = async () => {
        const s = toText(PASTE.write(DATA)[def.id]);
        try { await navigator.clipboard.writeText(s); say(`${def.name} 양식을 복사했습니다. 엑셀의 빈 시트에 붙여넣으세요.`); }
        catch (e) { ta.value = s; ta.focus(); ta.select(); reset(); say('브라우저가 복사를 막아 칸에 양식을 넣고 선택해 두었습니다. Ctrl+C(맥은 ⌘C)를 누르세요.'); }
      };
      ta.oninput = reset; areas[def.id] = ta;
      d.append(el('b', def.name), el('p', def.help), cp, ta); body.append(d);
    }
    const check = el('button', '내용 확인', { type: 'button' }), apply = el('button', '화면에 적용', { type: 'button', disabled: true }), save = el('button', '내 자료 담아 HTML로 저장', { type: 'button', disabled: true }), back = el('button', '가상 자료로 되돌리기', { type: 'button', hidden: !(store && store.getItem(KEY)) });
    const today = () => { const d = new Date(); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
    check.onclick = () => {
      reset();
      const t = {}; for (const k of Object.keys(areas)) t[k] = areas[k].value;
      if (!Object.values(t).some((x) => x.trim())) return say('붙여넣은 표가 없습니다.');
      const r = parse(t);
      if (r.errs.length) return say(`고칠 곳이 ${r.errs.length}건 있습니다. 화면은 바꾸지 않았습니다.`, r.errs);
      ready = r.data; left = (mine ? mine.left : names()).filter((n) => !PASTE.tables.some((d) => d.name === n && (t[d.id] || '').trim())); apply.disabled = !store; save.disabled = false;
      say(store ? '읽었습니다. 줄 수가 맞으면 적용하세요.' : '읽었습니다. 이 브라우저는 임시 저장을 막아 두어 바로 적용할 수 없습니다. HTML로 저장해 여세요.', r.info);
    };
    apply.onclick = () => { const s = JSON.stringify({ data: ready, at: today(), left }); try { store.setItem(KEY, s); } catch (e) { return say('자료가 커서 임시 저장을 못 했습니다. HTML로 저장해 여세요.'); } window.name = KEY + '\n' + s; location.reload(); };
    save.onclick = () => { // .call은 화면 검사(외부 주소를 찾는 정규식)가 CSS 주소로 잘못 읽지 않게 하려는 것
      const a = el('a', '', { href: URL.createObjectURL.call(URL, new Blob([fileText(ready || DATA, ready ? { at: today(), left } : mine)], { type: 'text/html' })), download: (document.title.replace(/[\\/:*?"<>|]/g, '_').trim() || '화면') + '.html' });
      a.click(); setTimeout(() => URL.revokeObjectURL.call(URL, a.href), 1000);
    };
    back.onclick = () => { store.removeItem(KEY); window.name = KEY + '\n'; location.reload(); };
    body.append(check, apply, save, back, msg);
    const band = document.querySelector('[data-fake]'), h1 = document.querySelector('h1');
    if (band) band.before(box); else document.body.prepend(box);
    /* 여백이 없는 자리에 놓이면 제목의 왼쪽 선과 위 여백에 맞춘다 */
    const bare = typeof getComputedStyle === 'function' && (box.parentNode === document.body || box.getBoundingClientRect().top + (window.scrollY || 0) < 8);
    const place = () => {
      if (!bare || !h1) return;
      const b = box.parentNode.getBoundingClientRect(), c = getComputedStyle(box.parentNode), x = Math.max(12, h1.getBoundingClientRect().left) - b.left - (parseFloat(c.paddingLeft) || 0);
      const top = b.top + (window.scrollY || 0) + (parseFloat(c.paddingTop) || 0) < 12 ? 12 : 0;
      for (const e of document.querySelectorAll('.pst')) e.style.cssText += `;max-width:none;padding:0;margin:${e === box ? top : 0}px ${Math.max(0, x)}px 12px`;
    };
    if (bare) { place(); window.addEventListener('resize', place); }
    if (!mine) return;
    save.disabled = false;
    document.title = document.title.replace(/\s*[([]?가상[^)\]]*[)\]]?/, '');
    document.head.append(el('style', '[data-fake]{display:none!important}')); // 단추를 누를 때 다시 그리는 글자까지 숨긴다
    document.querySelectorAll('[data-fake]').forEach((e) => { e.hidden = true; });
    const kept = MINE && !(store && store.getItem(KEY));
    const flag = el('p', `직접 넣은 자료입니다(${mine.at} ${kept ? '저장' : '적용'}). 숫자가 맞는지는 원본과 대조하세요.${mine.left.length ? ` 비워 둔 표는 아직 지어낸 자료입니다: ${mine.left.join(', ')}.` : ''}${kept ? '' : ' 창을 닫으면 사라지니 HTML로 저장해 두세요.'}`);
    flag.style.cssText = 'margin:8px 0 0;font-weight:700';
    box.after(flag); flag.className = 'pst'; place();
    const de = document.getElementById('dataErr');
    if (de && !de.hidden && de.textContent.trim()) broken = broken || de.textContent;
    if (broken) { box.open = true; say('이 자료로는 화면을 다 그리지 못했습니다. 자료를 고쳐 다시 넣거나 가상 자료로 되돌리세요.', [broken]); }
  }
  document.addEventListener('DOMContentLoaded', mount);
})(DATA, PASTE, null);
