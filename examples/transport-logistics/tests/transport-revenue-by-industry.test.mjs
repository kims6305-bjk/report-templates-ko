import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('transport-revenue-by-industry');
// 3개 연도, longLag 2
const mk = () => ({ years: [2023, 2024, 2025], longLag: 2, industries: [
  { name: '갑운송', p: [100, 200, 300], f: [100, 200, 100], pv: [10, 10, 20], fv: [5, 5, 4] },
  { name: '을운송', p: [50, 50, 50.5], f: [50, 150, 149.5], pv: [1, 1, 1], fv: [1, 1, 1] }] });
const row = (s, i) => s.$('board').children[i].textContent.replace(/\s+/g, ' ');

test('정상: 합계, 전년 대비, 단위당 수입', () => {
  const s = open(F, { edit: mk });
  assert.equal(s.text('big'), '400억원');                        // 300+100
  assert.equal(s.text('diff'), '전년보다 ±0억원 ±0.0%');         // 400 → 400
  assert.equal(s.text('parts'), '여객 +100억원 · 화물 −100억원');
  // 여객 300억/20만 명 = 150,000원, 전년 200억/10만 = 200,000원 → -25%
  assert.match(s.text('split'), /여객300억원\+50\.0%20만 명\+100\.0%150,000원\/명−25\.0%/);
  // 화물 100억/4만 톤 = 250,000원, 전년 200억/5만 = 400,000원 → -37.5%
  assert.match(s.text('split'), /화물100억원−50\.0%4만 톤−20\.0%250,000원\/톤−37\.5%/);
  assert.match(row(s, 0), /갑운송400 ?66\.7%/);                  // 400/600
  assert.match(row(s, 1), /을운송200 ?33\.3%±0\.0%/);            // 50.5+149.5 = 200, 전년 200
  assert.match(row(s, 2), /전체2개 업종 합계600100\.0%±0\.0%/);
});
test('몇 년 전 대비로 바꾸면 그 해와 비교한다', () => {
  const s = open(F, { edit: mk });
  assert.equal(s.text('qoq'), '2년 전 대비');
  s.click('qoq');
  assert.equal(s.text('diff'), '2년 전보다 +200억원 +100.0%');   // 200 → 400
});
test('경계: 잘못된 칸은 옆에 이유를 적고 결과를 비운다', () => {
  const s = open(F, { edit: mk });
  const cell = (k, i) => s.document.querySelectorAll('#rows input').find((e) => e.dataset.k === k && e.dataset.i === String(i));
  const put = (v) => { const c = cell('p', 2); c.value = v; c.dispatch('input'); };
  for (const [bad, why] of [['1만2천', '숫자가 아닙니다'], ['', '비어 있습니다'], ['-3', '음수입니다'], ['1,2', '숫자가 아닙니다'], ['1 2', '숫자가 아닙니다'], ['150%', '숫자가 아닙니다'], ['1.25', '소수 첫째 자리까지만 됩니다'], ['99999999', '9,999,999를 넘습니다']]) {
    put(bad);
    assert.equal(s.text('e-p-2'), why, bad);
    assert.equal(s.text('big'), '—');
    assert.match(row(s, 2), /합계——/);                           // 전체 합계도 비운다
  }
  put('1,300.5');                                                // 1300.5+100
  assert.equal(s.text('big'), '1,400.5억원');
  assert.equal(s.text('e-p-2'), '');
  assert.equal(s.text('modn'), '바꾼 칸 1개');
});
test('경계: 기준값 0, 비교할 해가 없음', () => {
  let s = open(F, { edit: () => { const d = mk(); d.industries[0].p[1] = 0; return d; } });
  assert.match(s.text('split'), /여객300억원기준 0/);
  s = open(F, { edit: () => { const d = mk(); d.longLag = 5; return d; } });
  s.click('qoq');
  assert.equal(s.text('diff'), '5년 전 값이 없습니다');
});
test('DATA: 연도와 업종을 바꾸면 제목·합계 문구가 따라온다', () => {
  const s = open(F, { edit: () => { const d = mk(); d.years = [2030, 2031, 2032]; d.industries.push({ name: '<i>병</i>', p: [1, 1, 1], f: [1, 1, 1], pv: [1, 1, 1], fv: [1, 1, 1] }); return d; } });
  assert.equal(s.text('basis'), '2032년');
  assert.match(row(s, 3), /3개 업종 합계602/);
  assert.match(row(s, 2), /^<i>병<\/i>/);
  assert.match(open(F, { edit: (d) => { d.years[1] = 2030; } }).text('dataErr'), /1년 간격/);
});
