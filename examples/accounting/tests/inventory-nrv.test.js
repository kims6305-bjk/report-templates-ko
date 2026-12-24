'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { open } = require('./mini-dom');

const SLUG = 'inventory-nrv';
/** 샘플을 모두 지우고 한 품목만 넣는다. 결과 표의 칸: 품목·취득원가·필요·기존·손실·환입·장부·판정 */
function one(type, v) {
  const p = open(SLUG);
  while (p.doc.querySelector('.del')) p.$('.del').fire('click');
  p.$('add').fire('click');
  const s = p.$('#rows select'); s.value = type; s.fire('change');
  for (const k of Object.keys(v)) p.type(`#rows [data-k="${k}"]`, v[k]);
  p.row = p.cells('res')[0];
  return p;
}

test('정상: 샘플 5품목 합계와 분개', () => {
  // 취득원가 5,760,000 + 7,600,000 + 14,700,000 + 25,620,000 + 9,880,000 = 63,560,000
  // 필요 충당금: 판재 0(문단 32) · 구리 (9,500−8,750)×800 = 600,000 · 반조립 0 (43,600 > 42,000)
  //   · M-1 (61,000−58,000)×420 = 1,260,000 · F-2 (38,000−28,400)×260 = 2,496,000 → 4,356,000
  // 기존 0+200,000+900,000+2,100,000+500,000 = 3,700,000
  // 손실 400,000 + 1,996,000 = 2,396,000 / 환입 900,000 + 840,000 = 1,740,000 / 장부 59,204,000 / 순손실 656,000
  const p = open(SLUG);
  assert.deepEqual(p.cells('foot')[0].slice(1, 7), ['63,560,000', '4,356,000', '3,700,000', '2,396,000', '1,740,000', '59,204,000']);
  assert.equal(p.text('hv'), '656,000원');
  // 충당금 T계정: 환입 1,740,000 + 기말 4,356,000 = 기존 3,700,000 + 손실 2,396,000 = 6,096,000
  assert.equal(p.text('ta').match(/계6,096,000/g).length, 2);
});

test('원재료는 현행대체원가에서 완성·판매비용을 빼지 않음 (이전 지적 1)', () => {
  // (10,000 − 8,000) × 100 = 200,000. 제품일 때 넣은 500·100원은 원재료로 바꾸면 쓰지 않는다
  const p = one('제품', { q: '100', c: '10000', p: '8000', m: '500', s: '100' });
  assert.equal(p.row[4], '260,000'); // 제품이면 (10,000 − 7,400) × 100
  const s = p.$('#rows select'); s.value = '원재료'; s.fire('change');
  assert.equal(p.cells('res')[0][4], '200,000');
  assert.equal(p.$('#rows [data-k="m"]').disabled, true);
});

test('경계: 수량 0인데 기존 충당금이 있으면 환입하지 않고 오류 (이전 지적 2)', () => {
  const p = one('제품', { q: '0', c: '100', p: '50', a: '50000' });
  assert.equal(p.row[7], '입력 확인');
  assert.equal(p.$('warn').hidden, false);
  assert.match(p.text('je'), /분개할 금액이 없습니다/);
  // 충당금도 0이면 정상
  assert.equal(one('제품', { q: '0', c: '100', p: '50', a: '0' }).row[7], '감액 없음');
});

test('경계: 곱을 한 번만 반올림 (이전 지적 3)', () => {
  // 원가 20,000.50 × 0.99 = 19,800.495 → 19,800 / 감액 10,000.50 × 0.99 = 9,900.495 → 9,900
  assert.deepEqual(one('제품', { q: '0.99', c: '20000.50', p: '10000' }).row.slice(1, 5), ['19,800', '9,900', '0', '9,900']);
});

test('경계: 0.1% 미만과 99.9% 초과 비율 표시 (이전 지적 4, 5)', () => {
  // 필요 (2,000−1,000.01)×1,000 = 999,990 → 환입 10원 = 한도의 0.001%
  assert.equal(one('제품', { q: '1000', c: '2000', p: '1000.01', a: '1000000' }).row[7], '▲ 환입 한도의 0.1% 미만');
  // 1,999.99/2,000 = 99.9995%
  assert.match(one('제품', { q: '1000', c: '2000', p: '1999.99', a: '1000000' }).text('nrv'), /원가 대비 99\.9% 초과/);
});

test('경계: NRV = 원가면 감액 없음, NRV가 음수면 원가 전액까지만', () => {
  assert.equal(one('제품', { q: '10', c: '500', p: '600', s: '100' }).row[7], '감액 없음'); // 600−100 = 500
  // NRV = 100−300 = −200, 감액은 500×10 = 5,000이 한도, 장부 0
  assert.deepEqual(one('제품', { q: '10', c: '500', p: '100', s: '300' }).row.slice(1, 7), ['5,000', '5,000', '0', '5,000', '0', '0']);
});

test('빈칸·음수·글자는 0으로 계산하지 않고 합계에서 빼며 알림', () => {
  for (const bad of ['', '-5', 'abc', '1.234']) {
    const p = one('제품', { q: '10', c: '500', p: '100' });
    p.type('#rows [data-k="c"]', bad);
    assert.equal(p.cells('res')[0][7], '입력 확인', bad);
    assert.match(p.text('warn'), /1개 품목은 합계와 분개에서 뺐습니다/);
  }
});

test('품목명의 HTML은 실행되지 않음', () => {
  const p = one('제품', { q: '10', c: '500', p: '100' });
  p.type('#rows [data-k="name"]', '"><img src=x onerror=1>');
  p.$('add').fire('click'); // 입력 표도 다시 그린다
  assert.equal(p.doc.querySelector('img'), null);
  assert.equal(p.$('#rows [data-k="name"]').value, '"><img src=x onerror=1>');
});

test('원재료 예외를 체크하면 감액 0, 기존 충당금은 한도까지 환입 (법령 대조)', () => {
  // (10,000 − 8,000) × 100 = 200,000 감액이지만 제품이 원가 이상으로 팔릴 것으로 예상되면 0
  // 기존 충당금 50,000은 전액 환입, 장부금액 = 10,000 × 100 = 1,000,000
  const p = one('원재료', { q: '100', c: '10000', p: '8000', a: '50000' });
  assert.deepEqual(p.row.slice(2, 5), ['200,000', '50,000', '150,000']);
  const x = p.$('#rows [data-k="x"]'); x.checked = true; x.fire('input');
  assert.deepEqual(p.cells('res')[0].slice(1, 7), ['1,000,000', '0', '50,000', '0', '50,000', '1,000,000']);
  assert.match(p.text('rows'), /팔릴 것으로 예상/);
});
