import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('csv-cleanup-preview'));
const type = (p, v) => { p.set('src', v); p.flush(); };
const after = (p) => p.$('tablePane').querySelectorAll('tr').slice(1).map((r) => r.querySelectorAll('td').slice(1).map((c) => c.textContent));

test('정상: 가상 샘플 22행을 정제하면 18행이 남는다', () => {
  const p = page();
  p.click('btnSample');
  // 완전히 같은 행: T-1002, T-1009, T-1014가 한 번씩 더 나온다 → 3. T-1004는 공백만 달라 정규화하면 4.
  assert.match(p.text('reportBody'), /^3중복 행/);
  assert.match(p.text('reportBody'), /정규화 기준 4행/);
  // 결측: 지역 2(T-1003, T-1011), 고객명 2(1006, 1015), 수량 1(1007), 단가 NA 1(1008), 거래일 1(1016) = 7
  assert.match(p.text('reportBody'), /7결측 셀/);
  ['optDedupe', 'optTrim', 'optDate'].forEach((i) => p.check(i));
  assert.equal(p.text('cntAfter'), '18'); // 22 − 4
  // 03/19/2026이 같은 열에 있어(19월은 없음) 월/일/연으로 확정 → 03/04/2026은 3월 4일
  assert.equal(after(p)[2][1], '2026-03-04');
});

test('경계: 월·일 순서를 알 수 없으면 바꾸지 않고, 고르면 바꾼다', () => {
  const p = page();
  p.check('optDate');
  type(p, 'id,날짜\n1,03/04/2026\n2,05/06/2026\n3,2024-02-29\n4,2026/2/30');
  assert.deepEqual(after(p).map((r) => r[1]), ['03/04/2026', '05/06/2026', '2024-02-29', '2026/2/30']);
  assert.match(p.text('emDate'), /^0셀 변환 · 순서 불명 2셀/);
  p.set('optOrder', 'dmy'); // 일/월/연: 3일 4월, 5일 6월
  assert.deepEqual(after(p).map((r) => r[1]).slice(0, 2), ['2026-04-03', '2026-06-05']);
});

test('경계: 닫히지 않은 따옴표는 결과를 내지 않고 이유를 적는다', () => {
  const p = page();
  type(p, 'a,b\n1,"열림\n2,3');
  assert.match(p.text('srcErr'), /따옴표가 닫히지 않은/);
  assert.equal(p.text('tablePane'), '표시할 데이터가 없습니다.');
});

test('경계: 따옴표 없는 1,200은 칸이 밀렸다고 알린다', () => {
  const p = page();
  type(p, '품목,금액\n가,1,200\n나,300');
  assert.match(p.text('srcErr'), /칸 수가 다른 행이 1개/);
});

test('내보내기: 수식이 될 글자 칸만 막고 음수는 그대로 둔다. 입력 직후에도 지금 글을 쓴다', () => {
  const p = page();
  p.set('src', '이름,값\n=1+1,-5\n@x,+3\n<b>굵게</b>,-1+cmd'); // 타이머를 돌리지 않고 바로 누른다
  p.click('btnDown');
  assert.equal(p.blobs[0], "\ufeff이름,값\r\n'=1+1,-5\r\n'@x,+3\r\n<b>굵게</b>,'-1+cmd\r\n");
  assert.equal(p.$('tablePane').querySelector('b'), null); // 입력한 태그가 요소가 되지 않는다
});

test('복사 실패를 성공이라고 하지 않는다', async () => {
  const p = page();
  p.click('btnSample');
  p.clipboard(false);
  p.click('btnCopy');
  await new Promise((r) => setTimeout(r, 0));
  assert.match(p.text('toast'), /복사하지 못했습니다/);
});

test('첫 화면: 버튼을 누르지 않아도 샘플을 정제한 결과가 보인다', () => {
  const p = page();
  // 22행 중 겹치는 4행(T-1002, 1004, 1009, 1014)을 뺀 18행
  assert.equal(p.text('cntBefore'), '22');
  assert.equal(p.text('cntAfter'), '18');
  assert.equal(after(p).length, 18);
  assert.equal(after(p)[1][1], '2026-03-02'); // 원본은 2026/03/02
  assert.match(p.text('sampleNote'), /가상 데이터/);
  p.click('btnDown');
  assert.match(p.text('toast'), /18행\)를 만들었습니다\. 중복 4행은 뺐습니다/);
});

test('지우기: 샘플과 켜 둔 옵션이 함께 비워져 다음 CSV의 행을 지우지 않는다', () => {
  const p = page();
  p.click('btnClear');
  assert.equal(p.text('tablePane'), '표시할 데이터가 없습니다.');
  type(p, '품목,금액\n가,100\n가,100');
  assert.equal(p.text('cntAfter'), '2');
  p.check('optDedupe');
  assert.equal(p.text('cntAfter'), '1');
});
