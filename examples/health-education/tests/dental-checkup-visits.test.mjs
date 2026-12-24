import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('dental-checkup-visits');
const age = (p, name) => p.$('fAge').children.find((b) => b.textContent === name).click();
const cells = (p, r) => p.$('rows').children.find((t) => t.children[0].textContent === r).children.map((c) => c.textContent);

test('정상: 하람 2025년', () => {
  const p = open(F); p.set('fRegion', '하람');
  // 대상 24+26×3+30×2+32×2+30+24+18+14+10+6=328천 명
  // 수검 9,410+12,530×2+13,310+16,260×2+18,940+19,900+16,860+13,250+9,040+5,630+3,320+1,450=168,690 → 51.430%
  assert.equal(p.text('rate'), '51.4');
  assert.equal(p.text('kMiss'), '159,310명'); // 328,000-168,690
  // 2024년 수검 166,070 → 50.631% → 50.6. 51.4-50.6=0.8
  assert.equal(p.text('rateD'), '▲ 0.8%p 전년보다 올랐습니다');
  assert.equal(p.text('kPpd'), '1,295명'); // 382,000/295=1,294.9
  assert.match(p.text('rateC'), /^17개 지역 중 17위/);
});
test('경계: 연령 구간은 양 끝 칸을 포함한다', () => {
  const p = open(F); p.set('fRegion', '하람'); age(p, '20–34세');
  // (9,410+12,530+12,530)/(24,000+26,000+26,000)=34,470/76,000=45.355%
  assert.equal(p.text('rate'), '45.4');
  assert.equal(p.$('ageRows').children.length, 3);
  assert.equal(cells(p, '하람')[2], '1,295'); // 의사 1인당 인구는 그대로
});
test('경계: 첫 해는 고를 수 없고, 고를 수 있는 가장 이른 해에도 전년 비교가 된다', () => {
  const p = open(F);
  const ys = p.$('fYear').children.map((o) => o.value);
  assert.equal(ys.at(-1), '2017');
  p.set('fYear', '2017');
  assert.match(p.text('rateD'), /전년/);
  assert.match(p.text('trC'), /^2016년/);
});
test('경계: 빈 값과 대상 0은 0%가 아니라 자료 없음', () => {
  const p = open(F, { edit(D) { D.regions['하람'][2025].screened[0] = null; D.regions['가온'][2025].target.fill(0); D.regions['가온'][2025].screened.fill(0); } });
  p.set('fRegion', '하람'); assert.equal(p.text('rate'), '자료 없음'); assert.equal(p.text('rateD'), '전년과 비교할 자료가 없습니다');
  p.set('fRegion', '가온'); assert.equal(p.text('rate'), '자료 없음');
  assert.equal(cells(p, '가온')[1], '—');
});
test('DATA를 바꾸면 표·요약·연령 단추·연도가 따라온다', () => {
  const p = open(F, { edit(D) {
    D.ages = ['20–49세', '50세 이상']; D.years = [2030, 2031]; D.groups = [['젊은 층', 0, 0]];
    const r = (s, c) => ({ pop: 1000, dentists: 2, target: [100, 100], screened: s, visits: [10, 10], cost: c });
    D.regions = { '새곳': { 2030: r([50, 50], [10, 10]), 2031: r([40, 20], [5, 10]) }, '<s>곳</s>': { 2030: r([10, 10], [1, 1]), 2031: r([90, 90], [2, 3]) } };
  } });
  assert.equal(p.text('rate'), '60.0'); // (60+180)/400
  assert.equal(p.text('rateD'), '▲ 30.0%p 전년보다 올랐습니다'); // 전년 120/400=30.0
  assert.equal(p.text('ageRange'), '20–49세부터 50세 이상까지');
  assert.equal(p.$('fAge').children.length, 2);
  assert.match(p.text('trC'), /2030년 22억원에서 9\.1% 줄었습니다/); // 22 → 20, 2/22=9.09%
  assert.deepEqual(cells(p, '새곳').slice(1), ['30.0', '500', '2.0', '15']);
  assert.equal(p.document.querySelectorAll('s').length, 0);
});
test('틀린 DATA는 결과를 내지 않는다', () => {
  for (const edit of [(D) => { D.regions['가온'][2020].cost[0] = '96'; }, (D) => { D.regions['가온'][2020].target.pop(); }, (D) => { D.regions['가온'][2020].screened[0] = 1e7; }, (D) => { D.groups[3][2] = 99; }]) {
    const p = open(F, { edit });
    assert.equal(p.$('view').hidden, true);
    assert.equal(p.text('rate'), '');
  }
});
