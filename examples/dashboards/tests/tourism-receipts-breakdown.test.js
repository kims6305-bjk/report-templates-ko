'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { load, cells } = require('./harness');
const S = 'tourism-receipts-breakdown';

test('정상: 2026년 10월 인원·수입·1인당 지출', () => {
  const p = load(S);
  // 577+394+168+147+104+471 = 1,861천 명, 전년 559+374+169+122+94+427 = 1,745 → +6.65%
  assert.equal(p.text('k-arr'), '186.1'); assert.match(p.text('k-arr-d'), /▲ 6\.6%.*174\.5만 명/);
  assert.match(p.text('k-rec-d'), /▲ 13\.1%/);  // 1834/1621 = +13.14%
  assert.equal(p.text('k-pc'), '985');          // 1,834,000/1,861 = 985.49
  assert.match(p.text('k-pc-d'), /▲ 6\.1%/);    // 전년 1,621,000/1,745 = 928.94
});
test('정상: 수입 변화 = 인원 몫 + 지출 몫', () => {
  // (1861−1745) × 928.94 / 1000 = 107.76 → +108, 전체 1834−1621 = 213, 나머지 105.24 → +105
  assert.match(load(S).text('effect'), /213백만 달러 늘었습니다.*\+108, 1인당 지출 몫이 \+105/);
});
test('국적 표: 세로 합과 비중', () => {
  const p = load(S), r = cells(p.$('mix-tbl').tBodies[0].innerHTML);
  assert.equal(r.length, 6);
  assert.equal(r.reduce((s, x) => s + Math.round(Number(x[1]) * 10), 0), 1861);
  // 577/1861 = 31.00%, 전년 559/1745 = 32.03% → −1.03%p
  assert.deepEqual(r[0], ['중국', '57.7', '31.0%', '▼ 1.0%p']); assert.equal(r[5][0], '기타');
});
test('경계: 고를 수 있는 첫 달', () => {
  const p = load(S); p.$('month').value = '2025-11'; p.$('month').fire('change');
  // 431+324+134+107+73+384 = 1,453, 전년 362+285+117+98+70+370 = 1,302 → +11.60%
  assert.match(p.text('k-arr-d'), /▲ 11\.6%/);
  assert.match(p.text('trend-note'), /11개월/); // 2024-12 ~ 2025-10은 전년 자료 없음
  const line = p.ctx.__dash.csvText(p.ctx.__dash.idxOf('2025-11')).split('\r\n')[2].split(',');
  assert.equal(line[0], '2025-10'); assert.equal(line[2], ''); // 비교 못 하는 칸은 0이 아니라 빈칸
});
test('경계: 0으로 나누지 않는다', () => {
  const d = load(S).ctx.__dash;
  assert.equal(d.perCap({ total: 0, rec: 10 }), null); assert.equal(d.yoy(5, 0), null);
  assert.equal(d.share(0, 0), null); assert.equal(d.yoy(7, 7), 0); assert.equal(d.yoy(0, 8), -100);
});
