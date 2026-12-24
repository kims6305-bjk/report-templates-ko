import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated, swap } from './dom.mjs';
const F = curated('insurance-loss-ratio');

test('정상: 전체 손해율은 경과보험료, 사업비율은 수입보험료로 나눈다', () => {
  const p = open(F);
  // 손해액 38 + 49 = 87, 경과 51 + 60 = 111 → 78.38. 전년 84.8 ÷ 110 = 77.09 → +1.3
  assert.match(p.text('hero'), /78\.4% ▲ 1\.3%p 악화|78\.4%▲ 1\.3%p 악화/);
  // 수입 54 + 63 = 117, 전년 114 → +2.63%. 사업비 18 ÷ 117 = 15.38. 합산 78.4 + 15.4 = 93.8
  assert.match(p.text('mini'), /117\.0조원▲ 2\.6%/);
  assert.match(p.text('mini'), /사업비율15\.4%/);
  assert.equal(p.text('cr'), '93.8%');
  assert.equal(p.text('cr2'), '94.6%');                    // (87 + 18) ÷ 111 = 94.59
});
test('경계: 손해보험은 합산비율이 100%를 넘는다', () => {
  const p = open(F);
  p.document.querySelector('[data-seg="1"]').click();
  assert.equal(p.text('cr'), '100.7%');                     // 49 ÷ 60 = 81.7, 12 ÷ 63 = 19.0
  assert.match(p.text('mini'), /손익분기점 100% 초과/);
  assert.equal(p.text('cr2'), '101.7%');                    // (49 + 12) ÷ 60 = 101.67
  assert.match(p.$('yt').querySelector('tbody tr').textContent, /100\.7%101\.7%$/);
  assert.match(p.text('bd'), /장기 36\.0조원\(57\.1%\)/);     // 36 ÷ 63
});
test('경계: 첫해는 전년과 비교하지 않는다', () => {
  const p = open(F);
  p.set('year', '0');
  assert.match(p.text('hero'), /2019년/);
  assert.match(p.text('hero'), /비교할 전년 없음/);
  assert.equal(p.$('yt').querySelectorAll('tbody tr').length, 1);
  assert.doesNotMatch(p.$('line').innerHTML + p.$('bars').innerHTML, /NaN|Infinity/);
});
test('DATA 교체: 값과 연도, 이름이 따라온다', () => {
  const p = open(F, { edit: swap(['2024, 2025]', '2024, 2028]'], ["name: '생명보험'", "name: '새 부문'"], ['27, 28, 30]', '27, 28, 63]']) });
  assert.match(p.text('hero'), /2028년108\.1%/);             // (87 + 33) ÷ 111 = 108.11
  assert.match(p.text('seg'), /새 부문/);
});
test('DATA 오류: 빈 값이나 보험료 0이면 알린다', () => {
  assert.match(open(F, { edit: swap(['27, 28, 30]', '27, 28, null]']) }).text('dataErr'), /손해보험 장기 발생손해액/);
  assert.match(open(F, { edit: swap(['10.5, 11, 12]', '10.5, 11]']) }).text('dataErr'), /손해보험 사업비 개수\(6\)/);
});
test('경계: 분모에 따라 100%를 넘는지가 갈린다', () => {
  // 손보 사업비 12 → 11.2. 사업비율 11.2 ÷ 63 = 17.8, 81.7 + 17.8 = 99.5. 경과 기준 (49 + 11.2) ÷ 60 = 100.33
  const p = open(F, { edit: swap(['10.5, 11, 12]', '10.5, 11, 11.2]']) });
  p.document.querySelector('[data-seg="1"]').click();
  assert.equal(p.text('cr'), '99.5%');
  assert.match(p.text('mini'), /100% 미만/);
  assert.equal(p.text('cr2'), '100.3%');
  assert.match(p.document.body.textContent, /확인하지 못한 가정/);
});
