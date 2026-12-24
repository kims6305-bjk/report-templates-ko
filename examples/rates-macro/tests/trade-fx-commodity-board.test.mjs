import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('trade-fx-commodity-board');

test('정상: 무역수지와 증감률', () => {
  const p = open(F);
  assert.match(p.text('kpis'), /2026년 11월 무역수지흑자\+217억 달러수출 4,494수입 4,277/); // 4494 − 4277
  assert.match(p.text('kpis'), /3,508\.6원2026-11-11 대비 \+22\.4 \(\+0\.6%\)/); // 22.4÷3486.2 = 0.643%
  p.document.querySelector('.seg [data-m="6"]').click();
  // 6개월(×7 하기 전) 수출 640+592+638+655+628+642=3795, 수입 571+569+590+596+603+611=3540, 차 255×7 = 1785
  assert.match(p.text('rangeTxt'), /2026년 6월 ~ 2026년 11월 누적 무역수지 \+1,785억 달러/);
});
test('DATA를 바꾸면 요약·그래프·표·CSV가 따라온다', () => {
  const p = open(F, { change: (d) => { const t = d.trade; t.exports[23] = 100; t.imports[23] = 350; d.commodities[0] = { ...d.commodities[0], name: '=합', now: 90, prev: 120 }; } });
  assert.match(p.text('kpis'), /적자−250억 달러/);
  assert.match(p.text('chart'), /수출 100/); assert.match(p.text('readout'), /수지 −250/);
  assert.match(p.document.querySelector('#cmT tbody tr').textContent, /=합달러\/배럴90\.0120\.0−25\.0%/); // 90÷120
  p.click('csvBtn');
  const csv = p.blobs[0];
  assert.match(csv, /2026-11,100,350,-250\r\n/); assert.match(csv, /\r\n'=합,/); assert.match(csv, /,90,120,-25,/);
});
test('경계: 수지 0은 균형, 비교값 0과 음수는 증감률 없음', () => {
  const p = open(F, { change: (d) => { d.trade.exports[23] = d.trade.imports[23] = 500; d.commodities[0].prev = 0; d.commodities[1].prev = -10; } });
  assert.match(p.text('kpis'), /무역수지균형±0억 달러/);
  const r = p.document.querySelectorAll('#cmT tbody tr').map((x) => x.textContent);
  assert.match(r[0], /0\.0—2026/); assert.match(r[1], /−10—2026/);
});
test('경계: 1월로 넘어가도 월 이름이 맞고, 태그는 글자로만', () => {
  const p = open(F, { change: (d) => { d.trade.months = Array.from({ length: 24 }, (_, i) => `${2025 + Math.floor((i + 1) / 12)}-${String((i + 1) % 12 + 1).padStart(2, '0')}`); d.fx.rows[0].name = '<img src=x>'; } });
  assert.match(p.text('asof'), /수출입 2027년 1월/);
  assert.equal(p.document.querySelectorAll('img').length, 0);
  p.$('chart').dispatch('keydown', { key: 'ArrowLeft' });
  assert.match(p.text('readout'), /^2026년 12월/);
});
test('경계: 자료가 24개월보다 짧으면 그리지 않는다', () => {
  const p = open(F, { change: (d) => { for (const k of ['months', 'exports', 'imports']) d.trade[k] = d.trade[k].slice(1); } });
  assert.match(p.text('bad'), /23개입니다\(24개 이상/);
});
