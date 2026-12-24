import test from 'node:test';
import assert from 'node:assert/strict';
import { load, fire, plain } from './helpers/page.mjs';

const open = () => load('segregation-of-duties-check');
const box = (p, who, perm) => p.q(`input[data-person="${who}"][data-perm="${perm}"]`);
const addRule = (p, a, b, rec = '') => { p.$('ruleA').value = a; p.$('ruleB').value = b; p.$('ruleRec').value = rec; fire(p.$('ruleForm'), 'submit'); };

test('정상: 샘플 8명의 충돌과 등급', () => {
  const p = open();
  // A 구매요청×승인 1 / B 승인×지급, 거래처×지급 2 / D 전표입력×승인 1 / F 급여마스터×지급 1 / G 입고×송장 1 = 6건
  assert.equal(p.text('totalConflicts'), '6');
  assert.equal(p.text('riskPeople'), '5명');
  assert.equal(p.text('gradeBreak'), '높음 1 · 주의 4 · 없음 3');
  // 표의 충돌 열을 더해도 6
  assert.equal(p.qa('#matrix td.cnt').reduce((a, td) => a + +td.textContent, 0), 6);
});

test('정상: 최소 회수안은 겹치는 권한 하나로 두 건을 푼다', () => {
  const p = open();
  // B는 두 충돌에 모두 든 지급 실행 1개만 회수하면 된다. 나머지 4명은 1개씩 → 합 5개
  const b = p.win.SoD.state.people.find(x => x.id === 'B');
  assert.deepEqual(plain(p.win.SoD.minRevoke(b, p.win.SoD.state.rules)), { size: 1, conflicts: 2, options: [['py']] });
  assert.equal(p.text('nextStep'), '권한 5개를 회수하면 0건');
  p.click(p.q('#planList button'));
  assert.equal(p.text('totalConflicts'), '4');
  p.click('undoBtn');
  assert.equal(p.text('totalConflicts'), '6');
});

test('경계: 권한을 모두 회수하면 0건', () => {
  const p = open();
  while (p.q('#planList button')) p.click(p.q('#planList button'));
  assert.equal(p.text('totalConflicts'), '0');
  assert.match(p.text('emptyNote'), /충돌 0건/);
});

test('경계: 충돌이 1건이면 주의, 2건이면 높음', () => {
  const p = open();
  p.check(box(p, 'H', 'pa'), true); // 총무팀 H: 구매 요청 + 구매 승인 = 1건
  assert.match(p.q('tr[data-person="H"]').textContent, /1주의$/);
  p.check(box(p, 'H', 'iv'), true); // 입고 확인 + 송장 등록 = 2건
  assert.match(p.q('tr[data-person="H"]').textContent, /2높음$/);
});

test('경계: 규칙이 0개면 0건이 아니라 판정 불가', () => {
  const p = open();
  while (p.q('button[data-remove]')) p.click(p.q('button[data-remove]'));
  assert.equal(p.text('totalConflicts'), '—');
  assert.match(p.text('nextStep'), /판정 불가/);
  assert.ok(p.$('copyBtn').disabled && p.$('csvBtn').disabled);
});

test('경계: 같은 권한 두 개, 순서만 바꾼 중복 규칙은 거부', () => {
  const p = open();
  addRule(p, 'pr', 'pr');
  assert.equal(p.text('ruleErr'), '서로 다른 두 권한을 고르세요.');
  addRule(p, 'pa', 'pr');
  assert.match(p.text('ruleErr'), /이미 있는 규칙/);
  assert.equal(p.text('ruleCount'), '6개');
});

test('권고 문구의 HTML은 글자로 보이고 CSV 수식은 막힌다', () => {
  const p = open();
  addRule(p, 'py', 'hp', '=<img src=x onerror=alert(1)>'); // 자금팀 C가 걸린다
  assert.equal(p.text('totalConflicts'), '7');
  assert.equal(p.qa('img').length, 0);
  assert.match(p.text('conflictOut'), /<img src=x/);
  p.click('csvBtn');
  assert.match(p.files[0], /'=<img/);
});
