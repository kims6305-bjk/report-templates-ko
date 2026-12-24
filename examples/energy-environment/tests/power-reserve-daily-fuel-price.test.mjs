import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';

const F = curated('power-reserve-daily-fuel-price');
const base = (o = {}) => ({
  daily: [{ d: '2028-02-28', cap: 46, peak: 40 }, { d: '2028-02-29', cap: 50, peak: 40 }],
  firstMonth: '2027-11', crude: [40, 50, 55, 99], lng: [6, 6, 6, 9], highlight: 'b',
  sources: [['a', '갑'], ['b', '을'], ['c', '병']].map(([id, name]) => ({ id, name, twh: [1, 1, 1, 9] })), ...o });
const at = (day, o) => open(F, { data: () => base(o), globals: { __TODAY__: day } });
const k = (p, n) => p.document.querySelector('[data-k="' + n + '"]').textContent;

test('정상: 예비율·전일 비교·윤년 2월 29일', () => {
  const p = at('2028-03-01');
  assert.equal(k(p, 'reserve'), '25.0'); // (50-40)/40
  assert.equal(k(p, 'margin'), '10.0 GW');
  assert.equal(k(p, 'reservePrev'), '15.0%'); // (46-40)/40
  assert.match(k(p, 'rank'), /최고, 전일 대비 ▲ 10\.0%p/);
});
test('경계: 끝나지 않은 달은 빼고, 해를 넘겨 센다', () => {
  // 2월 1일 기준이면 완결된 달은 2027-11, 12, 2028-01. 2월 값 99는 쓰지 않는다
  const p = at('2028-02-01');
  assert.equal(k(p, 'dubai'), '55.0');
  assert.equal(k(p, 'dubaiD'), '전월 대비 ▲ 10.0%'); // 5/50
  assert.equal(k(p, 'range'), '2027-11 ~ 2028-01 (3개월)');
  assert.equal(k(p, 'reserve'), '—');
  assert.match(p.text('asofMsg'), /일별 자료는 2028-02-28부터/);
  // 1:1:1 → 33.3%씩 99.9 → 첫 칸에 0.1
  assert.match(p.text('legend'), /갑3\.033\.4%을3\.033\.3%병3\.033\.3% 합계9\.0100\.0%/);
  assert.equal(k(at('2028-03-01'), 'dubai'), '99.0'); // 3월 1일이면 2월이 완결
});
test('경계: 바로 전날 자료가 없으면 전일 비교를 하지 않는다. 수요 0은 나누지 않는다', () => {
  const p = at('2028-03-01', { daily: [{ d: '2028-02-10', cap: 90, peak: 40 }, { d: '2028-02-27', cap: 46, peak: 40 }, { d: '2028-02-29', cap: 50, peak: 40 }] });
  assert.equal(k(p, 'reservePrev'), '—');
  assert.match(k(p, 'rank'), /자료가 있는 2일에서 최고, 바로 전날 자료는 없음/); // 2월 10일은 7일 밖
  const z = at('2028-03-01', { daily: [{ d: '2028-02-29', cap: 50, peak: 0 }] });
  assert.equal(k(z, 'reserve'), '—');
});
test('경계: 잘못된 기준일은 이유를 알리고 화면을 그대로 둔다', () => {
  const p = at('2028-03-01');
  for (const bad of ['', '2028-02-30', '20280201', '2029-01-01', '2027-11-30']) {
    p.set('asof', bad);
    assert.match(p.text('asofMsg'), /화면은 2028-03-01 기준 그대로/, bad);
    assert.equal(p.$('asof').getAttribute('aria-invalid'), 'true');
    assert.equal(k(p, 'reserve'), '25.0');
  }
  p.click('dayPrev');
  assert.equal(k(p, 'today'), '2028-02-29');
  assert.equal(k(p, 'reserve'), '15.0');
});
test('DATA를 바꾸면 이름이 따라오고 CSV의 수식 글자를 막는다', () => {
  const p = at('2028-03-01', { sources: [{ id: 'x', name: '=1+1,"가"', twh: [1, 1, 1, 1] }], highlight: 'x' });
  assert.match(p.text('legend'), /=1\+1,"가"4\.0100\.0%/);
  p.click('csv');
  // 글자 칸 '발전량 =1…'은 '발전량'으로 시작해 안전하고, 쉼표와 따옴표는 감싼다
  assert.ok(p.blobs[0].includes('월별,2028-01,"발전량 =1+1,""가""",1.0,TWh'));
  assert.ok(p.blobs[0].includes('일별,2028-02-29,공급예비율,25.0,%'));
  for (const line of p.blobs[0].replace(/^\ufeff/, '').split('\r\n')) assert.doesNotMatch(line, /(^|,)[=+@-]/);
});
test('법령 대조: 전력거래소 2026-12-23 실적과 같은 예비율이 나온다', () => {
  // 공급능력 103,645MW, 최대전력 83,928MW → 19,717 ÷ 83,928 = 23.49% → 게시값 23.5%
  const p = at('2028-03-01', { daily: [{ d: '2028-02-29', cap: 103.645, peak: 83.928 }] });
  assert.equal(k(p, 'reserve'), '23.5');
  assert.match(p.document.body.textContent, /설비용량을 넣으면 공급예비율이 아니라 설비예비율/);
});
