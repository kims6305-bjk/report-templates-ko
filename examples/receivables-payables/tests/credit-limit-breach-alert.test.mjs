import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('credit-limit-breach-alert'));
const cell = (p, id, c) => p.$('r' + id).querySelector(c).textContent;

test('정상: 샘플 8곳의 초과·근접·상향 제안', () => {
  const p = page();
  // 초과: B 270+60-300=30, E 880+200-1000=80, G 395+50-400=45 → 3곳 155
  assert.match(p.text('kOverN'), /^3곳/);
  assert.match(p.text('kOverAmt'), /^155백만원/);
  // 근접(80~100%): A 400/500=80%, D 180/200=90%
  assert.equal(p.text('kNearN'), '2곳');
  // 예상 합계 400+330+530+180+1080+60+445+470=3,495, 한도 3,950 → 88.48%
  assert.equal(p.text('kTotPct'), '88.5%');
  // 상향: B 330/0.9=366.7 → +70, E 1080/0.9=1200 → +200, G 445/0.9=494.4 → +100
  assert.equal(cell(p, 2, '.c-up'), '+70');
  assert.equal(cell(p, 5, '.c-up'), '+200');
  assert.equal(cell(p, 7, '.c-nl'), '500');
  assert.equal(p.text('kUp'), '+370');
});

test('경계: 한도와 같으면 초과가 아니고 1 넘으면 초과', () => {
  const p = page();
  p.set('ord1', '180'); // 320+180=500, 한도 500
  assert.equal(cell(p, 1, '.c-st'), '근접');
  p.set('ord1', '181');
  assert.equal(cell(p, 1, '.c-st'), '초과');
  assert.equal(cell(p, 1, '.c-over'), '1');
  // 목표 90%와 정확히 같은 D(180/200)는 제안이 없다
  assert.equal(cell(p, 4, '.c-up'), '—');
});

test('경계: 한도 0', () => {
  const p = page();
  p.set('lim1', '0'); // 잔액 400이 모두 초과. 400/0.9=444.4 → 450
  assert.equal(cell(p, 1, '.c-pct'), '—');
  assert.equal(cell(p, 1, '.c-over'), '400');
  assert.equal(cell(p, 1, '.c-up'), '+450');
  p.set('bal1', '0'); p.set('ord1', '0');
  assert.equal(cell(p, 1, '.c-st'), '정상');
});

test('잘못된 입력은 0으로 바꾸지 않고 합계에서 뺀다', () => {
  const p = page();
  for (const v of ['', '1만2천', '-5', '1,5', '1 000', '1e3']) {
    p.set('bal2', v);
    assert.notEqual(p.text('ebal2'), '', v);
    assert.equal(cell(p, 2, '.c-exp'), '—', v);
    assert.match(p.text('kBad'), /1곳/, v);
    assert.match(p.text('kOverN'), /^2곳/, v);
  }
  p.set('bal2', '1,200'); // 1200+60-300=960
  assert.equal(cell(p, 2, '.c-over'), '960');
});

test('기준 칸이 틀리면 결과를 내지 않는다', () => {
  const p = page();
  p.set('nearTh', '150');
  assert.match(p.text('eNear'), /1~100/);
  assert.equal(p.text('kOverN'), '—');
  assert.equal(p.text('kUp'), '—');
});

test('거래처 추가·삭제와 이름의 태그', () => {
  const p = page();
  p.click('addRow');
  p.set('n9', '<img src=x onerror=alert(1)>'); p.set('lim9', '10'); p.set('bal9', '11');
  assert.match(p.text('kOverList'), /<img/);
  p.click('addRow'); // 표를 다시 그려도 글자로 남는다
  assert.equal(p.document.querySelectorAll('img').length, 0);
  assert.equal(p.$('n9').value, '<img src=x onerror=alert(1)>');
  p.$('r9').querySelector('.del').click();
  assert.match(p.text('kOverN'), /^3곳/);
});
