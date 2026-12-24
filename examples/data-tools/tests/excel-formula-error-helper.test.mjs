import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const run = (f, code = '(오류 없음)') => {
  const p = open(curated('excel-formula-error-helper'));
  p.$('code').value = code;
  p.set('fx', f);
  return { p, n: p.text('bigN'), find: p.text('find'), causes: p.text('causes'), fixes: p.$('fixes').querySelectorAll('button').map((b) => b.dataset.f) };
};

test('정상: VLOOKUP의 상대참조와 근사 일치를 찾아 고친 후보를 만든다', () => {
  const r = run('=VLOOKUP(B2,거래처!A2:D200,4)', '#N/A');
  assert.equal(r.n, '2');
  // 범위에 $를 붙이고, 넷째 인수 FALSE를 넣고, IFNA로 감싼다
  assert.equal(r.fixes[0], '=IFNA(VLOOKUP(B2,거래처!$A$2:$D$200,4,FALSE),"없음")');
});

test('경계: 닫히지 않은 괄호 수만큼 닫고, 남는 괄호는 지운다', () => {
  // 여는 괄호 IF, AND, ROUND 3개, 닫는 괄호 2개 → 1개 모자람
  assert.equal(run('=IF(AND(E2>0,F2>0),ROUND(E2/F2,3),0').fixes[0], '=IF(AND(E2>0,F2>0),ROUND(E2/F2,3),0)');
  assert.equal(run('=SUM(A1:A3))').fixes[0], '=SUM(A1:A3)');
});

test('경계: 실제로 있는 함수와 배열·표 참조를 오류로 몰지 않는다', () => {
  for (const f of ['=MAXIFS(C:C,A:A,H2)', '=AVERAGEIFS(C:C,A:A,H2)', '=SUM({1,2;3,4})+1.5E3*10%', '=SUM(표1[금액])', '=LET(x,1,x+1)', '=SUM($1:$3)'])
    assert.equal(run(f, '#NAME?').n, '0', f);
});

test('경계: 인수 개수와 짝', () => {
  // SUMIFS는 합계 범위 1 + (조건 범위, 조건) 짝이라 인수가 홀수여야 한다. 4개는 조건 하나가 빠졌다
  assert.match(run('=SUMIFS(C$2:C$9,A$2:A$9,H2,B$2:B$9)').find, /인수 4개, 조건 범위와 조건은 둘씩 짝/);
  // B:C는 2열인데 3번째 열을 찾는다
  assert.match(run('=VLOOKUP(A1,B:C,3,FALSE)', '#REF!').find, /열 번호 3가 표 범위 열 수 2보다/);
});

test('경계: 0으로 나눈 값을 0으로 바꾸지 않고, 빈 수식은 판정하지 않는다', () => {
  assert.equal(run('=D2/E2', '#DIV/0!').fixes[0], '=IF(N(E2)=0,"계산 불가",D2/E2)');
  const r = run('');
  assert.equal(r.n, '–');
  assert.equal(r.fixes.length, 0);
});

test('입력한 태그가 요소가 되지 않는다', () => {
  const { p } = run('="<img src=x>"&<img src=x>');
  assert.equal(p.document.querySelector('img'), null);
});
