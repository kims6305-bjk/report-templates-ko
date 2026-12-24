import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('parcel-mail-volume');
const m12 = (v, o = {}) => Array.from({ length: 12 }, (_, i) => o[i + 1] ?? v); // o는 달 번호로 바꿀 값
// 단위 백만 건
const mk = () => ({
  2024: { p: m12(100), m: m12(50), s: [2, 10], c: [9, 17] },
  2025: { p: m12(100, { 9: 220 }), m: m12(40), s: [1, 29], c: [10, 6] } });

test('정상: 연간 합계, 전년 대비, 피크, 비중', () => {
  const s = open(F, { edit: mk });
  assert.equal(s.text('total'), '13.20');             // 100×11+220 = 1,320백만 = 13.20억
  assert.equal(s.text('yoy'), '▲ 10.0%');             // 1320/1200
  assert.equal(s.text('peak'), '9월 2.20억');
  assert.equal(s.text('avg'), '1.10억');              // 1320/12 = 110백만
  assert.match(s.text('fields'), /월평균보다 ▲ 100\.0%/); // 220/110
  // 2025 택배 1320 / (1320+480) = 73.3%, 우편 26.7%. 2024 1200/1800 = 66.7%, 33.3%
  assert.match(s.text('share'), /2024택배 66\.7%우편 33\.3%2025택배 73\.3%우편 26\.7%/);
});
test('경계: 설이 1월이면 전월은 앞 해 12월, 앞 해가 없으면 —', () => {
  const s = open(F, { edit: () => { const d = mk(); d[2024].p[11] = 150; d[2024].s = [1, 1]; return d; } });
  const [y24, y25] = s.$('hol').children.map((r) => r.children.map((c) => c.textContent));
  assert.deepEqual(y25.slice(0, 4), ['2025', '1.29', '1.50', '1.00']);     // 2024-12 = 150
  assert.deepEqual(y25.slice(4), ['10.6', '2.20', '1.00']);                // 추석 10월, 전월 9월 220
  assert.equal(y24[2], '—');
  // 비교 가능한 명절 3번(2024 추석, 2025 설, 2025 추석). 전월이 더 많은 것은 2025년 두 번
  assert.equal(s.text('hh'), '명절 3번 중 2번은 전월 택배 물량이 더 많음');
});
test('경계: 전년 0은 비교 불가, 윤년 아닌 해의 2월 29일은 거부', () => {
  let s = open(F, { edit: () => { const d = mk(); d[2024].p = m12(0); return d; } });
  assert.equal(s.text('yoy'), '비교 불가');
  s = open(F, { edit: (d) => { d[2025].s = [2, 29]; } });
  assert.match(s.text('dataErr'), /2025년 설 날짜 2\.29은\(는\) 없는 날짜/);
  assert.equal(s.text('total'), '');
  s = open(F, { edit: (d) => { d[2024].s = [2, 29]; } });
  assert.equal(s.$('dataErr').hidden, true);
});
test('연도와 구분을 바꾼다', () => {
  const s = open(F, { edit: mk });
  s.document.querySelectorAll('#series button')[2].click();                // 합계 1320+480
  assert.equal(s.text('total'), '18.00');
  s.document.querySelectorAll('#years button')[0].click();                 // 2024: 1200+600, 앞 해 없음
  assert.equal(s.text('total'), '18.00');
  assert.equal(s.text('yoy'), '—');
  assert.match(s.text('fields'), /2023년 자료 없음/);
});
test('명절 날짜: 대조한 연도와 미확인 연도를 나눠 적는다', () => {
  // 천문연 달력자료: 2024 설 2/10·추석 9/17, 2025 설 1/29, 음력 8/1 = 2025-09-22 + 14일 = 10/6
  let s = open(F, { edit: mk });
  assert.match(s.text('hw'), /^2024, 2025년 명절 날짜는 한국천문연구원 달력자료와 대조/);
  assert.doesNotMatch(s.text('hw'), /미확인/);
  s = open(F);                                                             // 원래 DATA 다섯 해
  assert.match(s.text('hw'), /^2021, 2022, 2023, 2024, 2025년 명절 날짜는/);
  // 하루 어긋난 날짜와 대조하지 않은 연도는 미확인
  s = open(F, { edit: () => { const d = mk(); d[2025].c = [10, 5]; d[2026] = { ...mk()[2025], s: [2, 17], c: [9, 25] }; return d; } });
  assert.match(s.text('hw'), /^공휴일 미확인 연도: 2025, 2026년\..* 2024년 명절 날짜는/);
});
test('DATA: 열두 달이 아니면 계산하지 않는다', () => {
  let s;
  s = open(F, { edit: (d) => { d[2025].p.pop(); } });
  assert.match(s.text('dataErr'), /2025년 택배: 값이 12개여야 하는데 11개/);
});
