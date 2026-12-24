import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const eq = assert.equal;
const page = () => open(curated('withholding-tax-deadline'));
const day = (p, s) => p.win.__calc.dn(...s.split('-').map(Number));

test('정상: 2027년 9월 사업소득 840,000원, 10월 20일 납부', () => {
  const p = page();
  // 10/10 일요일, 10/11 대체공휴일 → 10/12(화). 8일 지연
  assert.match(p.text('heroDate'), /2027\.10\.12/);
  // 3% 25,200 + 840,000×0.022%×8 = 1,478.4→1,478 → 26,678. 세액 포함 866,678
  assert.match(p.text('heroPen'), /가산세 26,678원/); assert.match(p.text('penNote'), /866,678원/);
  // 한도 여유 84,000−25,200 = 58,800 ÷ 184.8 = 318.2 → 319일째
  assert.match(p.text('capNote'), /319일째/);
});
test('경계: 기한 당일은 0원, 다음 날부터 기본분', () => {
  const p = page();
  p.set('pay', '2027-10-12'); assert.match(p.text('heroPen'), /가산세 0원/);
  p.set('pay', '2027-10-13'); assert.match(p.text('heroPen'), /가산세 25,384원/); // 25,200 + 184.8→184
});
test('경계: 연말·반기·휴일 이동', () => {
  const p = page(), { computeDeadlines: f, iso } = p.win.__calc;
  eq(iso(f(2026, 12, '사업').monthly.date), '2027-01-11'); // 1/10 일요일
  eq(iso(f(2027, 1, '사업').simple.date), '2027-03-02');   // 2/28 일요일, 3/1 삼일절
  eq(iso(f(2026, 3, '근로').simple.date), '2026-07-31');   // 2026년 근로는 반기 제출
  eq(iso(f(2027, 3, '근로').simple.date), '2027-04-30');
  eq(iso(f(2026, 5, '사업').half.date), '2026-07-10');
});
test('경계: 고지서 기간 제외와 10%·50% 한도', () => {
  const p = page(), f = p.win.__calc.computePenalty, d = (s) => day(p, s);
  // 10/13~11/30 = 49일 10,780 + 3% 30,000 = 40,780. 150만원 미만이라 월 가산 없음
  eq(f(1000000, d('2027-10-12'), d('2028-01-10'), 0.022, true, d('2027-12-01'), d('2027-12-31')).total, 40780);
  eq(f(1000000, d('2027-10-12'), d('2034-10-12'), 0.022, true, null, null).total, 100000);
  // 200만원: 10/15부터 2034-12-14까지 86개월 × 13,400 = 1,152,400 + 60,000 → 전체 한도 1,000,000
  eq(f(2000000, d('2027-10-12'), d('2034-12-31'), 0.022, true, d('2027-10-13'), d('2027-10-14')).total, 1000000);
});
test('경계: 빈칸·음수·소수·문자는 계산하지 않는다', () => {
  for (const v of ['', '-840000', '1000.7', 'abc', '1000000000001']) {
    const p = page(); p.set('tax', v);
    assert.notEqual(p.text('taxErr'), '', v);
    assert.match(p.text('heroPen'), /입력값을 고치면/); assert.match(p.text('whatIf'), /확인하세요/);
  }
  const z = page(); z.set('tax', '0'); assert.match(z.text('heroPen'), /가산세 0원/);
});
test('휴일 이월: 토·일·대체공휴일이 이어지면 계속 미룬다', () => {
  const { shift, iso, dn, computeDeadlines: f } = page().win.__calc, s = (y, m, d) => iso(shift(dn(y, m, d)).date);
  eq(s(2027, 10, 10), '2027-10-12'); // 일 → 10/11 한글날 대체 → 화
  eq(s(2027, 5, 1), '2027-05-04');   // 토 노동절 → 일 → 5/3 대체 → 화
  eq(s(2027, 7, 17), '2027-07-20');  // 토 제헌절 → 일 → 7/19 대체 → 화
  eq(shift(dn(2027, 10, 10)).unknown, false); eq(f(2027, 12, '사업').monthly.unknown, true); // 2028-01-10
});
test('공휴일 미확인 연도를 화면과 복사 글에 알린다', () => {
  const p = page(); p.set('ym', '2027-12');
  assert.match(p.text('heroShift'), /공휴일 미확인 연도/); assert.match(p.text('outText'), /2028-01-10\(월\) 공휴일 미확인 연도/);
});
test('경계: 2027년 전 기한은 납부일을 빼고, 2027년 기한부터는 넣어 센다', () => {
  const p = page(); p.set('ym', '2026-08'); // 기한 2026-09-10(목)
  p.set('pay', '2026-09-11'); assert.match(p.text('heroPen'), /가산세 25,200원/); // 3%만, 일수 0일
  p.set('pay', '2026-09-20'); assert.match(p.text('heroPen'), /가산세 26,863원/); // 9일 × 184.8 = 1,663.2
  // 10% 한도 여유 58,800 ÷ 184.8 → 319일분, 납부일을 빼므로 기한 뒤 320일째
  assert.match(p.text('capNote'), /320일째/);
  p.set('ym', '2026-12'); p.set('pay', '2027-01-12'); // 기한 2027-01-11, 1일분 184
  assert.match(p.text('heroPen'), /가산세 25,384원/);
});
test('고지서 기한 뒤는 월 0.67%, 150만원 미만은 제외', () => {
  const p = page(), f = p.win.__calc.computePenalty, d = (s) => day(p, s);
  const g = (tax) => f(tax, d('2027-10-12'), d('2028-03-15'), 0.022, true, d('2027-12-01'), d('2027-12-31'));
  // 200만원: 3% 60,000 + 440×49일 21,560 + 13,400×2개월(1/31, 2/29에 참) 26,800 = 108,360
  eq(g(2000000).total, 108360); eq(g(2000000).months, 2);
  eq(g(1500000).monthly, 20100); eq(g(1499999).monthly, 0); // 1,500,000×0.67%×2
});
test('경계: 월 가산의 첫 달이 차는 날', () => {
  const p = page(), n = (a, b) => p.win.__calc.monthsAfter(day(p, a), day(p, b));
  // 2027년 기한: 1/1~1/31이 납부일까지 / 2026년 기한: 8/1~8/31이 납부일 전날까지
  assert.deepEqual([n('2027-12-31', '2028-01-30'), n('2027-12-31', '2028-01-31')], [0, 1]);
  assert.deepEqual([n('2026-07-31', '2026-08-31'), n('2026-07-31', '2026-09-01')], [0, 1]);
});
