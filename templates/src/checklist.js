/* 체크리스트·진행 현황 */
(function (root) {
  'use strict';
  const C = root.TplCore || require('./core.js');
  const { html, fmt } = C;
  const WORDS = {
    완료: ['완료', '종료', '끝', '완', 'o', 'done', '완료됨'],
    진행: ['진행', '진행중', '작업중', '처리중', '하는중', 'ing'],
    대기: ['대기', '예정', '미착수', '시작전', '준비', '준비중', '대기중'],
    보류: ['보류', '중단', '중지'],
  };
  const STATUS = ['완료', '진행', '대기', '보류', '기타', '상태 없음'];
  const NO_DUE = /^(상시|수시|미정|-|없음)$/;
  const statusOf = (raw) => {
    const w = C.oneLine(raw).replace(/\s/g, '').toLowerCase();
    if (!w) return '상태 없음';
    return Object.keys(WORDS).find((k) => WORDS[k].includes(w)) || '기타';
  };

  const T = {
    id: 'checklist',
    name: '체크리스트·진행 현황',
    guide: '머리글이 업무, 담당, 기한, 상태, 메모인 표를 붙여넣으세요. 상태는 완료·진행·대기·보류로 적습니다. 기준일보다 기한이 앞서고 완료가 아니면 지연입니다.',
    needsDate: true,
    view: '정렬',
    sample: {
      text: ['업무\t담당\t기한\t상태\t메모', '매출채권 잔액 확인서 발송\t담당 A\t2027-01-05\t완료\t', '재고 실사 일정 확정\t담당 B\t2027-01-08\t완료\t실사 장소 2곳', '미지급비용 명세 정리\t담당 A\t2027-01-12\t진행\t', '감가상각비 검토\t담당 C\t2027-01-13\t대기\t"내용연수 변경분\n따로 확인"',
        '법인카드 증빙 취합\t담당 B\t2027-01-15\t진행\t부서 3곳 남음', '퇴직급여 추계액 산정\t담당 C\t2027-01-20\t대기\t', '주석 초안 작성\t담당 A\t2027-01-28\t대기\t', '결산 일정표 보완\t담당 B\t\t보류\t기한 다시 정하기'].join('\n'),
      meta: { title: '가상상사 연말 결산 준비 현황', unit: '건', asOf: '2027-01-14', source: '가상 결산 일정표', desc: '기한이 지난 두 건을 먼저 끝내야 합니다.' },
    },
    compute(grid, state) {
      const f = C.findCols(grid, [
        { key: 'owner', label: '담당', names: ['담당', '담당자', '담당부서', '책임자'] },
        { key: 'due', label: '기한', names: ['기한', '마감', '마감일', '기한일', '완료예정일', '예정일', '납기'] },
        { key: 'status', label: '상태', names: ['상태', '진행상태', '진행상황', '진행', '진행현황'], required: true },
        { key: 'memo', label: '메모', names: ['메모', '비고', '참고', '특이사항'] },
        { key: 'task', label: '업무', names: ['업무', '업무명', '할일', '항목', '내용', '작업', '체크항목'], first: true, required: true },
      ]);
      if (f.errors.length) return { errors: f.errors };
      const errors = [];
      const notices = f.notices.slice();
      let asOf = null;
      if (state.meta.asOf) {
        const d = C.parseDate(state.meta.asOf);
        if (d) asOf = d.iso;
        else errors.push({ message: `기준일 “${C.cut(state.meta.asOf, 24)}”을 날짜로 읽을 수 없습니다. 2026-12-31처럼 적어 주세요.` });
      } else notices.push('기준일이 비어 있어 지연 여부를 계산하지 않았습니다.');
      let noYear = 0;
      const other = new Set();
      const items = grid.rows.map((r, idx) => {
        const get = (k) => (f.map[k] ? r.cells[f.map[k].i] || '' : '').trim();
        const task = C.oneLine(get('task'));
        if (!task) errors.push(C.err(r.no, f.map.task.i + 1, f.map.task.name, '업무 이름이 비어 있습니다'));
        const status = statusOf(get('status'));
        if (status === '기타') other.add(C.oneLine(get('status')));
        const rawDue = C.oneLine(get('due'));
        let due = null;
        if (rawDue && !NO_DUE.test(rawDue)) {
          const d = C.parseDate(rawDue, asOf && asOf.slice(0, 4));
          if (d) { due = d.iso; if (d.noYear) noYear++; }
          else errors.push(C.err(r.no, f.map.due.i + 1, f.map.due.name, '날짜로 읽을 수 없습니다. 2026-12-31처럼 연도까지 적어 주세요', rawDue));
        }
        const left = due && asOf ? C.daysBetween(asOf, due) : null;
        return { idx, task, owner: C.oneLine(get('owner')), due, dueText: due || rawDue, left, status, statusText: C.oneLine(get('status')) || '상태 없음', memo: get('memo'), late: status !== '완료' && left != null && left < 0 };
      });
      if (errors.length) return { errors };
      if (noYear) notices.push(`연도가 없는 기한 ${noYear}건은 기준일의 연도(${asOf.slice(0, 4)}년)로 읽었습니다. 해가 바뀌는 업무는 연도까지 적어 주세요.`);
      if (other.size) notices.push(`정해진 상태가 아니어서 “기타”로 센 말: ${[...other].slice(0, 5).map((s) => C.cut(s, 12)).join(', ')}`);
      const tally = (list) => STATUS.map((s) => list.filter((x) => x.status === s).length);
      const names = [...new Set(items.map((x) => x.owner))];
      const owners = f.map.owner ? names.map((n) => { const l = items.filter((x) => x.owner === n); return { name: n || '담당 없음', counts: tally(l), total: l.length, late: l.filter((x) => x.late).length, lates: tally(l.filter((x) => x.late)) }; }) : [];
      const counts = tally(items);
      return { errors: [], notices, model: { items, owners, counts, total: items.length, late: items.filter((x) => x.late).length, lates: tally(items.filter((x) => x.late)), rate: C.round1((counts[0] / items.length) * 100), asOf } };
    },
    viewOptions: () => [{ value: '', label: '붙여넣은 순서' }, { value: 'due', label: '기한 빠른 순' }, { value: 'late', label: '지연 먼저' }],
    order(m, state) {
      const due = (x) => x.due || '9999';
      const by = { due: (a, b) => (due(a) < due(b) ? -1 : due(a) > due(b) ? 1 : a.idx - b.idx) };
      by.late = (a, b) => b.late - a.late || (a.late ? by.due(a, b) : a.idx - b.idx);
      return Object.hasOwn(by, state.view) ? m.items.slice().sort(by[state.view]) : m.items;
    },
    summary: (m, state) => html`<p class="lead">전체 ${fmt(m.total)}${state.meta.unit || '건'} 중 완료 <strong>${fmt(m.counts[0])}${state.meta.unit || '건'}(${fmt(m.rate, 1)}%)</strong>${m.asOf ? html`<span class="tail ${m.late ? 'warn' : ''}">기준일 현재 지연 ${fmt(m.late)}${state.meta.unit || '건'}</span>` : ''}</p>`,
    chart(m, state, width) {
      const W = Math.max(280, width);
      const wide = W >= 560;
      const lines = [{ name: '전체', counts: m.counts, total: m.total, late: m.late, lates: m.lates, big: true }, ...m.owners];
      const labelW = wide ? Math.min(180, Math.max(...lines.map((l) => C.textWidth(l.name, 13)))) + 14 : 0;
      const info = (l) => `완료 ${l.counts[0]}/${l.total}${l.late ? ` · 지연 ${l.late}` : ''}`;
      const infoW = Math.max(...lines.map((l) => C.textWidth(info(l), 13))) + 12;
      const barW = wide ? W - labelW - infoW : W;
      let y = 0;
      const body = lines.map((l) => {
        const h = l.big ? 26 : 20;
        const y0 = y + (wide ? 4 : 20);
        y = y0 + h + (l.big ? 18 : 14);
        let x = labelW;
        const segs = l.counts.map((n, i) => {
          if (!n) return '';
          const w = (n / l.total) * barW;
          const s = html`<rect class="st st${i}" x="${C.px(x)}" y="${y0}" width="${C.px(w)}" height="${h}"><title>${l.name} ${STATUS[i]} ${n}건${l.lates[i] ? ` (지연 ${l.lates[i]}건)` : ''}</title></rect>${
            l.lates[i] ? html`<rect class="late-bar" x="${C.px(x)}" y="${y0 + h + 2}" width="${C.px((l.lates[i] / l.total) * barW)}" height="4"/>` : ''}${
            C.textWidth(`${STATUS[i]} ${n}`, 13) + 10 <= w ? html`<text class="seg seg${i}" x="${C.px(x + w / 2)}" y="${y0 + h / 2 + 5}" text-anchor="middle">${STATUS[i]} ${n}</text>` : ''}`;
          x += w;
          return s;
        });
        const ty = wide ? y0 + h / 2 + 5 : y0 - 6;
        return html`<text class="name" x="0" y="${ty}">${C.fit(l.name, wide ? labelW - 12 : W - infoW, 13)}</text>${segs}<text class="val" x="${C.px(W)}" y="${ty}" text-anchor="end">완료 ${l.counts[0]}/${l.total}${l.late ? html`<tspan class="late-text"> · 지연 ${l.late}</tspan>` : ''}</text>`;
      });
      return html`<svg viewBox="0 0 ${C.px(W)} ${y}" width="100%" role="img" aria-label="전체와 담당별 진행 상태 막대. 값은 아래 표에 있습니다."><defs><pattern id="p-hold" width="6" height="6" patternUnits="userSpaceOnUse"><rect class="p-bg2" width="6" height="6"/><circle class="p-fg2" cx="3" cy="3" r="1.4"/></pattern></defs>${body}</svg>
<p class="legend">${STATUS.map((s, i) => (m.counts[i] ? html`<span class="key"><svg width="14" height="12" aria-hidden="true"><rect class="st st${i}" x="1" y="1" width="12" height="10"/></svg>${s} ${m.counts[i]}</span> ` : ''))}${m.late ? html`<span class="key"><svg width="14" height="12" aria-hidden="true"><rect class="late-bar" x="0" y="6" width="14" height="4"/></svg>막대 아래 붉은 밑줄은 지연 ${m.late}</span>` : ''}</p>`;
    },
    table(m, state) {
      const dday = (x) => (x.status === '완료' || x.left == null ? '' : x.left < 0 ? `${-x.left}일 지남` : x.left === 0 ? '오늘까지' : `${x.left}일 남음`);
      return {
        head: ['업무', '담당', '기한', '남은 기간', '상태', '메모'].map((label) => ({ label })),
        rows: T.order(m, state).map((x) => ({
          cls: x.late ? 'late' : x.status === '완료' ? 'done' : '',
          cells: [C.txt(x.task), C.txt(x.owner), C.txt(x.dueText), C.txt(dday(x), { cls: x.late ? 'bad' : '' }), C.txt(x.statusText, { cls: 'status s' + STATUS.indexOf(x.status), mark: x.late ? '지연' : '' }), C.txt(x.memo, { cls: 'memo' })],
        })),
      };
    },
  };
  root.TplPage = T;
  if (typeof module === 'object' && module.exports) module.exports = T;
})(globalThis);
