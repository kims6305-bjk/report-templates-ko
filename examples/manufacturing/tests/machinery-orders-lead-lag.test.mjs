import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('machinery-orders-lead-lag');
const wave = [1, 5, 2, 8, 3, 9, 1, 7, 2, 6, 4, 9, 3, 8, 5, 2, 7, 1];
const mk = (o = {}) => () => ({
  start: '2030-06', orders: wave, output: [0, 0, ...wave.slice(0, 16)], util: wave.map(() => 70), exportShare: wave.map((_, i) => 30 + i),
  industries: [['가', 0.5, 1], ['나', 0.5, 0]], ...o,
});
// orders의 최종월(18번째)은 1, 1년 전(6번째)은 9다. mk()는 1년 전 합계를 일부러 1로 틀리게 두고, fit()은 맞춘다
const fit = (o) => mk({ industries: [['가', 0.5, 9], ['나', 0.5, 0]], ...o });

test('정상: 수주액과 업종 합계', () => {
  const s = open(F);
  assert.equal(s.text('kV'), '16.0조원');
  assert.match(s.text('kD'), /18\.5조원 대비 ▼ 13\.5%/); // -2.5/18.5 = -13.51%
  // 현재 2.5+2+4+2+2+0.5+1+2 = 16, 1년 전 3+2.5+3.5+3+2+1+1.5+2 = 18.5
  assert.equal(s.text('rkSum'), '업종 합계 16.0조원 (1년 전 18.5조원)');
  assert.match(s.text('rkCap'), /8개 업종 중 증가 1개, 감소 5개/);
  assert.match(s.text('rank'), /^1반도체장비\+14\.3%4\.0조/); // 0.5/3.5
});
test('정상: 2개월 늦게 따라오게 만든 자료는 시차 2에서 상관계수 1', () => {
  const s = open(F, fit());
  assert.match(s.text('lagCap'), /가장 큰 시차는 2개월\(1\.00\)/); // output[i+2] = orders[i]로 만들었다
  s.click('best');
  assert.equal(s.text('lagO'), '2개월');
  assert.match(s.text('lagCap'), /2개월 뒤로 민 상태 · 상관계수 1\.00 · 겹치는 16개월/); // 18-2
  assert.match(s.$('app').textContent, /놓칠 수 있으니 사람이 확인/);
  s.click('reset'); assert.equal(s.text('lagO'), '0개월');
});
test('경계: 생산이 변하지 않으면 계산 불가, 방향이 반대면 양의 상관 없음', () => {
  const s = open(F, fit({ output: wave.map(() => 100) }));
  assert.match(s.text('kR'), /계산 불가/);
  assert.match(s.text('lagCap'), /양의 상관을 찾지 못했습니다/);
  assert.equal(s.$('best').disabled, true);
});
test('경계: 1년 전 0인 업종은 비교 불가로 맨 끝, 정렬을 바꿔도 끝', () => {
  const s = open(F, fit());
  const last = () => s.$('rank').querySelectorAll('.nm').at(-1).textContent;
  assert.equal(last(), '나'); s.set('sort', 'asc'); assert.equal(last(), '나');
  assert.match(s.text('rank'), /비교 불가/);
});
test('경계: 업종 합계가 전체와 다르면 결과를 내지 않는다', () => {
  assert.match(open(F, mk()).text('dataErr'), /1년 전 합계 1\.0조원이 orders 9\.0조원과 다릅니다/);
});
test('DATA를 바꾸면 달·비중·문장이 따라온다', () => {
  const s = open(F, fit());
  assert.equal(s.text('lm'), '2031.11'); // 2030-06부터 18개월째
  assert.match(s.text('shCap'), /2031\.11 47\.0%.*\+12\.0%p/); // 30+17=47, 1년 전 30+5=35
  s.$('seg').children[0].click();
  assert.match(s.text('shCap'), /^내수 수주 비중 · 2031\.11 53\.0%.*−12\.0%p/);
});
test('좌표: 끝 값은 오른쪽 축 숫자 바깥, 날짜는 붙지 않는다', () => {
  const s = open(F, null, 640), t = (c) => s.$('dual').querySelectorAll(c);
  // 오른쪽 축 숫자 최대 3자(120) → 8×3+14 = 38, 끝 값 최대 5자(107.0, 16.0조) → 8×5+6 = 46. 그림 폭 640−48−84 = 508
  // 마지막 점 x = 48+508 = 556, 끝 값 x = 556+38 = 594
  assert.deepEqual(t('.lv').map((e) => [e.textContent, e.getAttribute('x')]), [['107.0', '594.0'], ['16.0조', '594.0']]);
  // 자료는 2022.01부터 12×4+10 = 58개월(2026.10까지). 한 달 508/57 = 8.912px, 80px 이상이 되는 첫 간격은 9개월(80.2px)
  // → 2026.10은 556.0, 9개월 앞 2026.01은 556−80.2 = 475.8
  const xs = t('.tk').filter((e) => /^\d{4}\.\d\d$/.test(e.textContent)).map((e) => [e.textContent, e.getAttribute('x')]);
  assert.deepEqual(xs.slice(0, 2), [['2026.10', '556.0'], ['2026.01', '475.8']]);
});
