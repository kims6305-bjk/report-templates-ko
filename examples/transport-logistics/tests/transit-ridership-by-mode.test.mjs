import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('transit-ridership-by-mode');
const mk = (modes) => ({ years: [2024, 2025], regionNames: ['갑시', '을시'], modes, note: '' });
const A = { name: '전철', trend: [80, 100], regions: [70, 30], transfer: 40, pass: 10 };
const B = { name: '버스', trend: [320, 300], regions: [100, 200], transfer: 20, pass: 5 };

test('정상: 합계, 전년 대비, 가중 평균 비중', () => {
  const s = open(F, { edit: () => mk([A, B]) });
  assert.equal(s.text('heroVal'), '400만 명');              // 100+300
  assert.equal(s.text('heroDelta'), '±0.0%2024년 대비');    // 400 → 400
  // 환승 (100×40 + 300×20)/400 = 10000/400 = 25.0, 정기권 (100×10 + 300×5)/400 = 6.25 → 6.3
  assert.match(s.text('ratio'), /25\.0%환승 승차.*6\.3%정기권 승차/);
  assert.match(s.text('regions'), /갑시170을시230/);
  assert.match(s.text('regSum'), /지역 합계 400/);
  assert.equal(s.text('regWarn'), '');
});
test('수단을 고르면 그 수단 값만 쓴다', () => {
  const s = open(F, { edit: () => mk([A, B]) });
  s.$('modes').children[0].click();
  assert.equal(s.text('heroVal'), '100만 명');
  assert.equal(s.text('heroDelta'), '+25.0%2024년 대비');   // 20/80
  assert.match(s.text('ratio'), /40\.0%.*10\.0%/);
  s.click('reset');
  assert.equal(s.text('heroVal'), '400만 명');
});
test('경계: 전년 0은 비교 불가, 수송 인원이 모두 0이면 비중 —', () => {
  const s = open(F, { edit: () => mk([{ ...A, trend: [0, 0], regions: [0, 0] }]) });
  assert.equal(s.text('heroDelta'), '비교 불가2024년 대비');
  assert.match(s.text('ratio'), /^—환승 승차—정기권 승차$/);
});
test('경계: 지역 합이 전체와 다르면 알리고, 150% 비중은 계산하지 않는다', () => {
  let s = open(F, { edit: () => mk([{ ...A, regions: [70, 20] }]) });
  assert.match(s.text('regWarn'), /지역 합계 90.*전체 값 100/);
  s = open(F, { edit: () => mk([{ ...A, transfer: 150 }]) });
  assert.match(s.text('dataErr'), /100%를 넘습니다/);
  assert.equal(s.$('view').hidden, true);
});
test('DATA: 연도를 바꾸면 설명 문구가 따라온다', () => {
  const s = open(F, { edit: () => ({ ...mk([A, B]), years: [2030, 2031] }) });
  assert.match(s.text('basis'), /2031년 기준/);
  assert.equal(s.text('trendCap'), '2030~2031년 · 연간 일평균');
  assert.match(s.text('heroDelta'), /2030년 대비/);
  assert.match(s.text('heroLbl'), /^전철·버스 합계/);
});
test('원래 DATA의 지역 합은 수단마다 전체와 맞는다', () => {
  const s = open(F);
  assert.equal(s.text('heroVal'), '290만 명');              // 100+140+50
  assert.equal(s.text('regWarn'), '');
});
