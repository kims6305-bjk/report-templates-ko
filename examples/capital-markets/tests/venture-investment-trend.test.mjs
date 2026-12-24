import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('venture-investment-trend');
const k = (p, name) => p.document.querySelector(`[data-k="${name}"]`).textContent;
const finds = (p) => p.$('findings').querySelectorAll('li').map((l) => l.textContent);

test('정상: 분기 투자액, 전년 대비, 누적, 비중', () => {
  const p = open(F);
  // 2026년 3분기: 550+275+300+150+75+75+75 = 1500억 = 0.15조. 전년 1300억, 200/1300 = 15.38%
  assert.equal(k(p, 'hero'), '0.15조원');
  assert.equal(k(p, 'hero-yoy'), '+15.4%');
  // 누적 1200+1700+1500 = 4400, 전년 1100+1500+1300 = 3900, 500/3900 = 12.82%
  assert.match(finds(p)[0], /누적은 0\.44조원입니다. 전년 같은 기간 0\.39조원 대비 \+12\.8%/);
  // 550/1500 = 36.7%, 2위 유통·서비스 300/1500 = 20.0% → 합 56.7%
  assert.match(finds(p)[2], /1위는 ICT서비스 36\.7%, 2위 유통·서비스까지 합치면 56\.7%/);
  // 신규 법인 940 / 전년 990: −50/990 = −5.05%. 벤처 창업 70/940×1000 = 74.5개
  assert.equal(k(p, 'corp-yoy'), '−5.1%');
  assert.match(finds(p)[3], /74\.5개/);
});
test('경계: 전년 자료가 없는 첫 분기', () => {
  const p = open(F);
  p.set('qsel', '0');
  assert.equal(p.document.querySelector('[data-k="hero-yoy"]').hidden, true);
  assert.match(finds(p)[0], /비교할 전년 누적 자료가 없습니다/);
  assert.equal(p.$('qprev').disabled, true);
});
test('경계: CSV에서 수식으로 읽힐 업종 이름을 막고, 음수 증감률은 숫자로 둔다', () => {
  const p = open(F, (d) => { d.industries[0] = '=1+1'; d.industries[1] = '가,"나"'; });
  p.click('csv');
  const lines = p.blobs[0].split('\r\n');
  assert.match(lines[0], /,'=1\+1\(억원\),"가,""나""\(억원\)",/);
  // 2025Q1: 1100억, 전년 1000억 → 10, 법인 950/1000 → -5, 창업 58/50 → 16
  assert.match(lines[5], /^2025Q1,1100,10,950,-5,58,16,/);
});
test('DATA를 바꾸면 요약과 분기 목록이 따라오고 0에서 나누지 않는다', () => {
  const p = open(F, () => ({ industries: ['<b>가</b>', '기타'], quarters: [
    { y: 2029, q: 4, corp: 0, vent: 0, ind: [0, 0] }, { y: 2030, q: 1, corp: 10, vent: 1, ind: [100, 300] }] }));
  assert.equal(k(p, 'hero'), '0.04조원'); // 100+300 = 400억
  assert.equal(p.text('hero-q'), '2030년 1분기');
  // 기타는 금액이 커도 맨 뒤
  assert.deepEqual(p.$('ind').querySelectorAll('.iname').map((e) => e.textContent), ['<b>가</b>', '기타']);
  p.set('qsel', '0');
  assert.doesNotMatch(p.$('view').innerHTML, /NaN|Infinity/);
});
test('경계: 분기가 끊기면 멈춘다', () => {
  assert.match(open(F, (d) => { d.quarters.splice(2, 1); }).text('dataError'), /3번째 분기가 앞 분기와/);
});
test('지난 분기를 고르면 그 뒤 분기는 누적에 넣지 않는다', () => {
  const p = open(F);
  p.set('qsel', '8');
  // 2026년 1분기 1200억, 전년 1분기 1100억: 100/1100 = 9.09%
  assert.match(finds(p)[0], /^2026년 1분기 누적은 0\.12조원입니다. 전년 같은 기간 0\.11조원 대비 \+9\.1%/);
});
