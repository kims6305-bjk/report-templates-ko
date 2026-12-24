import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('derivatives-open-interest');

test('정상: 미결제약정, 증감, 만기 이야기, 만기 구간', () => {
  const p = open(F);
  // 10000에서 만기 전 32일 +100 → 13200, 만기일 −3000 → 10200, 이후 6일 +100 → 10800
  assert.equal(p.text('oi'), '10,800');
  // 100/10700 = 0.93%
  assert.equal(p.text('delta'), '전일 대비 ▲ 100계약 (+0.9%)');
  assert.equal(p.text('story'), '12.10 만기일에 3,000계약이 줄었고, 이후 6거래일 동안 600계약이 늘었습니다.');
  // 12/18 → 3/11: 12월 13일 + 1월 31 + 2월 28 + 3월 11 = 83일. 10800의 75% = 8100
  assert.match(p.text('terms'), /최근월물2027\.03\.11 · D-838,10075\.0%/);
  // 끝 거래량 5000+(39%5=4)×100 = 5400, 5400/10800 = 0.50배
  assert.match(p.text('facts'), /거래량 ÷ 미결제약정0\.50배/);
});
test('투자자군을 끄면 나머지로 합쳐도 합이 0이다', () => {
  const p = open(F);
  const inv = p.$('inv').querySelectorAll('button');
  inv[0].click(); inv[1].click();
  // 1500 − 900 = +600
  assert.equal(p.$('pos').querySelector('[data-v="나머지"]').textContent, '+600');
  assert.match(p.text('posSum'), /더하면 0계약\.$/);
});
test('경계: 집중 기준에 잘못된 글자를 넣으면 판정하지 않는다', () => {
  const p = open(F);
  assert.match(p.text('limMsg'), /^최근월물 기준 초과/);
  for (const bad of ['', '-5', '150', '6천', '1e1', '0x10', '0']) {
    p.set('lim', bad);
    assert.match(p.text('limMsg'), /판정하지 않습니다/, bad);
    assert.equal(p.$('lim').getAttribute('aria-invalid'), 'true');
  }
  p.set('lim', '75'); // 정확히 75%는 초과가 아니다
  assert.equal(p.text('limMsg'), '넘는 구간 없음');
});
const small = (d) => {
  d.dates = Array.from({ length: 20 }, (_, i) => `2028-02-${String(i + 10).padStart(2, '0')}`); // 끝 2028-02-29(윤년)
  d.investors = ['<u>갑</u>', '을'];
  d.products = [{ name: '<u>상품</u>', oi: [...Array(18).fill(100), 200, 150], vol: Array(20).fill(0), expiries: ['2028-02-29'],
    terms: [{ name: '당일', date: '2028-02-29', oi: 50 }, { name: '다음', date: '2028-03-01', oi: 100 }], net: [5, -4], chg: [0, 0] }];
};
test('DATA 교체와 경계: 만기 당일, 윤일, 거래량 0, 합이 0이 아닌 순포지션', () => {
  const p = open(F, small);
  assert.equal(p.text('asof'), '2028.02.29');
  // 200 → 150: −50, −25.0%
  assert.equal(p.text('delta'), '전일 대비 ▼ 50계약 (−25.0%)');
  assert.equal(p.text('story'), '오늘이 만기일이고 전일 대비 50계약이 줄었습니다.');
  // 50/150 = 33.3%, 다음 날 만기는 D-1
  assert.match(p.text('terms'), /당일2028\.02\.29 · 오늘 만기5033\.3%다음2028\.03\.01 · D-1/);
  assert.match(p.text('posSum'), /1계약\. 전체 합이 0이 아니니/);
  assert.equal(p.$('view').querySelectorAll('u').length, 0);
  assert.doesNotMatch(p.$('view').innerHTML, /NaN|Infinity/);
  const none = open(F, (d) => { d.products[0].expiries = []; });
  assert.equal(none.text('story'), '조회 기간에 지난 만기일이 없습니다.');
});
test('경계: 만기 구간 합계가 다르면 멈춘다', () => {
  assert.match(open(F, (d) => { d.products[1].terms[0].oi += 1; }).text('dataError'), /2번째 상품의 terms 합계/);
});
