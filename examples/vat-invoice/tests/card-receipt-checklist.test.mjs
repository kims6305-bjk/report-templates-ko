import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('card-receipt-checklist'));
const run = (text) => { const p = page(); p.set('src', text); p.click('btnRun'); return p; };
const st = (p) => p.$('rows').children.map((r) => r.getAttribute('data-status'));

test('정상: 샘플 12건', () => {
  const p = page(); p.click('btnSample');
  assert.equal(p.text('sCount'), '12건');
  // 286,000+48,300+72,000+38,500+27,000+412,000+1,184,000+95,000+23,400+198,000+164,000+1,390,000
  assert.equal(p.text('sSum'), '3,938,200원');
  // 누락: 카페 38,500 + 꽃집 간이영수증 95,000 + 숙박 198,000 = 331,500 (8.417…%)
  assert.equal(p.text('sMissing'), '3건');
  assert.match(p.text('sMissingAmt'), /^331,500원 · 전체 금액의 8\.4% · 확인 필요 2건$/); // 주점(메모 부족), 모니터(자산)
});
test('경계: 간이영수증 3만원은 정상, 3만1원은 누락', () => {
  assert.deepEqual(st(run('2026-11-01,가게,30000,문구,간이영수증,펜\n2026-11-02,가게,30001,문구,간이영수증,펜')), ['ok', 'missing']);
});
test('경계: 윤년과 없는 날짜, 표기만 다른 중복', () => {
  const p = run('2028-02-29,가게,1000,문구,카드전표,펜\n2027-02-29,가게,2000,문구,카드전표,펜\n2026.1.3,상점,500,문구,카드전표,펜\n2026-01-03,상점,500,문구,카드전표,펜');
  assert.deepEqual(st(p), ['ok', 'check', 'check', 'check']);
  assert.match(p.text('rows'), /날짜 형식 확인/); assert.match(p.text('rows'), /중복 의심/);
});
test('읽지 못한 금액은 합계에서 빼고 알린다. 첫 줄이어도 머리글로 버리지 않는다', () => {
  const p = run('2026-11-01,가게,1만2천,문구,카드전표,펜\n2026-11-02,가게,"5,000",문구,카드전표,펜');
  assert.equal(p.text('sCount'), '2건');
  assert.equal(p.text('sSum'), '5,000원 (금액 오류 1건 제외)');
  assert.match(p.text('rows'), /1만2천읽지 못함/);
  const h = run('날짜,가맹점,금액,업종,증빙유형,메모\n2026-11-02,가게,5000,문구,카드전표,펜');
  assert.equal(h.text('sCount'), '1건');
});
test('경계: 취소 건으로 비율이 100%를 넘으면 비율을 내지 않는다', () => {
  // 누락 10,000, 취소 −4,000 → 합계 6,000, 10,000/6,000 = 167%
  const p = run('2026-11-01,가게,10000,문구,미제출,펜\n2026-11-02,가게,-4000,문구,카드전표,펜');
  assert.equal(p.text('sSum'), '6,000원'); assert.match(p.text('sMissingAmt'), /비율은 내지 않음/);
});
test('증빙을 바꾸면 요약이 따라온다', () => {
  const p = page(); p.click('btnSample');
  const s = p.$('rows').querySelector('select[data-i="9"]'); s.value = '카드전표'; s.dispatch('change');
  assert.equal(p.text('sMissing'), '2건'); assert.match(p.text('sMissingAmt'), /^133,500원/); // 331,500 − 198,000
});
test('글자는 태그나 수식이 되지 않고 음수 금액은 숫자로 남는다', () => {
  const p = run('2026-11-01,<img src=x>,-4000,문구,카드전표,=1+1\n2026-11-01,@a,100,문구,+b,-c');
  assert.equal(p.document.querySelectorAll('img').length, 0);
  p.click('btnCsv');
  const l = p.blobs[0].split('\r\n');
  assert.match(l[1], /,-4000,/); assert.match(l[1], /,'=1\+1$/);
  assert.match(l[2], /,'@a,100,/); assert.match(l[2], /,'\+b,/); assert.match(l[2], /,'-c$/);
});
test('첫 화면은 샘플 결과를 보여 준다', () => {
  const p = page();
  assert.equal(p.text('sCount'), '12건'); assert.equal(p.text('sMissing'), '3건'); assert.equal(p.$('rows').children.length, 12);
  assert.notEqual(p.$('src').value, '');
});
test('경계: 자산 검토는 100만원 정각은 빼고 초과부터', () => {
  const p = run('2026-11-01,가게,1000000,전자제품,카드전표,모니터\n2026-11-02,가게,1000001,전자제품,카드전표,모니터');
  assert.deepEqual(st(p), ['ok', 'check']); assert.match(p.text('rows'), /거래단위별 취득가액/);
});
test('경계: 거래처 경조금은 20만원 초과부터 누락', () => {
  const p = run('2026-11-01,가게,200000,기타,미제출,거래처 축의금\n2026-11-02,가게,200001,기타,미제출,거래처 축의금\n2026-11-03,가게,50000,기타,미제출,직원 축의금');
  assert.deepEqual(st(p), ['check', 'missing', 'missing']);
});
