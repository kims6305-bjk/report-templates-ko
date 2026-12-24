import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('adult-learning-participation');
const area = (p, name) => [...p.$('rows').children, ...p.$('foot').children].map((r) => r.children.map((c) => c.textContent)).find((r) => r[0] === name);

test('정상: 가온시 2025년 참여율과 2018년 대비', () => {
  const p = open(F);
  // 2025 인구 106860+114890+131840+136840+133650 = 624080, 참여 57393+59305+58482+51810+39863 = 266853 → 42.76%
  // 2018 인구 612000, 참여 56620+54729+52345+40830+24825 = 229349 → 37.48 → 37.5, 42.8−37.5 = 5.3
  assert.deepEqual(area(p, '가온시').slice(0, 3), ['가온시', '42.8%', '+5.3%p']);
  assert.deepEqual(area(p, '가온시').slice(4), ['266,853명', '624,080명']);
  p.set('region', '0');
  assert.equal(p.text('rate'), '42.8%');
  assert.equal(area(p, '가온시')[3], '기준');
  // 유형 비중을 더하면 100.0
  const sum = p.$('types').querySelectorAll('b').reduce((s, b) => s + Math.round(parseFloat(b.textContent) * 10), 0);
  assert.equal(sum, 1000);
});

test('경계: 시작 연도가 끝 연도와 같으면 알리고 앞 결과를 지킨다', () => {
  const p = open(F);
  const before = p.text('trend-sub');
  p.$('from').value = '7';
  p.$('from').dispatch('change');
  assert.match(p.text('err'), /시작 연도는 끝 연도보다 앞이어야 합니다\. 화면은 2018년~2025년 결과/);
  assert.equal(p.text('trend-sub'), before);
  p.set('from', '6'); // 두 해만 있어도 그린다
  assert.equal(p.text('err'), '');
  assert.equal(p.text('c-chg'), '2024년 대비');
  assert.doesNotMatch(p.$('trend').innerHTML, /NaN|Infinity/);
});

const small = () => ({ firstYear: 2030, population: '성인', regions: ['<b>갑', '을'], ages: ['청년', '노년'], types: ['하나', '둘', '셋'],
  rows: [[[[100, 10, 1, 1, 1], [100, 10, 1, 1, 1]], [[100, 50, 1, 1, 1], [100, 20, 1, 1, 1]]], [[[100, 30, 1, 1, 1], [100, 30, 1, 1, 1]], [[100, 0, 1, 1, 1], [100, 10, 1, 1, 1]]]] });
test('DATA를 바꾸면 목록·표·그래프·문구가 따라온다', () => {
  const p = open(F, { data: small });
  // 2031: (50+20+0+10) ÷ 400 = 20.0%, 2030: 80 ÷ 400 = 20.0%
  assert.equal(p.text('rate'), '20.0%');
  assert.equal(p.text('yoy'), '전년 20.0%와 같습니다');
  assert.equal(p.text('trend-sub'), '기간 내내 20.0%입니다.');
  // 청년 50 ÷ 200 = 25.0, 노년 30 ÷ 200 = 15.0
  assert.equal(p.text('age-sub'), '청년이 가장 높고 노년이 가장 낮습니다. 차이는 10.0%p입니다.');
  assert.equal(p.text('l-pop'), '성인');
  // 을: 60 ÷ 200 = 30% → 10 ÷ 200 = 5%
  assert.deepEqual(area(p, '을').slice(1, 4), ['5.0%', '−25.0%p', '−15.0%p']);
  // 4:4:4 → 33.4 + 33.3 + 33.3
  assert.deepEqual(p.$('types').querySelectorAll('b').map((b) => b.textContent), ['33.4%', '33.3%', '33.3%']);
  assert.ok(area(p, '<b>갑'));
  p.set('region', '0');
  assert.equal(p.text('c-gap'), '<b>갑과 차이');
});

test('경계: 수강 0명, 참여 0명, 인구보다 많은 참여 인원', () => {
  const p = open(F, { data: () => { const d = small(); d.rows.forEach((R) => R.forEach((Y) => Y.forEach((c) => { c[1] = c[2] = c[3] = c[4] = 0; }))); return d; } });
  assert.match(p.text('type-sub'), /0명이라/);
  assert.match(p.text('age-sub'), /모든 연령대가 같습니다/);
  assert.doesNotMatch(p.document.body.innerHTML.split('<script')[0], /NaN|Infinity/);
  const q = open(F, { data: (d) => { d.rows[0][0][0][1] = 999999; } });
  assert.match(q.text('dataErr'), /가온시 2018년 25~34세: .*참여 인원이 인구보다 많습니다/);
});

test('유형은 평생교육법 제2조제1호의 일곱 가지이고, 추가한 유형도 합계에 들어간다', () => {
  const p = open(F);
  const names = p.$('types').querySelectorAll('.nm').map((e) => e.textContent).sort();
  assert.deepEqual(names, ['문화예술', '성인 문해', '시민참여', '인문교양', '직업능력', '진로개발역량', '학력보완']);
  const foot = p.document.querySelector('footer').textContent;
  for (const t of ['학력보완교육', '성인 문해교육', '직업능력 향상교육', '성인 진로개발역량 향상교육', '인문교양교육', '문화예술교육', '시민참여교육', '2023년 12월 14일', '원문은 확인하지 못했으니']) assert.ok(foot.includes(t), t);
  // 두 지역 × 두 연령, 칸마다 유형 1·2·3·4·5·6·7명 → 합 28×4 = 112명
  // 일곱째 28명 ÷ 112 = 25.0%, 첫째 4 ÷ 112 = 3.57 → 3.6%
  const q = open(F, { data: (d) => { d.regions = ['갑', '을']; d.ages = ['가', '나']; d.rows = [0, 1].map(() => [0, 1].map(() => [0, 1].map(() => [100, 10, 1, 2, 3, 4, 5, 6, 7]))); } });
  assert.equal(q.text('f-enr'), '112명');
  const li = q.$('types').children.map((e) => e.textContent);
  assert.equal(li[0], '진로개발역량28명25.0%');
  assert.equal(li[6], '성인 문해4명3.6%');
});
