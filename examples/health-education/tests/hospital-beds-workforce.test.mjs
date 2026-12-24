import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('hospital-beds-workforce');
const row = (p, i) => p.$('stat').children[i].children.map((c) => c.textContent);

test('정상: 전체는 지역 합계로 계산', () => {
  const p = open(F);
  // 병상 96,000+140,000+97,500+48,000+99,000+70,000+45,000+64,000+31,500+66,000+62,500+26,000+11,000 = 856,500
  // 인구 800+700+650+600+550+500+450+400+350+300+250+200+100 = 5,850만 → 856,500/58,500천 = 14.641
  assert.equal(p.text('hV'), '14.6');
  assert.equal(row(p, 1)[1], '856,500');
  assert.match(p.text('sumNote'), /13개 지역의 합계/);
});
test('경계: 줄어든 지역', () => {
  const p = open(F); p.set('rg', '라온');
  // 48,000/6,000천=8.0, 전년 49,200/6,000천=8.2, 전체 14.6-8.0=6.6
  assert.equal(p.text('hD'), '2023년 8.2 → 2024년 8.0 · 전체 지역 14.6보다 6.6 적음');
  assert.deepEqual(row(p, 1), ['병상 개', '48,000', '49,200', '▼ 2.4%']); // -1,200/49,200=-2.439%
  // 약사 2,460명·2,520명 → 천 명 2.5·2.5, 증감은 원값 -60/2,520=-2.381%
  assert.deepEqual(row(p, 4), ['약사 천 명', '2.5', '2.5', '▼ 2.4%']);
});
test('경계: 변화 0은 화살표 없음, 인구 0은 나누지 않음, 전년 0은 비교 불가', () => {
  const p = open(F, { edit(D) { D.regions[3].population = [0, 0]; D.regions[3].beds = [0, 10]; } });
  p.set('rg', '나래');
  assert.equal(row(p, 1)[3], '변동 없음'); // 140,000 → 140,000
  p.set('rg', '라온');
  assert.equal(p.text('hV'), '—');
  assert.equal(row(p, 1)[3], '비교 불가');
});
test('막대를 누르면 그 지역으로 바뀐다', () => {
  const p = open(F);
  const g = p.$('bars').querySelectorAll('.pick');
  assert.equal(g.length, 13);
  assert.equal(g[0].getAttribute('data-k'), '도담'); // 62,500/2,500천=25.0이 가장 크다
  g[0].click();
  assert.equal(p.text('hR'), '도담'); assert.equal(p.text('hV'), '25.0');
});
test('DATA를 바꾸면 합계·연도·지역 수·그래프가 따라온다', () => {
  const p = open(F, { edit(D) {
    D.years = [2030, 2031]; D.regions = D.regions.slice(0, 2);
    D.regions.forEach((r) => { for (const k of ['doctors', 'nurses', 'pharmacists']) r[k] = [1000, 2000]; r.population = [1000, 1000]; });
    D.regions[0].name = '<i>새지역</i>'; D.regions[0].beds = [10, 20]; D.regions[1].beds = [10, 10];
  } });
  assert.equal(p.text('hV'), '15.0'); // 30병상/2천 명
  assert.equal(p.text('hD'), '2030년 10.0 → 2031년 15.0');
  assert.deepEqual(row(p, 2), ['의사 천 명', '4.0', '2.0', '▲ 100.0%']);
  assert.equal(p.text('thC'), '2031년');
  assert.equal(p.text('subN'), '2개 지역');
  assert.equal(p.document.querySelectorAll('i').filter((e) => e.textContent === '새지역').length, 0);
  assert.doesNotMatch(p.$('view').textContent, /2024|2015/);
});
test('틀린 DATA는 결과를 내지 않는다', () => {
  for (const edit of [(D) => { D.regions[0].beds[1] = '96000'; }, (D) => { D.regions[1].doctors.pop(); }, (D) => { D.regions[1].name = D.regions[0].name; }]) {
    const p = open(F, { edit });
    assert.equal(p.$('view').hidden, true);
    assert.equal(p.text('hV'), '—');
  }
});
