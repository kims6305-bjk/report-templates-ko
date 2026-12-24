import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('fx-turnover-swap-rate-board');
const press = (p, id, i) => p.$(id).children[i].click();
/* 13개월, 두 구분, 마지막 석 달 영업일 20·19·21 */
const small = (d) => {
  d.months = d.months.slice(-13); d.days = [...Array(10).fill(20), 20, 19, 21];
  d.volume = { 갑: [...Array(10).fill(100), 100, 200, 300], 을: Array(13).fill(100) }; d.focus = '을';
  d.swap = [{ name: '1개월', rate: [-2, ...Array(10).fill(-1), -1.5, -1.25] }];
};
const table = (p) => p.document.querySelectorAll('#ct tbody tr').map((r) => r.textContent);

test('정상: 처음 데이터 6개월', () => {
  const p = open(F);
  // 외환스왑: (2941+2860+2854+2958)×21 + (2899+3002)×20 = 361,893 ÷ 124일 = 2,918.49
  assert.match(table(p)[2], /외환스왑2,918\.5/);
  // 구분별 반올림 값의 합 2991.8+1508.1+2918.5+370.4 = 7788.8
  assert.equal(p.text('hV'), '7,788.8억달러');
  // 3개월 −7.35 − (−7.51) = +16bp
  assert.match(p.text('vCap'), /−7\.35% · 1년 전보다 \+16bp/);
});
test('DATA를 바꾸면 요약·구성·곡선이 따라온다', () => {
  const p = open(F, { change: small });
  press(p, 'per', 0); // 3개월
  // 갑 (100×20+200×19+300×21)÷60 = 12100÷60 = 201.67 → 201.7, 합계 301.7
  assert.equal(p.text('hV'), '301.7억달러');
  // 직전 3개월은 200.0 → 301.7÷200 = +50.85% → 50.9%
  assert.match(p.text('hD'), /직전 3개월 200\.0억달러 대비 ▲ 50\.9%/);
  // 201.7÷301.7 = 66.854%, 33.146% → 내림 66.8+33.1, 남은 0.1은 나머지가 큰 갑에게
  assert.match(table(p)[0], /66\.9%/); assert.match(table(p)[1], /33\.1%/); assert.match(table(p)[2], /301\.7100\.0%/);
  assert.equal(p.text('mSw'), '33.1%');
  assert.match(p.text('vCap'), /−1\.25% · 1년 전보다 \+75bp/); // −1.25 − (−2)
  assert.match(p.text('sCap'), /전월 대비 \+25bp/);
  // 월 합계 200, 200(전전월), 200→300→400: 증감률 0, 50, 33.33. 평균 27.78, 편차제곱합 771.6+493.8+30.9=1296.3 ÷2 = 648.1, 제곱근 25.46
  assert.equal(p.text('mVol'), '25.5%');
});
test('경계: 구성비 합은 셋이 같아도 100.0', () => {
  const p = open(F, { change: (d) => { small(d); d.volume = { 갑: Array(13).fill(7), 을: Array(13).fill(7), 병: Array(13).fill(7) }; } });
  assert.deepEqual(p.document.querySelectorAll('#ct tbody tr').map((r) => r.children[2].textContent), ['33.4%', '33.3%', '33.3%', '100.0%']);
});
test('경계: 마지막 하나는 빼지 않고 이유를 알린다', () => {
  const p = open(F, { change: small });
  press(p, 'chk', 0); assert.equal(p.text('chkMsg'), ''); assert.match(table(p)[0], /제외/);
  press(p, 'chk', 1); assert.match(p.text('chkMsg'), /을을\(를\) 빼지 않았습니다/); assert.match(table(p)[1], /100\.0%/);
});
test('경계: 전체 기간은 직전 자료 없음, 이전 값 0은 증감률 없음', () => {
  const p = open(F, { change: (d) => { small(d); d.volume['을'] = [...Array(10).fill(0), 5, 5, 5]; } });
  press(p, 'per', 0); assert.match(table(p)[1], /—$/);
  press(p, 'per', 3); assert.equal(p.text('hD'), '직전 같은 길이 기간 자료 없음');
  assert.match(open(F, { change: (d) => { small(d); d.days[3] = 0; } }).text('bad'), /영업일/);
});
