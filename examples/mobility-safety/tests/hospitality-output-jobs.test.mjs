import test from 'node:test'; import assert from 'node:assert/strict';
import { page, rows, num, rejects, TAG, noTag } from './util.mjs';
const S = 'hospitality-output-jobs';
const ix = [100, 100, 100, 100, 110];
const small = (d) => ({ ...d, quarters: ['2024-4', '2025-1', '2025-2', '2025-3', '2025-4'], surveys: ['2024-4', '2025-2', '2025-4'], subs: ['호텔', '음식점'], regions: [
  { name: '가', weight: 1, index: [100, 110, 120, 130, 90], sub: [{ index: ix, emp: [100, 110, 120] }, { index: [0, 1, 1, 1, null], emp: [200, 190, 230] }] },
  { name: '나', weight: 3, index: [100, 90, 80, 70, 110], sub: [{ index: ix, emp: [50, 50, 50] }, { index: [0, 1, 1, 1, 5], emp: [50, 50, 100] }] }] });
test('정상: 전국은 가중 평균, 종사자는 업종 합', () => {
  const p = page(S, small);
  // (90×1+110×3)/4=105.0, 전년 같은 분기 100 → +5.0%
  assert.equal(p.text('big'), '105.0'); assert.equal(p.text('fYoy'), '▲ 5.0%');
  // 120+230+50+100=500, 1년 전 조사 100+200+50+50=400 → +25.0%
  assert.equal(p.text('fEmp'), '500명'); assert.equal(p.text('fEmpY'), '▲ 25.0%'); assert.equal(p.text('empSum'), '500');
  assert.match(p.text('say'), /가장 높은 곳은 나\(110\.0\), 가장 낮은 곳은 가\(90\.0\)/);
});
test('경계: 지역 순위와 감소, 빠진 업종 지수', () => {
  const p = page(S, small); p.set('region', '0');
  assert.equal(p.text('fRank'), '2위'); assert.equal(p.text('fYoy'), '▼ 10.0%');
  const b = rows(p, '#tbody tr');
  assert.deepEqual(b[0], ['가', '호텔', '110.0', '▲ 10.0%', '120']);
  assert.deepEqual(b[1], ['', '음식점', '—', '비교 자료 없음', '230']);
  p.set('region', '1'); assert.equal(rows(p, '#tbody tr')[1][3], '비교 값 0');
});
test('경계: 1분기는 지난해 하반기 조사를 쓴다(연도 넘김)', () => {
  const p = page(S); // quarters 0=2023-1 … 12=2026-1, 14=2026-3
  p.set('quarter', '12'); assert.equal(p.text('lQ'), '2026년 1분기'); assert.match(p.text('fEmpL'), /2025년 하반기 조사/);
  p.set('quarter', '14'); assert.match(p.text('fEmpL'), /2026년 상반기 조사/);
});
test('들어 있는 DATA: 종사자 줄을 더하면 합계와 같다', () => {
  const p = page(S), b = rows(p, '#tbody tr');
  assert.equal(b.length, 17 * 6);
  assert.equal(b.reduce((s, r) => s + num(r[4]), 0), num(p.text('empSum'))); assert.equal(num(p.text('fEmp')), num(p.text('empSum')));
});
test('잘못된 DATA는 거부하고 태그는 글자로 나온다', () => {
  rejects(S, (d) => { d.quarters[3] = '2031-1'; }, /2023-3 다음은 2023-4/);
  rejects(S, (d) => { d.regions[0].index[0] = -1; }, /가온 index/);
  noTag(page(S, (d) => { d.regions[0].name = TAG; }));
});
/** 전국 점선 높이와 막대 값 글자 [이름, 값, 기준선 y] */
const bars = (p) => ({ line: Number(p.document.querySelectorAll('#bars line').find((l) => l.attrs['stroke-dasharray']).attrs.y1),
  labels: p.document.querySelectorAll('#bars g').map((g) => { const [v, n] = g.querySelectorAll('text'); return [n.textContent, v.textContent, Number(v.attrs.y)]; }) });
test('좌표: 전국 점선이 막대 값 글자를 지나지 않는다', () => {
  // 눈금 최대 150, 그림 높이 260−22−30=208. 전국 (100×1+110×3)/4=107.5 → y=22+(1−107.5/150)×208=80.93
  // 가 100: 막대 위 y=91.33, 글자는 85.33이라 점선에 걸린다 → 점선보다 5 위인 75.93. 나 110: 77.47−6=71.47이라 그대로
  const p = page(S, (d) => { d = small(d); d.regions[0].index[4] = 100; return d; }), b = bars(p), y = Object.fromEntries(b.labels.map((l) => [l[0], l[2]]));
  assert.ok(Math.abs(b.line - 80.93) < 0.01, String(b.line)); assert.ok(Math.abs(y.가 - 75.93) < 0.01, String(y.가)); assert.ok(Math.abs(y.나 - 71.47) < 0.01, String(y.나));
  // 들어 있는 DATA의 모든 분기: 12px 숫자는 기준선 위 10, 아래 2를 차지한다
  const q = page(S); let n = 0;
  for (const o of q.document.querySelectorAll('#quarter option').map((e) => e.attrs.value)) { q.set('quarter', o); const c = bars(q); for (const [name, , t] of c.labels) { n++; assert.ok(c.line < t - 10 || c.line > t + 2, `${o} ${name}`); assert.ok(t >= 10); } }
  assert.equal(n, 11 * 17); // 고를 수 있는 분기 11개(15−4) × 17곳
});
test('경계: 조사는 4월(2분기)·10월(4분기) 기준만 받는다', () => {
  rejects(S, (d) => { d.surveys[1] = '2023-1'; }, /4월 기준은 "2025-2", 10월 기준은 "2025-4"/);
});
