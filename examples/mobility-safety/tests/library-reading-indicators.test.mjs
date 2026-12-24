import test from 'node:test'; import assert from 'node:assert/strict';
import { page, rows, texts, rejects, TAG, noTag } from './util.mjs';
const S = 'library-reading-indicators';
const small = (d) => ({ ...d, years: [2023, 2024, 2025], surveys: [2023, 2025], ages: ['청년', '노년'], regions: [
  { name: '가', pop: [100, 100, 100], lib: [1, 1, 2], hold: [200, 200, 250], loan: [0, 300, 450], ageShare: [50, 50], rate: [[60, 40], [80, 20]] },
  { name: '나', pop: [300, 300, 300], lib: [3, 3, 0], hold: [300, 300, 300], loan: [300, 300, 300], ageShare: [50, 50], rate: [[40, 20], [40, 20]] }] });
test('정상: 1인당 장서, 대출 증감, 독서율', () => {
  const p = page(S, small);
  // 250/100=2.5, 전국 550/400=1.375→1.4, 차 1.1
  assert.equal(p.text('big'), '2.5'); assert.equal(p.text('bigline'), '2개 지역 중 1위. 전국 1.4권보다 1.1권 많음');
  assert.equal(p.text('k-lib2'), '1관당 주민 50,000명'); // 100천 명/2관
  // 450/300 → +50.0%, 2023년 대출 0이라 2024년 증감 없음
  assert.deepEqual(rows(p, '#loans tbody tr'), [['2023', '0', '0.0', '—'], ['2024', '300', '3.0', '—'], ['2025', '450', '4.5', '+50.0%']]);
  // 가 (80+20)/2=50.0, 나 30.0, 전국 (100×50+300×30)/400=35.0
  assert.deepEqual(rows(p, '#ttable tbody tr')[1], ['2025', '50.0%', '35.0%', '+15.0%p']);
  assert.match(p.text('ageline'), /청년 독서율은 노년보다 \+60\.0%p/); // 80-20
});
test('경계: 조사가 없는 해는 직전 조사를 쓰고 밝힌다', () => {
  const p = page(S, small); p.set('year', '2024');
  assert.match(p.text('ageline'), /^2023년 조사/); assert.equal(rows(p, '#ttable tbody tr').length, 1);
  assert.match(p.text('read'), /2024년에는 조사가 없어 2023년 값이 마지막/);
});
test('경계: 조사 전 연도, 도서관 0곳', () => {
  const p = page(S, (d) => { d = small(d); d.surveys = [2025]; d.regions.forEach((r) => r.rate.shift()); return d; });
  p.set('year', '2023'); assert.match(p.text('read'), /독서 조사가 없습니다/); assert.equal(p.$('agebox').hidden, true);
  p.set('year', '2025'); p.set('region', '나'); assert.equal(p.text('k-lib2'), '도서관이 없어 1관당 값 없음'); assert.equal(p.$('agebox').hidden, false);
});
test('지역을 누르면 바뀌고 전국도 고를 수 있다', () => {
  const p = page(S, small); p.document.querySelectorAll('#rows button')[1].click();
  assert.equal(p.text('name'), '나 1인당 장서');
  p.set('region', '전국'); assert.equal(p.text('big'), '1.4'); assert.match(p.text('bigline'), /최다 가 2\.5권, 최소 나 1\.0권/);
  assert.deepEqual(texts(p, '#ttable thead th'), ['연도', '전국']);
});
test('잘못된 DATA는 거부하고 태그는 글자로 나온다', () => {
  rejects(S, (d) => { d.regions[0].rate[0][0] = 150; }, /100을 넘을 수 없습니다/); rejects(S, (d) => { d.regions[0].ageShare[0] += 5; }, /합이 100/);
  noTag(page(S, (d) => { d.regions[0].name = TAG; }));
});
test('기준: 성인이 일반도서를 읽거나 들은 비율이라고 적는다', () => {
  const t = page(S).$('app').textContent;
  assert.match(t, /만 19세 이상 성인 중 지난 1년간 일반도서를 1권 이상 읽거나 들은/); assert.match(t, /성인 연간 독서율 추이/);
});
