import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated, swap } from './dom.mjs';
const F = curated('rd-patent-trend');

test('정상: 투자액·GDP 비중·분야 합', () => {
  const p = open(F);
  assert.equal(p.text('rd-big'), '22.0조원');
  assert.equal(p.text('rd-delta'), '▲ 10.0%');          // 2 ÷ 20
  assert.equal(p.text('gdp-v'), '3.52%');               // 22 ÷ 625
  assert.equal(p.text('gdp-d'), '▲ 0.19%p');            // 20 ÷ 600 = 3.33, 3.52 − 3.33
  // 9000+7500+8500+5700+4400+4000+3600 = 42,700, ÷ 100,000
  assert.equal(p.text('b-sub'), '7개 분야 합계 42,700건 · 전체 출원의 42.7%');
});
test('경계: 증감이 없는 분야를 감소로 세지 않는다', () => {
  // 증가: 반도체·이차전지·인공지능·모빌리티, 감소: 바이오·디스플레이, 그대로: 통신. 인공지능 1500 ÷ 7000 = 21.4%
  assert.equal(open(F).text('b-foot'), '7개 중 증가 4개, 감소 2개, 그대로 1개 · 증가율이 가장 높은 분야는 인공지능 ▲ 21.4%');
});
test('경계: 전년이 0이면 비교 불가', () => {
  const p = open(F, { edit: swap(['4000, 4000, 4000, 4000, 4000, 4000, 4000', '0, 0, 0, 0, 0, 0, 4000']) });
  assert.match(p.text('b-foot'), /비교 불가 1개/);
  assert.match(p.text('bars'), /통신 4,000 비교 불가/);
});
test('분야를 누르면 추이가 바뀐다', () => {
  const p = open(F);
  p.document.querySelector('[data-name="디스플레이"]').click();
  assert.equal(p.text('t-title'), '디스플레이 특허 출원 2019→2025 ▼ 20.0%');   // (3600 − 4500) ÷ 4500
  assert.match(p.text('trend-table'), /20253,600건▼ 10\.0%/);               // (3600 − 4000) ÷ 4000
});
test('DATA 교체: 연도와 값, 제목이 따라온다', () => {
  const p = open(F, { edit: swap(['2024, 2025]', '2024, 2031]'], ['18, 20, 22]', '18, 20, 15]'], ["'반도체'", "'새 <i>분야</i>'"]) });
  assert.equal(p.text('rd-delta'), '▼ 25.0%');          // −5 ÷ 20
  assert.equal(p.text('gdp-v'), '2.40%');               // 15 ÷ 625
  assert.match(p.text('b-title'), /2031년/);
  assert.match(p.text('bars'), /새 <i>분야<\/i> 9,000/);
});
test('DATA 오류: 분야 합이 전체를 넘거나 GDP가 0이면 알린다', () => {
  assert.match(open(F, { edit: swap(['95000, 100000]', '95000, 40000]']) }).text('dataErr'), /2025년 분야 합이 전체 출원보다 많습니다/);
  assert.match(open(F, { edit: swap(['600, 625]', '600, 0]']) }).text('dataErr'), /gdp에 0/);
});
