import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('population-projection-dependency');
// 사망·출생·이동이 없는 가장 단순한 가정. 계급마다 10천명, 남녀 반반
const still = (D) => {
  D.periods = 1; D.base = Array(18).fill(10); D.femaleShare = Array(18).fill(0.5); D.survival = Array(17).fill(1);
  D.lastDeath = [1, 1]; D.babySurvival = [1, 1];
  D.scenarios = [{ key: 'a', name: '가', tfr: 0, move: 0 }, { key: 'b', name: '나', tfr: 1.5, move: 0 }, { key: 'c', name: '다', tfr: 0, move: 2 }];
  D.start = 'a';
};
const scen = (p, k) => p.$('seg').querySelector(`[data-s="${k}"]`).click();
test('정상: 기준연도 부양비', () => {
  const p = open(F, still); p.set('year', '2025');
  // 0~14세 3계급 30, 15~64세 10계급 100, 65세 이상 5계급 50 → (30+50)/100
  assert.equal(p.text('hBig'), '80.0%'); assert.equal(p.text('kOld'), '50.0%'); assert.equal(p.text('kYoung'), '30.0%');
  assert.equal(p.text('kPop'), '18.0만명');                 // 180천명
  assert.equal(p.text('kShare'), '27.8%');                 // 50/180
  assert.match(p.text('gap'), /모든 시나리오가 같습니다/);
});
test('정상: 5년 뒤에는 한 계급씩 올라가고 85세 이상은 모두 사망한다', () => {
  const p = open(F, still);
  // 0~4세 0명, 나머지 17계급 10천명 → 170천명. (20+50)/100 = 70%
  assert.equal(p.text('kPop'), '17.0만명'); assert.equal(p.text('hBig'), '70.0%');
  assert.equal(p.text('hSub'), '2025년 80.0%에서 −10.0%p');
});
test('정상: 출생과 순유입', () => {
  const p = open(F, still);
  // 25~39세 여성 5×3=15천명, 나이 한 살당 1천명 × 1.5명 × 5년 = 7.5천명 → 유소년 (7.5+20)/100
  scen(p, 'b'); assert.equal(p.text('kYoung'), '27.5%');
  // 한 해 2천명 × 5년 = 10천명이 20~34세로 → 일하는 나이 110. 70/110 = 63.6%
  scen(p, 'c'); assert.equal(p.text('hBig'), '63.6%'); assert.equal(p.text('kPop'), '18.0만명');
});
test('경계: 연도 끝값과 범위 밖 값', () => {
  const p = open(F); p.set('year', '2070'); assert.equal(p.text('yearOut'), '2070');
  p.set('year', '2090'); assert.equal(p.text('yearOut'), '2070');
  assert.doesNotMatch(p.$('trend').innerHTML, /NaN/);
});
test('경계: 사망률 배수가 남녀에 따로 걸린다', () => {
  const p = open(F, (D) => { still(D); D.survival = Array(17).fill(0.9); D.improve = 1; });
  // 남 5×(1−0.1×1.3)=4.35, 여 5×(1−0.1×0.75)=4.625 → 계급당 8.975 × 17 = 152.575천명 → 15.3만명
  assert.equal(p.text('kPop'), '15.3만명');
});
test('DATA: 시나리오 이름과 기준연도를 바꾸면 화면이 따라온다', () => {
  const p = open(F, (D) => { still(D); D.baseYear = 2030; });
  assert.match(p.text('tbody'), /가0\.00명/);
  assert.match(p.text('gap'), /^2035년 다에서 가를 뺀 총인구 차이는 1\.0만명/); // 이동 10천명
});
