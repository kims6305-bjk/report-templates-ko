import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const eq = assert.equal;
const page = () => open(curated('corporate-tax-interim'));
const blank = (o = {}, ...checks) => { const p = page(); p.click('clear'); checks.forEach((c) => p.check(c)); for (const [k, v] of Object.entries(o)) p.set(k, v); return p; };

test('정상: 샘플 두 방식과 분납 일정', () => {
  const p = page();
  // 직전: (187,340,000+1,260,000−24,500,000−3,720,000−0) × 6/12 = 160,380,000/2 = 80,190,000
  eq(p.text('p4'), '80,190,000');
  // 가결산: 412,000,000×2 = 824,000,000 → 2억×10% + 6.24억×20% = 144,800,000, 절반 72,400,000 − 11,750,000
  eq(p.text('h4'), '60,650,000'); eq(p.text('amount'), '60,650,000원');
  // 2천만원 초과 → 절반 30,325,000씩. 2027-10-31은 일요일 → 11월 1일
  assert.match(p.text('sched'), /1차2027년 8월 31일 \(화\)30,325,000원2차\(분납\)2027년 11월 1일 \(월\)30,325,000원/);
  assert.match(p.document.querySelector('.cmp').textContent, /직전은 가산세 포함/);
});
test('경계: 과세표준이 비면 0원이 아니라 직전연도 기준을 안내', () => {
  const p = blank({ pTax: '120000000' }); // 120,000,000 × 6/12
  eq(p.text('amount'), '60,000,000원'); eq(p.text('h4'), '미정');
  assert.match(p.text('why'), /아직 미입력/);
});
test('경계: 중소기업 50만원 미만 면제', () => {
  // 1,000,000×6/12 = 500,000 → 면제 아님 / 999,980×6/12 = 499,990 → 면제
  eq(blank({ pTax: '1000000' }, 'sme').text('amount'), '500,000원');
  assert.match(blank({ pTax: '999980' }, 'sme').text('amount'), /면제/);
  // 산출세액 0원, 가산세 600,000 → 300,000 → 면제
  assert.match(blank({ pTax: '0', pPen: '600000', hBase: '200000000' }, 'sme').text('amount'), /면제/);
});
test('경계: 기업집단 소속 중소기업, 최초 사업연도', () => {
  const p = blank({ pTax: '20000000', hBase: '200000000' }, 'sme', 'group');
  eq(p.$('mPrev').disabled, false); eq(p.text('amount'), '10,000,000원');
  assert.match(blank({ hBase: '200000000' }, 'first').text('amount'), /면제/);
});
test('경계: 분납은 1,000만원 초과부터', () => {
  assert.match(blank({ pTax: '20000000' }).text('split'), /분납 불가/); // 정확히 10,000,000
  const p = blank({ pTax: '20000020', start: '2027-01-01' }); // 10,000,010 → 초과분 10원
  assert.match(p.text('sched'), /10,000,000원2차\(분납\).*10원/);
});
test('경계: 월수 올림, 끝수, 손익분기', () => {
  eq(blank({ pTax: '22000000', pMon: '11.5' }).text('p4'), '11,000,000'); // 12개월로 올림
  // (20,070,000,036 − 20,000,000,001) × 6 ÷ 7 = 60,000,030
  eq(blank({ pTax: '20070000036', pWh: '20000000001', pMon: '7' }).text('p4'), '60,000,030');
  // 과세표준×2×10%÷2 = 10%. 1,000,010원이 되는 첫 과세표준 10,000,100
  assert.match(blank({ pTax: '2000000', hBase: '10000001' }).text('even'), /10,000,100원부터/);
});
test('경계: 음수·문자·잘못된 세율은 금액을 비운다', () => {
  for (const v of ['-1', 'abc']) { const p = blank({ pTax: v }); eq(p.text('amount'), '미정'); assert.match(p.text('alert'), /직전 산출세액/); }
  const p = page(); p.set('rt0', '');
  eq(p.text('amount'), '미정'); eq(p.text('h4'), '미정');
  eq(blank({ pTax: '0', hBase: '-5000000' }).text('amount'), '0원'); // 결손은 허용, 세액 0
});
test('모두 비우기와 HTML 주입', () => {
  const p = blank();
  eq(p.$('start').value + p.$('pMon').value, ''); eq(p.text('amount'), '미정');
  p.set('name', '<img src=x onerror=alert(1)>');
  eq(p.document.querySelectorAll('img').length, 0);
});
test('휴일 이월: 연속 휴일이면 계속 미룬다', () => {
  // 시작일 + 6개월 + 2개월의 마지막 날이 2027-10-10(일), 05-01(토), 07-17(토)
  for (const [start, due] of [['2027-02-11', '10월 12일 (화)'], ['2026-09-02', '5월 4일 (화)'], ['2026-11-18', '7월 20일 (화)']])
    eq(blank({ pTax: '10000000', start }).text('dueTop'), '2027년 ' + due);
});
test('공휴일 미확인 연도와 읽지 못한 공휴일을 알린다', () => {
  const p = blank({ pTax: '10000000', start: '2027-07-01' }); // 기한 2028-02-29(화)
  eq(p.text('dueTop'), '2028년 2월 29일 (화)'); assert.match(p.text('shift'), /공휴일 미확인 연도\(2028년\)/);
  const q = page(); assert.doesNotMatch(q.text('shift'), /미확인|읽지 못한/);
  q.set('hol', '2027-8-16'); assert.match(q.text('shift'), /읽지 못한 값: 2027-8-16/); assert.match(q.text('shift'), /공휴일 미확인 연도/);
});
