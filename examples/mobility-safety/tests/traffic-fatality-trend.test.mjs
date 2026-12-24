import test from 'node:test'; import assert from 'node:assert/strict';
import { page, rows, num, rejects, TAG, noTag } from './util.mjs';
const S = 'traffic-fatality-trend', z = [[0, 0], [0, 0], [0, 0]];
const small = (d) => ({ ...d, firstYear: 2023, types: ['ㄱ', 'ㄴ'], regions: { 한강: [[[10, 10], [10, 10], [30, 10]], [[1, 0], [2, 2], [1, 2]]], 나라: [z, z] } });
test('정상: 사망자·사고·유형 비중', () => {
  const p = page(S, small);
  // 사망 3, 전년 4(5 미만이라 %를 안 씀). 사고 40, 전년 20 → +100.0%. 3/40×100=7.50, 전년 4/20×100=20.00 → −12.50
  assert.equal(p.text('kDeath'), '3'); assert.equal(p.text('kDeathYoy'), '전년 대비 ▼ 1명'); assert.equal(p.text('kAccYoy'), '▲ 100.0% (+20건)');
  assert.equal(p.text('kRate'), '7.50명'); assert.equal(p.text('kRateYoy'), '▼ 12.50명');
  assert.match(p.text('tNote'), /건수의 75\.0%, 사망자의 33\.3%/); // 30/40, 1/3
  assert.match(p.text('kTenL'), /^2023년/); assert.equal(p.text('kTenYoy'), '▲ 2명'); assert.match(p.text('cNote'), /^2025년에 1명 줄어/);
});
test('경계: 사고가 0인 지역, 조사', () => {
  const p = page(S, small); assert.match(p.text('rNote'), /한강이 7\.50명/);
  p.set('region', '나라'); assert.equal(p.text('kRate'), '—'); assert.equal(p.text('kRateYoy'), '비교 불가'); assert.equal(p.text('tSum'), '—');
  assert.doesNotMatch(p.$('app').textContent, /NaN|Infinity/);
  const q = page(S, (d) => { d = small(d); d.regions.나라 = [[[1, 0], [1, 0], [1, 0]], [[1, 0], [1, 0], [1, 0]]]; return d; });
  assert.match(q.text('rNote'), /나라가 100\.00명/);
});
test('경계: 첫 연도 이전으로 나가지 않는다', () => {
  const p = page(S, small); p.document.querySelector('#years button[data-y="2024"]').click();
  assert.equal(p.text('kDeath'), '4'); assert.equal(rows(p, '#yearly tbody tr').length, 2); assert.equal(rows(p, '#yearly tbody tr')[1][2], '—');
});
test('들어 있는 DATA: 지역·유형 합이 전국과 같다', () => {
  const p = page(S), f = rows(p, '#regions tfoot tr')[0], b = rows(p, '#regions tbody tr'), t = rows(p, '#types tbody tr');
  assert.equal(b.length, 7);
  for (const c of [1, 3]) assert.equal(b.reduce((s, r) => s + num(r[c]), 0), num(f[c]));
  assert.equal(t.reduce((s, r) => s + num(r[2]), 0), num(f[3]));
});
test('잘못된 DATA는 거부하고 태그는 글자로 나온다', () => {
  rejects(S, (d) => { d.regions.가온권[1][0][0] = '7'; }, /가온권 2011년 사망자/); rejects(S, (d) => { d.regions.나래권[0].pop(); }, /연도 수/);
  noTag(page(S, (d) => { d.regions[TAG] = d.regions.가온권; }));
});
test('기준: 30일 이내 사망, 경찰에 접수·처리된 사고', () => {
  const b = rows(page(S), '#sources tbody tr');
  assert.match(b[0][2], /30일 이내/); assert.match(b[1][2], /도로에서.*경찰에 접수·처리된/);
});
