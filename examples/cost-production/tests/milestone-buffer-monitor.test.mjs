import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('milestone-buffer-monitor'));

test('정상: 9일 지연, 버퍼 15일', () => {
  const p = page();
  assert.equal(p.text('big'), '6일'); // 15 - (4+3+2)
  // 주의 40%×15=6일, 위험 70%×15=10.5→11일. 9일 소진이면 주의, 2일 더면 위험
  assert.equal(p.text('level'), '주의');
  assert.match(p.text('facts'), /2일 더 밀리면 위험/);
  // 계획 완료 2027-02-23 + 9 = 03-04, 납기 +15 = 03-10 (2027년 2월은 28일)
  assert.match(p.text('facts'), /2027-03-04.*납기 2027-03-10/);
  // 개발이 3일 더 늦으면 6-3=3일 남고 12일 소진이라 위험, 완료 03-07
  assert.match(p.text('wiOut'), /6일 → 3일 \(위험\).*2027-03-07/);
});
test('경계: 버퍼를 딱 다 쓴 날과 하루 넘긴 날', () => {
  const p = page();
  p.set('own3', '6'); // 9+6=15
  assert.equal(p.text('big'), '0일');
  assert.equal(p.text('level'), '위험, 버퍼 소진');
  assert.equal(p.document.body.getAttribute('data-level'), 'bad'); // 0일은 아직 초과가 아니다
  p.set('own3', '7');
  assert.equal(p.text('big'), '−1일');
  assert.equal(p.text('level'), '납기 초과');
});
test('경계: 버퍼 1일이면 다음 단계는 주의가 아니라 위험', () => {
  const p = page();
  for (const i of [0, 1, 2, 3]) p.set('own' + i, '0');
  p.set('buf', '1'); // 주의 0.4→1일, 위험 0.7→1일로 같은 날
  assert.equal(p.text('level'), '정상');
  assert.match(p.text('facts'), /1일 더 밀리면 위험 단계/);
});
test('경계: 잘못된 입력은 계산을 멈추고 뒤 단계 예상일을 비운다', () => {
  for (const [id, v] of [['own1', ''], ['own1', '1.5'], ['own1', '366'], ['buf', '-1'], ['buf', '366'], ['plan1', '2027-02-29']]) {
    const p = page();
    p.set(id, v);
    assert.equal(p.text('level'), '계산 멈춤', id + '=' + v);
    assert.equal(p.text('remain'), '—');
    if (id === 'own1') assert.equal(p.$('exp2').value, '');
  }
});
test('경계: 윤년 2월 29일과 연도 넘김', () => {
  const p = page();
  // 뒤 단계부터 넣어 순서 오류를 피한다. 계획일을 바꾸면 지연이 다시 계산되므로 지연은 마지막에 적는다
  const plan = ['2027-12-31', '2028-02-28', '2028-03-10', '2028-03-20'];
  for (const i of [3, 2, 1, 0]) p.set('plan' + i, plan[i]);
  ['1', '0', '0', '0'].forEach((v, i) => p.set('own' + i, v));
  assert.equal(p.$('exp0').value, '2028-01-01');
  assert.equal(p.$('exp1').value, '2028-02-29');
});
test('경계: 이름과 메모에 넣은 태그는 글자로만 나온다', () => {
  const p = page();
  p.set('name1', '<b>x');
  p.set('logText', '<img src=x>');
  p.$('logForm').dispatch('submit');
  assert.equal(p.document.querySelectorAll('img').length, 0);
  assert.match(p.text('log'), /<img src=x>/);
});
