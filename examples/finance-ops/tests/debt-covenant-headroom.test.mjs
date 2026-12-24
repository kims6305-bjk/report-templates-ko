import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers/page.mjs';

const open = () => load('debt-covenant-headroom');
const [LEV, ICR, DR, MEB] = [0, 1, 2, 3];
const pick = (p, i) => p.click(p.qa('.cv')[i]);
const def = (p, i) => { pick(p, i); return p.text('selDef'); };

test('정상: 샘플 비율 4개와 추가 차입 가능액', () => {
  const p = open();
  // 순차입금/EBITDA = (1,850−320)÷620 = 2.468배, 이자보상 = 620÷(1,850×4.6% = 85.1) = 7.286배
  // 부채비율 = 3,400÷2,050 = 165.9%, 최소 EBITDA 620억
  assert.match(def(p, LEV), /현재 2\.47배 .* 준수/);
  assert.match(def(p, ICR), /현재 7\.29배 .* 준수/);
  assert.match(def(p, DR), /현재 166% .* 준수/);
  assert.match(def(p, MEB), /현재 620억 .* 준수/);
  // 차입 여유: 3.5×620−1,530 = 640 / 620÷(3×4.6%)−1,850 = 2,642.75 / 2×2,050−3,400 = 700 → 가장 작은 640
  assert.equal(p.text('bigHead'), '640억원');
  assert.match(p.text('revTable'), /640\.0.*2,642\.7.*700\.0/);
});

test('정상: 매출 10% 감소가 EBITDA와 여유액에 반영된다', () => {
  const p = open();
  p.type('sRev', '-10');
  // 매출 −480 × 공헌이익률 25% = −120, EBITDA 500. 여유 3.5×500−1,530 = 220
  assert.equal(p.text('bigHead'), '220억원');
});

test('경계: 한도까지 빌리면 준수, 0.1억원 더 빌리면 위반', () => {
  const p = open();
  p.click('applyCap');
  // (1,850+640−320)÷620 = 2,170÷620 = 3.5배 정확히
  assert.match(def(p, LEV), /3\.50배 .* 준수/);
  assert.equal(p.text('bigHead'), '0억원');
  p.type('nDebt', '640.1');
  assert.match(def(p, LEV), /위반/);
});

test('경계: 소수 오차로 기준과 같은 값을 위반으로 보지 않는다', () => {
  const p = open();
  p.type('bDebt', '1000'); p.type('bRate', '3.02'); p.type('bEb', '90.6');
  assert.match(def(p, ICR), /3\.00배 .* 준수/); // 90.6 ÷ 30.2 = 3
});

test('경계: 최소 EBITDA 기준 0억원은 쓸 수 있고, 다른 약정의 0은 막는다', () => {
  const p = open();
  pick(p, MEB);
  p.type('limIn', '0');
  p.type('bEb', '0');
  assert.match(p.text('selDef'), /기준 0억 이상 · 준수/); // 0 ≥ 0
  p.type('bEb', '-1');
  assert.match(p.text('selDef'), /위반/);
  assert.ok(!/NaN/.test(p.$('gauge').innerHTML + p.$('chart').innerHTML));
  pick(p, LEV);
  p.type('limIn', '0');
  assert.equal(p.text('e_limIn'), '0보다 커야 합니다');
});

test('경계: 이자 0은 판정 불가, 차입금보다 많은 상환은 잔액까지', () => {
  const p = open();
  p.type('bRate', '0');
  assert.match(def(p, ICR), /판정 불가/);
  const q = open();
  q.type('bDebt', '500'); q.type('nDebt', '-600');
  assert.equal(q.text('oDebt'), '−500억원');
  assert.match(q.text('debtNote'), /500억원까지만/);
});

test('경계: 빈칸·문자·잘못된 쉼표는 이전 값으로 계산하지 않는다', () => {
  for (const v of ['', 'abc', '6,20']) {
    const p = open();
    p.type('bEb', v);
    assert.equal(p.text('bigHead'), '—', v);
    assert.equal(p.text('verdict'), '입력을 고치면 계산합니다');
    assert.match(p.text('bindTxt'), /확인할 입력: EBITDA/);
  }
});

test('메모의 HTML은 실행되지 않고 CSV 수식은 막힌다', () => {
  const p = open();
  p.type('memoIn', '=1+1'); p.type('dateIn', '<img src=x>');
  assert.equal(p.qa('img').length, 0);
  p.click('csv');
  assert.match(p.files[0], /"'=1\+1"/);
});
