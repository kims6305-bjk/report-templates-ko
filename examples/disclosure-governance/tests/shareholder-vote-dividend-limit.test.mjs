import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = (o = {}, r) => { const p = open(curated('shareholder-vote-dividend-limit'), r); for (const k in o) p.set(k, o[k]); return p; };
const row = (p, i) => ['t', 'r', 's', 'l', 'j'].map((c) => p.text('s' + i + c));

test('처음 데이터의 결의와 배당', () => {
  // 의결권 주식 1,000만−40만−60만 = 900만. 특별결의는 출석 600만×2/3 = 400만 필요, 찬성 390만 → 10만 부족
  // 배당가능 48,500−5,000−12,000−1,800−1,200 = 28,500. 적립 여력 5,000÷2−1,800 = 700
  // 10%를 다 적립하면 2,590이 넘으므로 여력 700만 뺀 27,800. 주식 960만주 → 2,895.8 → 2,895원
  const p = page();
  assert.equal(p.text('ordV'), '요건 충족'); assert.equal(p.text('spcV'), '요건 미달'); assert.match(p.text('spcW'), /100,000주/);
  assert.equal(p.text('dmax'), '27,800백만원'); assert.match(p.text('dps'), /2,895원/);
  // 1,500원: 14,400 + min(1,440, 700) = 15,100, 여유 13,400
  assert.deepEqual(row(p, 0), ['14,400', '700', '15,100', '13,400', '가능']);
});
test('과반수는 절반 초과, 2/3는 이상', () => {
  // 출석 600만의 절반 300만은 미달, 300만 1주는 충족
  assert.equal(page({ yes: '3,000,000' }).text('ordV'), '요건 미달');
  assert.equal(page({ yes: '3,000,001' }).text('ordV'), '요건 충족');
  assert.equal(page({ yes: '4,000,000' }).text('spcV'), '요건 충족');
  assert.equal(page({ yes: '3,999,999' }).text('spcV'), '요건 미달');
});
test('출석이 0이거나 모자라면 충족이 될 수 없다', () => {
  const z = page({ present: '0', yes: '0' });
  assert.equal(z.text('spcV'), '요건 미달'); assert.match(z.text('spcW'), /출석한 의결권이 없습니다/);
  assert.equal(z.text('vsteps').match(/미달/g).length, 4); // 네 요건 모두. 0 ≥ 0×2/3을 충족으로 치지 않는다
  // 발행 900만×1/4 = 225만인데 출석이 200만이면 모두 찬성해도 안 된다
  assert.match(page({ present: '2,000,000', yes: '2,000,000' }).text('ordW'), /출석부터 늘어야/);
});
test('10% 적립이 다 걸릴 때 한도와 1원 초과', () => {
  // 순자산 1,110 − 자본금 1,000 = 110. 여력 500. D×1.1 ≤ 110 → D = 100백만원. 100만주 → 100원
  // 101원이면 101 + 10.1 = 111.1 → 1.1 초과
  const o = { issued: '1,000,000', treasury: '0', na: '1,110', cap: '1,000', capres: '0', erres: '0', unreal: '0', mine: '100' };
  const p = page(o);
  assert.equal(p.text('dmax'), '100백만원'); assert.deepEqual(row(p, 0), ['100', '10', '110', '0', '가능']);
  p.set('mine', '101'); assert.deepEqual(row(p, 0), ['101', '10.1', '111.1', '−1.1', '한도 초과']);
});
test('자본잠식이면 배당 0', () => {
  const p = page({ na: '-300' });
  assert.equal(p.text('dmax'), '0백만원'); assert.match(p.text('dps'), /배당가능이익이 없습니다/); assert.equal(p.text('s0j'), '한도 초과');
});
test('잘못된 입력은 보류한다', () => {
  for (const [k, bad] of [['yes', '1만2천'], ['present', '-5'], ['issued', ''], ['treasury', '4,00'], ['yes', '10.5']]) {
    const p = page({ [k]: bad }); assert.equal(p.text('ordV'), '판정 보류', k + bad); assert.notEqual(p.text('e-' + k), '');
  }
  const p = page({ cap: '-1' }); assert.equal(p.text('dmax'), '–백만원'); assert.equal(p.text('s0j'), '계산 안 함');
  assert.equal(page({ present: '9,000,001' }).text('ordV'), '판정 보류'); // 의결권 주식 900만주 초과
});

test('상호보유주식은 발행주식총수에서 빠진다', () => {
  // 1,000만−40만−50만−130만 = 780만. 1/3 = 260만, 1/4 = 195만
  const p = page({ cross: '1,300,000' });
  assert.match(p.text('vsteps'), /7,800,000주/); assert.match(p.text('vsteps'), /2,600,000주 이상/); assert.match(p.text('vsteps'), /1,950,000주 이상/);
  // 160만 1주면 의결권 주식이 749만 9,999주. 출석 600만은 그 안이라 판정한다
  assert.match(page({ cross: '1,600,001' }).text('vsteps'), /7,499,999주/);
  // 310만 1주면 599만 9,999주라 출석 600만이 더 많다 → 보류
  assert.equal(page({ cross: '3,100,001' }).text('ordV'), '판정 보류');
  assert.equal(page({ cross: '' }).text('ordV'), '판정 보류'); assert.equal(page({ cross: '-1' }).text('spcV'), '판정 보류');
  // 상호보유주식은 배당은 받는다: 대상 1,000만−40만 = 960만주
  assert.match(p.text('dps'), /9,600,000주/);
});
test('이익준비금 기준을 이익배당액으로 적는다', () => {
  const t = page().document.querySelector('.note').textContent;
  assert.match(t, /주식배당을 뺀 이익배당액\(현물배당 포함\)의 10분의 1 이상/); assert.doesNotMatch(t, /금전배당액/);
});
