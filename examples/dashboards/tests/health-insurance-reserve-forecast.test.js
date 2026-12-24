'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { load, read } = require('./harness');
const S = 'health-insurance-reserve-forecast';
const rows = p => p.q('#fcTable tbody').kids.map(r => r.kids.map(c => c.textContent));

test('정상: 2025년 수지와 적립금', () => {
  const p = load(S);
  // 100.3 − 101.8 = −1.5, 전년 96.9 − 95.2 = +1.7 → 적자전환
  assert.equal(p.text('balance'), '−1.5조원');
  assert.match(p.q('[data-k="delta"]').textContent, /적자전환 · 2024년 \+1\.7조원/);
  // 17.0 +3.1 +0.7 −0.2 −2.8 −0.3 +2.8 +3.6 +4.1 +1.7 −1.5 = 28.2
  assert.equal(p.q('[data-k="reserve"]').textContent, '28.2조원');
  // 28.2 ÷ (101.8/12) = 3.32개월
  assert.match(p.q('[data-k="months"]').textContent, /3\.3개월분/);
});
test('정상: 기본 증가율 전망과 소진 연도', () => {
  const p = load(S);
  // 수입 (100.3/88.1)^(1/3) = 1.0442 → 4.4%, 지출 (101.8/84.5)^(1/3) = 1.0641 → 6.4%
  assert.equal(p.$('gIn').value, '4.4'); assert.equal(p.$('gOut').value, '6.4');
  // 2026: 100.3×1.044=104.71, 101.8×1.064=108.32 → 104.7−108.3=−3.6 → 24.6
  // 2027: 109.32, 115.25 → 109.3−115.2=−5.9 → 18.7
  // 2028: 114.13, 122.62 → 114.1−122.6=−8.5 → 10.2
  // 2029: 119.15, 130.47 → 119.2−130.5=−11.3 → −1.1 소진
  assert.deepEqual(rows(p), [
    ['2026', '104.7', '108.3', '−3.6', '24.6'], ['2027', '109.3', '115.2', '−5.9', '18.7'],
    ['2028', '114.1', '122.6', '−8.5', '10.2'], ['2029', '119.2', '130.5', '−11.3', '−1.1']]);
  assert.match(p.text('fcLine'), /^2029년 소진/);
});
test('경계: 증가율 0%면 해마다 −1.5, 10년 뒤 13.2', () => {
  const p = load(S); p.type('gIn', '0'); p.type('gOut', '0');
  const r = rows(p); // 28.2 − 1.5×10 = 13.2
  assert.equal(r.length, 10); assert.deepEqual(r[9], ['2035', '100.3', '101.8', '−1.5', '13.2']);
  assert.match(p.text('fcLine'), /2035년까지 소진 없음/);
});
test('경계: 빈칸·문자·범위 밖은 직전 값으로 전망하지 않는다', () => {
  for (const v of ['', 'abc', '1 2', '30.1', '-20.1', '4,4']) {
    const p = load(S); p.type('gOut', v);
    assert.equal(p.text('fcLine'), '전망 —', v); assert.equal(rows(p).length, 0);
    assert.equal(p.$('gOut').getAttribute('aria-invalid'), 'true');
    assert.doesNotMatch(p.ctx.__dash.csvText(), /전망\(수입/);
    p.type('gOut', '6.4'); assert.equal(rows(p).length, 4); // 고치면 되살아난다
  }
});
test('경계: 상한 30%·하한 −20%와 유니코드 마이너스 허용', () => {
  const p = load(S); p.type('gIn', '30'); p.type('gOut', '−20%');
  // 2026: 100.3×1.3 = 130.39 → 130.4, 101.8×0.8 = 81.44 → 81.4, 28.2+49.0 = 77.2
  assert.deepEqual(rows(p)[0], ['2026', '130.4', '81.4', '+49.0', '77.2']);
});
test('요율: 2023년부터 소득 대비 요율이 기준, 2022년까지는 곱한 환산값', () => {
  const p = load(S), note = () => p.q('[data-k="rateNote"]').textContent;
  // 2025: 0.9182 ÷ 7.09 = 0.129506 → 12.95%. 거꾸로 7.09 × 12.95% = 0.91816이라 곱하면 기준 요율과 어긋난다
  assert.match(note(), /2025년 장기요양 기준 요율은 소득 대비 0\.9182%, .*0\.9182% ÷ 7\.09% ≒ 12\.95% · 건강보험료율은 전년과 같음/);
  // 2022: 6.99 × 12.27% = 0.857673 → 0.8577
  p.$('year').value = '2022'; p.$('year').fire('change');
  assert.match(note(), /6\.99% × 12\.27% = 0\.8577% · 건강보험료율은 전년 대비 \+0\.13%p/);
});
test('요율 표: 2026년 행이 맨 위, 연도별 값', () => {
  const p = load(S), t = p.q('#rateTable tbody').kids.map(r => r.kids.map(c => c.textContent));
  assert.equal(t.length, 11); // 2016~2026
  // 0.9448 ÷ 7.19 = 0.131405 → 13.14%
  assert.deepEqual(t[0], ['2026', '7.19%', '13.14%', '0.9448%']);
  assert.deepEqual(t[1], ['2025', '7.09%', '12.95%', '0.9182%']);
  // 0.9082 ÷ 7.09 = 0.128096 → 12.81%
  assert.deepEqual(t[3], ['2023', '7.09%', '12.81%', '0.9082%']);
  // 6.12 × 6.55% = 0.40086 → 0.4009
  assert.deepEqual(t[10], ['2016', '6.12%', '6.55%', '0.4009%']);
  // CSV: 2026년은 요율만 있고 가상 금액 칸은 빈칸
  assert.match(p.ctx.__dash.csvText(), /\r\n보험료율만,2026,,,,,,7\.19,13\.14,0\.9448\r\n/);
});
test('안내: 현재 요율과 미확인 2027년을 구분한다', () => {
  const h = read(S);
  assert.match(h, /2026-12-24 기준, 신고 전 원문 확인/); assert.match(h, /2026년 건강보험 7\.19%, 장기요양 13\.14%/);
  assert.match(h, /2027년은 [^<]*\(미확인\)/); assert.doesNotMatch(h, /대조하지 않았습니다/);
});
