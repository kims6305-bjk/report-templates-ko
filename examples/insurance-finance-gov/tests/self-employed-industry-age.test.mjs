import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated, swap } from './dom.mjs';
const F = curated('self-employed-industry-age');

test('정상: 자영업자 비중, 연령 비중, 고용원', () => {
  const p = open(F);
  // 업종 합 449+328+470+345+274+227+200+169+328 = 2,790 ÷ 취업자 10,900 = 25.60
  assert.equal(p.text('big'), '25.6%');
  // 숙박 134 ÷ 470 = 28.5, 전체 60세 이상 983 ÷ 2,790 = 35.2 → 6.7 낮다
  assert.equal(p.text('h-dir'), '숙박·음식점업은 60세 이상 비중이 28.5%, 전 업종보다 6.7%p 낮다');
  assert.equal(p.text('h-hire'), '숙박·음식점업은 100명 중 60명이 고용원 없이 일한다');   // (470 − 188) ÷ 470
  assert.match(p.text('hireNote'), /일치/);
});
test('경계: 잘못된 입력은 이유를 알리고 직전 값을 지킨다', () => {
  for (const v of ['1만2천', '-5', '150%', '1,2', '12.5', '1 2', '']) {
    const p = open(F);
    p.set('inN', v);
    assert.match(p.text('erN'), /직전 값\(470\)으로 계산 중입니다/, v);
    assert.equal(p.$('inN').getAttribute('aria-invalid'), 'true');
    assert.equal(p.text('big'), '25.6%');
  }
});
test('경계: 글자를 치는 중간값이 고용원 비율을 틀어지게 하지 않는다', () => {
  const p = open(F);
  for (const v of ['7', '72', '720']) p.set('inN', v);
  assert.equal(p.$('inH').value, '288');                 // 720 × 188 ÷ 470
  p.set('inH', '360');
  assert.equal(p.text('h-hire'), '숙박·음식점업은 100명 중 50명이 고용원 없이 일한다');
  assert.equal(p.text('big'), '27.9%');                  // (2,790 + 250) ÷ 10,900 = 27.89
});
test('경계: 고용원은 자영업자보다, 자영업자는 취업자보다 많을 수 없다', () => {
  const p = open(F);
  p.set('inH', '471');
  assert.match(p.text('erH'), /보다 클 수 없습니다/);
  p.set('inN', '8,581');                                 // 10,900 − 2,320 = 8,580까지 가능
  assert.match(p.text('erN'), /취업자 10,900천 명을 넘습니다/);
  p.set('inN', '8,580');
  assert.equal(p.text('big'), '100.0%');
  p.click('reset');
  assert.equal(p.text('big'), '25.6%');
});
test('DATA 교체: 표·합계·문장이 따라온다', () => {
  const p = open(F, { edit: swap(["n: '숙박·음식점업'", "n: '<b>새</b>업종'"], ['100, 138, 134]', '100, 138, 34]'], ['10800, 10900]', '10800, 13450]']) });
  assert.equal(p.text('big'), '20.0%');                  // 2,690 ÷ 13,450
  assert.match(p.text('h-dir'), /^<b>새<\/b>업종은 60세 이상 비중이 9\.2%/);   // 34 ÷ 370
  assert.match(p.text('ageFoot'), /합계370100\.0%/);
});
test('DATA 오류: 고용원이 더 많거나 연도가 끊기면 알린다', () => {
  assert.match(open(F, { edit: swap(['[132, 132,', '[999, 132,']) }).text('dataErr'), /도매·소매업 2016년 고용원 있는 사람이/);
  assert.match(open(F, { edit: swap(['2024, 2025]', '2024, 2026]']) }).text('dataErr'), /이어지지 않습니다/);
});
