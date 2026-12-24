import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const eq = assert.equal;
const page = () => open(curated('bad-debt-vat-credit'));
const claim = (o) => ({ name: '갑', amt: '1100', vat: '100', auto: true, sup: '2024-01-10', bad: '2025-02-10', rec: [{ amt: '0', date: '' }], ...o });

test('정상: 샘플 3건 합계와 신고기간별 누적', () => {
  const p = page();
  // 공제 3,000,000 + 800,000 + 500,000 = 4,300,000
  // 재납부 11,000,000×10/110 + 2,200,000×10/110 = 1,000,000 + 200,000 = 1,200,000 → 순공제 3,100,000
  eq(p.text('eDed'), '4,300,000'); eq(p.text('ePay'), '1,200,000'); eq(p.text('eNet'), '3,100,000');
  const g = p.get('evalAll()').gs;
  // 누적: 25-1기 +3,000,000 / 25-2기 +800,000 / 26-1기 −1,000,000 / 26-2기 +500,000−200,000
  assert.deepEqual([...g].map((x) => [x.p.key, x.cum]), [['2025-1', 3000000], ['2025-2', 3800000], ['2026-1', 2800000], ['2026-2', 3100000]]);
  // 2026-01-25 일요일 → 26일, 2026-07-25 토요일 → 27일
  assert.deepEqual([...g].map((x) => x.p.due), ['2025-07-25', '2026-01-26', '2026-07-27', '2027-01-25']);
  assert.match(p.document.querySelector('tfoot').textContent, /4,300,0001,200,0003,100,0003,100,000/);
});
test('경계: 10년 기한 당일은 공제, 다음 날은 0원', () => {
  const f = page().get('evalClaim');
  // 공급 2015-03-10 → 10년 2025-03-10 → 2025년 1기 확정신고기한 2025-07-25(금)
  eq(f(claim({ sup: '2015-03-10', bad: '2025-07-25' })).ded, 100);
  const late = f(claim({ sup: '2015-03-10', bad: '2025-07-26' }));
  eq(late.expired, true); eq(late.ded, 0);
});
test('경계: 나눠 회수해도 끝수 합계가 공제액과 같다', () => {
  // ① 1,000 ② 90. 누적 333→29.97→29, 666→59.94→59(+30), 1000→90(+31). 합 90
  const r = page().get('evalClaim')(claim({ amt: '1000', vat: '90', auto: false, rec: [['333', '03'], ['333', '04'], ['334', '05']].map(([amt, m]) => ({ amt, date: `2025-${m}-01` })) }));
  assert.deepEqual([...r.rp], [29, 30, 31]); eq(r.pay, 90);
});
test('경계: 초과 회수는 채권액까지만, 경고를 남긴다', () => {
  // 1,100 채권에 2,200 회수 → 재납부는 공제액 100까지, 초과 1,100
  const r = page().get('evalClaim')(claim({ rec: [{ amt: '2200', date: '2025-03-01' }] }));
  eq(r.pay, 100); eq(r.over, 1100);
});
test('경계: 빈칸·음수·0·문자는 합계에서 빼고 알린다', () => {
  for (const v of ['', '-33000000', '0', 'abc', '1.5']) {
    const p = page();
    p.set('amt', v);
    assert.notEqual(p.text('amtM'), '', v);
    // 거래처 A를 뺀 공제 800,000 + 500,000
    eq(p.text('eDed'), '1,300,000');
    assert.match(p.text('chk'), /합계에서 뺀 채권: 거래처 A/);
  }
});
test('입력값은 HTML로 실행되지 않는다', () => {
  const p = page();
  p.set('nm', '<img src=x onerror=alert(1)>');
  eq(p.document.querySelectorAll('img').length, 0);
  assert.match(p.document.querySelector('.scroll').textContent, /<img src=x/);
});
test('휴일 이월: 연속 휴일이면 계속 미룬다', () => {
  const p = page(), f = p.get('offShift');
  assert.deepEqual(['2027-10-10', '2027-05-01', '2027-07-17'].map((s) => f(s).day), ['2027-10-12', '2027-05-04', '2027-07-20']);
  eq(p.get('mk')(2027, 1).due, '2027-07-26'); // 7/25 일요일
  eq(p.get('mk')(2027, 1).unk, false); eq(p.get('mk')(2027, 2).unk, true); // 2028-01-25
});
test('공휴일 미확인 연도를 표와 메모에 알린다', () => {
  const p = page(); // 샘플의 2025년 1기 기한 2025-07-25
  assert.match(p.document.querySelector('.scroll').textContent, /기한 2025-07-25공휴일 미확인 연도/);
  assert.match(p.$('memo').value, /기한 2025-07-25 \(공휴일 미확인 연도/); assert.doesNotMatch(p.$('memo').value, /2026-07-27 \(공휴일/);
});
test('경계: 2019년 이전 확정분은 5년, 2020년부터 10년', () => {
  const f = page().get('evalClaim'), g = (bad) => f(claim({ sup: '2014-03-10', bad }));
  // 5년: 2019-03-10 → 2019년 1기 → 2019-07-25(목). 10년: 2024-03-10 → 2024-07-25(목)
  eq(g('2019-07-25').ded, 100); eq(g('2019-07-26').expired, true); eq(g('2019-12-31').expired, true);
  eq(g('2020-01-01').ded, 100); eq(g('2024-07-25').ded, 100); eq(g('2024-07-26').expired, true);
});
