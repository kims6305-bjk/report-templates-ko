import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { open, curated } from './dom.mjs';
const page = () => open(curated('consolidation-package-tracker'));
const row = (p, name) => p.$('tb').children.find((r) => r.querySelector('.co').textContent === name);
const cell = (p, name) => row(p, name).textContent.replace(/\s+/g, ' ');
const change = (e, v) => { e.value = v; e.dispatch('change'); };

test('정상: 기준일 2027-01-14 집계', () => {
  const p = page();
  // 제출 C·E·F 3곳 / 6곳 = 50%. 마감 경과 A(1/12), D(1/13)
  assert.equal(p.text('pct'), '50%');
  // 미회신 A1+B3+D2+E1=7. 4일 이상: A(8일), B(5일), D(7일)×2 = 4
  assert.equal(p.text('facts'), '2곳 마감 경과7건 미회신 (3일 초과 4)1곳 검토 완료');
  assert.match(cell(p, 'A사'), /2일 지남/); assert.match(cell(p, 'D사'), /1일 지남/);
  assert.match(cell(p, 'F사'), /1일 늦게 제출/); // 1/11 마감, 1/12 제출
  assert.deepEqual(p.$('tb').children.map((r) => r.querySelector('.co').textContent), ['A사', 'D사', 'B사', 'C사', 'F사', 'E사']);
});

test('경계: 마감 당일은 경과가 아니고, 기준일 뒤 제출은 세지 않는다', () => {
  const p = page(); p.set('base', '2027-01-12');
  assert.match(cell(p, 'A사'), /오늘/);
  assert.match(cell(p, 'E사'), /제출일이 기준일보다 늦음/); // 1/13 제출
  assert.equal(p.text('pct'), '33%'); // C·F 2곳/6곳 = 33.3 → 내림
  assert.match(cell(p, 'B사'), /요청 예정/); // 1/13 요청
  change(row(p, 'C사').querySelector('input[data-sub="3"]'), '');
  assert.match(cell(p, 'C사'), /제출일 입력 필요/); assert.equal(p.text('pct'), '16%'); // 1/6
});

test('경계: 요청 3일째는 정상, 4일째부터 초과', () => {
  const p = page(); p.set('base', '2027-01-15'); // B의 1/12 요청 = 3일
  // 1/9(6일)만 초과였던 B에 변화 없음. E의 1/12 요청도 3일 → 초과 4건 그대로
  assert.match(p.text('facts'), /3일 초과 4\)/);
  p.set('base', '2027-01-16'); // B 1/12, E 1/12 = 4일 → 4+2=6
  assert.match(p.text('facts'), /3일 초과 6\)/);
});

test('경계: 휴일 연속 이월과 미확인 연도', () => {
  const p = page(), due = (v) => change(row(p, 'B사').querySelector('input[data-due="2"]'), v);
  assert.match(cell(p, 'E사'), /토요일, 다음 영업일 1\/18\(월\)/); // 2027-01-16 토
  due('2027-02-06'); // 토 → 7일 일 → 8·9일 설 → 10일 수
  assert.match(cell(p, 'B사'), /토요일, 다음 영업일 2\/10\(수\)/);
  due('2027-12-25'); // 토 → 26 일 → 27 대체공휴일 → 28 화
  assert.match(cell(p, 'B사'), /12\/28\(화\)/);
  due('2028-03-02'); assert.match(cell(p, 'B사'), /공휴일 미확인 연도/);
  due(''); assert.match(cell(p, 'B사'), /직전 마감일 사용/);
});

test('경계: 기준일을 지우면 직전 값을 썼다고 적는다', () => {
  const p = page(); p.set('base', '');
  assert.equal(p.$('baseErr').hidden, false); assert.match(p.text('baseErr'), /직전 정상 값 2027-01-14/);
  assert.equal(p.text('pct'), '50%');
});

test('경계: 평일 휴일 수가 월력요항과 맞다', () => {
  const h = readFileSync(curated('consolidation-package-tracker'), 'utf8'), n = (y) => new RegExp(y + ":'([\\d -]+)'").exec(h)[1].split(' ').length;
  // 2026: 총 120일 - 토 52 - 일 52 = 16. 2027: 총 119일 - 토 52 - 일 52 = 15
  assert.equal(n(2026), 16); assert.equal(n(2027), 15);
});
