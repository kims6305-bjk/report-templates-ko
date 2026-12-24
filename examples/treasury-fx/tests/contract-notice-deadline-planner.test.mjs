import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = (wk) => { const p = open(curated('contract-notice-deadline-planner')); if (wk) p.set('wk', wk); return p; };
const one = (p, base, end, days) => { // 계약 한 건만 남긴다
  for (let i = 0; i < 6; i++) p.click('del');
  p.set('base', base); p.set('end', end); p.set('days', days);
};
const due = (p) => p.document.querySelector('.due').textContent;

test('샘플: 가장 임박한 마감과 지난 계약', () => {
  const p = page();
  // B: 2027-01-29에서 30일 전 = 2026-12-30(해당일) → 전날 12-29까지 도달. 기준일 12-24부터 5일
  assert.match(p.text('lead'), /복합기 렌탈 B, 12월 29일 화요일까지/);
  assert.equal(p.text('big'), 'D-5');
  // C: 2027-01-17에서 30일 전 = 2026-12-18 → 전날 12-17 → 7일 지남
  assert.match(p.text('miss'), /1건: 시설 경비 C \(7일 지남\)/);
});

test('정부 안내 날짜 예: 2022-12-10 만료, 2개월 전 → 10-09 24시까지 도달', () => {
  const p = page(); one(p, '2022-10-01', '2022-12-10', '61'); // 10-10~12-10: 21+30+10 = 61일. 해당일 10-10의 전날
  assert.match(due(p), /2022-10-09 \(일\)/);
  assert.match(p.text('why'), /이날 24시까지 통지가 도달해야/);
  p.set('end', '2027-03-31'); p.set('days', '60'); // 화면 설명의 예: 3월 30일 + 2월 28일 = 58일, 1월 31·30일까지 60일 → 전날 1-29
  assert.match(due(p), /2027-01-29/);
});

test('경계: 윤년 2월 29일, 당일까지 방식, 기한 당일', () => {
  const p = page(); one(p, '2028-02-29', '2028-03-01', '1');
  assert.match(due(p), /2028-02-28 \(월\)/); // 해당일 02-29의 전날
  assert.match(p.text('miss'), /1일 지남/);
  p.set('mode', 'plain');
  assert.match(due(p), /2028-02-29 \(화\)/);
  assert.equal(p.text('big'), 'D-DAY');
});

test('경계: 연휴가 이어지면 계속 앞으로 당긴다', () => {
  const p = page('biz'); one(p, '2027-01-04', '2027-02-19', '9'); // 해당일 02-10의 전날 02-09에서 시작
  // 02-09(화 공휴일) → 02-08(월 공휴일) → 02-07(일) → 02-06(토) → 02-05(금)
  assert.match(due(p), /2027-02-05 \(금\)공휴일에서 당김/);
  p.set('wk', 'keep');
  assert.match(due(p), /2027-02-09 \(화\)공휴일 마감, 직전 영업일 02-05/);
});

test('경계: 당긴 날이 기준일보다 앞이면 원래 날짜를 쓴다', () => {
  const p = page('biz'); one(p, '2026-12-24', '2027-01-06', '9'); // 해당일 12-28의 전날 12-27(일) → 26(토) → 25(성탄절) → 24(목)
  assert.match(due(p), /2026-12-24/);
  p.set('base', '2026-12-25');
  assert.match(due(p), /2026-12-27/);
  assert.match(p.text('why'), /바로 전달하세요/);
});

test('경계: 연도를 넘겨 당기고, 목록에 없는 해는 공휴일 미확인으로 알린다', () => {
  const p = page('biz'); one(p, '2027-12-01', '2028-01-02', '0'); // 만료일의 전날 2028-01-01(토) → 2027-12-31(금)
  assert.match(due(p), /2027-12-31 \(금\)/);
  assert.match(p.text('unk'), /공휴일 미확인 연도: 2028년/);
  p.set('end', '2027-12-20');
  assert.equal(p.$('unk').hidden, true);
});

test('잘못된 입력은 마감을 내지 않고 알린다. 계약명은 글자로만 들어간다', () => {
  const p = page(); one(p, '2026-12-24', '2027-03-31', '60');
  for (const bad of ['1만2천', '', '-5', '2.5']) {
    p.set('days', bad);
    assert.notEqual(p.text('daysE'), '');
    assert.match(p.text('skip'), /1건/);
    assert.doesNotMatch(due(p), /20\d\d-/);
  }
  p.set('name', '<img src=x onerror=1>');
  assert.equal(p.document.querySelectorAll('img').length, 0);
});
