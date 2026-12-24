import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('city-bus-headway');
// 첨두 1시간, 비첨두 3시간. 갑시 노선 하나는 두 해, 하나는 2025년 신설. 을군은 간격이 짧아짐
const mk = () => ({ years: [2024, 2025], types: ['간선', '지선'], peakHours: 1, offHours: 3, longGap: 20, regions: [
  { n: '갑시', r: [[0, 60, [6, 6], [3, 3]], [1, 60, [0, 3], [0, 2]]] },
  { n: '을군', r: [[0, 60, [3, 6], [2, 3]]] }] });
const typeRows = (s) => s.document.querySelectorAll('#type tr').slice(1).map((r) => r.children.map((c) => c.textContent));

test('정상: 배차 간격 = 왕복 시간 ÷ 대수, 시간 가중 평균', () => {
  const s = open(F, { edit: mk });
  s.set('fR', '0');
  // 2024: 첨두 60/6=10, 비첨두 60/3=20 → (10×1+20×3)/4 = 17.5
  // 2025: 첨두 (10+20)/2=15, 비첨두 (20+30)/2=25 → (15+75)/4 = 22.5
  assert.equal(s.text('hV'), '22.5분');
  assert.match(s.text('hD'), /2024년 17\.5분에서 ▲ 5\.0분 길어졌습니다/);
  assert.match(s.text('facts'), /노선 수1에서 2개 ▲ 1개운행 대수6에서 9대 ▲ 3대노선당 대수6\.0에서 4\.5대 ▼ 1\.5대/);
  assert.match(s.text('pS'), /갑시는 첨두 15\.0분, 비첨두 25\.0분으로 10\.0분 벌어집니다/);
  assert.match(s.text('hrs'), /첨두 1시간, 비첨두 3시간/);
});
test('정상: 전체 평균, 변화율 정렬, 20분 이상 노선 비중', () => {
  const s = open(F, { edit: mk });
  // 2025 노선별: 17.5, 27.5(=(20+90)/4), 17.5 → 평균 20.8333 → 20.8. 2024: 17.5, 27.5 → 22.5
  assert.equal(s.text('hV'), '20.8분');
  assert.match(s.text('dS'), /20분 이상인 노선은 1개로 전체의 33\.3%.*2024년에는 1개, 50\.0%/);
  // 갑시 22.5/17.5 = +28.6%, 을군 17.5/27.5 = -36.4%
  assert.match(s.text('cS'), /가장 높은 곳은 갑시, \+28\.6%/);
  assert.match(s.text('rS'), /노선이 늘어난 1개 지역 가운데 배차 간격이 짧아진 곳은 없습니다/);
});
test('경계: 그해에 없던 유형은 신규, 시작 연도에 노선이 없던 지역은 비교 불가', () => {
  let s = open(F, { edit: mk });
  // 지선은 2025년에 처음: 첨두 20, 비첨두 30, 평균 27.5
  assert.deepEqual(typeRows(s)[1], ['지선', '1', '3', '20.0', '30.0', '10.0', '27.5', '신규']);
  s = open(F, { edit: () => { const d = mk(); d.regions.push({ n: '병시', r: [[1, 30, [0, 1], [0, 1]]] }); return d; } });
  s.set('fR', '2');
  assert.equal(s.text('hV'), '30.0분');                 // 30분 ÷ 1대
  assert.match(s.text('hD'), /운행 노선이 없어 비교할 수 없습니다/);
  assert.doesNotMatch(s.text('view'), /NaN|Infinity|null/);
});
test('경계: 첨두만 0대, 소수 대수, 왕복 0분은 계산하지 않는다', () => {
  const err = (f) => open(F, { edit: () => { const d = mk(); f(d.regions[0].r[0]); return d; } }).text('dataErr');
  assert.match(err((x) => { x[2][1] = 0; }), /2025년: 첨두와 비첨두 중 한쪽만 0대/);
  assert.match(err((x) => { x[2][1] = 1.5; }), /대수는 정수/);
  assert.match(err((x) => { x[1] = 0; }), /왕복 시간이 0분/);
});
test('DATA: 기준 간격과 연도를 바꾸면 문구가 따라온다', () => {
  const s = open(F, { edit: () => { const d = mk(); d.longGap = 15; d.years = [2030, 2031]; d.regions[1].n = '<u>을</u>'; return d; } });
  assert.match(s.text('dS'), /15분 이상인 노선은 3개로 전체의 100\.0%.*2030년/);
  assert.match(s.text('hT'), /2031년/);
  assert.ok(s.text('regions').includes('<u>을</u>'));
});
