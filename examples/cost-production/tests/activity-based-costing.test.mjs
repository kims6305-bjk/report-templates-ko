import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('activity-based-costing'));
const n = (s) => Number(s.replace(/[^0-9]/g, ''));

test('정상: 샘플 배부액과 단위당 차이', () => {
  const p = page();
  // 배부율: 셋업 1.2억/200=60만, 검사 8천만/2000=4만, 자재 6천만/1000=6만, 가동 1.4억/20000=7천
  // A = 20×60만 + 400×4만 + 300×6만 + 12000×7천 = 1200만+1600만+1800만+8400만 = 1.3억
  assert.equal(p.text('pa-0'), '130,000,000');
  // B = 3600만+2400만+1800만+3500만 = 1.13억, C = 7200만+4000만+2400만+2100만 = 1.57억
  assert.equal(p.text('pa-1'), '113,000,000');
  assert.equal(p.text('pa-2'), '157,000,000');
  // 전통: 4억/50000h = 8000원/h → A 2.4억, B 9600만, C 6400만
  assert.deepEqual([0, 1, 2].map((j) => p.text('pt-' + j)), ['240,000,000', '96,000,000', '64,000,000']);
  // C 단위당 1.57억/3000=52,333.3→52,333, 6400만/3000=21,333.3→21,333, 차이 31,000
  assert.match(p.text('hero'), /\+31,000원.*C 맞춤형.*21,333원.*52,333원/);
  assert.match(p.text('recon'), /= 0원 · 일치/);
});
test('경계: 나누어떨어지지 않아도 칸의 합 = 활동원가', () => {
  const p = page();
  // 100원을 1:1:1로 → 33.3씩, 남는 1원은 첫 칸 → 34, 33, 33
  p.set('a0-cost', '100');
  for (const j of [0, 1, 2]) p.set('a0-use' + j, '1');
  assert.deepEqual([0, 1, 2].map((j) => n(p.text('al-0-' + j))), [34, 33, 33]);
  // 합계: 100 + 8천만 + 6천만 + 1.4억 = 280,000,100
  assert.equal(p.text('ft-cost'), '280,000,100');
  assert.equal([0, 1, 2].reduce((s, j) => s + n(p.text('ft-' + j)), 0), 280000100);
  assert.equal([0, 1, 2].reduce((s, j) => s + n(p.text('pt-' + j)), 0), 280000100);
});
test('경계: 글자·음수·빈칸은 칸 옆에 이유를 쓰고 결과를 내지 않는다', () => {
  for (const [v, why] of [['1만2천', /숫자만/], ['-5', /음수/], ['', /빈칸/], ['1.5', /정수/]]) {
    const p = page();
    p.set('a0-cost', v);
    assert.match(p.text('e-a0-cost'), why);
    assert.match(p.text('recon'), /계산 보류/);
    assert.equal(p.text('ft-cost'), '—');
    assert.doesNotMatch(p.text('hero'), /\d{2}/);
    p.set('a0-cost', '120,000,000');
    assert.equal(p.text('pa-0'), '130,000,000');
  }
});
test('경계: 소비량 0인 활동, 노동시간 0, 생산량 0이면 비교 보류', () => {
  let p = page();
  for (const j of [0, 1, 2]) p.set('a1-use' + j, '0');
  assert.match(p.text('recon'), /불일치/);
  assert.match(p.text('cmp'), /배부되지 않은 활동/);
  p = page();
  for (const j of [0, 1, 2]) p.set(`p${j}-dlh`, '0');
  assert.match(p.text('hero'), /직접노동시간 합계가 0/);
  p = page();
  for (const j of [0, 1, 2]) p.set(`p${j}-qty`, '0');
  assert.match(p.text('hero'), /생산량이 모두 0/);
});
test('경계: 이름에 넣은 태그는 글자로만 나온다', () => {
  const p = page();
  const e = p.document.querySelector('input[data-p="2"]');
  e.value = '<img src=x onerror=alert(1)>'; e.dispatch('input');
  assert.equal(p.document.querySelectorAll('img').length, 0);
  assert.match(p.text('hero'), /<img src=x/);
});
