import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('tax-invoice-issue-deadline'));
const tr = (p, i) => p.$('rows').querySelector(`tr[data-i="${i}"]`);
const put = (p, i, f, v) => { const e = tr(p, i).querySelector(`[data-f=${f}]`); e.value = v; e.dispatch('input'); };
const cell = (p, i, c) => tr(p, i).querySelector(`[data-c=${c}]`).textContent;

test('정상: 샘플 합계', () => {
  const p = page();
  // 2번 11/15분은 12/10까지인데 12/14 발행 → 8,300,000 × 1% = 83,000
  // 4번 11/30분은 미발행, 1/7 기준 지연 → 6,700,000 × 1% = 67,000
  // 5번 5/20분은 확정신고기한 7/25(토)→7/27을 넘긴 8/3 발행 → 3,600,000 × 2% = 72,000
  assert.equal(p.text('sum'), '222,000원'); // 83,000 + 67,000 + 72,000
  assert.equal(cell(p, 1, 'pen'), '83,000');
  assert.match(p.text('brk'), /지연발급 1%2건150,000원/);
  assert.match(p.text('brk'), /미발급 2%1건72,000원/);
  // 3번 12/22분 → 2027-01-10(일) → 1/11(월), 1/7부터 4일
  assert.equal(cell(p, 2, 'dl'), '2027-01-11');
  assert.equal(cell(p, 2, 'badge'), '마감 D-4');
});
test('경계: 확정신고기한 당일은 1%, 다음 날은 2%', () => {
  const p = page();
  put(p, 4, 'iss', '2026-07-27'); assert.equal(cell(p, 4, 'pen'), '36,000'); // 3,600,000 × 1%
  put(p, 4, 'iss', '2026-07-28'); assert.equal(cell(p, 4, 'pen'), '72,000'); // × 2%
});
test('경계: 발급기한이 일요일이고 다음 날이 대체공휴일이면 하루 더', () => {
  const p = page();
  // 2027-09-30 공급 → 10/10(일) → 10/11 한글날 대체공휴일 → 10/12(화)
  put(p, 1, 'sup', '2027-09-30'); put(p, 1, 'iss', '2027-10-12');
  assert.equal(cell(p, 1, 'dl'), '2027-10-12');
  assert.equal(cell(p, 1, 'pen'), '0');
  put(p, 1, 'iss', '2027-10-13'); assert.equal(cell(p, 1, 'pen'), '83,000');
  // 같은 거래의 확정신고기한은 2028-01-25라 목록이 없는 해
  assert.match(p.text('holWarn'), /공휴일 미확인 연도: 2028년/);
});
test('잘못된 금액은 0이나 부분값으로 계산하지 않고 합계에서 뺀다', () => {
  for (const v of ['1만2천', '', '-5000', '150%', '1.5', '1,23']) {
    const p = page(); put(p, 1, 'amt', v);
    assert.equal(cell(p, 1, 'pen'), '—', v);
    assert.notEqual(cell(p, 1, 'amtErr'), '');
    assert.equal(p.text('sum'), '139,000원');      // 222,000 − 83,000
    assert.match(p.text('brk'), /합계에서 뺀 건1건/);
  }
});
test('기준일이 비면 직전 값을 썼다고 적는다', () => {
  const p = page(); p.set('asof', '');
  assert.match(p.text('asofErr'), /2027-01-07/);
  assert.equal(p.text('sum'), '222,000원');
});
test('넣은 글자가 태그로 실행되지 않는다', () => {
  const p = page(); put(p, 1, 'amt', '"><img src=x>'); p.click('sort');
  assert.equal(p.document.querySelectorAll('img').length, 0);
});
test('특례 전제와 규정에 없어 화면이 정한 것을 적는다', () => {
  const t = page().document.querySelector('body').textContent;
  assert.match(t, /제34조 제3항/); assert.match(t, /종이로 발급한 경우 등은 2%가 아니라 1%/); assert.match(t, /버림은 규정에 없어 이 화면이 정한 계산 방식/);
});
