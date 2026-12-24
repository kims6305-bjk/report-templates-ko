import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';

const F = curated('park-visitors-yoy');
const D = (...parks) => ({ data: () => ({ year: 2030, parks: parks.map(([name, cur, prev]) => ({ name, cur, prev })) }) });

test('정상: 합계·증감률·최다 월', () => {
  const p = open(F, D(['갑산', [1.1, 2.2, 3.3], [2, 2, 2]], ['을내', [2, 2, 2], [2, 2, 2]]));
  // 갑산 1.1+2.2+3.3 = 6.6, 전년 6.0 → +10.0%. 을내 6.0 → 0. 합계 12.6 vs 12.0 → 0.6/12 = 5.0%
  assert.equal(p.text('tbody'), '갑산6.66.0▲ 10.0%을내6.06.0±0.0%');
  assert.equal(p.text('tfoot'), '합계12.612.0▲ 5.0%');
  assert.equal(p.text('kTotal'), '12.6만 명'); // 큰 숫자와 표 합계가 같은 자릿수
  assert.equal(p.text('kParksFoot'), '증가 1곳 · 감소 0곳 · 같음 1곳');
  // 월 합계 3.1, 4.2, 5.3 → 3월, 5.3/12.6 = 42.06%
  assert.equal(p.text('kPeak'), '3월');
  assert.match(p.text('kPeakFoot'), /5\.3만 명 · 누적의 42\.1%/);
});
test('경계: 전년 0이면 비교 불가, 0.4% 증가를 0으로 뭉개지 않는다', () => {
  const p = open(F, D(['갑', [100.4], [100]], ['을', [1], [0]]));
  assert.equal(p.text('tbody'), '갑100.4100.0▲ 0.4%을1.00.0비교 불가'); // 0.4/100 = 0.4%
});
test('경계: 최다 월이 둘이면 둘 다, 전부 0이면 비중 없음', () => {
  assert.equal(open(F, D(['갑', [5, 1, 5], [1, 1, 1]])).text('kPeak'), '1·3월');
  const p = open(F, D(['갑', [0, 0], [0, 0]]));
  assert.match(p.text('kPeakFoot'), /누적의 —/);
  assert.doesNotMatch(p.$('line').innerHTML, /NaN/);
});
test('DATA를 바꾸면 연도·달 수·설명이 따라오고, 공원을 누르면 추이가 바뀐다', () => {
  const p = open(F, D(['갑산', [1, 2], [1, 1]], ['을내', [9, 1], [1, 1]]));
  assert.equal(p.text('span'), '2030년 1~2월');
  assert.match(p.text('lede'), /^을내가 10\.0만 명으로 가장 많고, 전체로는 1월에 한 달 10\.0만 명/); // 1월 1+9 = 10
  assert.equal(p.text('kLastLab'), '2월 탐방객');
  p.$('bars').querySelectorAll('.bar-btn')[1].click();
  assert.equal(p.text('h-line'), '갑산');
  assert.match(p.text('peakNote'), /2월 2\.0만 명으로, 1~2월 누적 3\.0만 명의 66\.7%/); // 2/3
});
