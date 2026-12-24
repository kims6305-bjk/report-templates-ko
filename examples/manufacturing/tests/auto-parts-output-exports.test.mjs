import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('auto-parts-output-exports');
const small = (o = {}) => () => ({ start: '2030-11', prod: [100, 110, 99], ship: [100, 100, 100], inv: [100, 80, 60], exports: [{ name: '가', values: [1, 2, 3] }, { name: '나', values: [1, 2, 1] }], regions: { asOf: '시험', rows: [['동', 2, 10], ['서', 3, 30]] }, ...o });

test('정상: 최근 12개월', () => {
  const s = open(F);
  assert.equal(s.text('lastM'), '2026.10');
  assert.equal(s.text('heroV'), '111.02020=100');
  assert.match(s.text('heroD'), /▲ 1\.8% \(전월 109\.0\)/); // 2/109 = 1.834%
  // 2025.11~2026.10: 107+110+104+105+111+110+114+112+112+107+109+111 = 1312, /12 = 109.33
  assert.equal(s.text('kAvg'), '109.3');
  // 엔진부품 30+25+29+31+31+27+31+30+31+26+26+27 = 344
  assert.match(s.text('donutL'), /^엔진부품17\.6%344\.0억달러 · 6개 품목군 중 3위/); // 344/1957 = 17.58%
});
test('품목군 합계 = 기간 합계, 지역 합계도 맞다', () => {
  const s = open(F);
  const v = s.$('bars').querySelectorAll('.v').map((e) => Number(e.textContent.replace(/,/g, '')));
  assert.equal(v.reduce((a, b) => a + b, 0), 1957);
  assert.match(s.text('expCap'), /합계 1,957\.0억달러/);
  assert.equal(s.text('regF'), '합계40022,00055.0100.0%'); // 22000/400 = 55
  // 22.7+21.8+20.5+9.1+14.5+6.8+4.5 = 99.9
  assert.match(s.text('regNote'), /99\.9%는 단수 차이/);
});
test('경계: 해를 넘기는 달 이름, 감소, 재고는 줄면 초록', () => {
  const s = open(F, small());
  assert.equal(s.text('lastM'), '2031.01');
  assert.match(s.text('heroD'), /▼ 10\.0%/); // (99-110)/110
  assert.match(s.$('heroD').innerHTML, /class="dn"/);
  assert.equal(s.text('kInv'), '60.0 ▼ 25.0%');
  assert.match(s.$('kInv').innerHTML, /class="up"/);
  assert.match(s.text('expCap'), /자료 없음/);
});
test('경계: 직전 기간 비교는 같은 길이로 한다', () => {
  const s = open(F); s.set('period', '6');
  // 최근 6개월(2026.05~10) 전 품목 합과 그 앞 6개월(2025.11~2026.04) 합
  // 엔진 31+30+31+26+26+27=171 / 30+25+29+31+31+27=173, 동력 25+29+25+26+26+28=159 / 24+26+29+28+28+27=162
  // 차체 37+39+40+40+41+37=234 / 39+37+38+38+37+40=229, 전장 42+42+43+41+41+43=252 / 40+38+42+39+42+41=242
  // 조향 16+18+15+18+16+17=100 / 16+20+20+18+16+17=107, 기타 10×6=60 / 11+9+9+14+14+11=68
  // 976 / 981 → -5/981 = -0.51%
  assert.match(s.text('expCap'), /합계 976\.0억달러 · 직전 6개월 대비 −0\.5%/);
});
test('경계: 전월 0은 비교 불가, 자릿수가 많은 값은 받지 않는다', () => {
  assert.match(open(F, small({ prod: [1, 0, 5] })).text('heroD'), /비교 불가/);
  assert.match(open(F, small({ exports: [{ name: '가', values: [1.25, 1, 1] }] })).text('dataErr'), /소수 1자리까지만/);
});
test('DATA를 바꾸면 표·요약이 따라온다', () => {
  const s = open(F, small());
  assert.match(s.text('donutL'), /^가60\.0%6\.0억달러 · 2개 품목군 중 1위/); // 6/(6+4)
  assert.equal(s.text('regCap'), '시험');
  assert.match(s.text('regB'), /동2105\.025\.0%서33010\.075\.0%/); // 10/2=5, 10/40=25%
  s.set('metric', 'inv'); assert.equal(s.text('trendT'), '재고지수 추세');
  assert.match(s.text('trendC'), /최고 100\.0 \(2030\.11\)/);
});
