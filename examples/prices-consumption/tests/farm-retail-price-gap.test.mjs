import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('farm-retail-price-gap');
const s = (v, last) => [...Array(12).fill(v), last];
const data = (p, c) => ({ virtual: true, first: '2025-02', source: '기관', groups: ['산'], items: [
  { id: 'a', n: '가', g: '산', p: s(1000, p), c: s(2000, c) }, { id: 'b', n: '나', g: '산', p: s(1000, 1000), c: s(1500, 1500) }] });
const type = (p, id, v) => { p.$(id).value = v; p.$(id).dispatch('input'); };

test('DATA 교체·정상: 격차율, 전년 비교, 순위, 평균', () => {
  const p = open(F, { data: data(1200, 3000) });
  // (3000−1200)/1200 = 150.0%. 1년 전 (2000−1000)/1000 = 100% → 50.0%p 벌어짐. 1000×3000/1200 = 2,500원
  assert.equal(p.text('big'), '150.0%');
  assert.match(p.text('say'), /2,500원.*50\.0%p 벌어졌습니다/);
  // 나는 50% → 평균 (150+50)/2 = 100, 순위 1위. 차액 1,800
  assert.match(p.text('facts'), /1,800원.*2개 중 1위.*2개 품목\)100\.0%/);
  assert.match(p.text('itemCap'), /2026년 2월/);
  // 생산자 +20.0%, 소비자 +50.0%
  assert.match(p.document.querySelector('[data-row="a"]').textContent, /1,200▲ 20\.0%▲ 20\.0%3,000▲ 50\.0%▲ 50\.0%150\.0%▲ 50\.0%p/);
});
test('정상: 가격을 고치면 다시 계산하고 되돌릴 수 있다', () => {
  const p = open(F, { data: data(1200, 3000) });
  type(p, 'pp', '2,000');   // (3000−2000)/2000 = 50%
  assert.equal(p.text('big'), '50.0%');
  p.click('reset');
  assert.equal(p.text('big'), '150.0%');
});
test('경계: 잘못된 가격은 이유를 알리고 결과를 내지 않는다', () => {
  for (const v of ['1만2천', '-500', '', '1원2', '1 2', '1,2', '12.5', '0', '9', '200001']) {
    const p = open(F, { data: data(1200, 3000) });
    type(p, 'pp', v);
    assert.notEqual(p.text('ppErr'), '', v);
    assert.equal(p.text('big'), '—', v);
    assert.match(p.text('facts'), /1개 품목\)50\.0%/, v);  // 평균에서도 빠지고 개수가 1로 바뀐다
  }
});
test('경계: 소비자 가격이 더 낮으면 음수 격차와 안내', () => {
  // (900−1200)/1200 = −25%. 1년 전 100% → 125%p 좁혀짐
  const p = open(F, { data: data(1200, 900) });
  assert.equal(p.text('big'), '−25.0%');
  assert.match(p.text('say'), /소비자 가격이 더 낮습니다.*750원.*125\.0%p 좁혀졌습니다/);
});
test('처음 화면: 쌀과 개수 오류', () => {
  const p = open(F);
  assert.equal(p.text('big'), '36.4%');   // (1500−1100)/1100 = 36.36%
  p.set('month', '12');                   // 2025-12도 1100/1500
  assert.equal(p.text('big'), '36.4%');
  const d = data(1, 1); d.items[1].c = [1];
  assert.match(open(F, { data: d }).text('dataErr'), /가의 가격/); // 1원은 최소 10원보다 작다
});
