import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('multicultural-birth-marriage');
const small = (D) => {
  D.firstYear = 2023;
  D.regions = { 갑: [[100, 5, 50, 5], [100, 8, 50, 5], [100, 20, 40, 10]], 을: [[300, 15, 60, 6], [300, 12, 60, 6], [300, 40, 60, 0]] };
};
const col = (p, id, i) => p.$(id).querySelectorAll('tr').filter((r) => r.children.length === 6 && r.parentNode.tagName === 'TBODY').map((r) => +r.children[i].textContent.replace(/,/g, ''));
test('정상: 전체 비중은 지역 건수를 더해 나눈다', () => {
  const p = open(F, small);
  assert.equal(p.text('big'), '15.0%');                    // (20+40)/(100+300)
  assert.match(p.text('facts'), /전년 대비▲ 10\.0%p2024년 5\.0%/); // 2024년 20/400
  p.click('mM'); assert.equal(p.text('big'), '10.0%');     // 10/100
});
test('정상: 지역 순서와 전체와의 차이', () => {
  const p = open(F, small); p.set('region', '을');
  assert.equal(p.text('big'), '13.3%');                    // 40/300
  assert.match(p.text('facts'), /▼ 1\.7%p전체 15\.0%/);      // 13.3 − 15.0
  assert.match(p.text('facts'), /2번째2개 지역 중/);
});
test('경계: 쉼표가 어긋난 수, 음수, 빈칸은 계산하지 않고 이유를 적는다', () => {
  const p = open(F, small); p.set('region', '갑');
  for (const v of ['1,2', '-5', '', '1만2천', '1 000', '1.5']) {
    p.set('iT', v);
    assert.equal(p.$('iT').getAttribute('aria-invalid'), 'true', v);
    assert.match(p.text('eT'), /100명 그대로 계산합니다/, v);
    assert.equal(p.text('big'), '20.0%', v);
  }
  p.set('iT', '1,000'); assert.equal(p.text('eT'), ''); assert.equal(p.text('big'), '2.0%'); // 20/1,000
});
test('경계: 다문화가 전체보다 많으면 막고, 같으면 100%다', () => {
  const p = open(F, small); p.set('region', '갑');
  p.set('iX', '101'); assert.match(p.text('eX'), /전체 100명보다 클 수 없습니다/); assert.equal(p.text('big'), '20.0%');
  p.set('iX', '100'); assert.equal(p.text('big'), '100.0%');
});
test('경계: 건수가 0인 지역은 "—"로 두고 나머지를 계산한다', () => {
  const p = open(F, (D) => { small(D); D.regions['갑'][2] = [0, 0, 0, 0]; }); p.set('region', '갑');
  assert.equal(p.text('big'), '—'); assert.doesNotMatch(p.$('bars').innerHTML, /NaN/);
});
test('나이별 건수의 합이 합계와 같다', () => {
  const p = open(F, small);
  assert.equal(col(p, 'age', 1).reduce((a, b) => a + b), 60);
  assert.equal(col(p, 'age', 3).reduce((a, b) => a + b), 340); // 400 − 60
});
test('DATA: 한 해를 바꾸면 요약과 연도표가 따라온다', () => {
  const p = open(F, (D) => { small(D); D.regions['갑'][2][1] = 60; });
  assert.equal(p.text('big'), '25.0%');                    // (60+40)/400
  assert.match(p.text('yr'), /202540010025\.0%/);
});
test('문구: 다른 한 사람이 한국 국적임을 밝히고 확인하지 못한 정의라고 적는다', () => {
  const t = open(F).document.querySelector('footer').textContent;
  assert.match(t, /한 사람이 외국 국적이고 다른 한 사람이 한국 국적이거나/); assert.match(t, /확인하지 못한 가정/);
});
