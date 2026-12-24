import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated, swap } from './dom.mjs';
const F = curated('elderly-pension-recipients');

test('정상: 비중·노령화지수·증감', () => {
  const p = open(F);
  assert.equal(p.text('leadVal'), '30.0%');            // 300 ÷ 1000
  // 전년 280 ÷ 1000 = 28.0 → +2.0%p. 첫해 120 ÷ 1000 = 12.0, 30 ÷ 12 = 2.50배
  assert.equal(p.text('leadSub'), '전년 28.0%에서 +2.0%p · 2016년 12.0%의 2.50배');
  assert.equal(p.text('k2v'), '272.7');                // 300 ÷ 110 × 100 = 272.72
  assert.match(p.text('k1d'), /▲ 7\.1%/);              // 20 ÷ 280 = 7.14%
  assert.match(p.text('lineNote'), /90만 명 늘었습니다. 연평균 10\.0만 명/); // 190 − 100 = 90, 9년
  assert.match(p.text('barNote'), /▲ 22\.5%/);         // 98 ÷ 80 = 1.225
  assert.match(p.text('regionSum'), /지역 합계 = 전국/);
});
test('경계: 비중이 같으면 같은 순위, 전체 보기 행 수', () => {
  const p = open(F);
  p.$('allBtn').click();
  const rows = p.$('sidoBody').querySelectorAll('tr').map((r) => r.querySelectorAll('td').map((c) => c.textContent));
  assert.equal(rows.length, 17);
  assert.deepEqual(rows[0].slice(0, 3), ['1', '도담', '50.0%']);   // 10 ÷ 20
  // 40%: 누리 12/30, 새솔 24/60, 차오 20/50, 파랑 20/50, 하늘 16/40 → 모두 2위, 다음 35%는 7위
  assert.deepEqual(rows.slice(1, 7).map((r) => r[0]), ['2', '2', '2', '2', '2', '7']);
});
test('경계: 줄어들면 문장 방향이 바뀐다', () => {
  const p = open(F, { edit: swap(['170, 180, 190]', '170, 180, 60]']) });   // 60 − 100 = −40, ÷9 = 4.44
  assert.match(p.text('lineNote'), /40만 명 줄었습니다. 연평균 4\.4만 명/);
  assert.match(p.text('k3d'), /▼ 66\.7%/);             // (60 − 180) ÷ 180
});
test('경계: 0.4% 변화를 0으로 적지 않는다', () => {
  const p = open(F, { edit: swap(['94, 96, 98]', '94, 96, 98.4]'], ['170, 180, 190]', '170, 250, 251]']) });
  assert.match(p.text('k3d'), /▲ 0\.4%/);              // 1 ÷ 250
});
test('DATA 교체: 지역·비중·합계 검산이 따라온다', () => {
  const p = open(F, { edit: swap(['260, 280, 300]', '260, 280, 400]'], ['["도담", 20, 10]', '["<b>새곳</b>", 20, 20]']) });
  assert.equal(p.text('leadVal'), '40.0%');
  assert.equal(p.text('natLbl'), '40.0%');
  assert.match(p.text('sidoBody'), /<b>새곳<\/b>100\.0%/);           // 20 ÷ 20, 태그는 글자로 남는다
  assert.match(p.text('regionSum'), /65세 이상 90만 명 차이/);        // 지역 합 310, 전국 400
});
test('DATA 오류: 길이가 다르거나 빈 값이면 그리지 않고 알린다', () => {
  for (const [a, b] of [['130, 120, 110]', '130, 120]'], ['130, 120, 110]', '130, 120, 0]'], ['130, 120, 110]', '130, 120, null]']]) {
    const p = open(F, { edit: swap([a, b]) });
    assert.equal(p.$('dataErr').hidden, false);
    assert.match(p.text('dataErr'), /youth/);
    assert.equal(p.text('leadVal'), '');
  }
});
test('문구: 평균 수급액의 범위를 확인된 것과 가정으로 나눠 적는다', () => {
  assert.match(open(F).document.querySelector('aside').textContent, /특례·분할연금을 뺀 값.*조기·감액.*확인하지 못한 가정/);
});
