import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const eq = assert.equal;
const page = () => open(curated('local-tax-schedule'));
const one = (o) => page().get('penalty')({ amt: 1000000, due: '2026-07-31', plan: '2026-07-31', mode: 'bill', ...o });

test('정상: 샘플 6건 합계', () => {
  const p = page();
  // 고지 4,820,000+12,350,000+1,680,000+7,460,000+386,000+912,000 = 27,608,000
  // 가산세 12,350,000×3% = 370,500, 386,000×3% = 11,580 → 382,080. 납부 27,990,080
  assert.deepEqual(['sumTax', 'kpi', 'sumPay', 'lateCnt'].map(p.text), ['27,608,000원', '382,080원', '27,990,080원', '2건']);
  assert.match(p.text('foot'), /27,608,000.*382,080원/);
});
test('경계: 기한 당일 0원, 다음 날 3%, 1개월 뒤 3.66%', () => {
  eq(one({}).pen, 0);
  eq(one({ plan: '2026-08-01' }).pen, 30000);
  eq(one({ plan: '2026-08-31' }).pen, 30000); // 8/1~8/31이 끝나는 날까지 0개월
  eq(one({ plan: '2026-09-01' }).pen, 36600);
});
test('경계: 월 가산은 45만원 이상만', () => {
  eq(one({ amt: 449999, plan: '2026-09-01' }).pen, 13490); // 13,499.97에서 10원 미만 버림
  eq(one({ amt: 450000, plan: '2026-09-01' }).pen, 16470); // 450,000×3.66%
});
test('경계: 60개월과 75% 한도', () => {
  eq(one({ plan: '2040-01-02' }).pen, 426000); // 3% + 0.66%×60 = 42.6%
  eq(one({ mode: 'self', plan: '2040-01-02' }).pen, 750000);
  // 1,680,000×0.022% = 369.6 → 360
  eq(one({ amt: 1680000, mode: 'self', due: '2026-08-31', plan: '2026-09-01' }).pen, 360);
});
test('경계: 2월 말 기한의 첫 달은 3월 31일에 끝난다', () => {
  eq(one({ due: '2028-02-29', plan: '2028-03-30' }).pen, 30000);
  eq(one({ due: '2028-02-29', plan: '2028-04-01' }).pen, 36600);
});
test('경계: 빈칸·음수·소수는 표에 남기고 합계에서 뺀다', () => {
  for (const [id, v] of [['f0amt', ''], ['f0amt', '-1000'], ['f0amt', '1000.4'], ['f0plan', ''], ['f0due', '']]) {
    const p = page(); p.set(id, v);
    assert.notEqual(p.text(id + 'e'), '', id + v);
    eq(p.text('sumTax'), '22,788,000원'); // 27,608,000 − 4,820,000
    assert.match(p.text('skipped'), /^1번/); eq(p.$('rows').children.length, 6);
  }
});
test('세목을 바꾸면 기한도 바뀐다', () => {
  const p = page(); p.click('add'); p.set('f6tax', '재산세(토지)');
  // 기준일 2026-12-24, 추가 기본 기한 2026-07-31 → 토지 9월 30일
  assert.match(p.$('f6due').value, /-09-30$/);
});
test('입력값은 HTML로 실행되지 않는다', () => {
  const p = page(); p.set('f0site', '"><img src=x onerror=alert(1)>');
  eq(p.document.querySelectorAll('img').length, 0);
  assert.match(p.text('rows'), /<img src=x/);
});
test('휴일 이월: 연속 휴일이면 계속 미룬다', () => {
  const f = page().get('effDue');
  // 10/11 한글날 대체, 5/3 노동절 대체, 7/19 제헌절 대체
  assert.deepEqual(['2027-10-10', '2027-05-01', '2027-07-17', '2027-09-30'].map((s) => f(s)), ['2027-10-12', '2027-05-04', '2027-07-20', '2027-09-30']);
  eq(one({ due: '2027-10-10', plan: '2027-10-12' }).pen, 0);
  eq(one({ due: '2027-10-10', plan: '2027-10-13' }).pen, 30000); // 1,000,000×3%
});
test('공휴일 미확인 연도를 표와 입력칸에 알린다', () => {
  const p = page(); assert.doesNotMatch(p.text('rows'), /미확인 연도/);
  p.set('f0due', '2028-07-31');
  assert.match(p.text('rows'), /공휴일 미확인 연도/); assert.match(p.text('hint0'), /공휴일 미확인 연도/);
  assert.match(p.get('csvText()'), /공휴일 미확인 연도/);
});
test('지역자원시설세 주택분은 7월과 9월 기한이 있다', () => {
  const p = page(), f = p.get('stdDue');
  // 2027-07-31은 토요일이라 8월 2일(월)까지가 7월분 기한이다
  eq(f('지역자원시설세(주택)', '2027', '2027-08-02'), '2027-07-31');
  eq(f('지역자원시설세(주택)', '2027', '2027-08-03'), '2027-09-30');
  eq(f('지역자원시설세(주택)', '2027', '2027-07-01'), '2027-07-31');
  eq(f('지역자원시설세(건축물·선박)', '2027', '2027-08-01'), '2027-07-31');
});
