import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('inheritance-gift-deduction-preview'));
const ded = (p) => p.document.querySelectorAll('#dedBody tr').map((r) => r.querySelectorAll('td').at(-1).textContent);

test('정상: 상속 샘플(재산 25억, 채무 1.5억, 배우자·자녀 2)', () => {
  const p = page();
  // 과세가액 235,000만. 일괄 50,000. 배우자: 법정분 235,000×1.5/3.5=100,714 > 실제 80,000 → 80,000. 금융 60,000×20%=12,000
  assert.deepEqual(ded(p), ['50,000', '80,000', '12,000', '0', '142,000']);
  // 과표 93,000만 → 1,000 + 8,000 + 43,000×30%=12,900 → 21,900만원. 3% = 657만. 납부 21,243만
  assert.equal(p.text('big'), '212,430,000원');
  assert.match(p.text('flow'), /과세표준93,000만원산출세액219,000,000원신고세액공제 3%−6,570,000원/);
  // 공제 전: 1,000+8,000+15,000+135,000×40%=54,000 → 78,000만 × 97% = 75,660만
  assert.match(p.text('cmp'), /756,600,000원.*544,170,000원/);
});

test('정상: 증여 3억을 성년 자녀가 받음', () => {
  const p = page(); p.click('mGift');
  // 30,000 − 5,000 = 25,000만 → 1,000 + 15,000×20%=3,000 → 4,000만. ×97% = 3,880만
  assert.equal(p.text('big'), '38,800,000원');
  p.set('gRel', 'spouse'); // 6억 공제 > 3억 → 과표 0, 합계는 3억까지만
  assert.equal(p.text('big'), '0원');
  assert.deepEqual(ded(p), ['60,000', '0', '−30,000', '30,000']);
});

test('경계: 금융재산공제 문턱', () => {
  const p = page();
  // 2,000 이하 전액 / 1억까지 2,000 / 1억 초과 20% / 최대 2억
  for (const [f, d] of [['2000', '2,000'], ['10000', '2,000'], ['10001', '2,000'], ['15000', '3,000'], ['100000', '20,000'], ['150000', '20,000']]) {
    p.set('iFin', f); assert.equal(ded(p)[2], d, f);
  }
});

test('경계: 공제가 과세가액보다 크면 세액 0', () => {
  const p = page();
  for (const [k, v] of [['iFin', '0'], ['iSpAmt', '0'], ['iDebt', '0'], ['iTotal', '100000']]) p.set(k, v);
  // 일괄 5억 + 배우자 최소 5억 = 10억 = 과세가액
  assert.equal(p.text('big'), '0원'); assert.equal(ded(p).at(-1), '100,000');
  p.set('iTotal', '100001'); // 과표 1만원 → 1,000원 − 30원
  assert.equal(p.text('big'), '970원');
  p.set('iTotal', '50000'); assert.deepEqual(ded(p).slice(-2), ['−50,000', '50,000']);
});

test('경계: 틀린 입력과 앞뒤가 안 맞는 입력은 계산하지 않는다', () => {
  const cases = [['iTotal', '25억'], ['iTotal', ''], ['iDebt', '-100'], ['iKids', '1.5'], ['iFin', '300,000'], ['iMinor', '39'], ['iSpAmt', '250,001']];
  for (const [id, v] of cases) {
    const p = page(); p.set(id, v);
    assert.equal(p.text('big'), '—', id + v); assert.notEqual(p.text(id + 'Err'), ''); assert.equal(ded(p).length, 0);
  }
  const p = page(); p.click('mGift'); p.set('gDebt', '30001'); assert.equal(p.text('big'), '—');
  p.set('gDebt', '30000'); assert.equal(p.text('big'), '0원');
});

test('경계: 배우자는 있고 자녀가 없으면 경고한다', () => {
  const p = page(); assert.equal(p.$('warn').hidden, true);
  p.set('iKids', '0'); assert.equal(p.$('warn').hidden, false); assert.match(p.text('warn'), /일괄공제/);
});

test('경계: 배우자 단독 상속은 일괄공제를 쓰지 않는다', () => {
  const p = page(); p.set('iKids', '0');
  // 기초 2억 + 배우자 8억 + 금융 1.2억 = 11.2억. 과표 235,000−112,000 = 123,000만
  // 1,000+8,000+15,000+23,000×40%=9,200 → 33,200만 × 97% = 32,204만
  assert.deepEqual(ded(p), ['20,000', '80,000', '12,000', '0', '112,000']);
  assert.equal(p.text('big'), '322,040,000원'); assert.match(p.text('warn'), /배우자 혼자 상속/);
});

test('경계: 자녀 없이 부모 2명과 상속하면 일괄공제와 1.5 : 1 : 1', () => {
  const p = page(); p.set('iKids', '0'); p.set('iPar', '2'); p.set('iSpAmt', '200000');
  // 법정상속분 235,000×1.5/3.5 = 100,714 < 200,000
  assert.deepEqual(ded(p).slice(0, 2), ['50,000', '100,714']);
  p.set('iKids', '1'); assert.equal(p.text('big'), '—'); assert.match(p.text('iParErr'), /자녀가 있으면 0/);
  p.set('iKids', '0'); p.check('iSp', false); assert.equal(p.text('big'), '—'); assert.match(p.text('iParErr'), /배우자가 있을 때만/);
});
