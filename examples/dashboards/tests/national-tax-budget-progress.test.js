'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { load, cells } = require('./harness');
const S = 'national-tax-budget-progress';

test('정상: 합계·비중·증감', () => {
  const p = load(S);
  // 98.4+72.6+70.2+12.0+11.8+7.6+6.0+4.2+9.6 = 292.4 / 전년 91.2+79.8+66.5+11.4+10.9+7.4+6.3+5.1+9.1 = 287.7
  // 292.4/287.7 − 1 = 1.63%
  assert.equal(p.text('kTotal'), '292.4조원'); assert.match(p.text('kTotalChg'), /▲ 1\.6%.*287\.7조원.*\+4\.7조원/);
  const foot = cells(p.$('tf').innerHTML)[0];
  assert.deepEqual(foot, ['합계', '292.4', '100.0%', '287.7', '▲ 1.6%']);
  // 소득세 98.4/292.4 = 33.65%, 98.4/91.2 = +7.89%
  assert.deepEqual(cells(p.$('tb').innerHTML)[0], ['소득세', '98.4', '33.7%', '91.2', '▲ 7.9%']);
});
test('표 세로 합: 9개 세목의 금액·전년 합이 합계 줄과 같다', () => {
  const p = load(S), b = cells(p.$('tb').innerHTML), sum = c => b.reduce((s, r) => s + Math.round(Number(r[c]) * 10), 0);
  assert.equal(b.length, 9); assert.equal(sum(1), 2924); assert.equal(sum(3), 2877);
});
test('정상: 진도율', () => {
  const p = load(S);
  // 292.4/360 = 81.22%, 10/12 = 83.33%, (360−292.4)/2 = 33.8, 292.4/10 = 29.24
  assert.equal(p.text('paceRate'), '81.2%');
  assert.match(p.text('paceMsg'), /83\.3%.*67\.6조원.*33\.8조원.*29\.2조원/);
});
test('경계: 예산과 같음·초과', () => {
  const p = load(S);
  p.type('budget', '292.4'); assert.equal(p.text('paceRate'), '100.0%'); assert.match(p.text('paceMsg'), /예산과 같습니다/);
  p.type('budget', '280'); // 292.4/280 = 104.43%, 초과 12.4
  assert.equal(p.text('paceRate'), '104.4%'); assert.match(p.text('paceMsg'), /12\.4조원 더 걷혔습니다/);
});
test('경계: 빈칸·0·음수·쉼표 오류·상한 초과는 계산하지 않는다', () => {
  for (const v of ['', '0', '-5', '36,0', 'abc', '10,000']) {
    const p = load(S); p.type('budget', v);
    assert.equal(p.text('paceRate'), '—', v); assert.equal(p.$('budget').getAttribute('aria-invalid'), 'true');
  }
  const p = load(S); p.type('budget', '9,999'); // 292.4/9999 = 2.92%
  assert.equal(p.text('paceRate'), '2.9%');
});
test('경계: 전년 0이면 증감률 없음, 첫 달은 누계가 곧 한 달', () => {
  const { Model, DATA } = load(S).ctx;
  assert.equal(Model.yoy(5, 0), null);
  const m = Model.month(DATA, 0); assert.equal(m.one, 31.2); assert.equal(m.diff, 0.6); // 31.2 − 30.6
  // 3월만 86.9 < 88.4
  assert.equal(JSON.stringify(Model.behind(DATA)), '[2]');
});
