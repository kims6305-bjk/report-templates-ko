import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('living-cost-fresh-food-index');
const row = (p, name) => p.document.querySelectorAll('#tbody tr').find((r) => r.children[0].textContent === name).children.map((c) => c.textContent);
// 14개월(2025-01~2026-02). 앞 12달은 100, 그다음 두 달 값을 준다
const s = (a, b) => [...Array(12).fill(100), a, b];
const data = (x, y, t) => ({ virtual: true, first: '2025-01', base: '기준', source: '기관', groups: [{ name: '과일', w: 250, fresh: true, idx: x }, { name: '외식', w: 750, fresh: false, idx: y }], total: t });

test('DATA 교체·정상: 가중평균, 기여도, 총지수와의 차이', () => {
  const p = open(F, { data: data(s(104, 112), s(100, 104), s(102, 103)) });
  // 2월: (250×12 + 750×4)/1000 = 3 + 3 = 6.0%. 1월: 250×4/1000 = 1.0%
  assert.equal(p.text('heroV'), '6.0%');
  assert.match(p.text('heroD'), /지난달 1\.0% 대비 ▲ \+5\.0%p · 지수 106\.00/);
  assert.match(p.text('insight'), /총지수보다 3\.0%p 높습니다/);   // 6 − 3
  assert.deepEqual(row(p, '과일').slice(4), ['12.0', '▲ +8.0%p', '+3.00%p', '50.0']); // 12−4, 250×12/1000, 3/6
  assert.match(p.text('tfoot'), /신선식품지수250100\.00112\.0012\.0/);
  assert.equal(p.text('thPrev'), '2025.02 지수');
});
test('경계: 하락하면 "낮습니다"로 바뀌고 끌어올린 품목군이 없다고 적는다', () => {
  // (250×−4 + 750×−4)/1000 = −4.0%, 총지수 0% → 4.0%p 낮음
  const p = open(F, { data: data(s(100, 96), s(100, 96), s(100, 100)) });
  assert.equal(p.text('heroV'), '−4.0%');
  assert.match(p.text('insight'), /4\.0%p 낮습니다.*끌어올린 품목군이 없습니다/);
});
test('경계: 상승률이 0이면 기여 비중을 나누지 않는다', () => {
  // 250×12 − 750×4 = 0
  const p = open(F, { data: data(s(100, 112), s(100, 96), s(100, 100)) });
  assert.equal(p.text('heroV'), '0.0%');
  assert.equal(row(p, '과일').at(-1), '—');
  assert.doesNotMatch(p.document.querySelector('main').outerHTML, /NaN|Infinity/);
});
test('경계: 반올림한 기여도의 합이 합계와 다르면 적는다', () => {
  // 가중치 1:1:1(1/3씩), 각 1% → 0.33 ×3 = 0.99, 합계 1.00
  const g = (n) => ({ name: n, w: 1, fresh: true, idx: s(100, 101) });
  const p = open(F, { data: { ...data(s(1, 1), s(1, 1), s(100, 100)), groups: [g('a'), g('b'), g('c')] } });
  assert.match(p.text('sum'), /합계 \+1\.00%p.*그대로 더하면 \+0\.99%p/);
});
test('처음 화면: 기준월을 바꾸면 표가 따라가고, 개수가 다르면 멈춘다', () => {
  const p = open(F);
  // 신선과실 2026.11 = 120, 2025.11 = 108 → 12/108 = 11.1%
  assert.deepEqual(row(p, '신선과실').slice(1, 5), ['100', '108.00', '120.00', '11.1']);
  p.set('base', '2025.12'); // 직전 해 103은 2024.11, 2024.12는 105. 2025.12는 117 → 12/105 = 11.43%
  assert.equal(row(p, '신선과실')[4], '11.4');
  const q = open(F, { data: data([1, 2], s(1, 1), s(1, 1)) });
  assert.match(q.text('dataErr'), /과일의 idx 개수/);
});
