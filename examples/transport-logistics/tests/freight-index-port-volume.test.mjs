import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('freight-index-port-volume');
// 주간 53개: 첫 주(52주 전) 80, 마지막 100, 나머지 90. 월 24개(2024-12 ~ 2026-11)
const mk = (a, b) => ({
  index: { name: '시험 지수', unit: 'pt', last: '2026-12-14', weekly: [80, ...Array(51).fill(90), 100] },
  volume: { start: '2024-12', ports: [{ name: '갑항', teu: a }, { name: '을항', teu: b }] },
});
const flat = (v) => Array(24).fill(v);
const cells = (tr) => tr.children.map((c) => c.textContent);

test('정상: 지수 증감, 주차, 누계와 비중', () => {
  const a = flat(10); a[23] = 40;                  // 2026-11만 40
  const s = open(F, { edit: () => mk(a, flat(30)) });
  assert.equal(s.text('kcciYoy'), '▲ 25.0%');      // (100-80)/80
  assert.equal(s.text('kcciPer'), '▲ 11.1%');      // 26주 첫 주 90 → 100 = 11.11%
  assert.match(s.text('yoyBase'), /^2025-12-15 80/); // 2026-12-14에서 364일 전
  assert.match(s.text('kcciAsof'), /2026년 51주차/); // 2026-01-01이 목요일 → 1주차 월요일 2025-12-29. 거기서 350일 뒤 = 50주 뒤 = 51주차
  const [r0, r1] = s.$('portBody').children;
  // 갑항 누계 1~11월 = 10×10+40 = 140, 전년 110 → +27.3%. 을항 330. 비중 140/470 = 29.8%, 330/470 = 70.2%
  assert.deepEqual(cells(r0), ['갑항', '40', '10', '▲ 300.0%', '140', '▲ 27.3%', '29.8%']);
  assert.deepEqual(cells(r1), ['을항', '30', '30', '±0.0%', '330', '±0.0%', '70.2%']);
  // 합계: 11월 70 / 전년 40 = +75%, 누계 470 / 440 = +6.8%
  assert.deepEqual(cells(s.$('portFoot').children[0]), ['2개 항만 합계', '70', '40', '▲ 75.0%', '470', '▲ 6.8%', '100.0%']);
});
test('경계: 연초 주차는 ISO 기준으로 앞 해에 속할 수 있다', () => {
  const at = (d) => open(F, { edit: (x) => { x.index.last = d; } }).text('kcciAsof');
  assert.match(at('2027-01-01'), /2026년 53주차/);  // 금요일. 그 주 목요일이 2026-12-31 = 365번째 날, 364/7 = 52 → 53주차
  assert.match(at('2028-02-29'), /2028-02-29 \(2028년 9주차\)/); // 윤일 화요일. 목요일 3-2 = 62번째 날, 61/7 = 8 → 9주차
});
test('경계: 전년 값 0, 주 수 부족, 없는 날짜', () => {
  const a = flat(10); a[11] = 0;                   // 2025-11 = 0
  let s = open(F, { edit: () => mk(a, flat(30)) });
  assert.equal(cells(s.$('portBody').children[0])[3], '비교 불가');
  s = open(F, { edit: (d) => { d.index.weekly = d.index.weekly.slice(-20); } });
  assert.equal(s.text('kcciYoy'), '비교 불가');
  assert.equal(s.$('period').options.length, 1);   // 20주면 13주만 고를 수 있다
  s = open(F, { edit: (d) => { d.index.last = '2026-02-30'; } });
  assert.match(s.text('dataErr'), /2026-02-30.*없는 날짜/);
  assert.equal(s.text('kcciVal'), '—');
});
test('DATA: 마지막 달을 늘리면 표 제목과 머리글이 따라온다', () => {
  const s = open(F, { edit: (d) => { d.volume.ports.forEach((p) => p.teu.push(1)); } }); // 25개월째 = 2026-12
  assert.equal(s.text('tblTitle'), '항만별 컨테이너 물동량 · 2026년 12월');
  assert.match(s.text('portHead'), /12월전년 12월증감률1~12월 누계/);
  assert.match(s.text('volVal'), /^5 천 TEU/);     // 항만 5곳 × 1
});
test('항만과 기간을 바꾸고 되돌린다', () => {
  const s = open(F, { edit: () => mk(flat(10), flat(30)) });
  s.set('port', '1'); s.set('period', '13');
  assert.match(s.text('volVal'), /^30 천 TEU ±0\.0%/);
  assert.match(s.text('barTitle'), /을항 월별 물동량 · 2026\.9~2026\.11/);
  s.click('reset');
  assert.match(s.text('volVal'), /^40 천 TEU/);
});
