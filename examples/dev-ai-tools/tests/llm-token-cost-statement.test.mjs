import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = (v = {}) => { const p = open(curated('llm-token-cost-statement')); for (const k in v) p.set(k, v[k]); return p; };
const items = (p) => p.$('items').querySelectorAll('tr').map((r) => r.children.map((c) => c.textContent));

test('정상: 가상 데이터', () => {
  const p = page();
  // 월 60,000회. 입력 180백만(캐시 40% = 72, 새로 108), 출력 30백만
  // 108×$2 = 216, 72×$2×0.1 = 14.4, 30×$9 = 270 → $500.40
  assert.equal(p.text('big'), '$500.40');
  assert.deepEqual(items(p).map((r) => r[3]), ['$216.00', '$14.40', '$270.00']);
  assert.equal(p.text('won'), '약 700,560원');       // 500.4 × 1,400
  assert.equal(p.text('day'), '$16.68');            // ÷ 30
  assert.equal(p.text('base'), '$630.00');          // 360 + 270
  assert.match(p.text('save'), /^\$129\.60 ▼20\.6%$/); // 129.6 / 630 = 20.57%
});
test('0,25는 25로 읽지 않고 직전 값으로 계산한다고 알린다', () => {
  const p = page({ pin: '0,25' });
  assert.equal(p.text('big'), '$500.40');
  assert.match(p.text('pin-e'), /세 자리마다.*2달러 기준으로 계산 중/);
  for (const bad of ['1만2천', '-1', '', '1 000', '1e3', '0,250']) {
    const q = page({ calls: bad }); assert.equal(q.text('big'), '$500.40', bad); assert.equal(q.$('calls-e').hidden, false, bad);
  }
  assert.equal(page({ ratio: '150' }).$('ratio-e').hidden, false);
  assert.equal(page({ calls: '4,000' }).text('big'), '$1,000.80'); // 두 배
});
test('경계: 아주 큰 금액도 1센트까지 정확하다', () => {
  // 입력·출력 각각 2백만 토큰 × 1천만 회 × 31일 = 620,000,000백만 토큰, × $1,000 × 2 = $1,240,000,000,000
  const p = page({ inT: '2000000', outT: '2000000', calls: '10000000', days: '31', pin: '1000', pout: '1000', ratio: '0' });
  assert.equal(p.text('big'), '$1,240,000,000,000.00');
  assert.equal(p.text('won'), '약 1,736,000,000,000,000원');
});
test('경계: 아주 작은 금액과 단가도 읽을 수 있다', () => {
  // 30토큰 × $0.01 / 1,000,000 = $0.0000003
  const p = page({ inT: '1', outT: '0', calls: '1', pin: '0.01', ratio: '0' });
  assert.equal(p.text('raw'), '반올림 전 $0.0000003');
  // 1,000,000 × 100,000 × 30 = 3,000,000백만 토큰 × $0.0000004 = $1.20
  const q = page({ inT: '1000000', outT: '0', calls: '100000', pin: '0.0000004', ratio: '0' });
  assert.deepEqual(items(q)[0].slice(2), ['0.0000004', '$1.20']);
  q.$('pin').dispatch('blur'); assert.equal(q.$('pin').value, '0.0000004');
});
test('경계: 절감액은 화면에 보이는 두 금액의 차이와 같다', () => {
  // 1백만 토큰 × 1회 × 1일 × $0.005 = 0.005 → $0.01. 캐시 10%·배율 0이면 0.0045 → $0.00. 차이 $0.01
  const p = page({ inT: '1000000', outT: '0', calls: '1', days: '1', pin: '0.005', ratio: '10', mult: '0' });
  assert.equal(p.text('base'), '$0.01'); assert.equal(p.text('big'), '$0.00');
  assert.match(p.text('save'), /^\$0\.01/);
});
test('호출 0회면 0으로 나누지 않는다', () => {
  const p = page({ calls: '0' });
  assert.equal(p.text('big'), '$0.00'); assert.doesNotMatch(p.document.body.textContent.replace(/function[\s\S]*/, ''), /NaN|Infinity/);
});
