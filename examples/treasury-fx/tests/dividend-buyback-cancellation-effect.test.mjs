import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('dividend-buyback-cancellation-effect'));

test('샘플: EPS, 환원율, 잔여 현금', () => {
  const p = page();
  // 유통 3,000−100 = 2,900만주. 1,200억/2,900만 = 4,137.9 → 4,138원
  assert.equal(p.text('v-eps-div'), '4,138');
  // 75만주 소각 → 2,825만주. 1,200억/2,825만 = 4,247.8 → 4,248원. 2900/2825−1 = 2.6549%
  assert.equal(p.text('v-eps-both'), '4,248');
  assert.equal(p.text('big'), '+2.65%');
  // 매입액 75만×52,000 = 390억. (420+390)/1,200 = 67.5%. 2,400−810 = 1,590억
  assert.equal(p.text('v-ratio-both'), '67.5');
  assert.equal(p.text('v-left-both'), '1,590');
  // 배당만 DPS 420억/2,900만 = 1,448.3
  assert.equal(p.text('v-dps-div'), '1,448');
});

test('경계: 매입액으로 넣으면 1주 단위로 내린다', () => {
  const p = page(); p.set('price', '30,000'); p.set('buy', '1'); // 1억/30,000 = 3,333.3 → 3,333주
  assert.equal(p.$('cancel').value, '0.3333');
  assert.equal(p.text('v-b-both'), '1'); // 3,333×30,000 = 99,990,000 → 1.00억
});

test('경계: 순손실이면 PER·환원율을 내지 않고, 전부 소각은 막는다', () => {
  const p = page(); p.set('ni', '-290'); // −290억/2,900만 = −1,000원
  assert.equal(p.text('v-eps-div'), '−1,000');
  assert.equal(p.text('v-per-div'), '산정 불가');
  assert.equal(p.text('big'), '비율 산정 불가');
  p.set('cancel', '2,900');
  assert.match(p.text('m-cancel'), /2,900만주보다 적어야/);
  assert.equal(p.text('big'), '계산 대기');
});

test('잘못된 입력은 결과를 내지 않고 칸 옆에 알린다', () => {
  const p = page();
  for (const bad of ['1만2천', '', '-5', '1.234']) {
    p.set('div', bad);
    assert.notEqual(p.text('m-div'), '');
    assert.equal(p.text('v-eps-both'), '–');
  }
  p.set('div', '420'); p.set('cash', '이천');
  assert.equal(p.text('v-left-both'), '입력 오류');
  p.set('cash', '');
  assert.equal(p.text('v-left-both'), '미입력');
});

test('표 복사: 음수는 엑셀이 숫자로 읽는 빼기표로', () => {
  const p = page(); let got = '';
  p.win.navigator.clipboard = { writeText: (t) => { got = t; return Promise.resolve(); } };
  p.set('cash', '100'); p.click('copy'); // 100−420−390 = −710
  assert.match(got, /잔여 현금\t억원\t-320\t-290\t-710/);
});
