import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated, textBoxes } from './dom.mjs';
const F = curated('household-debt-loan-rates');
test('정상: 실린 자료의 증감과 설명', () => {
  const p = open(F);
  // 560-552=8.0, 8/552=1.449% / 3.25-3.20=5bp / 1.20-1.10=0.10%p / 8.15-3.25=4.90%p=490bp / 3.25-3.00=25bp
  assert.equal(p.text('k-credit-chg'), '전분기 대비 ▲ 8.0조원 (+1.45%) · 전분기 552.0조원');
  assert.match(p.text('k-mort-chg'), /▲ 5bp · 전월 3\.20%/);
  assert.match(p.text('k-dlq-chg'), /▲ 0\.10%p/);
  assert.match(p.text('rate-dek'), /2025년 7월 2\.70%가 가장 낮고 .*첫 달보다 25bp 높습니다.*490bp 높습니다/);
  // 2024년 3분기부터 9개 → 2026년 3분기
  assert.equal(p.text('k-credit-asof'), '2026년 3분기');
});
const D = () => ({ issued: '2028-03-01', credit: { start: '2025-Q4', values: [200, 150] }, rates: { start: '2027-12', mort: [5, 4.9], cred: [5, 4.6] }, dlq: { start: '2027-12', values: [2, 1.5] } });
test('DATA 교체: 내려가는 자료면 문구 방향도 바뀐다 (연도 넘김)', () => {
  const p = open(F, D());
  // 150-200=-50, -50/200=-25%. 4.90-5.00=-10bp. 신용 4.60-4.90=-30bp
  assert.match(p.text('k-credit-chg'), /▼ 50\.0조원 \(−25\.00%\)/);
  assert.equal(p.text('k-credit-asof'), '2026년 1분기');
  assert.match(p.text('rate-dek'), /첫 달보다 10bp 낮습니다\. 신용대출 금리는 주담대보다 30bp 낮습니다/);
  assert.match(p.text('dlq-dek'), /2028년 1월 말 1\.50%로 이 기간에서 가장 낮습니다/);
  assert.match(p.text('rate-table'), /2028년 1월4\.904\.60/);
});
test('경계: 전분기 잔액 0이면 증감률을 내지 않는다', () => {
  const d = D(); d.credit.values = [0, 10];
  assert.match(open(F, d).text('k-credit-chg'), /▲ 10\.0조원 \(증감률 계산 불가\)/);
});
test('경계: 변동 없음, 빠진 값', () => {
  const d = D(); d.rates.mort = [5, 5]; d.dlq.values = [1, 1];
  const p = open(F, d);
  assert.match(p.text('rate-dek'), /기간 내내 5\.00%입니다.*첫 달과 같습니다/);
  assert.match(p.text('dlq-dek'), /변동이 없습니다/);
  const e = D(); e.dlq.values = [1, null];
  const q = open(F, e);
  assert.match(q.text('dataErr'), /연체율/); assert.equal(q.text('k-credit'), '');
});
test('좌표: 금리 차트의 단위 "연 %"와 맨 위 눈금이 겹치지 않는다', () => {
  // 단위 글자: 밑줄 y=10, 12px → 아래 끝 10+2.4=12.4. 맨 위 눈금 10.0: 선 y=32, 글자 y=36 → 위 끝 36-9.6=26.4. 간격 14px
  for (const width of [342, 1124]) {
    const b = textBoxes(open(F, undefined, { width }).document.querySelector('#rate-chart svg')), u = b.find((x) => x.t === '연 %'), t = b.find((x) => x.t === '10.0');
    assert.equal(u.bot.toFixed(1), '12.4'); assert.equal(t.top.toFixed(1), '26.4');
  }
});
test('법령 대조: 연체 기준의 적용 범위를 적는다', () => {
  assert.match(open(F).document.querySelector('.foot').textContent, /국내은행 원화대출.*다른 업권이나 기관의 연체율에는 그대로 적용하지/);
});
