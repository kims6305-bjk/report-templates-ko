import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';

const F = curated('water-use-leakage-compare');
const r = (short, pop, use, cover, leak) => ({ short, name: short + '시', pop, use, cover, leak });
const D = (...regions) => ({ data: () => ({ firstYear: 2029, regions }) });
const two = () => D(r('갑', 100, [200, 210], 90, [10, 20]), r('을', 300, [300, 300], 100, [30, 40]));

test('정상: 가중평균과 전체 대비', () => {
  const p = open(F, two());
  // 사용량 (100*200+300*300)/400 = 275.0, 200-275 = -75.0. 전년 210 → -10.0
  assert.match(p.text('ak'), /275\.0 L/);
  assert.equal(p.text('ud'), '−75.0 L');
  assert.equal(p.text('prev'), '▼ 10.0 L');
  // 보급률 (100*90+300*100)/400 = 97.5 → -7.5
  assert.equal(p.text('cd'), '전체 97.5% 대비 −7.5%p');
  // 누수율 가중치 100*200=2만, 300*300=9만: (20*2+40*9)/11 = 36.36 → 36.4, 20-36.4 = -16.4
  assert.equal(p.text('ld'), '전체 36.4% 대비 −16.4%p');
});
test('경계: 사용량이 같으면 같은 순위, 전년과 같으면 변동 없음', () => {
  const p = open(F, D(r('갑', 1, [100, 100], 50, [5, 5]), r('을', 1, [100, 90], 50, [5, 5])));
  assert.equal(p.text('ur'), '2곳 중 1위');
  p.set('region', '을');
  assert.equal(p.text('ur'), '2곳 중 1위');
  p.set('region', '갑');
  assert.equal(p.text('prev'), '변동 없음');
  assert.match(p.text('say'), /2029년과 같습니다/);
});
test('경계: 누수율 추이는 양 끝 해에서 멈춘다', () => {
  const p = open(F, two());
  const key = (k) => p.$('line').dispatch('keydown', { key: k });
  key('ArrowRight'); assert.match(p.text('at'), /^2030년/);
  key('ArrowLeft'); key('ArrowLeft');
  assert.match(p.text('at'), /^2029년갑 10\.0%전체 26\.4%/); // (10*2+30*9)/11 = 26.36
});
test('DATA를 바꾸면 지역 수·표·그래프 축이 따라온다', () => {
  const p = open(F, D(r('갑', 100, [900, 900], 90, [70, 80]), r('<u>', 100, [100, 100], 100, [1, 2]), r('병', 0, [1, 1], 1, [1, 1])));
  assert.equal(p.text('cnt'), '3');
  assert.match(p.text('rank'), /1000 L\/일/); // 최댓값 900을 덮는 축
  assert.match(p.text('all'), /전체500\.095\.0/); // (900+100)/2, (90+100)/2, 인구 0은 무게 0
  assert.equal(p.document.querySelectorAll('u').length, 0);
});
