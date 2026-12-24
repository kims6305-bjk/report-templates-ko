'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { open } = require('./mini-dom');

const SLUG = 'inventory-count-variance';
const row = (o) => ({ name: '시험', book: 100, count: 100, price: 1000, sell: 2000, cause: '', ...o });

test('정상: 샘플 8품목 합계', () => {
  // 차이: 볼트 −360×85 = −30,600 · 박스 +150×1,200 = 180,000 · 장갑 −220×3,500 = −770,000 · 윤활유 −2×68,000 = −136,000
  //   · 전구 0 · 타이 −80×4,200 = −336,000 · 안전모 +11×18,500 = 203,500 · 모터 −3×420,000 = −1,260,000 → −2,149,100
  // 평가손실(판매비용 5%): 윤활유 (68,000−62,700)×148 = 784,400 · 전구 (2,800−2,755)×5,000 = 225,000
  //   · 모터 (420,000−361,000)×33 = 1,947,000 → 2,956,400
  // 장부 1,020,000+3,840,000+8,400,000+10,200,000+14,000,000+3,360,000+7,770,000+15,120,000 = 63,710,000
  // 조정 후 63,710,000 − 2,149,100 − 2,956,400 = 58,604,500
  const p = open(SLUG);
  assert.equal(p.text('[data-k="net"]'), '−2,149,100원');
  assert.equal(p.text('[data-k="foot-da"]'), '−2,149,100');
  assert.equal(p.text('[data-k="foot-loss"]'), '2,956,400');
  assert.equal(p.text('[data-k="after"]'), '58,604,500원');
  assert.equal(p.text('[data-k="chart-total"]'), '−2,149,100원');
});

test('경계: 장부수량 0이면 차이율을 만들지 않고 경고', () => {
  const c = open(SLUG).win.InvCount.calcRow(row({ book: 0, count: 5 }), 5);
  assert.equal(c.dr, null);
  assert.equal(c.band, 'warn');
  assert.equal(c.da, 5000); // 5 × 1,000
});

test('경계: 차이율이 정확히 2%·5%면 다음 단계로 넘어가지 않음', () => {
  const { calcRow } = open(SLUG).win.InvCount;
  assert.equal(calcRow(row({ count: 98 }), 5).band, 'ok');   // −2/100 = 2.00%
  assert.equal(calcRow(row({ count: 95 }), 5).band, 'mid');  // −5/100 = 5.00%
  assert.equal(calcRow(row({ count: 94 }), 5).band, 'warn'); // 6%
});

test('경계: 순실현가치 = 단가면 평가손실 0, 판매예정가 0이면 전액', () => {
  const { calcRow } = open(SLUG).win.InvCount;
  assert.equal(calcRow(row({ sell: 1250 }), 20).loss, 0);      // 1,250 × 80% = 1,000
  assert.equal(calcRow(row({ sell: 0 }), 5).loss, 100000);     // 1,000 × 100
});

test('빈칸·음수·글자는 합계에서 빼고 알림', () => {
  for (const bad of ['', '-3', 'abc']) {
    const p = open(SLUG);
    p.type('#rows [data-f="count"]', bad); // 1행 볼트
    // −2,149,100에서 볼트 −30,600이 빠져 −2,118,500
    assert.equal(p.text('[data-k="net"]'), '−2,118,500원', bad);
    assert.match(p.text('[data-k="excluded"]'), /1행 실사수량 확인: 모든 합계에서 빠짐/);
  }
});

test('판매비용률이 틀리면 어떤 값으로 계산 중인지 알림', () => {
  for (const bad of ['', '100', '-1', 'abc']) {
    const p = open(SLUG);
    p.type('costRate', bad);
    assert.equal(p.$('costRate').getAttribute('aria-invalid'), 'true', bad);
    assert.match(p.text('costHint'), /고칠 때까지 5%로 계산/);
  }
});

test('CSV 붙여넣기: 열 순서가 달라도 읽고 틀린 줄은 알림', () => {
  const p = open(SLUG);
  p.$('csvIn').value = '단가,품목,실사,장부\n100,가,9,10\n100,나,x,10\n';
  p.$('csvApply').fire('click');
  assert.equal(p.text('[data-k="net"]'), '−100원'); // (9−10)×100
  assert.match(p.text('csvStatus'), /1행을 채웠습니다.*3번째 줄은/);
});

test('품목명은 HTML로도 엑셀 수식으로도 실행되지 않음', () => {
  const p = open(SLUG);
  p.type('#rows [data-f="name"]', '=1+1<img src=x>');
  p.$('addRow').fire('click');
  assert.equal(p.doc.querySelector('img'), null);
  assert.ok(p.win.InvCount.buildResultTSV().split('\n')[1].startsWith("'=1+1"));
  assert.ok(p.win.InvCount.buildResultCSV().split('\r\n')[1].startsWith("'=1+1"));
});

test('취득원가와 순실현가능가치 중 낮은 금액으로 측정 (법령 대조)', () => {
  // 판매예정가 1,000 × 95% = 950. 단가 1,000이면 낮은 쪽 950 → 손실 50×100 = 5,000. 단가 900이면 900 → 손실 0
  const p = open(SLUG);
  assert.equal(p.win.InvCount.calcRow(row({ sell: 1000 }), 5).loss, 5000);
  assert.equal(p.win.InvCount.calcRow(row({ sell: 1000, price: 900 }), 5).loss, 0);
  assert.doesNotMatch(p.html, /순실현가치/);
});
