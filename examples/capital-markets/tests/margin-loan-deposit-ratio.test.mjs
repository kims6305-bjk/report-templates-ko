import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('margin-loan-deposit-ratio');
const rows = (p, id) => p.$(id).querySelectorAll('tr').map((r) => r.children.map((c) => c.textContent));

test('정상: 비율, 구간, 여유 금액, 증감', () => {
  const p = open(F);
  // 40/120 = 33.33% → 33.3, 주의 32 이상 경고 36 미만
  assert.equal(p.text('ratio'), '33.3');
  assert.equal(p.text('state'), '주의 구간');
  // 36−33.3 = 2.7%p. 12.0조×36% = 4.32조, 4.32−4.0 = 0.32 → 0.3조
  assert.match(p.text('why'), /36%까지 2\.7%p 남았다.*약 0\.3조원/);
  // 예탁금 전월 11.0 → 12.0 = +1.0, 24개월 전(2024-11) 9.8 → +2.2
  assert.deepEqual(rows(p, 'kpi')[0], ['투자자예탁금', '12.0조원', '+1.0', '+2.2']);
  // 신용잔고 24개월 전 3.6 → +0.4
  assert.equal(p.text('sumCr'), '24개월 합계 +0.4조원');
});
test('주의·경고 개월 수: 최근 6개월', () => {
  const p = open(F);
  p.$('segN').querySelector('[data-v="6"]').click();
  // 40/118=33.9 41/116=35.3 42/114=36.8 42/112=37.5 41/110=37.3 40/120=33.3 → 경고 3, 주의 3
  assert.match(p.text('cnt'), /최근 6개월 중 경고 3개월, 주의 3개월/);
  assert.equal(p.$('tbl').querySelectorAll('tbody tr').length, 7);
});
test('경계: 기준 칸에 잘못된 값을 넣으면 이유를 적고 직전 기준을 쓴다', () => {
  const p = open(F);
  for (const [v, why] of [['', /빈칸/], ['1만2천', /숫자만/], ['-5', /숫자만/], ['150', /15~60/], ['33.25', /소수 첫째/]]) {
    p.set('c2', v);
    assert.match(p.text('e2'), why, v);
    assert.match(p.text('e2'), /직전 기준인 주의 32%, 경고 36%로 계산/);
    assert.equal(p.text('state'), '주의 구간');
  }
  p.set('c2', '32'); // 주의와 같으면 거절
  assert.match(p.text('e2'), /주의 기준보다 커야/);
  p.set('c2', '33.3'); // 33.333…% ≥ 33.3: 정확히 닿으면 경고
  assert.equal(p.text('e2'), '');
  assert.equal(p.text('state'), '경고 구간');
});
test('경계: 반올림으로만 경고선에 닿으면 줄일 금액을 말하지 않는다', () => {
  // 1799/5000 = 35.98% → 36.0
  const p = open(F, (d) => { d.deposit[35] = 5000; d.credit[35] = 1799; });
  assert.equal(p.text('state'), '경고 구간');
  assert.match(p.text('why'), /반올림 전 비율은 아직 경고선을 넘지 않았다/);
});
test('DATA를 바꾸면 달과 조회 기간이 따라오고, 예탁금 0은 멈춘다', () => {
  const p = open(F, (d) => ({ ...d, months: ['2027-08', '2027-09', '2027-10', '2027-11', '2027-12', '2028-01', '2028-02'],
    deposit: [10, 10, 10, 10, 10, 10, 20], credit: [1, 1, 1, 1, 1, 1, 10], forced: [0, 0, 0, 0, 0, 0, 0] }));
  assert.equal(p.text('span'), '2027-08 ~ 2028-02');
  assert.equal(p.text('ratio'), '50.0'); // 10/20
  assert.equal(p.$('segN').children.length, 1);
  assert.match(p.text('why'), /줄여야 할 신용잔고는 약 0\.3조원/); // 2.0조×36% = 0.72, 1.0−0.72 = 0.28
  assert.match(open(F, (d) => { d.deposit[0] = 0; }).text('dataError'), /deposit/);
});
