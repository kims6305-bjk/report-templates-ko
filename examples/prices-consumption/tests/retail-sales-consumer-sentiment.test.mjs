import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('retail-sales-consumer-sentiment');
const flat = (v, last) => [...Array(12).fill(v), last];
const base = () => ({
  virtual: true,
  retail: { first: '2025-02', source: '기관', base: '기준', idx: flat(200, 190) },
  categories: [{ name: '가', note: '', yoy: -20, weight: 0.4 }, { name: '나', note: '', yoy: 5, weight: 0.6 }],
  ccsi: { first: '2025-11', source: '기관', base: '100 = 평균', values: [101, 100, 99, 98] },
  online: { first: '2025-02', source: '기관', unit: '억원', values: flat(50, 60) },
});

test('정상: 처음 화면의 핵심 값', () => {
  const p = open(F);
  assert.equal(p.text('kRetail'), '+4.0%');           // 104/100
  assert.match(p.text('kRetailSub'), /지난달\(2026\.09\) \+2\.0%/); // 102/100
  // −4×0.25 + 8×0.25 + 6×0.5 = −1 + 2 + 3 = 4.0
  assert.match(p.text('catNote'), /더한 값 \+4\.0%.*\+4\.0%\. 두 값이 같습니다/);
  // 끝에서 105, 104, 102는 100 위, 그 앞 98에서 끊긴다 → 3개월
  assert.match(p.text('ccsiTitle'), /3개월째 100 위 · 2026\.11 105\.0/);
  assert.equal(p.text('kCcsiSub'), '기준선 100 대비 +5.0p · 전월 +1.0p');
  assert.match(p.text('kOnlineSub'), /전년동월비 \+20\.0%/); // 12/10
  assert.doesNotMatch(p.text('kOnlineSub'), /최고/);        // 석 달 전 값 13, 두 달 전 14가 더 크다
});
test('DATA 교체: 하락, 100 아래, 연도 넘김을 문구가 따라간다', () => {
  const p = open(F, { data: base() });
  assert.equal(p.text('kRetail'), '−5.0%');            // −10/200
  assert.equal(p.text('mRetail'), '2026.02');
  assert.match(p.text('ccsiTitle'), /2개월째 100 아래 · 2026\.02 98\.0/); // 99, 98 두 달. 100은 아래가 아니다
  assert.match(p.text('kOnlineSub'), /\+20\.0%.*최근 12개월 중 최고/);
  assert.match(p.text('kOnline'), /60\.0 억원/);
  assert.match(p.document.querySelector('#ccsiRows').textContent, /2026\.0298\.0−1\.0/);
});
test('경계: 품목군 합과 지수가 다르면 차이를 적는다', () => {
  // −20×0.4 + 5×0.6 = −8 + 3 = −5.0 → 같음. yoy를 10으로 바꾸면 −8 + 6 = −2.0 → 3.0%p 차이
  assert.match(open(F, { data: base() }).text('catNote'), /두 값이 같습니다/);
  const d = base(); d.categories[1].yoy = 10;
  assert.match(open(F, { data: d }).text('catNote'), /−2\.0%.*−5\.0%.*3\.0%p 다릅니다/);
});
test('경계: 정확히 100이면 위도 아래도 아니다. 구성비 합이 1이 아니면 멈춘다', () => {
  const d = base(); d.ccsi.values = [101, 100];
  assert.match(open(F, { data: d }).text('ccsiTitle'), /기준선 100과 같음/);
  d.categories[0].weight = 0.5;
  const q = open(F, { data: d });
  assert.match(q.text('dataErr'), /합이 1이 아닙니다\(지금 1\.1\)/);
  assert.equal(q.text('kRetail'), '');
});
