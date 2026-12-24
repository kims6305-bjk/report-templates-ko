import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('farm-wholesale-price-trend');
const pct = (p, id) => p.document.querySelector(`#board .row[data-id="${id}"]`).querySelector('.pct').textContent;
const flat = (v, last) => [...Array(12).fill(v), last];
const data = (items) => ({
  virtual: true, cpi: { name: '식품지수', base: '기준=100', source: '기관', first: '2024-12', idx: flat(200, 210) },
  price: { first: '2024-12', source: '기관' },
  items: items.map(([id, name, p]) => ({ id, name, unit: '원/kg', grade: '상품', p, memo: '메모' })),
});

test('정상: 처음 화면의 등락률·요약', () => {
  const p = open(F);
  // 지수 100 → 106: 6/100 = 6.0%. 전월비 0.5/105.5 = 0.474% → 0.5%
  assert.equal(p.text('cpiYoy'), '+6.0%');
  assert.equal(p.text('cpiMom'), '+0.5%');
  assert.equal(pct(p, 'cabbage'), '+20.0%');   // 200/1000
  assert.equal(pct(p, 'apple'), '−15.0%');     // −750/5000
  assert.equal(pct(p, 'leek'), '0.0%');        // 4000 → 4000
  // 오른 품목: 배추 무 배 쌀 달걀 고등어 = 6개. 내린 품목: 양파 사과 돼지. 같음: 대파
  assert.equal(p.text('upCount'), '6 / 10');
  assert.match(p.text('heroLine'), /오른 품목은 배추 \+20\.0%/);
  assert.match(p.text('side'), /최대 하락 · 사과−15\.0%/);
});
test('경계: 품목을 바꾸면 추이·상세가 바뀐다', () => {
  const p = open(F);
  p.document.querySelector('#board .row[data-id="pork"]').click();
  assert.match(p.text('detail'), /돼지고기/);
  assert.match(p.text('detail'), /전월비−0\.7%/);           // (8640−8700)/8700 = −0.690%
  assert.match(p.text('detail'), /최고9,600 \(26\.5\)/); // 7번째 달 = 2026-05
});
test('경계: 모두 내리면 "가장 많이 오른"이라고 쓰지 않는다', () => {
  // 1000→900 −10%, 2000→1900 −5%
  const p = open(F, { data: data([['a', '가', flat(1000, 900)], ['b', '나', flat(2000, 1900)]]) });
  assert.match(p.text('heroLine'), /2개 품목 중 0개.*오른 품목이 없습니다/);
  assert.match(p.text('side'), /최대 하락 · 가−10\.0%/);
});
test('DATA 교체: 공동 1위, 25개월 자료는 12개월 전과 비교, 연도 넘김', () => {
  // 25개월: 앞 12달 1, 13번째 달 100, 마지막 150 → 전년동월비는 첫 달이 아니라 13번째 달 대비 +50%
  const long = [...Array(12).fill(1), 100, ...Array(11).fill(100), 150];
  const d = data([['a', '가', long], ['b', '나', long.map((v) => v * 2)]]);
  const p = open(F, { data: d });
  assert.match(p.text('heroLine'), /가, 나 \+50\.0%/);
  assert.equal(p.text('asofPrice'), '2026-12');   // 2024-12 + 24개월
  assert.equal(p.text('cpiYoy'), '+5.0%');        // 10/200
  assert.equal(p.text('axis'), '−50%0+50%');      // 눈금이 값에 맞춰 넓어진다
});
test('DATA 오류는 알리고 계산하지 않는다. 이름의 태그는 글자로 나온다', () => {
  const d = data([['a', '가', flat(1000, 900)], ['b', '나', [1, 2]]]);
  const p = open(F, { data: d });
  assert.equal(p.$('dataErr').hidden, false);
  assert.match(p.text('dataErr'), /나의 가격 개수/);
  assert.equal(p.text('cpiYoy'), '');
  const q = open(F, { data: data([['a', '<img src=x>', flat(1000, 1100)]]) });
  assert.equal(q.document.querySelectorAll('img').length, 0);
});
