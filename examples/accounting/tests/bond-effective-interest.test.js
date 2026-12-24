'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { open } = require('./mini-dom');

const SLUG = 'bond-effective-interest';
function bond(face, issue, rate, years, m) {
  const p = open(SLUG);
  p.$(`[data-m="${m}"]`).fire('click');
  p.type('face', face); p.type('issue', issue); p.type('rate', rate); p.type('years', years);
  return p;
}

test('정상: 할인발행 2년 연 1회 상각표', () => {
  // 액면 1,000,000 · 표시 10% · 시장 12% · 2년
  // 발행가 = 100,000/1.12 + 1,100,000/1.2544 = 89,285.71 + 876,913.27 = 966,198.98 → 966,199
  // 1회차 말 장부금액 = 1,100,000/1.12 = 982,142.86 → 982,143, 상각 15,944, 이자 115,944 (966,199×12% = 115,943.9)
  // 2회차 상각 = 1,000,000 − 982,143 = 17,857, 이자 117,857
  const p = bond('1,000,000', '966,199', '10', '2', 1);
  assert.equal(p.text('eir'), '12.000');
  assert.deepEqual(p.cells('rows').slice(1), [
    ['1', '1년', '115,944', '100,000', '15,944', '982,143'],
    ['2', '2년', '117,857', '100,000', '17,857', '1,000,000'],
  ]);
  assert.deepEqual(p.cells('foot')[0].slice(2, 5), ['233,801', '200,000', '33,801']);
});

test('경계: 만기 상한 30년 연 4회, 마지막 회차가 뒤로 가지 않음 (이전 지적 1)', () => {
  // 회차 현금 = 1,000,000×5%/4 = 12,500. 119회차 말 = 1,012,500의 1회차 현재가치 ≈ 999,997.80 → 999,998
  // 마지막 상각 = 1,000,000 − 999,998 = 2, 이자 = 12,502
  const rows = bond('1000000', '999862', '5', '30', 4).cells('rows');
  assert.equal(rows.length, 121);
  assert.equal(rows[119][5], '999,998');
  assert.deepEqual(rows[120].slice(2), ['12,502', '12,500', '2', '1,000,000']);
});

test('경계: 현금이자가 정확히 .5원 (이전 지적 2)', () => {
  // 1,000,500 × 4.1% = 41,020.5 → 41,021. 5회 = 205,105. 이자비용 = 205,105 + 차금 500 = 205,605
  const p = bond('1000500', '1000000', '4.1', '5', 1);
  assert.deepEqual(p.cells('foot')[0].slice(2, 5), ['205,605', '205,105', '500']);
  assert.match(p.text('rate-h'), /41,021원/);
});

test('경계: 액면발행이면 상각 0, 유효이자율 = 표시이자율', () => {
  // 1,000,000 × 4% = 40,000, 차금 0
  const p = bond('1000000', '1000000', '4', '1', 1);
  assert.equal(p.text('eir'), '4.000');
  assert.deepEqual(p.cells('rows')[1].slice(2), ['40,000', '40,000', '0', '1,000,000']);
});

test('경계: 할증발행으로 유효이자율이 0%', () => {
  // 1년 뒤 받을 돈 1,000,000 + 100,000 = 1,100,000 = 발행가 → 이자율 0, 이자비용 0, 상각 −100,000
  const p = bond('1000000', '1100000', '10', '1', 1);
  assert.equal(p.text('eir'), '0.000');
  assert.deepEqual(p.cells('rows')[1].slice(2), ['0', '100,000', '−100,000', '1,000,000']);
});

test('잘못된 입력은 직전 결과임을 알리고 CSV를 막음', () => {
  for (const [id, bad] of [['face', ''], ['face', '-1000000'], ['face', '<img src=x>'], ['issue', '499999'], ['rate', '30.001'], ['years', '30.5'], ['years', '0']]) {
    const p = bond('1000000', '1000000', '4', '1', 2);
    p.type(id, bad);
    assert.ok(p.$('app').classList.contains('stale'), `${id}=${bad}`);
    assert.equal(p.$('stale').hidden, false);
    assert.equal(p.$('csv').disabled, true);
    assert.equal(p.doc.querySelector('img'), null);
  }
});

test('CSV 복사 중 만기를 바꿔도 복사한 회차 수를 알림 (이전 지적 3)', async () => {
  // 샘플 5년 × 연 2회 = 10회차
  const p = open(SLUG);
  const done = p.$('csv').fire('click');
  p.type('years', '6');
  await done;
  assert.equal(p.text('msg'), '10회차와 합계를 복사했다');
  assert.equal(p.clipboard.text.split('\n').length, 12); // 머리글 + 10 + 합계
});

test('발행비를 뺀 순발행금액으로 유효이자율을 구함 (법령 대조)', () => {
  // 액면 1,000,000 · 표시 5% · 1년. 총발행금액 1,000,000 − 발행비 20,000 = 980,000
  // 1,050,000/980,000 − 1 = 7.142857% → 7.143%. 발행비를 빼지 않으면 5.000%
  const p = bond('1000000', '980000', '5', '1', 1);
  assert.equal(p.text('eir'), '7.143');
  assert.deepEqual(p.cells('rows')[1].slice(2), ['70,000', '50,000', '20,000', '1,000,000']);
  assert.match(p.doc.body.textContent, /거래원가를 차감한 순발행금액/);
});
