import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('ict-exports-by-item');
const row = (s, i) => ['d', 'q', 's', 'g'].map((k) => s.text(k + i));

test('정상: 2026-11과 전년 같은 달', () => {
  const s = open(F);
  // 2026-11: 44+16+14+15+5+3+2+21 = 120, 2025-11: 38+16+14+11+6+5+2+22 = 114
  assert.equal(s.text('big'), '120.0');
  assert.match(s.text('lead'), /114\.0억 달러 대비 ▲ \+5\.3%/); // 6/114 = 5.26%
  assert.deepEqual(row(s, 0), ['+6.0', '▲ +15.8%', '36.7%', '+5.3']); // 6/38, 44/120, 6/114
  // 비중 36.7+13.3+11.7+12.5+4.2+2.5+1.7+17.5 = 100.1
  assert.match(s.text('round'), /비중을 더하면 100\.1%/);
});
test('값을 고치면 합계·증감률이 다시 계산된다', () => {
  const s = open(F); s.set('v0_22', '1,044');
  assert.equal(s.text('big'), '1,120.0'); // 120-44+1044
  assert.equal(row(s, 0)[0], '+1,006.0'); // 1044-38
  s.click('reset'); assert.equal(s.text('big'), '120.0');
});
test('경계: 잘못된 입력은 이유를 알리고 직전 값을 쓴다', () => {
  for (const bad of ['', ' ', '-5', '1만2천', '12abc', '1,2,3', '44.55', '1e3', '12345', '150%']) {
    const s = open(F); s.set('v0_22', bad);
    assert.equal(s.$('e0_22').hidden, false, bad);
    assert.match(s.text('e0_22'), /직전 값 44\.0 사용 중/, bad);
    assert.equal(s.text('big'), '120.0', bad);
    s.set('v0_22', '45'); assert.equal(s.$('e0_22').hidden, true); assert.equal(s.text('big'), '121.0');
  }
});
test('경계: 0에서 늘면 신규, 0으로 줄면 −100%', () => {
  const s = open(F); s.set('v6_10', '0'); assert.equal(row(s, 6)[1], '신규');
  s.set('v6_10', '2'); s.set('v6_22', '0'); assert.equal(row(s, 6)[1], '▼ −100.0%');
});
test('경계: 전월 비교는 해를 넘긴다, 품목을 고르면 합계 줄이 생긴다', () => {
  const s = open(F); s.click('mom'); s.set('month', '12');
  assert.match(s.text('bigL'), /2026-01/); assert.match(s.text('barL'), /2025-12/);
  s.$('bars').querySelector('.row[data-i="0"]').click(); s.$('bars').querySelector('.row[data-i="1"]').click();
  // 2026-01 반도체 38 + 디스플레이 15 = 53, 2025-12 39+14 = 53
  assert.match(s.text('tf'), /고른 품목 합계53\.053\.0/);
  assert.equal(s.$('r2').hidden, true);
});
test('DATA를 바꾸면 달·품목·동률 문장이 따라온다', () => {
  const s = open(F, () => ({ start: '2030-02', output: Array(13).fill(100), items: [
    { name: '모음', rest: true, values: [...Array(12).fill(50), 50] }, { name: '가', values: [...Array(12).fill(10), 12] }, { name: '나', values: [...Array(12).fill(20), 18] }] }));
  assert.match(s.text('bigL'), /2031-02/);
  assert.equal(s.text('big'), '80.0');
  assert.match(s.text('lead'), /가 \+2\.0억 달러, 나 −2\.0억 달러입니다/);
  assert.match(s.text('spec'), /나 제외 수출액62\.0/); // 나머지 칸은 1위로 치지 않는다: 80-18
  assert.match(s.text('read'), /2031-02 외 12개 100\.0/);
});
