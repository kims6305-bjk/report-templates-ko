import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('job-vacancy-ratio-trend');
const cells = (r) => r.children.map((c) => c.textContent);

test('정상: 제조업 2026년 3분기 구인배수·빈일자리율·합계', () => {
  const p = open(F);
  p.set('selInd', '0');
  // 신규 구인 980+2390+2190+330 = 5890, 구직 15500 → 0.38 / 전분기 (1010+2480+2290+360 = 6140) ÷ 15000 = 0.409… → 0.41
  assert.equal(p.text('hero'), '0.38배');
  assert.equal(p.text('heroDelta'), '전분기 0.41배, −0.03배');
  assert.equal(p.text('heroSub'), '구직자 100명당 신규 구인 38명');
  const rows = p.$('tbody').children.map(cells);
  assert.equal(rows.length, 5);
  // 빈일자리 750+1990+1990+330 = 5060, 전분기 780+2070+2080+360 = 5290 → −230
  // 근로자 29860+59860+79860+49860 = 219440 → 5060 ÷ 224500 = 2.25…% → 2.3
  // 전분기 219520 → 5290 ÷ 224810 = 2.35…% → 2.4 → −0.1
  assert.deepEqual(rows[4], ['제조업', '합계', '5,060', '−230명', '2.3%', '−0.1%p', '5,890', '−250명']);
  const n = (s) => Number(s.replace(/,/g, ''));
  assert.equal(rows.slice(0, 4).reduce((s, r) => s + n(r[2]), 0), 5060);
  // −230 ÷ 5290 = −4.35% → −4.3
  assert.match(p.text('kpis'), /빈일자리 전분기 대비−4\.3%/);
});

test('경계: 첫 분기는 비교하지 않고, 분기가 해를 넘겨도 이어진다', () => {
  const p = open(F);
  p.set('selQ', '0');
  assert.equal(p.text('heroDelta'), '전분기 자료 없음');
  assert.equal(p.text('basis'), '기준 분기: 2024년 4분기');
  assert.ok(p.$('tbody').children.every((r) => cells(r)[3] === '—'));
  assert.doesNotMatch(p.$('line').innerHTML, /NaN|Infinity/);
  p.set('selQ', '1'); // 24년 4분기 → 25년 1분기
  assert.match(p.text('heroDelta'), /^전분기 0\.\d\d배, /);
});

test('경계: 구직자 0명이면 배수를 내지 않는다', () => {
  const p = open(F, { data: (d) => { d.industries.forEach((i) => i.q.forEach((r) => { r[3] = 0; })); } });
  assert.equal(p.text('hero'), '—');
  assert.match(p.text('heroSub'), /0명이라/);
  assert.match(p.text('line'), /낼 수 있는 분기가 없습니다/);
});

test('DATA를 바꾸면 목록·표·그래프·문구가 따라온다', () => {
  const p = open(F, { data: () => ({
    quarters: [[2030, 4], [2031, 1]], sizes: ['작음', '큼'],
    industries: [{ name: '갑업', q: [[[90, 95], [10, 5], [30, 20], 100], [[80, 90], [20, 10], [60, 60], 100]] },
      { name: '을<b>업', q: [[[10, 10], [0, 0], [0, 0], 100], [[10, 10], [40, 0], [0, 0], 100]] }],
  }) });
  // 구인 120 ÷ 구직 200 = 0.60, 전분기 50 ÷ 200 = 0.25 → +0.35
  assert.equal(p.text('hero'), '0.60배');
  assert.equal(p.text('heroDelta'), '전분기 0.25배, +0.35배');
  assert.match(p.text('barCap'), /2031년 1분기 · 2개 산업 합계 70명/);
  assert.equal(p.$('bars').querySelectorAll('g')[0].getAttribute('aria-label'), '을<b>업 40명'); // 큰 값부터
  assert.equal(p.$('tbody').querySelectorAll('b').length, 0);
  // 갑업 작음: 20 ÷ 100 = 20.0%, 전분기 10 ÷ 100 = 10.0%
  assert.deepEqual(cells(p.$('tbody').children[0]).slice(4, 6), ['20.0%', '+10.0%p']);
  const q = open(F, { data: (d) => { d.quarters[3] = [2026, 4]; } });
  assert.match(q.text('dataErr'), /빠짐없이/);
});

test('막대를 누르면 산업이 선택되고 다시 누르면 전체로', () => {
  const p = open(F);
  p.$('bars').querySelector('[data-k="1"]').click();
  assert.equal(p.text('heroLab'), '건설업 구인배수');
  p.$('bars').querySelector('[data-k="1"]').click();
  assert.equal(p.text('heroLab'), '전체 산업 구인배수');
});
