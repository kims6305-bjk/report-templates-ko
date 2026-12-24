import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('business-closure-checklist'));
const row = (p, name) => p.$('rows').children.map((r) => r.textContent).find((t) => t.startsWith(name));

test('정상: 법인 폐업 샘플', () => {
  const p = page();
  // 12/15 + 14일 = 12/29(화). 12/24부터 5일
  assert.equal(p.text('dday'), 'D-5'); assert.equal(p.text('when'), '2026.12.29(화)');
  assert.equal(p.text('rate'), '25% (2/8건)');
  assert.match(row(p, '폐업 부가가치세'), /2027\.01\.25\(월\)/);
  // 12월 지급 → 1/10(일) → 1/11(월)
  assert.match(row(p, '원천세'), /2027\.01\.10\(일\)2027\.01\.11\(월\) \(\+1일\)/);
  // 다다음 달 말일 2/28(일) → 3/1 공휴일 → 3/2
  assert.match(row(p, '근로소득 지급명세서'), /2027\.02\.28\(일\)2027\.03\.02\(화\) \(\+2일\)/);
});
test('경계: 준비 시작일은 성탄절을 건너뛴다, 3.0은 3이다', () => {
  const p = page(); p.set('lead', '3.0');
  assert.equal(p.text('leadErr'), '');
  // 12/29에서 평일 3일 앞: 12/28, 12/24, 12/23 (25일 공휴일, 26·27일 주말)
  assert.match(p.text('ax'), /서류 준비 시작 12\.23\(수\)/);
  for (const v of ['', '3.5', '-1', '31', '세 날']) { p.set('lead', v); assert.match(p.text('leadErr'), /정수/); assert.doesNotMatch(p.text('ax'), /서류 준비 시작/); }
});
test('경계: 폐업일 2040년 말이면 자동 급여일이 범위를 넘어도 계산한다', () => {
  const p = page(); p.set('base', '2040-12-25'); // 급여 2041-01-01 → 2041-02-10(일) → 2/11(월)
  assert.equal(p.text('payErr'), ''); assert.match(row(p, '원천세'), /2041\.02\.11\(월\)/);
  assert.match(p.text('holWarn'), /공휴일 미확인 연도: 2041년/);
});
test('경계: 간이과세 휴업은 다음 해 1월 25일', () => {
  const p = page(); p.check('r-pause'); p.click('entP'); p.click('empN'); p.click('ttS'); p.set('base', '2023-04-04');
  assert.match(row(p, '부가가치세 확정신고'), /2024\.01\.25/);
});
test('면세 개인은 부가세 대신 사업장현황신고', () => {
  const p = page(); p.click('entP'); p.click('empN'); p.click('ttE'); p.set('base', '2024-02-29');
  assert.equal(row(p, '폐업 부가가치세'), undefined); assert.match(row(p, '사업장현황신고'), /2025\.02\.10/);
  assert.match(row(p, '종합소득세'), /2025\.05\.31\(토\)/);
});
test('법인세 체크가 종합소득세로 옮겨 가지 않는다', () => {
  const p = page(); p.check('c-tax'); assert.equal(p.text('rate'), '38% (3/8건)'); // 37.5%
  p.click('entP'); assert.equal(p.text('rate'), '25% (2/8건)');
});
test('폐업일이 비면 그 기한만 비우고 이유를 적는다', () => {
  const p = page(); p.set('pay', '2026-12-22'); p.set('base', '');
  assert.notEqual(p.text('baseErr'), ''); assert.match(row(p, '원천세'), /2027\.01\.11/); assert.match(row(p, '폐업 부가가치세'), /——/);
});
test('쉬는 날 추가는 이미 있는 날을 거절한다', () => {
  const p = page(); p.set('hol', '2027-07-19'); p.click('holAdd'); assert.match(p.text('holErr'), /이미/);
  // 원천세 1/10(일) → 1/11(월, 추가한 휴일) → 1/12(화)
  p.set('hol', '2027-01-11'); p.click('holAdd'); assert.match(row(p, '원천세'), /2027\.01\.12\(화\) \(\+2일\)/);
});
test('CSV', () => {
  const p = page(); p.click('csv');
  assert.match(p.blobs[0], /"원천세 신고·납부","법정","남음","급여 지급한 달의 다음 달 10일","2027-01-10","2027-01-11","D-18"/); // 7 + 11
});
test('성실신고확인서를 내는 개인은 6월 30일', () => {
  const p = page(); p.click('entP'); p.click('cfY'); assert.match(row(p, '종합소득세'), /2027\.06\.30\(수\)/);
});
test('은행·거래처 전달은 신고 건수에 넣지 않는다', () => {
  const p = page(); p.check('r-name'); p.click('entP'); p.click('empN'); p.set('now', '2026-12-30'); p.check('c-fix');
  assert.equal(p.text('rate'), '100% (1/1건)'); assert.equal(p.text('left'), '0건'); assert.equal(p.text('dday'), '완료');
  assert.match(p.text('what'), /은행·거래처 전달은 아래/);
});
test('경계: 등기·4대보험 기한은 쉬는 날이어도 미루지 않고 알린다', () => {
  const p = page(); p.set('base', '2026-12-11'); // + 14일 = 12/25(금) 성탄절
  assert.match(row(p, '국민연금·건강보험'), /2026\.12\.25\(금\)2026\.12\.25\(금\)쉬는 날, 앞 평일까지/);
  assert.match(p.text('ax'), /미뤄지는지 확인하지 못했으니/);
  // 국세는 그대로 미룬다. 급여 12/18 → 2027-01-10(일) → 1/11(월)
  assert.match(row(p, '원천세'), /2027\.01\.11\(월\)/);
  p.check('r-move'); assert.match(row(p, '본점 이전등기'), /2026\.12\.25\(금\)쉬는 날/);
});
