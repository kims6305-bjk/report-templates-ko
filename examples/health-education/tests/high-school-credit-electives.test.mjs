import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('high-school-credit-electives');
const radio = (p, box, v) => { const i = p.$(box).querySelector(`input[value="${v}"]`); i.checked = true; i.dispatch('change'); };

test('정상: 아람 1학년 2026학년도', () => {
  const p = open(F); p.set('fr', '7'); radio(p, 'fg', 1); radio(p, 'fm', 'rate');
  assert.equal(p.text('k-t'), '527'); // 41+40+51+100+116+107+59+13
  assert.equal(p.text('k-c'), '32과목'); // 3+3+3+5+6+6+4+2
  // 전년 학생 40+43+51+96+111+108+53+12=514 → 13/514=2.53%, 과목 31 → 1/31=3.23%
  assert.equal(p.text('k-ts'), '전년 514명 대비 +2.5%');
  assert.equal(p.text('k-cs'), '전년 31과목 대비 +3.2%');
  assert.equal(p.text('k-a'), '16.5명'); // 527/32=16.47
  assert.equal(p.text('k-m'), '10.1%'); // 공동 3+4+3+11+15+8+9+0=53, 53/527=10.06%
});
test('경계: 첫 학년도는 고를 수 없고 연도 표 합계는 학년의 합이다', () => {
  const p = open(F);
  assert.ok(!p.$('fy').children.some((o) => o.textContent === '2020학년도'));
  p.set('fy', '1');
  const rows = p.$('years').querySelector('tbody').children.map((r) => r.children.slice(1).map((c) => +c.textContent.replace(/,/g, '')));
  assert.equal(rows[0].length, 2);
  rows[3].forEach((t, i) => assert.equal(t, rows[0][i] + rows[1][i] + rows[2][i]));
});
test('경계: 학생이 0명이면 나누지 않고 순위에서 뺀다', () => {
  const zero = (s) => s.split('|').map(() => '0,0,0,0').join('|');
  const p = open(F, { edit(D) { D.cells[7] = zero(D.cells[7]); D.open[7] = D.open[7].replace(/\d+/g, '0'); } });
  p.set('fr', '7'); radio(p, 'fm', 'rate');
  assert.equal(p.text('k-m'), '—'); assert.equal(p.text('k-a'), '—');
  assert.equal(p.text('k-ts'), '전년 0명 대비 비교 불가');
  assert.equal(p.text('g-lead'), '이수 학생이 없는 조건입니다');
  const last = p.$('detail').querySelector('tbody').children.at(-1).children.map((c) => c.textContent);
  assert.deepEqual(last.slice(0, 2), ['—', '아람']);
});
test('정렬을 바꾸면 줄 순서가 실제로 바뀐다', () => {
  const p = open(F); const names = () => p.$('regions').children.map((l) => l.querySelectorAll('span')[1].textContent);
  assert.equal(names()[0], '마루'); assert.equal(names().length, 10); // 운영 학교 45교가 최대
  radio(p, 'fo', 'asc');
  assert.equal(names()[0], '아람'); assert.equal(names().length, 10); // 16교가 최소
});
test('DATA를 바꾸면 요약·표·그래프·연도가 따라온다', () => {
  const p = open(F, { edit(D) {
    D.regions = ['새곳', '<em>곳</em>']; D.groups = ['가군', '나군']; D.years = [2030, 2031]; D.schools = [5, 5];
    // 학년도2 × 학년3 × 과목군2 = 12칸. 첫 해는 칸마다 10명, 다음 해는 가군 30명·나군 10명
    const c = [...Array(6).fill('1,10,0,0'), ...Array(3).fill('2,30,1,3|1,10,0,0')].join('|');
    D.cells = [c, c]; D.open = [Array(24).fill(1).join(','), Array(24).fill(2).join(',')];
  } });
  assert.equal(p.text('k-t'), '240'); // (30+10)×3학년×2지역
  assert.equal(p.text('k-ts'), '전년 120명 대비 +100.0%');
  assert.equal(p.text('g-lead'), '가장 높은 과목군 가군 75.0%'); // 180/240
  assert.match(p.text('t-lead'), /2030학년도 12과목에서 2031학년도 18과목으로 50\.0% 증가/);
  assert.match(p.text('k-ms'), /전체 10교, 높은 순 첫 지역 <em>곳<\/em> 2교/);
  assert.equal(p.document.querySelectorAll('em').length, 0);
  assert.match(p.$('plot').textContent, /3학년 6/); // (2+1)×2지역
});
test('틀린 DATA는 결과를 내지 않는다', () => {
  for (const edit of [(D) => { D.cells[0] = D.cells[0].replace('8,233,0,0', '8,1만2천,0,0'); }, (D) => { D.cells[0] += '|1,1,0,0'; }, (D) => { D.open[2] = D.open[2].replace(/^\d+/, '-3'); }, (D) => { D.schools.pop(); }]) {
    const p = open(F, { edit });
    assert.equal(p.$('view').hidden, true);
    assert.equal(p.text('k-t'), '');
  }
});
