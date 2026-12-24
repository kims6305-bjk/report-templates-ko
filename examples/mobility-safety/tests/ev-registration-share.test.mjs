import test from 'node:test'; import assert from 'node:assert/strict';
import { page, rows, num, rejects, TAG, noTag } from './util.mjs';
const S = 'ev-registration-share';
const small = (d) => ({ ...d, periods: ['2024', '2025', '2026.11'], fuels: ['휘발유', '전기차'], ev: 1, regions: [
  { name: '가', series: [[900, 900, 900], [100, 100, 300]], prev: [900, 200] },
  { name: '나', series: [[0, 0, 0], [0, 0, 0]], prev: [0, 0] }] });
test('정상: DATA를 바꾸면 지표와 표가 따라온다', () => {
  const p = page(S, small);
  // 300/(900+300)=25.00%, 전월 200/1100=18.18%, 차 6.82%p
  assert.equal(p.text('kShare'), '25.00%');
  assert.match(p.text('kShareD'), /18\.18% → ▲ 6\.82%p/);
  // 순증 300-200=100, 100/200=50.0%, 연말 대비 300-100=200
  assert.equal(p.text('kNet'), '▲ 100대'); assert.match(p.text('kNetD'), /▲ 50\.0%/); assert.match(p.text('kEvD'), /2025년 말 대비 ▲ 200대/);
  assert.deepEqual(rows(p, '#sido tbody tr')[0], ['1', '가', '25.00%', '▲ 6.82%p', '300', '▲ 100', '1,200']);
  assert.match(p.text('tblNote'), /가장 높은 곳 가 25\.00%/);
});
test('경계: 등록이 0인 지역은 비율을 내지 않는다', () => {
  const p = page(S, small); p.set('region', '1');
  assert.equal(p.text('kShare'), '—'); assert.match(p.text('kNetD'), /전월 값이 0/); assert.equal(p.text('kNet'), '±0대');
});
test('경계: 전기차가 줄면 방향도 바뀐다', () => {
  const p = page(S, (d) => { d = small(d); d.regions[0].series[1][2] = 100; return d; });
  // 100-200=-100, -50.0%
  assert.equal(p.text('kNet'), '▼ 100대'); assert.match(p.text('kNetD'), /▼ 50\.0%/);
});
test('들어 있는 DATA: 지역을 더하면 전국 줄과 같다', () => {
  const p = page(S), b = rows(p, '#sido tbody tr'), f = rows(p, '#sido tfoot tr')[0];
  assert.equal(b.length, 17);
  for (const c of [4, 6]) assert.equal(b.reduce((s, r) => s + num(r[c]), 0), num(f[c]));
});
test('잘못된 DATA는 거부하고 태그는 글자로 나온다', () => {
  rejects(S, (d) => { d.regions[0].prev[0] = '1만2천'; }, /가온 prev/);
  rejects(S, (d) => { d.regions[1].series[0][0] = -5; }, /나래 휘발유/);
  noTag(page(S, (d) => { d.regions[0].name = TAG; }));
});
