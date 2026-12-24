import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('note-discount-proceeds'));

test('정상: 첫 샘플의 할인료와 실수령액', () => {
  const p = page();
  // 2026-12-21 → 2027-03-19: 12월 10일 + 1월 31일 + 2월 28일 + 3월 19일 = 88일
  // 48,500,000 × 5.4% = 2,619,000. × 88 ÷ 365 = 230,472,000 ÷ 365 = 631,430.1 → 631,430
  assert.equal(p.text('disc'), '−631,430원');
  // 48,500,000 − 631,430 − 10,000 = 47,858,570
  assert.equal(p.text('net'), '47,858,570원');
  // 641,430 ÷ 47,858,570 × 365 ÷ 88 = 0.0134026 × 4.147727 = 5.559%
  assert.equal(p.text('eff'), '5.56%');
  assert.equal(p.text('hol'), '');
  // 구간 5개 + 현재 88일
  assert.equal(p.$('bands').querySelectorAll('tr').length, 6);
});

test('경계: 만기일이 할인일과 같거나 빈칸', () => {
  const p = page();
  p.set('mat', '2026-12-21');
  assert.match(p.text('matErr'), /뒤여야/);
  assert.equal(p.text('net'), '—');
  p.set('mat', '2026-12-22'); // 1일: 2,619,000 ÷ 365 = 7,175.3
  assert.equal(p.text('disc'), '−7,175원');
  p.set('base', '');
  assert.match(p.text('baseErr'), /할인일/);
  assert.equal(p.text('net'), '—');
  assert.equal(p.$('bands').innerHTML, '');
});

test('경계: 윤년 2월과 미확인 연도', () => {
  const p = page();
  p.set('face', '36,500,000'); p.set('rate', '10'); p.set('base', '2028-02-28'); p.set('mat', '2028-03-01');
  // 2월 29일이 있어 2일. 하루 이자 36,500,000 × 10% ÷ 365 = 10,000 → 20,000
  assert.equal(p.text('disc'), '−20,000원');
  assert.match(p.text('hol'), /2028년은 공휴일 미확인 연도/);
});

test('경계: 만기일이 설 연휴면 다음 영업일을 알린다', () => {
  const p = page();
  p.set('face', '36,500,000'); p.set('rate', '10'); p.set('base', '2027-01-31'); p.set('mat', '2027-02-06');
  // 2/6 토, 2/7 일, 2/8·2/9 공휴일 → 2/10. 1/31부터 10일 × 10,000 = 100,000. 본 결과는 6일 60,000
  assert.equal(p.text('disc'), '−60,000원');
  assert.match(p.text('hol'), /2027\.02\.10까지 10일로 세는 계약이면 할인료 100,000원/);
});

test('경계: 연말에 확인되지 않은 해로 넘어가는 이월', () => {
  const p = page();
  p.set('mat', '2027-12-31'); // 금요일, 영업일
  assert.equal(p.text('hol'), '');
  p.set('mat', '2026-12-25'); // 금 공휴일 → 토, 일 → 12/28 월
  assert.match(p.text('hol'), /2026\.12\.28/);
});

test('소수 오차 없이 원 미만을 버린다', () => {
  const p = page();
  // 1,000,000 × 7.3% × 100 ÷ 365 = 20,000 정확히 (부동소수로는 19,999가 될 수 있다)
  p.set('face', '1,000,000'); p.set('rate', '7.3'); p.set('base', '2027-01-01'); p.set('mat', '2027-04-11');
  assert.equal(p.text('disc'), '−20,000원');
});

test('잘못된 입력은 부분만 읽지 않는다', () => {
  const p = page();
  for (const [id, v] of [['face', '1만2천'], ['face', '-5000'], ['face', '1,000 2,000'], ['rate', ''], ['rate', '150'], ['rate', '-3'], ['fee', ''], ['fee', '만원']]) {
    p.click('reset'); p.set(id, v);
    assert.notEqual(p.text(id + 'Err'), '', `${id}=${v}`);
    assert.equal(p.text('net'), '—', `${id}=${v}`);
  }
});

test('수수료가 액면보다 크면 실효비용을 내지 않는다', () => {
  const p = page();
  p.set('face', '10,000'); p.set('fee', '20,000');
  assert.match(p.text('netSub'), /받을 돈이 없습니다/);
  assert.equal(p.text('eff'), '산정 불가');
});

test('나중에 지정되는 임시공휴일은 빠져 있다고 알린다', () => {
  assert.match(page().document.querySelector('.note').textContent, /임시공휴일은 들어 있지 않/);
});
