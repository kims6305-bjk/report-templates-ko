import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = (t, o = {}) => { const p = open(curated('log-timestamp-normalizer')); for (const k in o) p.set(k, o[k]); if (t !== undefined) p.set('src', t); return p; };
const times = (p) => p.$('wrap').querySelectorAll('.now').map((e) => e.textContent);
const why = (p) => p.$('fl').querySelectorAll('.why').map((e) => e.textContent);

test('정상: 가상 데이터 12줄 중 10줄 변환', () => {
  const p = page();
  assert.equal(p.text('nOk'), '10'); assert.equal(p.text('nBad'), '2'); // 2월 30일, 스택 줄
  const t = times(p); assert.deepEqual([...t].sort(), t);
  assert.equal(t[0], '2026-12-11 18:40:02.000');                       // 12/11을 월/일로
  assert.equal(t[1], '2026-12-24 09:02:36.000');
  assert.match(p.text('warn'), /해석 확인 1줄/);
});
test('경계: 연도 넘김, 윤년, 24시', () => {
  // 뉴욕 23:30 = UTC 다음 날 04:30 = 한국 13:30
  assert.deepEqual(times(page('2026-12-31T23:30:00-05:00 a')), ['2027-01-01 13:30:00.000']);
  assert.deepEqual(times(page('2028-02-29 00:00:00 a')), ['2028-02-29 00:00:00.000']);
  assert.match(why(page('2026-02-29 00:00:00 a'))[0], /28일까지/);
  assert.match(why(page('2026-12-31 24:00:00 a'))[0], /시가 24/);
});
test('경계: 서머타임으로 없는 시각과 두 번 있는 시각', () => {
  assert.match(why(page('2026-03-08 02:30:00 a', { zin: 'America/New_York' }))[0], /건너뛴 시각/);
  // 11월 1일 01:30은 EDT(-4)와 EST(-5) 두 번. 앞쪽 EDT → 05:30 UTC → 한국 14:30
  const p = page('2026-11-01 01:30:00 a', { zin: 'America/New_York' });
  assert.deepEqual(times(p), ['2026-11-01 14:30:00.000']); assert.match(p.text('warn'), /1줄/);
});
test('모르는 시간대 표기는 기본 시간대로 넘겨짚지 않는다', () => {
  const w = why(page('2026-12-24 09:00:00 CST a\n2026-12-24 09:00:00 NZDT b\n2026-12-24T09:00:00+9 c'));
  assert.equal(w.length, 3);
  assert.match(w[0], /CST는 .*알 수 없습니다/); assert.match(w[1], /NZDT/); assert.match(w[2], /\+9/);
});
test('epoch 자릿수와 버린 정밀도', () => {
  // 1,798,070,561초 = 2026-12-24 00:02:41 UTC
  assert.deepEqual(times(page('1798070561 a')), ['2026-12-24 09:02:41.000']);
  const p = page('1798070561123456 a', { fmt: 'ep' });
  assert.deepEqual(times(p), ['1798070561123']); assert.equal(p.$('lossy').hidden, false);
  assert.match(why(page('17980705612 a'))[0], /11자리/);
});
test('모호한 날짜 설정과 태그 입력', () => {
  assert.deepEqual(times(page('03/04/2026 10:00:00 a', { ord: 'dm' })), ['2026-04-03 10:00:00.000']);
  assert.equal(page('03/04/2026 10:00:00 a', { ord: 'no' }).text('nBad'), '1');
  assert.equal(page('2026-12-24 10:00:00 <img src=x>').$('wrap').querySelectorAll('img').length, 0);
});

// 2차: 약어 대조 결과
test('약어 시차와 북미 기준 안내, CST는 세 지역', () => {
  // 한국 = 현지 - 시차 + 9. CDT 00시 + 5 + 9 = 14시, PST 00시 + 8 + 9 = 17시, SGT 00시 - 8 + 9 = 01시
  for (const [z, h] of [['CDT', '14'], ['PST', '17'], ['SGT', '01']])
    assert.deepEqual(times(page('2026-12-24 00:00:00 ' + z + ' a')), ['2026-12-24 ' + h + ':00:00.000'], z);
  const p = page('2026-12-24 09:00:00 CST a'); assert.match(why(p)[0], /중국 .*미국 중부 .*쿠바/);
  assert.match(p.document.querySelector('details').textContent, /PST·PDT는 북미 기준/);
});
