'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { load, cells, read } = require('./harness');
const S = 'quarterly-earnings-compare';
// 표본은 난수로 만든 값이라, 손으로 정한 두 분기를 화면 데이터에 넣고 화면 글자를 본다.
function put(cur, prev) {
  const p = load(S), D = p.ctx.Dash;
  D.COMPANIES[0].series[17] = cur; D.COMPANIES[0].series[13] = prev; D.render();
  return p;
}
const base = { rev: 4000, op: 500, ni: 400, debt: 100, cur: 150 };

test('정상: 증감과 이익률', () => {
  const p = put({ rev: 5000, op: 400, ni: 400, debt: 90, cur: 160 }, base);
  // 매출 5000/4000 = +25%, 영업이익 400/500 = −20%, 이익률 400/5000 = 8.0%, 전년 500/4000 = 12.5%, 차이 −4.5%p
  assert.equal(p.text('kOp'), '400억원'); assert.match(p.text('kOpD'), /▼ 20\.0%.*500억원/);
  assert.match(p.text('kMargin'), /8\.0%.*전년 12\.5%, −4\.5%p/);
  const r = cells(p.$('rows').innerHTML)[0];
  assert.deepEqual(r.slice(1, 8), ['5,000', '▲ 25.0%', '400', '▼ 20.0%', '8.0%', '400', '90.0%']);
  // 업종 평균 110 × 0.85 = 93.5 ≥ 90 → 상위
  assert.match(r[8], /^상위/);
  assert.match(p.ctx.Dash.csvText().split('\r\n')[1], /^26년 3Q,한결전자부품,전자부품,5000,▲ 25\.0%,400,▼ 20\.0%,8\.0,400,90,110,상위,/);
});
test('기준 분기는 2026 3Q, 비교 분기는 2025 3Q', () => {
  const D = load(S).ctx.Dash, v = D.VIEW[7], a = D.ALL[13];
  assert.equal(v.y + '-' + v.q, '2026-3'); assert.equal(a.y + '-' + a.q, '2025-3');
  assert.equal(D.prevYear(D.COMPANIES[0], 7), D.COMPANIES[0].series[13]);
});
test('경계: 적자·0·부호 전환', () => {
  const { delta } = load(S).ctx.Dash, t = (a, b) => delta(a, b).t;
  assert.equal(t(-10, 5), '적자전환'); assert.equal(t(5, -10), '흑자전환'); assert.equal(t(0, -10), '적자해소');
  assert.equal(t(-20, -10), '적자확대'); assert.equal(t(-5, -10), '적자축소'); assert.equal(t(5, 0), '신규');
  assert.match(put({ ...base, op: -80 }, base).text('kMargin'), /−2\.0%/); // −80/4000
});
test('경계: 0.4% 변화를 0으로 숨기지 않고, 정확히 2배·10배에서 표기가 바뀐다', () => {
  const { delta } = load(S).ctx.Dash;
  assert.equal(delta(1004, 1000).t, '▲ 0.4%'); assert.equal(delta(1000, 1000).t, '0.0%');
  assert.equal(delta(200, 100).t, '▲ 2.0배'); assert.equal(delta(199, 100).t, '▲ 99.0%'); assert.equal(delta(1000, 100).t, '10배+');
});
test('공시일: 법정 기한 안의 가정일이고 기한과 구분한다', () => {
  const p = load(S), o = p.$('q').innerHTML;
  // 45일: 3/31 + 4월 30일 + 15 = 05-15, 6/30 + 7월 31일 + 14 = 08-14, 9/30 + 10월 31일 + 14 = 11-14
  for (const d of ['1분기보고서 (2026-05-15)', '반기보고서 (2026-08-14)', '3분기보고서 (2026-11-14)']) assert.ok(o.includes(d), d);
  // 90일: 12/31 + 31 + 28 + 31 = 03-31(윤년은 2월 29일이라 03-30). 03-19는 78일째로 기한 안
  assert.ok(o.includes('사업보고서 (2026-03-19)'));
  const h = read(S);
  assert.match(h, /다음 해 03-31, 그해가 윤년이면 03-30/); assert.match(h, /03-19는 기한이 아니라/);
  assert.match(h, /2026-12-24 기준, 신고 전 원문 확인/); assert.match(p.ctx.Dash.csvText().split('\r\n')[0], /공시일\(가정\)/);
});
test('경계: 건전성 구간 끝과 매출 0', () => {
  const D = load(S).ctx.Dash;
  assert.equal(D.healthBadge(85, 100).t, '상위'); assert.equal(D.healthBadge(85.1, 100).t, '평균');
  assert.equal(D.healthBadge(114.9, 100).t, '평균'); assert.equal(D.healthBadge(115, 100).t, '하위');
  assert.equal(D.marginOf({ rev: 0, op: 10 }), null);
});
