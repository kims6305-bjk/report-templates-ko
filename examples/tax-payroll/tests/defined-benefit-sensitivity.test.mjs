import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const eq = assert.equal;
const page = () => open(curated('defined-benefit-sensitivity'));
const fill = (p, o) => { for (const [k, v] of Object.entries(o)) p.set(k, v); return p; };

test('정상: 할인율 9%→10%, 듀레이션 1년', () => {
  const p = fill(page(), { step: '1', g: '0', d: '1', dbo: '110', r: '9' });
  // 할인율 +1%p: 110 × 1.09 ÷ 1.10 = 109.00억 → 1억 감소 = −100백만 원, −1/110 = −0.9%
  eq(p.text('heroBig'), '109.00억 원');
  eq(p.text('heroDelta'), '−100백만 원 (−0.9%)');
  const rows = p.$('sc').querySelectorAll('tr').map((r) => r.children.map((c) => c.textContent));
  // 할인율 −1%p: 110 × 1.09 ÷ 1.08 = 111.0185 → +1.0185억 = +102백만 원, +0.9%
  assert.deepEqual(rows[2].slice(1, 4), ['111.02', '+102백만 원', '+0.9%']);
  // 임금상승률 +1%p: 110 × 1.01 = 111.10 → +110백만 원
  assert.deepEqual(rows[3].slice(1, 3), ['111.10', '+110백만 원']);
});
test('정상: 듀레이션 거듭제곱', () => {
  // 할인율 0→25%, 2년: 10 ÷ 1.25² = 6.4. 임금 0→10%, 2년: 10 × 1.1² = 12.1
  const f = page().win.__calc.dboAt;
  assert.ok(Math.abs(f(10, 0, 0, 2, 25, 0) - 6.4) < 1e-9);
  assert.ok(Math.abs(f(10, 0, 0, 2, 0, 10) - 12.1) < 1e-9);
});
test('경계: 할인율 0%면 음수 할인율 시나리오는 비운다', () => {
  const p = fill(page(), { step: '1', r: '0' });
  const down = p.$('sc').querySelectorAll('tr')[2].children.map((c) => c.textContent);
  assert.deepEqual(down.slice(1), ['—', '—', '—', '—']);
});
test('경계: 빈칸·0·음수·상한 초과는 이전 결과를 남기지 않는다', () => {
  for (const [id, v] of [['dbo', ''], ['dbo', '0'], ['dbo', '-20'], ['r', '15.1'], ['d', '40.5'], ['svc', '-1']]) {
    const p = page();
    p.set(id, v);
    assert.notEqual(p.text('err'), '', id + v);
    eq(p.text('heroBig'), '—');
    eq(p.text('heat') + p.text('sc') + p.text('interp') + p.text('ctx'), '');
  }
});
test('경계: 듀레이션 상한 40년은 계산한다', () => {
  const p = page();
  p.set('d', '40');
  eq(p.text('err'), '');
  assert.notEqual(p.text('heroBig'), '—');
});
