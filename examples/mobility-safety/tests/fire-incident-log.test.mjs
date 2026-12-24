import test from 'node:test'; import assert from 'node:assert/strict';
import { page, rows, num, rejects, TAG, noTag } from './util.mjs';
const S = 'fire-incident-log', at = (i, v) => Array.from({ length: 12 }, (_, k) => (k === i ? v : 0));
const small = (d) => ({ ...d, regions: ['가', '나'], causes: ['ㄱ', 'ㄴ', '기타'], years: {
  2023: [{ m: at(1, 280), c: [280, 0, 0], d: at(1, 28), k: at(1, 0), w: at(1, 4) }, { m: at(0, 0), c: [0, 0, 0], d: at(0, 0), k: at(0, 0), w: at(0, 0) }],
  2024: [{ m: at(1, 290), c: [100, 100, 90], d: at(1, 29), k: at(1, 3), w: at(1, 2) }, { m: at(0, 0), c: [0, 0, 0], d: at(0, 0), k: at(0, 0), w: at(0, 0) }] } });
test('정상: 윤년 2월과 원인 동률', () => {
  const p = page(S, small);
  // 290건, 전년 280 → 10/280=3.6%. 2024년 2월은 29일이라 290/29=10.0건
  assert.equal(p.text('big'), '290건'); assert.match(p.text('vs'), /▲ 3\.6%.*10건 많다/); assert.match(p.text('say'), /2월로 하루 10\.0건/); assert.match(p.text('say'), /ㄱ, ㄴ, 100건/);
  const c = rows(p, '#cause tbody tr'); assert.deepEqual(c.map((r) => r[1]), ['34.5%', '34.5%', '31.0%']); // 100/290, 90/290
  const l = rows(p, '#led tbody tr');
  assert.equal(l[0][3], '전년 0'); assert.equal(l[1][3], '전년 4');
  assert.deepEqual(l[3].slice(1), ['100', '100', '±0%']); // 29천만원/290건=100만원, 28천만원/280건=100만원
  assert.equal(rows(p, '#season tbody tr')[3][1], '290'); // 겨울 = 1·2·12월
});
test('경계: 발생이 0인 지역', () => {
  const p = page(S, small); p.set('region', '1');
  assert.equal(p.text('say'), '발생 건수가 없다.'); assert.equal(rows(p, '#led tbody tr')[3][1], '—'); assert.equal(rows(p, '#cause tfoot tr')[0][1], '—');
  assert.doesNotMatch(p.$('app').textContent, /NaN|Infinity/);
});
test('경계: 최다 월이 둘이면 둘 다 적는다', () => {
  const p = page(S, (d) => { d = small(d); d.years[2024][0].m = at(1, 145); d.years[2024][0].m[4] = 145; return d; });
  assert.match(p.text('say'), /2월·5월, 각각 145건/);
});
test('들어 있는 DATA: 원인·계절·지역 합이 전체와 같다', () => {
  const p = page(S), n = num(p.text('big')), add = (sel, c) => rows(p, sel).reduce((s, r) => s + num(r[c]), 0);
  assert.ok(n > 0); assert.equal(add('#cause tbody tr', 2), n); assert.equal(add('#season tbody tr', 1), n); assert.equal(add('#reg tbody tr', 1), n); assert.equal(add('#month tbody tr', 1), n);
});
test('잘못된 DATA는 거부하고 태그는 글자로 나온다', () => {
  rejects(S, (d) => { d.years[2025][0].c[0] += 1; }, /2025년 가온: 월별 합/); rejects(S, (d) => { d.years[2024][1].k[0] = -1; }, /2024년 나래 k/);
  noTag(page(S, (d) => { d.regions[0] = TAG; }));
});
test('기준: 72시간 정의를 적고 화면이 정한 기준과 규정의 근거를 나눠 적는다', () => {
  const p = page(S), b = rows(p, '#src tbody tr');
  assert.match(b[2][1], /\(가정\)$/); assert.match(b[3][1], /피해 추정액$/);
  assert.match(p.$('app').textContent, /72시간 안에 숨지면/); assert.match(p.text('assume'), /^이 화면이 정한 기준 사망·부상을.*규정에 없어.*재산피해의 근거.*제18조 제1항/); assert.doesNotMatch(p.text('assume'), /확인하지 못/);
});
