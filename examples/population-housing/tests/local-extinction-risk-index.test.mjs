import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('local-extinction-risk-index');
const small = (D) => {
  D.firstYear = 2024; D.regions = ['갑', '을'];
  D.towns = ['0|<img>동|1000 20 100,1000 19 100', '1|나동|1000 50 100,1000 49 100', '1|다동|1000 150 100,1000 100 100'];
};
const stages = (p) => p.$('stages').querySelector('.cnt').querySelectorAll('td').map((t) => +t.textContent);
test('정상: 단계별 지역 수와 소멸위험지역 비중', () => {
  const p = open(F, small);
  // 2025년 지수 0.19, 0.49, 1.00 → 고위험 1, 위험진입 1, 보통 1. 위험 2곳/3곳 = 66.7%
  assert.deepEqual(stages(p), [1, 1, 0, 1, 0]);
  assert.equal(p.text('share'), '66.7');
  assert.match(p.text('sub'), /2024년 33\.3%에서 \+33\.4%p/);  // 보이는 값끼리 뺀다: 66.7 − 33.3
});
test('경계: 경곗값 0.2, 0.5, 1.5는 덜 위험한 단계에 들어간다', () => {
  const p = open(F, small); p.set('year', '0');
  assert.deepEqual(stages(p), [0, 1, 1, 0, 1]);            // 0.20 위험진입, 0.50 주의, 1.50 낮음
});
test('경계: 잘못된 입력은 이유를 적고 직전 값을 쓴다', () => {
  const p = open(F, small); p.set('sido', '1'); p.set('pick', '1');
  assert.equal(p.text('fr'), '0.490 위험진입');
  for (const [id, v, why] of [['iw', '1,2', /정수만/], ['iw', '-5', /정수만/], ['iw', '', /값을 넣어/], ['iw', '1만', /정수만/], ['ie', '0', /1명 이상/], ['iw', '901', /총인구보다 많습니다/]]) {
    p.set(id, v);
    assert.match(p.text('err'), why, v); assert.match(p.text('err'), /직전 값을 씁니다/);
    assert.equal(p.text('fr'), '0.490 위험진입', v);
    p.set('iw', '49'); p.set('ie', '100');
  }
  p.set('iw', '50'); assert.equal(p.text('fr'), '0.500 주의'); assert.equal(p.text('err'), '');
});
test('단계 이동: 두 지역이 나빠졌다', () => {
  const p = open(F, small);                                // 0.20→0.19, 0.50→0.49, 1.50→1.00 세 곳 모두 악화
  const last = p.$('bands').querySelectorAll('tr').at(-1).children.map((c) => c.textContent);
  assert.deepEqual(last.slice(-2), ['3', '0']);
});
test('지역 이름의 태그는 글자로만 나온다', () => {
  const p = open(F, small);
  assert.equal(p.document.querySelectorAll('img').length, 0);
  assert.match(p.text('list'), /<img>동/);
});
test('DATA: 단계 경계를 바꾸면 문장과 표가 따라온다', () => {
  const p = open(F, (D) => { small(D); D.stages[2][1] = 0.4; });
  assert.match(p.text('rule'), /^지수 0\.4 미만인/);
  assert.deepEqual(stages(p), [1, 0, 1, 1, 0]);            // 0.49가 주의로 바뀐다
});
test('문구: 구 5단계 기준임과 확인하지 못한 가정임을 적는다', () => {
  const p = open(F);
  assert.match(p.text('basis'), /2024년까지의 구 5단계 기준/);
  assert.match(p.text('basisNote'), /원문으로 확인하지 못한 가정/);
});
test('DATA: 6단계 기준으로 바꿔도 단계 수, 색, 비중이 따라온다', () => {
  const p = open(F, (D) => {
    small(D); D.basis = '새 기준'; D.riskStages = 2;
    D.stages = [['가', 0], ['나', 0.1], ['다', 0.2], ['라', 0.4], ['마', 0.6], ['바', 1]];
  });
  assert.deepEqual(stages(p), [0, 1, 0, 1, 0, 1]);         // 0.19→나, 0.49→라, 1.00→바
  assert.equal(p.text('share'), '33.3');                   // 위험 1곳/3곳
  assert.equal(p.text('basis'), '새 기준');
  assert.equal(p.$('stages').querySelectorAll('.c5').length, 1);
});
