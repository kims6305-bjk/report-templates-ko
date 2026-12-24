import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = (today = '2026-12-24', store) => open(curated('year-end-tax-deduction-preview'), (w) => {
  w.__TODAY__ = today + 'T00:00:00'; if (store) w.localStorage.m = { ...store };
});

test('정상: 총급여 5,000만 샘플', () => {
  const p = page();
  // 근로소득공제 1,200만+500만×5%=12,250,000 / 인적공제 2명 3,000,000
  // 연금 5,000만×4.75%=2,375,000 / 건보 1,797,500 + 장기요양 236,191 + 고용 450,000 = 2,483,691
  // 카드: 문턱 1,250만은 신용카드가 채움 → (250만×15% + 460만×30%) = 375,000+1,380,000 = 1,755,000
  // 과표 50,000,000−12,250,000−3,000,000−2,375,000−2,483,691−1,755,000 = 28,136,309
  // 산출 28,136,309×15%−1,260,000 = 2,960,446
  // 근로소득세액공제: 715,000+1,660,446×30% > 한도. 한도 740,000−1,700만×0.8%=604,000 → 최저 660,000
  // 의료비 (260만−150만)×15%=165,000, 기부 45,000, 연금저축 450,000
  // 결정 2,960,446−660,000−210,000−450,000 = 1,640,446
  assert.equal(p.text('taxAfter'), '1,640,446원');
  // 국세 1,900,000−1,640,446 = 259,554 / 지방 190,000−164,044 = 25,956
  assert.equal(p.text('heroNat'), '259,554원'); assert.equal(p.text('heroLocal'), '25,956원');
  assert.equal(p.text('heroNum'), '285,510원');
  assert.equal(p.text('daysLeft'), '(7일 남음)'); // 24일 → 31일
});

test('정상: 보험료 공제와 표준세액공제 중 세금이 적은 쪽을 고른다', () => {
  const p = page(); for (const k of ['credit', 'check', 'cash', 'med', 'don', 'pen']) p.set(k, '0');
  // 표준 쪽 과표 50,000,000−12,250,000−3,000,000−2,375,000 = 32,375,000 → 4,856,250−1,260,000 = 3,596,250 → −660,000−130,000 = 2,806,250
  // 보험료 쪽 과표 29,891,309 → 3,223,696 → −660,000 = 2,563,696 이 더 적으므로 보험료 쪽
  assert.equal(p.text('taxAfter'), '2,563,696원');
  p.set('ins', '0'); // 보험료 0이면 과표가 같아 표준세액공제 쪽이 유리: 과표 34,750,000 → 3,952,500 − 790,000 = 3,162,500
  assert.equal(p.text('taxAfter'), '3,162,500원'); assert.match(p.text('basis'), /표준세액공제 13만 원 쪽이 130,000원 유리/);
});

test('경계: 총급여 5,500만원까지 연금저축 15%, 1원 넘으면 12%', () => {
  const p = page();
  p.set('salary', '55,000,000'); assert.match(p.text('dedBody'), /연금저축 세액공제공제율 15%/);
  p.set('salary', '55,000,001'); assert.match(p.text('dedBody'), /연금저축 세액공제공제율 12%/);
});

test('경계: 의료비 3% 문턱과 700만원 한도', () => {
  const p = page();
  p.set('med', '1,500,000'); assert.match(p.text('todo'), /3% 문턱\(1,500,000원\)을 넘지 않아/);
  p.set('med', '9,000,000'); // 750만 중 700만까지, 50만 초과
  assert.match(p.text('dedBody'), /한도 초과분 500,000원/);
});

test('경계: 마지막 날과 해를 넘긴 뒤', () => {
  assert.equal(page('2026-12-31').text('daysLeft'), '(오늘이 마지막 날)');
  const p = page('2027-01-01');
  assert.equal(p.text('daysLeft'), '(기간 지남)'); assert.match(p.text('todo'), /2026년이 지났습니다/); assert.doesNotMatch(p.text('todo'), /더 쓰면/);
});

