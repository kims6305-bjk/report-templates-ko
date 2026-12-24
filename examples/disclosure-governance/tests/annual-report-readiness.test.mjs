import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = (r) => open(curated('annual-report-readiness'), r);
const pick = (p, id, v) => { const e = p.document.querySelector(`[data-id="${id}"]`); e.value = v; e.dispatch('change'); };

test('처음 데이터의 가중 진행률', () => {
  // 완료 6×100 + 검토중 5×80 + 작성중 5×40 = 1,200. ÷20 = 60%
  // 사업의 내용: (80+40+0)÷3 = 40%
  const p = page();
  assert.equal(p.text('pct'), '60%'); assert.match(p.text('summary'), /20개 중 완료 6개 · 검토중 5 · 작성중 5 · 미착수 4/);
  assert.match(p.document.querySelector('[data-jump="1"]').textContent, /40%$/);
});
test('하나라도 검토중이면 100%가 아니다', () => {
  const p = page(), ids = p.document.querySelectorAll('select').map((s) => s.getAttribute('data-id'));
  assert.equal(ids.length, 20);
  ids.forEach((id) => pick(p, id, '3')); assert.equal(p.text('pct'), '100%');
  // (19×100 + 80)÷20 = 99%
  pick(p, '0-0', '2'); assert.equal(p.text('pct'), '99%');
  // 사업의 내용 3개 중 하나가 미착수면 200÷3 = 66.66 → 버림 66.6%
  pick(p, '1-0', '0'); assert.match(p.document.querySelector('[data-jump="1"]').textContent, /66\.6%$/);
});
test('파일명 없이 완료한 첨부를 알리고, 넣으면 사라진다', () => {
  const p = page(); assert.equal(p.text('noFile'), '');
  pick(p, '4-1', '3'); assert.match(p.text('noFile'), /1개: 연결감사보고서/);
  const m = p.document.querySelector('[data-memo="4-1"]'); m.value = '가상.pdf'; m.dispatch('input'); assert.equal(p.text('noFile'), '');
});
test('미완료만 볼 때 완료 항목으로 가면 전체를 보인다', () => {
  const p = page(); p.check('onlyOpen'); assert.equal(p.document.getElementById('row-0-0'), null);
  p.document.querySelector('[data-jump="0-0"]').click();
  assert.ok(p.document.getElementById('row-0-0')); assert.equal(p.$('onlyOpen').checked, false);
});
test('메모의 태그는 실행되지 않는다', () => {
  const p = page(), m = p.document.querySelector('[data-memo="0-0"]'); m.value = '"><img src=x>'; m.dispatch('input');
  pick(p, '0-1', '1'); assert.equal(p.document.querySelectorAll('img').length, 0);
});
test('DATA의 가중치와 항목을 바꾸면 범례·진행률이 따라온다', () => {
  // 작성중을 45로: 600 + 400 + 5×45 = 1,225 ÷ 20 = 61.25 → 버림 61.2%
  const p = page([['weight:[0,40,80,100]', 'weight:[0,45,80,100]']]);
  assert.equal(p.text('pct'), '61.2%'); assert.match(p.text('legend'), /작성중 45%/);
});

test('감사의 두 서류가 빠지지 않고, 해당할 때만 내는 서류를 알린다', () => {
  const p = page(); assert.match(p.text('missing'), /감사의 감사보고서/); assert.match(p.text('missing'), /내부감시장치 가동현황에 대한 감사의 평가의견서/);
  assert.match(p.document.querySelector('.limit').textContent, /자기주식 보유에 관한 보고서.*동의서/);
});
