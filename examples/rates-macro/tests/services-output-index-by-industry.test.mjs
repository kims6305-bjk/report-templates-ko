import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('services-output-index-by-industry');
/* 두 업종, 13개월. A(가중치 3) 100 → 110, B(가중치 1) 200 → 190, 가운데 달은 처음 값 그대로 */
const small = (d) => {
  d.months = d.months.slice(-13);
  d.industries = [{ name: 'A업', weight: 3, index: [...Array(12).fill(100), 110] }, { name: 'B업', weight: 1, index: [...Array(12).fill(200), 190] }];
};
const row = (p, i) => p.document.querySelectorAll('#tb tr')[i].textContent;

test('정상: 처음 데이터의 전체 지수와 증감률', () => {
  const p = open(F);
  // 업종 지수×가중치의 합 334,428.9 ÷ 1,000 = 334.4289 → 334.4
  assert.equal(p.text('kpiVal'), '334.4');
  // 도매·소매 315.3 ÷ 311.9 = 1.01090 → +1.1%
  assert.match(p.text('selInfo'), /315\.3 · 전년동월비 \+1\.1%/);
});
test('DATA를 바꾸면 요약·표·막대가 모두 따라온다', () => {
  const p = open(F, { change: small });
  // (110×3+190)÷4 = 130.0, 1년 전 (300+200)÷4 = 125.0, 130÷125 = +4.0%
  assert.equal(p.text('kpiVal'), '130.0');
  assert.equal(p.text('kpiYoy'), '+4.0%');
  assert.equal(p.text('kpiUp'), '1 / 2');
  assert.match(p.text('selInfo'), /전체 대비 \+6\.0%p · 1위/); // 10.0 − 4.0
  assert.match(row(p, 0), /^1A업110\.0\+10\.0%/);
  assert.match(row(p, 1), /^2B업190\.0−5\.0%/); // 190÷200
  assert.match(p.text('barSvg'), /A업\+10\.0%B업−5\.0%/);
  assert.match(p.text('foot'), /가중치 합 4 /);
});
test('경계: 잘못된 입력은 이유를 알리고 직전 값을 쓴다', () => {
  const p = open(F, { change: small });
  for (const bad of ['', '가', '1만2천', '12,3', '150%', '-5', '0', '3.14', '1e3']) {
    p.set('editVal', bad);
    assert.match(p.text('editErr'), /직전 값 110\.0로 계산 중/, bad);
    assert.equal(p.$('editVal').getAttribute('aria-invalid'), 'true');
    assert.equal(p.text('kpiVal'), '130.0');
  }
  p.set('editVal', '1,150.0'); // (1150×3+190)÷4 = 910.0
  assert.equal(p.text('editErr'), '');
  assert.equal(p.text('kpiVal'), '910.0');
  p.click('reset');
  assert.equal(p.text('kpiVal'), '130.0');
});
test('경계: 증감률이 같으면 같은 순위', () => {
  const p = open(F, { change: (d) => { small(d); d.industries[1].index[12] = 220; } }); // 220÷200도 +10.0%
  assert.match(row(p, 0), /^1A업/); assert.match(row(p, 1), /^1B업/);
  assert.match(p.text('selInfo'), /공동 1위/);
});
test('경계: 빠진 달이 있으면 그리지 않고 이유를 보인다 / 업종 이름은 글자로만', () => {
  const p = open(F, { change: (d) => { small(d); d.months[5] = '2020-01'; } });
  assert.equal(p.$('bad').hidden, false); assert.match(p.text('bad'), /2020-01/); assert.equal(p.$('main').hidden, true);
  const q = open(F, { change: (d) => { small(d); d.industries[0].name = '<img src=x onerror=1>'; } });
  assert.equal(q.document.querySelectorAll('img').length, 0);
  assert.match(q.text('selInfo'), /<img src=x/);
});
