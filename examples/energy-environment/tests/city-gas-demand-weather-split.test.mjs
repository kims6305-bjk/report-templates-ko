import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';

const F = curated('city-gas-demand-weather-split');
// 2023-12부터 24개월. 2월만 8℃, 나머지는 20℃(난방도일 0)
// 난방도일: 윤년인 2024년 2월 (18-8)*29 = 290, 2025년 2월 (18-8)*28 = 280
const N = 24, feb = (a, b, rest) => Array.from({ length: N }, (_, i) => (i === 2 ? a : i === 14 ? b : rest));
const data = (use, o = {}) => ({ data: () => ({ start: '2023-12', uses: [['h', '집'], ['s', '가게'], ['i', '공장']],
  regions: [{ id: 'a', name: '갑권', temp: feb(8, 8, 20), price: { h: Array(N).fill(10), s: Array(N).fill(10), i: Array(N).fill(10) },
    use: { h: use, s: use, i: use }, ...o }] }) });

test('정상: 윤년 하루 차이를 기온 몫으로 나눈다', () => {
  // 사용량 = 10 + 0.1*난방도일: 2024-02 10+29 = 39.0, 2025-02 10+28 = 38.0 → 직선이 정확히 맞는다
  const p = open(F, data(feb(39, 38, 10)));
  assert.equal(p.text('heroSr'), '38.0백만㎥');
  assert.match(p.text('heroSub'), /2025년 2월, 평균기온 8\.0℃/);
  // 차이 -1.0, 기온 몫 0.1*(280-290) = -1.0, 나머지 0.0
  assert.match(p.text('splitBody'), /전년 같은 달 대비−1\.0백만㎥기온 몫\(추정\)−1\.0백만㎥나머지\(단가 등\)0\.0백만㎥/);
  assert.match(p.text('splitHead'), /감소분은 기온 몫이 더 큰 것으로 추정됩니다/);
  assert.match(p.text('why'), /사용량 −2\.6%/); // 1/39
  assert.match(p.text('uses'), /집.*100\.0%/); // 직선이 정확하므로 설명력 100%
  assert.match(p.text('est'), /놓칠 수 있으니 사람이 확인/);
});
test('경계: 첫 겨울은 비교할 전년이 없다', () => {
  const p = open(F, data(feb(39, 38, 10)));
  p.set('winter', '0');
  assert.equal(p.text('splitHead'), '전년 같은 달 자료가 없습니다');
  assert.match(p.text('why'), /2023년 12월부터라/);
  assert.equal(p.$('est').hidden, true);
});
test('경계: 전년 사용량이 0이면 증감률을 내지 않는다', () => {
  const p = open(F, data(feb(0, 38, 0)));
  assert.match(p.text('splitHead'), /0이라 증감률을 낼 수 없습니다/);
  assert.match(p.text('why'), /사용량 —/);
});
test('경계: 용도 비중 합계는 100.0%', () => {
  const p = open(F, data(feb(39, 38, 10)));
  // 셋이 같으면 33.3%씩 99.9 → 첫 칸에 0.1. 합계 한 용도 10*22+39+38 = 297.0, 셋 891.0
  assert.match(p.text('uses'), /집297\.033\.4%.*가게297\.033\.3%.*공장297\.033\.3%.*합계891\.0100\.0%/);
});
test('DATA를 바꾸면 겨울 이름·단가 변동·권역이 따라온다', () => {
  const price = { h: Array.from({ length: N }, (_, i) => (i < 12 ? 10 : 11)), s: Array(N).fill(1), i: Array(N).fill(1) };
  const p = open(F, data(feb(39, 38, 10), { price }));
  assert.match(p.text('winters'), /24\/25 선택됨2025\.238\.0−2\.6%/);
  assert.match(p.text('chgHead'), /집 단가가 바뀐 달 1번/);
  assert.match(p.text('changes'), /2024년 12월 10\.00 → 11\.00원 \+10\.0%/); // 1/10
  assert.equal(p.text('nr'), '1');
  assert.match(p.text('region'), /전체갑권/);
});
test('법령 대조: 18℃는 통계 관행값으로 적는다', () => {
  assert.match(open(F).document.querySelector('footer').textContent, /18℃는 법정 기준이 아니라 한국가스공사 공공데이터가 쓰는 통계 관행값/);
});
