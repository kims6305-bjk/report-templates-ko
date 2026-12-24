import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('vat-supply-price-calculator'));
const out = (p) => ['sup', 'vat', 'tot'].map((i) => p.text(i));

test('정상: 공급가액에서 합계', () => {
  const p = page(); p.set('amt', '1234567');
  assert.equal(p.$('amt').value, '1,234,567');
  assert.deepEqual(out(p), ['1,234,567원', '123,456원', '1,358,023원']); // 123,456.7 → 123,456
});
test('정상: 합계에서 공급가액', () => {
  const p = page(); p.click('t2'); p.set('amt', '10000'); // 10,000 ÷ 11 = 909.09 → 909
  assert.deepEqual(out(p), ['9,091원', '909원', '10,000원']);
});
test('경계: 음수는 0쪽으로 버린다', () => {
  const p = page(); p.set('amt', '-50005'); // −5,000.5 → −5,000
  assert.deepEqual(out(p), ['-50,005원', '-5,000원', '-55,005원']);
});
test('경계: 15자리까지, 9원 이하는 세액 0', () => {
  const p = page();
  p.set('amt', '999999999999999'); // ÷10 = 99,999,999,999,999.9
  assert.equal(p.text('vat'), '99,999,999,999,999원');
  p.set('amt', '1000000000000000'); assert.deepEqual(out(p), ['—', '—', '—']);
  p.set('amt', '9'); assert.deepEqual(out(p), ['9원', '0원', '9원']);
});
test('부분 해석을 막고 결과를 내지 않는다', () => {
  const p = page(); p.set('amt', '5000');
  for (const v of ['1만2천', '12-5', '1원2', '150%', '1 2', 'abc']) {
    p.set('amt', v);
    assert.deepEqual(out(p), ['—', '—', '—'], v);
    assert.equal(p.$('amt').value, v); assert.equal(p.$('add').disabled, true);
  }
  p.set('amt', '₩1,250,000원'); assert.equal(p.text('sup'), '1,250,000원');
  p.set('amt', '100.9'); assert.match(p.text('msg'), /버리고 계산/); assert.equal(p.text('sup'), '100원');
});
test('기록 합계는 줄의 합이다', () => {
  const p = page();
  for (const v of ['19', '19']) { p.set('amt', v); p.click('add'); }
  assert.equal(p.text('f-sup'), '38원'); assert.equal(p.text('f-vat'), '2원'); assert.equal(p.text('f-tot'), '40원');
  p.click('csv');
  assert.match(p.blobs[0], /,합계,38,2,40\r\n$/);
});
test('첫 화면은 샘플 금액의 결과를 보여 준다', () => {
  const p = page(); // 1,250,000 × 10% = 125,000
  assert.deepEqual(out(p), ['1,250,000원', '125,000원', '1,375,000원']);
  assert.match(p.text('msg'), /샘플 금액/); assert.equal(p.text('lg-count'), '0건');
});
