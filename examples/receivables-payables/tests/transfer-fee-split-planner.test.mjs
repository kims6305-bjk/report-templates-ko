import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('transfer-fee-split-planner'));
const plan = (p) => p.$('plan').querySelectorAll('tr').map((r) => r.querySelectorAll('td').map((c) => c.textContent));

test('정상: 샘플의 분할과 수수료', () => {
  const p = page();
  // 307,000,000 = 5천만×6 + 7,000,000 → 7건. 6×1,000 + 500(1천만 이하) = 6,500
  assert.equal(p.text('count'), '7건');
  assert.equal(p.text('fee'), '6,500원');
  assert.equal(p.text('days'), '2일'); // 하루 2억 → 4건 + 3건
  // 균등은 7건 모두 4천만 원대라 7×1,000=7,000 → 500원 적다
  assert.match(p.text('verdict'), /7,000원보다 500원 적습니다/);
  assert.equal(plan(p).length, 7);
  assert.equal(plan(p)[6][2], '7,000,000');
});

test('경계: 균등 분할의 1원 단수와 합계', () => {
  const p = page();
  p.set('total', '100,000,000'); p.set('limit', '60,000,000'); p.set('daily', '40,000,000'); p.click('mEven');
  // 1일 한도 4천만 → 3건. 1억 = 33,333,333×3 + 1
  assert.deepEqual(plan(p).map((r) => r[2]), ['33,333,334', '33,333,333', '33,333,333']);
  assert.equal(p.text('days'), '3일');
  assert.match(p.text('dailyH'), /40,000,000원 이하로/);
});

test('경계: 구간 상한과 같은 금액, 한도와 같은 금액', () => {
  const p = page();
  p.set('total', '10,000,000'); assert.equal(p.text('fee'), '500원');
  p.set('total', '10,000,001'); assert.equal(p.text('fee'), '1,000원');
  p.set('total', '50,000,000'); assert.equal(p.text('count'), '1건');
  p.set('total', '50,000,001'); // 5천만 + 1원 → 1,000 + 300
  assert.equal(p.text('count'), '2건'); assert.equal(p.text('fee'), '1,300원');
});

test('월 면제와 우대 할인', () => {
  const p = page();
  p.set('free', '2'); // 앞 2건 면제: 4×1,000 + 500
  assert.equal(p.text('fee'), '4,500원');
  p.set('rate', '33'); p.check('tPr1'); // 500×67% = 335
  assert.equal(p.text('fee'), '4,335원');
  assert.equal(p.text('saved'), '2,165원'); // 6,500 − 4,335
});

test('잘못된 금액은 이어 붙이거나 일부만 읽지 않는다', () => {
  for (const v of ['1,000원 2,000원', '1만2천', '-5', '', '1,5', '0', '1.5']) {
    const p = page(); p.set('total', v);
    assert.notEqual(p.text('totalH'), '', v);
    assert.equal(p.text('fee'), '—', v);
    assert.equal(p.$('csv').disabled, true, v);
  }
  const p = page(); p.set('rate', '150');
  assert.match(p.text('rateH'), /100% 이하/); assert.equal(p.text('fee'), '—');
});

test('경계: 입력 최대를 넘는 조건은 만들지 않는다', () => {
  const p = page();
  p.set('limit', '6,000,000,000,000');
  assert.doesNotMatch(p.text('what'), /12조/);
  p.set('tCap1', '10,000,000,000,000'); p.click('addTier');
  assert.match(p.text('addErr'), /더 추가할 수 없습니다/);
  assert.notEqual(p.text('fee'), '—');
  p.set('tCap1', '만'); p.click('addTier');
  assert.match(p.text('addErr'), /먼저 고쳐/);
});

test('CSV 합계가 표와 같다', () => {
  const p = page(); p.click('csv');
  assert.match(p.blobs[0], /합계,2,307000000,,,6500,/);
});

test('경계: 1일 한도를 딱 채우면 다음 날로 넘기지 않는다', () => {
  const p = page();
  p.set('total', '400,000,000'); // 5천만×8건, 하루 2억 = 4건 → 2일
  assert.equal(p.text('days'), '2일');
  assert.deepEqual(plan(p).map((r) => r[1]), ['1일차', '1일차', '1일차', '1일차', '2일차', '2일차', '2일차', '2일차']);
});
