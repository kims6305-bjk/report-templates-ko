import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const file = curated('welfare-points-expiry-planner');
const data = (d) => open(file, (h) => h.replace(/const DATA = \{[\s\S]*?\n\};/, () => 'const DATA = ' + JSON.stringify(d) + ';'));
const plan = Array(12).fill(100000);
const num = (s) => Number(s.replace(/[^0-9]/g, ''));

test('정상: DATA를 직원 1명으로 바꿔 손계산과 맞춘다', () => {
  // seed 0의 첫 난수 1,013,904,223 ÷ 4,294,967,296 = 0.236068, 성향 0.45 + 1.1×0.236068 = 0.709675
  // 월 100,000 × 0.709675 = 70,967P, 12개월 851,604P. 1,200,000 − 851,604 = 348,396P
  const p = data({ grant: 1200000, baseMonth: 10, plan, depts: [{ name: '가팀', n: 1, mean: 1, seed: 0 }] });
  assert.equal(p.text('expire'), '348,396P');
  assert.equal(p.text('rateYear'), '71.0%'); // 851,604 ÷ 1,200,000 = 70.97%
  // 10월 말 잔액 1,200,000 − 709,670 = 490,330 → 두 달로 나눠 245,165P
  assert.match(p.text('advice'), /1명이 남은 2개월.*평균은 월 245,165P/);
});
test('DATA를 바꾸면 요약·표·그래프·문구가 따라 바뀐다', () => {
  // 성향 0은 전혀 안 쓰고, 성향 100은 첫 달에 다 쓴다. 10만P × 2명 = 200,000P 소멸, 사용률 1/3
  const p = data({ grant: 100000, baseMonth: 12, plan, depts: [{ name: '<b>안쓰는팀', n: 2, mean: 0, seed: 1 }, { name: '다쓰는팀', n: 1, mean: 100, seed: 1 }] });
  assert.equal(p.text('expire'), '200,000P');
  assert.equal(p.text('rateYear'), '33.3%');
  assert.equal(p.text('rateBaseLbl'), '12월 말 누적 사용률');
  assert.match(p.text('advice'), /12월이라 남은 달이 없습니다/);
  assert.match(p.text('deptRows'), /<b>안쓰는팀2명0\.0%200,000P2명/);
  assert.match(p.text('chart'), /0\.2백만P/);
  assert.match(p.text('headcount'), /전체 3명/);
  const q = data({ grant: 100000, baseMonth: 6, plan, depts: [{ name: '다쓰는팀', n: 4, mean: 100, seed: 1 }] });
  assert.equal(q.text('advice'), '현재 계획대로면 소멸되는 포인트가 없습니다.');
});
test('부서 합계와 전체가 같다', () => {
  const p = open(file);
  const rows = p.$('deptRows').children.map((r) => r.children.map((c) => c.textContent));
  assert.equal(rows.length, 4);
  assert.equal(rows.reduce((a, r) => a + num(r[3]), 0), num(p.text('expire')));
  assert.equal(rows.reduce((a, r) => a + num(r[4]), 0), num(p.text('atRisk')));
  assert.equal(rows.reduce((a, r) => a + num(r[1]), 0), 120); // 46+32+28+14
});
test('경계: 잘못된 입력은 0으로 바꾸지 않는다', () => {
  for (const v of ['', '-1', '0', '1만2천', '3,5', '10,000,001']) {
    const p = open(file); p.set('grant', v);
    assert.equal(p.text('expire'), '—', v); assert.notEqual(p.text('e-grant'), '');
  }
  const p = open(file); const before = p.text('expire');
  p.set('plan12', 'abc');
  assert.equal(p.text('expire'), '—'); assert.match(p.text('e-plan12'), /정수로/);
  p.set('plan12', '150,000');
  assert.equal(p.text('expire'), before);
});
