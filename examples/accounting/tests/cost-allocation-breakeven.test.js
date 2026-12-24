'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { open } = require('./mini-dom');

const SLUG = 'cost-allocation-breakeven';

test('정상: 기계시간 기준 배부·원가·손익분기', () => {
  // 기준량 12,000×0.2 = 2,400 · 4,000×1.5 = 6,000 · 20,000×0.05 = 1,000 → 9,400시간
  // 간접비 48,000,000 배부: 12,255,319.15 / 30,638,297.87 / 5,106,382.98 → 내림 후 남는 2원을 C(.98), B(.87)에
  // 기타 고정비 36,000,000: 9,191,489.36 / 22,978,723.40 / 3,829,787.23 → 남는 1원을 B(.40)에
  // B 고정비 30,638,298 + 22,978,724 = 53,617,022, 공헌이익 29,000−9,500−6,400 = 13,100 → 4,092.9 → 4,093개
  // B 단위원가 15,900 + 30,638,298/4,000 = 23,559.57 → 23,560
  const p = open(SLUG);
  const r = p.cells('main-body');
  assert.deepEqual(r.map((x) => x[2]), ['12,255,319', '30,638,298', '5,106,383']);
  assert.deepEqual([r[1][4], r[1][5], r[1][6], r[1][7]], ['23,560', '13,100', '53,617,022', '4,093개']);
  assert.equal(p.text('[data-k="sum-alloc"]'), '48,000,000');
  assert.equal(p.text('[data-k="sum-fix"]'), '84,000,000');
});

test('정상: 전체 손익분기', () => {
  // 공헌이익 합 5,500×12,000 + 13,100×4,000 + 2,200×20,000 = 66,000,000 + 52,400,000 + 44,000,000 = 162,400,000
  // 84,000,000 × 36,000 ÷ 162,400,000 = 18,620.7 → 18,621개
  assert.equal(open(SLUG).text('[data-k="stat-bep"]'), '18,621개');
});

test('경계: 생산량 0인 제품은 배부에서 빠지고 합계는 유지', () => {
  // 2,400 + 6,000 = 8,400 → A 48,000,000×2/7 = 13,714,285.71, B 34,285,714.29 → 남는 1원은 A
  const p = open(SLUG);
  p.type('c-qty', '0');
  assert.deepEqual(p.cells('main-body').map((x) => x[2]), ['13,714,286', '34,285,714', '0']);
  assert.equal(p.cells('main-body')[2][4], '—');
});

test('경계: 공헌이익 0이면 손익분기 달성 불가', () => {
  const p = open(SLUG);
  p.type('a-price', '6000'); // 변동비 4,200 + 1,800
  assert.equal(p.cells('main-body')[0][7], '달성 불가');
});

test('경계: 매출액이 모두 0이면 원인을 매출액이라고 알림', () => {
  const p = open(SLUG);
  ['a', 'b', 'c'].forEach((x) => p.type(`${x}-price`, '0'));
  p.pick('[name="fxb"][value="sales"]');
  assert.match(p.text('notes'), /매출액 합계가 0이라/);
  assert.doesNotMatch(p.text('notes'), /기계시간 합계가 0/);
  p.type('fx', '0'); // 나눌 고정비가 없으면 간접비 배부는 할 수 있다
  assert.equal(p.text('[data-k="sum-alloc"]'), '48,000,000');
});

test('빈칸·음수·글자는 결과를 비우고 CSV를 만들지 않음', () => {
  for (const bad of ['', '-1', 'abc', '1.5', '<img src=x>']) {
    const p = open(SLUG);
    p.type('b-price', bad);
    assert.equal(p.text('[data-k="hero-num"]'), '—', bad);
    assert.notEqual(p.text('b-price-err'), '');
    assert.equal(p.win.__cost.csvText(), null);
    assert.equal(p.doc.querySelector('img'), null);
  }
});

test('CSV 기계시간은 시간 단위 그대로', () => {
  const csv = open(SLUG).win.__cost.csvText();
  assert.match(csv, /배부 기준량\(시간\)/);
  assert.match(csv, /A 표준 브래킷,2400,12255319,/);
});
