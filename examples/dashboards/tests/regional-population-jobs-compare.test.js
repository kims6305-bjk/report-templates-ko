'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { load, cells } = require('./harness');
const S = 'regional-population-jobs-compare';
const preset = (p, v) => p.q('.ptools').fire('click', { getAttribute: () => v });

test('정상: 기본 5개 시도 합계와 비중', () => {
  const p = load(S);
  // 940+300+1370+328+144 = 3,082만 명 / 전국 17개 합 5,133만 → 60.04%
  assert.equal(p.text('vPop'), '30,820,000명'); assert.match(p.text('vPopSub'), /51,330,000명 가운데 60\.0%/);
  // 123+34+145+42+17 = 361만 / 613만 = 58.89%
  assert.equal(p.text('vBiz'), '3,610,000곳'); assert.match(p.text('vBizSub'), /58\.9%/);
  // 510+163+750+167+77 = 1,667만 / 2,787만 = 59.81%
  assert.equal(p.text('vEmp'), '16,670,000명'); assert.match(p.text('vEmpSub'), /59\.8%/);
});
test('합계 줄의 비율은 평균이 아니라 합계끼리 나눈 값', () => {
  const f = cells(load(S).$('tbl').tFoot.innerHTML);
  // 3082/361 = 8.54명, 1667/3082 = 54.09% / 전국 5133/613 = 8.37명, 2787/5133 = 54.30%
  assert.deepEqual(f[0], ['선택 합계', '30,820,000', '3,610,000', '8.5명', '16,670,000', '54.1%']);
  assert.deepEqual(f[1], ['전국', '51,330,000', '6,130,000', '8.4명', '27,870,000', '54.3%']);
});
test('비수도권 광역시: 인천을 뺀 5곳', () => {
  const p = load(S); preset(p, 'metro');
  // 328+237+141+144+110 = 960만 / 5133만 = 18.70%
  assert.equal(p.text('vPop'), '9,600,000명'); assert.match(p.text('vPopSub'), /18\.7%/); assert.equal(p.text('selCnt'), '5개 시도 선택');
});
test('경계: 아무것도 안 고르면 0이 아니라 —', () => {
  const p = load(S); preset(p, 'none');
  assert.equal(p.text('vPop'), '—'); assert.equal(p.text('vBiz'), '—'); assert.equal(p.$('btnCsv').disabled, true);
  assert.match(p.$('tbl').tBodies[0].innerHTML, /선택한 시도가 없습니다/);
});
test('경계: 전부 고르면 전국 줄을 뺀다', () => {
  const p = load(S); preset(p, 'all');
  assert.equal(cells(p.$('tbl').tFoot.innerHTML).length, 1); assert.match(p.text('vPopSub'), /100\.0%/);
  assert.equal(cells(p.$('tbl').tBodies[0].innerHTML).length, 17);
});
test('경계: 사업체 0이면 1곳당 인구를 계산하지 않는다', () => {
  const p = load(S), d = p.ctx.__dash;
  d.REGIONS[0].biz = 0; d.render();
  assert.equal(cells(p.$('tbl').tBodies[0].innerHTML).find(r => r[0] === '서울')[3], '—');
  assert.equal(d.derive({ n: 'x', pop: 0, biz: 1, emp: 0 }).er, null);
  assert.match(d.csvText([d.REGIONS[0]]), /서울,수도권,9400000,0,,5100000,54\.3/); // 510/940 = 54.26%
});
