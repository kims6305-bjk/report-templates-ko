import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('card-sales-settlement-calendar'));
const tb = (p) => p.$('tb').querySelectorAll('tr').map((r) => r.children.map((c) => c.textContent));
/** 한 줄만 남기고 날짜, 금액, 주기를 넣는다 */
const one = (date, amt, cycle = '3') => {
  const p = page();
  for (let i = 2; i <= 7; i++) p.click('x' + i);
  p.set('cycle', cycle); p.set('d1', date); p.set('a1', amt);
  return p;
};

test('정상: 샘플 7일의 입금일과 합계', () => {
  const p = page();
  // 12/24~12/27 매출 → 성탄절(금)·토·일을 건너 28·29·30 → 12/30. 12/28 → 12/31.
  // 12/29 → 30, 31, (1/1 금·토·일) 1/4. 12/30 → 31, 1/4, 1/5
  assert.deepEqual(tb(p).map((r) => r[0]), ['2026-12-30 수', '2026-12-31 목', '2027-01-04 월', '2027-01-05 화']);
  // 줄별 수수료(2.1% 반올림): 73,133 + 107,673 + 146,038 + 113,167 + 61,251 + 67,298 + 74,994 = 643,554
  assert.equal(p.text('sFee'), '643,554');
  assert.equal(p.text('sSales'), '30,645,400');
  assert.equal(p.text('net'), '30,001,846원'); // 30,645,400 − 643,554
  // 12/31 기준 미입금: 3,204,650 + 3,571,150
  assert.match(p.text('open'), /2건 6,775,800원/);
});

test('경계: 설 연휴 이월과 D+0', () => {
  // 2027-02-06 토 D+0: 토, 일, 2/8·2/9 공휴일 → 2/10 수
  assert.match(one('2027-02-06', '10,000', '0').text('r1'), /02\.10 수 입금, 4일 이연/);
  // 2027-04-30 금 D+1: 토, 일, 5/3(노동절 대체) → 5/4 화
  assert.match(one('2027-04-30', '10,000', '1').text('r1'), /05\.04 화 입금, 3일 이연/);
});

test('경계: 연도 넘김과 공휴일 미확인 연도', () => {
  assert.doesNotMatch(one('2026-12-31', '10,000', '1').text('hwarn'), /미확인/);
  const p = one('2027-12-31', '10,000', '1'); // 토·일을 건너 2028-01-03
  assert.match(p.text('r1'), /2028년 공휴일 미확인/);
  assert.match(p.text('hwarn'), /1건이 공휴일 미확인 연도/);
});

test('경계: 1원 미만 반올림과 버림', () => {
  const p = one('2026-12-24', '3,482,500'); // × 2.1% = 73,132.5
  assert.equal(p.text('sFee'), '73,133');
  p.set('round', 'f');
  assert.equal(p.text('sFee'), '73,132');
});

test('잘못된 매출액은 합계에서 빼고 알린다', () => {
  for (const v of ['1,200 3,400', '1만2천', '-5', '1,5', '1.5']) {
    const p = page(); p.set('a1', v);
    assert.notEqual(p.$('r1').querySelector('.err'), null, v);
    assert.equal(p.text('sSales'), '27,162,900', v); // 30,645,400 − 3,482,500
    assert.match(p.text('skip'), /1줄/);
    assert.match(p.text('open'), /1줄은 빠져/);
  }
});

test('정산 조건이 틀리면 결과와 미입금 문구를 내지 않는다', () => {
  for (const [k, v] of [['rate', ''], ['rate', '2%1'], ['rate', '150'], ['rate', '-1'], ['cycle', '1.5'], ['cycle', '']]) {
    const p = page(); p.set(k, v);
    assert.notEqual(p.text('setErr'), '', `${k}=${v}`);
    assert.equal(p.text('net'), '–');
    assert.match(p.text('open'), /정산 조건을 고치면/);
  }
});

test('복사한 표에도 최대 이연 일수로 적는다', async () => {
  const p = page(); let got = '';
  p.win.navigator.clipboard = { writeText: (t) => { got = t; return Promise.resolve(); } };
  p.click('copy');
  assert.match(got, /2026-12-30\t12\.24~12\.27 4건\t최대 3일\t20952900\t440011\t20512889/);
});

test('나중에 지정되는 임시공휴일은 빠져 있다고 알린다', () => {
  assert.match(page().document.querySelector('.note').textContent, /임시공휴일은 들어 있지 않/);
});