test('경계: 틀린 입력은 알리고 결과·CSV·저장을 막는다', () => {
  for (const [id, v] of [['salary', '5천만'], ['salary', '0'], ['credit', '-1'], ['med', '1만2천'], ['deps', '1.5'], ['kids', '2'], ['paid', ''], ['paid', '60,000,000'], ['ins', '10,000,001'], ['salary', '10,000,000,001']]) {
    const p = page(); p.set(id, v);
    assert.equal(p.text('heroNum'), '—', id + v); assert.notEqual(p.text(id + '-err'), '', id + v); assert.ok(p.invalid(id));
    p.click('btnCsv'); assert.equal(p.blobs.length, 0); assert.equal(Object.keys(p.win.localStorage.m).length, 0);
  }
  const p = page(); p.set('don', ''); assert.equal(p.text('don-err'), '빈칸: 0원으로 계산'); assert.notEqual(p.text('heroNum'), '—');
});

test('경계: CSV 합계와 깨진 저장값', () => {
  const p = page(); p.click('btnCsv');
  assert.match(p.blobs[0], /결정세액,1640446\r\n/); assert.match(p.blobs[0], /합계 환급\(−는 추가 납부\),285510\r\n/);
  const q = page('2026-12-24', { 'year-end-tax-deduction-preview-2026': '{"salary":"<b>"}' });
  assert.equal(q.text('heroNum'), '285,510원');
});

test('경계: 카드 한도는 자녀등 수와 총급여 7,000만원에 따라 달라진다', () => {
  const p = page(); p.set('credit', '0'); p.set('check', '60,000,000');
  // (6,060만 − 1,250만)×30% = 1,443만 이라 언제나 한도에 걸린다
  const limit = () => /카드·현금 소득공제.*?한도 ([\d,]+)원/.exec(p.text('dedBody'))[1];
  for (const [s, want] of [['50,000,000', ['3,000,000', '3,500,000', '4,000,000', '4,000,000']], ['70,000,000', ['3,000,000', '3,500,000', '4,000,000', '4,000,000']], ['70,000,001', ['2,500,000', '2,750,000', '3,000,000', '3,000,000']]]) {
    p.set('salary', s); want.forEach((w, i) => { p.set('cardKids', String(i)); assert.equal(limit(), w, s + ' ' + i); });
  }
  // 5,000만: 한도가 300만 → 400만이면 과표가 100만 줄고 15% 구간이라 세금 150,000 감소
  const tax = () => Number(p.text('taxAfter').replace(/[원,]/g, ''));
  p.set('salary', '50,000,000'); p.set('cardKids', '0'); const a = tax(); p.set('cardKids', '2'); assert.equal(a - tax(), 150000);
  // 빈칸이면 위의 자녀 수를 쓴다고 알린다
  p.set('deps', '2'); p.set('kids', '1'); p.set('cardKids', ''); assert.equal(limit(), '3,500,000'); assert.match(p.text('cardKids-err'), /자녀 1명으로 계산/);
});

test('경계: 국민연금 상한은 상반기 637만원, 하반기 659만원', () => {
  const p = page();
  p.set('salary', '100,000,000'); // (637만×6 + 659만×6)×4.75% = 7,776만×4.75%
  assert.match(p.text('steps'), /국민연금보험료 \(추정\)−3,693,600원/);
  p.set('salary', '78,000,000'); // 월 650만: (637만×6 + 650만×6)×4.75% = 7,722만×4.75%
  assert.match(p.text('steps'), /국민연금보험료 \(추정\)−3,667,950원/);
});

test('경계: 카드용 자녀 칸이 없던 때 저장한 값도 읽는다', () => {
  const old = { salary: 40000000, deps: 0, kids: 0, ins: '', paid: 0, credit: 0, check: 0, cash: 0, medSelf: 0, med: 0, don: 0, pen: 0 };
  const p = page('2026-12-24', { 'year-end-tax-deduction-preview-2026': JSON.stringify(old) });
  assert.equal(p.$('salary').value, '40,000,000'); assert.equal(p.$('cardKids').value, '');
});
