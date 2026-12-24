/* 대상 비교: 대상 x 지표. 지표마다 눈금과 단위가 따로다 */
(function (root) {
  'use strict';
  const C = root.TplCore || require('./core.js');
  const { html, fmt } = C;

  const T = {
    id: 'compare',
    name: '사업장·회사 비교',
    guide: '첫 열에 비교 대상, 첫 줄에 지표를 둔 표를 붙여넣으세요. 지표마다 단위가 다르면 머리글에 “인원(명)”처럼 괄호로 적습니다.',
    view: '정렬 기준',
    sample: {
      text: ['사업장\t매출액(백만원)\t영업이익(백만원)\t영업이익률(%)\t인원(명)\t1인당 매출(백만원)', '가람 사업장\t4,820\t612\t12.7\t38\t126.8', '나래 사업장\t3,640\t△145\t△4.0\t41\t88.8',
        '다온 사업장\t2,910\t233\t8.0\t22\t132.3', '라온 사업장\t1,310\t52\t4.0\t15\t87.3', '마루 사업장(신설)\t\t△96\t\t6\t'].join('\n'),
      meta: { title: '가상상사 사업장별 비교', unit: '', asOf: '2026-12-31', source: '가상 관리회계 자료', desc: '나래와 마루 사업장은 영업손실입니다. 마루 사업장은 매출 자료가 비어 있습니다.' },
    },
    compute(grid) {
      const [subj, ...cols] = grid.cols;
      const errors = [];
      const dashes = [];
      const subjects = grid.rows.map((r) => {
        const c = C.cell(r, subj);
        if (!C.oneLine(c.raw)) errors.push(C.err(c.row, c.col, c.name, '비교 대상 이름이 비어 있습니다'));
        return C.oneLine(c.raw);
      });
      const metrics = cols.map((col) => {
        const { name, unit } = C.splitUnit(col.name);
        const s = C.parseSeries(grid.rows.map((r) => C.cell(r, col)), unit);
        errors.push(...s.errors);
        dashes.push(...s.dashes);
        const xs = s.values.filter((v) => v != null);
        const max = Math.max(...xs);
        const min = Math.min(...xs);
        return { name, unit: s.pct ? '%' : unit, pct: s.pct, dec: s.dec, values: s.values, max: xs.length > 1 && max !== min ? max : null, min: xs.length > 1 && max !== min ? min : null };
      });
      return { errors, model: { corner: subj.name || '대상', subjects, metrics }, notices: C.dashNotice(dashes) };
    },
    viewOptions: (m) => [{ value: '', label: '붙여넣은 순서' }, ...m.metrics.map((x, i) => ({ value: String(i), label: `${x.name} 큰 순` }))],
    order(m, state) {
      const idx = m.subjects.map((_, i) => i);
      const k = state.view === '' ? null : m.metrics[Number(state.view)];
      if (!k) return idx;
      const v = (i) => (k.values[i] == null ? -Infinity : k.values[i]);
      return idx.sort((a, b) => (v(a) === v(b) ? a - b : v(b) > v(a) ? 1 : -1));
    },
    unitOf: (x, state) => x.unit || state.meta.unit,
    mark: (x, v) => (v == null ? '' : v === x.max ? '최대' : v === x.min ? '최소' : ''),

    summary: (m) => html`<p class="lead"><b>${m.corner}</b> <strong>${m.subjects.length}</strong>곳 · 지표 <strong>${m.metrics.length}</strong>개</p>`,
    chart(m, state, width) {
      const n = Math.max(1, Math.min(width >= 1000 ? 3 : 2, Math.floor(width / 330), m.metrics.length));
      const w = (width - (n - 1) * 32) / n;
      const order = T.order(m, state);
      return html`<div class="panels" style="grid-template-columns:repeat(${n},minmax(0,1fr))">${m.metrics.map((x) => html`<section><h3>${x.name} <small class="sub">${T.unitOf(x, state) || '단위 미입력'}</small></h3>${C.hbars(
        order.map((i) => ({ name: m.subjects[i], value: x.values[i], text: x.values[i] == null ? '빈칸' : fmt(x.values[i], x.dec, { suffix: x.pct ? '%' : '' }) })),
        { width: w, label: `${x.name} 가로 막대 비교. 값은 아래 표에 있습니다.` })}</section>`)}</div>
<p class="legend">지표마다 눈금이 다릅니다. 막대 길이는 같은 지표 안에서만 비교하세요.${m.metrics.some((x) => x.values.some((v) => v < 0)) ? ' 기준선 왼쪽 빗금 막대는 음수입니다.' : ''}</p>`;
    },
    table(m, state) {
      return {
        head: [{ label: m.corner }, ...m.metrics.map((x) => ({ label: x.name, sub: T.unitOf(x, state), csv: T.unitOf(x, state) ? `${x.name}(${T.unitOf(x, state)})` : x.name, right: true }))],
        rows: T.order(m, state).map((i) => ({ cells: [C.txt(m.subjects[i]), ...m.metrics.map((x) => C.num(x.values[i], x.dec, { suffix: x.pct ? '%' : '', mark: T.mark(x, x.values[i]) }))] })),
      };
    },
  };
  root.TplPage = T;
  if (typeof module === 'object' && module.exports) module.exports = T;
})(globalThis);
