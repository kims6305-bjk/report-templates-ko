import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';

const F = curated('forest-fire-season-trend');
const m = (o) => Array.from({ length: 12 }, (_, i) => o[i + 1] || 0);
const yr = (year, o) => ({ year, monthly: m({ 1: 5, 3: 10, 4: 5, 5: 5, 12: 15 }), byRegion: [20, 12, 8], area: 10, planted: 100, forest: 50, ...o });
const D = (...years) => ({ data: () => ({ regions: ['갑도', '을도', '기타'], years }) });

test('정상: 봄철 비중과 건당 면적', () => {
  const p = open(F, D(yr(2029), yr(2030)));
  assert.equal(p.text('bV'), '40'); // 5+10+5+5+15
  assert.match(p.text('spring'), /20건, 연간의 50\.0%\. 가장 많은 달은 12월\(15건\)/); // 10+5+5 = 20, 20/40
  assert.equal(p.text('fP'), '0.25'); // 10/40
  assert.match(p.text('reg'), /갑도50\.0%을도30\.0%기타20\.0%/); // 20, 12, 8을 40으로 나눔
});
test('경계: 발생 0건이면 나누지 않는다', () => {
  const p = open(F, D(yr(2029), yr(2030, { monthly: m({}), byRegion: [0, 0, 0] })));
  assert.equal(p.text('fP'), '—');
  assert.match(p.text('spring'), /비중을 내지 않습니다/);
  assert.doesNotMatch(p.$('mon').innerHTML + p.$('reg').innerHTML, /NaN|Infinity/);
});
test('경계: 비중 합계는 100.0%, 지역 합이 다르면 알리고, 최다 달이 같으면 모두 적는다', () => {
  const p = open(F, D(yr(2029), yr(2030, { monthly: m({ 2: 2, 6: 2 }), byRegion: [1, 1, 1] })));
  // 1/3 = 33.3%씩 99.9% → 남은 0.1을 첫 칸에
  assert.match(p.text('reg'), /갑도33\.4%을도33\.3%기타33\.3%/);
  assert.match(p.text('regNote'), /지역별 건수 합계 3건이 월별 합계 4건과 다릅니다/);
  assert.match(p.text('spring'), /2·6월\(2건\)/);
});
test('DATA를 바꾸면 연도 단추·표·그래프 설명이 따라온다', () => {
  const p = open(F, D(yr(2028, { area: 7 }), yr(2029), yr(2030)));
  assert.equal(p.text('yrs'), '2028~2030년');
  assert.match(p.text('yT'), /^2030402010/); // 2030년, 40건, 봄 20건, 10ha
  p.$('years').querySelectorAll('button')[0].click();
  assert.equal(p.text('fA'), '7');
  p.click('reset');
  assert.equal(p.text('yL'), '2030');
});
