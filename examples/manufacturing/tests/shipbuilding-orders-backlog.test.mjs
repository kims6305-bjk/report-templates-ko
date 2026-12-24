import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('shipbuilding-orders-backlog');
const rows = (s) => s.$('yearRows').querySelectorAll('tr').map((r) => r.children.map((c) => c.textContent));

test('정상: 전체 잔고·수주·인도', () => {
  const s = open(F);
  // 2016 말 잔고 50+40+30+20+20 = 160
  // 수주(선종 합) 60+60+50+40+110+110+90+110+100 = 730, 인도 60+70+60+50+50+60+70+80+90 = 590
  // 160+730-590 = 300
  assert.equal(s.text('vBacklog'), '300만CGT');
  assert.equal(s.text('dBacklog'), '+3.4%전년 말 대비'); // 2024 말 = 300-100+90 = 290, 10/290 = 3.448%
  assert.equal(s.text('dOrder'), '−9.1%전년 대비'); // (100-110)/110
  assert.equal(s.text('dDeliv'), '+12.5%전년 대비'); // (90-80)/80
});
test('표에서 전년 잔고 + 수주 − 인도 = 연말 잔고', () => {
  const s = open(F), r = rows(s).reverse().map((c) => c.map((x) => Number(x.replace(/,/g, ''))));
  assert.equal(r.length, 10); // 9년 + 직전 연말
  for (let i = 1; i < r.length; i++) assert.equal(r[i - 1][3] + r[i][1] - r[i][2], r[i][3]);
});
test('경계: 전년 수주 0이면 비교 불가, 첫해는 —', () => {
  const s = open(F);
  s.$('hbars').querySelector('[data-t="3"]').click(); // 벌크선 2024=0, 2025=10
  assert.match(s.text('dOrder'), /^비교 불가/);
  assert.equal(rows(s).at(-2)[4], '—');
  assert.equal(s.text('lblBacklog'), '벌크선 수주잔고');
  s.click('reset'); assert.equal(s.text('lblBacklog'), '수주잔고');
});
test('경계: 비중 합이 100.0이 아니면 단수 차이를 적고, 수주 0이면 비중을 내지 않는다', () => {
  // 1/3씩이면 33.3×3 = 99.9
  const mk = (o) => () => ({ years: [2030, 2031], orgs: { orders: ['가', 'x'], backlog: ['나', 'y'] }, types: ['A', 'B', 'C'].map((name) => ({ name, start: 5, orders: [1, o], deliveries: [0, 0] })) });
  assert.match(open(F, mk(1)).text('shareNote'), /합계 3만CGT · 표시 비중의 합 99\.9%/);
  const z = open(F, mk(0));
  assert.match(z.text('shareNote'), /비중을 낼 수 없습니다/);
  assert.match(z.text('dOrder'), /^−100\.0%/);
});
test('경계: 잔고가 음수가 되면 오류로 알린다', () => {
  const s = open(F, (d) => { d.types[3].deliveries[0] = 31; }); // 벌크 20+10-31 = -1
  assert.match(s.text('dataErr'), /벌크선: 2017년 말 잔고가 음수입니다\(-1\)/);
});
test('DATA를 바꾸면 연도·기준 기간·표가 따라온다', () => {
  const s = open(F, () => ({ years: [2030, 2031], orgs: { orders: ['가', 'x'], backlog: ['나', 'y'] }, types: [{ name: '갑', start: 100, orders: [20, 30], deliveries: [10, 50] }] }));
  assert.equal(s.text('vBacklog'), '90만CGT'); // 100+20-10 = 110, 110+30-50 = 90
  assert.match(s.text('baseYear'), /2031/);
  assert.match(s.text('srcRows'), /2031년 12월 말/);
  assert.match(s.text('trendCap'), /2030~2031/);
  assert.deepEqual(rows(s).map((c) => c[0]), ['2031', '2030', '2029 말']);
});
