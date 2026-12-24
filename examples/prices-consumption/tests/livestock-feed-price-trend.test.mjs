import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('livestock-feed-price-trend');
const s = (v, last) => [...Array(23).fill(v), last];   // 2024-02 ~ 2026-01, 24개월
const data = (a, b, x, y) => ({ virtual: true, first: '2024-02', itemSource: '기관1', feedSource: '기관2',
  items: [{ id: 'a', name: '갑', spec: '지육', v: s(1000, a) }, { id: 'b', name: '을', spec: '지육', v: s(2000, b) }],
  feeds: [{ id: 'x', name: '병', v: s(100, x) }, { id: 'y', name: '정', v: s(200, y) }] });

test('정상: 처음 화면의 시세·지수·비교', () => {
  const p = open(F);
  // 돼지고기 2026-11 23,000, 2025-11 22,000 → 1000/22000 = 4.545% → 4.5
  assert.equal(p.text('p-pork'), '23,000');
  assert.equal(p.text('y-pork'), '▲ 4.5%');
  assert.equal(p.text('w-pork'), '+1,000원');
  // 오름 1등급·돼지·닭 3, 내림 1++ 1, 육우 0. 가장 큰 폭 1등급 2000/42500 = 4.7%
  assert.match(p.text('lead'), /5개 품목 중 3개가 .*1개가 내렸습니다.*한우 1등급이 ▲ 4\.7%/);
  // 2024-01=100: 옥수수 1220/1100=110.9, 소맥 1550/1850=83.8, 대두박 3700/3300=112.1, 주정박 3900/4100=95.1
  // 평균 (110.9+83.8+112.1+95.1)/4 = 100.475 → 100.5. 돼지 23000/23000 = 100.0 → 0.5포인트 낮다
  assert.equal(p.text('fi-avg'), '100.5');
  assert.match(p.text('gap'), /돼지고기가 0\.5포인트 낮습니다/);
});
test('DATA 교체: 품목 수·원료 수·연도 넘김을 문구가 따라간다', () => {
  const p = open(F, { data: data(900, 2000, 110, 260) });
  // 갑 −10%, 을 0%. 원료 지수(2025-01=100) 110, 130 → 평균 120
  assert.equal(p.text('y-a'), '▼ 10.0%');
  assert.equal(p.text('y-b'), '보합 0.0%');
  assert.match(p.text('lead'), /2개 품목 중 0개가 .*1개가 내렸습니다.*갑이 ▼ 10\.0%/);
  assert.match(p.text('frows'), /2종 평균120\.0▲ 20\.0%/);
  assert.match(p.text('srows'), /갑 도매가격900원\/kg2026-01기관1/);
});
test('경계: 자료 24개월이면 추이는 12개월만 고를 수 있다', () => {
  const p = open(F, { data: data(900, 2000, 110, 260) });
  assert.deepEqual(p.$('span').children.map((o) => o.textContent), ['12개월']);
  assert.equal(p.$('month').children.length, 1);
  assert.doesNotMatch(p.document.querySelector('.wrap').outerHTML, /NaN|Infinity|undefined/);
});
test('경계: 모두 그대로면 "가장 큰" 품목을 만들지 않는다. 개수가 다르면 멈춘다', () => {
  assert.match(open(F, { data: data(1000, 2000, 100, 200) }).text('lead'), /움직인 품목이 없습니다/);
  const d = data(1, 1, 1, 1); d.feeds[1].v = [1];
  assert.match(open(F, { data: d }).text('dataErr'), /정의 가격 개수/);
});
test('경계: 기준 달·기준 월·품목을 바꾸면 따라간다', () => {
  const p = open(F);
  p.set('month', '48');   // 2025-12 돼지 24,000, 2024-12 23,000 → 4.35%
  assert.equal(p.text('y-pork'), '▲ 4.3%');
  p.$('b-yuk').click();
  assert.match(p.text('ct'), /육우와 사료 4종 평균/);
  p.set('span', '36');
  assert.equal(p.document.querySelectorAll('#mrows tr').length, 36);
  p.set('base', '37');    // 2025-01 육우 30,500 → 2025-12 30,000 = 98.4
  assert.equal(p.text('x-yuk'), '98.4');
});
