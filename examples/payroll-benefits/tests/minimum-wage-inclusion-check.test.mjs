import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('minimum-wage-inclusion-check'));

test('정상: 2027년 샘플', () => {
  const p = page();
  // (40+8)×365÷84 = 208.57 → 209. 10,700×209 = 2,236,300. 산입 190만+10만×3 = 2,200,000 → 부족 36,300
  assert.equal(p.text('f-min'), '2,236,300원');
  assert.equal(p.text('big'), '36,300원'); assert.match(p.text('state'), /미달/);
  assert.equal(p.text('f-hr'), '10,526원'); // 2,200,000 ÷ 209 = 10,526.3 버림
  assert.match(p.text('verdict'), /사람이 확인/);
});
test('정상: 2026년, 소수 둘째 자리', () => {
  const p = page(); p.set('year', '2026'); p.set('mode', 'dec2');
  assert.equal(p.text('f-min'), '2,152,443원'); // 10,320 × 208.57 = 2,152,442.4 올림
  assert.equal(p.text('big'), '47,557원'); assert.match(p.text('state'), /충족/);
});
test('2차: 상여는 산정 기간이 아니라 매월 지급하는지로 나눈다', () => {
  const p = page();
  assert.equal(p.text('h5'), '매월 지급이 아님');
  p.set('t5', 'bonusM'); // 명절상여 5만원을 매월 지급으로: 2,250,000 − 2,236,300 = 여유 13,700
  assert.equal(p.text('big'), '13,700원'); assert.match(p.text('state'), /충족/);
  assert.match(p.document.querySelector('.notes').textContent, /2027-01-01부터 적용.*과반수 노동조합, 없으면/s);
});
test('경계: 정확히 같으면 충족', () => {
  const p = page(); p.set('a0', '1,936,300'); // 2,236,300 − 300,000
  assert.equal(p.text('big'), '0원'); assert.match(p.text('state'), /충족/);
  p.set('a0', '1,936,299');
  assert.match(p.text('state'), /미달/);
});
test('경계: 주 15시간 앞뒤와 주휴 표시', () => {
  const p = page();
  p.set('week', '14.99'); assert.match(p.text('formula'), /주휴 0\)/);
  p.set('week', '15.01'); // 주휴 3.002 → 3. 18.012 × 365 ÷ 84 = 78.27 → 79
  assert.match(p.text('formula'), /\(15\.01 \+ 주휴 3\) .*= 78\.27시간 → 79시간/);
});
test('경계: 잘못된 입력은 판정을 보류한다', () => {
  for (const [id, v] of [['a0', '1만2천'], ['a0', '-1'], ['a0', '3,5'], ['a0', ''], ['week', '41'], ['week', '0'], ['rate', 'abc']]) {
    const p = page(); p.set(id, v);
    assert.equal(p.text('big'), '—', id + v); assert.equal(p.text('state'), '판정 보류');
    assert.match(p.text('tip'), /고칠 입력/);
  }
});
test('항목 이름은 글자로만 들어간다', () => {
  const p = page(); p.set('n5', '<img src=x>');
  assert.match(p.text('tip'), /<img src=x>/); assert.equal(p.document.querySelectorAll('img').length, 0);
});
