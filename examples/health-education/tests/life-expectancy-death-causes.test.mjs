import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('life-expectancy-death-causes');
const sex = (p, s) => p.document.querySelector(`button[data-sex="${s}"]`).click();
const row = (p, name) => p.$('ageBody').children.find((r) => r.children[0].textContent === name).children.map((c) => c.textContent);

test('정상: 마지막 해 전체', () => {
  const p = open(F);
  assert.equal(p.text('heroV'), '68.0년');
  // 68.0-67.5=0.5, 68.0-63.0=5.0
  assert.equal(p.text('heroD'), '전년(2023) 67.5년 대비 +0.5년 · 2014년 대비 +5.0년');
  // (650-665)/665 = -2.2556% → -2.3%
  assert.equal(p.text('k1s'), '전년 665.0 · −2.3%');
  assert.equal(p.text('k2'), '+8.0년'); // 여 72.0 - 남 64.0
  assert.equal(p.text('k3'), '심장 질환 100.0'); // 심장 100 > 암 95
  assert.deepEqual(row(p, '0세'), ['0세', '130.0', '180.0', '▼ 27.8%']); // (130-180)/180 = -27.78%
});
test('경계: 줄어든 해, 남성', () => {
  const p = open(F); sex(p, 'm'); p.set('yearSel', '2022');
  // 62.2-62.8=-0.6, 62.2-60=2.2
  assert.equal(p.text('heroD'), '전년(2021) 62.8년 대비 −0.6년 · 2014년 대비 +2.2년');
  assert.equal(p.text('k1s'), '전년 760.0 · +5.3%'); // (800-760)/760 = 5.263%
  assert.equal(p.text('thChg'), '8년 변화'); // 2022-2014. 원본은 늘 '10년 변화'였다
});
test('경계: 첫 해는 비교하지 않는다', () => {
  const p = open(F); p.set('yearSel', '2014');
  assert.equal(p.text('heroD'), '비교 기준 이전 연도 없음');
  assert.equal(p.text('k1s'), '전년 자료 없음');
  assert.equal(row(p, '0세')[3], '—');
});
test('경계: 같은 값은 같은 순위', () => {
  const p = open(F); sex(p, 'f');
  // 여 2024: 100, 80, 60, 40(뇌혈관), 40(알츠하이머), 25 → 1,2,3,4,4,6위
  const t = p.$('causeChart').textContent;
  for (const s of ['4. 뇌혈관 질환', '4. 알츠하이머병', '6. 당뇨병']) assert.ok(t.includes(s), s);
});
test('DATA를 바꾸면 요약·표·그래프·연도가 따라온다', () => {
  const p = open(F, { edit(D) {
    const cut = (o) => { for (const k of ['all', 'm', 'f']) o[k] = o[k].slice(0, 3); };
    D.years = [2031, 2032, 2033]; [D.life, D.crude, ...D.causes, ...D.ages].forEach(cut);
    D.life.all = [70, 71, 69.5]; D.causes[0].all = [125, 122, 200];
  } });
  assert.equal(p.text('heroL'), '기대수명 · 전체 · 2033년');
  assert.equal(p.text('heroD'), '전년(2032) 71.0년 대비 −1.5년 · 2031년 대비 −0.5년');
  assert.equal(p.text('k3'), '암 200.0');
  assert.equal(p.text('thBase'), '2031');
  assert.equal(p.text('thChg'), '2년 변화');
  assert.match(p.text('lineB'), /2031–2033/);
  assert.match(p.$('lineChart').textContent, /2032/);
  assert.doesNotMatch(p.$('view').textContent, /2014|2024/);
});
test('이름에 든 태그는 글자로만 나오고, 틀린 DATA는 결과를 내지 않는다', () => {
  const x = open(F, { edit(D) { D.causes[1].name = '<img src=x onerror=alert(1)>'; } });
  assert.equal(x.document.querySelectorAll('img').length, 0);
  assert.match(x.text('k3'), /<img/);
  for (const edit of [(D) => { D.life.m[2] = '61'; }, (D) => { D.crude.all.pop(); }, (D) => { D.ages[0].f[0] = -1; }, (D) => { D.causes[0].all[0] = 9999; }]) {
    const p = open(F, { edit });
    assert.equal(p.$('view').hidden, true);
    assert.match(p.text('dataErr'), /DATA를 확인하세요/);
    assert.equal(p.text('heroV'), '—');
  }
});
