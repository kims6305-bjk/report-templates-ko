import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('youth-employment-trend');

test('정상: 2026년 고용률·실업률·준비 기간', () => {
  const p = open(F);
  // 취업자 158+123+236+135+125+270 = 1047, 인구 400+200+400+380+190+430 = 2000 → 52.35 → 52.4
  assert.equal(p.text('kEmp'), '52.4%');
  // 2025: 162+126+239+139+127+274 = 1067 ÷ 2012 = 53.03 → 53.0, 차이 −0.6
  assert.equal(p.text('kEmpD'), '전년보다 0.6%p 낮습니다.');
  // 실업자 24+14+23+17+11+20 = 109 ÷ (1047+109) = 9.43% / 2025: 97 ÷ 1164 = 8.33% → +1.1
  assert.match(p.text('minor'), /실업률9\.4%전년 8\.3%, \+1\.1%p/);
  // 40 28 27 17 29 ÷ 141 = 28.37 19.86 19.15 12.06 20.57, 내림 합 99.7 → 나머지 큰 28.37 20.57 19.86에 0.1씩
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => p.text('v3-' + i)), ['28.4%', '19.9%', '19.1%', '12.0%', '20.6%']);
  assert.equal(p.text('v3-s'), '100.0%');
  // 1년 이상 = 보이는 값의 합 19.1+12.0+20.6 = 51.7
  assert.match(p.text('minor'), /1년 이상 비중51\.7%/);
});

test('집단별 차이와 지표 바꾸기', () => {
  const p = open(F);
  // 고졸 이하 (158+135) ÷ (400+380) = 37.56 → 37.6, 37.6−52.4 = −14.8
  assert.match(p.text('f4'), /^고졸 이하가 전체보다 14\.8%p 낮아/);
  const une = p.document.querySelectorAll('input[name="m"]')[1];
  une.checked = true; une.dispatch('change');
  // 고졸 이하 (24+17) ÷ (293+41) = 12.28 → 12.3
  assert.equal(p.text('gv-4'), '12.3%');
});

test('경계: 고를 수 있는 첫 연도에서 더 앞으로 가지 않고, 마지막 해에서 더 가지 않는다', () => {
  const p = open(F);
  p.click('next');
  assert.equal(p.text('kYear'), '2026년 5월');
  for (let i = 0; i < 20; i++) p.click('prev');
  assert.equal(p.text('kYear'), '2019년 5월');
  assert.equal(p.$('prev').getAttribute('aria-disabled'), 'true');
  // 화살표로 짚은 해는 표시 범위를 넘지 않는다
  p.$('c1').dispatch('keydown', { key: 'Home' });
  p.$('c1').dispatch('keydown', { key: 'ArrowLeft' });
  assert.equal(p.$('c1').getAttribute('aria-valuenow'), '2015');
});

const small = () => ({ ageRange: '20~24세', month: '10월', edu: ['<b>갑', '을'], bins: ['짧음', '긺'], longFrom: 1, longLabel: '반년 이상',
  rows: [[2030, [[[100, 50, 10], [100, 50, 10]], [[100, 50, 10], [100, 50, 10]]], 5.5, [10, 10]], [2031, [[[100, 50, 0], [100, 50, 0]], [[100, 50, 0], [100, 50, 0]]], 5.5, [10, 30]]] });
test('DATA를 바꾸면 표·그래프·문구가 따라오고, 값이 같을 때 방향을 말하지 않는다', () => {
  const p = open(F, { data: small });
  assert.equal(p.text('basis'), '20~24세, 각 연도 10월 기준');
  assert.equal(p.text('kEmp'), '50.0%');
  assert.equal(p.text('kEmpD'), '전년과 같습니다.');
  assert.match(p.text('f1'), /^2030년과 같고,/);
  // 40 ÷ 240 = 16.7% → 0.0%
  assert.match(p.text('minor'), /실업률0\.0%전년 16\.7%, −16\.7%p.*반년 이상 비중75\.0%전년 50\.0%, \+25\.0%p/);
  assert.equal(p.$('b5').children.length, 2);
  assert.equal(p.$('b4').querySelectorAll('b').length, 0);
  assert.doesNotMatch(p.document.body.innerHTML.split('<script')[0], /NaN|Infinity|undefined/);
});

test('경계: 어긋난 DATA는 이유를 알리고 멈춘다', () => {
  assert.match(open(F, { data: (d) => { d.rows[0][1][0][0] = [100, 90, 20]; } }).text('dataErr'), /2015년: 취업자와 실업자의 합은/);
  assert.match(open(F, { data: (d) => { d.rows.splice(3, 1); } }).text('dataErr'), /2017년 다음에 2019년/);
});

test('참고할 기관은 지금 이름으로 적고 격상·개편임을 밝힌다', () => {
  const p = open(F);
  const orgs = p.document.querySelectorAll('td[data-l="참고"]').map((e) => e.textContent);
  assert.deepEqual(orgs, ['국가데이터처', '국가데이터처', '국가데이터처', '국가데이터처', '고용노동부']);
  assert.match(p.document.querySelector('main').textContent, /통계청은 2025년 10월 1일 국무총리 소속 국가데이터처로 격상·개편되었습니다/);
});
