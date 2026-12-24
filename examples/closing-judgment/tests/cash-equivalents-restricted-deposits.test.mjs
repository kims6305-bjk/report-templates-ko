import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('cash-equivalents-restricted-deposits'));
const row = (p, i) => p.$('rows').children[i];
const go = (p, i) => row(p, i).querySelector('button').click();

test('정상: 샘플 합계', () => {
  const p = page();
  // 842,300,000+300,000,000+400,000,000+150,000,000 = 1,692,300,000, 당좌차월 120,000,000 차감 = 1,572,300,000
  assert.equal(p.text('big'), '1,692,300,000원'); assert.match(p.text('led'), /기말 현금및현금성자산1,572,300,000/);
  // 제외: 정기예금 1,000,000,000 + MMF 250,000,000 + 담보예금 200,000,000
  assert.match(p.text('led'), /제외 합계1,450,000,000/);
  assert.match(p.text('led'), /단기차입금\(당좌차월\)120,000,000/);
});

test('경계: 인출 불가인데 만기도 해제일도 없으면 보류', () => {
  const p = page(); go(p, 0); p.check('res'); p.set('why', 'seal'); p.check('outN');
  assert.equal(p.text('verT'), '판정 보류'); assert.equal(p.text('big'), '850,000,000원'); // 1,692.3-842.3
  p.set('rel', '2027-12-31'); assert.equal(p.text('verT'), '사용제한 단기금융상품'); // 정확히 12개월
  p.set('rel', '2028-01-01'); assert.equal(p.text('verT'), '사용제한 장기금융상품');
});

test('경계: 두 금액을 붙여 넣거나 쉼표가 틀리면 거절', () => {
  for (const v of ['1,000원 2,000원', '1만2천', '-300', '3,00', '1.5', '']) {
    const p = page(); p.set('amt', v); // 선택된 항목은 RP 3억
    assert.equal(p.text('big'), '1,392,300,000원', v); assert.equal(p.$('amt').getAttribute('aria-invalid'), 'true');
  }
});

test('경계: 보고기간말이 없으면 단정하지 않는다', () => {
  const p = page(); go(p, 6); p.set('rel', '2028-12-31'); p.set('rep', '');
  assert.equal(p.text('verT'), '판정 보류'); assert.doesNotMatch(p.text('memo') + p.text('gL'), /유동으로 둡니다/); assert.equal(p.text('big'), '—원');
});

test('경계: 요구불이 아닌 당좌차월은 부채로 남고 현금에서 빼지 않는다', () => {
  const p = page(); go(p, 7); p.check('callN');
  assert.match(p.text('led'), /단기차입금\(당좌차월\)120,000,000/); assert.match(p.text('led'), /기말 현금및현금성자산1,692,300,000/);
  assert.match(row(p, 7).textContent, /즉시 상환 조건 아님/);
});

test('경계: 직전 증감은 합계가 그대로면 0', () => {
  const p = page(); p.set('amt', '310,000,000'); assert.match(p.text('delta'), /\+10,000,000원/);
  p.set('name', '새 이름'); assert.equal(p.text('delta'), '직전보다 0원');
});

test('경계: 9천조가 넘는 합계에서 1원도 잃지 않는다', () => {
  const p = page();
  for (let i = 0; i < 10; i++) { p.click('add'); p.set('kind', 'dem'); p.set('amt', i < 9 ? '1000000000000000' : '10000000000001'); }
  // 9×1,000조 + 10조 1원 + 1,692,300,000
  assert.equal(p.text('big'), '9,010,001,692,300,001원'); assert.match(p.text('led'), /9,010,001,572,300,001/);
});

test('경계: 3개월 당일과 윤년 12개월', () => {
  const p = page(); p.set('acq', '2026-11-30'); p.set('mat', '2027-02-28'); assert.equal(p.text('verT'), '현금성자산'); // 석 달 뒤 말일
  p.set('mat', '2027-03-01'); assert.equal(p.text('verT'), '단기금융상품');
  p.set('rep', '2027-02-28'); p.set('acq', '2027-02-01'); p.set('mat', '2028-02-29'); assert.equal(p.text('verT'), '단기금융상품');
  p.set('mat', '2028-03-01'); assert.equal(p.text('verT'), '장기금융상품');
});

test('경계: 2022년 안건결정은 계약에 따른 제한에만 적용한다', () => {
  const p = page(); go(p, 6); assert.match(p.text('gL'), /계약에 따른 용도 제한은/);
  p.set('why', 'seal'); assert.match(p.text('gL'), /그대로 적용할 수 없습니다/); assert.doesNotMatch(p.text('gL'), /계약에 따른 용도 제한은/);
});

test('경계: 해제일이 12개월 기준선 당일이면 확인하라고 알린다', () => {
  const p = page(); go(p, 0); p.check('res'); p.check('outN');
  p.set('rel', '2027-12-31'); assert.match(p.text('gL'), /기준선과 같은 날/); // 2026-12-31 + 12개월
  p.set('rel', '2027-12-30'); assert.doesNotMatch(p.text('gL'), /기준선과 같은 날/);
});

test('경계: 2027년 결산일이면 제1118호를 알린다', () => {
  const p = page(); assert.equal(p.$('n1118').hidden, true);
  p.set('rep', '2027-01-01'); assert.equal(p.$('n1118').hidden, false); assert.match(p.text('n1118'), /제1118호/);
  p.set('rep', ''); assert.equal(p.$('n1118').hidden, true);
});
