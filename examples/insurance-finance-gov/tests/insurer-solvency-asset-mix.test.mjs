import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated, swap } from './dom.mjs';
const F = curated('insurer-solvency-asset-mix');
const tab = (p, k) => p.document.querySelector(`#seg [data-k="${k}"]`).click();

test('정상: 전체 비율과 여유액', () => {
  const p = open(F);
  // 여력 114+67+5.7+9.4 = 196.10, 기준 67+37+4.35+2.7 = 111.05 → 176.59%
  assert.equal(p.text('big'), '176.6%');
  assert.equal(p.text('f1'), '196.10조원');
  assert.equal(p.text('sumRoom'), '51.73');              // 196.1 − 111.05 × 1.3 = 51.735, 버림
  assert.equal(p.text('f3'), '없음');
});
test('경계: 권고선에 0.01 모자라면 반올림으로 숨기지 않는다', () => {
  const p = open(F);
  p.set('rec', '176.6');
  assert.equal(p.text('big'), '176.5%');                 // 176.587… 은 176.6 미달
  assert.match(p.text('verdict'), /권고선 176\.6% 미달\. 지급여력금액 0\.02조원/);   // 111.05 × 1.766 − 196.1 = 0.0143, 올림
});
test('경계: 법정 기준 미달과 정확히 100%', () => {
  const p = open(F);
  p.set('av-life', '28.95');                             // 196.1 − 114 + 28.95 = 111.05
  assert.equal(p.text('big'), '100.0%');
  assert.match(p.text('verdict'), /권고선 130% 미달/);
  p.set('av-life', '28.94');
  assert.equal(p.text('big'), '99.9%');
  assert.match(p.text('verdict'), /법정 100% 미달\. 0\.01조원/);
});
test('경계: 잘못된 입력은 직전 값을 지키고 알린다', () => {
  for (const v of ['1만2천', '-5', '150%', '1,2', '1.234', '']) {
    const p = open(F);
    p.set('av-life', v);
    assert.match(p.text('err-av-life'), /직전 값으로 계산 중/, v);
    assert.equal(p.text('big'), '176.6%');
  }
  const p = open(F);
  p.set('rq-life', '0');
  assert.match(p.text('err-rq-life'), /0\.01 이상/);
});
test('자산 금액을 고치면 비중이 바뀌고, 모두 0이면 계산하지 않는다', () => {
  const p = open(F);
  tab(p, 'sur');
  // 4.7, 4.7, 0.5, 1.7, 0.5, 0.5 합 12.6. 첫 칸을 12.1로 → 합 20, 60.5%
  p.set('mx-0', '12.1');
  assert.equal(p.text('mixSum'), '20.00');
  assert.equal(p.text('sh-0'), '60.5%');
  assert.match(p.text('editState'), /1개/);
  for (let j = 0; j < 6; j++) p.set('mx-' + j, '0');
  assert.match(p.text('mixNote'), /비중을 계산하지 않습니다/);
  p.click('reset');
  assert.equal(p.text('editState'), '');
});
test('DATA 교체: 분기·이름·값이 따라온다', () => {
  const p = open(F, { edit: swap(["'2026-3'", "'2027-1'"], ["n: '생명'", "n: '새업권'"], ['110, 112, 114]', '110, 112, 141.05]'], ['recPct: 130', 'recPct: 150']) });
  assert.equal(p.text('bigQ'), '2027년 1분기말');
  assert.equal(p.text('big'), '200.9%');                 // 223.15 ÷ 111.05 = 200.945
  assert.equal(p.$('rec').value, '150');
  assert.match(p.text('f3'), /재보험/);                   // 131% < 150%
  assert.match(p.text('capRows'), /새업권/);
});
test('DATA 오류: 기준금액이 0이거나 개수가 다르면 알린다', () => {
  assert.match(open(F, { edit: swap(['65, 66, 67],\n      mix: [[400', '65, 66, 0],\n      mix: [[400']) }).text('dataErr'), /생명의 지급여력기준금액에 0/);
  assert.match(open(F, { edit: swap(['110, 112, 114]', '110, 112]']) }).text('dataErr'), /생명의 개수/);
});
test('문구: 권고선의 쓰임과 바뀐 날을 밝힌다', () => {
  const t = open(F).document.body.textContent;
  assert.match(t, /모든 보험사의 법정 최저선이 아닙니다/);
  assert.match(t, /2025-06-11 전에는 150%/);
  assert.doesNotMatch(t, /권고선\(가정\)/);
});
