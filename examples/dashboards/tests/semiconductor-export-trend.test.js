'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { load, cells } = require('./harness');
const S = 'semiconductor-export-trend';

test('정상: D램 2026년 11월', () => {
  const p = load(S);
  assert.equal(p.text('hVal'), '93.8');
  assert.match(p.text('hYoy'), /▲ 39\.0%/);  // 93.8/67.5 = +38.96%
  assert.match(p.text('hDiff'), /26\.3억 달러 증가/);
  const f = p.text('facts');
  assert.match(f, /전월 대비▲ 4\.2%/);        // 93.8/90.0 = +4.22%
  // 2026년 1~11월 66.3+71.3+77.2+78.2+83.1+85.6+84.0+87.5+93.4+90.0+93.8 = 910.4
  // 2025년 1~11월 49.9+49.8+56.0+54.5+53.9+57.1+54.7+60.7+63.6+63.5+67.5 = 631.2 → +44.23%
  assert.match(f, /1~11월 누계910\.4 \(▲ 44\.2%\)/);
  // 93.8 / (93.8+21.2+45.7+15.7+3.3 = 179.7) = 52.20%
  assert.match(f, /52\.2%/);
});
test('정상: 전체 비중은 금액으로 가중', () => {
  const d = load(S).ctx.__dash;
  // 중국: (318×938 + 331×212 + 262×457 + 238×157 + 402×33) / 1797 = 538,822/1797 = 299.8‰ → 30.0%
  assert.equal(d.nation('all', 47)[0], 30);
  // D램 기타: 1000 − (318+168+206+64+139) = 105‰
  assert.equal(JSON.stringify(d.nation('dram', 47)), '[31.8,16.8,20.6,6.4,13.9,10.5]');
});
test('경계: 1월 누계는 한 달치', () => {
  const y = load(S).ctx.__dash.ytd('dram', 37); // 2026.1 = 66.3, 2025.1 = 49.9 → +32.87%
  assert.equal(JSON.stringify(y), '[1,663,32.9]');
});
test('경계: 전년 0·자료 없음은 증감률 없음', () => {
  const d = load(S).ctx.__dash;
  assert.equal(d.rate(5, 0), null); assert.equal(d.rate(5, 5), 0); assert.equal(d.yoy('dram', 11), null);
});
test('경계: 색 구간 끝(0·10·30%)', () => {
  const { step } = load(S).ctx.__dash;
  assert.equal([null, -5, 0, 0.1, 9.9, 10, 29.9, 30].map(step).join(), '0,0,0,1,1,2,2,3');
});
test('기준 월 바꾸기와 표 구성', () => {
  const p = load(S); p.$('month').value = '24'; p.$('month').fire('change');
  // 2024.12 = 54.3, 2023.12 = 38.8 → +39.95%
  assert.equal(p.text('hVal'), '54.3'); assert.match(p.text('hYoy'), /▲ 39\.9%/);
  const g = cells(p.$('geo').innerHTML); assert.equal(g.length, 6); assert.equal(g[5][0], '기타');
});
