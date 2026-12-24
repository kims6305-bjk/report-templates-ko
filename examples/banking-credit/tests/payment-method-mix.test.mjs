import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('payment-method-mix');
test('정상: 2025년 전년 대비', () => {
  const p = open(F);
  // 2700/2250=1.2 → +20.0%. 건당 2700억/225만=12만원, 전년 2250/200=11.25만원 → 12/11.25=+6.7%
  assert.match(p.text('deck'), /\+20\.0% 전년 대비/);
  assert.equal(p.text('per'), '120,000원'); assert.match(p.text('perChg'), /\+6\.7%/);
  // 교통: 2700×11%=297, 2250×9%=202.5 → +46.7%
  assert.match(p.text('rank'), /^1교통\+46\.7%2오프라인 유통\+30\.0%/);
  assert.match(p.text('tfoot'), /2,700억원\+20\.0%/);
});
test('정상: 3년 연평균', () => {
  const p = open(F); p.document.querySelector('[data-b="cagr"]').click();
  // 1.2164^3=1.8 이고 2700/1500=1.8 → +21.6%. 비중 30.0-17.0=13.0%p
  assert.match(p.text('deck'), /\+21\.6% 3년 연평균/);
  assert.equal(p.text('shrChg'), '+13.0%p (2022년 대비)');
});
test('경계: 3년 전 자료가 없으면 짧은 기간으로 바꿔 계산하지 않는다', () => {
  const p = open(F); p.set('year', 1); p.document.querySelector('[data-b="cagr"]').click();
  assert.match(p.text('deck'), /비교 불가\(2018년 자료 없음\)/); assert.match(p.text('rank'), /비교 불가/);
  p.set('year', 0); p.document.querySelector('[data-b="yoy"]').click();
  assert.match(p.text('deck'), /비교 불가\(2019년 자료 없음\)/);
});
test('경계: 2024년 업종 금액은 반올림해도 합이 전체와 같다', () => {
  const p = open(F); p.set('year', 4);
  // 2250×(35,19,24,9,6,7)% = 787.5 427.5 540 202.5 135 157.5. 내림 합 2248, 남은 2를 앞의 .5 두 개에
  const a = p.document.querySelectorAll('#tbody tr').map((r) => +r.children[3].textContent.replace(/\D/g, '')).sort((x, y) => y - x);
  assert.deepEqual(a, [788, 540, 428, 202, 157, 135]); // 합 2250
});
const D = () => ({ years: [2030, 2031], focus: '나', amount: [100, 50], count: [10, 0], methods: ['가', '나'], methodShare: [[40, 60], [70, 30]], sectors: ['<b>x</b>', 'y'], sectorShare: [[50, 50], [50, 50]] });
test('DATA 교체: 감소, 0건, 태그 글자', () => {
  const p = open(F, D());
  assert.match(p.text('deck'), /2031년 · −50\.0%/); // 50/100-1
  assert.equal(p.text('per'), '—'); assert.match(p.text('perChg'), /계산 불가/);
  assert.match(p.text('methodTop'), /가 \+30\.0%p/); // 70-40
  assert.match(p.text('k-main'), /^나 하루/);
  assert.match(p.text('tbody'), /<b>x<\/b>/); assert.equal(p.document.querySelectorAll('#tbody b').length, 0);
});
test('경계: 비중 합이 100이 아니면 멈춘다', () => {
  const d = D(); d.sectorShare[1] = [50, 40];
  const p = open(F, d); assert.match(p.text('dataErr'), /2031년 sectorShare 합이 100이 아님/); assert.equal(p.text('deck'), '');
});
