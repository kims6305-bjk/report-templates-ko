import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('deposit-maturity-liquidity-coverage'));
const load = (p, cash, items) => { p.win.__d = JSON.stringify({ cash, items }); p.get('Object.assign(DATA, JSON.parse(__d))'); p.click('reset'); };
const it = (kind, amt, days, flag = '') => ({ name: kind + days, kind, amt, days, flag });

test('샘플: 30일·90일 커버리지와 날짜별 최저 잔액', () => {
  const p = page();
  // 30일: (42+30)/(35+18) = 72/53 = 135.849% → 버려서 135.8
  assert.equal(p.text('big'), '135.8%');
  // 90일: (42+30+25)/(35+18+50+22+30) = 97/155 = 62.58%
  assert.equal(p.text('k90'), '62.5%');
  // 잔액: 42 72(12일) 37(20) 19(28) 44(45) -6(60) -28(75) -58(85) -18(120) 2(250) -78(400)
  assert.equal(p.text('kMin'), '−78 · 400일째');
  assert.equal(p.text('kNeg'), '4개'); // 31–90, 91–180, 181–365(−18로 시작), 1년 초과
});

test('시나리오: 연장은 90일 뒤, 조기 상환은 기준일', () => {
  const p = page();
  p.check('scExt'); // 35는 110일, 30은 175일로 간다. 30일: 72/18 = 400%
  assert.equal(p.text('big'), '400.0%');
  assert.match(p.text('delta'), /기본 135\.8% 대비 \+264\.2%p/);
  p.check('scExt', false); p.check('scPre'); // 50을 0일에: 72/103 = 69.9%
  assert.equal(p.text('big'), '69.9%');
  assert.match(p.text('gap30'), /28일째, −31억원/); // 42−50 = −8, +30 = 22, −35 = −13, −18 = −31
});

test('경계: 커버리지가 100% 넘어도 구간 안에서 모자란 날을 알린다', () => {
  const p = page(); load(p, 10, [it('loan', 30, 10), it('dep', 40, 25)]);
  // (10+40)/30 = 166.6%, 10일째 10−30 = −20, 25일째 +20
  assert.equal(p.text('big'), '166.6%');
  assert.match(p.text('gap30'), /10일째, −20억원.*그날은 모자랍니다/);
  assert.equal(p.text('kNeg'), '1개');
});

test('경계: 30일째는 들어가고 31일째는 빠진다. 99.96%를 100%로 올리지 않는다', () => {
  const p = page(); load(p, 2499, [it('pay', 2500, 30), it('pay', 500, 31)]);
  assert.equal(p.text('big'), '99.9%'); // 2499/2500 = 99.96
  assert.match(p.$('big').className, /bad/);
  load(p, 5, [it('pay', 1, 31)]);
  assert.equal(p.text('big'), '유출 없음');
  assert.equal(p.text('kMin'), '4 · 31일째');
});

test('잘못된 입력은 직전 값을 쓰고 칸 옆에 적는다', () => {
  const p = page();
  for (const bad of ['1만2천', '', '-5']) {
    p.set('cash', bad);
    assert.equal(p.text('big'), '135.8%');
    assert.match(p.text('cashErr'), /직전 값 42 사용/);
    assert.match(p.text('alert'), /1개/);
  }
  p.set('cash', '95'); // (95+30)/53 = 235.8
  assert.equal(p.text('big'), '235.8%');
  const d = p.byLabel('만기까지 일수', 4); p.put(d, '20.5');
  assert.match(d.parentNode.textContent, /정수만 입력 · 직전 값 20 사용/);
});

test('DATA를 바꾸면 표가 따라오고 이름은 글자로만 들어간다', () => {
  const p = page(); load(p, 0.1, [{ name: '"><img src=x onerror=1>', kind: 'dep', amt: 0.2, days: 5, flag: '' }]);
  assert.match(p.text('bucketTable'), /0–7일0\.20\+0\.20\.10\.3/); // 유입 .2, 유출 0, 순 +.2, 최저 .1, 누적 .3
  assert.equal(p.text('cnt'), '1건');
  assert.equal(p.document.querySelectorAll('img').length, 0);
});

test('좌표: 마지막 잔액 라벨이 막대와 겹치지 않고 그림 안에 있다', () => {
  for (const width of [0, 1090]) { // 0이면 기본 760, 1090은 1440px 화면의 차트 폭
    const p = page(); p.$('chart').clientWidth = width; p.set('cash', '42');
    const svg = p.document.querySelector('svg'), W = width || 760;
    const label = svg.querySelectorAll('text').find((t) => t.textContent === '−78');
    const x = +label.attrs.x, bars = svg.querySelectorAll('rect').filter((r) => +r.attrs.width <= 34);
    assert.ok(bars.length > 0);
    // 막대 중심 = 50 + (W−120)/6 × 5.5, 폭 34 → 오른쪽 끝은 중심 + 17
    const right = 50 + (W - 120) / 6 * 5.5 + 17;
    assert.ok(Math.abs(Math.max(...bars.map((r) => +r.attrs.x + +r.attrs.width)) - right) < 0.01);
    assert.ok(x >= right + 4, `라벨 ${x}, 막대 끝 ${right}`);
    assert.ok(x + 3 * 12 <= W); // 세 글자 × 12px 이하
  }
});
