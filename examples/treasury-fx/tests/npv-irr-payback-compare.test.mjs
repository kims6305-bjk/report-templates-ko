import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('npv-irr-payback-compare'));
const cell = (p, i, t) => p.document.querySelector(`input[data-p="${i}"][data-t="${t}"]`);
const card = (p, i) => p.document.querySelector(`[data-card="${i}"]`).textContent.replace(/\s+/g, ' ');
const rate = (p, v) => { const e = p.$('rate'); e.value = v; e.dispatch('input'); };
const only = (p, cf) => { // A안만 남기고 값을 넣는다. 남는 연도는 0
  for (let t = 0; t < 6; t++) p.put(cell(p, 0, t), String(cf[t] ?? 0));
  for (const i of [1, 2]) { const c = p.document.querySelector(`input[data-on="${i}"]`); c.checked = false; c.dispatch('change'); }
};

test('할인율 0%: NPV는 명목 합계, 회수기간은 직선 보간', () => {
  const p = page(); rate(p, '0');
  // A: 90+130+160+180+190-500 = 250백만 = 2.50억, B: 820-500 = 320 = 3.20억, C: 570-500 = 70 = 0.70억
  assert.match(p.text('hero'), /1위 B안 신규 생산라인.*3\.20억 원.*2위 A안 설비 자동화보다 0\.70억 원 많음/);
  // A 누적: -500 -410 -280 -120 +60 → 3 + 120/180 = 3.67년
  assert.match(card(p, 0), /단순 회수 3\.7년/);
});

test('할인율 10%: 1년 뒤 110은 NPV 0, IRR 10%', () => {
  const p = page(); rate(p, '10'); only(p, [-100, 110]);
  // 110/1.1 = 100 → NPV 0. IRR = 10/100 = 10%. 할인 회수 = 정확히 1년
  assert.match(card(p, 0), /0\.00억.*IRR 10\.0%.*단순 회수 0\.9년.*할인 회수 1\.0년/);
  only(p, [-100, 0, 242]); // 242/1.1² = 200 → 200−100 = 100백만 = 1.00억
  assert.match(card(p, 0), /1\.00억/);
});

test('경계: IRR이 둘이면 둘 다, 부호 변화가 없으면 계산 불가', () => {
  const p = page(); only(p, [-100, 230, -132]);
  // -100(1+r)^2 + 230(1+r) - 132 = 0 → (1+r) = 1.1 또는 1.2
  assert.match(card(p, 0), /IRR 10\.0%, 20\.0%/);
  only(p, [100, 50]);
  assert.match(card(p, 0), /계산 불가.*단순 회수 투자액 없음/);
});

test('경계: 첫해가 0이거나 회수 뒤 다시 투자하면 마지막 회수 시점', () => {
  const p = page(); only(p, [0, -500, 250, 250, 100]);
  assert.match(card(p, 0), /단순 회수 3\.0년/); // 누적 0 -500 -250 0
  only(p, [-100, 150, -100, 100]);
  // 누적 -100 +50 -50 +50 → 2 + 50/100 = 2.5년 (첫 회수 0.67년이 아님)
  assert.match(card(p, 0), /단순 회수 2\.5년/);
});

test('NPV가 같으면 같은 순위', () => {
  const p = page(); rate(p, '0');
  for (let t = 0; t < 6; t++) p.put(cell(p, 0, t), cell(p, 1, t).value);
  assert.match(p.text('hero'), /NPV가 같음/);
  assert.match(card(p, 0), /^1위/); assert.match(card(p, 1), /^1위/); assert.match(card(p, 2), /^3위/);
});

test('잘못된 입력은 직전 값을 쓰고 알린다. 이름은 글자로만 들어간다', () => {
  const p = page(); rate(p, '0');
  for (const bad of ['1만2천', '', '1e3']) {
    p.put(cell(p, 1, 1), bad);
    assert.match(p.text('hero'), /3\.20억 원/);
    assert.match(cell(p, 1, 1).parentNode.textContent, /직전 값 40 사용/);
    assert.match(p.text('alert'), /1개/);
  }
  p.put(cell(p, 1, 1), '1,040'); // +1,000백만 = +10억
  assert.match(p.text('hero'), /13\.20억 원/);
  p.put(p.byLabel('투자안 1 이름'), '<img src=x onerror=1>');
  p.click('addY');
  assert.equal(p.document.querySelectorAll('img').length, 0);
});
