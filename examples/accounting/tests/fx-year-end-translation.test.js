'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { open } = require('./mini-dom');

const SLUG = 'fx-year-end-translation';
const YE = '2026-12-31';
const CR = { USD: 1350, EUR: 1450, JPY: 950 };
const item = (o) => ({ type: 'AR', name: '', cur: 'USD', fc: 1000, bookRate: 1300, tDate: '2026-11-01', settledFc: 0, settleRate: 0, sDate: '', ...o });

test('정상: 샘플 4건 합계와 분개', () => {
  // USD 채권 10,000×50 = 500,000 · USD 채무 −5,000×30 = −150,000 · JPY 채무 잔액 −400,000×30/100 = −120,000 → +230,000
  // 실현: EUR 2,000×(−20) = −40,000 · JPY 600,000×(920−900)/100 = 120,000 → +80,000
  const p = open(SLUG);
  assert.equal(p.text('hNet'), '+230,000원');
  const foot = p.cells('result').at(-1);
  assert.equal(foot[1], '+80,000'); assert.equal(foot[5], '+230,000');
  // 분개: 매출채권 500,000 / 매입채무 270,000
  assert.deepEqual(p.cells('je').slice(1), [['외화매출채권', '500,000', '외화환산이익', '500,000'], ['외화환산손실', '270,000', '외화매입채무', '270,000']]);
  assert.match(p.text('selftest'), /PASS \(15\/15\)/);
});

test('경계: 결제일이 기말 당일이면 결제, 다음 날이면 미결제', () => {
  const { evalItem } = open(SLUG).win;
  const on = evalItem(item({ settledFc: 1000, settleRate: 1340, sDate: YE }), CR, YE);
  assert.deepEqual([on.realized, on.unrealized], [40000, 0]);      // 1,000×(1,340−1,300)
  const after = evalItem(item({ settledFc: 1000, settleRate: 1340, sDate: '2027-01-01' }), CR, YE);
  assert.deepEqual([after.realized, after.unrealized], [0, 50000]); // 1,000×(1,350−1,300)
});

test('경계: 거래일이 기말 당일이면 포함, 다음 날이면 제외', () => {
  const { evalItem } = open(SLUG).win;
  assert.equal(evalItem(item({ tDate: YE }), CR, YE).excluded, false);
  assert.equal(evalItem(item({ tDate: '2027-01-01' }), CR, YE).excluded, true);
});

test('경계: 원 미만이 생겨도 환산손익 = 기말 환산액 − 장부금액', () => {
  // 장부 1×1,300.4 = 1,300, 기말 1×1,350.5 = 1,351(.5 올림) → 51 (차이를 바로 반올림하면 50.1 → 50으로 표와 어긋난다)
  const w = open(SLUG).win;
  const r = w.evalItem(item({ fc: 1, bookRate: 1300.4 }), { USD: 1350.5 }, YE);
  assert.deepEqual([r.bookKRW, r.closingKRW, r.unrealized], [1300, 1351, 51]);
  assert.equal(w.evalItem(item({ type: 'AP', fc: 1, bookRate: 1300.4 }), { USD: 1350.5 }, YE).unrealized, -51);
});

test('경계: 외화금액 0은 정상, 전액 결제면 미실현 0', () => {
  const { evalItem } = open(SLUG).win;
  assert.equal(evalItem(item({ fc: 0 }), CR, YE).excluded, false);
  assert.equal(evalItem(item({ settledFc: 1000, settleRate: 1300, sDate: YE }), CR, YE).unrealized, 0);
});

test('빈칸·음수·글자는 0으로 계산하지 않고 그 행을 뺌', () => {
  for (const [k, bad, badInput] of [['fc', ''], ['fc', '-10'], ['fc', '', true], ['bookRate', ''], ['settledFc', '', true], ['settledFc', '10001']]) {
    const p = open(SLUG);
    const el = p.$(`#items [data-k="${k}"]`); el.badInput = badInput;
    p.type(el, bad);
    // 230,000에서 1행 500,000이 빠짐
    assert.equal(p.text('hNet'), '−270,000원', `${k}=${bad}`);
    assert.match(p.text('hWhy'), /1개 입력 오류로 제외/);
  }
  const p = open(SLUG);
  p.type('ye', '');
  assert.match(p.text('hWhy'), /4개 입력 오류로 제외/);
});

test('외화 잔액은 센트까지 표시', () => {
  const p = open(SLUG);
  p.type('#items [data-k="fc"]', '33.33');
  assert.equal(p.cells('result')[1][7], '33.33');
});

test('거래처명은 HTML로도 엑셀 수식으로도 실행되지 않음', () => {
  const p = open(SLUG);
  p.type('#items [data-k="name"]', '=1+1"><img src=x onerror=1>');
  p.$('add').fire('click');
  assert.equal(p.doc.querySelector('img'), null);
  p.$('csv').fire('click');
  assert.match(p.blobs[0], /채권,"'=1\+1/);
});
