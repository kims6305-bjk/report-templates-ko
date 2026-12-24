import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const eq = assert.equal;
const page = () => open(curated('annual-leave-balance'));
const at = (hire, asof, used = '0') => { const p = page(); p.set('hire', hire); p.set('asof', asof); p.set('used', used); return p; };

test('정상: 2025-08-18 입사, 2026-12-15 기준, 3일 사용', () => {
  const p = page();
  // 입사일 기준: 1년 미만 11일(2026-08-17 소멸) + 1주년 15일. 누적 26, 사용 가능 15, 잔여 12
  assert.deepEqual(['h-cum', 'h-avail', 'h-rem'].map(p.text), ['26일', '15일', '12일']);
  // 회계연도: 재직 14+30+31+30+31 = 136일, 15×136/365 = 5.589 → 5.6. 누적 16.6, 잔여 2.6
  assert.deepEqual(['f-cum', 'f-avail', 'f-rem'].map(p.text), ['16.6일', '5.6일', '2.6일']);
  // 12×128,000 = 1,536,000 / 2.6×128,000 = 332,800 / 차이 1,203,200
  assert.deepEqual(['h-pay', 'f-pay', 'pay-diff'].map(p.text), ['1,536,000원', '332,800원', '▼ 1,203,200원']);
});
test('경계: 1주년 전날은 11일, 당일은 15일로 바뀐다', () => {
  eq(at('2025-08-18', '2026-08-17').text('h-avail'), '11일');
  eq(at('2025-08-18', '2026-08-18').text('h-avail'), '15일');
  eq(at('2025-08-18', '2025-08-18').text('h-avail'), '0일');
});
test('경계: 근속 가산과 상한 25일', () => {
  // 20주년 15+floor(19/2)=24, 21주년 15+10=25, 23주년 15+11=26 → 25
  eq(at('2000-01-01', '2020-01-01').text('h-avail'), '24일');
  eq(at('2000-01-01', '2021-01-01').text('h-avail'), '25일');
  eq(at('2000-01-01', '2023-01-01').text('h-avail'), '25일');
});
test('경계: 2월 29일 입사자도 다음 발생 전날까지 이어진다', () => {
  // 3주년(2027-02-28) 15+1 = 16일, 4주년 2028-02-29. 2028-02-28에도 16일이 남아 있어야 한다
  eq(at('2024-02-29', '2028-02-28').text('h-avail'), '16일');
  eq(at('2024-02-29', '2028-02-29').text('h-avail'), '16일'); // 4주년 15+floor(3/2)=16
});
test('경계: 빈칸·음수·반올림될 소수·상한 초과는 계산하지 않는다', () => {
  for (const v of ['', '-1', '0.04', '1.25']) {
    const p = at('2025-08-18', '2026-12-15', v);
    assert.notEqual(p.text('used-err'), '', v);
    eq(p.text('h-rem'), '—'); eq(p.text('hero-diff'), '—');
  }
  for (const v of ['', '-128000', 'abc', '100000001']) {
    const p = page(); p.set('wage', v);
    assert.notEqual(p.text('wage-err'), '', v); eq(p.text('h-pay'), '—');
  }
  eq(at('2026-12-16', '2026-12-15').text('h-avail'), '—');
});
test('경계: 사용분이 더 많으면 0일로 두고 알린다', () => {
  const p = at('2025-08-18', '2026-12-15', '15.5');
  assert.match(p.text('used-warn'), /입사일 기준 15일/);
  eq(p.text('h-pay'), '0원');
});
test('윤년 입사연도 비례는 366으로 나누고 가정임을 적는다', () => {
  // 2024-02-29~12-31 = 366−59 = 307일. 15×307/366 = 12.58 → 12.6
  const s = page().win.__leave, r = s.schedule({ y: 2024, m: 2, d: 29 }, s.dn({ y: 2025, m: 1, d: 1 }));
  eq(r.byFiscal[0].days, 12.6);
  assert.match(page().document.querySelector('.rules').textContent, /법정 산식이 아니라 실무 가정/);
});
