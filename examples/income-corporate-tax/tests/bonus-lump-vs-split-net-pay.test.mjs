import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated, svgOverflow } from './dom.mjs';
const page = () => open(curated('bonus-lump-vs-split-net-pay'));
const rows = (p) => p.document.querySelectorAll('#tbody tr').map((r) => r.querySelectorAll('td').map((c) => c.textContent));
const n = (s) => Number(s.replace(/,/g, '').replace('−', '-').replace('+', ''));

test('정상: 성과급 1,200만, 월급여 400만, 4회 분할', () => {
  const p = page();
  // [월급 400만] 연 4,800만. 공제 1,200만+300만×5%=1,215만. 과표 4,800−1,215−150=3,435만
  //   세액 3,435만×15%−126만=3,892,500 → ÷12 = 324,375 → 324,370 / 지방세 32,430
  // [일시금 달 1,600만] 연 19,200만. 공제 1,475만+9,200만×2%=1,659만. 과표 17,391만
  //   세액 ×38%−1,994만=46,145,800 → ÷12 = 3,845,483 → 3,845,480 / 384,540
  // [분할 달 700만] 연 8,400만. 공제 1,395만. 과표 6,855만 → ×24%−576만=10,692,000 → 891,000 / 89,100
  // 세금: 일시금 4,230,020+356,800×11=8,154,820, 분할 980,100×4+356,800×8=6,774,800 → 차이 1,380,020
  // 보험(연금은 월급여에만이라 같음): 건보 합계 같음, 고용 같음,
  //   장기요양 일시금 75,581+18,895×11=283,426 / 분할 33,066×4+18,895×8=283,424 → 2원
  assert.equal(p.text('diffBig'), '+1,380,022원');
  assert.match(p.text('diffSub'), /세금 차이 \+1,380,020원, 4대보험 차이 \+2원/);
  // 결정세액: 연 6,000만, 공제 1,275만, 과표 4,575만 → 6,862,500−1,260,000=5,602,500 + 지방 560,250 = 6,162,750
  assert.match(p.text('yearEnd'), /6,162,750원 기준: 일시금 1,992,070원 환급 · 분할 612,050원 환급/);
  // 표의 월별 차이 합 = 합계
  assert.equal(rows(p).reduce((s, r) => s + n(r[7]), 0), 1380022);
});

test('정상: 1월 일시금 공제 내역', () => {
  const p = page();
  // 연금 400만×4.75%=190,000 + 건보 1,600만×3.595%=575,200 + 장기요양 575,200×13.14%=75,581 + 고용 144,000 = 984,781
  // 세금 4,230,020 → 공제 5,214,801, 세후 10,785,199
  assert.deepEqual(rows(p)[0].slice(1, 4), ['16,000,000', '5,214,801', '10,785,199']);
});

test('경계: 나누어떨어지지 않으면 나머지는 마지막 분할 달에 붙는다', () => {
  const p = page();
  p.set('bonus', '1,000,000'); p.set('count', '3');
  // 333,333 × 2 + 333,334
  assert.deepEqual(rows(p).slice(0, 4).map((r) => r[4]), ['4,333,333', '4,333,333', '4,333,334', '4,000,000']);
});

test('경계: 성과급 0원이면 차이 0', () => {
  const p = page(); p.set('bonus', '0');
  assert.equal(p.text('diffBig'), '0원');
  assert.match(p.text('diffSub'), /연간 세후 합계가 같습니다/);
});

test('경계: 글자·빈칸·음수·상한 초과는 계산하지 않는다', () => {
  for (const bad of ['1만2천', '', '-5000000', '10,000,000,000', '1200.5']) {
    const p = page(); p.set('bonus', bad);
    assert.equal(p.text('diffBig'), '—', bad); assert.notEqual(p.text('bonusErr'), ''); assert.ok(p.invalid('bonus'));
    assert.equal(rows(p).length, 0);
    p.click('reset'); assert.equal(p.text('diffBig'), '+1,380,022원'); assert.equal(p.text('bonusErr'), '');
  }
});

test('경계: 국민연금 상한은 6월까지 637만원, 7월부터 659만원', () => {
  const p = page(); p.set('bonus', '0'); p.set('salary', '10,000,000');
  // 637만×4.75%=302,575, 659만×4.75%=313,025. 다른 공제는 같으므로 차이 10,450
  const d = rows(p).map((r) => n(r[2]));
  assert.equal(d[5], d[0]); assert.equal(d[6] - d[5], 10450); assert.equal(d[11], d[6]);
  p.set('salary', '6,370,000'); const e = rows(p).map((r) => n(r[2])); assert.equal(e[6], e[5]);
});

test('경계: 근로소득공제는 2,000만원까지', () => {
  const p = page(); p.set('bonus', '0'); p.set('salary', '40,000,000');
  // 연 4억 8,000만. 1,475만+3억 8,000만×2%=2,235만 → 2,000만. 과표 48,000−2,000−150=45,850만
  // ×40%=18,340만−2,594만=15,746만. 지방세 1,574.6만 → 173,206,000
  assert.match(p.text('yearEnd'), /173,206,000원 기준/);
});

test('그래프 글자가 그림 밖으로 나가지 않는다', () => {
  for (const [b, s] of [['12,000,000', '4,000,000'], ['100,000,000', '9,000,000'], ['9,999,999,999', '999,999,999'], ['0', '0']]) {
    const p = page(); p.set('bonus', b); p.set('salary', s);
    for (const id of ['bars', 'line']) { assert.ok(p.$(id).querySelectorAll('text').length > 5); assert.deepEqual(svgOverflow(p.$(id)), [], b + ' ' + id); }
  }
});
