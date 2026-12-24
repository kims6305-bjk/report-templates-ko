import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const C = ['USD', 'EUR', 'JPY', 'CNY', 'GBP'];
// rows: {USD:[잔액, 취득, 현재]}. 적지 않은 통화는 잔액 0
const page = (rows, need) => {
  const p = open(curated('fx-deposit-withdrawal-order'));
  if (rows) for (const c of C) {
    const r = rows[c] || ['0'];
    p.set(c + '-bal', r[0]); if (r.length > 1) { p.set(c + '-acq', r[1]); p.set(c + '-now', r[2]); }
  }
  if (need) p.set('need', need);
  return p;
};
const steps = (p) => p.document.querySelectorAll('.step').map((s) => s.querySelector('.who').querySelector('b').textContent);
const dd = (p, k, i = 0) => p.document.querySelectorAll(`[data-k="${k}"]`)[i].textContent;

test('샘플: 평가손익과 이익률 순 인출', () => {
  const p = page();
  // 평가액 420+150+180+210+90 = 1,050백만, 원가 390+160+200+200+85 = 1,035백만
  assert.equal(p.text('total'), '+15,000,000원');
  // 이익률 USD 100/1300=7.7%, GBP 100/1700=5.9%, CNY 10/200=5% → 420+90 뒤 190백만을 CNY로
  assert.deepEqual(steps(p), ['USD', 'GBP', 'CNY']);
  // 190,000,000/210 = 904,761.904… → .90은 189,999,999원이라 모자라고 .91은 190,000,001원
  assert.equal(dd(p, 'fx', 2), '904,761.91');
  // 실현 30,000,000 + 5,000,000 + (190,000,001 − 904,761.91×200 = 180,952,382) = 44,047,619
  assert.match(p.text('s-real'), /\+44,047,619원/);
  // 남는 평가액 EUR 150백만 + JPY 180백만 + CNY 95,238.09×210 = 19,999,998.9 → 349,999,999
  assert.equal(p.text('s-rest'), '349,999,999원');
});

test('경계: 이익률은 반올림한 원화가 아니라 환율로 구한다', () => {
  // JPY 1엔: (951−949)/949 = 0.21%, USD (1450−1400)/1400 = 3.57%
  const p = page({ USD: ['100', '1400', '1450'], JPY: ['1', '949', '951'] }, '1,000');
  assert.equal(p.text('JPY-r'), '+0.2%');
  assert.equal(steps(p)[0], 'USD');
});

test('경계: 0.5원은 올리고 1원 모자란다고 하지 않는다', () => {
  // 128.17 × 1,450 = 185,846.50 → 185,847
  const p = page({ USD: ['128.17', '1400', '1450'] }, '185847');
  assert.equal(p.text('USD-v'), '185,847');
  assert.match(p.text('result'), /185,847원을 채운다/);
});

test('경계: 최소 외화와 남는 잔액 평가', () => {
  // 1.00 × 1,449.99 = 1,449.99 → 1,450원이므로 1.00이면 된다
  let p = page({ USD: ['2.00', '1400', '1449.99'] }, '1450');
  assert.equal(dd(p, 'fx'), '1.00'); assert.equal(dd(p, 'krw'), '1,450원');
  // 0.01 × 1,450 = 14.5 → 15원. 남는 1.01 × 1,450 = 1,464.5 → 1,465원
  p = page({ USD: ['1.02', '1400', '1450'] }, '14');
  assert.equal(dd(p, 'fx'), '0.01'); assert.equal(p.text('s-rest'), '1,465원');
});

test('현재환율이 비면 충족 여부를 단정하지 않는다', () => {
  const p = page({ JPY: ['100,000', '1000', ''] }, '900000');
  assert.match(p.text('result'), /JPY 입력 오류로 뺐다/);
  assert.doesNotMatch(p.text('result'), /전액이 부족/);
  p.set('JPY-now', '900'); // 100,000/100×900 = 900,000
  assert.match(p.text('result'), /900,000원을 채운다/);
});

test('잘못된 입력은 칸 옆에 알리고 그 통화를 뺀다', () => {
  const p = page();
  for (const bad of ['1만2천', '', '-5', '1.234']) {
    p.set('USD-bal', bad);
    assert.notEqual(p.text('USD-bal-e'), '');
    assert.equal(p.text('USD-v'), '—');
    assert.match(p.text('verdict'), /USD 제외/);
    assert.equal(p.text('total'), '−15,000,000원'); // 15백만 − USD 이익 30백만
  }
  p.set('need', '7억');
  assert.match(p.text('result'), /지출액을 고치면/);
});
