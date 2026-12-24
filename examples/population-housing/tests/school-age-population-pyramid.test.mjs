import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated, svgTexts } from './dom.mjs';
const F = curated('school-age-population-pyramid');
const row = (v) => Array(17).fill(v);
const small = (D) => {
  D.years = [2024, 2025];
  D.regions = [
    { name: '갑', male: row(100), female: row(100), births: [50, 40], students: [600, 570] },
    { name: '을', male: row(200), female: row(200), births: [30, 40], students: [400, 430] },
  ];
};
const pick = (p, n) => p.document.querySelector(`button[data-region="${n}"]`).click();

test('정상: 갑 지역의 학령인구, 비중, 증감', () => {
  const p = open(F, small); pick(p, '갑');
  // 계급마다 100+100=200명. 6~17세 = 200×4/5 + 200 + 200×3/5 = 160+200+120 = 480
  assert.equal(p.text('kSchoolAge'), '480명');
  // 65세 이상 4계급 800 ÷ 17계급 3,400 = 23.52…%
  assert.equal(p.text('kOld'), '23.5%');
  // (40−50)/50 = −20%
  assert.equal(p.text('kBirthDelta'), '전년 대비 −20.0% (−10명)');
  // 40/50 = 80%, (570−600)/600 = −5%
  assert.equal(p.text('lede'), '갑의 2025년 출생아는 40명으로 2024년의 80% 수준이다. 학생 수는 같은 기간 5.0% 줄었다.');
});
test('정상: 전체는 지역을 더한 값이고 DATA를 바꾸면 표와 문장이 따라온다', () => {
  const p = open(F, small);
  assert.equal(p.text('kBirth'), '80명');                 // 40+40
  assert.equal(p.text('kBirthDelta'), '전년과 같음');       // 50+30 = 80
  assert.match(p.text('srcBody'), /1,440명/);              // 480 + 960
  assert.match(p.text('srcBody'), /10,200명/);             // 3,400 + 6,800
  assert.match(p.text('lede'), /거의 그대로다\.$/);          // 600+400 = 570+430
});
test('경계: 학생이 늘면 "늘었다"로 바뀐다', () => {
  const p = open(F, small); pick(p, '을');
  assert.match(p.text('lede'), /7\.5% 늘었다/);            // 30/400
  assert.equal(p.text('kBirthDelta'), '전년 대비 +33.3% (+10명)');
});
test('경계: 전년 출생이 0이면 증감률을 내지 않는다', () => {
  const p = open(F, (D) => { small(D); D.regions[0].births = [0, 5]; }); pick(p, '갑');
  assert.equal(p.text('kBirthDelta'), '전년 값이 없어 비교하지 않음');
  assert.match(p.text('lede'), /2024년의 — 수준/);
});
test('경계: 한 해만 있거나 지역 이름에 태그가 있어도 깨지지 않는다', () => {
  const p = open(F, (D) => { D.years = [2025]; D.regions = [{ name: '<i>갑</i>', male: row(1), female: row(1), births: [3], students: [4] }]; });
  assert.equal(p.document.body.querySelector('i i'), null);
  assert.doesNotMatch(p.$('students').innerHTML, /NaN|Infinity/);
});
test('좌표: 피라미드 양 끝 눈금 글자가 잘리지 않고 막대가 눈금과 맞는다', () => {
  for (const w of [354, 860]) {
    const p = open(F, small, w); pick(p, '을');             // 계급마다 200명 → 눈금 끝도 200
    const { W, boxes } = svgTexts(p).find((s) => s.id === 'pyramid');
    assert.equal(W, w);
    for (const b of boxes) assert.ok(b.l >= 0 && b.r <= W, `${w}: ${b.s} ${b.l}~${b.r}`);
    const bar = p.$('pyramid').querySelector('.bar-f'), ends = p.$('pyramid').querySelectorAll('.grid').map((g) => +g.getAttribute('x1'));
    assert.equal(+bar.getAttribute('x') + +bar.getAttribute('width'), Math.max(...ends)); // 200명 막대 끝 = 200 눈금
    if (w === 860) assert.equal(boxes.filter((b) => b.s === '200').length, 2);            // 좌우 끝 눈금이 실제로 그려진다
  }
});
test('문구: 초·중·고 학령인구라고 적고 공식 범위 6~21세와 다름을 밝힌다', () => {
  const t = open(F).document.body.textContent;
  assert.match(t, /초·중·고 학령인구\(6~17세\)/); assert.match(t, /대학교\(18~21세\)까지 넣은 6~21세/);
});
