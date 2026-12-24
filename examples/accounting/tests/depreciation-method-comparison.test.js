'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { open } = require('./mini-dom');

const SLUG = 'depreciation-method-comparison';
const A = { cost: 1000, residual: 100, life: 3, acq: '2026-01', fyEnd: 12 };
// 다른 vm의 배열이라 값만 옮겨 비교한다
const dep = (p, m, o) => Array.from(p.win.schedule(m, o), (r) => r.dep);

test('정상: 1,000원 · 잔존 100원 · 3년, 세 방법', () => {
  const p = open(SLUG);
  assert.deepEqual(dep(p, 'sl', A), [300, 300, 300]);        // 900/3
  assert.deepEqual(dep(p, 'syd', A), [450, 300, 150]);       // 900 × 3/6, 2/6, 1/6
  // 상각률 1−0.1^(1/3) = 0.535841. 누계 535.84 → 784.56 → 900, 반올림 536 / 785 / 900의 차이
  assert.deepEqual(dep(p, 'db', A), [536, 249, 115]);
});

test('정상: 화면 샘플(4월 취득, 첫해 9개월)', () => {
  // 상각률 1−0.1^0.2 = 0.3690427 → 10,000,000×0.3690427×9/12 = 2,767,820. 정액 9,000,000/5×9/12 = 1,350,000
  // 연수합계 9,000,000×5/15×9/12 = 2,250,000
  const p = open(SLUG);
  assert.equal(p.text('heroNum'), '2,767,820원');
  assert.deepEqual(p.cells('cmp').slice(1).map((r) => r[2]), ['1,350,000', '2,767,820', '2,250,000']);
  assert.match(p.text('stPill'), /PASS/);
});

test('경계: 적은 금액을 50년 상각해도 음수 상각이나 음수 장부금액이 없음', () => {
  // 30원/50년 = 매년 0.6원. 누계 반올림의 차이라 매년 0 또는 1원, 합계 30원
  const rows = Array.from(open(SLUG).win.schedule('sl', { cost: 30, residual: 0, life: 50, acq: '2026-01', fyEnd: 12 }));
  assert.ok(rows.every((r) => (r.dep === 0 || r.dep === 1) && r.bv >= 0));
  assert.equal(rows.reduce((a, r) => a + r.dep, 0), 30);
});

test('경계: 잔존가치 = 취득원가면 상각 0', () => {
  assert.deepEqual(dep(open(SLUG), 'sl', { ...A, residual: 1000 }), [0, 0, 0]);
});

test('경계: 잔존가치가 정확히 5%면 추가 상각 없음, 1원 적으면 5% 기준', () => {
  const { dbTopUp } = open(SLUG).win;
  assert.equal(dbTopUp(1000, 50, true), 0);
  assert.equal(dbTopUp(1000, 49, true), 1); // 50 − 49
});

test('경계: 결산월에 취득하면 첫해 1개월, 다음 달이면 12개월', () => {
  const { schedule } = open(SLUG).win;
  assert.equal(schedule('sl', { ...A, acq: '2026-12' })[0].months, 1);
  const r = schedule('sl', { ...A, acq: '2026-04', fyEnd: 3 });
  assert.equal(r[0].months, 12); assert.equal(r[0].fy, 2027); assert.equal(r.length, 3);
});

test('빈칸·음수·소수는 바꿔 읽지 않고 결과를 비움', () => {
  for (const [id, bad] of [['cost', ''], ['cost', '-100'], ['cost', '1000.5'], ['cost', '0'], ['res', ''], ['res', '-1'], ['res', '10000001'], ['life', '0'], ['life', '2.5'], ['asof', '']]) {
    const p = open(SLUG);
    p.type(id, bad);
    assert.equal(p.$(id).value.replace(/,/g, ''), bad);
    assert.equal(p.text('heroNum'), '입력 확인 필요', `${id}=${bad}`);
    assert.equal(p.text('sched'), '');
    assert.equal(p.$('csv').disabled, true);
  }
});

test('경계: 연중 취득이면 5% 잔액은 마지막 회계연도에 모두 더함 (법령 대조)', () => {
  // 1,000원 · 잔존 0 · 1년 · 7월 취득(첫해 6개월). 상각률 1−0.05 = 0.95 → 950
  // 첫해 950×6/12 = 475, 둘째 해 475 + 5% 잔액 50 = 525 (이전에는 1,000을 반씩 나눠 500/500)
  const p = open(SLUG);
  assert.deepEqual(dep(p, 'db', { ...A, residual: 0, life: 1, acq: '2026-07' }), [475, 525]);
  // 정액법에는 5%가 적용되지 않는다: 1,000/2
  assert.deepEqual(dep(p, 'sl', { ...A, residual: 0, life: 1, acq: '2026-07' }), [500, 500]);
});

test('마지막 해 안내문의 5% 잔액이 그해 상각비 안에 들어감 (법령 대조)', () => {
  // 10,000,000 · 잔존 0 · 5년 · 4월 취득. 0.05^0.2 = 0.5492803, 4년 뒤 잔액 = 500,000/0.5492803 = 910,282
  // 5년째 상각 910,282 − 500,000 = 410,282 → 마지막 회계연도 3개월분 102,570 + 500,000 = 602,570 (±1 반올림)
  const p = open(SLUG);
  p.type('res', '0');
  const m = p.text('schedNote').match(/상각비 ([\d,]+)원에는.*5% 잔액 ([\d,]+)원/);
  const [d, top] = m.slice(1).map((x) => +x.replace(/,/g, ''));
  assert.equal(top, 500000);
  assert.ok(Math.abs(d - 602570) <= 1, String(d));
});
