/* 계획 대비 실적. 비용은 초과가 불리 */
(function (root) {
  'use strict';
  const C = root.TplCore || require('./core.js');
  const { html, fmt } = C;
  const KINDS = { 수익: '수익', 매출: '수익', 수입: '수익', 이익: '수익', 비용: '비용', 원가: '비용', 지출: '비용' };
  const GROUPS = ['수익', '비용', ''];

  /** 차이 = 실적 - 계획. 구분이 없으면 유리·불리를 추측하지 않는다. */
  function judge(kind, plan, actual) {
    if (plan == null || actual == null) return { diff: null, rate: { kind: 'none', label: '–' }, verdict: '자료 없음', tone: '' };
    const diff = C.clean(actual - plan);
    const rate = plan > 0 ? { kind: 'pct', value: C.round1((actual / plan) * 100) } : { kind: 'na', label: '비교 불가' };
    if (diff === 0) return { diff, rate, verdict: '계획과 같음', tone: '' };
    const over = diff > 0 ? '초과' : '미달';
    if (!kind) return { diff, rate, verdict: over, tone: '' };
    const good = kind === '비용' ? diff < 0 : diff > 0;
    return { diff, rate, verdict: `${kind === '비용' && diff < 0 ? '절감' : over} · ${good ? '유리' : '불리'}`, tone: good ? 'good' : 'bad' };
  }

  const rateName = (kind) => (kind === '비용' ? '집행률' : '달성률');
  /** 표는 한 열에 두 가지가 섞이므로 머리글에 함께 적는다 */
  function rateHead(m) {
    const cost = m.groups.filter((g) => g.kind === '비용').length;
    const mixed = cost && cost < m.groups.length;
    return Object.assign({ label: rateName(cost && !mixed ? '비용' : ''), right: true }, mixed ? { sub: '비용은 집행률', csv: '달성률(비용은 집행률)' } : {});
  }

  const T = {
    id: 'plan-actual',
    name: '계획 대비 실적',
    guide: '머리글이 항목, 계획, 실적인 표를 붙여넣으세요. “구분” 열에 수익 또는 비용을 적으면 유리·불리까지 표시합니다. 비용은 계획을 넘으면 불리입니다.',
    judge,
    sample: {
      text: ['항목\t구분\t계획\t실적', '제품 매출\t수익\t9,200\t9,780', '용역 매출\t수익\t2,400\t2,150', '재료비\t비용\t4,100\t4,460', '인건비\t비용\t3,300\t3,240', '임차료\t비용\t720\t720', '광고선전비\t비용\t450\t610', '연구개발비\t비용\t380\t'].join('\n'),
      meta: { title: '가상상사 연간 계획 대비 실적', unit: '백만원', asOf: '2026-12-31', source: '가상 예산 관리표', desc: '제품 매출은 계획을 넘었지만 재료비와 광고선전비도 함께 초과했습니다. 연구개발비 실적은 집계 전입니다.' },
    },
    compute(grid, state) {
      const f = C.findCols(grid, [
        { key: 'plan', label: '계획', names: ['계획', '계획액', '계획금액', '예산', '예산액', '목표', '목표액'], required: true },
        { key: 'actual', label: '실적', names: ['실적', '실적액', '실적금액', '실제', '집행', '집행액', '결산'], required: true },
        { key: 'kind', label: '구분', names: ['구분', '유형', '성격'] },
        { key: 'name', label: '항목', names: ['항목', '계정', '계정과목', '과목', '내용', '항목명'], first: true, required: true },
      ]);
      if (f.errors.length) return { errors: f.errors };
      const u = C.amountUnit([f.map.plan, f.map.actual], state.meta.unit);
      const errors = [...u.errors];
      const dashes = [];
      let dec = 0;
      let items = grid.rows.map((r) => {
        const n = C.cell(r, f.map.name);
        const name = C.oneLine(n.raw);
        if (!name) errors.push(C.err(n.row, n.col, n.name, '항목 이름이 비어 있습니다'));
        const get = (col) => {
          const s = C.parseSeries([C.cell(r, col)], '');
          errors.push(...s.errors);
          dashes.push(...s.dashes);
          if (s.pct) errors.push(C.err(r.no, col.i + 1, col.name, '%가 아니라 금액이어야 합니다', r.cells[col.i]));
          dec = Math.max(dec, s.dec);
          return s.values[0];
        };
        const plan = get(f.map.plan);
        const actual = get(f.map.actual);
        let kind = '';
        if (f.map.kind) {
          const k = C.cell(r, f.map.kind);
          const word = C.oneLine(k.raw).replace(/\s/g, '');
          if (word && !Object.hasOwn(KINDS, word)) errors.push(C.err(k.row, k.col, k.name, '구분은 수익 또는 비용으로 적어 주세요', k.raw));
          else kind = word ? KINDS[word] : '';
        }
        return { name, kind, plan, actual };
      });
      if (errors.length) return { errors };
      const notices = [...f.notices, ...u.notices];
      const all = items.length;
      items = items.filter((x) => !C.isTotal(x.name));
      if (items.length < all) notices.push(`합계 행 ${all - items.length}개는 두 번 더하지 않도록 뺐습니다.`);
      if (!items.length) return { errors: [{ message: '합계 행만 있고 항목이 없습니다.' }] };
      if (items.some((x) => !x.kind)) notices.push('구분이 없는 항목은 초과·미달만 표시합니다. 유리·불리를 보려면 “구분” 열에 수익 또는 비용을 적어 주세요.');
      for (const x of items) Object.assign(x, judge(x.kind, x.plan, x.actual));

      const groups = GROUPS.map((kind) => {
        const list = items.filter((x) => x.kind === kind);
        const both = list.filter((x) => x.plan != null && x.actual != null);
        const plan = both.length ? C.sum(both.map((x) => x.plan)) : null;
        const actual = both.length ? C.sum(both.map((x) => x.actual)) : null;
        return Object.assign({ kind, items: list, skipped: list.length - both.length, plan, actual }, judge(kind, plan, actual));
      }).filter((g) => g.items.length);
      const skipped = groups.reduce((n, g) => n + g.skipped, 0);
      if (skipped) notices.push(`계획이나 실적이 빈 ${skipped}개 항목은 합계에서 양쪽 모두 뺐습니다.`);
      return { errors: [], model: { groups, dec, unit: u.unit }, notices: [...notices, ...C.dashNotice(dashes)] };
    },
    summary(m) {
      const f = (v, o) => fmt(v, m.dec, o);
      return html`<ul class="totals">${m.groups.map((g) => html`<li><b>${g.kind ? g.kind + ' 합계' : '합계'}</b> 계획 ${f(g.plan)} → 실적 <strong>${f(g.actual)}</strong> <span class="tag ${g.tone}">${g.diff == null ? '' : f(g.diff, { sign: true }) + ' '}${g.verdict}</span></li>`)}</ul>`;
    },
    chart(m, state, width) {
      const word = (x) => (x.tone === 'bad' ? ' 불리' : x.tone === 'good' ? ' 유리' : '');
      const bars = (g) => g.items.map((x) => ({
        name: x.name, value: x.actual, marker: x.plan, cls: x.actual < 0 ? 'bar-neg' : x.tone === 'bad' ? 'bar-bad' : 'bar',
        text: x.actual == null ? '실적 빈칸' : (x.rate.kind === 'pct' ? `${fmt(x.rate.value, 1)}%` : fmt(x.actual, m.dec)) + word(x),
      }));
      const basis = m.groups.flatMap(bars); // 수익과 비용이 같은 축척을 쓴다
      const has = (f) => m.groups.some((g) => g.items.some(f));
      return html`${m.groups.map((g) => html`<section class="group">${g.kind ? html`<h3>${g.kind} <small class="sub">${g.kind === '비용' ? '계획을 넘으면 불리' : '계획을 넘으면 유리'} · 오른쪽 숫자는 ${rateName(g.kind)}</small></h3>` : ''}${C.hbars(
        bars(g),
        { width, basis, label: `${g.kind || '항목'}별 실적 막대와 계획 표시선. 값은 아래 표에 있습니다.` })}</section>`)}
<p class="legend"><span class="sw sw-main"></span>실적 ${has((x) => x.tone === 'bad') ? html`<span class="sw sw-bad"></span>실적(불리) ` : ''}${has((x) => x.actual < 0) ? html`<span class="sw sw-neg"></span>음수(빗금) ` : ''}<span class="sw sw-mark"></span>계획 · ${m.groups.length > 1 ? '모든 묶음의 막대 축척이 같습니다 · ' : ''}오른쪽 숫자는 실적 ÷ 계획(계획이 0 이하면 실적 금액) · 단위: ${m.unit || '미입력'}</p>`;
    },
    table(m) {
      const n = (v, o) => C.num(v, m.dec, o);
      const row = (name, x, cls) => ({ cls, cells: [C.txt(name), C.txt(x.kind), n(x.plan), n(x.actual), n(x.diff, { sign: true }), C.rate(x.rate), C.txt(x.verdict, { cls: x.tone })] });
      const amt = (label) => ({ label, right: true, csv: m.unit ? `${label}(${m.unit})` : label });
      const t = {
        head: [{ label: '항목' }, { label: '구분' }, amt('계획'), amt('실적'), { label: '차이', right: true }, rateHead(m), { label: '판정' }],
        rows: m.groups.flatMap((g) => [...g.items.map((x) => row(x.name, x, '')), row(g.kind ? `${g.kind} 합계` : '합계', g, 'total')]),
      };
      for (const r of t.rows) if (r.cells[5].t === 'num') r.cells[5].sign = false; // 달성률·집행률은 증감이 아니므로 + 표시를 붙이지 않는다
      return t;
    },
  };
  root.TplPage = T;
  if (typeof module === 'object' && module.exports) module.exports = T;
})(globalThis);
