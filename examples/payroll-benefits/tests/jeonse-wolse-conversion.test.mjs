import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('jeonse-wolse-conversion'));

test('정상: 전세 2.5억, 보증금 5천, 4.5%', () => {
  const p = page();
  // (25,000 − 5,000) × 4.5% = 연 900만원, ÷ 12 = 75만원
  assert.equal(p.text('bigRent'), '75만원/월');
  // 비교: A 23,000×4.5%÷12 = 86.25→86.3 / B 48 + 37.5 = 85.5 / C 82 + 7.5 = 89.5. 표시 차이 0.8, 4.0
  const costs = p.$('rows').querySelectorAll('.cost').map((e) => e.textContent);
  assert.deepEqual(costs, ['85.5만원', '86.3만원', '89.5만원']);
  assert.deepEqual(p.$('rows').querySelectorAll('.diff').map((e) => e.textContent), ['가장 낮음', '+0.8만원', '+4.0만원']);
});
test('월세를 고치면 보증금을 역산하고 다시 계산한다', () => {
  const p = page();
  p.set('rent', '50'); // 25,000 − 50×12÷0.045(=13,333.3) = 11,666.7 → 11,667. 되돌리면 13,333×4.5%÷12 = 49.998… → 50
  assert.equal(p.$('deposit').value, '11,667');
  assert.equal(p.text('bigRent'), '50만원/월');
});
test('경계: 보증금 초과, 월세 과다, 글자·음수·쉼표 오류는 결과를 내지 않는다', () => {
  for (const [id, v, m] of [['deposit', '25,001', /전세금보다/], ['deposit', '1만2천', /숫자/], ['deposit', '-5', /음수/], ['jeonse', '', /값을/],
    ['rateNum', '3,5', /숫자/], ['rateNum', '150', /1~12%/], ['rent', '94', /93\.7만원\)보다/]]) { // 25,000×4.5%÷12 = 93.75
    const p = page();
    p.set(id, v);
    assert.match(p.text('e-' + id), m, id + v);
    assert.equal(p.text('bigRent'), '—');
    assert.equal(p.$('addBtn').disabled, true);
    assert.equal(p.$(id).value, v); // 입력한 글자를 바꿔치지 않는다
  }
  const p = page(); p.set('deposit', '25000');
  assert.equal(p.text('bigRent'), '0만원/월'); // 전세금과 같으면 월세 0
});
test('2차: 기준금리 3.25%가 기본이고 상한과 같으면 초과가 아니다', () => {
  const p = page();
  assert.match(p.text('capSub'), /상한 5\.25%/); // 3.25 + 2 = 5.25 < 10
  p.set('rateNum', '5.25'); assert.doesNotMatch(p.text('law'), /높습니다/);
  p.set('rateNum', '5.26'); assert.match(p.text('law'), /상한보다 0\.01%p 높습니다/);
  p.set('base', '8'); assert.match(p.text('capSub'), /상한 10%/); // 8 + 2 = 10, 두 기준이 같다
  assert.match(p.text('law'), /신규 계약에도 적용되는지는 확인하지 못했습니다/);
});
test('상한은 기준금리를 따라가고 소수 둘째 자리까지 보인다', () => {
  const p = page();
  p.set('base', '2.75'); p.set('rateNum', '4.8'); // 2.75 + 2 = 4.75, 4.8 − 4.75 = 0.05
  assert.match(p.text('capSub'), /4\.75%/);
  assert.match(p.text('law'), /상한보다 0\.05%p 높습니다/);
  p.set('base', '9'); // 9 + 2 = 11 > 10
  assert.match(p.text('capSub'), /상한 10%/);
});
test('후보 이름은 글자로만 들어간다', () => {
  const p = page();
  p.set('cname', '<img src=x>'); p.click('addBtn');
  assert.equal(p.document.querySelectorAll('img').length, 0);
  assert.match(p.text('rows'), /<img src=x>/);
});
