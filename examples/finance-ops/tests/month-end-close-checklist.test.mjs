import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers/page.mjs';

const open = () => load('month-end-close-checklist');

test('정상: 샘플 14건의 진행률·지연·하루 처리량', () => {
  const p = open();
  // 완료 1·2·4·5번 = 4건, 남은 항목 14−4 = 10건, 4÷14 = 28.57% → 28.6%
  // 지연: 기준일 1/6보다 기한이 이르고 미완료 = 3번(1/5), 9번(1/4)
  // 1/6(수)→1/13(수) 영업일 = 1/7·8·11·12·13 = 5일, 10÷5 = 2.0건
  assert.equal(p.text('heroNum'), '10건 / 14건');
  assert.match(p.text('kpis'), /전체 진행률28\.6% \(4\/14\)/);
  assert.match(p.text('kpis'), /지연2건 \(3·9번\)/);
  assert.equal(p.text('heroPace'), '하루 2.0건씩 끝내야 마감에 맞습니다');
  // 담당자별 건수 합 = 전체: 3+2+3+3+3 = 14, 완료 2+1+1+0+0 = 4
  const n = [...p.text('bars').matchAll(/\((\d+)\/(\d+)\)/g)];
  assert.equal(n.reduce((a, m) => a + +m[2], 0), 14);
  assert.equal(n.reduce((a, m) => a + +m[1], 0), 4);
});

test('경계: 나누어떨어지지 않는 처리량은 올림', () => {
  const p = open();
  p.type('close', '2027-01-11');
  // 영업일 1/7·8·11 = 3일. 10÷3 = 3.33…, 3.3건이면 3일에 9.9건이라 모자란다 → 3.4건
  assert.equal(p.text('heroPace'), '하루 3.4건씩 끝내야 마감에 맞습니다');
});

test('경계: 마감 당일과 하루 뒤, 기한 당일', () => {
  const p = open();
  p.type('base', '2027-01-13');
  assert.match(p.text('heroLine'), /오늘 마감/);
  // 13번은 1/13 기한이라 당일에는 지연이 아니다. 미완료 10건 중 9건이 지연
  assert.match(p.text('kpis'), /지연9건/);
  p.type('base', '2027-01-14');
  assert.match(p.text('heroLine'), /마감 1일 지남/);
  assert.match(p.text('kpis'), /지연10건/);
});

test('경계: 빈 날짜와 없는 날짜는 샘플 값으로 계산하지 않고 멈춘다', () => {
  for (const [id, v] of [['base', ''], ['close', ''], ['hol', '2027-02-30'], ['hol', '<img src=x>']]) {
    const p = open();
    p.type(id, v);
    assert.equal(p.text('heroNum'), '—', id + ' ' + v);
    assert.equal(p.text('list'), '');
    assert.ok(p.$('csv').disabled && p.$('copy').disabled);
    assert.ok(p.text('msg').length > 0);
    assert.equal(p.qa('img').length, 0);
  }
});

test('상태를 바꾸면 합계가 따라 바뀐다', () => {
  const p = open();
  const s = p.q('#list select[data-id="3"]');
  s.value = '완료';
  p.check(s, true);
  // 완료 5건: 5÷14 = 35.71% → 35.7%, 지연은 9번 1건만 남는다
  assert.equal(p.text('heroNum'), '9건 / 14건');
  assert.match(p.text('kpis'), /35\.7% \(5\/14\)/);
  assert.match(p.text('kpis'), /지연1건 \(9번\)/);
});

test('화면 안 자체검사도 모두 통과', () => {
  assert.match(open().text('testSum'), /PASS 20\/20/);
});

test('경계: 연휴가 낀 영업일 수(대체공휴일·노동절 포함)', () => {
  for (const [base, close, n, pace] of [
    ['2027-10-08', '2027-10-12', 1, '10.0'], // 10/9 토, 10/10 일, 10/11 한글날 대체 → 10/12 하루
    ['2027-04-30', '2027-05-06', 2, '5.0'],  // 5/1 토, 5/2 일, 5/3 노동절 대체, 5/5 어린이날 → 5/4·5/6
    ['2027-07-16', '2027-07-20', 1, '10.0'], // 7/17 토, 7/18 일, 7/19 제헌절 대체 → 7/20 하루
    ['2027-12-24', '2027-12-28', 1, '10.0'], // 12/25 토, 12/26 일, 12/27 성탄절 대체 → 12/28 하루
  ]) {
    const p = open();
    p.type('base', base); p.type('close', close);
    assert.match(p.text('heroLine'), new RegExp('영업일 ' + n + '일 남음'), base);
    assert.equal(p.text('heroPace'), '하루 ' + pace + '건씩 끝내야 마감에 맞습니다'); // 남은 10건 ÷ n일
    assert.equal(p.text('holWarn'), '');
  }
});

test('추가 휴일은 공휴일 목록에 더해지고, 겹쳐도 두 번 빼지 않는다', () => {
  const p = open();
  // 1/7·8·11·12·13 = 5일에서 1/12를 빼면 4일. 10 ÷ 4 = 2.5건
  p.type('hol', '2027-01-12');
  assert.equal(p.text('heroPace'), '하루 2.5건씩 끝내야 마감에 맞습니다');
  p.type('base', '2027-10-08'); p.type('close', '2027-10-13'); p.type('hol', '2027-10-11');
  assert.match(p.text('heroLine'), /영업일 2일 남음/); // 10/12·10/13
});

test('경계: 공휴일 목록이 없는 연도는 화면·표·요약에 알린다', () => {
  const p = open();
  p.type('base', '2028-01-03'); p.type('close', '2028-01-05');
  assert.match(p.text('holWarn'), /^2028년은 공휴일 미확인 연도/);
  assert.match(p.text('list'), /공휴일 미확인 연도/);
  p.click('copy');
  assert.match(p.clip[0], /2028년은 공휴일 미확인 연도/);
  p.click('csv');
  assert.match(p.files[0], /공휴일 미확인 연도/);
  p.click('reset');
  assert.equal(p.text('holWarn'), '');
});
