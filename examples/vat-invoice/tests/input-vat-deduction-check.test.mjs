import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('input-vat-deduction-check'));
const add = (p, o) => {
  for (const [k, v] of Object.entries({ fDate: '2026-12-01', fVendor: '가', fDesc: '나', fCat: 'office', fProof: 'tax', ...o })) p.set(k, v);
  p.$('f').dispatch('submit');
};
const n = (p) => p.$('tb').children.length;

test('정상: 일반과세 샘플', () => {
  const p = page();
  // 공제 대상 공급가액 480,000+320,000+420,000+2,000,000+1,500,000 = 4,720,000 → 세액 472,000
  // 매출 30,000,000 × 10% = 3,000,000, 3,000,000 − 472,000 = 2,528,000
  assert.equal(p.text('heroAmt'), '2,528,000원');
  // 불공제 650,000+180,000+45,000 = 875,000 → 87,500
  assert.equal(p.text('blockedCnt'), '3건 · 매입세액 87,500원');
  // 2026-12-11 → 2027-01-25 = 20 + 25 = 45일
  assert.equal(p.text('deadline'), '2027-01-25'); assert.equal(p.text('dday'), 'D-45');
});
test('경계: 건별로 버린 세액의 합이 합계와 같다', () => {
  const p = page();
  add(p, { fAmt: '19' }); add(p, { fAmt: '19' }); // 1.9원 → 건마다 1원, 합 2원 (합쳐서 3.8원이 아님)
  assert.equal(n(p), 10);
  assert.equal(p.text('heroAmt'), '2,527,998원'); // 3,000,000 − 472,002
  const v = p.$('sim').querySelectorAll('.amt').map((e) => +e.getAttribute('data-v'));
  assert.equal(v[1] - v[2], v[3]); assert.equal(v[0] - v[3], v[4]);
});
test('정상: 간이과세, 경계: 4,800만원 미만 면제', () => {
  const p = page();
  p.set('taxType', 'simple');
  assert.equal(p.text('heroAmt'), '0원'); // 공급대가 33,000,000 < 48,000,000
  p.set('sales', '50,000,000');
  // 55,000,000 × 30% × 10% = 1,650,000. 매입 공급대가 5,192,000 × 0.5% = 25,960
  assert.equal(p.text('heroAmt'), '1,624,040원');
  p.set('rate', 'custom'); p.set('rateIn', '15'); // 825,000 − 25,960
  assert.equal(p.text('heroAmt'), '799,040원');
  for (const v of ['', '150', '-3', '1만']) {
    p.set('rateIn', v); assert.equal(p.text('heroNum'), '계산 안 함', v); assert.notEqual(p.text('eRate'), '');
  }
});
test('경계: 마감 당일까지 직전 과세기간, 다음 날부터 새 기간', () => {
  const p = page();
  p.set('today', '2027-01-25');
  assert.match(p.text('period'), /2026년 제2기/); assert.equal(p.text('dday'), 'D-Day');
  p.set('today', '2027-01-26');
  assert.match(p.text('period'), /2027년 제1기/);
  assert.equal(p.text('deadline'), '2027-07-26');        // 7/25가 일요일
  assert.match(p.text('summary'), /기간 밖 8건/);
  assert.equal(p.text('heroAmt'), '3,000,000원');         // 매입 전부 제외
  p.set('today', '2027-13-01'); assert.match(p.text('eToday'), /2027-01-26/);
});
test('잘못된 매출과 매입 금액', () => {
  const p = page();
  for (const v of ['1만2천', '', '-5', '1.5', '20000000000']) {
    p.set('sales', v);
    assert.equal(p.text('heroNum'), '계산 안 함', v); assert.equal(p.$('sales').value, v);
  }
  p.set('sales', '0'); assert.equal(p.text('heroLab'), '예상 환급세액'); assert.equal(p.text('heroAmt'), '472,000원');
  for (const v of ['1만2천', '-5000', '1.5', '']) { add(p, { fAmt: v }); assert.equal(n(p), 8, v); assert.notEqual(p.text('eAmt'), ''); }
});
test('글자는 태그나 수식이 되지 않는다', () => {
  const p = page();
  add(p, { fAmt: '1000', fVendor: '<img src=x>', fDesc: '=1+1' });
  assert.equal(p.document.querySelectorAll('img').length, 0);
  p.click('csv');
  assert.match(p.blobs[0], /<img src=x>,'=1\+1,/);
});
test('체크리스트는 저절로 완료되지 않는다', () => {
  assert.equal(page().$('chk').querySelectorAll('input').filter((e) => e.checked).length, 0);
});
test('숙박업 25%', () => {
  const p = page(); p.set('taxType', 'simple'); p.set('sales', '50,000,000'); p.set('rate', '25');
  // 55,000,000 × 25% × 10% = 1,375,000 − 25,960
  assert.equal(p.text('heroAmt'), '1,349,040원'); assert.match(p.text('simNote'), /7월 25일까지 따로 신고/);
});
test('토지 관련·등록 신청 전 매입은 불공제, 카드 매입은 발행자 조건을 안내한다', () => {
  const p = page(); add(p, { fAmt: '1000', fCat: 'land' }); add(p, { fAmt: '1000', fCat: 'prereg' });
  assert.equal(p.text('heroAmt'), '2,528,000원');
  assert.equal(p.text('blockedCnt'), '5건 · 매입세액 87,700원'); // 87,500 + 100 + 100
  assert.match(p.text('tb'), /영수증만 발급하는 간이과세자의 발행분은 제외되고, 세금계산서 발급 대상 간이과세자의 발행분은 가능/);
});
