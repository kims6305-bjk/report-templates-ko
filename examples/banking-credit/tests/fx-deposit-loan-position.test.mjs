import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('fx-deposit-loan-position');
const cur = (code, rate, dc, di, lc, li) => ({ code, name: code + '화', unit: '1' + code, rate, depositCorp: dc, depositInd: di, loanCorp: lc, loanInd: li });
const D = () => ({ start: '2027-11', baseCurrency: 'USD', currencies: [
  cur('USD', [1000, 1010, 1100], [10, 10, 12], [2, 2, 3], [5, 5, 6], [1, 1, 1]),
  cur('EUR', [1200, 1200, 1200], [1, 1, 1], [0, 0, 0], [0.5, 1, 3], [0, 0, 1])] });
test('정상: 실린 자료의 합계 줄은 통화별 값의 합', () => {
  const p = open(F), n = p.document.querySelectorAll('#board button').map((b) => ['.c2', '.c4', '.c5'].map((s) => parseFloat(b.querySelector(s).textContent.replace('−', '-').replace(',', ''))));
  assert.equal(n.length, 6);
  // 대출 158.5+17+41.5+3.5+2.5=223.0, 예금 345.5+30.5+33+8+4.5=421.5, 순 198.5
  assert.deepEqual(n[5], [223, 421.5, 198.5]); assert.equal(p.text('net'), '198.5');
});
test('DATA 교체: 순포지션, 전환 시점, 연도 넘김', () => {
  const p = open(F, D());
  // 예금 12+3+1=16, 대출 6+1+3+1=11 → 5.0. 전월 13-7=6.0
  assert.equal(p.text('asof'), '2028년 1월 말'); assert.equal(p.text('net'), '5.0'); assert.match(p.text('run'), /순예금 축소 −1\.0/);
  // 대출÷예금 11/16=68.75→68.8%, 전월 7/13=53.8% → +15.0%p. 전년 동월 자료 없음
  assert.match(p.text('led'), /68\.8%\+15\.0%p—/); assert.match(p.text('led'), /예금16\.0\+3\.0자료 없음/);
  // EUR 1-4=-3. 11월 +0.5, 12월 0(균형), 1월부터 순차입
  p.set('cur', 'EUR'); assert.equal(p.text('net'), '−3.0'); assert.match(p.text('run'), /2028년 1월부터 순차입 1개월째.*순차입 전환 −3\.0/);
});
test('경계: 비율 보기는 두 값의 합이 100.0, 잔액 0은 줄표', () => {
  const d = D(); d.currencies[1].depositCorp = [1, 1, 0]; d.currencies[1].loanCorp = [1, 1, 0]; d.currencies[1].loanInd = [0, 0, 0];
  const p = open(F, d); p.document.querySelector('[data-m="pct"]').click();
  const row = (c) => p.document.querySelector('button[data-c="' + c + '"]');
  assert.equal(row('EUR').querySelector('.c2').textContent, '—');
  assert.equal(row('USD').querySelector('.c4').textContent, '68.2%'); assert.equal(row('USD').querySelector('.c2').textContent, '31.8%'); // 15/22=68.18
});
test('경계: 환율이 내내 같으면 구간 비교를 하지 않는다', () => {
  const p = open(F, D()); p.set('cur', 'EUR');
  assert.match(p.text('bandNote'), /구간이 하나뿐/); assert.doesNotMatch(p.text('bands'), /NaN/);
});
test('경계: 음수 잔액이면 멈춘다', () => {
  const d = D(); d.currencies[0].loanInd = [1, 1, -1]; const p = open(F, d);
  assert.match(p.text('dataErr'), /USD loanInd/); assert.equal(p.text('net'), '');
});
test('경계: 순포지션 0은 균형이고 순예금 개월 수에 넣지 않는다', () => {
  const d = D(); d.currencies[1] = cur('EUR', [1200, 1200, 1200], [1, 1, 2], [0, 0, 0], [1, 1, 1], [0, 0, 0]);
  const p = open(F, d); p.set('cur', 'EUR'); // 0, 0, +1
  assert.match(p.text('run'), /2028년 1월부터 순예금 1개월째/);
});
