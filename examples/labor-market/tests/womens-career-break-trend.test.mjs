import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('womens-career-break-trend');
const rows = (p) => p.$('tbody').children.map((r) => r.children.slice(0, 3).map((c) => c.textContent));

test('정상: 2025년 참가율, 경력단절 수와 비율, M자 골', () => {
  const p = open(F);
  // 경제활동인구 10+60+120+105+96+105+122+126+108+85+110 = 1047, 인구 2000 → 52.35 → 52.4
  assert.equal(p.text('big'), '52.4%');
  // 2024: 1034 ÷ 1993 = 51.88 → 51.9, 52.4 − 51.9 = 0.5
  assert.equal(p.text('bDelta'), '▲ 0.5%p · 전년 51.9% 대비');
  // 101 + 590 + 510 + 120 = 1321, 기혼 600+2000+2500+1200 = 6300 → 20.97%
  assert.equal(p.text('fCnt'), '1,321천명');
  assert.equal(p.text('fRate'), '21.0%');
  // 25~29세 120/150 = 80.0, 35~39세 96/160 = 60.0
  assert.equal(p.text('fDip'), '20.0%p');
  assert.equal(p.text('fDipS'), '25~29세 80.0% → 35~39세 60.0%');
});

test('연령대를 고르면 인원·비율·표가 함께 바뀌고 합이 맞는다', () => {
  const p = open(F);
  p.set('age', '1');
  // 120+150+270+30+20 = 590, 590 ÷ 2000 = 29.5%
  assert.equal(p.text('fCnt'), '590천명');
  assert.equal(p.text('fRate'), '29.5%');
  // ÷590: 20.339 25.424 45.763 5.085 3.390 → 내림 합 99.7, 나머지 3개는 5.085(.85) 45.763(.63) 20.339→.39 / 25.424→.24 / 3.390→.90
  // 큰 순서: 3.390(.90) 5.085(.85) 45.763(.63) → 3.4, 5.1, 45.8
  assert.deepEqual(rows(p), [['결혼', '120', '20.3%'], ['임신·출산', '150', '25.4%'], ['육아', '270', '45.8%'], ['자녀교육', '30', '5.1%'], ['가족돌봄', '20', '3.4%']]);
  assert.equal(p.text('tPct'), '100.0%');
  assert.equal(p.text('tNote'), '30~39세에서 가장 많은 사유는 육아(45.8%)입니다. 다음은 임신·출산(25.4%)로 20.4%p 차이입니다.');
});

test('경계: 첫 연도는 전년과 비교하지 않는다', () => {
  const p = open(F);
  p.set('year', '0');
  assert.equal(p.text('bDelta'), '2015년 이전 자료 없음');
  assert.equal(p.text('fCntS'), '전년 비교 불가');
  assert.match(p.text('trHint'), /옅은 선은 그 뒤/);
});

test('경계: 낮아지기만 하면 골이 없다고 하고, 0명이면 구성비를 내지 않는다', () => {
  const p = open(F, { data: (d) => { const r = d.rows.at(-1); r[2] = r[1].map((n, i) => Math.round(n * (0.9 - i * 0.05))); r[4] = r[4].map(() => [0, 0, 0, 0, 0]); } });
  assert.equal(p.text('fDip'), '없음');
  assert.equal(p.text('fCnt'), '0천명');
  assert.equal(p.text('tPct'), '—');
  assert.match(p.text('tNote'), /낼 수 없습니다/);
  assert.doesNotMatch(p.document.body.innerHTML.split('<script')[0], /NaN|Infinity/);
});

test('DATA를 바꾸면 목록·표·문구가 따라오고, 어긋난 자료는 멈춘다', () => {
  const p = open(F, { data: () => ({ ages: ['갑', '을', '병'], mFrom: 0, mTo: 2, groups: [['<b>모두', [0, 1, 2]]], reasons: ['하나', '둘'], rows: [[2030, [100, 100, 100], [50, 50, 50], [100], [[10, 10]]], [2031, [100, 100, 100], [60, 30, 45], [100], [[5, 5]]]] }) });
  // 135/300 = 45.0, 전년 50.0
  assert.equal(p.text('bDelta'), '▼ 5.0%p · 전년 50.0% 대비');
  assert.equal(p.text('fDipS'), '갑 60.0% → 을 30.0%');
  assert.match(p.text('fCntS'), /▼ 10천명/);
  assert.match(p.text('tNote'), /하나, 둘\(50\.0%\)입니다\.$/);
  assert.equal(p.$('age').querySelectorAll('b').length, 0);
  const q = open(F, { data: (d) => { d.rows[0][2][0] = 9999; } });
  assert.match(q.text('dataErr'), /2015년: 15~19세 경제활동인구가 인구보다 많거나/);
});
