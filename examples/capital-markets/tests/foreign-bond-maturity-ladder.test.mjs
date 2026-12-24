import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('foreign-bond-maturity-ladder');
const ledger = (p) => ['kOpen', 'kNet', 'kRed', 'kBal'].map((k) => p.text(k));
const pick = (p, id, v) => p.$(id).querySelector(`[data-v="${v}"]`).click();

test('정상: 12개월 잔액 변동과 구간', () => {
  const p = open(F);
  // 1년 이내 60+20+5 = 85 → 8.5조, 전체 210+30+10 = 250 → 34.0%
  assert.equal(p.text('heroV'), '8.5');
  assert.equal(p.text('heroS'), '보유 잔액의 34.0%');
  // 순매수: 국채 36+42 = 78, 통안 6×2 = 12, 회사 1×2 = 2 → 92. 상환: 국채 27×2 = 54, 통안 12, 회사 2 → 68
  // 기간 초 250−92+68 = 226
  assert.deepEqual(ledger(p), ['22.6', '+9.2', '−6.8', '25.0']);
  // 85/12 = 7.08 → 0.7조, 92/12 = 7.67 → 0.8조, 차이 0.1조
  assert.match(p.text('cpS'), /월평균 0\.7조원.*순매수는 0\.8조원.*차이는 0\.1조원 초과/);
});
test('월별 만기 최댓값과 종류 선택', () => {
  const p = open(F);
  // 여섯째 달(2027-05) 7+2+1 = 10, 첫 달 8, 아홉째 달 9
  assert.match(p.text('cpS'), /^2027년 5월이 1\.0조원으로 가장 많습니다/);
  pick(p, 'types', 1);
  // 통안채 30, 12개월 순매수 12, 상환 12 → 기간 초 30
  assert.deepEqual(ledger(p), ['3.0', '+1.2', '−1.2', '3.0']);
  pick(p, 'periods', 24);
  assert.match(p.text('ledP'), /24\.12~26\.11 \(24개월\)/);
});
test('경계: 보유가 0인 구간은 비중을 내지 않는다', () => {
  const p = open(F);
  pick(p, 'types', 2);
  pick(p, 'keys', 5);
  assert.equal(p.text('heroV'), '0.0');
  assert.equal(p.text('heroS'), '보유 잔액의 0.0%');
  const z = open(F, (d) => { d.kinds.forEach((k) => { for (const a of ['hold', 'due', 'net', 'redeemed']) k[a] = k[a].map(() => 0); }); });
  assert.equal(z.text('heroS'), '보유 잔액의 —');
  assert.match(z.text('cpS'), /돌아오는 만기가 없습니다/);
  assert.doesNotMatch(z.$('view').innerHTML, /NaN|Infinity/);
});
test('DATA를 바꾸면 달 이름이 해를 넘겨 이어진다', () => {
  const p = open(F, () => ({ months: ['2028-10', '2028-11', '2028-12'], buckets: Array.from({ length: 6 }, (_, i) => ({ name: '구간' + i })),
    kinds: [{ name: '<s>채권</s>', hold: [12, 0, 0, 0, 0, 0], due: [0, 12, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], net: [0, 0, -3], redeemed: [0, 0, 0] }], rate: { name: '금리', values: [-0.1, 0, 0.1] } }));
  assert.equal(p.text('asof'), '2028년 12월 말 기준');
  assert.match(p.text('cpS'), /^2029년 2월이 1\.2조원/);
  // 순매수 −3: 월평균 −1(−0.1조), 필요 1(0.1조) → 0.2조 부족
  assert.deepEqual(ledger(p), ['1.5', '−0.3', '0.0', '1.2']);
  assert.match(p.text('cpS'), /0\.2조원 부족/);
  assert.equal(p.$('view').querySelectorAll('s').length, 0);
});
test('경계: 만기 합계가 1년 이내 보유액과 다르면 멈춘다', () => {
  assert.match(open(F, (d) => { d.kinds[0].due[0] += 1; }).text('dataError'), /1번째 종류의 due 합계/);
});
test('통안채 3년은 발행 만기의 상한이라고 적고, 확인하지 못한 것을 밝힌다', () => {
  const s = open(F).$('view').textContent;
  assert.match(s, /발행할 때의 만기를 최장 3년으로 가정/);
  assert.match(s, /남은 만기가 아닙니다/);
  assert.match(s, /조문은 확인하지 못했으니/);
});
