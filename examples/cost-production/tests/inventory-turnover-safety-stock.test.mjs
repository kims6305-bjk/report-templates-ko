import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('inventory-turnover-safety-stock'));
const row = (p, i = 0) => p.document.querySelectorAll('#rows tr')[i];
const put = (p, o, i = 0) => Object.entries(o).forEach(([k, v]) => { const e = row(p, i).querySelector(`[data-k="${k}"]`); e.value = v; e.dispatch('input'); e.dispatch('change'); });
const out = (p, k, i = 0) => row(p, i).querySelector(`[data-o="${k}"]`).textContent;
const st = (p, i = 0) => row(p, i).querySelector('.st').textContent;

test('정상: 샘플 안전재고, 재주문점, 회전일수', () => {
  const p = page();
  // 상자: 1.645×√(7×30² + 120²×1²)=1.645×√20,700=236.7 → 237. 120×7+237=1,077. 현재고 900 → 177 부족
  assert.deepEqual([out(p, 'ss'), out(p, 'rop'), st(p)], ['237', '1,077', '재주문']);
  assert.match(p.text('now'), /177개 부족/);
  assert.equal(p.text('cntN'), '2'); // 상자, 베어링(45×21+240=1,185 > 210+300)
  assert.equal(out(p, 'days', 3), '66.7'); // 365×3,600/19,710
  assert.equal(st(p, 3), '과잉');
});
test('이전 지적: 하루 0.004개는 0으로 바뀌지 않는다', () => {
  const p = page();
  put(p, { d: '0.004', lt: '250', sd: '0', sl: '0', cur: '0' });
  assert.deepEqual([out(p, 'rop'), st(p)], ['1', '재주문']); // 0.004×250=1
});
test('이전 지적: 미입고분은 남은 일수에 넣지 않고 추정이라고 적는다', () => {
  const p = page();
  put(p, { cur: '0', po: '50', eta: '15', d: '10', lt: '10', sd: '0', sl: '0' });
  // 현재고 0, 오늘 발주분은 10일 뒤 → 10일 비어 있음
  assert.match(p.text('now'), /평균 수요로 추정하면 0\.0일분.*10\.0일 동안 재고가 빌 수 있습니다/);
});
test('이전 지적: 매출원가 0, 과잉 기준 빈칸, 기준과 같은 회전일수', () => {
  const p = page();
  put(p, { cogs: '0' });
  assert.equal(out(p, 'turn'), '0.0');
  p.set('over', '');
  assert.equal(st(p, 3), '과잉 미판정');
  // 366×100.40 = 20×1,837.32 = 36,746.4 → 정확히 20일이라 과잉이 아니다
  p.set('period', '366'); p.set('over', '20');
  put(p, { cogs: '1837.32', avg: '100.40', cur: '1200' });
  assert.deepEqual([out(p, 'days'), st(p)], ['20.0', '적정']);
});
test('이전 지적: 줄일 금액 0천원, 부족 0개, -0 표시가 없다', () => {
  const p = page();
  put(p, { cogs: '1000', avg: '164.5', cur: '1200' });
  // 164.5 - 1,000×60/365(=164.38) = 0.116 → 올려서 1천원
  assert.match(p.text('warn'), /평균재고를 1천원 줄이면/);
  put(p, { d: '10', lt: '10', sd: '0', sl: '0', cur: '99.99' });
  assert.match(p.text('now'), /0\.01개 부족/);
  put(p, { d: '0', lt: '7', cur: '0' });
  assert.deepEqual([out(p, 'ss'), out(p, 'rop')], ['0', '0']);
});
test('이전 지적: 카드의 식과 값이 맞고, 0.1일 부족은 단정하지 않는다', () => {
  const p = page();
  put(p, { cogs: '2540', avg: '1000' });
  // 365×1,000/2,540 = 143.7
  assert.match(p.text('fields'), /143\.7일365일 × 1,000 ÷ 2,540/);
  put(p, { d: '10', sd: '2', lt: '2', sl: '0', cur: '19' });
  // 19/10=1.9일분, 리드타임 2일
  assert.match(p.text('now'), /1\.9일분.*0\.1일 동안 재고가 빌 수 있습니다/);
});
test('경계: 허용 최댓값에서도 안전재고 1개가 사라지지 않는다', () => {
  const p = page();
  put(p, { d: '1000000000', lt: '3650', sd: '0.01', sl: '0' });
  // 1.645×√(3,650×0.0001)=0.99 → 1. 10억×3,650+1
  assert.deepEqual([out(p, 'ss'), out(p, 'rop')], ['1', '3,650,000,000,001']);
  put(p, { d: '1000000001' });
  assert.equal(out(p, 'rop'), '–');
});
test('경계: 잘못된 입력은 판정하지 않고 이유를 적는다', () => {
  for (const v of ['1만2천', '-5', '', '1 2']) {
    const p = page();
    put(p, { d: v });
    assert.equal(st(p), '입력 확인');
    assert.equal(out(p, 'rop'), '–');
    assert.match(p.text('err'), /골판지 상자 5호: 일평균 수요/);
  }
  const p = page();
  p.set('period', '0.5');
  assert.equal(out(p, 'days'), '–');
});
test('경계: CSV에서 = 로 시작하는 이름은 글자로 나간다', () => {
  const p = page();
  put(p, { name: '=SUM(A1)' });
  p.click('csv');
  assert.match(p.blobs[0], /"'=SUM\(A1\)"/);
});
