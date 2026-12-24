import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('etf-aum-fund-flow');
const conc = (p) => p.$('conc').querySelectorAll('tbody tr').map((r) => r.children.map((c) => c.textContent));

test('정상: 12개월 요약과 유형별 순유입', () => {
  const p = open(F);
  // 2026.11(24번째): 14600+14900+8300+3100+2850+1230 = 44980억 → 4.5조
  assert.equal(p.text('aum'), '4.5조원');
  // 2025.11(12번째): 12200+11300+7100+3100+3450+1110 = 38260억. 6720/38260 = 17.56%
  assert.equal(p.text('aumD'), '2025.11 말 3.8조원 대비 +17.6%');
  // 12개월 순유입: 1800+3000+960+(50×6−30×6=120)−480+120 = 5520억 → +0.55조
  assert.equal(p.text('flow'), '+0.55조원');
  assert.deepEqual(p.$('div').querySelectorAll('.v').map((e) => e.textContent), ['+1,800', '+3,000', '+960', '+120', '−480', '+120']);
  // 거래대금 1120~1230억 평균 1175억 → 0.12조
  assert.equal(p.text('tv'), '0.12조원');
});
test('정상: 거래 집중도와 정렬', () => {
  const p = open(F);
  // 상위 셋 120+110+100 = 330, 전체 120+110+…+10 = 780 → 42.3%
  assert.match(p.text('concCap'), /상위 3종목이 아래 후보 12종목 거래대금의 42\.3%/);
  p.set('sortBy', 'turn');
  // 회전율 가장 높은 것은 90/500 = 18.0%
  assert.deepEqual(conc(p)[0].slice(1, 6), ['가상 인버스 D', '레버리지·인버스', '90', '500', '18.0%']);
  assert.equal(p.text('concT'), '회전율 상위 10종목');
});
test('올해 단추는 전년 말과 비교한다', () => {
  const p = open(F);
  p.$('per').querySelectorAll('button').find((b) => b.textContent === '올해').click();
  // 2025.12(13번째): 12400+11600+7200+3000+3400+1120 = 38720. 6260/38720 = 16.17%
  assert.equal(p.text('aumD'), '2025.12 말 3.9조원 대비 +16.2%');
});
test('경계: 순자산 0에서 나누지 않고, 짧은 자료에서는 기간 단추를 줄인다', () => {
  const p = open(F, () => ({ months: ['2026-01', '2026-02'], types: [{ name: '<i>가</i>', aum: [0, 10000], flow: [0, 5] }],
    turnover: [0, 0], count: [1, 2], funds: [{ name: '<i>x</i>', type: 0, aum: 0, tv: 0 }] }));
  assert.equal(p.text('aumD'), '2026.01 말 0.0조원 대비 (증감률 계산 불가)');
  assert.deepEqual(p.$('per').children.map((b) => b.textContent), ['올해', '전체']);
  assert.deepEqual(conc(p)[0].slice(5), ['—', '—']);
  assert.equal(p.$('view').querySelectorAll('i').filter((e) => e.textContent).length, 0);
  assert.doesNotMatch(p.$('view').innerHTML, /NaN|Infinity/);
});
test('차트의 "조원" 단위와 맨 위 눈금 글자가 떨어져 있다', () => {
  const p = open(F);
  const t = p.$('trend').querySelectorAll('text').filter((e) => e.getAttribute('text-anchor') === 'end' && e.getAttribute('x') === '42');
  const at = (s) => +t.find((e) => e.textContent === s).getAttribute('y');
  // 3.826~4.498조, 눈금 0.2 → 3.8~4.6. 그림 위 여백 30이면 맨 위 눈금 선 30, 글자 기준선 34. 단위 기준선 10 → 24px 차이(12px 글자 두 줄)
  assert.equal(at('조원'), 10);
  assert.equal(at('4.6'), 34);
  // 높이 232 − 아래 여백 26 = 206이 맨 아래 선, 글자 기준선 210
  assert.equal(at('3.8'), 210);
});
test('경계: 음수 순자산과 끊긴 달은 멈춘다', () => {
  assert.match(open(F, (d) => { d.types[2].aum[0] = -1; }).text('dataError'), /3번째 유형/);
  assert.match(open(F, (d) => { d.months.splice(3, 1); }).text('dataError'), /months/);
});
