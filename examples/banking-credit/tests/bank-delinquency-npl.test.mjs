import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('bank-delinquency-npl');
test('정상: 실린 자료의 마지막 달', () => {
  const p = open(F);
  // 연체 10700+117900+65500+37400+48700=280,200억, 잔액 171+342+221+292+121=1,147조 → 280200/11470000=2.443%
  assert.equal(p.text('big'), '2.44%');
  assert.match(p.text('tbody'), /전체2\.44%/);
  // 고정이하 111500+26000+11100+50500=199,100억 / 총여신 688+111+56+255=1,110조 = 1.794%
  assert.equal(p.text('npl'), '1.79%'); assert.match(p.text('nplQ'), /2025년 3분기 말/);
});
const D = () => ({ start: '2027-12', sectors: ['A', 'B'], banks: ['가', '나'], nplStart: '2027-Q4', quarters: [{ bank: [[100, 10000], [100, 30000]] }],
  months: [{ sec: [[100, 10000], [100, 30000]], bank: [[50, 10000], [150, 30000]] }, { sec: [[100, 20000], [100, 30000]], bank: [[100, 10000], [100, 40000]] }] });
test('DATA 교체: 분기말 다음 달 변화와 은행권 표', () => {
  const p = open(F, D());
  // 12월 4조/200조=2.00%, 1월 5조/200조=2.50%
  assert.equal(p.text('qeff'), '▲ 0.50%p'); assert.equal(p.text('qWhen'), '2027년 12월 2.00% → 2028년 1월 2.50%');
  // 가: 1/100=1.00%, 전월 1/50=2.00%. 나: 4/100=4.00%, 전월 3/150=2.00%. 고정이하 1/100, 3/100, 전체 4/200
  assert.equal(p.text('tbody'), '가1.00%▼ 1.00%p1.00%50.0%나4.00%▲ 2.00%p3.00%50.0%전체2.50%▲ 0.50%p2.00%100.0%');
  assert.equal(p.text('topS'), 'B'); assert.match(p.text('tHint'), /비교할 분기말이 아직 없습니다/);
});
test('경계: 첫 달은 전월 비교 불가, 분기 자료가 없으면 옛 값을 쓰지 않는다', () => {
  const p = open(F); p.set('month', 0);
  assert.match(p.text('chg'), /전월 대비 비교 불가/); assert.equal(p.text('npl'), '—'); assert.match(p.text('nplQ'), /2023년 4분기 말 자료 없음/);
  p.set('month', 2); assert.match(p.text('nplQ'), /2024년 1분기 말/); // 3월 말 당일은 1분기 말
  p.set('month', 1); assert.equal(p.text('npl'), '—');
});
test('경계: 잔액 0 부문은 줄표, 합이 다르면 멈춘다', () => {
  const d = D(); d.months[1].sec = [[0, 0], [200, 50000]];
  assert.match(open(F, d).text('sectors'), /A—B2\.50%/);
  const e = D(); e.months[1].bank[0][1] = 1;
  const p = open(F, e); assert.match(p.text('dataErr'), /2번째 달 부문 합과 은행권 합이 다름/); assert.equal(p.text('big'), '');
});
test('법령 대조: 고정이하 산식의 근거와 총여신 범위를 적는다', () => {
  const t = open(F).document.querySelector('footer').textContent;
  assert.match(t, /은행업감독업무시행세칙.*은행업감독규정 제27조 제1항.*무수익여신 산정대상 여신으로 한정/); assert.doesNotMatch(t, /확인하지 못한/);
});
