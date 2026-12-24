'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { load, read } = require('./harness');
const S = 'carbon-cost-calculator';

test('정상: 기본값 비용', () => {
  const p = load(S);
  // (125,000 − 0) × 13,870 = 1,733,750,000원 → 17.3375억 → 17.34억
  assert.equal(p.text('cost-won'), '1,733,750,000원');
  assert.equal(p.text('cost'), '17.34억원');
  // 부문 합계 219.6+165.3+98.7+46.8+44.9+21.4+15.8 = 612.5, 전년 637.6 → −25.1/637.6 = −3.94%
  assert.equal(p.text('total-val'), '612.5');
  assert.equal(p.text('total-dl'), '▼ 3.9%');
  // 13,870 / 14,120 = −1.77%
  assert.equal(p.text('kau-mom'), '▼ 1.8%');
});
test('정상: 할당 일부를 뺀 비용', () => {
  const p = load(S);
  p.type('emis', '100,000'); p.type('alloc', '30,000'); p.type('price', '10,000');
  // (100,000 − 30,000) × 10,000 = 700,000,000 → 7.00억
  assert.equal(p.text('need'), '70,000'); assert.equal(p.text('cost-won'), '700,000,000원'); assert.equal(p.text('cost'), '7.00억원');
});
test('소수 입력: 원 미만 반올림', () => {
  const p = load(S);
  p.type('emis', '100.5'); p.type('price', '13,870.25');
  // 100.5 × 13,870.25 = 1,387,025 + 6,935.125 = 1,393,960.125 → 1,393,960
  assert.equal(p.text('cost-won'), '1,393,960원');
  p.type('emis', '0.5'); p.type('price', '1');
  assert.equal(p.text('cost-won'), '1원'); // 0.5 → 1
});
test('거래 최소 단위: 소수 구매 필요분이면 가정임을 알린다', () => {
  const p = load(S), W = /소수 수량은 그대로 살 수 없습니다/;
  assert.doesNotMatch(p.text('range'), W); // 125,000
  // 100.5 − 0.25 = 100.25 → 소수
  p.type('emis', '100.5'); p.type('alloc', '0.25');
  assert.equal(p.text('need'), '100.25'); assert.match(p.text('range'), W);
  // 100.5 − 0.5 = 100 → 정수
  p.type('alloc', '0.5'); assert.equal(p.text('need'), '100'); assert.doesNotMatch(p.text('range'), W);
  // 할당이 더 많으면 살 것이 없다
  p.type('alloc', '200'); assert.doesNotMatch(p.text('range'), W);
});
test('안내: 기준일, 근거 조문, 미확인 회계 가정', () => {
  const h = read(S);
  assert.match(h, /2026-12-24 기준, 신고 전 원문 확인/); assert.match(h, /시행령 제31조 제2항·제3항/);
  assert.match(h, /제도는 있으나 이 계산기는 반영하지 않습니다/); assert.match(h, /기준서 본문은 확인하지 못했습니다\(미확인\)/);
});
test('경계: 할당이 배출과 같거나 많으면 0원, 음수 비용 없음', () => {
  const p = load(S);
  p.type('alloc', '125,000');
  assert.equal(p.text('need'), '0'); assert.equal(p.text('cost-won'), '0원');
  p.type('alloc', '130,000');
  assert.equal(p.text('cost-won'), '0원');
  assert.match(p.text('range'), /5,000 tCO2eq 많아/); // 130,000 − 125,000
});
test('경계: 빈칸·음수·문자·쉼표 오류는 계산하지 않는다', () => {
  for (const [id, v] of [['alloc', ''], ['emis', ''], ['price', ''], ['emis', '-1'], ['emis', '12,5000'], ['price', 'abc'], ['emis', '<img src=x>']]) {
    const p = load(S); p.type(id, v);
    assert.equal(p.text('cost-won'), '—', id + '=' + v);
    assert.equal(p.text('cost'), '—');
    assert.notEqual(p.text(id + '-err'), '');
  }
});
test('경계: 상한 10억은 되고 넘으면 안 된다', () => {
  const p = load(S);
  p.type('price', '1'); p.type('emis', '1,000,000,000');
  assert.equal(p.text('cost-won'), '1,000,000,000원');
  p.type('emis', '1,000,000,001');
  assert.equal(p.text('cost-won'), '—');
});
test('단위 올림: 99,999,999원은 10,000만원이 아니라 1.00억원', () => {
  const { fmtCostBig } = load(S).ctx.__dash;
  assert.equal(fmtCostBig(99999999), '1.00억원');
  assert.equal(fmtCostBig(9999), '9,999원');
});
