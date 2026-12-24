import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const eq = assert.equal;
const page = () => open(curated('night-holiday-premium'));
function run(list, month) {
  const p = page();
  p.win.__rows = list.map((a) => ({ name: a[0], grp: '물류', date: a[1], s: a[2], e: a[3], hol: a[4], wage: a[5] }));
  p.get(`rows=__rows;${month ? `month='${month}';` : ''}renderRows();render()`);
  p.c = p.get('calcAll()');
  return p;
}
const D = '2026-12-31';

test('정상: 샘플 8건 합계와 그룹 합계', () => {
  const p = page();
  // 연장: 3h×6,250=18,750 + 1h×6,600 + 2h×6,600=13,200 + 1.5h×5,900=8,850 + 2h×6,450=12,900 → 60,300
  // 야간: 8h×6,600=52,800 세 번(158,400) + 1.5h×5,900=8,850 + 6h×6,450=38,700 → 205,950
  // 휴일: (8×6,250+2×12,500=75,000) + (8×5,900+2×11,800=70,800) + (8×6,600+1×13,200=66,000) → 211,800
  assert.deepEqual(['fOt', 'fNt', 'fHo', 'fAll'].map(p.text), ['60,300', '205,950', '211,800', '478,050']);
  // A조 93,750 / B조 59,400+66,000+118,800=244,200 / 물류 88,500 / 시설 51,600
  const g = p.$('grp').querySelectorAll('tr').map((r) => r.children.at(-1).textContent);
  assert.deepEqual(g, ['93,750원', '244,200원', '88,500원', '51,600원', '478,050원']);
});
test('경계: 같은 날 두 행은 합쳐서 8시간을 따진다', () => {
  // 4h + 5h = 9h, 시급 12,000. 평일 연장 1h×6,000 = 6,000
  eq(run([['갑', D, '09:00', '13:00', false, 12000], ['갑', D, '14:00', '19:00', false, 12000]]).text('fAll'), '6,000');
  // 휴일 8h×6,000 + 1h×12,000 = 60,000, 근무일은 1일
  const p = run([['갑', D, '09:00', '13:00', true, 12000], ['갑', D, '14:00', '19:00', true, 12000]]);
  eq(p.text('fAll'), '60,000');
  assert.match(p.text('grp'), /1명1일/);
});
test('경계: 8시간 정각은 연장 0, 1분 넘으면 1분', () => {
  eq(run([['갑', D, '09:00', '17:00', false, 12000]]).c[0].ot, 0);
  const p = run([['갑', D, '09:00', '17:01', false, 12000]]);
  eq(p.c[0].ot, 1); eq(p.c[0].pOt, 100); // 12,000 ÷ 60 × 50% = 100원
});
test('경계: 야간 시작과 끝, 반올림', () => {
  eq(run([['갑', D, '14:00', '22:00', false, 12000]]).c[0].night, 0);
  eq(run([['갑', D, '05:59', '06:30', false, 12000]]).c[0].night, 1);
  // 17,580 × 11/60 × 50% = 1,611.5 → 1,612
  eq(run([['갑', D, '22:00', '22:11', false, 17580]]).c[0].pNt, 1612);
});
test('경계: 시작=종료, 빈 시급, 음수 시급은 금액을 확정하지 않는다', () => {
  eq(run([['갑', D, '09:00', '09:00', false, 12000]]).text('fAll'), '미확정');
  eq(run([['갑', D, '22:00', '23:00', false, '']]).text('fAll'), '미확정');
  eq(run([['갑', D, '22:00', '23:00', false, '-12000']]).text('fAll'), '미확정');
  eq(run([['갑', D, '22:00', '23:00', false, '0']]).text('fAll'), '0'); // 직접 넣은 0원은 0원
});
test('경계: 다른 달과 빈 날짜는 합계에서 뺀다, 겹친 시간은 막는다', () => {
  // 12월 행의 연장 1h×6,000만 남는다
  eq(run([['갑', D, '09:00', '18:00', false, 12000], ['갑', '2027-01-01', '09:00', '18:00', false, 12000], ['갑', '', '09:00', '18:00', false, 12000]]).text('fAll'), '6,000');
  assert.match(run([['갑', D, '09:00', '13:00', false, 12000], ['갑', D, '12:00', '19:00', false, 12000]]).c[0].err, /겹칩니다/);
});
test('입력값은 HTML·수식으로 실행되지 않는다', () => {
  const p = run([['"><img src=x onerror=alert(1)>', D, '09:00', '18:00', false, 12000], ['=1+1', D, '09:00', '18:00', false, 12000]]);
  eq(p.document.querySelectorAll('img').length, 0);
  assert.match(p.get('csvText()'), /,'=1\+1,|\n2,'=1\+1,/);
});
test('법정 최저선과 5인 미만 사업장 예외의 근거를 적는다', () => {
  const t = page().document.querySelector('.note').textContent;
  assert.match(t, /최저선/); assert.match(t, /제50조 제2항/); assert.match(t, /제56조가 적용되지 않습니다\(근로기준법 제11조 제2항, 시행령 제7조와 별표 1\)/);
});
