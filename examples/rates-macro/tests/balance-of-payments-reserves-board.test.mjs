import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('balance-of-payments-reserves-board');
const row = (p, k) => p.document.querySelector(`#tb tr[data-r="${k}"]`).textContent;
const type = (p, k, v) => { p.$('f_' + k).value = v; p.$('f_' + k).dispatch('input'); };

test('정상: 경상수지는 네 항목의 합', () => {
  const p = open(F);
  assert.equal(p.text('caVal'), '417.5'); // 459.0 − 157.0 + 123.0 − 7.5
  assert.match(p.text('caSum'), /582\.0 − .*164\.5 = 417\.5/); // 459+123, 157+7.5
  assert.match(p.text('caDelta'), /▼ 317\.5 흑자축소/); // 417.5 − 735.0
  assert.match(p.text('fxDelta'), /▲ 51\.3 \(\+0\.40%\)/); // 12791.4 − 12740.1, ÷12740.1 = 0.4027%
});
test('DATA를 바꾸면 요약·막대·표가 따라온다', () => {
  const p = open(F, { change: (d) => { d.goods[23] = -100; d.services[23] = 0.1; d.primary[23] = 0.2; d.secondary[23] = 0; } });
  assert.equal(p.text('caVal'), '−99.7'); // −100 + 0.1 + 0.2
  assert.equal(p.text('caState'), '적자');
  assert.match(row(p, 'ca'), /−99\.7 적자735\.0▼ 834\.7 적자전환/); // −99.7 − 735.0
  assert.match(p.text('bars'), /경상수지−99\.7적자/);
  assert.match(row(p, 'secondary'), /0\.0 균형/);
});
test('경계: 입력한 값만 바뀌고 잘못된 값은 직전 값을 쓴다', () => {
  const p = open(F);
  type(p, 'goods', '-1,000.5');
  assert.equal(p.text('caVal'), '−1,042.0'); // −1000.5 − 157 + 123 − 7.5
  assert.match(p.text('caMeta'), /직접 입력 포함/);
  for (const bad of ['', '백', '12,3', '1만2천', '150%', '1.25', '9999']) { type(p, 'goods', bad); assert.match(p.text('e_goods'), /직전 값 −1,000\.5 사용 중/, bad); assert.equal(p.text('caVal'), '−1,042.0'); }
  type(p, 'reserves', '-3'); assert.match(p.text('e_reserves'), /직전 값 12,791\.4/); assert.equal(p.text('fxVal'), '12,791.4');
  type(p, 'goods', '459'); assert.match(p.text('caMeta'), /가상 값/); assert.equal(p.text('caVal'), '417.5');
});
test('경계: 합이 정확히 0이면 균형, 전월 0에서 오르면 흑자전환', () => {
  const p = open(F, { change: (d) => { d.goods[23] = 0.3; d.services[23] = -0.1; d.primary[23] = -0.2; d.secondary[23] = 0; d.goods[22] = 0; d.services[22] = -5; } });
  assert.equal(p.text('caVal'), '0.0'); assert.equal(p.text('caState'), '균형'); assert.match(p.text('caDelta'), /흑자소멸/);
  assert.match(row(p, 'goods'), /▲ 0\.3 흑자전환/); assert.match(row(p, 'services'), /▲ 4\.9 적자축소/);
});
test('경계: 월을 바꾸면 1년 전 비교와 13개월 표가 연도를 넘는다', () => {
  const p = open(F); p.set('month', '12');
  assert.match(p.text('caMeta'), /^2025\.11/);
  const r = p.document.querySelectorAll('#mb tr'); assert.equal(r.length, 13); assert.match(r[12].textContent, /^2024\.11/);
});
