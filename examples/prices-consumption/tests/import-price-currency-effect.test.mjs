import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated, longNowrap } from './dom.mjs';
const F = curated('import-price-currency-effect');
const s = (last) => [...Array(13).fill(100), last];
const data = (a, b, fx) => ({ virtual: true, first: '2025-01', base: '기준', source: '기관', fxName: '환율 지수', fx: s(fx), items: [{ name: '가', w: 1, idx: s(a) }, { name: '나', w: 3, idx: s(b) }] });
const con = (p) => p.document.querySelector('[data-b="con"]').click();

test('정상: 처음 화면의 품목군 등락률', () => {
  const p = open(F);
  // 2026-11 원재료 110, 2025-11 120 → −10/120 = −8.33%. 환율 100→110
  // 원화: 110×1.1 = 121 대 120 → +0.83%. 환율 효과 = 0.8 − (−8.3) = +9.1
  const r = p.document.querySelectorAll('#tbody tr')[0].children.map((c) => c.textContent);
  assert.deepEqual(r, ['원재료', '250', '−8.3%', '+0.8%', '+9.1%p']);
  assert.match(p.text('eLine'), /환율 지수 \+10\.0%/);
});
test('DATA 교체: 가중평균·기여도·환율 몫, 연도 넘김', () => {
  const p = open(F, { data: data(120, 100, 110) });
  // 계약통화: (1×120 + 3×100)/4 = 105 → +5.0%. 원화: 115.5 → +15.5%. 환율 효과 10.5%p, 10.5/15.5 = 67.7%
  assert.equal(p.text('eCon'), '+5.0%');
  assert.equal(p.text('eWon'), '+15.5%');
  assert.equal(p.text('eFx'), '+10.5%p');
  assert.match(p.text('sub'), /총지수 115\.5 · 전년동월 100\.0/);   // 105 × 110/100
  assert.match(p.text('eLine'), /상승률 15\.5% 중 68%가 환율 몫/);
  assert.equal(p.text('mLabel'), '2026년 2월');
  con(p);
  // 계약통화 기여도: 가 1/4×20 = 5.00, 나 0
  assert.match(p.text('cNote'), /기여도 합 \+5\.00%p · 총지수 상승률 \+5\.00%.*가$/);
});
test('경계: 외화 가격은 올랐는데 원화로는 내린 경우, 환율 영향 0', () => {
  // 5%↑ × 환율 0.9 = 94.5 → −5.5%. 환율 효과 −10.5
  const p = open(F, { data: data(120, 100, 90) });
  assert.equal(p.text('eFx'), '−10.5%p');
  assert.match(p.text('eLine'), /5\.0% 올랐지만 환율 때문에 원화 가격은 내렸습니다/);
  assert.match(open(F, { data: data(120, 100, 100) }).text('eLine'), /영향은 0\.0%p/);
});
test('경계: 가장 이른 기준월에도 그래프에 NaN이 없고, 개수가 다르면 멈춘다', () => {
  const p = open(F);
  p.set('month', '13');
  assert.equal(p.text('mLabel'), '2025년 1월');   // 2023-12 + 13개월
  assert.doesNotMatch(p.document.querySelector('.wrap').outerHTML, /NaN|Infinity/);
  const d = data(1, 1, 1); d.items[1].idx = [1];
  assert.match(open(F, { data: d }).text('dataErr'), /나의 idx 개수/);
});

// 좌표 검사. 테스트 DOM은 폭을 재지 못하므로 화면 폭을 넣고 다시 그린다
const ends = (p, width) => {
  p.$('chart').clientWidth = width;
  p.document.querySelector('[data-b="won"]').click();
  const g = (k) => { const e = p.document.querySelector(`#chart [data-end="${k}"]`); return { t: e.textContent, x: +e.getAttribute('x'), y: +e.getAttribute('y') }; };
  return [g('main'), g('other')];
};
test('좌표: 두 선 모두 끝값 라벨이 있고, 멀리 떨어진 값은 선 끝 높이에 있다', () => {
  for (const width of [1140, 366]) {
    // 원화 +15.5%, 계약통화 +5.0%. 자료 14개라 그래프는 0% → 끝값 두 점
    // 눈금: 15.5/5 = 3.1 → 5 간격, 0~20. 그리는 높이 300−22−30 = 248
    // 15.5% → 22 + (1−15.5/20)×248 = 77.8, 5% → 22 + 0.75×248 = 208. 글자 기준선은 +4
    const [a, b] = ends(open(F, { data: data(120, 100, 110) }), width);
    assert.deepEqual([a.t, b.t], ['+15.5%', '+5.0%']);
    assert.ok(Math.abs(a.y - 81.8) < 0.01 && Math.abs(b.y - 212) < 0.01, `${a.y} ${b.y}`);
    // 13px 글자 6자는 넉넉히 8px씩 48px. 그래프 폭을 넘지 않아야 한다
    for (const e of [a, b]) assert.ok(e.x + e.t.length * 8 <= width, `${e.x}`);
  }
});
test('좌표: 끝값이 같거나 가까우면 라벨을 16px 벌리고 그래프 안에 둔다', () => {
  // 환율 변화 0 → 두 값 모두 +5.0%. 환율 0.999 → 105×0.999 = 104.895 → +4.9%로 계약통화(+5.0%)보다 아래
  for (const [fx, main] of [[100, '+5.0%'], [99.9, '+4.9%']]) {
    const [a, b] = ends(open(F, { data: data(120, 100, fx) }), 366);
    assert.deepEqual([a.t, b.t], [main, '+5.0%']);
    assert.ok(Math.abs(Math.abs(a.y - b.y) - 16) < 0.01);
    assert.equal(a.y > b.y, fx < 100);   // 작은 값이 아래
    for (const e of [a, b]) assert.ok(e.y >= 22 && e.y <= 280, String(e.y));
  }
});
test('배치: 기여도 설명처럼 긴 문장은 390px에서 줄이 바뀐다', () => {
  const { checked, out } = longNowrap(open(F));
  assert.ok(checked > 0);
  assert.deepEqual(out, []);
});
