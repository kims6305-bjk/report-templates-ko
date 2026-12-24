import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('foreign-direct-investment');
const rows = (p, id) => p.$(id).querySelectorAll('tr').map((r) => r.children.map((c) => c.textContent));
// 신고액 한 칸 = (8−업종)(6−국가)×2 + 20 + 분기무늬 + 연차×증가폭
// 분기 전체 = 36×21×2(1512) + 48×20(960) + 무늬 96 + 연차×30 → 2026년(연차 4) 2688, 2025년 2658

test('정상: 신고액, 전년 대비, 도착률, 누적', () => {
  const p = open(F);
  assert.equal(p.text('big'), '26.88');
  // 30/2658 = 1.13%
  assert.equal(p.text('yoy'), '전년 동기 대비 ▲ 1.1%');
  // 도착은 칸마다 10 적다: 2688−480 = 2208 → 82.14%. 1~3분기 누적 2688×3 = 8064
  assert.match(p.text('s1'), /22\.08억 달러, 도착률은 82\.1%.*80\.64억 달러, 전년 같은 기간 대비 ▲ 1\.1%/);
  // 전기·전자 5×6국 = +30, 의약·바이오 −3×6 = −18
  assert.equal(p.text('s2'), '전년 동기보다 가장 많이 늘어난 업종은 전기·전자(+0.30억 달러), 가장 많이 줄어든 업종은 의약·바이오(−0.18억 달러)입니다.');
});
test('정상: 투자국 표의 합이 합계와 같다', () => {
  const p = open(F);
  // 국가별 72×(6−국가)+160+16+20: 628, 556, 484, 412, 340, 268 = 2688
  assert.deepEqual(rows(p, 'co').map((r) => r[1]), ['6.28', '5.56', '4.84', '4.12', '3.40', '2.68']);
  assert.equal(rows(p, 'co')[0][2], '23.4%'); // 628/2688 = 23.36%
  assert.equal(rows(p, 'coF')[0][1], '26.88');
});
const tiny = () => ({ startYear: 2030, industries: ['<b>가</b>', '나'], countries: ['=갑', '그 밖'],
  declared: [[[0, 1, 1, 1, 100], [0, 0, 0, 0, 100]], [[50, 0, 0, 0, 0], [0, 0, 0, 0, 0]]],
  arrived: [[[0, 0, 0, 0, 300], [0, 0, 0, 0, 0]], [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]] });
test('DATA를 바꾸면 분기와 요약이 따라온다. 도착률은 100%를 넘을 수 있다', () => {
  const p = open(F, tiny);
  // 2031년 1분기 신고 200, 전년 1분기 50 → +300.0%, 도착 300/200 = 150.0%
  assert.equal(p.text('leadT'), '2031년 1분기 전 업종 신고액');
  assert.equal(p.text('yoy'), '전년 동기 대비 ▲ 300.0%');
  assert.match(p.text('s1'), /도착률은 150\.0%/);
  assert.equal(p.$('mcI').disabled, true); // 1분기는 누적과 같다
  assert.equal(p.$('view').querySelectorAll('b').length, 0);
});
test('경계: 전년 0과 이번 분기 0에서 나누지 않는다', () => {
  const p = open(F, tiny);
  const radios = p.$('list').querySelectorAll('input');
  const choose = (v) => { const r = radios.find((e) => e.getAttribute('value') === v); r.checked = true; r.dispatch('change'); };
  choose('0'); // 0 → 200
  assert.equal(p.text('yoy'), '전년 동기 대비 신규');
  choose('1'); // 50 → 0
  assert.equal(p.text('yoy'), '전년 동기 대비 ▼ 100.0%');
  assert.match(p.text('s1'), /신고액이 0이라 도착률은 없습니다/);
  assert.match(p.text('coN'), /0이라 비중을 계산하지 않습니다/);
  assert.doesNotMatch(p.$('view').innerHTML, /NaN|Infinity/);
});
test('경계: 분기 수가 다르면 멈춘다', () => {
  assert.match(open(F, (d) => { d.arrived[2][3].pop(); }).text('dataError'), /arrived/);
});
