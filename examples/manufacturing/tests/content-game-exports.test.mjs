import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('content-game-exports');
const pick = (s, i) => s.$('filter').querySelector(`button[data-i="${i}"]`).click();

test('정상: 게임 2025년', () => {
  const s = open(F);
  assert.equal(s.text('heroVal'), '640');
  // (640-580)/580 = 60/580 = 0.10344… → 10.3%
  assert.equal(s.text('heroYoy'), '▲ 10.3%2024년 580');
  // 2025 합 640+200+110+170+100+20 = 1240, 2024 합 580+180+100+160+90+30 = 1140 → 100/1140 = 8.77%
  assert.match(s.text('ticker'), /전 분야 합계1,240▲ 8\.8%/);
  assert.match(s.text('ticker'), /게임 비중51\.6%/); // 640/1240 = 0.51612…
  assert.match(s.text('note'), /60\.0% 늘었습니다/); // 640/400 = 1.6
});
test('전체를 고르면 비중 100%, 순위는 큰 순', () => {
  const s = open(F); pick(s, -1);
  assert.equal(s.text('heroVal'), '1,240');
  assert.match(s.text('ticker'), /전체 비중100\.0%/);
  assert.deepEqual(s.$('rank').querySelectorAll('.nm').map((e) => e.textContent), ['게임', '음악', '캐릭터', '방송', '웹툰·출판', '영화']);
});
test('경계: 전년 0과 첫해 0은 비교 불가, 변화 0은 늘었다고 쓰지 않는다', () => {
  const s = open(F, (d) => { d.exports[0].values = [0, 5, 5, 5, 5, 0, 7]; d.exports[1].values = [9, 9, 9, 9, 9, 9, 9]; d.gameRate[6] = d.gameRate[5]; });
  assert.match(s.text('heroYoy'), /^비교 불가/);
  assert.match(s.text('note'), /첫해가 0이라 증감률을 낼 수 없습니다/);
  assert.match(s.text('ticker'), /게임 이용률46\.0%±0%p/);
  pick(s, 1);
  assert.match(s.text('heroYoy'), /^±0\.0%/);
  assert.match(s.text('note'), /거의 같습니다\. 최고치는 2025년 외 6개 9입니다/); // 7년 모두 9
});
test('경계: 기준연도 합계가 모두 0이면 비중은 —', () => {
  const s = open(F, (d) => { d.exports.forEach((x) => { x.values[6] = 0; }); });
  assert.match(s.text('ticker'), /게임 비중—/);
  assert.match(s.text('heroYoy'), /▼ 100\.0%/);
});
test('DATA를 바꾸면 연도·표·문장·그래프가 따라온다', () => {
  const s = open(F, () => ({ years: [2030, 2031], exports: [{ name: '가', values: [200, 150] }, { name: '나', values: [100, 250] }], gameRate: [10, 9.5], ottMinutes: [10, 8] }));
  assert.match(s.text('period'), /2030–2031/);
  assert.match(s.text('note'), /^가 수출액은 2030년 200, 2031년 150백만 달러로 25\.0% 줄었습니다/); // 150/200 = 0.75
  assert.match(s.text('rank'), /^나250가150$/);
  assert.match(s.text('ticker'), /−0\.5%p.*−2분/);
  assert.doesNotMatch(s.$('app').innerHTML, /20(19|2\d)/);
});
test('음수나 개수가 틀린 DATA는 결과를 내지 않는다', () => {
  for (const f of [(d) => { d.exports[0].values[2] = -1; }, (d) => { d.exports[0].values.pop(); }, (d) => { d.gameRate[0] = 150; }, (d) => { d.ottMinutes[0] = '1만2천'; }]) {
    assert.equal(open(F, f).$('dataErr').hidden, false);
  }
});
