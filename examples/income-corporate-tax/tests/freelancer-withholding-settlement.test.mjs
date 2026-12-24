import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('freelancer-withholding-settlement'));
const calc = (p) => Object.fromEntries(p.document.querySelectorAll('#calc div').map((d) => [d.querySelector('dt').textContent, d.querySelector('dd').textContent]));

test('정상: 320만원 지급 영수증과 합계', () => {
  const p = page();
  // 소득세 96,000 / 지방 9,600 → 실지급 3,094,400
  assert.equal(p.text('net'), '3,094,400원');
  // 4건: 75,000+7,500 / 1,284,500×3%=38,535→38,530+3,850 / 96,000+9,600 / 22,950+2,290
  // 지급 7,749,500, 소득세 232,480, 지방 23,240, 실지급 7,493,780
  assert.deepEqual(p.document.querySelectorAll('#tf th').slice(1).map((e) => e.textContent), ['7,749,500', '232,480', '23,240', '7,493,780']);
});

test('정상: 종합소득 정산 방향', () => {
  const p = page();
  // 수입 7,749,500+24,000,000=31,749,500, 경비 60% 19,049,700 → 소득 12,699,800 → 과표 11,199,800
  // 6% = 671,988 − 70,000 = 601,988 → 601,980 + 지방 60,190 = 662,170
  // 이미 낸 세금 255,720 + (720,000+72,000) = 1,047,720 → 환급 385,550
  assert.equal(calc(p)['예상 세금(지방세 포함)'], '662,170원');
  assert.equal(calc(p)['예상 환급'], '385,550원');
});

test('경계: 2026-12-31은 3%, 2027-01-01부터 2%', () => {
  const p = page(); p.set('amt', '1,000,000');
  p.set('date', '2026-12-31'); assert.equal(p.text('net'), '967,000원'); // 33,000
  p.set('date', '2027-01-01'); assert.equal(p.text('net'), '978,000원'); // 22,000
  assert.equal(p.text('yr'), '2027년 귀속');
});

test('경계: 소액부징수는 2024-07-01 전까지만', () => {
  const p = page(); p.set('amt', '33,000'); // 3% = 990원
  p.set('date', '2024-06-30'); assert.equal(p.text('net'), '33,000원');
  p.set('date', '2024-07-01'); assert.equal(p.text('net'), '31,920원'); // 990 + 90(99에서 10원 미만 버림)
});

test('경계: 틀린 금액·날짜는 합계에서 빠졌다고 알린다', () => {
  for (const [id, v] of [['amt', '3백만'], ['amt', ''], ['amt', '-1'], ['amt', '1,2'], ['amt', '0'], ['date', ''], ['date', '2027-02-29'], ['date', '2031-01-01']]) {
    const p = page(); p.set(id, v);
    assert.doesNotMatch(p.text('net'), /\d원/, id + v); assert.match(p.text('skip'), /^1건은/); assert.match(p.text('miss'), /1건을 빼고/);
  }
  const p = page(); p.set('exp', '150'); assert.match(p.text('eSet'), /100% 이하/); assert.equal(p.text('calc'), '');
});

test('경계: 이름에 넣은 태그는 글자로만 보인다', () => {
  const p = page(); p.set('who', '<img src=x onerror=alert(1)>');
  assert.equal(p.document.querySelectorAll('#tb img').length, 0); assert.match(p.text('tb'), /<img src=x/);
});

test('경계: 2027년에도 3%인 예외 소득은 세율 칸을 고쳐 계산한다', () => {
  const p = page(); p.set('amt', '1,000,000'); p.set('date', '2027-01-01'); p.set('r27', '3');
  assert.equal(p.text('net'), '967,000원'); // 30,000 + 3,000
  assert.match(p.document.body.textContent, /보험모집·방문판매·계약배달 판매/);
});
