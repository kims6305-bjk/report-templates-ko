import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated, swap } from './dom.mjs';
const F = curated('child-allowance-parent-benefit');
const ages = (p, v) => p.document.querySelector(`#ages [data-v="${v}"]`).click();
const year = (p, v) => p.document.querySelector(`#years [data-v="${v}"]`).click();

test('정상: 전국 인원과 전년 비교', () => {
  const p = open(F);
  // 0~9세 크기 14+13+12+12+13+14+15+16+17+9 = 135, 지역 크기 합 330 × 10 → 445,500
  assert.equal(p.text('big'), '445,500명');
  // 전년 112 × 3,300 = 369,600. 8~9세 (17 + 9) × 3,300 = 85,800. 359,700 − 369,600 = −9,900
  assert.equal(p.text('why'), '전년보다 75,900명 많습니다. 새로 들어온 8~9세 85,800명을 빼면 전년보다 9,900명 적습니다.');
  assert.equal(p.text('both'), '85,700명');               // 0세 46,200 − 1,700, 1세 42,900 − 1,700
});
test('정상: 비수도권 0세 1인당 금액', () => {
  const p = open(F);
  p.set('region', '새솔');
  p.$('stair').querySelector('[data-age="0"]').dispatch('click');
  // 아동수당 1,400 × 105,000 = 1.47억, 부모급여 1,300 × 100만 = 13억 → 월 14.47억 ÷ 1,400 = 1,033,571
  assert.equal(p.text('per'), '1,033,571원');
  assert.equal(p.text('pay'), '174억 원');                // 14.47억 × 12 = 173.64억
});
test('경계: 수도권은 추가분 없음, 특별지역은 세 단가가 섞인다', () => {
  const p = open(F);
  ages(p, '2-4');
  p.set('region', '가람');
  assert.equal(p.text('per'), '100,000원');
  p.set('region', '하늘');
  // 80%는 10.5만, 10%는 11만, 10%는 12만 → 84,000 + 11,000 + 12,000
  assert.equal(p.text('per'), '107,000원');
  assert.equal(p.text('both'), '—');
});
test('경계: 지급 대상이 아닌 연령, 전년 자료가 없는 해', () => {
  const p = open(F);
  p.$('stair').querySelector('[data-age="8"]').dispatch('click');
  assert.match(p.text('why'), /올해 처음 지급 대상/);
  year(p, 2025);
  assert.equal(p.text('big'), '—');
  assert.match(p.text('why'), /8세는 2026년부터 아동수당을 받습니다/);
  ages(p, '0-9'); year(p, 2023);
  assert.match(p.text('why'), /2022년 자료가 없어/);
  assert.doesNotMatch(p.$('trend').innerHTML + p.$('stair').innerHTML, /NaN|Infinity/);
});
test('정상: 지역 행 반올림 차이를 숫자로 밝힌다', () => {
  const p = open(F);
  const won = p.$('rtB').querySelectorAll('tr').map((r) => +r.querySelectorAll('td').at(-1).textContent.replace(/,/g, ''));
  const total = +p.$('rtF').querySelectorAll('td').at(-1).textContent.replace(/,/g, '');
  const gap = won.reduce((a, b) => a + b, 0) - total;
  assert.match(p.text('sumNote'), gap ? new RegExp(Math.abs(gap) + '억 원 ' + (gap > 0 ? '많습니다' : '적습니다')) : /같습니다/);
});
test('DATA 교체: 인원과 단가 문구가 따라온다', () => {
  const p = open(F, { edit: swap(
    ['{ y: 2026, r: "가람", allow: [7000,', '{ y: 2026, r: "가람", allow: [8000,'],
    ['add: [5000, 10000, 20000]', 'add: [7000, 10000, 30000]']) });
  assert.equal(p.text('big'), '446,500명');
  assert.match(p.text('ruleNow'), /비수도권 10\.7만 원.*특별지역 13만 원/);
  assert.match(p.text('rate'), /10만~13만 원/);
});
test('DATA 오류: 부모급여가 더 많거나 줄이 빠지면 알린다', () => {
  assert.match(open(F, { edit: swap(['{ y: 2026, r: "가람", allow: [7000,', '{ y: 2026, r: "가람", allow: [70,']) }).text('dataErr'), /2026년 가람 부모급여/);
  assert.match(open(F, { edit: swap(['{ y: 2025, r: "나래"', '{ y: 2024, r: "나래"']) }).text('dataErr'), /2025년 나래 줄이 없습니다/);
});
test('경계: 2017년생은 9세가 되어도 2026년에 받고, 2025년에는 받지 않는다', () => {
  const p = open(F);
  const nine = () => p.$('stair').querySelector('[data-age="9"]');
  assert.match(nine().textContent, /예외/);
  nine().dispatch('click');
  assert.equal(p.text('big'), '29,700명');                // 9 × 3,300
  assert.match(p.text('why'), /2017년생만 예외/);
  p.set('region', '가람');
  assert.equal(p.text('pay'), '54억 원');                 // 4,500 × 100,000 × 12 = 54억
  year(p, 2025);
  assert.equal(p.text('big'), '—');
  assert.match(p.text('why'), /9세는 2026년에 2017년생만 예외로 받습니다/);
  ages(p, '0-9');
  assert.match(p.text('sAge'), /8~9세는 대상 아님/);
  assert.match(p.text('rate'), /2025.*0~7세10만 원.*0~8세 \(2017년생은 9세도\)/);
});
test('경계: 수도권 안 인구감소지역 추가분, 지역별 최고 단가', () => {
  const p = open(F, { edit: swap(['parent: [6900, 6400] }', 'parent: [6900, 6400], pref: [700, 650, 600, 600, 650, 700, 750, 800, 850, 450] }']) });
  ages(p, '2-4');
  p.set('region', '가람');
  assert.equal(p.text('per'), '101,000원');               // 90%는 10만, 10%는 11만
  p.set('region', '차오');
  assert.match(p.text('stair'), /월 10\.5만~11만 원/);      // 특별지역 아동이 0명이면 12만을 적지 않는다
  p.set('region', '하늘');
  assert.match(p.text('stair'), /월 10\.5만~12만 원/);
});
test('DATA 교체: 2027년 줄을 더하면 0~9세가 예외 없이 대상이 된다', () => {
  const edit = (h) => {
    const rows = h.split('\n').filter((l) => l.includes('{ y: 2026,'));
    assert.equal(rows.length, 17);
    h = h.replace('    2026: {', '    2027: { parent: [1000000, 500000], base: 100000, maxAge: 9, add: [5000, 10000, 20000] },\n    2026: {');
    return h.replace(rows[0], () => rows.map((l) => l.replace('2026', '2027').replace(/,?$/, ',')).join('\n') + '\n' + rows[0]);
  };
  const p = open(F, { edit });
  assert.equal(p.$('dataErr').hidden, true);
  assert.equal(p.text('big'), '445,500명');
  assert.match(p.text('ruleNow'), /^2027년 아동수당은 0~9세에게 수도권/);
  assert.doesNotMatch(p.text('stair'), /예외/);
});
test('문구: 확정된 2027년 확대, 상품권 조건, 보육료 포함을 밝힌다', () => {
  const p = open(F), t = p.document.body.textContent;
  assert.match(p.text('next'), /2027년부터 .*10세 미만.*제21489호.*의결 전/);
  assert.match(t, /인구감소지역에서만, 지역사랑상품권/);
  assert.match(p.text('payLab'), /보육료 포함/);
});
