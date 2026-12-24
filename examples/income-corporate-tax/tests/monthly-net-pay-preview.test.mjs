import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('monthly-net-pay-preview'));
const amounts = (p) => p.document.querySelectorAll('#rows tr').map((r) => r.querySelectorAll('td')[2].textContent);
const scn = (p) => p.document.querySelectorAll('#scn tr').map((r) => r.querySelectorAll('td').map((c) => c.textContent));

test('정상: 월 350만, 비과세 20만, 본인 1명', () => {
  const p = page();
  // 과세 330만. 연금 330만×4.75%=156,750 / 건보 118,635→118,630 / 장기요양 15,587→15,580 / 고용 29,700
  // 연 3,960만: 근로소득공제 750만+2,460만×15%=11,190,000 → 28,410,000
  //  − 150만 − 연금 1,881,000 − 특별(310만+158.4만−960만×5%=4,204,000) = 20,825,000
  //  산출 20,825,000×15%−126만=1,863,750. 근로소득세액공제 한도 740,000−660만×0.8%=687,200. 표준 130,000
  //  1,046,550 ÷ 12 = 87,212 → 87,210 / 지방세 8,720
  assert.deepEqual(amounts(p), ['156,750', '118,630', '15,580', '29,700', '87,210', '8,720']);
  assert.equal(p.text('dedsum'), '416,590'); // 여섯 항목 합
  assert.equal(p.text('net'), '3,083,410');  // 3,500,000 − 416,590
});

test('정상: 상여는 한 해 한 번만 더한다', () => {
  const p = page(); p.set('bonus', '1,000,000');
  const net = Number(p.text('net').replace(/,/g, ''));
  // 상여 없는 달 3,083,410 × 11 + 상여 달 실수령 × 1
  assert.equal(scn(p)[0][4], (3083410 * 11 + net).toLocaleString('ko-KR'));
  // 연금·건보는 그대로, 고용보험은 430만×0.9% = 38,700
  assert.deepEqual(amounts(p).slice(0, 4), ['156,750', '118,630', '15,580', '38,700']);
});

test('경계: 국민연금 상한 659만원과 하한 41만원', () => {
  const p = page(); p.set('nontax', '0');
  p.set('pay', '6,370,000'); assert.equal(amounts(p)[0], '302,570'); // 302,575 → 10원 미만 버림
  p.set('pay', '6,590,000'); assert.equal(amounts(p)[0], '313,020'); // 313,025
  p.set('pay', '9,000,000'); assert.equal(amounts(p)[0], '313,020');
  p.set('pay', '300,000'); assert.equal(amounts(p)[0], '19,470'); // 41만×4.75% = 19,475
});

test('경계: 급여 0원은 0원, 증가 칸은 비운다', () => {
  const p = page(); p.set('nontax', '0'); p.set('pay', '0');
  assert.equal(p.text('net'), '0'); assert.equal(p.text('dedrate'), '—'); assert.equal(scn(p)[1][5], '—');
});

test('경계: 틀린 입력은 자르지 않고 알린다', () => {
  for (const [id, v, w] of [['pay', '350만', 'paywarn'], ['pay', '', 'paywarn'], ['bonus', '-100', 'bonuswarn'], ['nontax', '3,500,001', 'ntwarn'], ['fam', '12', 'famwarn'], ['fam', '0', 'famwarn'], ['fam', '3.5', 'famwarn'], ['kids', '1', 'kidswarn']]) {
    const p = page(); p.set(id, v);
    assert.equal(p.text('net'), '—', id + v); assert.notEqual(p.text(w), ''); assert.ok(p.invalid(id));
    p.click('csv'); assert.equal(p.blobs.length, 0);
  }
  const p = page(); p.click('famUp'); p.click('kidsUp'); assert.equal(p.$('kids').value, '1'); assert.notEqual(p.text('net'), '—');
  p.click('famDn'); assert.equal(p.text('net'), '—'); // 본인 1명인데 자녀 1명
});

test('경계: CSV에 + 로 시작하는 글자 칸이 없다', () => {
  const p = page(); p.click('csv');
  for (const line of p.blobs[0].replace('\uFEFF', '').split('\r\n')) for (const c of line.split(',')) assert.doesNotMatch(c, /^[=+@]/);
  assert.match(p.blobs[0], /실수령액,,3083410/);
});

test('정상: 자녀 차감은 2026년 3월 개정 금액', () => {
  const p = page(); p.click('famUp'); p.click('kidsUp');
  // 가족 2명: 과표 20,825,000−150만=19,325,000 → ×15%−126만=1,638,750 − 한도 687,200 − 130,000 = 821,550
  // ÷12 = 68,462 → 68,460 − 자녀 1명 20,830 = 47,630 / 지방세 4,763 → 4,760
  assert.deepEqual(amounts(p).slice(4), ['47,630', '4,760']);
  p.click('famUp'); p.click('kidsUp'); assert.match(p.text('estline'), /자녀 차감 월 45,830원/);
  p.click('famUp'); p.click('kidsUp'); assert.match(p.text('estline'), /자녀 차감 월 79,160원/); // 45,830 + 33,330
});
