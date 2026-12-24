import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = (o = {}) => { const p = open(curated('simple-vs-general-vat')); for (const [k, v] of Object.entries(o)) p.set(k, v); return p; };

test('정상: 음식점 매출 8,000만·매입 5,000만·수취 90%', () => {
  const p = page();
  // 간이 80,000,000×1.5% = 1,200,000 − 45,000,000×0.5% = 225,000 → 975,000
  // 일반 7,272,727 − 4,090,909 = 3,181,818. 차이 2,206,818
  assert.equal(p.text('tS'), '975,000'); assert.equal(p.text('tG'), '3,181,818');
  assert.match(p.text('head'), /^간이과세가2,206,818원/);
});
test('경계: 안내한 매입액이 실제로 뒤집히는 첫 값이다', () => {
  const p = page();
  // 7,854만: 간이 846,570 < 일반 846,727 / 7,855만: 간이 846,525 > 일반 845,909
  assert.match(p.text('why'), /7,855만원 이상/);
  p.set('buy', '7854'); assert.match(p.text('head'), /^간이과세가157원/);
  p.set('buy', '7855'); assert.match(p.text('head'), /^일반과세가616원/);
  assert.match(p.text('why'), /7,854만원 이하이면 간이과세/);
});
test('경계: 납부면제와 간이 한도', () => {
  assert.equal(page({ sales: '4799' }).text('tS'), '0');
  assert.notEqual(page({ sales: '4800', buy: '0' }).text('tS'), '0'); // 48,000,000 × 1.5% = 720,000
  assert.equal(page({ sales: '4800', buy: '0' }).text('tS'), '720,000');
  assert.match(page({ sales: '10400' }).text('head'), /간이 적용 불가/);
  assert.doesNotMatch(page({ sales: '10399' }).text('head'), /적용 불가/);
});
test('경계: 매출 0원', () => {
  const p = page({ inv: '100', buy: '1100', sales: '0' }); // 11,000,000 ÷ 11 = 1,000,000 환급
  assert.equal(p.text('e-sales'), ''); assert.equal(p.text('tG'), '−1,000,000환급');
  assert.match(p.text('head'), /^일반과세가1,000,000원/);
  assert.doesNotMatch(p.document.querySelector('main').textContent, /NaN|Infinity/);
});
test('촬영업은 30%로 계산한다', () => {
  const p = page({ ind: 'photo', buy: '5700' });
  // 간이 2,400,000 − 51,300,000×0.5% = 256,500 → 2,143,500. 일반 7,272,727 − 4,663,636 = 2,609,091
  assert.equal(p.text('tS'), '2,143,500'); assert.match(p.text('head'), /^간이과세가465,591원/);
});
test('부가가치율이 높으면 구간 안내도 일반과세', () => {
  const p = page({ k: '95', buy: '0' }); // 9.5% > 1/11(9.09%)
  assert.match(p.text('turn'), /4,800만원부터 일반과세가 적다/);
});
test('잘못된 값은 직전 값으로 계산했다고 알린다', () => {
  for (const [id, v] of [['c', '0.505'], ['sales', '1만2천'], ['sales', '-5'], ['sales', ''], ['inv', '150'], ['buy', '1 2'], ['sales', '8,0000']]) {
    const p = page({ [id]: v });
    assert.notEqual(p.text('e-' + id), '', v); assert.equal(p.$('stale').hidden, false);
    assert.equal(p.text('tS'), '975,000', v);
  }
});
test('매입 상한에 걸리면 슬라이더도 함께 멈춘다', () => {
  const p = page({ sales: '1000000' }); p.set('ratio', '150');
  assert.equal(p.$('buy').value, '1,000,000'); assert.equal(+p.$('ratio').value, 100);
});
test('숙박업은 25%, 유흥장소 비율은 가정이라고 적는다', () => {
  // 80,000,000 × 2.5% = 2,000,000 − 225,000
  const p = page({ ind: 'lodge' }); assert.equal(p.text('tS'), '1,775,000');
  assert.match(p.text('ind'), /과세유흥장소\(비율은 확인 못 한 가정\) 15%/);
});
