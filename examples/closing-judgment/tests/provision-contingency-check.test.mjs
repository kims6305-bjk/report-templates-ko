import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('provision-contingency-check'));
const pick = (p, n, v) => { const e = p.document.querySelectorAll(`input[name="${n}"]`).find((x) => x.value === v); e.checked = true; e.dispatch('change'); };

test('정상: 소송 샘플은 중간값으로 인식', () => {
  const p = page();
  assert.equal(p.text('badge'), '충당부채 인식'); assert.equal(p.text('big'), '400백만원'); // (320+480)/2
  assert.match(p.$('memo').value, /문단 14에 따라 충당부채 400백만원/);
  p.set('max', '481'); assert.equal(p.text('big'), '400.5백만원'); // 801/2
  p.$('tabs').children[2].click();
  assert.equal(p.text('badge'), '우발부채 주석공시'); assert.match(p.text('sub'), /150~260백만원/);
});

test('경계: 금액을 부분 해석하거나 최소·최대를 말없이 바꾸지 않는다', () => {
  for (const [id, v] of [['min', '1만2천'], ['min', '-320'], ['min', ''], ['min', '500'], ['max', '4,80']]) {
    const p = page(); p.set(id, v);
    assert.equal(p.text('badge'), '판정 보류', v); assert.equal(p.text('big'), '—'); assert.doesNotMatch(p.$('memo').value, /인식합니다/);
  }
  const p = page(); p.set('min', '1만2천'); pick(p, 'est', 'no'); // 금액을 쓰지 않으면 판정한다
  assert.equal(p.text('badge'), '우발부채 주석공시'); assert.equal(p.$('min').disabled, true);
});

test('경계: 과거사건이 아니면 우발부채도 아니다', () => {
  const p = page(); pick(p, 'past', 'no'); assert.equal(p.text('badge'), '무조치');
  pick(p, 'past', 'yes'); pick(p, 'ob', 'possible'); assert.equal(p.text('badge'), '우발부채 주석공시'); // 잠재적 의무 + 높음
  pick(p, 'prob', 'remote'); assert.equal(p.text('badge'), '무조치');
});

test('경계: 가장 가능성 높은 금액은 범위 안이어야 한다', () => {
  const p = page(); pick(p, 'meth', 'one'); assert.equal(p.text('badge'), '판정 보류');
  p.set('best', '480'); assert.equal(p.text('big'), '480백만원'); assert.doesNotMatch(p.$('memo').value, /중간값/); assert.match(p.$('memo').value, /조정은 하지 않았습니다/);
  p.set('best', '481'); assert.equal(p.text('badge'), '판정 보류');
});

test('경계: 하나의 의무는 다른 결과를 반영해 조정한 금액을 쓴다 (문단 40)', () => {
  const p = page(); assert.equal(p.$('adjBox').hidden, true); pick(p, 'meth', 'one'); assert.equal(p.$('adjBox').hidden, false);
  p.set('best', '330'); assert.match(p.text('skew'), /위쪽으로 더 넓습니다\(위 150, 아래 10백만원\)/); // 480-330, 330-320
  p.set('best', '470'); assert.match(p.text('skew'), /아래쪽으로 더 넓습니다\(위 10, 아래 150백만원\)/);
  p.set('best', '400'); assert.doesNotMatch(p.text('skew'), /쪽으로/); // 위 80, 아래 80
  p.set('best', '330'); p.set('adj', '390');
  assert.equal(p.text('big'), '390백만원'); assert.equal(p.text('skew'), ''); assert.match(p.text('sub'), /조정한 금액/);
  assert.match(p.$('memo').value, /가장 높은 금액은 330백만원입니다\. 다른 결과를 반영해 조정한 390백만원/);
  assert.match(p.$('memo').value, /충당부채 390백만원을 인식/);
  for (const v of ['481', '319', '-390', '3백']) { p.set('adj', v); assert.equal(p.text('badge'), '판정 보류', v); assert.notEqual(p.text('e-adj'), ''); assert.equal(p.text('big'), '—'); }
  p.set('adj', ''); assert.equal(p.text('big'), '330백만원');
  p.set('adj', '390'); pick(p, 'meth', 'mid'); assert.equal(p.text('big'), '400백만원'); // 중간값이면 조정 칸을 쓰지 않는다
});
