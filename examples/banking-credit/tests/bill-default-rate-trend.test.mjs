import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('bill-default-rate-trend');
const small = () => ({ start: '2025-12', industries: ['A', 'B', 'C'], regions: ['가', '나'], flagGap: 0.3, months: [
  { ind: [1, 1, 1], reg: [[2, 200, 100], [1, 100, 100]] },
  { ind: [1, 1, 1], reg: [[1, 300, 100], [2, 400, 300]] }] });

test('정상: 전국·기간 부도율은 금액 합으로 계산하고 증감은 표시값끼리 뺀다', () => {
  const p = open(F, small());
  // 12월 (200+100)/(100+100)=1.50%, 1월 (300+400)/(100+300)=1.75%, 차이 0.25%p
  assert.equal(p.text('kRate'), '1.75%');
  assert.equal(p.text('kRateD'), '▲ 0.25%p');
  // 기간: (300+700)/(200+400)=1000/600=1.67%. 달별 비율 평균 1.63%가 아니다
  assert.equal(p.text('kPeriod'), '기간 부도율 1.67%');
  // 가 지역 300/100=3.00%, 전국보다 1.25%p 높아 표시. 두 달 (200+300)/200=2.50%
  assert.match(p.text('regTable'), /가▲ 3\.00%2\.50%3곳나1\.33%1\.25%3곳전국1\.75%1\.67%6곳/);
});
test('경계: 연도 넘김과 비중 합 100.0', () => {
  const p = open(F, small());
  assert.match(p.text('kpi'), /2025년 12월–2026년 1월/);
  // 2:2:2 → 33.33씩. 남는 0.1을 첫 항목에 주어 33.4+33.3+33.3=100.0
  assert.equal(p.text('bars'), 'A2곳33.4%B2곳33.3%C2곳33.3%합계6곳100.0%');
});
test('경계: 교환 금액이 0이면 0%가 아니라 줄표', () => {
  const d = small(); d.months[1].reg = [[1, 0, 0], [2, 0, 0]];
  const p = open(F, d);
  assert.equal(p.text('kRate'), '—');
  assert.equal(p.text('kRateD'), '비교 불가');
});
test('경계: 업종 합과 지역 합이 다르면 계산하지 않는다', () => {
  const d = small(); d.months[1].ind = [1, 1, 2];
  const p = open(F, d);
  assert.match(p.text('dataErr'), /2026년 1월 업종 합과 지역 합이 다름/);
  assert.equal(p.text('kpi'), '');
});
test('실린 자료: 구간을 바꾸면 업종 합과 지역 합이 함께 바뀐다', () => {
  const p = open(F), n = () => ['bars', 'regTable'].map((id) => /(?:합계|%)([\d,]+)곳(?:100\.0%)?$/.exec(p.text(id))[1]);
  const a = n(); assert.equal(a[0], a[1]);
  p.document.querySelector('[data-n="36"]').click();
  const b = n(); assert.equal(b[0], b[1]); assert.notEqual(a[0], b[0]);
  assert.match(p.text('kpi'), /2023년 12월–2026년 11월/);
});
