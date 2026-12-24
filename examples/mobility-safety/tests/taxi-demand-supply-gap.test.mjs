import test from 'node:test'; import assert from 'node:assert/strict';
import { page, rows, num, rejects, TAG, noTag } from './util.mjs';
const S = 'taxi-demand-supply-gap', h = (v) => Array(24).fill(v);
const small = (d) => ({ ...d, days: ['월'], regions: ['가'], calls: [[h(10)]], vacant: [[h(5)]], active: [h(10)] });
test('정상: 금요일 23시 부족', () => {
  const p = page(S);
  // 호출 327+611+335+236+107+236+236+74=2162, 빈 차 81+96+57+73+58+57+78+36=536 ×2=1072
  // 부족 1090, 1090/2162=50.4→50%
  assert.equal(p.text('peakHour'), '23시'); assert.equal(p.text('peakCalls'), '호출 2,162건');
  assert.match(p.text('verdict'), /1,072건뿐이라 1,090건\(50%\)/);
  p.set('rate', '3'); // 536×3=1608, 부족 554, 25.6→26%
  assert.match(p.text('verdict'), /1,608건뿐이라 554건\(26%\)/);
  assert.equal(rows(p, '#hours tbody tr').length, 24);
});
test('경계: 잘못된 입력은 직전 값을 썼다고 밝힌다', () => {
  const p = page(S);
  for (const bad of ['1만2천', '-1', '', '150%', '9', '1e0']) {
    p.set('rate', bad); assert.match(p.text('rateErr'), /직전 값 2건/, bad); assert.match(p.text('verdict'), /1,072건/); assert.equal(p.$('stale').hidden, false);
  }
  p.set('rate', '2'); assert.equal(p.$('stale').hidden, true);
  p.set('thr', '150%'); assert.match(p.text('stale'), /직전 값 75%/);
});
test('경계: 딱 맞는 공급, 하루만 있는 DATA', () => {
  const p = page(S, small);
  // 5대×2=10건 = 호출 10건. 승차율 1-5/10=50.0%. 하루 24×10=240
  assert.match(p.text('verdict'), /딱 맞는다/); assert.match(p.text('kpi'), /하루 호출240건/); assert.match(p.text('kpi'), /승차율50\.0%/); assert.match(p.text('kpi'), /1일 평균/);
  assert.match(p.text('t3'), /모자란 지역이 없다/);
  const q = page(S, (d) => { d = small(d); d.calls[0][0][3] = 40; return d; }); // 06시부터 네 번째 = 9시
  assert.equal(q.text('peakHour'), '9시'); assert.match(q.text('t3'), /1곳 중 1곳이 모자란다/);
});
test('지역 호출을 더하면 도시 전체와 같다', () => {
  const p = page(S), t = p.document.querySelectorAll('#regions .de').map((e) => num(e.textContent.split('·')[0]));
  assert.equal(t.length, 8); assert.equal(t.reduce((a, b) => a + b, 0), 2162);
});
test('잘못된 DATA는 거부하고 태그는 글자로 나온다', () => {
  rejects(S, (d) => { d.active[0][0] = 1; }, /빈 차 합계가 운행 차보다/); rejects(S, (d) => { d.calls.pop(); }, /지역 수/); rejects(S, (d) => { d.calls[0][0][0] = null; }, /월요일 calls/);
  noTag(page(S, (d) => { d.regions[0] = TAG; }));
});
