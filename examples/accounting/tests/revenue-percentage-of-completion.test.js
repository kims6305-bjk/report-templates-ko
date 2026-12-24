'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { open } = require('./mini-dom');

const SLUG = 'revenue-percentage-of-completion';
const V = (o) => ({ contract: 1000, estNew: 800, cost: 400, prevRev: 0, billed: 0, estOld: 0, prevProv: 0, ...o });

test('정상: 샘플 계약', () => {
  // 진행률 540/960 = 56.25% · 누적수익 12억×56.25% = 675,000,000 · 당기 675−420 = 255,000,000
  // 계약자산 675−600 = 75,000,000 · 변경 전 540/900 = 60% → 720,000,000 · 누적효과 −45,000,000
  const p = open(SLUG);
  assert.equal(p.text('pct'), '56.25%');
  assert.equal(p.text('cumRev'), '675,000,000원');
  assert.equal(p.text('miniRev'), '당기 +255,000,000원');
  assert.equal(p.text('verdict') + p.text('caVal'), '계약자산75,000,000원');
  assert.equal(p.text('catchV'), '−45,000,000원');
  assert.deepEqual(p.cells('journal').map((r) => r[3]), ['255,000,000원']);
});

test('정상: 손실계약 샘플', () => {
  // 650/1,300 = 50% → 누적수익 6억. 총예상손실 13억−12억 = 1억
  // 이미 인식한 손실 6.5억−6억 = 5천만 → 충당부채 1억−5천만 = 50,000,000. 계약자산 6억−5.5억 = 5천만
  const p = open(SLUG);
  p.$('sampleLoss').fire('click');
  assert.match(p.text('loss'), /50,000,000원/);
  assert.equal(p.text('caVal'), '50,000,000원');
  assert.deepEqual(p.cells('journal').map((r) => r[3]), ['180,000,000원', '50,000,000원']); // 6억−4.2억
});

test('경계: 누적원가 0이면 진행률 0', () => {
  const r = open(SLUG).win.__revcalc.calc(V({ cost: 0 }));
  assert.equal(r.pct, 0); assert.equal(r.cumRev, 0); assert.equal(r.position, 'none');
});

test('경계: 원가가 예정총원가와 같으면 100%, 넘으면 100%로 자르고 실제 원가로 손실 판정', () => {
  const { calc } = open(SLUG).win.__revcalc;
  const same = calc(V({ cost: 800 }));
  assert.equal(same.cumRev, 1000); assert.equal(same.capped, false);
  // 원가 1,100 > 계약 1,000 → 손실 100, 이미 1,100−1,000 = 100 인식 → 충당부채 0
  const over = calc(V({ cost: 1100 }));
  assert.equal(over.pct, 1); assert.equal(over.capped, true);
  assert.equal(over.lossAmt, 100); assert.equal(over.provision, 0);
});

test('경계: 예정총원가 = 계약금액이면 손실계약 아님, .5원은 올림', () => {
  const { calc } = open(SLUG).win.__revcalc;
  assert.equal(calc(V({ estNew: 1000 })).loss, false);
  assert.equal(calc(V({ estNew: 1001 })).lossAmt, 1);
  assert.equal(calc(V({ contract: 1001, cost: 1, estNew: 2 })).cumRev, 501); // 1,001/2 = 500.5
});

test('빈칸·음수·글자는 결과를 모두 비움', () => {
  for (const [id, bad] of [['cost', ''], ['prevRev', ''], ['billed', ''], ['prevProv', ''], ['contract', '0'], ['cost', '-1'], ['estNew', 'abc'], ['estOld', '0']]) {
    const p = open(SLUG);
    p.type(id, bad);
    assert.equal(p.text('pct'), '—', `${id}=${bad}`);
    assert.equal(p.text('cumRev'), '—');
    assert.equal(p.$('csv').disabled, true);
  }
  const p = open(SLUG);
  p.type('estOld', ''); // 변경이 없으면 비워 둘 수 있다고 화면에 적혀 있다
  assert.equal(p.text('catchN'), '예정총원가 변경 없음');
});

test('한글 단위 금액 읽기', () => {
  const { parseAmount } = open(SLUG).win.__revcalc;
  assert.equal(parseAmount('12억 5,000만').value, 1250000000);
  assert.equal(parseAmount('999조1').value, 999000000000001);
  assert.ok(parseAmount('1000조').error); // 상한 초과
  assert.ok(parseAmount('12억<b>').error);
});

test('추정 변경은 소급하지 않고 누적 조정분을 당기에 반영 (법령 대조)', () => {
  // 계약 1,000 · 누적원가 400 · 예정총원가 500 → 800, 전기까지 수익 300
  // 변경 전 400/500 = 80% → 800, 변경 후 400/800 = 50% → 500. 누적 조정 −300. 당기 수익 500 − 300 = 200
  const p = open(SLUG);
  const r = p.win.__revcalc.calc(V({ estOld: 500, prevRev: 300 }));
  assert.deepEqual([r.cumRevOld, r.cumRev, r.catchUp, r.periodRev], [800, 500, -300, 200]);
  assert.match(p.text('catchN'), /소급 재작성하지 않고.*변경한 기간의 수익에 반영\(제1115호 문단 43, 제1008호 문단 36\)/);
  assert.doesNotMatch(p.html, /회계추정의 변경/);
});
