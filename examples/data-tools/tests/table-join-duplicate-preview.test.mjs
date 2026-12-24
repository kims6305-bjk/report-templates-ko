import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = (a, b, mode) => {
  const p = open(curated('table-join-duplicate-preview'));
  if (a !== undefined) { p.set('ta', a); p.set('tb', b); }
  if (mode) p.document.querySelector(`[data-join="${mode}"]`).click();
  return p;
};
const rows = (p) => p.$('prev').querySelectorAll('tr').slice(1).map((r) => r.querySelectorAll('td').map((c) => c.textContent));

test('정상: 가상 샘플의 병합 행수', () => {
  const p = page();
  // C001·C002·C004·C005 각 1×1 = 4, C003 2×2 = 4 → 일치 8. A에만 C006·C008 = 2. B에만 C007 두 행 = 2
  assert.equal(p.text('rowsOut'), '10행'); // 왼쪽 기준 8+2
  assert.match(p.text('facts'), /키 일치 조합8행A에만 있는 행2행B에만 있는 행2행/);
  assert.match(p.text('facts'), /완전히 같은 중복 행A 1 · B 1/); // A의 C003, B의 C007
  // 지역 불일치: C003(대전/세종)이 A 두 행에 한 번씩 2, C005(광주/전주) 1
  assert.match(p.text('facts'), /3행 · 3칸/);
  p.document.querySelector('[data-join="inner"]').click();
  assert.equal(p.text('rowsOut'), '8행');
  p.document.querySelector('[data-join="outer"]').click();
  assert.equal(p.text('rowsOut'), '12행');
  assert.equal(rows(p).length, 12);
});

test('경계: 빈 키끼리는 잇지 않는다', () => {
  const p = page('k,v\n,1\n,2\na,3', 'k,w\n,9\na,8', 'outer');
  // 일치 a 1. A의 빈 키 2, B의 빈 키 1 → 1+2+1 = 4 (빈 키를 이으면 2×1+1 = 3이 된다)
  assert.equal(p.text('rowsOut'), '4행');
  assert.match(p.text('facts'), /키가 빈 행\(잇지 않음\)A 2 · B 1/);
});

test('경계: 겹친 열 이름, 넘치는 칸, 안 닫힌 따옴표는 결과를 내지 않는다', () => {
  for (const [a, re] of [['k,금액,금액\na,1,2', /열 이름이 겹칩니다: 금액/], ['k,금액\na,1,200', /칸이 많은 행이 1개/], ['k,"금액\na,1', /닫히지 않은/]]) {
    const p = page(a, 'k,w\na,1');
    assert.match(p.text('ea'), re);
    assert.equal(p.text('rowsOut'), '-행');
    assert.equal(rows(p).length, 0);
  }
});

test('경계: constructor 같은 열 이름과 키, 숫자 키의 순서, 태그', () => {
  const p = page('constructor,v\n10,a\n2,b\n__proto__,<img src=x>', 'constructor,w\n2,x\n10,y\n__proto__,z');
  assert.deepEqual(rows(p).map((r) => r[1]), ['10', '2', '__proto__']); // A에 나온 순서
  assert.equal(p.$('prev').querySelector('img'), null);
});

test('경계: 조합이 폭발해도 행수는 맞고 일부만 보인다고 적는다', () => {
  const t = 'k\tv\n' + Array(1000).fill('a\t1').join('\n');
  const p = page(t, t);
  assert.equal(p.text('rowsOut'), '1,000,000행'); // 1000 × 1000
  assert.equal(rows(p).length, 300);
  assert.match(p.text('cut'), /앞의 300행만/);
});
