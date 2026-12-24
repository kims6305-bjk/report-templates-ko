import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('utility-service-inflation');
const s = (v, last) => [...Array(12).fill(v), last];
const data = (a, b, c) => ({ virtual: true, first: '2025-02', source: '기관', groups: { pub: '요금', svc: '용역' }, items: [
  { id: 'a', g: 'pub', n: '가', s: '가', w: 30, r: s(0, a) }, { id: 'b', g: 'pub', n: '나', s: '나', w: 10, r: s(0, b) }, { id: 'c', g: 'svc', n: '다', s: '다', w: 5, r: s(1, c) }] });

test('DATA 교체·정상: 가중평균, 차이, 기여도, 문구', () => {
  const p = open(F, { data: data(8, -4, 3) });
  // 요금: (30×8 + 10×−4)/40 = 200/40 = 5.0%. 용역 3.0% → 2.0%p 높다
  assert.equal(p.text('s-pub'), '+5.0%');
  assert.match(p.text('say'), /2026년 2월 요금 상승률은 용역보다 2\.0%p 높다/);
  // 기여도: 가 30×8/40 = 6.00, 나 −1.00
  assert.equal(p.$('t-a').querySelector('.c').textContent, '+6.00');
  assert.equal(p.$('t-b').querySelector('.c').textContent, '−1.00');
  assert.match(p.text('why'), /6\.0%p가 가 몫이다/);
  // 1년 전: 0 − 1 = −1.0%p
  assert.match(p.text('side'), /1년 전 차이−1\.0%p2025\.02/);
});
test('경계: 낮을 때와 같을 때의 문구', () => {
  assert.match(open(F, { data: data(0, 0, 3) }).text('say'), /3\.0%p 낮다/);
  assert.match(open(F, { data: data(3, 3, 3) }).text('say'), /0\.0%p 차이로, 서로 같다/);
});
test('경계: 잘못된 입력은 이유를 알리고 직전 값을 지킨다', () => {
  for (const [id, v] of [['w-a', '1만2천'], ['w-a', '-1'], ['w-a', ''], ['w-a', '1 2'], ['w-a', '1,2'], ['w-a', '50%'], ['r-a', '-150%'], ['r-a', '8%8']]) {
    const p = open(F, { data: data(8, -4, 3) });
    p.set(id, v);
    assert.match(p.text('e-' + id), /직전 값 .* 유지/, v);
    assert.equal(p.text('s-pub'), '+5.0%', v);
  }
  const p = open(F, { data: data(8, -4, 3) });
  p.set('w-a', '1,000');   // (1000×8 − 40)/1010 = 7.88
  assert.equal(p.text('s-pub'), '+7.9%');
});
test('경계: 가중치 합 0', () => {
  const p = open(F, { data: data(8, -4, 3) });
  p.set('w-a', '0'); p.set('w-b', '0');
  assert.match(p.text('say'), /합이 0인 묶음/);
  assert.equal(p.text('s-pub'), '—');
});
test('처음 화면: 기준월과 강조 항목', () => {
  const p = open(F);
  // 2026-11 공공: (30×8 + 20×−2 + 5×10 + 10×5 + 5×7 + 15×4 + 10×6 + 5×4)/100
  //  = (240 − 40 + 50 + 50 + 35 + 60 + 60 + 20)/100 = 4.75 → +4.8
  assert.equal(p.text('s-pub'), '+4.8%');
  p.click('b-gas');
  assert.match(p.text('h-trend'), /도시가스 월별 추이 2025\.11~2026\.11/);
});
