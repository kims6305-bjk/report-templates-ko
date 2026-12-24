import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('loan-to-deposit-ratio');
test('정상: 예대율과 증감', () => {
  const p = open(F);
  // 대출 340+110+150+360+49=1009, 예수금 1050 → 96.095 → 96.1%. 전월 1005/1040=96.635 → 96.6%. 표시값 차 -0.5
  assert.equal(p.text('k-ldr'), '96.1%');
  assert.match(p.text('k-ldr-note'), /전월 96\.6% → ▼ −0\.5%p · 참고선 100%까지 3\.9%p/);
  // 비중(0.1% 단위, 내림 합 99.7): 33.7 10.9 14.9 35.7 4.8. 가계 44.6, 기업 50.6
  assert.equal(p.text('bars'), '기업510.0조원50.6%가계450.0조원44.6%공공·기타49.0조원4.8%');
});
test('입력: 정상 값이면 다시 계산하고 100%를 넘으면 넘었다고 쓴다', () => {
  const p = open(F); p.set('in-deposit', '900');
  assert.equal(p.text('k-ldr'), '112.1%'); // 1009/900=112.11
  assert.match(p.text('k-ldr-note'), /참고선 100%를 12\.1%p 넘음/);
  p.set('in-deposit', '1,009'); assert.match(p.text('k-ldr-note'), /참고선 100%와 같음/);
});
for (const [v, why] of [['1만2천', /읽을 수 없/], ['12abc', /읽을 수 없/], ['1,23', /읽을 수 없/], ['', /빈칸/], ['-5', /음수/], ['0', /0이면/], ['1.25', /소수 첫째/], ['99999999', /단위/]]) {
  test('경계: 예수금 "' + v + '"은 쓰지 않고 이유를 알린다', () => {
    const p = open(F); p.set('in-deposit', v);
    assert.match(p.text('er-deposit'), why); assert.match(p.text('er-deposit'), /직전 정상 값 1,050\.0조원/);
    assert.match(p.text('usedPrev'), /예수금.*직전 정상 값/); assert.equal(p.text('k-ldr'), '96.1%');
  });
}
test('경계: 다른 칸을 고쳐도 틀린 칸의 알림은 남는다', () => {
  const p = open(F); p.set('in-deposit', 'x'); p.set('in-sme', '361');
  assert.match(p.text('usedPrev'), /예수금/); assert.equal(p.text('k-loan'), '1,010.0조원');
});
test('경계: 첫 달은 전월 비교 없음, 대출 0이면 비중 줄표', () => {
  const p = open(F); p.set('sel-month', 0); assert.match(p.text('k-ldr-note'), /전월 자료 없음/);
  for (const k of ['mortgage', 'hhOther', 'large', 'sme', 'public']) p.set('in-' + k, '0');
  assert.match(p.text('bar-foot'), /대출금이 0/); assert.equal(p.text('k-ldr'), '0.0%');
});
test('DATA 교체: 달과 표가 따라온다', () => {
  const p = open(F, { start: '2027-12', refRatio: 90, deposit: [200, 200], loans: { mortgage: [100, 80], hhOther: [0, 0], large: [0, 0], sme: [100, 100], public: [0, 0] } });
  assert.equal(p.text('m-month'), '2028년 1월'); assert.match(p.text('k-ldr-note'), /▼ −10\.0%p · 참고선 90%와 같음/); // 180/200=90, 전월 100
  assert.match(p.text('tbody'), /주택담보대출100\.080\.0▼ −20\.0−20\.0%44\.4%/); // 80/180=44.44
  assert.match(p.text('lawnote'), /참고선 90%는 DATA에 넣은 값/);
});
test('법령 대조: 100% 참고선의 근거 조문을 적고 규제 예대율과 다르다고 적는다', () => {
  const p = open(F);
  assert.match(p.text('lawnote'), /제2026-52호, 2026-12-16 시행\) 제26조 제1항 제3호/); assert.doesNotMatch(p.text('lawnote'), /확인하지 못한|열지 못/); assert.match(p.text('lawnote'), /가중치는 직전 판본\(제2026-40호/); assert.match(p.text('lawnote'), /4조원 미만/); assert.match(p.text('lawnote'), /2027-12-31에 105% 이하, 2028-12-31에 100% 이하/);
  assert.match(p.document.querySelector('footer').textContent, /규제 준수 여부를 뜻하지 않습니다/);
});
