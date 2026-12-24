import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = (asof, w = [], paid = []) => {
  const p = open(curated('dc-pension-contribution-check'));
  if (!asof) return p;
  p.click('clear');
  w.forEach((v, i) => p.set('w' + i, String(v))); paid.forEach((v, i) => p.set('p' + i, String(v)));
  p.set('asof', String(asof));
  return p;
};

test('정상: 샘플 11월까지', () => {
  const p = page();
  // 8월 154,800,000÷12 = 12,900,000 전액, 9월 12,950,000 − 6,475,000 = 6,475,000
  // 6월 186,000,000÷12 = 15,500,000 − 12,700,000 = 2,800,000. 합 2,800,000 + 12,900,000 + 6,475,000 = 22,175,000
  // 4월 부족 4,550,000은 5월 초과 17,250,000 − 12,700,000 = 4,550,000으로 채움
  assert.equal(p.text('big'), '22,175,000원');
  assert.equal(p.text('s3'), '5월에 충당');
  // 6월 12,700,000 ÷ 15,500,000 = 81.9%. 8–9월 6,475,000 ÷ (12,900,000 + 12,950,000) = 25.04%
  assert.match(p.text('gaps'), /6월미납 2,800,000원 충당 후 납입률 81\.9%8월–9월 \(2개월\)미납 19,375,000원 충당 후 납입률 25\.0%/);
});
test('리뷰 1: 급여가 비면 판정을 보류한다', () => {
  const p = page(2, [12000000, ''], [0, 1000000]);
  assert.match(p.text('lab'), /판정 보류/); assert.equal(p.text('big'), '—'); assert.equal(p.text('fRate'), '–');
  assert.equal(p.text('s1'), '급여 미입력'); assert.equal(p.text('s0'), '보류');
  assert.match(p.text('none'), /2월의/);
  p.set('w1', '12000000'); // 기준 2,000,000 − 납입 1,000,000
  assert.equal(p.text('big'), '1,000,000원');
});
test('리뷰 2, 5: 잘못된 값도 보류한다', () => {
  for (const v of ['12000000.0', '1,00,0000', '1200만', '-5']) {
    const p = page(2, [12000000, v], [1000000, 0]);
    assert.equal(p.text('big'), '—', v); assert.equal(p.text('s1'), '입력 확인'); assert.match(p.text('err'), /2월 급여 총액/);
  }
  assert.equal(page(1, [12000000], ['1,00,0000']).text('big'), '—');
});
test('리뷰 3: 월별 올림이 쌓여 미납이 되지 않는다', () => {
  // 3,000,001 × 12 = 36,000,012 ÷ 12 = 3,000,001. 납입 250,000×11 + 250,001 = 3,000,001
  const p = page(12, Array(12).fill(3000001), [...Array(11).fill(250000), 250001]);
  assert.equal(p.text('big'), '0원'); assert.match(p.text('lab'), /미납 없음/); assert.equal(p.text('fRate'), '100.0%');
  assert.equal(p.text('fBase'), '3,000,001원');
});
test('리뷰 4: 다른 달 초과분으로 절반을 채우면 일부 미납', () => {
  const p = page(3, [12000000, 12000000, 12000000], [1400000, 0, 1100000]); // 100만 − 40만 − 10만 = 50만
  assert.equal(p.text('s1'), '일부 미납');
  assert.match(p.text('gaps'), /미납 500,000원 충당 후 납입률 50\.0%/);
});
test('리뷰 6: 큰 금액의 납입률도 정확히 버린다', () => {
  // 10,269,999,999,962 ÷ 9,999,999,999,963 = 102.69999…% → 102.6%
  const p = page(12, [9999999999996, ...Array(11).fill(9999999999960)], [10000000000000, 269999999962, ...Array(10).fill(0)]);
  assert.equal(p.text('fRate'), '102.6%');
});
test('경계: 급여 0원은 0으로 나누지 않는다', () => {
  const p = page(1, [0], [0]);
  assert.equal(p.text('big'), '0원'); assert.equal(p.text('fRate'), '–');
});
