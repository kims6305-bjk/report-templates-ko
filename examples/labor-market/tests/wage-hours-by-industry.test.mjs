import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('wage-hours-by-industry');
const row = (p, name) => p.$('tbody').children.find((r) => r.children[0].textContent === name).children.map((c) => c.textContent);

test('정상: 전 산업 값은 근로자 수 가중평균, 나머지는 보이는 값으로 계산', () => {
  const p = open(F);
  // 임금×근로자 합 = 10000+19200+27600+27000+4200+96000+32400+41600+27200+24000+30800+10400+8800 = 359200, ÷ 1000 = 359.2
  assert.equal(p.text('kWage'), '359.2만원');
  // 전년 350.0 → +9.2
  assert.match(p.text('kWageDelta'), /350\.0만원에서 ▲ 9\.2만원/);
  // 9.2 ÷ 350 = 2.628…% → 2.6
  assert.equal(p.text('kGrowth'), '2.6%');
  // 시간×근로자 합 = 760+1480+2280+2280+420+9840+3150+5070+3360+2560+3960+1560+1360 = 38080 → 38.08 → 38.1, 전년 38.5
  assert.equal(p.text('kHours'), '38.1시간');
  assert.match(p.text('kHoursSub'), /−0\.4시간/);
  // 38.1×4.345 = 165.5445, 3592000 ÷ 165.5445 = 21698.09…
  assert.equal(p.text('kHourly'), '21,698원');
  // 제조업 41.0−38.1 = +2.9, 41×4.345 = 178.145, 4000000 ÷ 178.145 = 22453.6 → 22,454
  assert.deepEqual(row(p, '제조업'), ['제조업', '41.0', '+2.9', '400.0', '22,454원']);
  // 500 ÷ 220 = 2.27
  assert.match(p.text('sortNote'), /1위 전기·가스 500\.0만원, 가장 낮은 숙박·음식점의 2\.3배/);
  // 2022: 330/315 = 1.0476 → 4.8 / 2020: 303/300 → 1.0 / 누적 359.2/300 = 1.1973
  assert.equal(p.text('trendNote'), '가장 높은 해는 2022년 4.8%, 가장 낮은 해는 2020년 1.0%입니다. 2019년과 견주면 임금은 19.7% 높습니다.');
});

test('경계: 평균보다 정확히 2시간 긴 업종은 강조, 같은 값은 같은 순위', () => {
  // 두 업종 근로자 같음: (40+36)/2 = 38.0, 40−38 = 2.0
  const p = open(F, { data: (d) => { d.industries = [['갑', 10, 200, 40], ['을', 10, 200, 36]]; } });
  assert.equal(p.$('tbody').children[0].children[2].className, 'n over');
  assert.equal(p.$('tbody').children[1].children[2].className, 'n');
  assert.deepEqual(p.document.querySelectorAll('#ranks .rk').slice(1).map((e) => e.textContent), ['1', '1']);
});

test('경계: 임금이 줄면 문구·부호·축이 따라 바뀐다', () => {
  const p = open(F, { data: (d) => { d.period = '1~6월 평균'; d.past = [[2024, 400, 40], [2025, 400, 40]]; d.industries = [['갑', 1, 380, 40]]; } });
  // 380/400−1 = −5.0%
  assert.equal(p.text('kGrowth'), '−5.0%');
  assert.match(p.text('kWageDelta'), /▼ 20\.0만원/);
  assert.match(p.text('trendNote'), /가장 높은 해는 2025년 0\.0%, 가장 낮은 해는 2026년 −5\.0%.*2024년과 견주면 임금은 5\.0% 낮습니다/);
  assert.match(p.text('mBasis'), /2026년 1~6월 평균/);
  assert.match(p.$('plot').textContent, /−/);
  assert.doesNotMatch(p.$('plot').innerHTML, /NaN|Infinity/);
});

test('정렬 단추와 잘못된 DATA, 이름의 태그', () => {
  const p = open(F);
  p.click('sHours');
  assert.equal(p.$('sHours').getAttribute('aria-pressed'), 'true');
  assert.match(p.text('sortNote'), /최장 광업 42\.0시간, 최단 교육서비스 32\.0시간/);
  const q = open(F, { data: (d) => { d.past[0][1] = 0; } });
  assert.equal(q.$('dataErr').hidden, false);
  assert.match(q.text('dataErr'), /2019년의 임금·근로시간은 0보다 큰/);
  assert.equal(q.text('kWage'), '');
  const x = open(F, { data: (d) => { d.industries[0][0] = '<img src=x>'; } });
  assert.equal(x.document.querySelectorAll('img').length, 0);
});
