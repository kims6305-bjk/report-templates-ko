import test from 'node:test'; import assert from 'node:assert/strict';
import { page, rows, num, rejects, TAG, noTag } from './util.mjs';
const S = 'film-show-attendance', m = (v) => Array(12).fill(v);
const small = (d) => ({ ...d, movie: { 2024: { 액션: m(10), 기타: m(0) }, 2025: { 액션: [30, 0], 기타: [10, 0] } }, show: { 2024: { 뮤지컬: m(0) }, 2025: { 뮤지컬: [5, 5] } } });
const year = (p, y) => { const e = p.$('y' + y); e.checked = true; e.dispatch('change'); };
test('정상: 마지막 온전한 해로 열리고 전년이 없으면 비교하지 않는다', () => {
  const p = page(S, small);
  assert.equal(p.text('movie'), '120만 명'); assert.match(p.text('movieYoy'), /2023년 자료가 없어/); assert.match(p.text('lead'), /없습니다/); // 10×12, 고른 달 없음
});
test('경계: 집계 중인 해는 같은 기간끼리 견준다', () => {
  const p = page(S, small); year(p, 2025);
  // 1~2월 40, 전년 1~2월 20 → +100.0%. 공연 전년 0
  assert.equal(p.text('movie'), '40만 명'); assert.match(p.text('movieYoy'), /▲ 100\.0% 증가전년 같은 기간 20만 명/); assert.match(p.text('showYoy'), /전년 값이 0/);
  assert.equal(p.text('quarters'), '1분기 (1~2월)102분기집계 전3분기집계 전4분기집계 전'); assert.match(p.text('monthSrc'), /3~12월은 집계 전/);
  // 월평균 20의 1.2배=24 이상은 1월(40)뿐, 40/40=100.0%
  assert.match(p.text('lead'), /^1월 1개월에 누적 관객의 100\.0%/);
  const r = rows(p, '#table tbody tr'); assert.equal(r[0][2], '+300.0'); assert.equal(r[1][2], '−100.0'); assert.equal(r[2][1], '—'); // 40/10, 0/10
  const g = rows(p, '#gMovie tbody tr')[0]; assert.equal(g[0], '액션'); assert.equal(g.at(-1), '−25.0'); // 30/40=75.0, 전년 100.0
});
test('경계: 전년 같은 달이 0이면 증감을 비운다', () => {
  const p = page(S, (d) => { d = small(d); d.movie[2024].액션[0] = 0; return d; }); year(p, 2025);
  assert.equal(rows(p, '#table tbody tr')[0][2], '—');
});
test('들어 있는 DATA: 월을 더하면 연간과 같다', () => {
  const p = page(S), b = rows(p, '#table tbody tr'); assert.equal(b.length, 12);
  assert.equal(b.reduce((s, r) => s + num(r[1]), 0), num(p.text('movie'))); assert.equal(b.reduce((s, r) => s + num(r[3]), 0), num(p.text('show')));
});
test('잘못된 DATA는 거부하고 태그는 글자로 나온다', () => {
  rejects(S, (d) => { d.movie[2023].액션[0] = '1만'; }, /movie 2023년 액션/); rejects(S, (d) => { for (const k of ['movie', 'show']) for (const g in d[k][2023]) d[k][2023][g].pop(); }, /12개월이 필요/);
  noTag(page(S, (d) => { for (const y in d.movie) { d.movie[y] = { [TAG]: d.movie[y].액션 }; } }));
});
