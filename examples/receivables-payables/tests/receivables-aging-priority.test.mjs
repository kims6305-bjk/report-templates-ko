import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('receivables-aging-priority'));
const pr = (p) => p.$('prTbl').tBodies[0].querySelectorAll('tr').map((r) => r.querySelectorAll('td').map((c) => c.textContent));

test('정상: 2026-12-24 기준 샘플의 구간과 순위', () => {
  const p = page();
  // 경과일: A 11/15→39, C 10/02→83, D 8/20→126, E 11/28→26, F 10/25→60, G 7/10→167. B·H는 만기 전
  // 1~30: E 15,200,000 / 31~60: A 12,500,000 + F 6,400,000 = 18,900,000 / 61~90: C 21,700,000 / 90 초과: D+G 7,830,000
  assert.equal(p.text('s_nd'), '41,300,000원'); // 8,300,000 + 33,000,000
  assert.equal(p.text('s_b0'), '15,200,000원');
  assert.equal(p.text('s_b1'), '18,900,000원');
  assert.equal(p.text('s_b2'), '21,700,000원');
  assert.equal(p.text('s_b3'), '7,830,000원');
  // 연체 합 15.2+18.9+21.7+7.83 = 63.63백만, 전체 104.93백만 → 60.64%
  assert.equal(p.text('kLate'), '63,630,000원');
  assert.match(p.text('kLateRatio'), /60\.6%/);
  // 점수: C 21.7×83=1801.1, D 4.95×126=623.7, A 12.5×39=487.5, G 2.88×167=481.0, E 395.2, F 384.0
  assert.deepEqual(pr(p).slice(0, 4).map((r) => [r[1], r[5]]), [['가상전자 C', '1,801.1'], ['가상유통 D', '623.7'], ['가상상사 A', '487.5'], ['가상인쇄 G', '481.0']]);
  assert.equal(pr(p)[7][0], '—');
});

test('경계: 만기 당일, 30·31일, 90·91일', () => {
  const p = page();
  p.click('btnClear');
  // 기준일 2026-12-24에서 거꾸로: 0일, 1일 12/23, 30일 11/24, 31일 11/23, 90일 9/25, 91일 9/24
  ['2026-12-24', '2026-12-23', '2026-11-24', '2026-11-23', '2026-09-25', '2026-09-24'].forEach((d, i) => {
    p.click('btnAdd'); const id = 9 + i;
    p.set('name' + id, '갑' + i); p.set('amount' + id, String(10 ** i)); p.set('due' + id, d);
  });
  assert.equal(p.text('s_nd'), '1원');
  assert.equal(p.text('s_b0'), '110원');
  assert.equal(p.text('s_b1'), '1,000원');
  assert.equal(p.text('s_b2'), '10,000원');
  assert.equal(p.text('s_b3'), '100,000원');
  assert.equal(p.text('kLate'), '111,110원');
});

test('경계: 윤년 2월을 지나는 경과일', () => {
  const p = page();
  p.set('asOf', '2028-03-01'); p.set('due1', '2028-02-28');
  assert.equal(p.$('row1').querySelector('[data-o=days]').textContent, '2일');
});

test('잘못된 금액·날짜는 그 행만 빼고 알린다', () => {
  const p = page();
  for (const v of ['1만2천', '-500', '0', '', '1,5', '1e7']) {
    p.set('amount1', v);
    assert.notEqual(p.text('ea1'), '', v);
    assert.match(p.text('check'), /1행/);
    assert.equal(p.text('kLate'), '51,130,000원'); // 63,630,000 − 12,500,000
    assert.equal(p.text('kCnt'), '7곳');
  }
  p.set('amount1', '12,500,000'); p.set('due1', '2026-02-31');
  assert.match(p.text('ed1'), /만기일/);
});

test('기준일이 비면 결과를 내지 않는다', () => {
  const p = page();
  p.set('asOf', '');
  assert.match(p.text('eAsOf'), /기준일/);
  assert.equal(p.text('kLate'), '—');
  assert.equal(p.text('s_b3'), '—');
  assert.ok(p.$('btnCsv').disabled);
});

test('이름의 태그와 CSV 수식', () => {
  const p = page();
  p.set('name1', '<img src=x>'); p.set('name3', '=HYPERLINK("http://x")'); p.set('name4', '@SUM(1)');
  p.click('btnAdd');
  assert.equal(p.document.querySelectorAll('img').length, 0);
  p.click('btnCsv');
  const csv = p.blobs[0];
  assert.match(csv, /"'=HYPERLINK\(""http:\/\/x""\)"/);
  assert.match(csv, /,'@SUM\(1\),/);
  assert.match(csv, /연체 총액,63630000/);
});

test('구간별 막대의 채움 폭이 비중과 같고 실제로 그려진다', () => {
  const p = page();
  // 전체 104.93백만. 41.3 → 39.36%, 15.2 → 14.49%, 18.9 → 18.01%, 21.7 → 20.68%, 7.83 → 7.46%
  const fills = p.$('bars').querySelectorAll('.fill');
  assert.deepEqual(fills.map((f) => f.getAttribute('style')), ['39.36', '14.49', '18.01', '20.68', '7.46'].map((w) => `width:${w}%`));
  // span은 display:block이어야 width와 height가 먹는다
  const css = p.document.querySelector('style').textContent;
  assert.match(css, /\.fill\{[^}]*display:block/);
  assert.match(css, /\.track\{height:10px/);
});
