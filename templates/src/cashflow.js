/* 수입·지출·잔액: 기말 = 기초 + 수입 - 지출 */
(function (root) {
  'use strict';
  const C = root.TplCore || require('./core.js');
  const { html, fmt } = C;

  const T = {
    id: 'cashflow',
    name: '수입·지출·잔액 흐름',
    guide: '머리글이 기간, 수입, 지출인 표를 붙여넣고 기초잔액을 넣으세요. 기말잔액은 기초 + 수입 − 지출로 계산합니다.',
    inputLabel: '기초잔액',
    sample: {
      text: ['기간\t수입\t지출', '1월\t820\t760', '2월\t640\t890', '3월\t910\t1,240', '4월\t580\t930', '5월\t1,460\t850', '6월\t1,120\t790'].join('\n'),
      input: '600',
      meta: { title: '가상상사 상반기 자금 흐름', unit: '백만원', asOf: '2026-06-30', source: '가상 자금일보', desc: '4월에 잔액이 0 아래로 내려갔다가 5월 입금으로 회복했습니다.' },
    },
    compute(grid, state) {
      const f = C.findCols(grid, [
        { key: 'period', label: '기간', names: ['기간', '월', '연월', '년월', '일자', '날짜', '연도', '년도', '분기', '주차'], first: true },
        { key: 'inn', label: '수입', names: ['수입', '수입액', '수입금액', '입금', '입금액', '유입', '현금유입'], required: true },
        { key: 'out', label: '지출', names: ['지출', '지출액', '지출금액', '출금', '출금액', '유출', '현금유출'], required: true },
      ]);
      if (f.errors.length) return { errors: f.errors };
      const u = C.amountUnit([f.map.inn, f.map.out], state.meta.unit);
      const errors = [...u.errors];
      const notices = [...f.notices, ...u.notices];
      const dashes = [];
      const o = C.parseNumber(state.input);
      if (o.kind === 'bad' || o.pct) errors.push({ message: `기초잔액 “${C.cut(state.input, 24)}”: ${o.hint || '금액으로 적어 주세요'}` });
      if (o.kind === 'blank') notices.push('기초잔액을 아직 넣지 않아 0으로 계산했습니다. 기초잔액 칸에 금액을 넣어 주세요.');

      let rows = grid.rows.map((r) => {
        const p = C.cell(r, f.map.period);
        const name = C.oneLine(p.raw);
        if (!name) errors.push(C.err(p.row, p.col, p.name, '기간이 비어 있습니다'));
        const get = (col) => {
          const s = C.parseSeries([C.cell(r, col)], '');
          errors.push(...s.errors);
          dashes.push(...s.dashes);
          if (s.pct) errors.push(C.err(r.no, col.i + 1, col.name, '%가 아니라 금액이어야 합니다', r.cells[col.i]));
          return { v: s.values[0], dec: s.dec };
        };
        const a = get(f.map.inn);
        const b = get(f.map.out);
        return { name, inn: a.v, out: b.v, dec: Math.max(a.dec, b.dec) };
      });
      if (errors.length) return { errors };
      const all = rows.length;
      rows = rows.filter((r) => !C.isTotal(r.name));
      if (rows.length < all) notices.push(`합계 행 ${all - rows.length}개는 두 번 더하지 않도록 뺐습니다.`);
      if (!rows.length) return { errors: [{ message: '합계 행만 있고 기간별 자료가 없습니다.' }] };
      if (C.isDescending(rows.map((r) => r.name))) {
        rows.reverse();
        notices.push('기간이 최신→과거 순서여서 과거→최신으로 바꿔 계산했습니다.');
      }
      const blanks = rows.reduce((n, r) => n + (r.inn == null) + (r.out == null), 0);
      if (blanks) notices.push(`금액이 빈 ${blanks}칸은 오간 돈이 없는 것으로 보고 잔액을 계산했습니다.`);
      if (rows.some((r) => r.out < 0)) notices.push('지출에 음수가 있습니다. 환불처럼 잔액을 늘리는 금액으로 계산했습니다. 지출은 양수로 적는 것이 맞는지 확인해 주세요.');

      const opening = o.kind === 'num' ? o.value : 0;
      let bal = opening;
      for (const r of rows) {
        r.open = bal;
        r.net = C.sum([r.inn, r.out == null ? null : -r.out]);
        bal = r.close = C.clean(bal + r.net);
      }
      const model = {
        rows, opening, closing: bal, unit: u.unit, dec: Math.max(o.dec || 0, ...rows.map((r) => r.dec)),
        totalIn: C.sum(rows.map((r) => r.inn)), totalOut: C.sum(rows.map((r) => r.out)), firstShort: rows.find((r) => r.close < 0) || null,
      };
      return { errors: [], model, notices: [...notices, ...C.dashNotice(dashes)] };
    },
    summary(m) {
      const f = (v) => fmt(v, m.dec);
      const low = m.rows.reduce((a, b) => (b.close < a.close ? b : a));
      return html`<dl class="equation"><div><dt>기초잔액</dt><dd>${f(m.opening)}</dd></div><div><dt><i>+</i> 수입</dt><dd>${f(m.totalIn)}</dd></div><div><dt><i>−</i> 지출</dt><dd>${f(m.totalOut)}</dd></div><div class="result"><dt><i>=</i> 기말잔액</dt><dd>${f(m.closing)}</dd></div></dl>
<p class="lead ${m.firstShort ? 'warn' : ''}">${m.firstShort ? html`<b>잔액 부족:</b> ${m.firstShort.name}에 처음 0 아래로 내려갑니다. ` : ''}가장 낮은 잔액은 ${low.name} <strong>${f(low.close)}</strong></p>`;
    },
    chart(m, state, width) {
      const W = Math.max(280, width);
      const top = W < 560 ? 170 : 210;
      const bot = W < 560 ? 150 : 180;
      const base = top + 26; // 아래 그래프의 시작. 위 그래프의 눈금·최저 글자와 제목이 붙지 않게 띄운다
      const H = base + bot + 34;
      const s1 = C.scale([m.opening, ...m.rows.map((r) => r.close)]);
      const s2 = C.scale(m.rows.flatMap((r) => [r.inn, r.out == null ? null : -r.out]));
      const x0 = Math.max(C.axisWidth(s1), C.axisWidth(s2));
      const x1 = W - 10;
      const y1 = (v) => top - 14 - ((v - s1.lo) / (s1.hi - s1.lo)) * (top - 52);
      const y2 = (v) => base + bot - 6 - ((v - s2.lo) / (s2.hi - s2.lo)) * (bot - 42);
      const slot = (x1 - x0) / m.rows.length;
      const xs = m.rows.map((_, i) => x0 + slot * (i + 0.5));
      const bw = Math.min(26, slot * 0.36);
      const bar = (v, x, cls, t) => (v == null ? '' : html`<rect class="${cls}" x="${C.px(x)}" y="${C.px(Math.min(y2(0), y2(v)))}" width="${C.px(bw)}" height="${C.px(Math.abs(y2(v) - y2(0)))}"><title>${t}</title></rect>`);
      const f = (v) => fmt(v, m.dec);
      // 최저 잔액은 점 아래, 마지막 잔액은 점 위에 적어 둘이 겹치지 않는다
      const end = m.rows.length - 1;
      const low = m.rows.reduce((k, r, i) => (r.close < m.rows[k].close ? i : k), 0);
      const mark = (i, t, dy, cls) => {
        const half = C.textWidth(t, 13) / 2;
        return html`<text class="val ${cls}" x="${C.px(Math.max(x0 + half, Math.min(W - half, xs[i])))}" y="${C.px(y1(m.rows[i].close) + dy)}" text-anchor="middle">${t}</text>`;
      };
      return html`<svg viewBox="0 0 ${C.px(W)} ${H}" width="100%" role="img" aria-label="위는 기말잔액 꺾은선, 아래는 수입과 지출 막대. 값은 아래 표에 있습니다.">
<text class="axis-title" x="0" y="14">기말잔액</text>${C.yAxis(s1, y1, x0, x1)}
<path class="line" d="${C.linePath([x0, ...xs], [m.opening, ...m.rows.map((r) => r.close)], y1)}"/>${m.rows.map((r, i) => html`<circle class="${r.close < 0 ? 'dot neg' : 'dot'}" cx="${C.px(xs[i])}" cy="${C.px(y1(r.close))}" r="4"><title>${r.name} 기말잔액 ${f(r.close)}</title></circle>`)}
${mark(low, `최저 ${C.short(m.rows[low].close, m.dec)}`, 20, 'low')}${low === end ? '' : mark(end, C.short(m.rows[end].close, m.dec), -9, '')}
<text class="axis-title" x="0" y="${base + 14}">수입(위) · 지출(아래)</text>${C.yAxis(s2, y2, x0, x1)}
${m.rows.map((r, i) => [bar(r.inn, xs[i] - bw - 1, 'bar', `${r.name} 수입 ${f(r.inn)}`), bar(r.out == null ? null : -r.out, xs[i] + 1, 'bar-out', `${r.name} 지출 ${f(r.out)}`)])}
${C.xLabels(m.rows.map((r) => r.name), xs, slot, H - 10, W)}</svg>
<p class="legend"><span class="sw sw-main"></span>수입 <span class="sw sw-out"></span>지출(옅은 색) · 속이 빈 점은 잔액이 음수 · 단위: ${m.unit || '미입력'}</p>`;
    },
    table(m) {
      const n = (v, o) => C.num(v, m.dec, o);
      return {
        head: [{ label: '기간' }, ...['기초잔액', '수입', '지출', '순증감', '기말잔액'].map((label) => ({ label, right: true, csv: m.unit && (label === '수입' || label === '지출') ? `${label}(${m.unit})` : label }))],
        rows: [...m.rows.map((r) => ({ cells: [C.txt(r.name), n(r.open), n(r.inn), n(r.out), n(r.net, { sign: true }), n(r.close, { mark: r.close < 0 ? '부족' : '' })] })),
          { cls: 'total', cells: [C.txt('합계'), n(m.opening), n(m.totalIn), n(m.totalOut), n(C.clean(m.totalIn - m.totalOut), { sign: true }), n(m.closing)] }],
      };
    },
  };
  root.TplPage = T;
  if (typeof module === 'object' && module.exports) module.exports = T;
})(globalThis);
