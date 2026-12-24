import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('newlywed-youth-housing-support');
const z = [0, 0, 0, 0];
const small = (D) => {
  D.firstYear = 2024;
  D.regions = [
    { name: '갑', cell: [1, 1], values: [[100, 20, 20, 4, ...z, ...z, ...z], [100, 20, 30, 6, ...z, ...z, ...z]] },
    { name: '을', cell: [2, 1], values: [[80, 0, 0, 0, ...z, ...z, ...z], [80, 0, 0, 0, ...z, ...z, ...z]] },
  ];
};
const age = (p, i) => p.$('ages').querySelector(`[data-age="${i}"]`).click();
test('정상: 이용률, 변화, 신혼부부 비중', () => {
  const p = open(F, small);
  assert.equal(p.text('rate'), '18.0%');                   // (30+6)/(120+80)
  assert.equal(p.text('delta'), '2024년 12.0%에서 6.0%p 올랐습니다.'); // 24/200
  assert.equal(p.text('kNew'), '16.7%');                   // 6/36
  assert.equal(p.text('mapS'), '갑 30.0%로 가장 높고 을 0.0%로 가장 낮습니다.'); // 36/120, 0/80
});
test('경계: 가구가 없는 연령대는 "—"로 나오고 깨지지 않는다', () => {
  const p = open(F, small); age(p, 2);
  assert.equal(p.text('rate'), '—'); assert.equal(p.text('mapS'), '이 연령대에는 가구가 없습니다.');
  assert.doesNotMatch(p.$('map').outerHTML + p.$('chart').outerHTML, /NaN|Infinity/);
});
test('경계: 이용이 모두 0이면 막대가 깨지지 않는다', () => {
  const p = open(F, (D) => { small(D); D.regions[0].values.forEach((v) => { v[2] = 0; v[3] = 0; }); });
  assert.equal(p.text('mapS'), '모든 지역이 0.0%로 같습니다.');
  assert.equal(p.text('kNew'), '—');
  for (const i of p.$('map').querySelectorAll('i')) assert.equal(i.style.width, '0.00%');
});
test('경계: 연도를 겹치게 고르면 옮긴 사실을 알린다', () => {
  const p = open(F); p.set('from', '2025');
  assert.equal(p.$('from').value, '2024');
  assert.match(p.text('msg'), /시작을 2024년으로 바꿨습니다/);
  p.set('to', '2020');
  assert.equal(p.$('from').value, '2019');
  assert.match(p.text('msg'), /시작을 2019년으로 옮겼습니다/);
  p.click('reset'); assert.equal(p.text('msg'), '');
});
test('DATA: 값을 바꾸면 표, 순위, 문장이 따라온다', () => {
  const p = open(F, (D) => { small(D); D.regions[1].values[1][2] = 60; });
  assert.equal(p.text('rate'), '48.0%');                   // (36+60)/200
  assert.match(p.text('mapS'), /^을 75\.0%로 가장 높고/);     // 60/80
  assert.match(p.$('rows').children[0].textContent, /^을/);
});
test('문구: 청년 나이 범위는 DATA를 따르고 청년기본법 정의와 함께 적는다', () => {
  assert.equal(open(F).text('ageSpan'), '19~39세');
  assert.match(open(F).document.querySelector('footer').textContent, /청년기본법의 청년은 19~34세/);
  assert.equal(open(F, (D) => { D.ages[3] = '30~34세'; }).text('ageSpan'), '19~34세');
});
