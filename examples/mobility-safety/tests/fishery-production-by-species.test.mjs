import test from 'node:test'; import assert from 'node:assert/strict';
import { page, rows, num, rejects, TAG, noTag } from './util.mjs';
const S = 'fishery-production-by-species';
const small = (d) => ({ ...d, years: [2024, 2025], species: [
  { name: '가', catch: [10, 15], farm: [0, 5], amount: [100, 90] }, { name: '나', catch: [0, 0], farm: [20, 10], amount: [0, 30] }] });
const choose = (p, v) => { const e = p.document.querySelector(`#chips input[value="${v}"]`); e.checked = true; e.dispatch('change'); };
test('정상: 합계·비중·증감', () => {
  const p = page(S, small);
  // 2025: 15+5+0+10=30, 2024: 10+20=30 → ±0.0%. 위판 120/100 → +20.0%. 비중 20/30=66.7, 10/30=33.3
  assert.equal(p.text('hVal'), '30'); assert.equal(p.text('hDelta'), '전년 대비 ±0.0%'); assert.equal(p.text('kAmtD'), '전년 대비 ▲ 20.0%');
  assert.deepEqual(rows(p, '#vals tbody tr'), [['가', '15', '5', '20', '66.7%', '90'], ['나', '0', '10', '10', '33.3%', '30']]);
  assert.deepEqual(rows(p, '#vals tfoot tr')[0], ['합계', '15', '15', '30', '100.0%', '120']);
  assert.match(p.text('say'), /가장 많이 난 어종 구분은 가, 20천 t\(66\.7%\)/);
});
test('경계: 0에서 0, 0에서 늘어난 값', () => {
  const p = page(S, small); choose(p, 1);
  assert.equal(p.text('hSp'), '나'); assert.equal(p.text('kCatchD'), '두 해 모두 0'); assert.equal(p.text('kAmtD'), '전년 0이라 증감률 없음');
  assert.equal(p.text('hDelta'), '전년 대비 ▼ 50.0%'); assert.match(p.text('say'), /50\.0% 줄었습니다/); // 20→10
});
test('경계: 한 해뿐, 3등분 단수 차이', () => {
  const p = page(S, (d) => ({ ...d, years: [2025], species: ['가', '나', '다'].map((name) => ({ name, catch: [1], farm: [0], amount: [1] })) }));
  assert.equal(p.text('hDelta'), '비교할 전년 없음');
  assert.match(p.text('roundNote'), /99\.9%/); // 33.3×3
  assert.equal(rows(p, '#vals tfoot tr')[0][4], '100.0%');
});
test('들어 있는 DATA: 어종을 더하면 합계와 같다', () => {
  const p = page(S), b = rows(p, '#vals tbody tr'), f = rows(p, '#vals tfoot tr')[0];
  assert.equal(b.length, 7);
  for (const c of [1, 2, 3, 5]) assert.equal(b.reduce((s, r) => s + num(r[c]), 0), num(f[c]));
});
test('잘못된 DATA는 거부하고 태그는 글자로 나온다', () => {
  rejects(S, (d) => { d.years[3] = 2030; }, /빠짐없이/); rejects(S, (d) => { d.species[0].farm.pop(); }, /멸치 farm/);
  noTag(page(S, (d) => { d.species[0].name = TAG; }));
});
test('경계: 연간 집계치의 기준연도와 잠정·확정 구분', () => {
  assert.equal(page(S, small).text('status'), '기준연도 2025년. 마지막 해 값의 잠정·확정 구분: 해당 없음.');
  const p = page(S, (d) => ({ ...small(d), virtual: false, status: '잠정' }));
  assert.match(p.text('status'), /구분: 잠정\.$/); assert.match(p.text('tMeta'), /^2024~2025년 연간\(잠정\)/); assert.equal(p.$('vd').hidden, true);
  assert.match(p.$('app').textContent, /공표 주기는 월이고, 이 화면은 연간 집계치/);
  rejects(S, (d) => { d.virtual = false; }, /'잠정'이나 '확정'/);
});
