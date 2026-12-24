/* 공용 순수 함수: 숫자·표 해석, 계산, 이스케이프, CSV, 저장 파일, SVG 도우미 */
(function (root) {
  'use strict';

  // ───────── 안전한 HTML ─────────
  const ENT = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };
  const esc = (s) => String(s).replace(/[&<>"'`]/g, (c) => ENT[c]);
  class Safe {
    constructor(s) { this.s = s; }
    toString() { return this.s; }
  }
  const put = (v) =>
    v instanceof Safe ? v.s : Array.isArray(v) ? v.map(put).join('') : v == null || v === false ? '' : esc(v);
  /** 끼워 넣는 값은 모두 자동 이스케이프된다. 예외는 html`` 결과뿐이다. */
  const html = (parts, ...vals) =>
    new Safe(parts.reduce((out, p, i) => out + p + (i < vals.length ? put(vals[i]) : ''), ''));

  // ───────── 숫자 ─────────
  const MAX = Number.MAX_SAFE_INTEGER;
  const toAscii = (s) =>
    s.replace(/[\uFF01-\uFF5E]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/\uFFE6/g, '₩');

  /** 결과: {kind:'blank'} | {kind:'num', value, pct, dec, dash?} | {kind:'bad', hint} */
  function parseNumber(raw) {
    let s = toAscii(String(raw == null ? '' : raw))
      .replace(/[\s\u200B\uFEFF]+/g, ' ')
      .trim()
      .replace(/[\u2212\u2013\u2014]/g, '-');
    if (s === '') return { kind: 'blank' };
    if (s === '-') return { kind: 'num', value: 0, pct: false, dec: 0, dash: true };
    const bad = (hint) => ({ kind: 'bad', hint });
    if (/^#+$/.test(s)) return bad('엑셀에서 열 너비를 넓힌 뒤 다시 복사하세요');
    if (/^#/.test(s)) return bad('엑셀 오류값입니다. 엑셀에서 먼저 고쳐 주세요');
    if (/^[-+]?\d(\.\d+)?E[-+]?\d+$/i.test(s)) return bad('엑셀에서 셀 서식을 숫자로 바꾼 뒤 다시 복사하세요');

    let neg = false;
    s = s.replace(/^[₩\\] ?/, '');
    const paren = /^\( ?(.+?) ?\)$/.exec(s);
    const sign = /^([△▲+-]) ?(.+)$/.exec(s);
    if (paren) { neg = true; s = paren[1]; }
    else if (sign) { neg = sign[1] !== '+'; s = sign[2]; }
    s = s.replace(/^[₩\\] ?/, '');

    const m = /^(\d{1,3}(?:,\d{3})+|\d+)?(?:\.(\d+))?( ?%)?$/.exec(s);
    if (!m || (m[1] === undefined && m[2] === undefined)) return bad('숫자로 읽을 수 없습니다');
    const abs = Number((m[1] || '0').replace(/,/g, '') + (m[2] ? '.' + m[2] : ''));
    if (abs > MAX) return bad('너무 큰 수입니다. 단위를 천원·백만원으로 줄여 주세요');
    return { kind: 'num', value: neg && abs !== 0 ? -abs : abs, pct: !!m[3], dec: Math.min(6, (m[2] || '').length) };
  }

  /** 0.1+0.2 같은 이진 소수 찌꺼기를 없앤다. 1조 단위 정수도 그대로 둔다. */
  const clean = (x) => Number(x.toFixed(6)) || 0;
  const sum = (xs) => clean(xs.reduce((a, b) => a + (b == null ? 0 : b), 0));

  function plain(v, dec) {
    const s = Math.abs(v).toFixed(dec || 0);
    return (v < 0 && Number(s) !== 0 ? '-' : '') + s;
  }
  function fmt(v, dec, o) {
    o = o || {};
    if (v == null) return '–';
    const p = plain(v, dec);
    const neg = p[0] === '-';
    const [i, f] = p.replace('-', '').split('.');
    const body = i.replace(/\B(?=(\d{3})+$)/g, ',') + (f ? '.' + f : '');
    return (neg ? '-' : o.sign && Number(p) !== 0 ? '+' : '') + body + (o.suffix || '');
  }
  /** 축 눈금용: 10억 이상이면 조·억으로 줄인다. */
  function short(v, dec, o) {
    const a = Math.abs(v);
    if (a < 1e9) return fmt(v, dec, o);
    const [d, u] = a >= 1e12 ? [1e12, '조'] : [1e8, '억'];
    const q = v / d;
    return fmt(q, Number.isInteger(q) ? 0 : Math.abs(q) < 10 ? 2 : 1) + u;
  }

  /** 증감률. 분모가 양수일 때만 비율을 낸다. */
  function growth(prev, cur) {
    if (prev == null || cur == null) return { kind: 'none', label: '–' };
    if (prev < 0 && cur > 0) return { kind: 'turn', label: '흑자전환' };
    if (prev > 0 && cur < 0) return { kind: 'turn', label: '적자전환' };
    if (prev < 0 && cur < 0) return { kind: 'na', label: '비교 불가(적자지속)' };
    if (prev <= 0) return { kind: 'na', label: '비교 불가' };
    return { kind: 'pct', value: round1(((cur - prev) / prev) * 100) };
  }
  const round1 = (x) => (Math.sign(x) * Math.round(Math.abs(x) * 10 + 1e-7)) / 10 || 0;
  const growthText = (g) => (g.kind === 'pct' ? fmt(g.value, 1, { sign: true, suffix: '%' }) : g.label);

  // ───────── 표 ─────────
  const normalizeText = (t) => String(t).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/\0/g, '');

  /** 따옴표 밖에 탭이 하나라도 있으면 엑셀 붙여넣기(TSV), 없으면 CSV. */
  function detectDelim(text) {
    let start = true;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (start && c === '"') {
        const q = readQuoted(text, i);
        if (q && (q.end === text.length || /[\t,\n]/.test(text[q.end]))) { i = q.end - 1; start = false; continue; }
      }
      if (c === '\t') return '\t';
      start = c === ',' || c === '\n';
    }
    return ',';
  }
  function readQuoted(text, i) {
    let val = '';
    for (let j = i + 1; ;) {
      const k = text.indexOf('"', j);
      if (k < 0) return null;
      val += text.slice(j, k);
      if (text[k + 1] !== '"') return { val, end: k + 1 };
      val += '"';
      j = k + 2;
    }
  }
  /** 엑셀은 줄바꿈·탭이 든 칸만 따옴표로 감싼다. TSV에서 짝이 안 맞는 따옴표는 글자로 본다. */
  function splitRecords(text, d) {
    const rows = [];
    const errors = [];
    const n = text.length;
    let row = [];
    let i = 0;
    for (;;) {
      let val = null;
      if (text[i] === '"') {
        const q = readQuoted(text, i);
        if (q && (q.end >= n || text[q.end] === d || text[q.end] === '\n')) { val = q.val; i = q.end; }
        else if (d === ',') {
          errors.push(err(rows.length + 1, row.length + 1, '', '따옴표(")의 짝이 맞지 않습니다'));
          return { rows, errors };
        }
      }
      if (val === null) {
        let j = i;
        while (j < n && text[j] !== d && text[j] !== '\n') j++;
        val = text.slice(i, j);
        i = j;
      }
      row.push(val);
      if (i >= n) { rows.push(row); break; }
      if (text[i] === d) { i++; continue; }
      rows.push(row);
      row = [];
      if (++i >= n) break;
    }
    return { rows, errors };
  }

  const err = (row, col, name, message, value) => ({ row, col, name, message, value });
  function errorText(e) {
    if (!e.row) return e.message;
    const v = e.value == null ? '' : ` “${cut(oneLine(e.value), 24)}”`;
    return `${e.row}행 ${e.col}열${e.name ? `(${cut(e.name, 16)})` : ''}${v}: ${e.message}`;
  }
  const oneLine = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const cut = (s, n) => { const a = [...s]; return a.length > n ? a.slice(0, n - 1).join('') + '…' : s; };

  const LIMIT_ROWS = 2000;
  const LIMIT_COLS = 200;
  /** 머리글 + 본문. 행·열 번호는 붙여넣은 표의 왼쪽 위를 1행 1열로 센다. */
  function readGrid(input) {
    const doc = root.TplCore.parseDoc(input);
    const text = doc.text;
    const fail = (message) => ({ errors: [{ message }] });
    if (doc.errors.length) return { errors: doc.errors };
    if (!text.trim() && !doc.records) return fail('붙여넣은 표가 없습니다. 머리글까지 함께 복사해 붙여넣으세요.');
    const delim = doc.records ? '|' : detectDelim(text);
    const { rows: recs, errors } = doc.records ? { rows: doc.records, errors: [] } : splitRecords(text, delim);
    if (errors.length) return { errors };
    const all = recs.map((cells, i) => ({ no: i + 1, cells })).filter((r) => r.cells.some((c) => c.trim() !== ''));
    const [head, ...rows] = all;
    if (!rows.length) return fail('머리글 아래에 자료가 없습니다. 첫 줄은 머리글, 둘째 줄부터 자료여야 합니다.');
    if (rows.length > LIMIT_ROWS) return fail(`자료가 ${fmt(rows.length)}행입니다. ${fmt(LIMIT_ROWS)}행까지 넣을 수 있습니다.`);
    const width = Math.max(...all.slice(0, LIMIT_ROWS + 1).map((r) => r.cells.length));
    if (width > LIMIT_COLS) return fail(`열이 ${width}개입니다. ${LIMIT_COLS}개까지 넣을 수 있습니다.`);
    const cols = [];
    for (let c = 0; c < width; c++) {
      const name = oneLine(head.cells[c]);
      const first = rows.find((r) => (r.cells[c] || '').trim() !== '');
      if (!name && !first) continue;
      if (!name && cols.length) {
        return { errors: [err(first.no, c + 1, '', `이 열에 머리글이 없습니다. ${delim === ',' ? '1,000처럼 쉼표가 든 숫자는 1000이나 "1,000"으로 적어 주세요' : '머리글을 넣거나 값을 지워 주세요'}`, first.cells[c])] };
      }
      cols.push({ i: c, name });
    }
    if (cols.length < 2) return fail('열이 하나뿐입니다. 표 전체를 복사했는지 확인하세요. 직접 적을 때는 칸을 쉼표나 | 로 나눕니다.');
    return { errors: [], cols, rows, headNo: head.no, doc };
  }

  const UNIT = /^(?:단위 ?: ?(.+)|((?:조|천억|백억|십억|억|천만|백만|십만|만|천)?(?:원|달러|불|엔|유로|위안|명|개|건|주|톤|대)|%p?|인|배|회|점|일|개월|년|시간|분|평|㎡|m²|kg|t|km|kWh|MWh|GWh|USD|KRW|EUR|JPY))$/;
  /** "인원(명)" → {name:"인원", unit:"명"}. 단위로 볼 수 없는 괄호는 이름에 남긴다. */
  function splitUnit(label) {
    const s = oneLine(label);
    const m = /^(.+?) ?[(（[]([^()（）[\]]+)[)）\]]$/.exec(s);
    const u = m && UNIT.exec(toAscii(m[2]).trim());
    return u ? { name: m[1], unit: u[1] || u[2] } : { name: s, unit: '' };
  }

  /** 한 줄(또는 한 열)의 숫자. %와 일반 숫자가 섞이면 오류. cells: [{raw,row,col,name}] */
  function parseSeries(cells, unit) {
    const errors = [];
    const dashes = [];
    const values = [];
    let pct = unit === '%' ? true : null;
    let dec = 0;
    for (const c of cells) {
      const p = parseNumber(c.raw);
      if (p.kind === 'bad') { errors.push(err(c.row, c.col, c.name, p.hint, c.raw)); values.push(null); continue; }
      if (p.kind === 'blank') { values.push(null); continue; }
      if (p.dash) dashes.push(`${c.row}행 ${c.col}열`);
      else if (unit !== '%' || p.pct) {
        if (pct === null) pct = p.pct;
        if (pct !== p.pct || (p.pct && unit && unit !== '%')) {
          errors.push(err(c.row, c.col, c.name, '% 값과 일반 숫자가 섞여 있습니다. 한쪽으로 맞춰 주세요', c.raw));
        }
      }
      dec = Math.max(dec, p.dec);
      values.push(p.value);
    }
    return { errors, dashes, values, pct: !!pct, dec };
  }
  const dashNotice = (d) =>
    d.length ? [`“-” 표시 ${d.length}칸은 0으로 읽었습니다(${d.slice(0, 5).join(', ')}${d.length > 5 ? ' 등' : ''}). 자료가 없는 칸이면 비워 주세요.`] : [];

  const key = (s) => toAscii(oneLine(s)).replace(/[([].*?[)\]]/g, '').replace(/\s/g, '').toLowerCase();
  /** 머리글 이름으로 열 찾기. spec: [{key,label,names,required,first}] first=못 찾으면 첫 열 */
  function findCols(grid, spec) {
    const map = {};
    const errors = [];
    const used = new Set();
    for (const s of spec) {
      const hits = grid.cols.filter((c) => !used.has(c) && s.names.includes(key(c.name)));
      if (hits.length > 1 && !s.first) errors.push(err(grid.headNo, hits[1].i + 1, hits[1].name, `“${s.label}” 열이 두 개입니다. 하나만 남겨 주세요`));
      if (hits[0]) { map[s.key] = hits[0]; used.add(hits[0]); }
    }
    for (const s of spec) {
      if (map[s.key]) continue;
      if (s.first && !used.has(grid.cols[0])) { map[s.key] = grid.cols[0]; used.add(grid.cols[0]); }
      else if (s.required) errors.push({ message: `“${s.label}” 열을 찾지 못했습니다. 첫 줄 머리글에 ${s.label}(이)라고 적어 주세요.` });
    }
    const unused = grid.cols.filter((c) => !used.has(c)).map((c) => c.name);
    const notices = unused.length ? [`쓰지 않은 열: ${unused.map((n) => cut(n, 16)).join(', ')}`] : [];
    return { map, errors, notices };
  }
  /** 금액 열들의 머리글 단위. 서로 다르면 오류. */
  function amountUnit(cols, metaUnit) {
    const units = [...new Set(cols.map((c) => splitUnit(c.name).unit).filter(Boolean))];
    if (units.length > 1) return { errors: [{ message: `금액 열의 단위가 서로 다릅니다(${units.join(', ')}). 같은 단위로 맞춰 주세요.` }], notices: [], unit: '' };
    const unit = metaUnit || units[0] || '';
    const notices = units[0] && metaUnit && units[0] !== metaUnit ? [`머리글의 단위(${units[0]})와 입력한 단위(${metaUnit})가 다릅니다. 확인해 주세요.`] : [];
    return { errors: [], notices, unit };
  }
  const cell = (r, col) => ({ raw: r.cells[col.i] || '', row: r.no, col: col.i + 1, name: col.name });
  const isTotal = (name) => /(합계|총계|소계|누계)$|^계$/.test(oneLine(name).replace(/\s/g, ''));

  /** 기간 이름이 확실히 최신→과거 순이면 true */
  function isDescending(names) {
    const terms = { 당기: 0, 전기: -1, 전전기: -2, 당년: 0, 전년: -1, 전전년: -2, 당월: 0, 전월: -1 };
    const keys = names.map((n) => {
      const s = toAscii(n).replace(/\s/g, '').replace(/^(\d)Q'?(\d{2,4})$/i, '$2.$1');
      if (s in terms) return [terms[s]];
      return (s.match(/\d+/g) || []).map(Number);
    });
    if (keys.length < 2 || keys.some((k) => !k.length || k.length !== keys[0].length)) return false;
    const cmp = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };
    return keys.every((k, i) => i === 0 || cmp(keys[i - 1], k) > 0);
  }

  // ───────── 날짜 ─────────
  function makeDate(y, m, d) {
    const t = Date.UTC(y, m - 1, d);
    const x = new Date(t);
    if (x.getUTCFullYear() !== y || x.getUTCMonth() !== m - 1 || x.getUTCDate() !== d) return null;
    return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  /** 결과: {iso, noYear?} 또는 null. 연도가 없으면 year를 쓴다. */
  function parseDate(raw, year) {
    const s = toAscii(oneLine(raw)).replace(/ ?\([일월화수목금토]\)$/, '').replace(/ \d{1,2}:\d{2}(:\d{2})?$/, '').trim();
    let m;
    const out = (y, mo, d, noYear) => { const iso = makeDate(+y, +mo, +d); return iso ? { iso, noYear: !!noYear } : null; };
    if ((m = /^(\d{4}) ?[-./] ?(\d{1,2}) ?[-./] ?(\d{1,2})\.?$/.exec(s))) return out(m[1], m[2], m[3]);
    if ((m = /^(\d{4})년 ?(\d{1,2})월 ?(\d{1,2})일$/.exec(s))) return out(m[1], m[2], m[3]);
    if ((m = /^(\d{4})(\d{2})(\d{2})$/.exec(s))) return out(m[1], m[2], m[3]);
    if ((m = /^(\d{2}) ?[-.] ?(\d{1,2}) ?[-.] ?(\d{1,2})\.?$/.exec(s))) return out('20' + m[1], m[2], m[3]);
    if ((m = /^(\d{1,2})월 ?(\d{1,2})일$/.exec(s) || /^(\d{1,2})[/](\d{1,2})$/.exec(s)) && year) return out(year, m[1], m[2], true);
    return null;
  }
  const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);

  // ───────── 파일 ─────────
  /** UTF-16(BOM) → UTF-8 → CP949 순서로 읽는다. */
  function decodeBytes(buf) {
    const b = new Uint8Array(buf);
    if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
    for (const enc of ['utf-8', 'euc-kr']) { // 웹 표준의 euc-kr은 CP949 전체를 포함한다
      try { return new TextDecoder(enc, { fatal: true }).decode(b); } catch (e) { /* 다음 인코딩 */ }
    }
    throw new Error('파일의 글자를 읽을 수 없습니다. 엑셀에서 “CSV UTF-8”로 다시 저장해 주세요. 엑셀 파일(xlsx)은 표를 복사해 붙여넣으세요.');
  }
  const fileName = (s) => cut(oneLine(s).replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/^[. ]+|[. ]+$/g, ''), 60) || '문서';

  // ───────── 표 모델: 화면과 CSV가 같은 칸을 쓴다 ─────────
  const txt = (v, o) => Object.assign({ t: 'text', v: v == null ? '' : String(v) }, o);
  const num = (v, dec, o) => Object.assign({ t: 'num', v, dec: dec || 0 }, o);
  const rate = (g) => (g.kind === 'pct' ? num(g.value, 1, { suffix: '%', sign: true }) : txt(g.kind === 'none' ? '' : g.label, { dash: g.kind === 'none', right: true }));

  function csvCell(c) {
    if (c.t === 'num') return c.v == null ? '' : plain(c.v, c.dec) + (c.suffix === '%' ? '%' : '');
    let s = c.csv != null ? c.csv : c.v;
    if (/^[\s\u200B\uFEFF]*[=+\-@＝＋－＠]/.test(s) || /^[\t\r\n]/.test(s)) s = "'" + s;
    return /[",\r\n\t]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function toCsv(tbl) {
    const keep = tbl.head.map((h, i) => (h.noCsv ? -1 : i)).filter((i) => i >= 0);
    const line = (cells) => keep.map((i) => csvCell(cells[i])).join(',');
    return '\uFEFF' + [line(tbl.head.map((h) => txt(h.csv || h.label))), ...tbl.rows.map((r) => line(r.cells))].join('\r\n') + '\r\n';
  }
  function renderTable(tbl, caption) {
    const isR = (c) => c.t === 'num' || c.right;
    const body = (c) => {
      if (c.html) return c.html;
      const s = c.t === 'num' ? fmt(c.v, c.dec, c) : c.dash ? '–' : c.v;
      return html`${s}${c.sub ? html` <small class="sub">${c.sub}</small>` : ''}${c.mark ? html` <small class="mark">${c.mark}</small>` : ''}`;
    };
    const cls = (c) => [isR(c) ? 'r' : '', c.t === 'num' && c.v < 0 ? 'neg' : '', c.cls || ''].filter(Boolean).join(' ');
    return html`<table><caption>${caption}</caption><thead><tr>${tbl.head.map((h) =>
      html`<th scope="col" class="${h.right ? 'r' : ''}">${h.label}${h.sub ? html` <small class="sub">${h.sub}</small>` : ''}</th>`)}</tr></thead><tbody>${tbl.rows.map((r) =>
      html`<tr class="${r.cls || ''}">${r.cells.map((c, i) => i === 0
        ? html`<th scope="row" class="${cls(c)}">${body(c)}</th>`
        : html`<td class="${cls(c)}" data-label="${tbl.head[i].label}">${body(c)}</td>`)}</tr>`)}</tbody></table>`;
  }

  // ───────── SVG 도우미 ─────────
  const textWidth = (s, fs) => [...String(s)].reduce((w, c) => w + (c.charCodeAt(0) > 0x2e7f ? 1 : 0.6), 0) * fs;
  function fit(s, max, fs) {
    if (textWidth(s, fs) <= max) return s;
    const a = [...s];
    while (a.length > 1 && textWidth(a.join('') + '…', fs) > max) a.pop();
    return a.join('') + '…';
  }
  /** 0을 항상 포함하는 눈금 */
  function scale(values, count) {
    const xs = values.filter((v) => v != null);
    const lo = Math.min(0, ...xs);
    const hi = Math.max(0, ...xs);
    if (lo === hi) return { lo: 0, hi: 1, ticks: [0], dec: 0 };
    const rough = (hi - lo) / (count || 4);
    const p = Math.pow(10, Math.floor(Math.log10(rough)));
    const step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= rough * 0.999);
    const a = Math.floor(lo / step + 1e-9);
    const b = Math.ceil(hi / step - 1e-9);
    const ticks = [];
    for (let i = a; i <= b; i++) ticks.push(Number((i * step).toPrecision(12)));
    const dec = Math.max(...ticks.map((t) => (String(t).split('.')[1] || '').length));
    return { lo: ticks[0], hi: ticks[ticks.length - 1], ticks, dec: Math.min(6, dec) };
  }
  const px = (n) => Math.round(n * 10) / 10;

  /** 이름을 최대 두 줄로. 되도록 띄어쓰기에서 나누고, 그래도 길면 줄인다. */
  function wrap2(s, max, fs) {
    if (textWidth(s, fs) <= max) return [s];
    const a = [...s];
    let n = 1;
    while (n < a.length && textWidth(a.slice(0, n + 1).join(''), fs) <= max) n++;
    const sp = a.slice(0, n + 1).lastIndexOf(' ');
    if (sp > 0) n = sp;
    return [a.slice(0, n).join(''), fit(a.slice(n).join('').trim(), max, fs)];
  }

  /**
   * 가로 막대. rows: [{name,value,text,cls,marker}]
   * 이름 열 | 막대 영역 | 값 열로 나눠 서로 겹치지 않는다.
   * o.basis: 여러 묶음이 같은 축척과 열 너비를 쓰도록 기준으로 삼을 전체 행
   */
  function hbars(rows, o) {
    const W = Math.max(240, o.width);
    const fs = 13;
    const basis = o.basis || rows;
    const nameMax = Math.min(W * 0.33, Math.max(...basis.map((r) => textWidth(r.name, fs))));
    const valueMax = Math.min(W * 0.45, Math.max(...basis.map((r) => textWidth(r.text, fs))));
    const x0 = nameMax + 12;
    const x1 = W - valueMax - 12;
    const s = scale(basis.flatMap((r) => [r.value, r.marker]));
    const x = (v) => x0 + ((v - s.lo) / (s.hi - s.lo)) * (x1 - x0);
    const names = rows.map((r) => wrap2(r.name, nameMax, fs));
    const rowH = names.some((n) => n.length > 1) ? 40 : 30;
    const barH = 14;
    const H = rows.length * rowH + 4;
    return html`<svg viewBox="0 0 ${px(W)} ${H}" width="100%" role="img" aria-label="${o.label}"><path class="zero" d="M${px(x(0))} 0V${H}"/>${rows.map((r, i) => {
      const mid = i * rowH + 2 + rowH / 2;
      const y = mid - barH / 2;
      const a = r.value == null ? 0 : Math.min(x(0), x(r.value));
      const w = r.value == null ? 0 : Math.abs(x(r.value) - x(0));
      const mark = r.marker == null ? '' : `M${px(x(r.marker))} ${y - 5}V${y + barH + 5}`;
      return html`<g><title>${r.name}: ${r.text}</title>
${names[i].map((t, k, l) => html`<text class="name" x="0" y="${mid + 5 + (k - (l.length - 1) / 2) * 16}">${t}</text>`)}
${r.value == null ? '' : html`<rect class="${r.cls || (r.value < 0 ? 'bar-neg' : 'bar')}" x="${px(a)}" y="${y}" width="${px(Math.max(w, r.value ? 1 : 0))}" height="${barH}"/>`}
${mark ? html`<path class="marker-gap" d="${mark}"/><path class="marker" d="${mark}"/>` : ''}
<text class="val" x="${px(W)}" y="${mid + 5}" text-anchor="end">${fit(r.text, valueMax, fs)}</text></g>`;
    })}</svg>`;
  }

  const TICK = 13; // base.css의 .tick 글자 크기와 같아야 한다
  /** 가로축 이름표: 겹치지 않을 만큼만 */
  function xLabels(names, xs, slot, y, W) {
    const fs = TICK;
    const max = Math.max(slot - 6, 64);
    const shown = names.map((n) => fit(n, max, fs));
    const step = Math.max(1, Math.ceil((Math.max(...shown.map((n) => textWidth(n, fs))) + 8) / slot));
    const last = names.length - 1;
    return shown.map((n, i) => {
      if ((last - i) % step) return '';
      const half = textWidth(n, fs) / 2;
      return html`<text class="tick" x="${px(Math.max(half, Math.min(W - half, xs[i])))}" y="${y}" text-anchor="middle">${n}</text>`;
    });
  }
  function yAxis(s, y, x0, x1) {
    return s.ticks.map((t) => html`<path class="${t === 0 ? 'zero' : 'grid'}" d="M${px(x0)} ${px(y(t))}H${px(x1)}"/><text class="tick" x="${px(x0 - 8)}" y="${px(y(t) + 4)}" text-anchor="end">${short(t, s.dec)}</text>`);
  }
  const axisWidth = (s) => Math.max(...s.ticks.map((t) => textWidth(short(t, s.dec), TICK))) + 12;
  /** 빈칸에서 끊어지는 선 */
  function linePath(xs, values, y) {
    let d = '';
    values.forEach((v, i) => { if (v != null) d += (i && values[i - 1] != null ? 'L' : 'M') + px(xs[i]) + ' ' + px(y(v)); });
    return d;
  }

  // ───────── 상태·저장 ─────────
  const META = ['title', 'unit', 'asOf', 'source', 'desc'];
  const sampleState = (T) => ({ v: 1, template: T.id, sample: true, text: T.sample.text, meta: Object.assign({}, T.sample.meta), input: T.sample.input || '', view: '' });

  /** 샘플에서 처음 벗어날 때, 손대지 않은 샘플 단위·잔액 등이 사용자 표에 남지 않게 비운다. */
  function nextState(T, state, text, today) {
    const next = Object.assign({}, state, { text: normalizeText(text), sample: false, meta: Object.assign({}, state.meta) });
    if (state.sample) {
      next.view = '';
      for (const k of META) if (next.meta[k] === T.sample.meta[k]) next.meta[k] = '';
      if (next.input === (T.sample.input || '')) next.input = '';
    }
    // 새 글에 적힌 제목·단위 등을 채운다. 같은 글을 다시 적용할 때는 사용자가 고친 값을 지킨다.
    if (state.sample || next.text !== state.text) {
      const { input, ...meta } = root.TplCore.parseDoc(next.text).info;
      Object.assign(next.meta, meta);
      if (input != null && T.inputLabel) next.input = input;
    }
    if (state.sample && !next.meta.title) next.meta.title = T.name;
    if (state.sample && T.needsDate && !next.meta.asOf) next.meta.asOf = today;
    return next;
  }
  function evaluate(T, state) {
    const grid = readGrid(state.text);
    if (grid.errors.length) return { errors: grid.errors };
    const r = T.compute(grid, state);
    if (r.errors.length) return { errors: r.errors };
    const review = root.TplCore.review(T, grid, r.model);
    return { errors: [], model: r.model, notices: [...review.notices, ...r.notices], review };
  }
  function validState(T, s) {
    const str = (v) => typeof v === 'string';
    return !!s && s.v === 1 && s.template === T.id && typeof s.sample === 'boolean' && str(s.text) && str(s.input) && str(s.view) &&
      !!s.meta && META.every((k) => str(s.meta[k]));
  }
  const embedJson = (v) => JSON.stringify(v).replace(/[<>&\u2028\u2029]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

  /** 빌드와 "내용 담아 저장"이 함께 쓰는 유일한 파일 조립기 */
  function buildPage(p) {
    return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${esc(p.csp).replace(/&#39;/g, "'")}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
<style id="app-style">${p.css}</style>
</head>
<body>
<noscript>이 문서는 자바스크립트가 켜져 있어야 보입니다.</noscript>
<div id="app">${p.shell}</div>
<script type="application/json" id="app-state">${embedJson(p.state)}<\/script>
<script id="app-script">${p.js}<\/script>
</body>
</html>
`;
  }

  root.TplCore = {
    html, esc, Safe, parseNumber, clean, sum, plain, fmt, short, growth, growthText, round1,
    normalizeText, detectDelim, splitRecords, readGrid, splitUnit, parseSeries, dashNotice, findCols, amountUnit, cell, isTotal, isDescending,
    err, errorText, oneLine, cut, parseDate, daysBetween, decodeBytes, fileName,
    txt, num, rate, toCsv, renderTable, textWidth, fit, scale, px, hbars, xLabels, yAxis, axisWidth, linePath,
    key, META, sampleState, nextState, evaluate, validState, embedJson, buildPage,
  };
  if (typeof module === 'object' && module.exports) module.exports = root.TplCore;
})(globalThis);
