/* AI가 정리한 글 읽기 + 적용 전 검토. core.js 다음에 붙는다. */
(function (root) {
  'use strict';
  const C = root.TplCore || require('./core.js');
  const { html, fmt, oneLine, cut } = C;

  const SECTION = { 표: 'table', 정보: 'info', 합계: 'totals', 근거: 'evidence', 확인필요: 'questions' };
  const sectionOf = (l) => {
    const m = /^\s*(?:#+ *)?(?:\*\*)?\[(표|정보|합계|근거|확인 ?필요)\](?:\*\*)?:?\s*$/.exec(l);
    return m ? SECTION[m[1].replace(' ', '')] : '';
  };
  const isFence = (l) => /^\s*```/.test(l);
  const isRule = (l) => l.includes('|') && /^[\s|:-]+$/.test(l) && /-{2,}/.test(l);
  /** | a | b | → ['a','b']. 칸 안의 \| 는 글자다. */
  function mdCells(line) {
    const s = line.trim().replace(/^\|/, '').replace(/(^|[^\\])\|$/, '$1');
    return s.split(/(?<!\\)\|/).map((c) => c.replace(/\\\|/g, '|').replace(/<br ?\/?>/gi, '\n').trim().replace(/^(\*\*|__|`)([\s\S]+)\1$/, '$2'));
  }
  const mdRows = (lines) => lines.filter((l) => l.includes('|') && !isRule(l)).map(mdCells);
  const NONE = /^(없음|모름|미상|미확인|해당 ?없음|-|–)?$/;
  const INFO = { 제목: 'title', 단위: 'unit', 기준일: 'asOf', 출처: 'source', 설명: 'desc', 기초잔액: 'input' };

  const SCALE = { 조: 1e12, 천억: 1e11, 백억: 1e10, 십억: 1e9, 억: 1e8, 천만: 1e7, 백만: 1e6, 십만: 1e5, 만: 1e4, 천: 1e3 };
  const wonScale = (unit) => { const m = /^(조|천억|백억|십억|억|천만|백만|십만|만|천)?원?$/.exec(oneLine(unit)); return unit && m ? SCALE[m[1]] || 1 : 0; };
  /** "4억 2천만원" → 420000000. 단위 말이 없거나 남는 글자가 있으면 null */
  function readWon(raw) {
    let s = oneLine(raw);
    const paren = /^\((.+)\)$/.exec(s);
    const sign = /^([△▲−-]) ?(.+)$/.exec(s);
    if (paren) s = paren[1]; else if (sign) s = sign[2];
    if (!/[조억만천원]/.test(s)) return null;
    let total = 0;
    let last = Infinity;
    const rest = s.replace(/원$/, '').replace(/(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)? ?(조|천억|백억|십억|억|천만|백만|십만|만|천)? ?/g, (_, i, f, k) => {
      const scale = SCALE[k] || 1;
      if (!k && last !== Infinity && !s.endsWith('원')) return '!'; // "3억 2"는 2가 무엇인지 알 수 없다
      if (scale >= last) return '!'; // 큰 단위에서 작은 단위로만 이어진다
      last = scale;
      total += Number(i.replace(/,/g, '') + (f || '')) * scale;
      return '';
    });
    return rest || last === Infinity ? null : (paren || sign ? -1 : 1) * Math.round(total);
  }
  /** 칸에 적힌 단위를 그 열(행)의 단위로 맞춘 글자. 바꿀 것이 없으면 null */
  function toUnit(raw, unit) {
    if (!unit || C.parseNumber(raw).kind !== 'bad') return null;
    const s = oneLine(raw);
    if (s.endsWith(unit) && C.parseNumber(s.slice(0, -unit.length)).kind === 'num') return s.slice(0, -unit.length).trim();
    const to = wonScale(unit);
    const won = to ? readWon(s) : null;
    if (won == null) return null;
    const v = C.clean(won / to);
    return Math.abs(v * to - won) < 0.5 ? fmt(v, Math.min(6, (String(v).split('.')[1] || '').length)) : null;
  }

  /**
   * 붙여넣은 글을 표와 부속 정보로 나눈다. 엑셀 표(TSV)와 CSV는 손대지 않고 text로 넘긴다.
   * 결과: {text | records, info, totals, evidence, questions, notices, errors}
   */
  function parseDoc(input) {
    const text = C.normalizeText(input);
    const lines = text.split('\n');
    const doc = { text, records: null, info: {}, totals: [], evidence: [], questions: [], converted: [], notices: [], errors: [] };
    const starts = lines.filter((l) => sectionOf(l) === 'table').length;
    if (starts > 1) { doc.errors.push({ message: '[표]가 두 개입니다. 표 하나만 남겨 주세요.' }); return doc; }
    if (starts === 1) {
      const part = { table: [], info: [], totals: [], evidence: [], questions: [] };
      let cur = '';
      for (const l of lines) {
        const s = sectionOf(l);
        if (s) cur = s;
        else if (cur && !isFence(l)) part[cur].push(l);
      }
      const body = part.table.filter((l) => l.trim());
      if (body.some((l) => l.includes('|') && !l.includes('\t'))) doc.records = mdRows(body);
      else doc.text = body.join('\n');
      for (const l of part.info) {
        const m = /^\s*(?:[-*] )?(?:\*\*)?([가-힣]+)(?:\*\*)?\s*[:：]\s*(.*)$/.exec(l);
        if (m && INFO[m[1]] && !NONE.test(m[2].trim())) doc.info[INFO[m[1]]] = m[2].trim();
      }
      if (doc.info.unit) doc.info.unit = doc.info.unit.replace(/\s*[(（].*$/, '') || doc.info.unit;
      if (doc.info.asOf) {
        const d = C.parseDate(doc.info.asOf);
        if (d) doc.info.asOf = d.iso;
        else { doc.questions.push(`기준일 “${cut(doc.info.asOf, 24)}”을 날짜로 읽지 못해 비워 두었습니다`); delete doc.info.asOf; }
      }
      if (doc.records && doc.records.length) {
        const [head, ...rows] = doc.records;
        rows.forEach((r, i) => r.forEach((raw, c) => {
          if (!c) return;
          const to = toUnit(raw, C.splitUnit(head[c] || '').unit || C.splitUnit(r[0]).unit || doc.info.unit);
          if (to == null) return;
          r[c] = to;
          doc.converted.push({ row: i + 2, col: c + 1, name: `${C.splitUnit(r[0]).name} ${C.splitUnit(head[c]).name}`, from: oneLine(raw), to });
        }));
      }
      const body3 = (ls, head) => mdRows(ls).filter((r, i) => !(i === 0 && r[0] === head) && r.some((c) => c));
      doc.totals = body3(part.totals, '열').map((r) => ({ col: r[0], want: r[1] || '', items: r[2] || '' }));
      doc.evidence = body3(part.evidence, '행').map((r) => ({ row: r[0], col: r[1] || '', value: r[2] || '', at: r.slice(3).join(' ') }));
      for (const l of part.questions) {
        const m = /^\s*(?:[-*•]|\d+[.)])\s+(.+)$/.exec(l);
        if (m && !NONE.test(m[1].trim().replace(/\.$/, ''))) doc.questions.push(oneLine(m[1]));
      }
      return doc;
    }
    // [표] 표시 없이 마크다운 표만 온 경우. 탭이 있으면 엑셀 표로 본다.
    if (text.includes('\t')) return doc;
    const heads = lines.map((l, i) => (isRule(l) && i > 0 && lines[i - 1].includes('|') ? i - 1 : -1)).filter((i) => i >= 0);
    if (heads.length > 1) { doc.errors.push({ message: `표가 ${heads.length}개입니다. 표 하나만 남겨 주세요.` }); return doc; }
    const full = lines.filter((l) => l.trim() && !isFence(l));
    if (heads.length === 1) {
      let end = heads[0];
      while (end < lines.length && lines[end].includes('|')) end++;
      const used = lines.slice(heads[0], end);
      doc.records = mdRows(used);
      if (full.length > used.length) doc.notices.push(`표 밖의 글 ${full.length - used.length}줄은 읽지 않았습니다.`);
    } else if (full.length > 1 && full.every((l) => /^\s*\|.*\|\s*$/.test(l))) doc.records = mdRows(full);
    else if (isFence(lines.find((l) => l.trim()) || '')) doc.text = lines.filter((l) => !isFence(l)).join('\n');
    return doc;
  }

  // ───────── 적용 전 검토 ─────────
  const key = (s) => C.key(C.splitUnit(s).name) || C.key(s);
  const times = (a, b) => { const r = Math.max(Math.abs(a), Math.abs(b)) / Math.min(Math.abs(a), Math.abs(b)); return r >= 10 ? fmt(Math.round(r)) : fmt(C.round1(r), 1); };
  const median = (xs) => { const s = xs.slice().sort((a, b) => a - b); return s[Math.floor((s.length - 1) / 2)]; };

  /** 단위 실수나 자릿수 실수로 보이는 값. 틀렸다고 단정하지 않는다. */
  function outliers(T, m) {
    const out = [];
    const far = (name, xs, dec) => {
      const v = xs.filter((x) => x.v);
      if (v.length < 3) return;
      for (const x of v) {
        const mid = median(v.filter((o) => o !== x).map((o) => Math.abs(o.v)));
        if (Math.max(Math.abs(x.v) / mid, mid / Math.abs(x.v)) >= 100) out.push(`${x.name} ${name} ${fmt(x.v, dec)}: 다른 값들과 ${times(x.v, mid)}배 차이`);
      }
    };
    if (T.id === 'trend') {
      for (const it of m.items) {
        if (it.pct) continue;
        let p = -1;
        it.values.forEach((v, i) => {
          if (!v) return;
          if (p >= 0 && Math.max(Math.abs(v / it.values[p]), Math.abs(it.values[p] / v)) >= 10) {
            out.push(`${it.name}: ${m.periods[p]} ${fmt(it.values[p], it.dec)} → ${m.periods[i]} ${fmt(v, it.dec)} (${times(v, it.values[p])}배 차이)`);
          }
          p = i;
        });
      }
    } else if (T.id === 'compare') {
      for (const x of m.metrics) if (!x.pct) far(x.name, x.values.map((v, i) => ({ name: m.subjects[i], v })), x.dec);
    } else if (T.id === 'cashflow') {
      far('수입', m.rows.map((r) => ({ name: r.name, v: r.inn })), m.dec);
      far('지출', m.rows.map((r) => ({ name: r.name, v: r.out })), m.dec);
    } else if (T.id === 'plan-actual') {
      for (const x of m.groups.flatMap((g) => g.items)) {
        if (x.plan && x.actual && Math.max(Math.abs(x.plan / x.actual), Math.abs(x.actual / x.plan)) >= 10) out.push(`${x.name}: 계획 ${fmt(x.plan, m.dec)}, 실적 ${fmt(x.actual, m.dec)} (${times(x.plan, x.actual)}배 차이)`);
      }
    }
    return out;
  }

  /** 자료에 적힌 합계 대 표에서 다시 더한 값 */
  function compareTotal(name, wantRaw, parts) {
    const w = C.parseNumber(wantRaw);
    const ps = parts.map((p) => ({ sign: p.sign, n: C.parseNumber(p.raw) }));
    const blank = ps.filter((p) => p.n.kind === 'blank').length;
    if (w.kind !== 'num' || w.pct || !ps.length || ps.some((p) => p.n.kind === 'bad' || p.n.pct)) return { status: 'skip', text: `${name}: 합계를 대조하지 못했습니다` };
    const got = C.sum(ps.map((p) => (p.n.kind === 'num' ? p.sign * p.n.value : 0)));
    const dec = Math.max(w.dec, ...ps.map((p) => p.n.dec || 0));
    const gap = C.clean(got - w.value);
    const head = `${name}: 자료의 합계 ${fmt(w.value, w.dec)}, 표에서 더한 값 ${fmt(got, dec)}`;
    if (!gap) return { status: 'ok', text: head };
    // 항목마다 반올림한 자료는 마지막 자리에서 항목 수의 절반까지 어긋날 수 있다
    const slack = ((ps.length - blank + 1) * 0.5) / Math.pow(10, dec);
    const tail = `, 차이 ${fmt(gap, dec, { sign: true })}`;
    if (blank) return { status: 'blank', text: `${head}${tail}. 빈칸 ${blank}개를 채우면 맞는지 보세요` };
    return Math.abs(gap) <= slack + 1e-9 ? { status: 'round', text: head + tail + ' (반올림 차이일 수 있음)' } : { status: 'bad', text: head + tail };
  }

  function review(T, grid, model) {
    const doc = grid.doc;
    const [c0, ...cols] = grid.cols;
    const nameOf = (r) => oneLine(r.cells[c0.i]);
    const rows = grid.rows.filter((r) => !C.isTotal(nameOf(r)));
    const totalRows = grid.rows.filter((r) => C.isTotal(nameOf(r)));
    const col = (n) => grid.cols.find((c) => key(c.name) === key(n));
    const at = (r, c) => r.cells[c.i] || '';
    const checks = [];
    const warnings = [];
    // 지출은 표에 양수로 옮기지만 AI가 합계는 자료의 괄호나 -를 그대로 둘 때가 있다. 표의 지출이 모두 양수일 때만 부호를 맞춘다.
    const unsign = (t, parts) => {
      const w = C.parseNumber(t.want);
      const flip = T.id === 'cashflow' && key(t.col) === '지출' && !t.items && w.kind === 'num' && w.value < 0 && parts.every((p) => !(C.parseNumber(p.raw).value < 0));
      return flip ? String(-w.value) : t.want;
    };

    for (const t of doc.totals) {
      const label = `${t.col}${t.items ? ` (${t.items})` : ''}`;
      const c = col(t.col);
      if (T.id === 'checklist') {
        const w = C.parseNumber(t.want);
        checks.push(w.kind === 'num' ? { status: w.value === rows.length ? 'ok' : 'bad', text: `업무 수: 자료 ${fmt(w.value)}건, 표 ${fmt(rows.length)}건` } : { status: 'skip', text: `${label}: 건수를 대조하지 못했습니다` });
        continue;
      }
      let parts = null;
      if (c && t.items) {
        const seg = (' + ' + t.items.replace(/[−–]/g, '-').replace(/^([+-]) ?/, ' $1 ')).split(/\s+([+-])\s+/).slice(1);
        parts = [];
        for (let i = 0; i + 1 < seg.length + 1; i += 2) {
          if (!oneLine(seg[i + 1])) continue;
          const r = grid.rows.find((x) => key(nameOf(x)) === key(seg[i + 1]));
          if (!r) { parts = null; break; }
          parts.push({ sign: seg[i] === '-' ? -1 : 1, raw: at(r, c) });
        }
      } else if (c) parts = rows.map((r) => ({ sign: 1, raw: at(r, c) }));
      checks.push(parts ? compareTotal(label, unsign(t, parts), parts) : { status: 'skip', text: `${label}: 표에 없는 이름이라 합계를 대조하지 못했습니다` });
    }
    // 붙여넣은 표의 마지막 줄이 합계면 그것도 대조한다. 비교 표는 평균·비율 열이 섞여 제외.
    const kinds = col('구분') ? new Set(rows.map((r) => oneLine(at(r, col('구분'))))).size : 1;
    if (['trend', 'cashflow', 'plan-actual'].includes(T.id) && totalRows.length === 1 && grid.rows[grid.rows.length - 1] === totalRows[0] && rows.length > 1 && kinds === 1) {
      const pct = (r, c) => C.parseNumber(at(r, c)).pct;
      for (const c of cols) if (C.parseNumber(at(totalRows[0], c)).kind === 'num' && !rows.some((r) => pct(r, c))) checks.push(compareTotal(`${c.name} ${nameOf(totalRows[0])}`, at(totalRows[0], c), rows.map((r) => ({ sign: 1, raw: at(r, c) }))));
    }

    const numeric = T.id === 'checklist' ? [] : rows.flatMap((r) => cols.filter((c) => C.parseNumber(at(r, c)).kind === 'num').map((c) => ({ r, c, n: C.parseNumber(at(r, c)) })));
    if (doc.evidence.length) {
      const seen = new Set();
      for (const e of doc.evidence) {
        if (!/\d/.test(e.value) || C.isTotal(e.row) || /^(합계|소계|총계)/.test(e.row)) continue;
        const hits = numeric.filter((x) => key(nameOf(x.r)) === key(e.row) && key(x.c.name) === key(e.col));
        if (!hits.length) { if (T.id !== 'checklist') warnings.push(`근거에 적힌 “${cut(e.row, 20)} / ${cut(e.col, 16)}”이 표에 없습니다`); continue; }
        const at0 = hits[0];
        const v = C.parseNumber(toUnit(e.value, C.splitUnit(at0.c.name).unit || C.splitUnit(nameOf(at0.r)).unit || doc.info.unit) || e.value);
        const same = hits.find((x) => v.kind === 'num' && x.n.value === v.value && x.n.pct === v.pct);
        if (!same) warnings.push(`${cut(e.row, 20)} ${cut(e.col, 16)}: 표는 ${oneLine(at(hits[0].r, hits[0].c))}, 근거는 ${cut(e.value, 24) || '빈칸'}`);
        if (e.at) hits.forEach((x) => seen.add(x));
      }
      const none = numeric.filter((x) => !seen.has(x));
      if (none.length) warnings.push(`출처가 없는 숫자 ${none.length}개: ${none.slice(0, 4).map((x) => `${cut(nameOf(x.r), 14)} ${cut(x.c.name, 12)}`).join(', ')}${none.length > 4 ? ' 등' : ''}`);
    }
    for (const o of outliers(T, model)) warnings.push(`자릿수, 단위, 기간 길이를 확인하세요. ${o}`);

    const blanks = rows.flatMap((r) => cols.filter((c) => !oneLine(at(r, c))).map((c) => `${cut(nameOf(r), 14)} ${cut(c.name, 12)}`));
    const names = cols.map((c) => cut(c.name, 14));
    const facts = [
      ['행', `${rows.length}개 (${cut(nameOf(rows[0] || grid.rows[0]), 16)}${rows.length > 1 ? ` … ${cut(nameOf(rows[rows.length - 1]), 16)}` : ''})`],
      ['열', `${cols.length}개 (${names.length > 6 ? [...names.slice(0, 3), '…', names[names.length - 1]].join(', ') : names.join(', ')})`],
      ['빈칸', blanks.length ? `${blanks.length}개 (${blanks.slice(0, 4).join(', ')}${blanks.length > 4 ? ' 등' : ''})` : '없음'],
    ];
    const moved = doc.converted.filter((x) => x.from.replace(/[^\d.]/g, '') !== x.to.replace(/[^\d.]/g, ''));
    const list = (n) => moved.slice(0, n).map((x) => `${cut(x.name, 24)} ${x.from} → ${x.to}`).join(', ') + (moved.length > n ? ` 외 ${moved.length - n}개` : '');
    if (moved.length) facts.push(['단위 맞춤', list(6)]);
    if (totalRows.length) facts.push(['합계 행', `${totalRows.length}개`]);
    const bad = checks.filter((c) => c.status === 'bad');
    return {
      facts, checks, warnings, questions: doc.questions, evidence: doc.evidence,
      attention: bad.length + warnings.length + doc.questions.length + checks.filter((c) => c.status === 'skip' || c.status === 'blank').length,
      // 저장한 문서를 받는 사람도 알아야 하는 것만 보고 화면에 남긴다
      notices: [...doc.notices, ...(moved.length ? [`적힌 단위가 달라 맞춘 값: ${list(6)}`] : []), ...bad.map((c) => `합계가 자료와 다릅니다. ${c.text}`), ...doc.questions.map((q) => `확인 필요: ${q}`)],
    };
  }

  const ORDER = ['bad', 'blank', 'skip', 'round', 'ok'];
  const MARK = { ok: '맞음', round: '반올림 차이', bad: '다름', blank: '빈칸 있음', skip: '대조 못 함' };
  function renderReview(v, unit) {
    const li = (list) => html`${list.map((s) => html`<li>${s}</li>`)}`;
    return html`<dl>${[...v.facts, ['단위', unit || '미입력']].map(([k, t]) => html`<div><dt>${k}</dt><dd>${t}</dd></div>`)}</dl>
${v.checks.length ? html`<h4>합계 대조</h4><ul class="checks">${v.checks.slice().sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status)).map((c) => html`<li class="ck-${c.status}"><b>${MARK[c.status]}</b> ${c.text}</li>`)}</ul>` : ''}
${v.warnings.length ? html`<h4>확인할 숫자</h4><ul>${li(v.warnings)}</ul>` : ''}
${v.questions.length ? html`<h4>AI가 확인을 부탁한 것</h4><ul>${li(v.questions)}</ul>` : ''}`;
  }
  const renderEvidence = (list) => html`<table><thead><tr><th scope="col">행</th><th scope="col">열</th><th scope="col" class="r">값</th><th scope="col">자료의 위치</th></tr></thead><tbody>${list.map((e) => html`<tr><th scope="row">${e.row}</th><td>${e.col}</td><td class="r">${e.value}</td><td class="at">${e.at || '없음'}</td></tr>`)}</tbody></table>`;

  Object.assign(C, { parseDoc, review, renderReview, renderEvidence });
  if (typeof module === 'object' && module.exports) module.exports = C;
})(globalThis);
