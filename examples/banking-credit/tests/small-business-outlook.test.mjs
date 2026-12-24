import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated, textBoxes } from './dom.mjs';
const F = curated('small-business-outlook');
test('정상: 전체 지수와 매출은 가중평균', () => {
  const p = open(F);
  // .30×81+.12×70+.18×76+.14×73+.06×79+.07×92+.05×84+.08×104 = 24.3+8.4+13.68+10.22+4.74+6.44+4.2+8.32 = 80.30
  assert.equal(p.text('hero'), '80.3'); assert.match(p.text('heroNote'), /기준 100 대비 −19\.7/);
  // -.75-.84-.36-.63+.06+.385-.025+.24 = -1.92
  assert.equal(p.text('sales'), '−1.9%'); assert.match(p.text('divDek'), /8개 업종 중 7곳/);
});
test('정상: 업종을 누르면 바뀌고 다시 누르면 전체로', () => {
  const p = open(F), b = () => p.document.querySelector('[data-ind="0"]');
  b().click(); assert.equal(p.text('hero'), '81.0'); assert.match(p.text('heroNote'), /전월 82\.0 → −1\.0/);
  // 제조업 창업 1080+940+1200+1030+990+950+880+890+1000+1030+990+900 = 11,880
  assert.match(p.text('d2'), /창업 11,880건/);
  b().click(); assert.equal(p.text('hero'), '80.3');
});
const D = () => ({ indexStart: '2027-12', flowStart: '2027-11', salesMonth: '2027-12', surveyMonth: '2027-12', industries: [
  { name: '<i>가</i>', weight: 0.25, sales: 4, index: [120, 130], open: [10, 20], close: [5, 10] },
  { name: '나', weight: 0.75, sales: 0, index: [100, 110], open: [30, 40], close: [20, 15] }] });
test('DATA 교체: 범위 밖 지수, 연도 넘김, 태그 글자', () => {
  const p = open(F, D());
  assert.equal(p.text('hero'), '115.0'); // .25×130+.75×110 = 32.5+82.5
  assert.match(p.text('dateline'), /2028년 1월 전망/); assert.match(p.text('divDek'), /2개 업종 중 0곳/);
  assert.equal(p.text('net'), '+50'); assert.match(p.text('netNote'), /폐업 50건, 창업 100건당 50\.0건/); // 100-50
  const w = p.document.querySelectorAll('.bar i').map((e) => /left:([\d.]+)%;width:([\d.]+)%/.exec(e.attrs.style).slice(1).map(Number));
  assert.ok(w.every(([l, x]) => l >= 0 && l + x <= 100.05));
  assert.equal(p.document.querySelectorAll('.nm i').length, 0);
});
test('경계: 창업 0건이면 비율을 내지 않는다', () => {
  const d = D(); d.industries.forEach((x) => { x.open = [0, 0]; });
  const p = open(F, d); assert.match(p.text('netNote'), /비율 계산 불가/); assert.equal(p.text('net'), '−50');
});
test('경계: 가중치 합이 1이 아니면 멈춘다', () => {
  const d = D(); d.industries[0].weight = 0.3;
  const p = open(F, d); assert.match(p.text('dataErr'), /가중치 합/); assert.equal(p.text('lead'), '');
});
test('좌표: 그래프 폭이 상자 폭과 같고 선 끝 라벨이 그 안에 든다', () => {
  // 1440px 화면: 본문 1180-48=1132, 오른쪽 칸 1132×1/2.1=539, 안쪽 여백 20 → 519. 옛 고정 폭 560은 41px이 밀려 나갔다.
  // 오른쪽 여백 74: 라벨 시작 519-74+6=451, '기준 100'은 한글 2자 24 + 나머지 4자 28.8 = 52.8 → 끝 503.8 < 519
  for (const id of ['c1', 'c2']) {
    const svg = open(F, undefined, { width: 519 }).document.querySelector('#' + id + ' svg');
    assert.equal(svg.getAttribute('viewBox'), '0 0 519 200');
  }
  const b = textBoxes(open(F, undefined, { width: 519 }).document.querySelector('#c1 svg')).find((x) => x.t === '기준 100');
  assert.equal(b.l, 451); assert.equal(b.r.toFixed(1), '503.8');
});
