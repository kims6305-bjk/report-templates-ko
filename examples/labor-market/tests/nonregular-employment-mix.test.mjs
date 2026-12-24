import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('nonregular-employment-mix');
const type = (p, id, v) => { p.$(id).value = v; p.$(id).dispatch('input'); };
const wage = (p, i) => p.$('wageBody').children[i].children.map((c) => c.textContent);

test('정상: 2025년 비중·구성·임금', () => {
  const p = open(F);
  // 60+20+50+20+15+10 = 175, 175 ÷ 500 = 35.0% / 2024: 170 ÷ 490 = 34.69 → 34.7, 차이 0.3
  assert.equal(p.text('heroVal'), '35.0%');
  assert.equal(p.text('heroSub'), '2025년 · 전년 34.7% 대비 ▲ 0.3%p');
  assert.equal(p.text('dReg'), '325만명');
  // ÷175: 34.286 11.429 28.571 11.429 8.571 5.714 → 내림 합 99.7, 나머지 3개를 큰 나머지(.86 .71 .71)에
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((i) => p.text('p' + i)), ['34.3%', '11.4%', '28.6%', '11.4%', '8.6%', '5.7%']);
  assert.equal(p.text('compPct'), '100.0%');
  // 시간제 105 ÷ 350 = 30.0%, 105 ÷ 102 = +2.94%
  assert.deepEqual(wage(p, 3), ['시간제', '105', '▲ 2.9%', '30.0%']);
  // 정규직 350 ÷ 340 = +2.94%
  assert.deepEqual(wage(p, 0), ['정규직', '350', '▲ 2.9%', '100.0%']);
});

test('경계: 비정규직이 임금근로자와 같으면 100%, 넘으면 받지 않는다', () => {
  const p = open(F);
  type(p, 'totalIn', '175');
  assert.equal(p.text('heroVal'), '100.0%');
  assert.equal(p.text('dReg'), '0만명');
  type(p, 'totalIn', '174');
  assert.match(p.text('errT'), /비정규직 합계\(175만명\)가 임금근로자\(174만명\)보다 많아집니다.*직전 정상 값 175만명/);
  assert.equal(p.text('heroVal'), '100.0%');
  type(p, 'c0', '61');
  assert.match(p.text('errC0'), /직전 정상 값 60만명/);
  type(p, 'totalIn', '350'); // 175 ÷ 350
  assert.equal(p.text('errT'), '');
  assert.equal(p.text('heroVal'), '50.0%');
});

test('경계: 잘못된 입력은 이유를 알리고 결과를 바꾸지 않는다', () => {
  const p = open(F);
  for (const [v, why] of [['', '빈칸'], ['1만2천', '숫자만'], ['2,300', '숫자만'], ['-5', '음수'], ['1e3', '숫자만'], ['9999999', '여섯 자리']]) {
    type(p, 'totalIn', v);
    assert.match(p.text('errT'), new RegExp(why), v);
    assert.match(p.text('errT'), /직전 정상 값 500만명/);
    assert.equal(p.text('heroVal'), '35.0%');
  }
  type(p, 'totalIn', '0');
  assert.match(p.text('errT'), /0보다 커야/);
  p.set('year', '0');
  assert.equal(p.text('errT'), '');
  // 2019: 142 ÷ 450 = 31.56
  assert.equal(p.text('heroVal'), '31.6%');
  assert.match(p.text('heroSub'), /전년 자료 없음/);
  assert.equal(wage(p, 0)[2], '—');
});

test('모두 0이면 구성비를 내지 않고, 처음 값으로 돌아간다', () => {
  const p = open(F);
  for (let i = 0; i < 6; i++) type(p, 'c' + i, '0');
  assert.equal(p.text('heroVal'), '0.0%');
  assert.equal(p.text('p0'), '—');
  assert.equal(p.text('compPct'), '—');
  assert.equal(p.text('edited'), '직접 수정한 연도: 2025년');
  p.click('reset');
  assert.equal(p.text('heroVal'), '35.0%');
  assert.equal(p.$('c0').value, '60');
});

test('DATA를 바꾸면 표·요약·추이 문구가 따라온다', () => {
  const p = open(F, { data: () => ({ basis: '분기', types: ['<b>갑', '을'], rows: [[2030, 100, [10, 30], 200, [100, 50]], [2031, 100, [10, 10], 200, [50, 100]]] }) });
  assert.equal(p.text('heroSub'), '2031년 · 전년 40.0% 대비 ▼ 20.0%p');
  assert.match(p.text('trendNote'), /2030년 대비 ▼ 20\.0%p/);
  assert.deepEqual(wage(p, 2), ['을', '100', '▲ 100.0%', '50.0%']);
  assert.equal(p.$('compBody').querySelectorAll('b').length, 0);
  const q = open(F, { data: (d) => { d.rows[3][1] = 100; } });
  assert.match(q.text('dataErr'), /2022년: 비정규직 합계가 임금근로자보다 많습니다/);
});
