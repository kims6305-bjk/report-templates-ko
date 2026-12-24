'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { load } = require('./harness');
const S = 'power-mix-reserve-margin';
const cell = (p, k, c) => p.q(`#rows tr[data-k="${k}"] [data-c="${c}"]`).textContent;
const year = (p, i) => { const b = p.$('years').sub('btn'); b.setAttribute('data-i', i); p.$('years').fire('click', b); };

test('정상: 2025년 비중·예비율', () => {
  const p = load(S);
  // 합계 187.2+164.1+170.9+6.8+70.5 = 599.5, 신재생 70.5/599.5 = 11.76%
  // 2024년 합계 593.4, 62.4/593.4 = 10.52% → 화면값끼리 11.8 − 10.5 = 1.3%p
  assert.equal(p.text('bigValue'), '11.8%'); assert.match(p.text('bigDelta'), /▲ 1\.3%p.*전년 10\.5%/);
  assert.equal(p.text('sumGen'), '599.5'); assert.equal(p.text('sumYoy'), '▲ 1.0%'); // 599.5/593.4 = +1.03%
  assert.equal(cell(p, 're', 'yoy'), '▲ 13.0%'); // 70.5/62.4 = +12.98%
  assert.match(p.text('stats'), /공급예비율10\.9%/); // (108.6−97.9)/97.9 = 10.93%
});
test('정상: 값을 고치면 다시 계산', () => {
  const p = load(S); p.type('in-re', '100');
  // 합계 529.0+100 = 629.0, 100/629 = 15.90%
  assert.equal(p.text('sumGen'), '629.0'); assert.equal(p.text('bigValue'), '15.9%');
});
test('경계: 빈칸·음수·쉼표 오류·상한 초과는 직전 값으로 계산하지 않는다', () => {
  for (const [k, v] of [['re', ''], ['re', '-1'], ['re', '1,2,3'], ['re', '10001'], ['peak', '0'], ['supply', 'x']]) {
    const p = load(S); p.type('in-' + k, v);
    assert.equal(p.text('bigValue'), '—', k + '=' + v); assert.equal(p.text('sumGen'), '—'); assert.equal(p.text('stats'), '');
    assert.equal(cell(p, 'nu', 'share'), '—'); assert.notEqual(p.text('err-' + k), '');
    p.$('reset').fire('click'); assert.equal(p.text('bigValue'), '11.8%');
  }
});
test('경계: 발전량이 모두 0이면 비중 없음', () => {
  const p = load(S); ['nu', 'co', 'lng', 'etc', 're'].forEach(k => p.type('in-' + k, '0'));
  assert.equal(p.text('bigValue'), '—'); assert.match(p.text('bigDelta'), /합계가 0/); assert.equal(p.text('sumShare'), '—');
});
test('경계: 공급이 모자라면 예비율이 음수', () => {
  const p = load(S); p.type('in-peak', '100'); p.type('in-supply', '95');
  assert.match(p.text('stats'), /−5\.0%.*5\.0 GW 부족/); // (95−100)/100
});
test('경계: 첫 해는 전년 비교 불가', () => {
  const p = load(S); year(p, '0');
  // 2018년 합계 133.8+239.2+153.1+11.4+34.0 = 571.5, 34/571.5 = 5.95%
  assert.equal(p.text('sumGen'), '571.5'); assert.equal(p.text('bigValue'), '5.9%');
  assert.match(p.text('bigDelta'), /비교 불가/); assert.equal(p.text('sumYoy'), '비교 불가');
});
