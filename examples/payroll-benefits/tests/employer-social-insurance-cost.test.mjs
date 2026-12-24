import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('employer-social-insurance-cost'));

test('정상: 24명, 320만원', () => {
  const p = page();
  // 연금 4.75% 152,000 + 건강 3.595% 115,040 + 요양 115,040×13.14% 15,116 + 실업 0.9% 28,800
  // + 고용안정 0.25% 8,000 + 산재 0.8% 25,600 = 344,556 × 24 = 8,269,344
  assert.equal(p.text('big'), '8,269,344원');
  assert.equal(p.text('s-ee'), '7,462,944원'); // (344,556 − 33,600) × 24
  const er = p.$('tb').children.map((r) => Number(r.children[1].querySelector('b').textContent.replace(/,/g, '')));
  assert.equal(er.reduce((a, b) => a + b, 0), 8269344); // 항목 합 = 합계
});
test('경계: 연금 상한과 150명 구간', () => {
  const p = page();
  p.set('avg', '7,000,000'); // 연금은 6,590,000 × 4.75% = 313,025 × 24 = 7,512,600
  assert.match(p.$('tb').children[0].textContent, /상한 6,590,000원 적용.*7,512,600/);
  p.set('avg', '6,590,000'); // 상한과 같으면 상한을 적용한 것이 아니다
  assert.doesNotMatch(p.$('tb').children[0].textContent, /상한/);
  assert.match(p.$('tb').children[0].textContent, /7,512,600/);
  p.set('avg', '6,400,000'); // 옛 상한 637만원은 넘지만 새 상한 안: 6,400,000 × 4.75% = 304,000 × 24 = 7,296,000
  assert.match(p.$('tb').children[0].textContent, /7,296,000/);
  p.set('cnt', '149'); assert.match(p.text('band'), /150명 미만 0\.25%/);
  p.set('cnt', '150'); assert.match(p.text('band'), /우선지원대상 0\.45%/);
  p.check('pri', false); assert.match(p.text('band'), /150~999명 0\.65%/);
});
test('2차: 2027년 국민연금 10%로 바꾸면 사업주 몫이 5%가 된다', () => {
  const p = page();
  assert.match(p.text('next'), /2027년 1월분부터 국민연금은 노사 합계 10%/);
  p.set('r-np', '10'); // 3,200,000 × 5% = 160,000. 종전 152,000보다 8,000 많다: 344,556 + 8,000 = 352,556 × 24 = 8,461,344
  assert.equal(p.text('big'), '8,461,344원');
});
test('리뷰 1: 3,5를 35%로 읽지 않고 직전 값을 썼다고 알린다', () => {
  const p = page(); const before = p.text('a1');
  p.set('p1', '3,5');
  assert.notEqual(p.text('m-p1'), ''); assert.equal(p.text('a1'), before);
  assert.match(p.text('hold'), /마지막으로 맞게 넣은 값/);
  for (const v of ['1만2천', '-1', '150', '']) { p.set('p1', v); assert.notEqual(p.text('m-p1'), '', v); assert.equal(p.text('a1'), before); }
});
test('리뷰 2: 절반 요율을 실제 적용한 값으로 보인다', () => {
  const p = page(); p.set('r-hi', '7.1901');
  // 3,200,000 × 3.59505% = 115,041.6 → 115,041 × 24 = 2,760,984
  assert.match(p.$('tb').children[1].textContent, /3\.59505%2,760,984/);
});
test('리뷰 3: 비율의 분모는 입력한 보수총액', () => {
  const p = page(); p.set('r-saf', '0.2477'); p.set('tot', '72,000,455');
  assert.equal(p.text('big'), '7,750,848원');
  assert.equal(p.text('s-pct'), '10.76%'); // 7,750,848 ÷ 72,000,455 = 10.76499…%
});
test('리뷰 4: 버림으로 0원인 것과 요율 0%를 구분한다', () => {
  const p = page(); p.set('avg', '900,000'); p.set('r-saf', '0.0001'); p.set('r-acc', '0.0001');
  assert.match(p.text('why'), /1원에 못 미쳐/);
  p.set('r-saf', '0'); p.set('r-acc', '0');
  assert.match(p.text('why'), /요율이 0%/);
});
