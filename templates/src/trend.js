/* 항목별 기간 추이: 항목 x 기간 */
(function (root) {
  'use strict';
  const C = root.TplCore || require('./core.js');
  const { html, fmt } = C;
  // 이 파일이 내보낸 CSV를 다시 열 때 계산 열을 기간으로 읽지 않는다
  // "2026년(1~10월)", "2026년 3분기 누계"처럼 한 해의 일부만 담은 이름
  const PART = /누계|누적|\d ?[~∼–-] ?\d+ ?월/;
  const DERIVED = /^(직전 대비 증감|전체 기간 증감)/;

  const T = {
    id: 'trend',
    name: '기간별 추이',
    guide: '첫 열에 항목, 첫 줄에 기간(연도·분기·월)을 둔 표를 붙여넣으세요. 왼쪽이 과거, 오른쪽이 최근입니다.',
    view: '그래프로 볼 항목',
    sample: {
      text: ['항목\t2022년\t2023년\t2024년\t2025년\t2026년', '매출액\t8,420\t9,150\t9,870\t11,240\t12,680', '매출원가\t5,980\t6,410\t7,020\t7,790\t8,610',
        '판매비와관리비\t2,610\t2,820\t2,730\t2,760\t2,950', '영업이익\t△170\t△80\t120\t690\t1,120', '영업이익률\t△2.0%\t△0.9%\t1.2%\t6.1%\t8.8%', '신사업 매출\t\t\t0\t310\t740'].join('\n'),
      meta: { title: '가상상사 5개년 손익 추이', unit: '백만원', asOf: '2026-12-31', source: '가상 결산 자료', desc: '매출액이 2022년부터 해마다 늘었습니다. 영업이익 등 다른 항목은 “그래프로 볼 항목”에서 고릅니다.' },
    },
    compute(grid) {
      const notices = [];
      let cols = grid.cols.slice(1);
      const derived = cols.filter((c) => DERIVED.test(c.name));
      if (derived.length) {
        cols = cols.filter((c) => !derived.includes(c));
        notices.push('이미 계산된 증감 열은 빼고 다시 계산했습니다.');
      }
      if (!cols.length) return { errors: [{ message: '기간 열이 없습니다. 첫 열은 항목, 둘째 열부터 기간이어야 합니다.' }] };
      if (C.isDescending(cols.map((c) => c.name))) {
        cols = cols.slice().reverse();
        notices.push('기간이 최신→과거 순서여서 과거→최신으로 바꿔 놓았습니다.');
      }
      const errors = [];
      const dashes = [];
      const items = grid.rows.map((r) => {
        const raw = C.cell(r, grid.cols[0]);
        const { name, unit } = C.splitUnit(raw.raw);
        if (!name) errors.push(C.err(raw.row, raw.col, raw.name, '항목 이름이 비어 있습니다'));
        const s = C.parseSeries(cols.map((c) => C.cell(r, c)), unit);
        errors.push(...s.errors);
        dashes.push(...s.dashes);
        const v = s.values;
        const last = v[v.length - 1];
        const diff = (a) => (a == null || last == null ? null : C.clean(last - a));
        const multi = v.length > 1;
        return {
          name, unit: s.pct ? '%' : unit, pct: s.pct, dec: s.dec, values: v,
          diff: multi ? diff(v[v.length - 2]) : null,
          lastGrowth: multi && !s.pct ? C.growth(v[v.length - 2], last) : { kind: 'none', label: '–' },
          fullGrowth: multi && !s.pct ? C.growth(v[0], last) : { kind: 'none', label: '–' },
        };
      });
      const part = cols.map((c) => c.name).filter((n) => PART.test(n));
      const uneven = part.length > 0 && part.length < cols.length ? part.join(', ') : '';
      if (uneven) notices.push(`${uneven}은 다른 기간과 길이가 다를 수 있습니다. 증감률을 그대로 비교하지 마세요.`);
      return { errors, model: { periods: cols.map((c) => c.name), items, uneven }, notices: [...notices, ...C.dashNotice(dashes)] };
    },
    viewOptions: (m) => m.items.map((it, i) => ({ value: String(i), label: it.name })),
    pick: (m, state) => m.items[Number(state.view)] || m.items[0],
    unitOf: (it, state) => it.unit || state.meta.unit,

    summary(m, state) {
      const it = T.pick(m, state);
      const n = m.periods.length - 1;
      const suffix = it.pct ? '%' : '';
      const f = (i) => (it.values[i] == null ? '자료 없음' : fmt(it.values[i], it.dec, { suffix }));
      if (!n) return html`<p class="lead"><b>${it.name}</b> ${m.periods[0]} <strong>${f(0)}</strong></p>`;
      // 어느 기간과 견준 값인지 항상 기간 이름으로 적는다
      const versus = (i, g, lead) => {
        const a = it.values[i];
        const b = it.values[n];
        if (a == null || b == null) return '';
        return `${lead}${C.cut(m.periods[i], 20)} 대비 ${it.pct ? fmt(C.clean(b - a), it.dec, { sign: true, suffix: '%p' }) : C.growthText(g)}`;
      };
      const tail = [n > 1 ? versus(0, it.fullGrowth, '전체 기간: ') : '', versus(n - 1, it.lastGrowth, n > 1 ? '직전 기간: ' : '')].filter(Boolean);
      return html`<p class="lead"><b>${it.name}</b> ${m.periods[0]} ${f(0)} → ${m.periods[n]} <strong>${f(n)}</strong>${tail.map((t) => html` <span class="tail">${t}</span>`)}${m.uneven ? html` <span class="tail warn">기간 길이가 달라 증감 비교 주의</span>` : ''}</p>`;
    },
    chart(m, state, width) {
      const it = T.pick(m, state);
      const W = Math.max(280, width);
      const H = W < 560 ? 250 : 320;
      const s = C.scale(it.values);
      const x0 = C.axisWidth(s);
      const x1 = W - 14;
      const foot = s.lo < 0 ? 54 : 34; // 음수 값은 점 아래에 적으므로 기간 이름과의 사이를 더 띄운다
      const y = (v) => H - foot - ((v - s.lo) / (s.hi - s.lo)) * (H - 28 - foot);
      const slot = (x1 - x0) / m.periods.length;
      const xs = m.periods.map((_, i) => x0 + slot * (i + 0.5));
      // 값 글자: 마지막 → 처음 → 나머지 순으로, 겹치지 않는 것만
      const n = it.values.length;
      const placed = [];
      const labels = [n - 1, 0, ...it.values.keys()].filter((i, k, a) => a.indexOf(i) === k && it.values[i] != null).map((i) => {
        const v = it.values[i];
        const t = C.short(v, it.dec, { suffix: it.pct ? '%' : '' });
        const half = C.textWidth(t, 13) / 2;
        const cx = Math.max(x0 + half, Math.min(W - half, xs[i]));
        if (placed.some((p) => Math.abs(p.cx - cx) < p.half + half + 6)) return '';
        placed.push({ cx, half });
        return html`<text class="val" x="${C.px(cx)}" y="${C.px(v < 0 ? y(v) + 20 : y(v) - 11)}" text-anchor="middle">${t}</text>`;
      });
      const blanks = it.values.filter((v) => v == null).length;
      return html`<svg viewBox="0 0 ${C.px(W)} ${H}" width="100%" role="img" aria-label="${it.name} 기간별 꺾은선 그래프. 값은 아래 표에 있습니다.">${C.yAxis(s, y, x0, x1)}
<path class="line" d="${C.linePath(xs, it.values, y)}"/>${it.values.map((v, i) => v == null ? '' : html`<circle class="${v < 0 ? 'dot neg' : 'dot'}" cx="${C.px(xs[i])}" cy="${C.px(y(v))}" r="4.5"><title>${m.periods[i]}: ${fmt(v, it.dec)}</title></circle>`)}${labels}${C.xLabels(m.periods, xs, slot, H - 10, W)}</svg>
<p class="legend">단위: ${T.unitOf(it, state) || '미입력'}${s.lo < 0 ? ' · 속이 빈 점은 음수' : ''}${blanks ? ` · 빈칸 ${blanks}개 기간은 선을 잇지 않음` : ''}</p>`;
    },
    spark(it) {
      const s = C.scale(it.values);
      const n = it.values.length;
      const xs = it.values.map((_, i) => (n === 1 ? 45 : 5 + (i * 80) / (n - 1)));
      const y = (v) => 23 - ((v - s.lo) / (s.hi - s.lo)) * 18;
      return html`<svg class="spark" viewBox="0 0 90 28" width="90" height="28" aria-hidden="true"><path class="zero" d="M2 ${C.px(y(0))}H88"/><path class="line" d="${C.linePath(xs, it.values, y)}"/>${it.values[n - 1] == null ? '' : html`<circle class="end" cx="${C.px(xs[n - 1])}" cy="${C.px(y(it.values[n - 1]))}" r="2.5"/>`}</svg>`;
    },
    table(m, state) {
      const multi = m.periods.length > 1;
      const sel = T.pick(m, state);
      const head = [{ label: '항목' }, { label: '흐름', noCsv: true }, ...m.periods.map((p) => ({ label: p, right: true }))];
      if (multi) {
        const last = m.periods.length - 1;
        const col = (label, i) => { const sub = `${m.periods[i]}→${m.periods[last]}`; return { label, sub, csv: `${label}(${sub})`, right: true }; };
        head.push(col('직전 대비 증감', last - 1), col('직전 대비 증감률', last - 1), col('전체 기간 증감률', 0));
      }
      const rows = m.items.map((it) => ({
        cls: it === sel ? 'on' : '',
        cells: [
          C.txt(it.name, { sub: it.unit, csv: it.unit ? `${it.name}(${it.unit})` : it.name }),
          C.txt('', { html: T.spark(it) }),
          ...it.values.map((v) => C.num(v, it.dec, { suffix: it.pct ? '%' : '' })),
          ...(multi ? [C.num(it.diff, it.dec, { sign: true, suffix: it.pct ? '%p' : '' }), C.rate(it.lastGrowth), C.rate(it.fullGrowth)] : []),
        ],
      }));
      return { head, rows };
    },
  };
  root.TplPage = T;
  if (typeof module === 'object' && module.exports) module.exports = T;
})(globalThis);
