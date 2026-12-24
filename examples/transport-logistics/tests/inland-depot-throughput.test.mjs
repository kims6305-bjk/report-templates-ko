import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('inland-depot-throughput');
const s13 = (first, last, fill = 0) => [first, ...Array(11).fill(fill), last];
const hub = (name, a, b, c, capacity, stock) => ({ name, 수입: a, 수출: b, 환적: c, capacity, stock: Array(13).fill(stock) });
// 2025-01 ~ 2026-01. 갑: 1월 100 → 200, 을: 300 → 200. 장치율 갑 900/1000, 을 400/4000
const mk = () => ({ start: '2025-01', peakMonths: [1], hubs: [
  hub('갑', s13(50, 100), s13(30, 60), s13(20, 40), 1000, 900),
  hub('을', s13(150, 100), s13(100, 80), s13(50, 20), 4000, 400)] });
const row = (tr) => tr.children.map((c) => c.textContent);

test('정상: 전체 장치율은 물량 합계 ÷ 능력 합계, 점유율 변화', () => {
  const s = open(F, { edit: mk });
  assert.equal(s.text('kV'), '400TEU');              // 200+200
  assert.match(s.text('kD'), /400 대비 ±0\.0%/);     // 100+300 → 400
  assert.equal(s.text('kY'), '26.0%');               // (900+400)/(1000+4000). 단순 평균 50%가 아니다
  // 갑 점유율 200/400=50.0, 전년 100/400=25.0 → +25.0%p
  assert.deepEqual(row(s.$('shB').children[0]), ['갑', '200', '50.0%', '25.0%', '+25.0%p', '90.0%']);
  assert.deepEqual(row(s.$('shB').children[1]), ['을', '200', '50.0%', '75.0%', '−25.0%p', '10.0%']);
});
test('물량 구분을 꺼도 장치율은 그대로이고, 마지막 하나는 끌 수 없다', () => {
  const s = open(F, { edit: mk });
  const b = (i) => s.$('tg').children[i].click();
  b(1); b(2);                                       // 수입만: 100+100
  assert.equal(s.text('kV'), '200TEU');
  assert.equal(s.text('kY'), '26.0%');
  b(0);
  assert.equal(s.text('kV'), '200TEU');
});
test('경계: 기준과 같으면 초과가 아니고, 하나 낮추면 초과', () => {
  const s = open(F, { edit: mk });
  s.set('th', '90');
  assert.match(s.text('yMsg'), /2개 기지 모두 기준 90% 이하/);
  s.set('th', '89');
  assert.match(s.text('yMsg'), /^갑 장치율이 기준 89%를 넘었습니다/);
});
test('경계: 전년 0은 비교 불가, 12개월뿐이면 전년 값 없음', () => {
  let s = open(F, { edit: () => { const d = mk(); d.hubs.forEach((h) => { h.수입[0] = h.수출[0] = h.환적[0] = 0; }); return d; } });
  assert.match(s.text('kD'), /0 대비 비교 불가/);
  s = open(F, { edit: () => { const d = mk(); d.hubs.forEach((h) => ['수입', '수출', '환적', 'stock'].forEach((k) => h[k].shift())); return d; } });
  assert.equal(s.text('kD'), '전년 같은 달 값 없음');
});
test('DATA: 성수기 달과 값에 따라 많다/적다가 바뀐다', () => {
  // 1월(두 번)만 값이 있고 나머지 달은 0 → 성수기를 1월로 두면 비교할 분모가 0
  assert.match(open(F, { edit: mk }).text('trC'), /비교할 값이 없습니다/);
  const s = open(F, { edit: () => { const d = mk(); d.peakMonths = [2]; return d; } });
  // 2월 평균 0, 나머지 평균 > 0 → 100% 적다
  assert.match(s.text('trC'), /성수기\(2월\) 월평균이 나머지 달보다 100\.0% 적습니다/);
});
test('DATA: 장치 능력 0은 계산하지 않는다', () => {
  const s = open(F, { edit: (d) => { d.hubs[0].capacity = 0; } });
  assert.match(s.text('dataErr'), /capacity가 0/);
  assert.equal(s.text('kV'), '');
});
test('좌표: 추이 그래프의 단위 TEU와 눈금 글자가 겹치지 않는다', () => {
  for (const w of [326, 640, 1160]) {
    const s = open(F);
    s.$('tr').clientWidth = w;
    s.set('th', '85');                               // 다시 그리기
    const svg = s.$('tr').children[0], H = +svg.getAttribute('height');
    assert.equal(svg.getAttribute('viewBox'), `0 0 ${w} ${H}`);
    // 12px 글자라 같은 세로줄(끝 맞춤)의 글자끼리 기준선이 16px 이상 떨어져야 한다
    const col = s.document.querySelectorAll('#tr text').filter((e) => e.getAttribute('text-anchor') === 'end' && +e.getAttribute('x') < 52);
    assert.equal(col.filter((e) => e.textContent === 'TEU').length, 1);
    assert.ok(col.length >= 3);
    const ys = col.map((e) => +e.getAttribute('y')).sort((a, b) => a - b);
    assert.ok(ys[0] >= 12 && ys.at(-1) <= H);
    ys.slice(1).forEach((y, i) => assert.ok(y - ys[i] >= 16, `${w}px: ${ys[i]} → ${y}`));
  }
});
