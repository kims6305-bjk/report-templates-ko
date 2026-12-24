import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('corporate-funding-spread');
test('정상: 스프레드와 전월 대비', () => {
  const p = open(F);
  // CP 7.95-국고 5.85=2.10%p=210bp. 전월 7.65-5.70=195bp → +15bp
  assert.equal(p.text('heroVal'), '210'); assert.match(p.text('heroChg'), /▲ 15bp 전월 대비 \(전월 195bp\)/);
  p.document.querySelector('[data-t="bbbMinus"]').click(); assert.equal(p.text('heroVal'), '585'); // 11.70-5.85
});
const D = () => ({ start: '2028-01', gov3y: [5, 6], aaMinus: [5, 5.5], bbbMinus: [9, null], cp91: [6, 6.5], loanLarge: [100, 90.5], loanSme: [300, 309.4] });
test('DATA 교체: 윤년 말일, 음수 스프레드, 짧은 자료', () => {
  const p = open(F, D());
  assert.equal(p.text('asof'), '2028-02-29');
  assert.equal(p.text('heroVal'), '50'); assert.match(p.text('heroChg'), /▼ 50bp/); // 6.5-6=50, 6-5=100
  p.document.querySelector('[data-t="aaMinus"]').click(); assert.equal(p.text('heroVal'), '−50'); // 5.5-6
  // 90.5+309.4=399.9, 전월 400 → -0.1. 대기업 -9.5, 중소 +9.4
  assert.match(p.text('loanSide'), /▼ 0\.1조원중소기업▲ 9\.4조원대기업▼ 9\.5조원/);
  assert.equal(p.text('csvBtn'), '2개월 전체 CSV 저장');
  assert.ok(p.document.querySelectorAll('.period button').every((b) => b.disabled));
});
test('경계: 빈 달(null)은 0이 아니라 줄표', () => {
  const p = open(F, D()); p.document.querySelector('[data-t="bbbMinus"]').click();
  assert.equal(p.text('heroVal'), '—'); assert.doesNotMatch(p.document.innerHTML.replace(/<script>[\s\S]*<\/script>/, ''), /NaN|Infinity/);
});
test('CSV: 음수는 숫자 그대로, 빈 달은 빈칸, 수식으로 시작하는 글자 칸 없음', () => {
  const p = open(F, D()); p.click('csvBtn');
  const rows = p.blobs[0].replace('\uFEFF', '').trim().split('\r\n').map((r) => r.split(','));
  assert.equal(rows.length, 3); assert.deepEqual(rows[2], ['2028-02-29', '6.00', '5.50', '', '6.50', '-50', '', '50', '90.5', '309.4', '399.9']);
  rows.flat().forEach((c) => { if (/^[=+@-]/.test(c)) assert.match(c, /^-\d+(\.\d+)?$/); });
});
test('경계: 길이가 다르면 멈춘다', () => {
  const d = D(); d.cp91 = [6]; const p = open(F, d);
  assert.match(p.text('dataErr'), /cp91의 달 수가 다름/); assert.equal(p.text('heroVal'), '—');
});
