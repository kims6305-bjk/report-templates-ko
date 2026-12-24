import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('fund-flow-balance');
const total = (p) => p.$('total').querySelectorAll('td').map((c) => c.textContent);

test('정상: 순유입, 설정액 연결, 전월 대비', () => {
  const p = open(F);
  // 11월 −30+20+40+10+30+10−10 = +70
  assert.equal(p.text('hero'), '+70억원');
  // 시작 2000+1800+1600+1500+1400+700+300 = 9300
  // 12개월: MMF −20, 부동산 90, 채권 110, 특별 120, 주식 130, 파생 30, 혼합 −20 → 440. 말 9740, 전월 말 9670
  // 70/9670 = 0.724%
  assert.deepEqual(total(p), ['9,670', '+70', '9,740', '+0.72%', '+440']);
  assert.equal(p.text('why'), 'MMF에서 30억원이 빠지고 채권형으로 40억원이 들어왔습니다.');
});
test('입력을 고치면 합계가 따라 바뀐다', () => {
  const p = open(F);
  p.set('m11', '(1,030)'); // MMF 11월 −30 → −1,030: 합계 70 − 1000 = −930
  assert.equal(p.text('hero'), '−930억원');
  assert.deepEqual(total(p).slice(0, 3), ['9,670', '−930', '8,740']);
  assert.match(p.text('state'), /1칸 수정/);
});
test('경계: 글자, 빈칸, 음수, 소수, 한도 초과는 이유를 적고 직전 값을 쓴다', () => {
  for (const [id, v, why] of [['m11', '', /빈칸입니다.*직전 값 −30/], ['m11', '1만2천', /정수만/], ['m11', '1 2', /정수만/], ['m11', '1,2', /정수만/],
    ['m11', '1.5', /정수만/], ['m11', '--5', /정수만/], ['m11', '100000000', /99,999,999억원까지/], ['open', '-5', /0 이상.*직전 값 2,000/]]) {
    const p = open(F);
    p.set(id, v);
    assert.match(p.text('msg'), why, `${id}=${v}`);
    assert.equal(p.$(id).getAttribute('aria-invalid'), 'true');
    assert.equal(p.text('hero'), '+70억원');
  }
});
test('경계: 순유출이 잔액보다 크면 알리고 비중을 내지 않는다', () => {
  const p = open(F);
  p.set('m0', '-2001'); // 2000 − 2001 = −1
  assert.match(p.text('msg'), /MMF 2025년 12월 말 설정액이 −1억원/);
  p.set('m0', '-9000');
  assert.equal(p.$('kinds').querySelector('.sh').textContent, '—');
});
test('DATA를 바꾸면 달 이름과 전월이 해를 넘겨 따라온다', () => {
  const p = open(F, () => ({ months: ['2028-12', '2029-01'], types: [{ name: '<em>갑</em>', open: 0, flow: [0, 5] }] }));
  assert.equal(p.text('asof'), '2029년 1월 말 기준');
  assert.equal(p.text('openL'), '2028년 11월');
  assert.deepEqual(p.document.querySelectorAll('[data-prev]').map((e) => e.textContent), ['12월', '12월']);
  assert.deepEqual(total(p), ['0', '+5', '5', '—', '+5']); // 전월 말 0이라 증감률 없음
  assert.equal(p.document.querySelectorAll('em').length, 0);
  assert.match(open(F, (d) => { d.types[1].name = 'MMF'; }).text('dataError'), /서로 달라야/);
});
