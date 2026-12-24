import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('make-or-buy-breakeven'));
const amt = (p, g, i) => p.$(g).children[i].querySelector('.amt');
const put = (e, v) => { e.value = v; e.dispatch('input'); };

test('정상: 전환점과 현재 물량 차액', () => {
  const p = page();
  // 고정비 490만+120만+70만=680만. 건당 차이 4,800-(1,100+350+250)=3,100. 6,800,000/3,100=2,193.5 → 2,194건부터
  assert.equal(p.text('be'), '2,194');
  // 2,400건: 외주 11,520,000, 내부 6,800,000+4,080,000=10,880,000 → 내부가 640,000 쌈
  assert.match(p.text('line'), /월 2,400건이면 내부 처리가 640,000원 쌉니다$/);
  // 뒤집히는 단가: 10,880,000/2,400=4,533.3 → 4,533원 이하면 외주
  assert.match(p.text('flip'), /4,533원 이하/);
});
test('경계: 전환점이 딱 떨어지면 그 건수에서는 같다', () => {
  const p = page();
  put(amt(p, 'fix', 0), '4,300,000'); // 고정비 620만 / 3,100 = 2,000
  assert.equal(p.text('be'), '2,000');
  p.set('vol', '2000');
  assert.match(p.text('line'), /비용이 같습니다/);
});
test('경계: 잘못된 입력은 계산을 멈춘다', () => {
  for (const [v, why] of [['1만2천', /숫자만/], ['-1', /음수/], ['', /물량을/], ['1.5', /정수/], ['1 2', /숫자만/]]) {
    const p = page();
    p.set('vol', v);
    assert.match(p.text('e-vol'), why);
    assert.equal(p.text('be'), '보류');
    assert.equal(p.$('zone').hidden, true);
  }
});
test('경계: 처리 한도를 넘은 물량은 결론 옆에 알린다', () => {
  const p = page();
  p.set('cap', '2,400');
  assert.doesNotMatch(p.text('line'), /한도/); // 한도와 같은 물량은 넘은 것이 아니다
  p.set('cap', '2,399');
  assert.match(p.text('line'), /한도 2,399건을 넘어/);
});
test('경계: 내부 변동비가 외주 단가보다 높으면 전환점 없음', () => {
  const p = page();
  p.set('price', '1,600'); // 1,600 - 1,700 = -100
  assert.equal(p.text('be'), '없음');
  assert.match(p.text('say'), /100원씩 더 유리/);
});
