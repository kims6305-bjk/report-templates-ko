import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('process-yield-loss');

test('정상: 총 불량원가와 목표 97%', () => {
  const p = open(F);
  // 81×2,400=194,400 / 33×6,800=224,400 / 36×9,500=342,000 / 60×12,000=720,000 / 35×15,500=542,500 / 21×19,800=415,800
  assert.equal(p.text('totalT'), '2,439,100원');
  assert.equal(p.text('fAmt'), '2,439,100원');
  assert.equal(p.text('sDef'), '266개');
  assert.equal(p.text('sRty'), '76.9%'); // 앞 양품이 다음 투입이라 884/1150=0.7687
  // 목표 양품 1116,1037,1005,970,912,878 → 모자람 47+1+5+30+7+0=90
  assert.equal(p.text('sLack'), '90개');
  // 47×2,400+1×6,800+5×9,500+30×12,000+7×15,500 = 635,600
  assert.equal(p.text('sSave'), '−635,600원');
  assert.equal(p.text('sAfter'), '1,803,500원');
});
test('DATA만 바꾸면 총액, 표, 막대, 요약 문장이 따라온다', () => {
  const p = open(F, [/const DATA = \[[\s\S]*?\n\];/, "const DATA = [['가상1', 100, 90, 10], ['가상2', 90, 45, 20]];"]);
  // 10×10 + 45×20 = 1,000. 가상2가 90%
  assert.equal(p.text('totalT'), '1,000원');
  assert.match(p.text('lead'), /^가상2 1개 공정이 전체의 90\.0%입니다\. 불량률 1위도 가상2\(50\.0%\)/);
  assert.equal(p.document.querySelectorAll('#board li').length, 2);
  assert.equal(p.text('sRty'), '45.0%');
  assert.match(p.text('src'), /2개 공정/);
});
test('경계: 잘못된 칸이 있는 공정은 합계에서 빼고 이유를 적는다', () => {
  for (const [v, why] of [['1만2천', /숫자만/], ['-1', /음수/], ['0', /1개 이상/], ['1068', /양품 1,069개가 투입 1,068개보다/], ['', /미입력/], ['1 150', /숫자만/]]) {
    const p = open(F);
    p.set('in1', v);
    assert.match(p.text('msg1'), why);
    assert.equal(p.text('totalT'), '2,244,700원'); // 2,439,100 - 194,400
    assert.match(p.text('excl'), /합계와 누적 수율에서 빠졌습니다/);
  }
});
test('경계: 소수 단가 반올림과 불량 0', () => {
  const p = open(F);
  // 1.15원 × 불량 90개 = 103.5 → 104원 (소수로 바로 곱하면 103.49999…라 103이 된다)
  p.set('in1', '1159'); p.set('good1', '1069'); p.set('cost1', '1.15');
  assert.equal(p.text('a1'), '104원');
  p.set('in1', '1069');
  assert.equal(p.text('a1'), '0원');
  assert.equal(p.text('y1'), '100.0%');
});
test('경계: 목표 수율 150%는 계산하지 않는다', () => {
  const p = open(F);
  p.set('tgt', '150');
  assert.match(p.text('tgtMsg'), /최댓값은 100/);
  assert.equal(p.$('simOut').hidden, true);
});
