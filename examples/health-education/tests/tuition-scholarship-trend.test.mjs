import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('tuition-scholarship-trend');
const pick = (p, v) => { const r = p.document.querySelector(`input[value=${v}]`); r.checked = true; r.dispatch('change'); };

test('정상: 전체는 가중 평균과 합계', () => {
  const p = open(F);
  assert.equal(p.text('bV'), '495.0'); // 250×0.3 + 600×0.7 = 75+420
  assert.equal(p.text('bD'), '전년 대비 ▲8.3%'); // 전년 240×0.3+550×0.7=457, 38/457=8.315%
  assert.equal(p.text('mF'), '83.1'); // 88×0.3+81×0.7=26.4+56.7
  assert.equal(p.text('mFD'), '▲0.1%p'); // 전년 27+56=83.0
  assert.equal(p.text('mS'), '45.00'); // 15+30
  assert.equal(p.text('mSD'), '▲7.1%'); // 전년 42, 3/42=7.143%
});
test('경계: 줄어든 값은 ▼, 유형을 바꾸면 모두 바뀐다', () => {
  const p = open(F); pick(p, 'pub');
  assert.equal(p.text('bV'), '250.0');
  assert.equal(p.text('bD'), '전년 대비 ▲4.2%'); // 10/240=4.167%
  assert.equal(p.text('mFD'), '▼2.0%p'); // 88-90
  assert.match(p.$('mFD').className, /bad/);
  p.click('reset');
  assert.equal(p.text('bV'), '495.0');
});
test('경계: 변화가 0이면 화살표가 없고, 전년이 0이면 비교하지 않는다', () => {
  const p = open(F, { edit(D) { D.fill.pub = [90, 90]; D.scholarship.pub[8] = 0; } });
  pick(p, 'pub');
  assert.equal(p.text('mFD'), '변동 없음');
  assert.match(p.$('mFD').className, /neu/);
  assert.equal(p.text('mSD'), '비교 불가');
});
test('DATA를 바꾸면 숫자·연도·비중 설명·그래프가 따라온다', () => {
  const p = open(F, { edit(D) {
    D.weight = { pub: 0.5, pri: 0.5 };
    D.tuition = { years: [2031, 2032], pub: [100, 100], pri: [300, 200] };
    D.fields[0].name = '<b>새 계열</b>'; D.fields[0].pub = 123;
  } });
  assert.equal(p.text('bV'), '150.0'); // (100+200)/2
  assert.equal(p.text('bD'), '전년 대비 ▼25.0%'); // 200 → 150
  assert.equal(p.text('rT'), '2031~2032학년도');
  assert.match(p.text('navnote'), /국공립 50%, 사립 50%/);
  assert.match(p.$('grp').textContent, /123/);
  assert.match(p.$('tu').textContent, /2032/);
  assert.equal(p.$('grp').querySelectorAll('b').length, 0);
});
test('틀린 DATA는 결과를 내지 않는다', () => {
  for (const edit of [(D) => { D.weight.pub = 0.2; }, (D) => { D.tuition.pub[0] = null; }, (D) => { D.scholarship.years[3] = 2030; }]) {
    const p = open(F, { edit });
    assert.equal(p.$('view').hidden, true);
    assert.equal(p.text('bV'), '—');
  }
});
