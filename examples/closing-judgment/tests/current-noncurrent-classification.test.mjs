import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('current-noncurrent-classification'));
const seg = (p, k, v) => p.$('steps').querySelectorAll('button').find((b) => b.dataset.k === k && b.dataset.v === v).click();
const sums = (p) => p.$('sums').querySelectorAll('dd').map((e) => e.textContent);

test('정상: 샘플 합계와 유동비율', () => {
  const p = page();
  assert.equal(p.text('word'), '유동'); // 유예 합의 2027-01-20은 결산일 뒤
  // 유동자산 1,350 / 비유동 420+680+300=1,400 / 유동부채 2,400+800=3,200 / 비유동 260+3,500=3,760. 1,350/3,200=42.19%
  assert.deepEqual(sums(p), ['1,350', '1,400', '3,200', '3,760', '42.2%']);
});

test('경계: 윤년 2월 말일 합의와 12개월 기준선', () => {
  const p = page(); p.set('rd', '2027-02-28'); p.set('i-covDate', '2027-01-31'); p.set('i-gM', '12'); p.click('gOn');
  assert.equal(p.text('word'), '비유동'); assert.match(p.text('h-gM'), /2028-02-29/); assert.match(p.text('why'), /약정서의 실제 종료일/);
  assert.match(p.text('why'), /결산일 당일인 2027-02-28/);
  p.click('gAfter'); assert.equal(p.text('word'), '유동');
});

test('경계: 만기로 먼저 유동이 된 차입금의 약정 위반도 메모에 남는다', () => {
  const p = page(); p.set('item', '6'); seg(p, 'cov', 'breach'); p.set('i-covDate', '2026-09-30');
  assert.equal(p.text('word'), '유동'); assert.match(p.text('memo'), /운영자금 차입금: 약정 위반 내용/);
  p.set('i-covDate', '2027-03-31'); assert.doesNotMatch(p.text('memo'), /운영자금 차입금: 약정 위반/);
});

test('경계: 단기매매는 날짜 없이 유동', () => {
  const p = page(); p.set('item', '2'); seg(p, 'op', 'true'); p.set('i-date', '');
  assert.equal(p.text('word'), '유동'); assert.equal(sums(p)[4], '42.2%');
  seg(p, 'trade', 'false'); assert.equal(p.text('word'), '판정 보류');
});

test('경계: 소수 금액과 쉼표 오류', () => {
  const p = page(); p.set('am', '0'); p.set('item', '6'); p.set('am', '0.04'); p.set('item', '5'); p.set('item', '6');
  assert.equal(p.$('am').value, '0.04'); assert.equal(sums(p)[2], '0.04'); assert.equal(sums(p)[4], '3,375,000%'); // 1,350/0.04
  p.set('item', '2'); p.set('am', '1,,350');
  assert.equal(p.$('am').getAttribute('aria-invalid'), 'true'); assert.equal(sums(p)[0], '0');
});

test('경계: 연장 권리는 결산일부터 12개월로 잰다', () => {
  const p = page(); p.set('item', '6'); p.set('i-extOn', '2026-03-31'); p.set('i-extTo', '2028-01-31');
  assert.equal(p.text('word'), '비유동'); assert.match(p.text('steps'), /결제를 결산일부터 12개월 이상 미룰 권리/);
  p.set('i-extOn', '2027-01-01'); p.set('i-extTo', '2027-11-30');
  assert.equal(p.text('word'), '유동'); assert.doesNotMatch(p.text('why'), /장기 연장/); assert.doesNotMatch(p.text('memo'), /운영자금 차입금: 결산일 후/);
  p.set('i-extTo', '2027-12-31'); p.set('i-extOn', '2026-12-31'); assert.equal(p.text('word'), '비유동'); // 정확히 12개월
});

test('경계: 영업주기 18개월과 잘못된 영업주기', () => {
  const p = page(); p.$('cases').children[4].click(); assert.equal(p.text('word'), '유동'); // 2028-03-31 ≤ 2028-06-30
  p.set('cy', '18개월'); assert.equal(p.text('word'), '판정 보류');
  p.set('cy', ''); assert.equal(p.text('word'), '비유동'); assert.match(p.text('cyH'), /12개월로 가정/);
});

test('경계: 항목명은 글자로만 들어간다', () => {
  const p = page(); p.set('nm', '<img src=x>'); assert.equal(p.document.querySelector('img'), null);
});

test('경계: 2027년 결산일이면 화면과 메모에서 제1118호를 알린다', () => {
  const p = page(); assert.equal(p.$('n1118').hidden, true); assert.doesNotMatch(p.text('memo'), /제1118호/);
  p.set('rd', '2027-01-01'); assert.equal(p.$('n1118').hidden, false); assert.match(p.text('memo'), /제1118호/);
  p.set('rd', '2026-12-31'); assert.equal(p.$('n1118').hidden, true);
});

test('경계: 약정 위반 공시에 제외 사유와 문단 18을 함께 적는다', () => {
  const p = page(); assert.match(p.text('memo'), /시설자금 차입금: 약정 위반 내용.*보고기간 말이나 그 전에 위반이 해소.*문단 18도 확인/);
});

test('경계: 다른 항목이 판정 보류여도 고른 항목의 계산이 멈추지 않는다', () => {
  const p = page(); p.set('item', '2'); seg(p, 'op', 'true'); p.set('i-date', ''); seg(p, 'trade', 'false');
  assert.equal(p.text('word'), '판정 보류');
  p.set('item', '6'); assert.equal(p.text('word'), '유동');
  assert.match(p.text('flip'), /유동비율/); assert.equal(sums(p)[2], '3,200'); // 유동부채 2,400+800, 보류 항목은 자산이라 그대로
});
