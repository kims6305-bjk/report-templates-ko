import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('meeting-action-items'));
const rows = (p) => p.$('rows').children.map((tr) => ({
  task: tr.querySelector('[data-f="task"]').value, who: tr.querySelector('[data-f="who"]').value, due: tr.querySelector('[data-f="due"]').value,
  on: tr.querySelector('[data-f="checked"]').checked, note: tr.querySelector('.dueraw').textContent, hint: tr.querySelector('.hint').textContent }));
const find = (text) => { const p = page(); p.set('minutes', text); p.click('extract'); return rows(p); };
const H = '일시: 2026-12-17\n참석: 박도현, 정민호, 이민, 이민호\n'; // 2026-12-17은 목요일, 그 주 월요일은 12-14

test('정상: 가상 샘플에서 8건', () => {
  const p = page();
  p.click('loadSample');
  const r = rows(p);
  assert.equal(r.length, 8);
  assert.deepEqual([r[0].who, r[0].due], ['박도현', '2026-12-24']);
  // 다음 주 화요일 = 월요일 12-14 + 7 + 1 = 12-22
  assert.deepEqual([r[2].who, r[2].due], ['최유나', '2026-12-22']);
  // 뒤 문장 "기한은 12/29입니다"가 붙는다
  assert.deepEqual([r[3].who, r[3].due], ['정민호', '2026-12-29']);
  // 날짜 미확정: 물류팀 요청, 할인율, 법인카드(표현 없음) 3 + '다음 회의 전' 1 = 4
  assert.equal(p.text('kNoDue'), '4');
  assert.match(p.text('rows') + p.document.querySelector('.caution').textContent, /사람이 회의록과 대조해 확인/);
});

test('경계: 연도 넘김, 없는 날짜, 다다음 주, 말일', () => {
  const r = find(H + '이민호: 1월 5일까지 제출하겠습니다. 2월 30일까지 제출하겠습니다. 다다음 주 월요일까지 정리하겠습니다. 다음 달 말까지 확인하겠습니다. 2028년 2월 말일 전, 2028-02-29까지 검토하겠습니다.');
  assert.equal(r[0].due, '2027-01-05'); // 12월 회의의 1월은 다음 해
  assert.equal(r[1].due, '2월 30일');
  assert.match(r[1].note, /달력에 없는 날짜/);
  assert.equal(r[2].due, '2026-12-28'); // 12-14 + 14
  assert.equal(r[3].due, '2027-01-31');
  assert.equal(r[4].due, '2028-02-29'); // '까지'가 붙은 쪽을 고른다. 2028년은 윤년
});

test('경계: 받는 사람은 담당이 아니고, 이름이 여럿이면 비워 둔다', () => {
  const r = find(H + '박도현: 제가 정민호 님께 자료를 전달하겠습니다.\n박도현: 이민호 님이 정리해 주세요.\n이민: 박도현 님이 정민호 님이 확인해 주세요.');
  assert.equal(r[0].who, '박도현');
  assert.equal(r[1].who, '이민호'); // '이민'과 겹쳐도 긴 이름
  assert.equal(r[2].who, '');
  assert.match(r[2].hint, /여러 명: 박도현, 정민호/);
});

test('경계: 하지 않기로 한 일은 체크를 풀고, "결정:"을 사람 이름으로 읽지 않는다', () => {
  const r = find(H + '결정: 신규 양식은 도입하지 않기로 했습니다.');
  assert.equal(r[0].on, false);
  assert.equal(r[0].who, '');
});

test('다른 회의록을 넣으면 지난 회의의 기준일을 쓰지 않는다', () => {
  const p = page();
  p.click('loadSample');
  p.set('minutes', '일시: 2027-03-01\n박도현: 내일까지 제출하겠습니다.');
  p.click('extract');
  assert.equal(rows(p)[0].due, '2027-03-02');
});

test('CSV: 수식이 될 글자를 막고, 태그를 실행하지 않는다', () => {
  const p = page();
  p.set('minutes', '박도현: =1+1 <img src=x> 확인하겠습니다.');
  p.click('extract');
  p.click('csvBtn');
  assert.match(p.blobs[0], /\r\n1,'=1\+1 <img src=x> 확인하겠습니다\.,박도현,/);
  assert.equal(p.$('rows').querySelector('img'), null);
});

test('첫 화면: 버튼을 누르지 않아도 샘플 결과 8건이 보인다', () => {
  const p = page();
  // 신호가 있는 문장: cut-off, 물류팀, PBC, 리스 부채, 할인율, 법인카드, 충당금, 회의록 공유 = 8
  assert.equal(p.text('kTotal'), '8');
  assert.equal(rows(p).length, 8);
  assert.equal(p.$('emptyState').style.display, 'none');
  assert.equal(p.$('baseDate').value, '2026-12-17');
});

test('회의록을 바꾸면 샘플 결과를 비우고, 직접 고친 표는 남긴다', () => {
  const p = page();
  p.set('minutes', '박도현: 제가 자료를 정리하겠습니다.');
  assert.equal(p.text('kTotal'), '0');
  assert.equal(p.$('csvBtn').disabled, true);
  assert.equal(p.$('baseDate').value, '');
  p.click('extract');
  assert.equal(p.text('kTotal'), '1');
  const q = page();
  const who = q.$('rows').querySelector('[data-f="who"]');
  who.value = '최유나'; who.dispatch('input');
  q.set('minutes', '박도현: 제가 자료를 정리하겠습니다.');
  assert.equal(q.text('kTotal'), '8');
  assert.match(q.text('status'), /바꾸기 전 결과/);
  q.win.confirm = () => false; // 덮어쓰기를 취소하면 표도 회의록 글도 그대로다
  q.click('loadSample');
  assert.equal(q.$('minutes').value, '박도현: 제가 자료를 정리하겠습니다.');
  assert.equal(rows(q)[0].who, '최유나');
});
