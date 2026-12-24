import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('birth-marriage-household-trend');
const small = (D) => {
  D.years = [2020, 2021]; D.births = [100, 120]; D.tfr = [1.5, 1.4]; D.marriages = [80, 80];
  D.houseTypes = ['가', '나', '다']; D.census = { 2020: [1, 1, 1] };
  D.regions = [{ name: '갑', tfr: [1.6, 1.3] }, { name: '을', tfr: [1.4, 1.5] }];
};
test('정상: 기본 자료의 요약 문장', () => {
  const p = open(F);
  // DATA의 첫 해 9,820명 − 마지막 해 6,780명 = 3,040명
  assert.match(p.text('lede'), /2025년 출생아 6,780명, 혼인 5,610건\. 2010년과 견주면 출생아는 3,040명 줄었다/);
  assert.equal(p.text('k-birth-d'), '전년 대비 ▲ 170명');    // 6,780 − 6,610
});
test('DATA: 값을 바꾸면 방향, 최고 지역, 표가 따라온다', () => {
  const p = open(F, small);
  assert.match(p.text('lede'), /20명 늘었다/);
  assert.equal(p.text('k-mar-d'), '전년 대비 변화 없음');
  assert.match(p.text('k-tfr-note'), /▼ 0\.10명/);          // 1.40 − 1.50
  assert.match(p.text('rg-sub'), /최고 을 1\.50명, 최저 갑 1\.30명/);
  assert.equal(p.text('hh-total'), '3');
});
test('경계: 비중 반올림 합이 100이 아니면 단수 차이를 알린다', () => {
  const p = open(F, small);                                // 1/3 = 33.3%, 세 개 더하면 99.9%
  assert.equal(p.text('hh-note'), '반올림한 비중을 더하면 99.9%입니다. 단수 차이입니다.');
});
test('경계: 첫 조사보다 앞선 해에는 가구 비중을 내지 않는다', () => {
  const p = open(F, (D) => { small(D); D.census = { 2021: [1, 1, 2] }; }); p.set('year', '2020');
  assert.equal(p.text('k-one'), '—');
  assert.equal(p.text('hh-sub'), '2020년까지의 조사 자료가 없습니다.');
  assert.equal(p.text('k-birth-d'), '전년 자료 없음');
});
test('경계: 시작 연도가 더 늦으면 옮긴 사실을 알리고 한 해도 점으로 보인다', () => {
  const p = open(F); p.set('year', '2015'); p.set('from', '2020');
  assert.equal(p.text('msg'), '시작 연도가 기준 연도보다 늦어 기준 연도를 2020년으로 옮겼습니다.');
  assert.equal(p.$('year').value, '2020');
  assert.equal(p.$('chart').querySelectorAll('circle').length, 2);
  assert.match(p.text('chart-sub'), /한 해만/);
  p.click('reset'); assert.equal(p.text('msg'), '');
});
test('조사한 해는 그 조사를, 조사 사이의 해는 바로 앞 조사를 쓴다', () => {
  const p = open(F);
  assert.match(p.text('k-one-lab'), /2025년 조사/); p.set('year', '2019');
  assert.match(p.text('k-one-lab'), /2015년 조사/);
});
