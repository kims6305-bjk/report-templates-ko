import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('ordinary-wage-inclusion-check'));
const amt = (p, i) => p.document.querySelector(`input[data-i="${i}"][data-f="amt"]`);
const type = (p, i, v) => { const e = amt(p, i); e.value = v; e.dispatch('input'); };

test('정상: 판결 이후 기준', () => {
  const p = page();
  // 260만+20만+20만+5만+10만+상여 32.5만 = 3,475,000. ÷209 = 16,626.79 → 16,627
  assert.equal(p.text('sumIn'), '3,475,000원');
  assert.equal(p.text('rate'), '16,627원/시간');
  assert.equal(p.text('daily'), '133,016원'); // 16,627 × 8
  // 연장 16,627×1.5 = 24,940.5 → 24,941, 10시간 249,410
  assert.match(p.text('prem'), /연장근로×1\.524,941원249,410원/);
  // 보류는 가족수당 12만뿐: 3,595,000÷209 = 17,200.96 → 17,201, 차이 574
  assert.match(p.text('holdAlt'), /17,201원 \(\+574원\)/);
});
test('경계: 종전 기준은 고정성 없는 상여를 보류한다', () => {
  const p = page();
  p.set('basis', 'old'); // 3,475,000 − 325,000 = 3,150,000 ÷ 209 = 15,071.8
  assert.equal(p.text('rate'), '15,072원/시간');
  assert.match(p.text('holdTitle'), /2건/);
});
test('2차: 휴일 8시간 초과분은 2.0배이고 초과 시간에만 쓴다고 알린다', () => {
  const p = page();
  // 16,627 × 2 = 33,254, 초과분 10시간 332,540. 8시간 이내는 16,627 × 1.5 = 24,940.5 → 24,941
  assert.match(p.text('prem'), /8시간 이내×1\.524,941원.*8시간 초과분×2\.033,254원332,540원/);
  assert.match(p.text('holNote'), /8시간은 1\.5배, 2시간은 2\.0배/);
  p.set('hours', '208.57'); // 3,475,000 ÷ 208.57 = 16,661.07 → 16,661
  assert.equal(p.text('rate'), '16,661원/시간');
});
test('경계: 잘못된 금액과 시간은 0으로 바꾸지 않고 멈춘다', () => {
  for (const v of ['1만2천', '-5000', '3,5', '', '100.5']) {
    const p = page(); type(p, 0, v);
    assert.equal(p.text('rate'), '—', v);
    assert.notEqual(p.text('ae0'), '');
    assert.equal(amt(p, 0).value, v);
  }
  for (const v of ['0', 'abc', '-209', '301']) {
    const p = page(); p.set('hours', v);
    assert.equal(p.text('rate'), '—', v);
    assert.match(p.text('hoursErr'), /월 기준시간/);
  }
  const p = page(); type(p, 0, 'x'); type(p, 0, '2,600,000');
  assert.equal(p.text('rate'), '16,627원/시간');
});
test('항목명은 글자로만 들어간다', () => {
  const p = page();
  const e = p.document.querySelector('input[data-i="6"][data-f="name"]');
  e.value = '<img src=x>'; e.dispatch('input');
  p.click('addBtn');
  assert.equal(p.document.querySelectorAll('img').length, 0);
  assert.match(p.text('holdList'), /<img src=x>/);
});
