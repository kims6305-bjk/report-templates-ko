import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('npl-recovery-scenarios'));
const rows = (p) => p.$('sens').querySelectorAll('tbody tr').map((r) => r.querySelectorAll('td').map((c) => c.textContent));
/** 세 시나리오를 [회수율, 개월, 비용률]로 채운다 */
const fill = (p, face, rate, s) => { p.set('face', face); p.set('rate', rate); s.forEach((x, i) => ['rec', 'mon', 'cost'].forEach((k, j) => p.set(k + i, x[j]))); };

test('정상: 개월 할인과 순위', () => {
  const p = page();
  fill(p, '100,000,000', '10', [['50', '12', '0'], ['60', '24', '10'], ['40', '0', '5']]);
  // A 5천만 ÷ 1.1 = 45,454,545.5 → 45,454,545. B 1억×0.6×0.9=5,400만 ÷ 1.21 = 44,628,099.2. C 1억×0.4×0.95=3,800만
  assert.equal(p.text('bestV'), '45,454,545원');
  assert.match(p.text('bestLbl'), /A 일시 합의/);
  // 45,454,545 − 44,628,099 = 826,446 (소수: 45,454,545.45 → 45,454,545)
  assert.equal(p.text('gap'), '826,446원');
  assert.match(p.text('aside'), /45\.5%/);
  assert.match(p.text('aside'), /명목 순회수액이 가장 큰 쪽은 B/);
  assert.match(p.text('rank1'), /^2위 · 44\.6백만원/);
  // 민감도 4,6,8,10,12,14,16%
  assert.deepEqual(rows(p).map((r) => r[0]), ['4.0%', '6.0%', '8.0%', '10.0%', '12.0%', '14.0%', '16.0%']);
});

test('경계: 동률은 공동 1위', () => {
  const p = page();
  fill(p, '100,000,000', '8', [['100', '0', '0'], ['100', '0', '0'], ['0', '0', '0']]);
  assert.match(p.text('rank0'), /^공동 1위/);
  assert.match(p.text('rank1'), /^공동 1위/);
  assert.match(p.text('rank2'), /^3위/);
  assert.match(p.text('bestLbl'), /A 일시 합의, B 분할 상환안 \(동률\)/);
});

test('경계: 상한은 받고 넘으면 결과를 비운다', () => {
  const p = page();
  // 1억 ÷ 1.5^20 = 100,000,000 ÷ 3,325.2567 = 30,072.87
  fill(p, '100,000,000', '50', [['100', '240', '0'], ['0', '0', '0'], ['0', '0', '0']]);
  assert.equal(p.text('bestV'), '30,073원');
  for (const [id, v] of [['mon0', '241'], ['mon0', '1.5'], ['rate', '51'], ['rec0', '101'], ['rec0', '150%'], ['cost0', '100.5'], ['face', '0'], ['face', '1만2천'], ['face', '-1'], ['cost1', '']]) {
    fill(p, '100,000,000', '50', [['100', '240', '0'], ['0', '0', '0'], ['0', '0', '0']]);
    p.set(id, v);
    assert.notEqual(p.text('e' + id), '', `${id}=${v}`);
    assert.equal(p.text('bestV'), '—');
    assert.equal(p.$('sens').innerHTML, '');
  }
});

test('경계: 할인율 8.04%는 8%와 구분되고 한 행만 강조', () => {
  const p = page();
  p.set('rate', '8.04');
  const on = p.$('sens').querySelectorAll('tr.base');
  assert.equal(on.length, 1);
  assert.match(on[0].textContent, /^8\.04%/);
  assert.equal(new Set(rows(p).map((r) => r[0])).size, 7);
});

test('작은 채권은 원 단위로 보이고 눈금이 겹치지 않는다', () => {
  const p = page();
  p.set('face', '100,000'); // C 100,000 × 0.71 × 0.91 = 64,610
  assert.match(p.text('unit'), /원\)/);
  const t = p.$('chart').querySelectorAll('text.tick').map((e) => e.textContent);
  assert.equal(new Set(t).size, t.length);
  assert.match(p.$('chart').querySelector('svg').getAttribute('aria-label'), /명목 64,610/);
});

test('회수율이 모두 0이면 비율이나 막대를 만들지 않는다', () => {
  const p = page();
  ['rec0', 'rec1', 'rec2'].forEach((i) => p.set(i, '0'));
  assert.match(p.text('aside'), /모든 시나리오의 순회수액이 0원/);
  assert.equal(p.$('chart').querySelectorAll('rect').length, 0);
});

test('시나리오 이름의 태그는 글자로 남는다', () => {
  const p = page();
  p.set('name0', '<img src=x>'); p.set('rec0', '100'); p.set('mon0', '0');
  assert.match(p.text('bestLbl'), /<img src=x>/);
  assert.equal(p.document.querySelectorAll('img').length, 0);
});
