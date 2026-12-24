import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('stock-option-expense-diluted-eps'));

test('정상: 샘플 1년차', () => {
  const p = page();
  assert.equal(p.text('totalFig'), '300,000,000원'); // 100,000 × 3,000
  assert.equal(p.text('basicFig'), '1,190원'); // (120억 − 1억) ÷ 1,000만
  // 미인식 평균 (3억+2억)/2 ÷ 10만 = 2,500 → 조정 행사가 22,500. 10만×(25,000−22,500)/25,000 = 10,000주
  assert.equal(p.text('incF'), '10,000주');
  assert.equal(p.text('dilFig'), '1,189원'); // 119억 ÷ 10,010,000 = 1,188.8
});
test('경계: 나누어떨어지지 않으면 마지막 해가 맞춘다', () => {
  const p = page();
  p.set('qty', '100'); p.set('fv', '1'); // 100 ÷ 3 = 33, 33, 34
  assert.deepEqual(p.$('tb').children.map((r) => r.children[1].textContent), ['33', '33', '34']);
  assert.equal(p.text('tsum'), '100');
});
test('경계: 손실, 순이익 0, 보상원가 0', () => {
  const p = page();
  p.set('ni', '-1,000,000,000'); // −10억 − 1억 = −11억 ÷ 1,000만 = −110
  assert.equal(p.text('dilFig'), '−110원');
  assert.match(p.text('verdict'), /계속영업손실이라 옵션은 반희석/);
  p.set('ni', '100,000,000'); // 1억 − 1억 = 0: 손실이라고 하지 않는다
  assert.doesNotMatch(p.text('verdict'), /손실/);
  p.set('fv', '0');
  assert.doesNotMatch(p.document.body.textContent.split('// 계산')[0], /NaN/);
  assert.equal(p.$('tb').children[0].children[3].textContent, '–');
});
test('경계: 잘못된 입력은 계산하지 않는다', () => {
  for (const [id, v] of [['years', '3,5'], ['years', '11'], ['price', '2만5천'], ['price', '25000원'], ['qty', '-1'], ['qty', '10.5'], ['shares', '0'], ['strike', ''], ['disc', ''], ['disc', '1억']]) {
    const p = page(); p.set(id, v);
    assert.equal(p.text('dilFig'), '—', id + v);
    assert.notEqual(p.text(id + '-err'), '');
  }
});
test('2차: 반희석은 순이익이 아니라 계속영업손익으로 판단한다', () => {
  const p = page(); p.set('shares', '100,000');
  // 순손실 −9억 − 비용 1억 = −10억, 중단영업 −20억 → 계속영업 +10억: 행사를 가정한다
  // 기본 −10억 ÷ 10만 = −10,000. 희석 −10억 ÷ (10만 + 1만) = −9,090.9
  p.set('ni', '-900,000,000'); p.set('disc', '-2,000,000,000');
  assert.equal(p.text('basicFig'), '−10,000원'); assert.equal(p.text('dilFig'), '−9,091원');
  assert.match(p.text('verdict'), /계속영업이익이 있어/);
  // 순이익 3억 − 1억 = 2억, 중단영업 +5억 → 계속영업 −3억: 순이익이어도 반희석. 2억 ÷ 10만 = 2,000
  p.set('ni', '300,000,000'); p.set('disc', '500,000,000');
  assert.equal(p.text('dilFig'), '2,000원'); assert.equal(p.text('incF'), '0주');
  assert.match(p.text('verdict'), /계속영업손실이라/);
  p.set('disc', '200,000,000'); // 계속영업손익 정확히 0은 손실이 아니다. 2억 ÷ 11만 = 1,818.2
  assert.equal(p.text('dilFig'), '1,818원');
});
test('2차: 정액 배분은 이 화면이 정한 가정이라고 표 옆에 적는다', () => {
  assert.match(page().text('slnote'), /이 화면이 정한 가정.*한 번에 가득되는 부여에만/);
});
test('47A를 끄면 참고값이라고 알린다', () => {
  const p = page(); p.check('adj', false); // 10만×(25,000−20,000)/25,000 = 20,000주
  assert.equal(p.text('incF'), '20,000주');
  assert.match(p.text('verdict'), /47A를 반영하지 않은/);
});
