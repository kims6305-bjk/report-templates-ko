import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('investor-net-buying');
const table = (p) => p.$('tbody').querySelectorAll('tr').map((r) => r.children.map((c) => c.textContent));
// 외국인 하루 순매수는 10거래일 주기: 대형 30-20+40+10-30+50-10+20-40+30 = 80, 성장 -10+20-10+30-20+10-30+20+10-10 = 10

test('정상: 20거래일 합계, 순매수일, 일평균', () => {
  const p = open(F);
  // 두 주기: 대형 160, 성장 20, 합 180, 일평균 9
  // 날짜별 합 20,0,30,40,-50,60,-40,40,-30,20 → 양수 6일 × 2 = 12일
  assert.deepEqual(table(p)[1], ['외국인', '+160', '+20', '+180', '12/20일', '+9']);
  assert.match(p.text('kpi'), /외국인 · 20일 순매수\+180억원12\/18 하루 \+20/);
});
test('5일로 바꾸면 마지막 5거래일만 더한다', () => {
  const p = open(F);
  p.$('segP').querySelector('[data-p="5"]').click();
  // 주기 뒤 절반: 대형 50-10+20-40+30 = 50, 성장 10-30+20+10-10 = 0
  assert.deepEqual(table(p)[1].slice(0, 4), ['외국인', '+50', '0', '+50']);
  // 12/18에서 거꾸로 5거래일: 17, 16, 15, 14
  assert.equal(p.text('range'), '12/14–12/18 (5거래일)');
  p.$('segM').querySelector('[data-m="1"]').click();
  assert.match(p.text('cumCap'), /^가상성장 ·/);
});
test('경계: 매수와 매도의 차이가 순매수와 같고, 0에 가까운 평균에 부호를 붙이지 않는다', () => {
  const p = open(F, () => ({ investors: ['가'], omitted: '', dateNote: '', dates: ['2027-12-30', '2027-12-31', '2028-01-03', '2028-01-04', '2028-02-29'],
    markets: [{ name: '시장', buy: [[5, 5, 5, 5, 6]], sell: [[5, 5, 5, 5, 7]] }] }));
  // 순매수 -1, 5일 평균 -0.2 → 0 (−0이 아님). 순매수일 0
  assert.deepEqual(table(p)[0], ['가', '−1', '−1', '0/5일', '0']);
  assert.match(p.text('bs'), /매수26매도27순 −1/);
  assert.equal(p.text('range'), '12/30–2/29 (5거래일)');
  assert.equal(p.$('segP').children.length, 1); // 자료가 5일뿐이면 20일·60일 단추가 없다
});
test('경계: 없는 날짜와 빠진 값은 멈춘다', () => {
  assert.match(open(F, (d) => { d.dates[59] = '2026-02-30'; }).text('dataError'), /dates/);
  assert.match(open(F, (d) => { d.markets[1].sell[2].pop(); }).text('dataError'), /2번째 시장.*sell/);
});
test('이름에 태그를 넣어도 글자로만 보인다', () => {
  const p = open(F, (d) => { d.investors[0] = '<img src=x>'; d.markets[0].name = '<img src=x>'; });
  assert.equal(p.$('view').querySelectorAll('img').length, 0);
});
test('경계: 모든 거래가 0이어도 차트 좌표가 깨지지 않는다', () => {
  const p = open(F, (d) => { d.markets.forEach((m) => { m.sell = m.buy; }); });
  assert.equal(table(p)[1][3], '0');
  assert.doesNotMatch(p.$('view').innerHTML, /NaN|Infinity/);
});
