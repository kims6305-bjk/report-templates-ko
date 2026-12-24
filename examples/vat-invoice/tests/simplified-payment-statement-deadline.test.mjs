import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('simplified-payment-statement-deadline'));
const only = (p, keep) => { for (const i of [1, 2, 3, 4, 5, 6]) if (i !== keep) { const b = p.document.getElementById('xp' + i); b.dispatch('click'); } };

test('정상: 샘플 6건', () => {
  const p = page();
  // 11월 사업소득·기타소득 간이는 12/31(목). 12/23부터 8일
  assert.equal(p.text('heroD'), 'D-8');
  // 대상: 사업 간이, 강연 간이, 일용, 급여 간이·연간, 퇴직, 상금 = 7. 연간 조건부 2건은 빼고 센다
  assert.equal(p.text('tally'), '미제출 7건 중 기한 경과 0건');
  // 2027-01-31(일) → 2/1(월)
  assert.match(p.text('tl'), /2027년 2월 1일\(월\)1월 31일\(일\)에서 옮김/);
  // 상금 2027-02-28(일) → 3/1 삼일절 → 3/2(화)
  assert.match(p.text('tl'), /2027년 3월 2일\(화\)2월 28일\(일\)에서 옮김/);
});
test('경계: 간이를 내면 연간은 생략된다', () => {
  const p = page(); only(p, 2);
  p.set('base', '2026-12-31'); assert.equal(p.text('heroD'), 'D-Day');
  p.set('near', '90'); p.check('kp2s');
  assert.equal(p.text('tally'), '미제출 0건 중 기한 경과 0건');
  assert.equal(p.text('heroD'), '남은 마감 없음'); assert.equal(p.text('tlS'), '90일 이내 0건');
  assert.match(p.text('tl'), /생략/);
});
test('경계: 간이 기한이 지나도록 안 내면 연간도 센다', () => {
  const p = page(); only(p, 2); p.set('base', '2027-03-03'); // 간이 12/31, 연간 3/2 모두 지남
  assert.equal(p.text('tally'), '미제출 2건 중 기한 경과 2건');
});
test('경계: 상용 근로는 2027년 지급분부터 매월, 유예를 고르면 반기', () => {
  const p = page(); only(p, 4); p.set('mp4', '2027-01');
  assert.match(p.text('tl'), /2027년 3월 2일\(화\)/);       // 2/28(일) → 3/1 공휴일 → 3/2
  p.check('cycH');
  assert.match(p.text('tl'), /2027년 8월 2일\(월\)/);       // 7/31(토) → 8/2(월)
  assert.match(p.text('tl'), /가산세 유예 기한, 법정 기한은 3월 2일/);
  p.set('mp4', '2026-12'); assert.match(p.text('tl'), /2027년 2월 1일/); // 2026년은 어느 쪽이든 반기
});
test('목록이 없는 해는 알린다', () => {
  const p = page(); only(p, 5); p.set('mp5', '2027-05'); // 연간 2028-03-10
  assert.match(p.text('holWarn'), /공휴일 미확인 연도: 2028년/);
});
test('잘못된 기준일·임박 기준·휴일', () => {
  const p = page();
  p.set('base', ''); assert.match(p.text('baseErr'), /2026년 12월 23일 기준/); assert.equal(p.text('heroD'), 'D-8');
  for (const v of ['', 'abc', '-1', '1.5', '400']) { p.set('near', v); assert.match(p.text('nearErr'), /직전 값 14일/); }
  p.set('holD', '2027-05-03'); p.click('holAdd'); assert.match(p.text('holErr'), /이미 쉬는 날/); // 노동절 대체공휴일
  p.set('holD', '2026-12-31'); p.click('holAdd');
  assert.equal(p.text('heroD'), 'D-12'); // 12/31 → 1/1 → 1/2(토) → 1/3(일) → 1/4(월)
});
test('이름은 태그로 실행되지 않는다', () => {
  const p = page(); p.set('np1', '<img src=x>'); p.click('add');
  assert.equal(p.document.querySelectorAll('img').length, 0); assert.match(p.text('tl'), /<img src=x>/);
});
test('대조에서 나온 예외를 체크리스트에 적는다', () => {
  const p = page(), pick = (k) => { p.click('r' + k); return p.text('ck'); };
  assert.match(pick('fin'), /11~12월 결의분은 다음 해 2월 말일/); assert.match(pick('fin'), /14%/);
  assert.match(pick('bizye'), /연간 제출은 면제되지 않음/); assert.match(pick('prize'), /순위를 겨루는 대회/);
  assert.match(p.document.querySelector('body').textContent, /현행 서식 원문과 대조하지 못한 가정/);
});
test('기한 뒤에 낸 간이는 생략 여부를 확인하지 못했다고 적는다', () => {
  const p = page(); only(p, 2); p.check('kp2s'); assert.doesNotMatch(p.text('tl'), /확인하지 못함/);
  p.set('base', '2027-01-01'); assert.match(p.text('tl'), /기한 뒤에 냈을 때도 생략되는지는 확인하지 못함/); // 기한 12/31
});
