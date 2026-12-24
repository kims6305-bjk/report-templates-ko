import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('port-air-cargo-trend');
// 13개월(2025-01 ~ 2026-01). 앞 12개월은 채움 값, 첫 달과 마지막 달만 계산에 쓴다
const s13 = (first, last, fill = 10) => [first, ...Array(11).fill(fill), last];
const two = (a, b, air) => ({ start: '2025-01', ports: [{ name: '갑항', teu: a }, { name: '을항', teu: b }], air: { name: '시험 공항', ton: air } });

test('정상: 전년 같은 달 대비, 순위, 합계 비중', () => {
  const s = open(F, { edit: () => two(s13(200, 300), s13(100, 100), s13(80, 60)) });
  assert.match(s.text('period'), /2026년 1월 · 최근 13개월/);
  assert.equal(s.text('heroNum'), '300');
  assert.equal(s.text('heroYoy'), '▲ 50.0%');            // (300-200)/200 = 50%
  assert.equal(s.text('totNum'), '400TEU');               // 300+100
  assert.equal(s.text('totYoy'), '▲ 33.3%');              // (400-300)/300 = 33.33%
  assert.equal(s.text('airYoy'), '▼ 25.0%');              // (60-80)/80 = -25%
  assert.match(s.text('heroNote'), /2개 항만 중 1위, 합계의 75\.0%.*전년 1월은 200 TEU/); // 300/400
});
test('경계: 전년 값 0이면 비율을 내지 않고, 12개월뿐이면 전년 없음', () => {
  let s = open(F, { edit: () => two(s13(0, 300), s13(100, 100), s13(80, 80)) });
  assert.equal(s.text('heroYoy'), '비교 불가');
  assert.equal(s.text('airYoy'), '±0.0%');
  s = open(F, { edit: (d) => { d.ports.forEach((p) => p.teu.length = 12); d.air.ton.length = 12; } });
  assert.equal(s.text('heroYoy'), '비교 불가');
  assert.match(s.text('heroNote'), /전년 같은 달 값은 없습니다/);
});
test('경계: 반올림해 0이 되는 감소는 ±0.0%, 같은 값은 공동 순위', () => {
  const s = open(F, { edit: () => two(s13(10000, 9999), s13(9999, 9999), s13(1, 1)) }); // -0.01% → 0.0
  assert.equal(s.text('heroYoy'), '±0.0%');
  assert.match(s.text('heroNote'), /공동 1위/);
});
test('항만을 고르면 요약·막대·추이 제목이 바뀐다', () => {
  const s = open(F, { edit: () => two(s13(200, 300), s13(100, 90), s13(80, 60)) });
  s.document.querySelectorAll('#bars button')[1].click();
  assert.equal(s.text('heroNum'), '90');
  assert.equal(s.text('heroYoy'), '▼ 10.0%');
  assert.equal(s.text('lineTitle'), '을항 월별 추이');
});
test('DATA: 한 달을 바꾸면 최고 월 문구가 따라오고, 잘못된 값은 계산하지 않는다', () => {
  let s = open(F, { edit: (d) => { d.air.ton[3] = 99999; } });   // 2024-12부터 네 번째 = 2025년 3월
  assert.match(s.text('airSub'), /최고 2025년 3월 99,999톤/);
  s = open(F, { edit: (d) => { d.ports[0].teu[2] = -5; } });
  assert.equal(s.$('dataErr').hidden, false);
  assert.match(s.text('dataErr'), /가온항 3번째 값 "-5"/);
  assert.equal(s.$('view').hidden, true);
  assert.equal(s.text('heroNum'), '');
});
test('이름에 태그를 넣어도 글자로만 보인다', () => {
  const s = open(F, { edit: (d) => { d.ports[0].name = '<img src=x onerror=1>'; } });
  assert.equal(s.document.querySelectorAll('img').length, 0);
  assert.ok(s.text('bars').includes('<img src=x onerror=1>'));
});
