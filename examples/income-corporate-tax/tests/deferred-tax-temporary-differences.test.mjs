import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('deferred-tax-temporary-differences'));
const cellIn = (p, row, f) => p.document.querySelectorAll('#rows tr')[row].querySelector(`[data-f="${f}"]`);
const type = (e, v) => { e.value = v; e.dispatch('input'); };

test('정상: 샘플 7개 항목, 세율 24.2%', () => {
  const p = page();
  // 차감: 대손 150,000,000 + 상각 180,000,000 + 퇴직 820,000,000 + 보증 140,000,000 = 1,290,000,000 → ×24.2% = 312,180,000
  // 가산: 미수수익 95,000,000 + 토지 600,000,000 + 선급 30,000,000 = 725,000,000 → ×24.2% = 175,450,000
  assert.equal(p.text('dtaV'), '312,180,000');
  assert.equal(p.text('dtlV'), '175,450,000');
  assert.equal(p.text('netV'), '136,730,000'); // 312,180,000 − 175,450,000
  assert.equal(p.text('cDed'), '4건');
  // 자산−부채 장부: 9,175,000,000 − 960,000,000 = 8,215,000,000 / 세무: 8,780,000,000 − 0
  assert.equal(p.text('fBook'), '8,215,000,000');
  assert.equal(p.text('fTax'), '8,780,000,000');
  assert.equal(p.text('fDiff'), '-565,000,000'); // 8,215 − 8,780 = 725 − 1,290 (백만)
});

test('경계: 항목별 반올림 뒤 더한다(표 합 = 합계)', () => {
  const p = page();
  while (p.document.querySelectorAll('.del').length) p.document.querySelector('.del').click();
  assert.equal(p.text('netK').startsWith('이연법인세 없음'), true);
  for (const i of [0, 1]) { p.click('addBtn'); type(cellIn(p, i, 'tax'), '15'); }
  p.set('rate', '10');
  // 항목마다 15 × 10% = 1.5 → 2. 합계 2+2 = 4 (한꺼번에 계산하면 3)
  assert.equal(p.text('dtaV'), '4');
  assert.equal(p.text('fDta'), '4');
});

test('경계: 글자·빈칸·150% 는 이유를 알리고 결과를 비운다', () => {
  for (const bad of ['1만2천', '', 'abc', '1,2', '1.5']) {
    const p = page(); type(cellIn(p, 0, 'book'), bad);
    assert.equal(p.text('netV'), '—', bad);
    assert.notEqual(p.text('eb0'), '', bad);
    assert.equal(p.get('tsv()'), null);
  }
  const p = page(); 
  for (const bad of ['150', '-5', '24.25', '24.2abc', '']) { p.set('rate', bad); assert.equal(p.text('netV'), '—', bad); assert.notEqual(p.text('rateErr'), ''); }
  p.set('rate', '24.2'); assert.equal(p.text('netV'), '136,730,000');
});

test('경계: 같은 금액이면 차이 없음, 항목 이름은 수식이 되지 않는다', () => {
  const p = page();
  type(cellIn(p, 0, 'tax'), '4,850,000,000');
  assert.match(p.document.querySelectorAll('#rows tr')[0].querySelector('.cls').textContent, /차이 없음/);
  type(cellIn(p, 0, 'name'), '=HYPERLINK("x")\t<b>');
  assert.equal(p.get('tsv()').split('\n')[1].split('\t')[0], '\'=HYPERLINK("x") <b>');
});
