import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('wacc-terminal-value-sensitivity'));

test('샘플: WACC와 영구가치', () => {
  const p = page();
  // 자기자본비용 3.2+1.15×6 = 10.1, 세후 차입 5.4×0.758 = 4.0932
  // 0.7×10.1 = 7.07, 0.3×4.0932 = 1.22796 → 8.29796
  assert.equal(p.text('wacc'), '8.30%');
  assert.equal(p.text('ce'), '7.07%p'); assert.equal(p.text('cd'), '1.23%p');
  // 120/(0.0829796−0.02) = 120/0.0629796 = 1,905.4
  assert.equal(p.text('ev'), '1,905억원');
});

test('경계: WACC가 성장률과 같거나 낮으면 산출 불가', () => {
  const p = page(); p.set('debt', '0'); p.set('beta', '0'); p.set('rf', '2'); // WACC = 2%, 성장률 2%
  assert.equal(p.text('wacc'), '2.00%');
  assert.equal(p.text('ev'), '산출 불가');
  p.set('g', '1'); // 120/(0.02−0.01) = 12,000억 = 1조 2,000억
  assert.equal(p.text('ev'), '1조 2,000억원');
});

test('경계: 부채 100%와 베타 상한', () => {
  const p = page(); p.set('debt', '100');
  assert.equal(p.text('wacc'), '4.09%'); // 4.0932
  p.set('beta', '5');
  assert.equal(p.$('beta-r').value, '5');
});

test('경계: 표시 반올림 차이를 알린다', () => {
  const p = page(); p.set('rf', '3'); p.set('beta', '0'); p.set('tax', '0'); p.set('kd', '3.01'); p.set('debt', '50');
  // 1.50 + 1.505(→1.51) = 3.005 → 3.01. 1.50+1.51 = 3.01이라 차이 없음
  assert.equal(p.$('round').hidden, true);
  p.set('rf', '3.01'); // 1.505(1.51)+1.505(1.51) = 3.02, 실제 3.01
  assert.equal(p.$('round').hidden, false);
});

test('잘못된 입력은 결과를 내지 않고 칸 옆에 알린다', () => {
  const p = page();
  for (const bad of ['1만2천', '', '-5', '150']) {
    p.set('debt', bad);
    assert.match(p.text('debt-h'), /미입력|숫자로|사이로/);
    assert.equal(p.text('wacc'), '계산 대기');
    assert.equal(p.text('ev'), '계산 대기');
  }
});

test('샘플 세율은 22 + 2.2 = 24.2이고 한계세율·조례·2027년 확인 안내가 있다', () => {
  const p = page(), t = p.document.querySelector('footer').textContent;
  assert.equal(p.$('tax').value, '24.2');
  for (const s of ['24.2%', '22%', '표준세율 2.2%', '평균세율이 아닙니다', '조례', '2027년 1월 1일']) assert.ok(t.includes(s), s);
});
