// 통계 화면 전부: 부품이 최신인지, 양식 왕복, 열마다 반영·오류 안내, 숫자와 기간 읽기
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { check, load, read, tables } from '../check.mjs';
import { engine, inject } from '../build.mjs';

const files = JSON.parse(readFileSync(new URL('../../catalog.json', import.meta.url), 'utf8')).filter((c) => c.topic === '경제·산업 통계').map((c) => new URL('../../' + c.path, import.meta.url));
const js = engine();
test('통계 화면이 있다', () => assert.equal(files.length, 102));
for (const f of files) test(f.pathname.split('/').pop(), () => {
  const h = readFileSync(f, 'utf8');
  assert.equal(inject(h, js), h, 'node paste/build.mjs를 다시 돌리세요');
  assert.ok(check(f).cells > 0);
});
test('기간 표기', () => {
  const { api } = load(files[0]), P = api.PERIOD, v = (k, s) => (P[k].parse(s) || {}).v;
  for (const s of ['2026-01', '2026.1', '2026/01', '2026년1월', '202601', '2026-01-01', 'Jan-26', 'jan2026']) assert.equal(v('month', s), '2026-01', s);
  for (const s of ['2026-Q1', '2026Q1', '2026년1분기', '1Q26', '2026.1Q', '2026.1/4']) assert.equal(v('quarter', s), '2026-Q1', s);
  for (const s of ['2026-01-31', '2026.1.31', '20260131', '2026년1월31일']) assert.equal(v('date', s), '2026-01-31', s);
  for (const [k, s] of [['month', '2026-13'], ['quarter', '2026-Q5'], ['date', '2026-02-30'], ['year', '26'], ['month', '1월'], ['month', 'Abc-26'], ['month', 'anf-26']]) assert.equal(v(k, s), undefined, s);
});
test('칸 읽기: 빈칸과 -를 0으로 바꾸지 않고, 꺾쇠를 막는다', () => {
  const { api: { H } } = load(files[0]), run = (f, raw, o) => { const e = []; const r = f({ raw, at: (m) => e.push(m) }, o); return [r, e.length]; };
  assert.deepEqual(run(H.num, '1,234.5'), [1234.5, 0]); assert.deepEqual(run(H.num, '△12'), [-12, 0]); assert.deepEqual(run(H.num, '', { blank: true }), [null, 0]);
  for (const s of ['', '-', '약 12', '1,23', '#REF!']) assert.equal(run(H.num, s)[1], 1, s);
  assert.equal(run(H.num, '1.5', { int: true })[1], 1); assert.equal(run(H.num, '-1', { min: 0 })[1], 1);
  assert.deepEqual(run(H.text, '<b>"A"</b>'), ['＜b＞”A”＜/b＞', 0]); assert.equal(run(H.text, '__proto__')[1], 1);
});
test('기간 줄: 빠진 달, 거꾸로 된 달', () => {
  const { api: { H } } = load(files[0]), n = (xs, g) => { const e = []; H.periods('month', xs.map((raw) => ({ raw, at: (m) => e.push(m) })), g); return e.length; };
  assert.equal(n(['2025-12', '2026-01']), 0); assert.equal(n(['2025-12', '2026-02']), 1); assert.equal(n(['2025-12', '2026-02'], true), 0); assert.equal(n(['2026-02', '2026-01']), 1); assert.equal(n(['2026-01', '2026-01']), 1);
});
