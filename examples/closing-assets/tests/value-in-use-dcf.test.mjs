import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';

const go = (cf, r, g, cv) => {
  const s = open(curated('value-in-use-dcf'));
  cf.forEach((v, i) => s.set('cf' + i, v));
  s.set('r', r); s.set('g', g); s.set('cv', cv);
  return s;
};
const flat = ['100', '100', '100', '100', '100'];

test('정상: 매년 100, 할인율 10%, 성장률 0%', () => {
  // 영구연금 100 ÷ 0.1 = 1,000.0. 장부 1,200 → 손상 200.0 (200/1200 = 16.7%)
  const s = go(flat, '10', '0', '1,200');
  assert.equal(s.text('viu'), '1,000.0억원');
  assert.match(s.text('verdict'), /사용가치 기준 손상차손 200\.0억원 · 장부금액의 16\.7%/);
  assert.match(s.text('verdict'), /순공정가치/);
  // 100/1.1=90.9, /1.21=82.6, /1.331=75.1, /1.4641=68.3, /1.61051=62.1 → 합 379.0, 잔존 1,000−379.0=621.0
  const pv = s.$('pvrow').children.map((c) => c.textContent);
  assert.deepEqual(pv, ['현재가치', '90.9', '82.6', '75.1', '68.3', '62.1', '621.0']);
  // 민감도: 할인율 11% → 100/0.11 = 909.1, 장부 대비 −290.9
  assert.match(s.$('grid').querySelectorAll('tr')[2].textContent, /909\.1−290\.9/);
});

test('경계: 사용가치 = 장부금액이면 손상이 아니고, 0.1 많으면 손상', () => {
  assert.match(go(flat, '10', '0', '1000').text('verdict'), /장부금액 이상 · 여유 0\.0억원/);
  assert.match(go(flat, '10', '0', '1000.1').text('verdict'), /손상차손 0\.1억원/);
});

test('경계: 할인율 = 성장률이면 표와 막대를 모두 비운다', () => {
  const s = go(flat, '4', '4', '1000');
  assert.match(s.text('err'), /할인율이 영구성장률보다/);
  assert.equal(s.text('viu'), '—억원');
  assert.equal(s.text('tv'), '—');
  assert.equal(s.text('grid'), '');
});

test('사용가치가 음수면 손상은 장부금액까지만', () => {
  // 1년차 −5,000 ÷ 1.1 = −4,545.5. 나머지는 1,000 − 90.9 = 909.1 → 합 −3,636.4
  const s = go(['-5000', '100', '100', '100', '100'], '10', '0', '1000');
  assert.equal(s.text('viu'), '-3,636.4억원');
  assert.match(s.text('verdict'), /손상차손 1,000\.0억원 · 장부금액의 100\.0%/);
});

test('잘못된 입력은 0으로 보지 않는다', () => {
  for (const [id, v] of [['cf0', ''], ['cf1', '1만2천'], ['cf4', '-10'], ['cv', ''], ['cv', '0'], ['cv', '-5'], ['cf2', '1.25']]) {
    const s = go(flat, '10', '0', '1000');
    s.set(id, v);
    assert.notEqual(s.text('e-' + id), '', id + v);
    assert.equal(s.text('viu'), '—억원');
    assert.match(s.text('verdict'), /결과를 내지 않았습니다/);
  }
});
