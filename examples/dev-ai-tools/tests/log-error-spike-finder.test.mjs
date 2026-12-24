import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = (log, z) => { const p = open(curated('log-error-spike-finder')); if (z) for (const k in z) p.set(k, z[k]); if (log !== undefined) p.set('log', log); return p; };

test('정상: 가상 데이터 20줄', () => {
  const p = page();
  // 시각 있는 오류 9건(02:55 1, 03:10~03:20 6, 03:27 1, 03:46 1), 경고 3, 정보 6, 해석 불가 2 → 20
  assert.match(p.text('tally'), /오류9경고3정보6해석 불가2/);
  assert.equal(p.text('sum'), '20');
  assert.equal(p.text('bigTime'), '12:10–12:20');   // 03:10 UTC + 9시간
  assert.equal(p.text('bigCnt'), '▲ 오류 6건');
  assert.equal(p.text('barSum'), '9');
});
test('경계: 기준과 건수가 같으면 급증(소수 찌꺼기로 놓치지 않음)', () => {
  // 10분 구간 3개에 오류 7·2·1건. 평균 10/3 × 2.1배 = 7건 → 첫 구간 7건은 "이 이상"이라 급증
  const at = (m, n) => Array.from({ length: n }, (_, i) => `2026-12-22 03:${String(m + i).padStart(2, '0')}:00 ERROR x`);
  const p = page([...at(0, 7), ...at(10, 2), ...at(20, 1)].join('\n'));
  p.set('mul', '2.1');
  assert.equal(p.text('bigCnt'), '▲ 오류 7건');
});
test('경계: 연도 넘김과 윤일', () => {
  const p = page('2026-12-31 15:30:00 ERROR a\n2028-02-29 00:00:00 INFO b\n2026-02-29 00:00:00 INFO c');
  assert.match(p.text('tbl'), /2027-01-01 00:30:00/);  // 15:30 + 9시간 = 다음 해 00:30
  assert.match(p.text('tbl'), /2028-02-29 09:00:00/);
  assert.match(p.text('tbl'), /없는 날짜·시각/);          // 2026년은 윤년이 아님
});
test('모르는 시간대 약어는 원본 시간대로 넘겨짚지 않는다', () => {
  const p = page('2026-12-22 03:00:00 CST ERROR a\n2026-12-22 03:00:00+9 ERROR b\n2026-12-22 03:00:00 WARN c');
  assert.match(p.text('tally'), /경고1정보0해석 불가2/);
  assert.match(p.text('tbl'), /시간대 CST는 읽지 않음/);
});
test('잘못된 배수는 직전 값을 썼다고 알린다', () => {
  const p = page(); p.set('mul', '30');
  assert.match(p.text('mulErr'), /지금은 2배로 계산 중/); assert.equal(p.text('bigCnt'), '▲ 오류 6건');
  p.set('mul', '-1'); assert.match(p.text('mulErr'), /2배로 계산 중/);
});
test('로그 속 태그는 실행되지 않고 확인 안내가 있다', () => {
  const p = page('2026-12-22 03:00:00 ERROR <img src=x>');
  assert.equal(p.$('tbl').querySelectorAll('img').length, 0);
  assert.match(p.document.querySelector('.caution').textContent, /놓칠 수 있으니 사람이/);
  assert.equal(p.text('srcTag'), '직접 입력');
});

// 2차: 약어 대조 결과
test('줄에 적힌 약어 시차: EST -5, EDT -4, PST -8, PDT -7', () => {
  // UTC로 바꾼 뒤 서울 +9: 00시 + 5 + 9 = 14시, + 4 + 9 = 13시, + 8 + 9 = 17시, + 7 + 9 = 16시
  for (const [z, h] of [['EST', '14'], ['EDT', '13'], ['PST', '17'], ['PDT', '16']])
    assert.match(page('2026-12-22 00:00:00 ' + z + ' INFO a').text('tbl'), new RegExp('2026-12-22 ' + h + ':00:00'), z);
  const p = page(); assert.match(p.text('fromHint'), /미국 기준/);
  assert.match(p.document.querySelector('footer').textContent, /브리티시컬럼비아는 2026-03-09부터/);
});
