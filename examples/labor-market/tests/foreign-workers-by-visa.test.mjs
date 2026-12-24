import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('foreign-workers-by-visa');
const table = (p) => p.$('reg').querySelectorAll('tr').map((r) => r.children.map((c) => c.textContent));
const pickVisa = (p, k) => p.$('pick').querySelector(`[data-q="${k}"]`).click();

test('정상: E-9 2025년 총원·전년비·구성비와 지역 합계', () => {
  const p = open(F);
  // 18500+1500+3500+500+1000 = 25000
  assert.equal(p.text('kv'), '25,000명');
  // 2024년 17660+1440+3360+480+1060 = 24000 → +4.17%
  assert.match(p.text('facts'), /전년 대비 ▲ 4\.2%/);
  // 전체 25000+7000+4800+18000+7200+4000 = 66000 → 25000 ÷ 66000 = 37.88%
  assert.match(p.text('facts'), /전체 자격의 37\.9%전체 자격 66,000명/);
  assert.equal(p.text('headline'), 'E-9 비전문취업 근로자 2.5만명, 74.0%가 제조업');
  const t = table(p);
  // 가온도 8500 ÷ 25000 = 34.0%, 전년 8160 → +4.17%
  assert.deepEqual(t[1], ['가온도', '8,500', '▲ 4.2%', '34.0%']);
  assert.equal(t.at(-2)[0], '그 밖'); // 나머지는 5,000명으로 두 번째로 크지만 맨 아래
  assert.deepEqual(t.at(-1), ['합계', '25,000', '▲ 4.2%', '100.0%']);
});

test('경계: 첫 연도는 전년비가 없고, 10배 넘게 늘어도 뭉뚱그리지 않는다', () => {
  const p = open(F, { data: (d) => { d.visas[5].byInd[1] = [0, 0, 20, 0, 0]; d.visas[5].byReg[1] = [20, 0, 0, 0, 0, 0, 0]; } });
  pickVisa(p, 5);
  p.set('year', '2');
  // 20명 → 280+20 = 300명, +1400%
  assert.match(p.text('facts'), /▲ 1,400\.0%/);
  p.set('year', '0');
  assert.match(p.text('facts'), /자료 없음/);
  assert.equal(p.text('td'), '2019년 400명');
  assert.doesNotMatch(p.$('trend').innerHTML, /NaN|Infinity/);
});

test('경계: 인원 0명이면 구성비를 내지 않는다', () => {
  const z = [0, 0, 0, 0, 0], zr = [0, 0, 0, 0, 0, 0, 0];
  const p = open(F, { data: (d) => { d.visas[0].byInd[6] = z; d.visas[0].byReg[6] = zr; } });
  assert.equal(p.text('headline'), 'E-9 비전문취업 근로자 0명');
  assert.match(p.text('cd'), /구성비를 낼 수 없습니다/);
  assert.doesNotMatch(p.document.body.innerHTML.split('<script')[0], /NaN|Infinity/);
});

test('구성비 합은 늘 100.0%, DATA의 두 합이 다르면 멈춘다', () => {
  // 1:1:1 → 33.4 + 33.3 + 33.3
  const p = open(F, { data: () => ({ years: [2030], industries: ['갑', '을', '병'], regions: ['ㄱ', '그 밖'], visas: [{ code: 'X', name: '<b>시험', byInd: [[1, 1, 1]], byReg: [[1, 2]] }] }) });
  assert.deepEqual(p.$('keys').querySelectorAll('.p').map((e) => e.textContent), ['33.4%', '33.3%', '33.3%']);
  assert.equal(p.$('pick').querySelectorAll('b').length, 0);
  const q = open(F, { data: (d) => { d.visas[0].byReg[6][0] += 1; } });
  assert.match(q.text('dataErr'), /E-9 2025년: 업종 합 25,000명과 지역 합 25,001명이 다릅니다/);
  assert.equal(q.text('kv'), '');
});

test('체류자격 이름과 근거 별표', () => {
  const p = open(F);
  const got = p.$('pick').textContent;
  for (const [c, n] of [['E-9', '비전문취업'], ['H-2', '방문취업'], ['E-7', '특정활동'], ['F-4', '재외동포'], ['F-5', '영주'], ['E-8', '계절근로']]) assert.ok(got.includes(c) && got.includes(n), c);
  assert.match(p.document.querySelector('.src').textContent, /별표 1의2\(장기체류자격\)와 별표 1의3\(영주 F-5\)/);
});
