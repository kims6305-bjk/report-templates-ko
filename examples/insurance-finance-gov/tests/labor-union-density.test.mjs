import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated, swap } from './dom.mjs';
const F = curated('labor-union-density');

test('정상: 전 산업 조직률은 합계끼리 나눈다', () => {
  const p = open(F);
  assert.equal(p.text('total'), '19.1%');                // 조합원 2,330 ÷ 대상 12,200 = 19.10
  assert.equal(p.text('totalDelta'), '2023년 18.9%보다 +0.2%p');   // 2,265 ÷ 12,010 = 18.86
  assert.equal(p.text('fC'), '2,640천명(21.6%)');        // 2,640 ÷ 12,200
  assert.equal(p.text('hB'), '산업별 조직률: 최고 공공행정 50.0%, 최저 숙박·음식점업 1.7%');   // 400 ÷ 800, 20 ÷ 1,200
});
test('경계: 잘못된 입력은 어느 칸인지 알리고 마지막 정상 값을 쓴다', () => {
  for (const v of ['1만2천', '-5', '150%', '1,2', '3.5', '', '1 2']) {
    const p = open(F);
    p.$('iM').value = v; p.$('iM').dispatch('input');
    assert.match(p.text('err'), /조합원 칸에는 .*마지막 정상 값/, v);
    assert.equal(p.$('iM').getAttribute('aria-invalid'), 'true');
    assert.equal(p.text('total'), '19.1%');
  }
});
test('경계: 조합원 = 조직대상은 되고 1명 더 많으면 막는다', () => {
  const p = open(F);
  const put = (v) => { p.$('iM').value = v; p.$('iM').dispatch('input'); };
  put('901');
  assert.match(p.text('err'), /조합원이 조직대상 근로자보다 많습니다/);
  put('900');
  assert.equal(p.text('pR'), '100.0%');
  assert.equal(p.text('total'), '23.5%');                // (2,330 + 540) ÷ 12,200 = 23.52
  assert.match(p.text('edited'), /1개 값/);
  p.click('reset');
  assert.equal(p.text('total'), '19.1%');
});
test('경계: 비교할 전년이 있는 가장 이른 연도', () => {
  const p = open(F);
  p.set('year', '2015');
  // 2015 조합원 1,680 + 65 = 1,745, 대상 10,300 + 190 = 10,490 → 16.63. 2014는 1,680 ÷ 10,300 = 16.31
  assert.equal(p.text('total'), '16.6%');
  assert.equal(p.text('totalDelta'), '2014년 16.3%보다 +0.3%p');
  assert.doesNotMatch(p.$('trend').innerHTML, /NaN|Infinity/);
});
test('DATA 교체: 이름·개수·값이 따라온다', () => {
  const p = open(F, { edit: swap(["n: '공공행정'", "n: '<i>새산업</i>'"], ['280, 292, 304, 316, 328, 340, 352, 364, 376, 388, 400]', '280, 292, 304, 316, 328, 340, 352, 364, 376, 388, 800]']) });
  assert.match(p.text('hB'), /최고 <i>새산업<\/i> 100\.0%/);
  assert.equal(p.text('total'), '22.4%');                // 2,730 ÷ 12,200 = 22.38
});
test('DATA 오류: 조합원이 더 많으면 알린다', () => {
  assert.match(open(F, { edit: swap(['376, 388, 400]', '376, 388, 801]']) }).text('dataErr'), /공공행정의 조합원/);
});
test('문구: 협약 적용률 분모는 규정에 없어 화면이 정한 것이라고 밝힌다', () => {
  assert.match(open(F).document.querySelector('.foot').textContent, /금지된 공무원을 뺀 수.*분모는 규정에 없어 이 화면이 정한 것/);
});
