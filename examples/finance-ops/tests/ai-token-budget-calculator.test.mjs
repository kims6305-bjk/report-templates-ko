import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers/page.mjs';

const open = () => { const p = load('ai-token-budget-calculator'); p.type('start', '2027-01-01'); return p; };
const price = (p, k, i) => p.q(`#tbody input[data-k="${k}"][data-i="${i}"]`);

test('정상: 모델 3개의 건당·월 비용과 최저가', () => {
  const p = open();
  // 건당(입력 2,000 + 출력 600): A 6+9 = 15원, B 2+12 = 14원, C 10+3 = 13원
  assert.deepEqual([0, 1, 2].map(i => p.text('per' + i)), ['15원', '14원', '13원']);
  // ×5,000건×30일: 2,250,000 / 2,100,000 / 1,950,000
  assert.deepEqual([0, 1, 2].map(i => p.text('mon' + i)), ['2,250,000원', '2,100,000원', '1,950,000원']);
  assert.equal(p.text('heroK'), '월 비용 · 최저가 모델 C');
  assert.equal(p.text('heroBud'), '예산보다 950,000원 초과');
  // C: 1,000,000÷65,000 = 15.38 → 15일을 채우고 16일째(1/16)에 바닥난다
  assert.equal(p.text('heroDate'), '2027-01-16');
  assert.match(p.text('heroDays'), /^15일 사용/);
});

test('정상: 예산 안의 호출 수와 출력 토큰 상한', () => {
  const p = open(), rows = p.qa('#fitBody tr').map(r => r.textContent);
  // C: 1,000,000÷(13×30) = 2,564.1 → 2,564건, 5,000건보다 2,436건 많다. 입력만 10원×150,000건 = 150만원 > 예산
  assert.equal(rows[2], '모델 C2,564건2,436건 줄여야 함입력 비용만으로 초과');
  // B: 건당 예산 6.667원 − 입력 2원 = 4.667원 ÷ 토큰당 0.02원 = 233.3 → 233토큰
  assert.match(rows[1], /233토큰$/);
});

test('경계: 예산이 딱 떨어지면 마지막으로 쓴 날이 소진일', () => {
  const p = open();
  p.type('budget', '650000'); // 65,000원 × 10일 → 1/1~1/10
  assert.equal(p.text('heroDate'), '2027-01-10');
  p.type('budget', '1950000'); // 한 달 비용과 같음
  assert.equal(p.text('heroBud'), '예산과 같음');
  assert.match(p.text('heroDays'), /^30일 사용 · 예산 내/);
  p.type('budget', '1'); // 첫날에 바닥
  assert.equal(p.text('heroDate'), '2027-01-01');
});

test('경계: 호출 0건과 예산 빈칸', () => {
  const p = open();
  p.type('calls', '0');
  assert.equal(p.text('mon0'), '0원');
  assert.equal(p.text('dt0'), '소진 없음');
  const q = open();
  q.type('budget', '');
  assert.equal(q.text('mon2'), '1,950,000원');
  assert.equal(q.text('dt2'), '예산 미입력');
});

test('경계: 틀린 입력은 0이나 상한으로 바꿔 계산하지 않는다', () => {
  for (const [id, v] of [['inTok', ''], ['inTok', '-1'], ['outTok', 'abc'], ['calls', '100000001'], ['budget', '-5'], ['start', ''], ['start', '1999-12-31']]) {
    const p = open();
    p.type(id, v);
    assert.equal(p.text('heroMonth'), '—', id + ' ' + v);
    assert.equal(p.text('mon0'), '—');
    assert.equal(p.text('fitBody'), '');
    assert.ok(p.text('e-' + id) && p.$('csv').disabled);
    assert.equal(p.$(id).getAttribute('aria-invalid'), 'true');
  }
});

test('경계: 단가를 지우면 멈추고, 다시 넣으면 계산한다', () => {
  const p = open();
  p.type(price(p, 'inP', 0), '');
  assert.match(p.text('e-price'), /모델 A 입력 단가: 비어 있습니다/);
  assert.equal(p.text('heroMonth'), '—');
  p.type(price(p, 'inP', 0), '0'); // 0원 단가는 유효: A = 9원 × 150,000건
  assert.equal(p.text('mon0'), '1,350,000원');
  assert.equal(p.text('heroK'), '월 비용 · 최저가 모델 A');
  p.click('csv');
  assert.match(p.files[0], /모델 A,0,15000,9,45000,1350000,/);
});
