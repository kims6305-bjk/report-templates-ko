import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('producer-price-index-contribution');
const weight = (p, g, v) => { const e = p.document.querySelector(`[data-w="${g}"]`); e.value = v; e.dispatch('input'); };
const s = (last) => [...Array(12).fill(100), last];
const data = (a, b) => ({ virtual: true, first: '2025-02', base: '기준', source: '기관', groups: [{ name: '가', w: 300, idx: s(a) }, { name: '나', w: 700, idx: s(b) }], stages: [{ name: '최종', idx: s(100) }] });

test('DATA 교체·정상: 가중평균과 기여도', () => {
  const p = open(F, { data: data(110, 90) });
  // (300×110 + 700×90)/1000 = 33 + 63 = 96 → −4.0%. 기여도 300×10/1000 = +3, 700×−10/1000 = −7
  assert.equal(p.text('heroV'), '−4.0%');
  assert.equal(p.text('tc0'), '+3.00%p');
  assert.equal(p.text('tc1'), '−7.00%p');
  assert.equal(p.text('fC'), '−4.00%p');
  assert.equal(p.text('basisMonth'), '2026년 2월');   // 2025-02 + 12개월
});
test('정상: 가중치를 바꾸면 다시 계산한다(천 단위 쉼표 허용)', () => {
  const p = open(F, { data: data(110, 90) });
  weight(p, 0, '2,100');   // 2100:700 = 3:1 → (3×110 + 90)/4 = 105
  assert.equal(p.text('heroV'), '+5.0%');
  assert.equal(p.text('fW'), '2,800');
});
test('경계: 잘못된 가중치는 이유를 알리고 직전 값으로 계산한다', () => {
  for (const bad of ['1만2천', '-5', '', '12a', '1,2', '150%', '1e3']) {
    const p = open(F, { data: data(110, 90) });
    weight(p, 0, bad);
    assert.match(p.text('we0'), /직전 값 300로 계산 중/, bad);
    assert.equal(p.text('heroV'), '−4.0%', bad);
    weight(p, 0, '700');   // 고치면 오류가 사라진다. 1:1 → 100 → 0.0%
    assert.equal(p.text('we0'), '');
    assert.equal(p.text('heroV'), '0.0%');
  }
});
test('경계: 가중치 합 0이면 0%가 아니라 계산 불가로 적는다', () => {
  const p = open(F, { data: data(110, 90) });
  weight(p, 0, '0'); weight(p, 1, '0');
  assert.equal(p.text('heroV'), '—');
  assert.equal(p.text('fC'), '—');
  assert.match(p.text('cNote'), /합이 0/);
});
test('처음 화면: 기준월·공급단계 전환', () => {
  const p = open(F);
  // 공산품 2026-11: 100+7+3 = 110, 2025-11: 100+2+3 = 105 → 5/105 = 4.76%
  assert.equal(p.text('ty2'), '+4.8%');
  // 2025-11 가중합: 100×114 + 50×102 + 400×105 + 150×112 + 300×105 = 106,800. 공산품 기여도 400×5/106800 = 1.873
  assert.equal(p.text('tc2'), '+1.87%p');
  p.set('month', '12');   // 2025-01: 102, 2024-01: 100
  assert.equal(p.text('ty2'), '+2.0%');
  p.click('vStage');
  assert.match(p.text('trendCap'), /원재료 → 중간재 → 최종재 \(국내공급물가지수\)/);
});
