import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('construction-progress-employment');
const small = (D) => {
  const m = (a, b) => [a, ...Array(11).fill([1, 1, 1]), b];
  D.start = [2024, 12];
  D.kinds = [{ name: '집', group: '건축', amount: m([10, 30, 0], [20, 30, 0]) }, { name: '길', group: '토목', amount: m([0, 0, 0], [0, 0, 0]) }];
  D.employed = [1000, ...Array(11).fill(1000), 900];
};
const cells = (p) => p.$('tbody').querySelectorAll('tr').map((r) => r.children.map((c) => c.textContent));
test('정상: 전년동월비와 발주자 비중', () => {
  const p = open(F, small);
  assert.equal(p.text('basis'), '2025년 12월');             // 2024년 12월에서 열두 달 뒤
  assert.equal(p.text('kVal'), '50억원');
  assert.equal(p.text('kSub'), '전년동월 40억원 대비 ▲ 25.0%'); // 50/40
  assert.equal(p.text('eSub'), '전년동월 1,000명 대비 −100명 (▼ 10.0%)');
  assert.deepEqual(cells(p), [['공공', '20', '40.0%', '▲ 100.0%'], ['민간', '30', '60.0%', '0.0%'], ['민자', '0', '0.0%', '—']]);
});
test('경계: 기성액이 0인 공종은 비중과 증감률을 내지 않는다', () => {
  const p = open(F, small); p.set('kind', '1');
  assert.equal(p.text('kVal'), '0억원');
  assert.deepEqual(cells(p).map((r) => r.slice(2)), [['—', '—'], ['—', '—'], ['—', '—']]);
  assert.equal(p.text('tPct'), '—');
});
test('경계: 비중 반올림 합이 99.9%면 단수 차이를 적는다', () => {
  const p = open(F, (D) => { small(D); D.kinds[0].amount[12] = [7, 7, 7]; }); // 각 33.3%
  assert.match(p.text('tNote'), /99\.9%/);
});
test('막대를 누르면 공종이 바뀌고 다시 누르면 전체로 돌아온다', () => {
  const p = open(F, small), b = () => p.$('bars').querySelector('[data-k="0"]');
  b().click(); assert.match(p.text('kLabel'), /^건축 · 집 기성액/);
  b().click(); assert.match(p.text('kLabel'), /^건설 기성액/);
});
test('DATA: 기본 자료의 한 칸을 바꾸면 합계가 그만큼 바뀐다', () => {
  const n = (p) => +p.text('tSum').replace(/,/g, '');
  const a = n(open(F)), b = n(open(F, (D) => { D.kinds[2].amount[21][0] += 100; }));
  assert.equal(b - a, 100);
});
