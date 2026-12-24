import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';

const F = curated('waste-recycling-rate');
const Z = [0, 0, 0, 0];
const D = (amounts) => ({ data: () => ({ firstYear: 2029, types: ['갑폐기물', '을폐기'], ways: ['재활용', '소각', '매립', '기타'], amounts }) });
const one = (rec, rest) => D({ 가: [[[50, 50, 0, 0], Z], [[rec, rest, 0, 0], Z]] });

test('정상: 재활용률과 목표까지 남은 양', () => {
  const p = open(F, one(866, 134));
  assert.equal(p.text('big'), '86.6%'); // 866/1000
  // 목표 87% → 870 필요, 870-866 = 4천 톤, 87.0-86.6 = 0.4%p
  assert.match(p.text('verdict'), /목표 미달 0\.4%p.*4천 톤.*87\.0%/);
  assert.match(p.text('facts'), /발생량 전년 대비▲ 900\.0%/); // 100 → 1000
  assert.match(p.text('facts'), /▲ 36\.6%p 개선/); // 50.0 → 86.6
  p.set('goal', '86.6');
  assert.match(p.text('verdict'), /목표 달성목표 86\.6%와 같음/);
});
test('경계: 87.0%로 보여도 실제로 모자라면 미달이다', () => {
  // 8696/10000 = 86.96% → 표시 87.0%. 필요 8700-8696 = 4천 톤
  const p = open(F, one(8696, 1304));
  assert.equal(p.text('big'), '87.0%');
  assert.match(p.text('verdict'), /목표 미달 0\.1%p 미만.*4천 톤/);
});
test('경계: 잘못된 목표는 이유를 알리고 직전 값으로 계산한다고 적는다', () => {
  const p = open(F, one(866, 134));
  p.set('goal', '80');
  const before = p.text('verdict');
  for (const bad of ['', '-5', '150', '100.1', '1만', '8 7', '87.25', 'abc', '1e1']) {
    p.set('goal', bad);
    assert.equal(p.$('goalErr').hidden, false, bad);
    assert.match(p.text('goalErr'), /직전 값 80\.0%로 계산 중/);
    assert.equal(p.$('goal').getAttribute('aria-invalid'), 'true');
    assert.equal(p.text('verdict'), before);
  }
  p.set('goal', '100');
  assert.equal(p.$('goalErr').hidden, true);
  assert.match(p.text('verdict'), /134천 톤/); // 1000-866
});
test('경계: 발생량이 0이면 나누지 않는다', () => {
  const p = open(F, D({ 가: [[Z, Z], [Z, Z]] }));
  assert.match(p.text('verdict'), /재활용률을 낼 수 없습니다/);
  assert.match(p.text('facts'), /비교 불가/);
  assert.doesNotMatch(p.document.querySelector('main').innerHTML, /NaN|Infinity/);
});
test('DATA를 바꾸면 지역·순위·전체가 따라온다', () => {
  const p = open(F, D({ 가: [[[1, 1, 0, 0], Z], [[10, 10, 0, 0], Z]], '<i>나': [[[1, 1, 0, 0], Z], [[60, 20, 0, 0], Z]] }));
  assert.match(p.text('scope'), /2개 지역 · 2029~2030년/);
  assert.equal(p.text('big'), '70.0%'); // (10+60)/(20+80)
  assert.match(p.text('rankT'), /^1<i>나8075\.0%2가2050\.0%/);
  p.$('rankT').querySelectorAll('button')[1].click();
  assert.equal(p.text('big'), '50.0%');
  assert.match(p.text('rankH'), /가 발생량 2위, 재활용률 2위/);
});
test('법령 대조: 사업장비배출시설계 정의와 지정폐기물 합계 안내', () => {
  const p = open(F), t = p.document.querySelector('main').textContent;
  assert.match(t, /배출시설 등의 운영과 관련되지 않은 폐기물/);
  assert.doesNotMatch(t, /관계없이/);
  assert.match(p.text('desig'), /합계에는 지정폐기물이 들어 있어/);
  assert.equal(open(F, one(1, 1)).text('desig'), ''); // 종류에 지정폐기물이 없으면 안내도 없다
});
