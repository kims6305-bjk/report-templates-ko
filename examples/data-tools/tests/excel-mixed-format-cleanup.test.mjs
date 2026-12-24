import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('excel-mixed-format-cleanup'));
const out = (p) => p.$('rawOut').textContent.split('\n').map((l) => l.split('\u2192\t'));
const pick = (p, name, v) => { const r = p.document.querySelectorAll(`input[name="${name}"]`).find((x) => x.attrs.value === v); r.checked = true; r.dispatch('change'); };

test('정상: 가상 샘플의 혼합 셀은 9개', () => {
  const p = page();
  // 기준일 8개 중 YYYY-MM-DD 4개 → 다른 형식 4. 매출액 2340000 하나. 원가 830000과 1,120,500원 둘. 달성률 소수 둘. 4+1+2+2 = 9
  assert.equal(p.text('bigN'), '혼합 셀 9개');
  assert.deepEqual(out(p)[2], ['영업2팀', '2026-11-04', '980,000', '612,400', '87.4%', '이도윤']);
  assert.equal(p.text('origin'), '가상 데이터');
});

test('경계: 숫자는 반올림하지 않고, 0으로 시작하는 코드와 사번은 그대로 둔다', () => {
  const p = page();
  p.set('src', '사번\t품목\t금액\n1001\t00123\t1234.567\n1002\t00045\t(1,200)\n1003\t00067\t12345678901234567890');
  const r = out(p);
  assert.deepEqual(r[1], ['1001', '00123', '1,234.567']);
  assert.deepEqual(r[2], ['1002', '00045', '-1,200']); // 회계 괄호는 음수
  assert.equal(r[3][2], '12,345,678,901,234,567,890'); // 끝자리가 뭉개지지 않는다
});

test('경계: 1만2천은 숫자로 읽지 않고 남긴 수를 알린다', () => {
  const p = page();
  p.set('src', '금액\t비고\n1,000\ta\n2,000\tb\n1만2천\tc');
  assert.equal(out(p)[3][0], '1만2천');
  assert.match(p.text('pvNotes'), /1셀은 바꾸지 않고/);
});

test('경계: 퍼센트 반올림은 0.5에서 올리고 알린다', () => {
  const p = page();
  p.set('src', '율\t비고\n12.25%\ta\n-3%\tb\n0.5\tc');
  // 12.25 → 12.3 (버린 0.05는 올림), −3 → −3.0, 0.5 → 50.0
  assert.deepEqual(out(p).slice(1).map((r) => r[0]), ['12.3%', '-3.0%', '50.0%']);
  assert.match(p.text('pvNotes'), /퍼센트 1셀은 고른 자릿수로 반올림/);
  pick(p, 'pct', 'frac'); // 12.25% = 0.1225
  assert.equal(out(p)[1][0], '0.1225');
});

test('경계: 월·일 순서는 열 안의 근거로만 정한다', () => {
  const p = page();
  p.set('src', '일자\t비고\n03/04/2026\ta\n05/06/2026\tb');
  assert.equal(out(p)[1][0], '03/04/2026');
  p.set('src', '일자\t비고\n03/04/2026\ta\n25/06/2026\tb'); // 25월은 없으니 일/월/연
  assert.equal(out(p)[1][0], '2026-04-03');
});

test('붙여넣기: 셀 안 줄바꿈을 지키고 수식이 될 글자를 막는다', async () => {
  const p = page();
  const got = p.clipboard();
  p.set('src', '이름\t금액\n"줄1\n줄2"\t1000\n=1+1\t2,000');
  p.click('copy');
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(got[0], '이름\t금액\n"줄1\n줄2"\t1,000\n\'=1+1\t2,000');
  assert.match(p.text('copyMsg'), /3행을 복사/); // 머리글 1 + 데이터 2
});
