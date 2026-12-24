import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('government-debt-bond-yield-board');
const trs = (p) => p.document.querySelectorAll('#tbl tbody tr').map((r) => r.textContent);
const small = (d) => { d.years = [2030, 2031]; d.debt = [50, 40]; d.gdp = [100, 100]; d.yields = [{ tenor: 1, rate: [2, 2.5] }, { tenor: 7, rate: [1.5, -0.25] }]; d.spread = [7, 1]; d.tenor = 7; };

test('정상: 채무 비율과 금리', () => {
  const p = open(F);
  assert.equal(p.text('ratio'), '137.6'); // 9907.2 ÷ 7200.0
  assert.match(p.text('ratioD'), /▲ 5\.1%p 상승/); // 137.6 − 132.5(9224.0÷6960.0=1.32529)
  assert.equal(p.text('why'), '1년 사이 채무는 7.4% 늘고 GDP는 3.4% 늘었습니다.'); // 1.07407, 1.03448
  assert.match(p.text('quote'), /국고채 10년 금리8\.94%2025년 평균▼ 22bp/);
  assert.match(p.text('quote'), /44bp2025년 평균▲ 26bp/); // 8.94−8.50, 전년 9.16−8.98=18
});
test('만기를 고르면 요약·연도별 표가 함께 바뀐다', () => {
  const p = open(F); const e = p.$('t2'); e.checked = true; e.dispatch('change');
  assert.match(p.text('quote'), /국고채 2년 금리8\.42%2025년 평균▼ 64bp/); // 8.42 − 9.06
  assert.match(trs(p)[0], /8\.42▼ 64$/); assert.match(p.text('h-year'), /2년/);
});
test('DATA를 바꾸면 문장·축 설명·만기 목록이 따라온다', () => {
  const p = open(F, { change: small });
  assert.equal(p.text('ratio'), '40.0'); assert.match(p.text('ratioD'), /▼ 10\.0%p 하락/);
  assert.equal(p.text('why'), '1년 사이 채무는 20.0% 줄고 GDP는 그대로입니다.');
  assert.match(p.text('quote'), /7년−1년 금리차−275bp2031년 평균▼ 225bp/); // −0.25−2.50, 전년 −50
  assert.match(p.text('quote'), /국고채 7년 금리−0\.25%/);
  // 비율 40~50을 4칸으로 나누면 2.5 간격 → 40에서 시작
  assert.match(p.text('srcR'), /2030~2031년.*40\.0%에서 시작/);
  assert.equal(p.document.querySelectorAll('#tenors input').length, 2);
  assert.match(trs(p)[1], /^203050\.0100\.050\.0—1\.50—$/);
});
test('경계: 전년 채무 0이면 증감률을 내지 않는다', () => {
  const p = open(F, { change: (d) => { small(d); d.debt = [0, 40]; } });
  assert.match(p.text('why'), /채무는 증감률을 낼 수 없고 GDP는 그대로입니다/);
});
test('경계: GDP 0, 없는 만기, 빠진 연도는 그리지 않는다', () => {
  assert.match(open(F, { change: (d) => { d.gdp[0] = 0; } }).text('bad'), /GDP는 0보다/);
  assert.match(open(F, { change: (d) => { d.spread = [10, 4]; } }).text('bad'), /yields에 없습니다/);
  assert.match(open(F, { change: (d) => { d.years[1] = 2019; } }).text('bad'), /"2016" 다음이 "2019"/);
});
test('자료 기준일이 따라오고 없는 날짜는 알린다', () => {
  assert.match(open(F, { change: (d) => { d.asof = '2028-02-29'; } }).text('ratioS'), /자료 기준일 2028-02-29/); // 2028년은 윤년
  for (const x of ['2027-02-29', '2027-13-01', '2027.1.5']) assert.match(open(F, { change: (d) => { d.asof = x; } }).text('bad'), /자료 기준일/, x);
  assert.doesNotMatch(open(F).text('srcT'), /기획재정부/);
});
