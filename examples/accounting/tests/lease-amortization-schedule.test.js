'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { open } = require('./mini-dom');

const SLUG = 'lease-amortization-schedule';
const O = { payment: 100000, months: 3, annualRate: 12, timing: 'end', start: '2027-01', idc: 0, prepaid: 0, incentive: 0 };
const pick = (rows, k) => Array.from(rows, (r) => r[k]);

test('정상: 3개월 · 월 1% · 후급', () => {
  // 1/1.01 = 0.990099, 1/1.0201 = 0.980296, 1/1.030301 = 0.970590 → 합 2.940985 → 294,099 (294,098.52)
  // 남은 2회 197,039.51 → 197,040, 남은 1회 99,009.90 → 99,010
  // 이자 = 100,000 − 원금감소: 2,941 / 1,970 / 990, 합 5,901 = 300,000 − 294,099
  const s = open(SLUG).win.leaseSchedule(O);
  assert.equal(s.L0, 294099);
  assert.deepEqual(pick(s.rows, 'end'), [197040, 99010, 0]);
  assert.deepEqual(pick(s.rows, 'interest'), [2941, 1970, 990]);
  assert.deepEqual(pick(s.rows, 'dep'), [98033, 98033, 98033]); // 294,099/3
  assert.equal(s.totalInterest, 5901);
});

test('정상: 선급은 첫 회 리스료가 할인되지 않음', () => {
  // 1 + 0.990099 + 0.980296 = 2.970395 → 297,040. 마지막 달 이자 0
  const s = open(SLUG).win.leaseSchedule({ ...O, timing: 'begin' });
  assert.equal(s.L0, 297040);
  assert.equal(s.rows[2].interest, 0);
  assert.equal(s.endBal, 0);
});

test('경계: 상한 600개월 · 50%에서도 잔액이 어긋나지 않음', () => {
  // 월 이자율 1/24. 599회차 말 = 1,000,000 ÷ (25/24) = 960,000, 마지막 이자 40,000
  // (원본은 반올림 오차가 증폭되어 599회차 잔액이 24,000,000이었다)
  const s = open(SLUG).win.leaseSchedule({ ...O, payment: 1000000, months: 600, annualRate: 50 });
  assert.equal(s.rows[598].end, 960000);
  assert.equal(s.rows[599].interest, 40000);
  assert.equal(s.endBal, 0);
});

test('경계: 할인율 0%와 연도 넘김', () => {
  const { leaseSchedule, yearly } = open(SLUG).win;
  const s = leaseSchedule({ ...O, payment: 50000, months: 4, annualRate: 0, start: '2027-11' });
  assert.equal(s.L0, 200000); assert.equal(s.totalInterest, 0);
  assert.deepEqual(Array.from(yearly(s), (y) => [y.y, y.pay]), [['2027', 100000], ['2028', 100000]]);
});

test('사용권자산 원가와 개시일 분개의 차변·대변 일치', () => {
  // 294,099 + 직접원가 5,000 + 선지급 1,000 − 인센티브 9,099 = 291,000
  const w = open(SLUG).win;
  const o = { ...O, idc: 5000, prepaid: 1000, incentive: 9099 };
  const s = w.leaseSchedule(o);
  assert.equal(s.rou, 291000);
  assert.equal(s.rows[2].rouBV, 0);
  const je = Array.from(w.openingJE(o, s));
  assert.equal(je.reduce((a, j) => a + j[1], 0), je.reduce((a, j) => a + j[3], 0));
});

test('잘못된 입력은 직전 값임을 알리고 CSV를 막음', () => {
  for (const [id, bad] of [['pay', ''], ['pay', '0'], ['pay', '-1'], ['n', '0'], ['n', '601'], ['n', '1.5'], ['rate', '50.01'], ['idc', ''], ['inc', '99999999'], ['start', '2027-13']]) {
    const p = open(SLUG);
    p.type(id, bad);
    assert.notEqual(p.text('e-' + id), '', `${id}=${bad}`);
    assert.match(p.text('msg'), /직전 값/);
    assert.ok(p.doc.body.classList.contains('stale'));
    assert.equal(p.$('csv').disabled, true);
    p.$('reset').fire('click');
    assert.equal(p.$('csv').disabled, false);
  }
});

test('선급이면 개시일에 낸 첫 회분은 최초 리스부채가 아님 (법령 대조)', () => {
  // 월 1% · 3회. 개시일 뒤 남은 2회 = 100,000 × (0.990099 + 0.980296) = 197,039.5 → 197,040
  // 사용권자산 = 197,040 + 개시일 지급 100,000 = 297,040. 연도 분개의 리스료는 300,000 − 100,000 = 200,000
  const p = open(SLUG);
  p.type('pay', '100000'); p.type('n', '3'); p.type('rate', '12'); p.type('timing', 'begin');
  assert.equal(p.text('hL0'), '197,040원');
  assert.match(p.text('hEq'), /297,040원 = 부채 197,040 \+ 개시일 지급 리스료 100,000/);
  assert.deepEqual(p.cells('je').slice(1), [['사용권자산', '297,040', '리스부채', '197,040'], ['', '', '현금(개시일 지급 리스료)', '100,000']]);
  p.type('jeY', '2027');
  assert.deepEqual(p.cells('je')[2], ['리스부채', '200,000', '현금', '200,000']);
  // 부채 검산: 197,040 + 이자 − 200,000 = 0 → 이자 2,960
  assert.equal(p.cells('je')[1][1], '2,960');
});

test('경계: 선급 1개월이면 최초 리스부채 0, 해를 넘겨도 첫 회분은 첫해에서만 뺌', () => {
  const { leaseSchedule, yearly, yearJE } = open(SLUG).win;
  assert.equal(leaseSchedule({ ...O, months: 1, timing: 'begin' }).liab, 0);
  // 12월 개시 3회: 2027년 분은 개시일 지급뿐이라 0, 2028년 2회 200,000
  const s = leaseSchedule({ ...O, start: '2027-12', timing: 'begin' });
  assert.deepEqual(Array.from(yearly(s), (y) => yearJE(y)[1][1]), [0, 200000]);
});
