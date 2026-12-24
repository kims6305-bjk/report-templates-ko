import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { open, curated } from './dom.mjs';
const F = curated('mental-health-counseling-rates');

test('정상: 한결군 2025년', () => {
  const p = open(F); p.set('fR', '한결군');
  assert.equal(p.text('big'), '528건'); // 52+44+48+60+88+106+130
  // 2024년 49+42+47+59+87+106+129=519, 9/519=1.734%. 인구 30,990명 → 528/30,990×10만=1,703.8
  assert.equal(p.text('yoy'), '전년 대비 +1.7%, 2024년 519건인구 10만 명당 1,704건');
  // 연계 21+15+16+21+33+40+51=197, 197/528=37.31%
  assert.match(p.text('oth'), /연계 완료197건상담의 37\.3%/);
});
test('경계: 첫해는 전년과 비교하지 않는다', () => {
  const p = open(F); p.set('fY', '2020');
  assert.match(p.text('yoy'), /2020년은 자료의 첫해라/);
  assert.equal(p.text('nY'), '추이 선은 두 해 이상 고르면 나옵니다.');
});
test('경계: 센터 수의 10만 명당 값은 연령을 골라도 전체 인구로 나눈다', () => {
  const p = open(F); p.set('fR', '한결군'); p.set('fA', '0'); p.check('fP');
  // 상담 52/3,100×10만=1,677.4, 센터 1/30,990×10만=3.227
  assert.equal(p.text('big'), '1,677건');
  assert.match(p.text('oth'), /10만 명당 센터 수3\.23곳/);
});
test('경계: 중간 해가 빠지면 0이 아니라 자료 없음으로 다룬다', () => {
  const p = open(F, { edit(D) { D.rows = D.rows.filter((r) => !(r.region === '한결군' && r.year === 2024)); } });
  p.set('fR', '한결군');
  assert.match(p.text('yoy'), /2024년 자료가 없어 비교하지 못합니다/);
  p.set('fA', '0');
  assert.doesNotMatch(p.text('nA'), /2024년에는/);
  p.set('fY', '2024');
  assert.equal(p.text('big'), '자료 없음');
  assert.equal(p.text('nA'), '이 조건에는 상담 자료가 없습니다.');
});
test('DATA를 바꾸면 표·요약·연도·조사가 따라온다', () => {
  const p = open(F, { edit(D) {
    D.ages = ['아동', '성인'];
    const r = (region, year, k) => ({ region, year, centers: k, pop: [1000, 1000], consult: [10 * k, 30 * k], edu: [5, 5], link: [1, 1] });
    D.rows = [r('별촌', 2030, 1), r('별촌', 2031, 2), r('<u>달</u>', 2030, 1), r('<u>달</u>', 2031, 1)];
  } });
  assert.equal(p.text('big'), '120건'); // 별촌 20+60, 달 10+30
  assert.match(p.text('yoy'), /\+50\.0%, 2030년 80건/); // 80 → 120
  assert.match(p.text('nA'), /^성인 비율이 75\.0%로/); // 90/120
  p.set('fR', '별촌');
  assert.match(p.text('nR'), /^별촌은 총량으로 1번째/);
  assert.match(p.text('nY'), /1년 사이 40건에서 80건으로 100\.0% 늘었습니다/);
  assert.equal(p.$('tR').querySelector('tbody').children.length, 2);
  assert.equal(p.document.querySelectorAll('u').length, 0);
});
test('틀린 DATA는 결과를 내지 않는다', () => {
  for (const edit of [(D) => { D.rows[0].consult[0] = null; }, (D) => { D.rows[0].link[0] = 1e6; }, (D) => { D.rows.push(D.rows[0]); }, (D) => { D.rows[3].pop.pop(); }]) {
    const p = open(F, { edit });
    assert.equal(p.$('view').hidden, true);
    assert.equal(p.text('big'), '');
  }
});
test('상담전화 안내는 대조한 번호·운영시간과 같다', () => {
  // 2026-12-24 대조 원문: "24시간 자살예방상담전화 109"
  const h = readFileSync(F, 'utf8');
  assert.match(h, /자살예방 상담전화 <a href="tel:109">109<\/a><b>\(24시간\)<\/b>/);
  assert.match(h, /2026-12-24 기준으로 보건복지상담센터 공식 안내와 대조했습니다/);
});
