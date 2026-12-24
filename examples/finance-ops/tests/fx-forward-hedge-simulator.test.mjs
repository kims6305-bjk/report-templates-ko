import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers/page.mjs';

const open = () => load('fx-forward-hedge-simulator');
const set = (p, o) => Object.entries(o).forEach(([k, v]) => p.type(k, v));
// 비교표를 {행 이름: [헤지, 무헤지]}로 읽는다
const led = p => Object.fromEntries(p.qa('#led tbody tr').map(r => [r.children[0].textContent, r.children.slice(1).map(c => c.textContent)]));

test('정상: 외화채권 USD 100만, 80% 헤지', () => {
  const p = open(), t = led(p);
  // 이행 800,000×1,385 = 11.08억, 현물 200,000×1,340 = 2.68억, 합 13.76억. 무헤지 13.40억
  assert.deepEqual(t['선물환 이행'], ['1,108,000,000', '0']);
  assert.deepEqual(t['현물 환전'], ['268,000,000', '1,340,000,000']);
  assert.deepEqual(t['만기 수령액'], ['1,376,000,000', '1,340,000,000']);
  // 장부 1,000,000×1,392 = 13.92억 → 손익 −1,600만, −5,200만. 차이 +3,600만
  assert.deepEqual(t['환차손익'], ['−16,000,000', '−52,000,000']);
  assert.equal(p.text('big'), '+3,600만원');
  // (1,385÷1,392−1)×365÷90 = −2.04%
  assert.match(p.text('deal'), /만기까지90일.*−2\.04% \(연율\)/);
});

test('정상: 외화채무는 부호가 반대이고 손익 기준임을 밝힌다', () => {
  const p = open();
  p.click('pay');
  assert.deepEqual(led(p)['만기 지급액'], ['1,376,000,000', '1,340,000,000']);
  assert.match(p.text('exact'), /^환차손익 차이\(헤지 − 무헤지\) −36,000,000원/);
  assert.equal(p.text('lead'), '헤지하면 더 냅니다');
});

test('정상: 100엔 단위 통화', () => {
  const p = open();
  p.type('ccy', 'JPY');
  // 1.2억엔÷100 = 1,200,000. ×80%×(936−905 = 31) = 29,760,000
  assert.match(p.text('exact'), /\+29,760,000원/);
});

test('경계: 헤지 0%, 현물환율 = 계약환율이면 차이 0', () => {
  const p = open();
  p.type('hr', '0');
  assert.match(p.text('exact'), / 0원,/);
  assert.equal(led(p)['현물 환전'][0], '1,340,000,000');
  p.type('hr', '80');
  p.type('spot', '1385.00004'); // 화면에는 1,385.00으로 보이므로 그 값으로 계산해야 한다
  assert.equal(p.$('spot').value, '1,385.00');
  assert.match(p.text('exact'), / 0원,/);
});

test('경계: 100% 헤지는 현물 환전이 0원', () => {
  const p = open();
  set(p, { amt: '100001', fwd: '1400.25', spot: '1400.50', hr: '100' });
  // 100,001 × 1,400.25 = 140,026,400.25 → 140,026,400원
  assert.deepEqual(led(p)['선물환 이행'][0], '140,026,400');
  assert.equal(led(p)['현물 환전'][0], '0');
  assert.equal(led(p)['만기 수령액'][0], '140,026,400');
});

test('경계: 환율 상한에서는 선택지도 상한을 넘지 않는다', () => {
  const p = open();
  set(p, { fwd: '1000000', book: '1000000', spot: '1000000' });
  const v = p.qa('.pick').map(b => +b.dataset.s);
  assert.ok(v.length > 1 && Math.max(...v) <= 1000000, v.join());
});

test('경계: 1원 단위가 틀릴 만큼 큰 금액은 계산하지 않는다', () => {
  const p = open();
  set(p, { fwd: '999999', book: '999999', spot: '999999', amt: '4000000000' });
  assert.match(p.text('exact'), /원,/); // 4×10⁹ × 999,999 < 4×10¹⁵ 이라 계산한다
  p.type('amt', '9999999999');
  assert.equal(p.text('lead'), '계산 대기');
  assert.equal(p.text('amtE'), '금액×환율은 4,000조원까지');
});

test('경계: 빈칸·0·음수·잘못된 쉼표·역순 날짜', () => {
  for (const v of ['', '0', '-5', 'abc', '1,00', '<img src=x>']) {
    const p = open();
    p.type('amt', v);
    assert.equal(p.text('big'), '—', v);
    assert.ok(p.text('amtE') && p.$('copy').disabled);
    assert.equal(p.qa('img').length, 0);
  }
  const p = open();
  p.type('hr', '100.1');
  assert.equal(p.text('big'), '—');
  const q = open();
  q.type('d1', '2026-12-23'); // 거래일 당일
  assert.equal(q.text('d1E'), '거래일보다 뒤로 입력');
  assert.match(q.text('deal'), /만기까지확인 필요/);
});

test('입력 중에는 쉼표 위치를 따지지 않는다', () => {
  const p = open();
  p.type('amt', '1,000,00', { leave: false });
  assert.equal(p.text('amtE'), '');
  assert.equal(led(p)['현물 환전'][1], '134,000,000'); // 100,000 × 1,340
});
