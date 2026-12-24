import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { open, curated } from './dom.mjs';
const run = (o) => {
  const p = open(curated('excel-prompt-step-splitter'));
  for (const [k, v] of Object.entries({ t2: '', rows: '', total: '', base: '', out: 'new', ...o })) p.$(k).value = v;
  p.$('goal').dispatch('input');
  return p;
};
const ids = (p) => p.$('list').querySelectorAll('.row').map((r) => r.dataset.id);
const step = (p, id) => { const r = p.$('list').querySelectorAll('.row').find((x) => x.dataset.id === id); return r ? r.querySelector('.tx').textContent : ''; };

test('정상: 가상 샘플은 9단계(입력 2, 처리 5, 검증 2)', () => {
  const p = open(curated('excel-prompt-step-splitter'));
  // 합치기, 중복 정리, 집계, 전월 비교 + 결과 정리 = 처리 5
  assert.deepEqual(ids(p), ['in1', 'in2', 'merge', 'clean', 'agg', 'compare', 'out', 'v1', 'v2']);
  assert.equal(p.text('n'), '9');
});

test('배율: 1.1배 한 결과의 기대 합계', () => {
  const p = run({ goal: '모든 금액을 1.1배 한 값으로 결과 시트를 만든다.', t1: '금액: 원', rows: '2', total: '30' });
  // 30 × 1.1 = 33, 30 − 33 = −3
  assert.match(step(p, 'v1'), /합계 30 × 1\.1 = 결과 합계 33\. 원본 합계 − 결과 합계 = -3/);
});

test('경계: 윤일과 기한 당일', () => {
  const o = { goal: '만기일부터 기준일까지 연체 일수를 계산한다.', base: '2024-03-01' };
  // 2024년은 윤년: 2월 29일 → 3월 1일은 1일
  assert.match(step(run({ ...o, t1: '작성일자: 2024-02-28 형식\n만기일: 2024-02-29 형식\n잔액: 원' }), 'date'), /기준일 2024-03-01이면 1일/);
  assert.match(step(run({ ...o, t1: '만기일: 2024-03-01 형식\n잔액: 원' }), 'date'), /이면 기한 내/);
});

test('경계: 증감률은 식을 주고 0·음수 분모를 막는다', () => {
  const t = step(run({ goal: '전월 대비 매출 증감률을 백분율로 계산한다.', t1: '매출액\n전월 매출액' }), 'compare');
  assert.match(t, /\(매출액\(A열\) − 전월 매출액\(B열\)\) ÷ 전월 매출액\(B열\) × 100/);
  assert.match(t, /0이거나 음수이거나 비어 있으면 ‘계산 불가’/);
});

test('경계: 같은 표의 두 열 비교를 두 표 대사로 읽지 않는다', () => {
  const p = run({ goal: '같은 표에서 올해 매출과 작년 매출의 차이를 계산한다.', t1: '올해 매출\n작년 매출' });
  assert.match(step(p, 'compare'), /차이 = 올해 매출\(A열\) − 작년 매출\(B열\)/);
  assert.equal(p.$('t2W').hidden, true);
});

test('경계: 시트 나누기는 집계가 아니고, 만들지 말라는 차트는 만들지 않는다', () => {
  const a = ids(run({ goal: '거래처별로 결과를 각각 다른 시트에 저장한다.', t1: '거래처\n금액' }));
  assert.ok(a.includes('split') && !a.includes('agg'));
  const b = ids(run({ goal: '월별 매출 합계를 내고 차트는 만들지 말아 주세요.', t1: '전표일자\n금액' }));
  assert.ok(b.includes('agg') && !b.includes('chart') && !b.includes('split'));
});

test('경계: 행 수 0, 시트 한도 초과, 잘못된 쉼표, 61번째 열', () => {
  const zero = run({ goal: '합계', t1: '금액', rows: '0', total: '0' });
  assert.match(step(zero, 'v1'), /원본 행 수 0행/);
  assert.equal(zero.$('numW').hidden, true);
  const big = run({ goal: '합계', t1: '금액', rows: '1,048,576' });
  assert.match(step(big, 'v1'), /1,048,576행/);
  assert.match(big.text('numN'), /여러 시트를 더한 행 수/);
  const bad = run({ goal: '합계', t1: '금액', rows: '1,,24', total: '12,34.50' });
  assert.match(bad.text('numW'), /세 자리마다/);
  assert.doesNotMatch(step(bad, 'v1'), /124|1,234/);
  const wide = run({ goal: '합계', t1: Array.from({ length: 60 }, (_, i) => '항목' + (i + 1)).join('\t') + '\t금액' });
  assert.match(step(wide, 'v1'), /금액\(BI열\)/); // 61 = 26×2 + 9 → B, I
});

test('검증표 CSV: 수식이 될 글자를 막고 태그를 실행하지 않는다', () => {
  const p = run({ goal: '합계', t1: '=금액<img src=x>', total: '-30' });
  assert.equal(p.$('sheet').querySelector('img'), null);
  p.click('csv');
  assert.match(p.blobs[0], /"'=금액<img src=x>\(A열\)"/);
  assert.match(p.blobs[0], /,"-30",/); // 음수는 숫자로 남는다
});

test('좌표: 열 미리보기 칸은 상자 폭 안에서 줄을 바꿔 오른쪽이 잘리지 않는다', () => {
  const css = readFileSync(curated('excel-prompt-step-splitter'), 'utf8').split('</style>')[0];
  const px = (re) => { const m = re.exec(css); assert.ok(m, 'CSS 규칙 없음: ' + re); return +m[1]; };
  const left = px(/\.cols\{display:grid;grid-template-columns:(\d+)px/);
  const pad = px(/\.sec\{padding:16px (\d+)px/);
  const min = px(/\.scroll ul\{[^}]*repeat\(auto-fill,minmax\((\d+)px,1fr\)\)/);
  const cell = px(/\.scroll li>\*\{display:block;padding:4px (\d+)px/);
  assert.doesNotMatch(css, /\.scroll[^{]*\{[^}]*white-space:nowrap/);
  assert.match(css, /body\{[^}]*overflow-wrap:anywhere/); // 긴 이름도 칸 안에서 끊긴다
  // 1440px: 왼쪽 392 − 오른쪽 선 1 − 여백 16×2 − 상자 선 2 = 357. ul은 오른쪽 여백 −1이라 358
  // 390px: 390 − 화면 여백 12×2 − 바깥 선 2 − 여백 32 − 상자 선 2 + 1 = 331
  assert.equal(left - 1 - pad * 2 - 2 + 1, 358);
  for (const box of [358, 331]) {
    const n = Math.floor(box / min); // auto-fill이 만드는 칸 수
    assert.equal(n, 3);
    // 가장 긴 끊기지 않는 글 '2026-11-03': 13px 글자의 폭을 넉넉히 0.65em으로 잡아 10 × 13 × 0.65 = 84.5
    assert.ok(box / n - cell * 2 - 1 >= 84.5);
  }
});

test('열 미리보기: 샘플의 여섯 열이 모두 나오고 입력을 바꾸면 따라 바뀐다', () => {
  const cells = (p) => p.$('view').querySelectorAll('li').map((li) => li.children.map((c) => c.textContent));
  const c = cells(open(curated('excel-prompt-step-splitter')));
  assert.equal(c.length, 6);
  assert.deepEqual(c[5], ['F', '금액', '원, 부가세 제외']);
  assert.deepEqual(cells(run({ goal: '합계', t1: '번호\t\t금액' })), [['A', '번호', '설명 없음'], ['B', '빈 머리글', '위치만 셈'], ['C', '금액', '설명 없음']]);
});
