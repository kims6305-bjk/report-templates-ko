import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('housing-orders-unsold-trend');
const small = (D) => {
  D.asOf = [2026, 1]; D.years = [2024, 2025];
  const r = (name, unsold, startsYtd, completionsYtd) => ({ name, unsold, completedUnsold: [10, 10], orders: [200, 150], starts: [100, 90], completions: [80, 70], startsYtd, completionsYtd });
  D.regions = [r('갑', [100, 150], [10, 8], [5, 9]), r('을', [0, 50], [10, 2], [5, 1])];
};
test('정상: 전체는 지역 합이고 누계는 전년 같은 기간과 비교한다', () => {
  const p = open(F, small);
  assert.equal(p.text('hV'), '200'); assert.equal(p.text('hD'), '▲ 100.0%');   // 100 → 200
  assert.equal(p.text('sO'), '300'); assert.equal(p.text('sOD'), '▼ 25.0%');   // 400 → 300
  assert.equal(p.text('sSD'), '▼ 50.0%');                                      // 20 → 10
});
test('경계: 전년 값이 0이면 "—", 변화가 0이면 화살표가 없다', () => {
  const p = open(F, small); p.set('rg', '을');
  assert.equal(p.text('hD'), '—');
  assert.equal(p.text('sAD'), '0.0%');
  assert.equal(p.$('sAD').className.trim(), 'd');
});
test('경계: 1월 기준이면 누계를 "1월"로 적고 준공·착공이 같으면 같다고 적는다', () => {
  const p = open(F, small);
  assert.equal(p.text('prevM'), '2025년 1월');
  assert.match(p.text('gap'), /^2026년 1월 준공은 10호, 착공은 10호로 같습니다\./);  // 9+1, 8+2
  p.set('rg', '갑'); assert.match(p.text('gap'), /준공이 1호 많습니다/);
  p.set('rg', '을'); assert.match(p.text('gap'), /준공이 1호 적습니다/);
});
test('DATA: 지역 값을 바꾸면 막대 순서와 전체가 따라온다', () => {
  const p = open(F, (D) => { D.regions[0].unsold = [10, 9999]; });
  assert.equal(p.$('bars').querySelector('.pick').getAttribute('data-k'), '가온');
  assert.equal(p.text('hV'), (9999 + 963 + 205 + 318 + 851 + 688 + 552 + 321 + 374 + 246).toLocaleString('ko-KR'));
});
test('기준 연도 누계는 연간 그래프에 섞이지 않는다', () => {
  const p = open(F, small);
  assert.doesNotMatch(p.$('trend').innerHTML, />2026</);
  assert.match(p.$('trend').innerHTML, />2025</);
});
