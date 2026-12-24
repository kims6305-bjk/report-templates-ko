import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('stock-market-turnover-cap');
const rows = (p, id) => p.$(id).querySelectorAll('tbody tr').map((r) => r.children.map((c) => c.textContent));

test('정상: 합계, 증감, 비중, 표', () => {
  const p = open(F);
  // 120000+45000+900 = 165900억 = 16.6조 / 전년 100000+50000+1000 = 151000억 = 15.1조
  assert.equal(p.text('kpiCap'), '16.6조원');
  // 14900/151000 = 9.867% → 9.9%, 14900억 = 1.49조 → 1.5조
  assert.match(p.text('kpiCapSub'), /▲ 9\.9%.*15\.1조원.*\+1\.5조원/);
  // 비중 72.332/27.124/0.542 → 내림 72.3/27.1/0.5 = 99.9, 나머지 0.1은 나머지가 가장 큰 셋째(0.0425)에
  assert.deepEqual(p.$('shareList').querySelectorAll('li').map((l) => l.children[2].textContent), ['72.3%', '27.1%', '0.6%', '100.0%']);
  // 거래대금 합 15000+4000+20 = 19020, 전년 10000+5000+30 = 15030, 3990/15030 = 26.547% → 26.5%
  assert.deepEqual(rows(p, 'yoyTable').at(-1), ['합계', '15.1조원', '16.6조원', '▲ 9.9%', '1.5조원', '1.9조원', '▲ 26.5%']);
});
test('시장 단추를 누르면 요약과 월별 표가 바뀐다', () => {
  const p = open(F);
  p.$('tabs').children[2].click();
  // 성장시장 5000 → 4000: -20.0%, 최고는 첫 달 5000억
  assert.match(p.text('trendFoot'), /2026\.11 4,000억원.*▼ 20\.0%.*최고 2025\.11 5,000억원/);
  assert.equal(rows(p, 'trendTable').length, 13);
});
test('경계: 전년 값이 0이면 증감률을 내지 않고, 전체가 0이면 비중도 내지 않는다', () => {
  const p = open(F, (d) => { d.markets.forEach((m) => { m.capPrev = 0; }); });
  assert.match(p.text('kpiCapSub'), /비교 불가/);
  const z = open(F, (d) => { d.markets.forEach((m) => { m.capPrev = m.capCur = 0; m.tv = m.tv.map(() => 0); }); });
  assert.equal(z.text('shareTotal'), '—');
  assert.doesNotMatch(z.$('view').innerHTML, /NaN|Infinity/);
});
test('DATA를 바꾸면 달 이름, 비교 월, 요약이 따라온다', () => {
  const p = open(F, () => ({ months: Array.from({ length: 14 }, (_, i) => `${2023 + Math.floor((i + 11) / 12)}-${String((i + 11) % 12 + 1).padStart(2, '0')}`),
    markets: [{ name: '<b>X</b>', tv: [9, 100, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 50], capPrev: 400, capCur: 300 }] }));
  // 2023-12부터 14개월 → 기준 2025-01, 전년 동월 2024-01(100). 50/100 → -50%. 시총 300/400 → -25%
  assert.equal(p.text('asof'), '기준 2025.01 월말');
  assert.match(p.text('trendFoot'), /▼ 50\.0%.*최고 2024\.01 100억원/);
  assert.match(p.text('kpiCapSub'), /▼ 25\.0%/);
  assert.equal(p.$('view').querySelectorAll('b').length, 0);
  assert.match(p.text('capNames'), /<b>X<\/b>/);
});
test('경계: DATA 모양이 틀리면 이유를 적고 멈춘다', () => {
  const p = open(F, (d) => { d.markets[0].tv[3] = '1만2천'; });
  assert.match(p.text('dataError'), /1번째 시장 tv/);
  assert.equal(p.$('view').hidden, true);
  assert.match(open(F, (d) => { d.months[5] = '2026-13'; }).text('dataError'), /months/);
});
