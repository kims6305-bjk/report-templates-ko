import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const eq = assert.equal;
const page = () => open(curated('parental-leave-benefit'));
test('정상: 240만원, 12개월', () => {
  const p = page();
  // 1~3개월 2,400,000×3 = 7,200,000 (상한 250만 이내)
  // 4~6개월 상한 2,000,000×3 = 6,000,000 / 7~12개월 80% 1,920,000 → 상한 1,600,000×6 = 9,600,000
  eq(p.text('total'), '22,800,000원');
  // 깎인 금액 400,000×3 + 320,000×6 = 3,120,000, 9개월
  assert.match(p.text('facts'), /9개월, 3,120,000원 깎임/);
  // 표의 지급액 열을 더한 값이 합계와 같다
  const pay = p.$('mTable').querySelectorAll('tbody tr').map((r) => +r.children[3].textContent.replace(/,/g, ''));
  eq(pay.reduce((a, b) => a + b), 22800000);
  assert.match(p.$('mTable').querySelector('tfoot').textContent, /22,800,000/);
});
test('정상: 주 40→20시간 단축', () => {
  const r = page().win.__calc.cut(2400000, 40, 20);
  // 처음 10시간 2,400,000×10/40 = 600,000 / 나머지 80%=1,920,000→상한 1,600,000×10/40 = 400,000
  // 회사 임금 2,400,000×20/40 = 1,200,000, 합 2,200,000 (통상임금 이내)
  assert.deepEqual([r.p1, r.p2, r.over, r.pay, r.co, r.sum], [600000, 400000, 0, 1000000, 1200000, 2200000]);
});
test('경계: 상한과 같으면 상한 표시 없음, 1원 넘으면 표시', () => {
  const f = page().win.__calc.leave;
  assert.deepEqual([f(2500000, 1, 2027, 1)[0].pay, f(2500000, 1, 2027, 1)[0].flag], [2500000, '']);
  assert.deepEqual([f(2500001, 1, 2027, 1)[0].pay, f(2500001, 1, 2027, 1)[0].flag], [2500000, '상한']);
});
test('경계: 하한과 연말 넘김', () => {
  const r = page().win.__calc.leave(800000, 7, 2026, 11);
  // 1~6개월 800,000. 7개월째 80% = 640,000 → 하한 700,000. 합 4,800,000 + 700,000
  eq(r[6].pay, 700000); eq(r[6].flag, '하한'); eq(r[6].sum, 5500000);
  assert.deepEqual([r[2].y, r[2].m], [2027, 1]); // 11월, 12월, 다음 해 1월
});
test('경계: 임금과 단축 급여 합이 통상임금을 넘으면 뺀다', () => {
  const r = page().win.__calc.cut(400000, 40, 30);
  // 하한 500,000×10/40 = 125,000, 회사 300,000 → 425,000, 25,000 초과 → 급여 100,000
  assert.deepEqual([r.p1, r.over, r.pay, r.sum], [125000, 25000, 100000, 400000]);
});
test('경계: 빈칸·음수·0·범위 밖은 금액을 비운다', () => {
  for (const [id, v] of [['wage', ''], ['wage', '-2400000'], ['wage', '0'], ['wage', '100000001'], ['months', '0'], ['months', '19'], ['months', '1.5']]) {
    const p = page();
    p.set(id, v);
    assert.notEqual(p.text(id + 'Msg'), '', id + v);
    assert.doesNotMatch(p.text('total'), /\d/);
    assert.match(p.text('mTable'), /계산할 값이 없습니다/);
  }
});
test('하한 적용 순서는 조문으로, 단축 전 시간은 입력 범위로 적는다', () => {
  const p = page(), rule = p.document.querySelector('.rule').textContent;
  assert.match(rule, /단축 급여의 하한 50만원도 비율을 곱하기 전에 적용합니다\(고용보험법 시행령 제104조의2 제2항\)/); assert.match(rule, /남녀고용평등법 제19조의2 제3항/);
  p.set('before', '41'); assert.match(p.text('beforeMsg'), /법정 요건이 아니라/);
  // 상한은 비율을 곱하기 전: 3,000,000 → 상한 2,500,000×10/40 = 625,000
  eq(p.win.__calc.cut(3000000, 40, 30).p1, 625000);
});
