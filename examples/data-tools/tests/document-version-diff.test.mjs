import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const tick = () => new Promise((r) => setTimeout(r, 0));
const cmp = (a, b, trim = true) => {
  const p = open(curated('document-version-diff'));
  p.check('trim', trim);
  p.set('a', a); p.set('b', b); p.flush();
  return p;
};
const counts = (p) => ['sA', 'sD', 'sM', 'sE'].map((i) => p.text(i)); // 추가, 삭제, 수정, 동일
const marks = (p) => p.$('diff').querySelectorAll('mark').map((m) => m.textContent);

test('정상: 가상 규정 11줄과 12줄', () => {
  const p = open(curated('document-version-diff'));
  // 그대로 4줄(제목, 제1조, 제5조, 부칙), 수정 7줄(제2·3·4·6·7·8조, 시행일), 추가 1줄(제9조). 4+7+1 = 12
  assert.deepEqual(counts(p), ['1', '0', '7', '4']);
  assert.equal(p.text('big'), '8/ 12줄');
});

test('경계: 3,000줄 뒤의 변경도 찾는다', () => {
  const L = Array.from({ length: 3000 }, (_, i) => '같은 줄 ' + i).join('\n');
  const p = cmp(L + '\n부칙 시행일 2024-12-31', L + '\n부칙 시행일 2025-01-01');
  assert.deepEqual(counts(p), ['0', '0', '1', '3,000']);
  assert.equal(p.text('aN'), '3,001줄');
});

test('경계: 앞에 줄이 끼어도 같은 조끼리 짝짓는다', () => {
  const p = cmp('제1조(일비) 일비는 20,000원으로 한다.\n제2조(숙박비) 숙박비는 70,000원으로 한다.', '적용 대상: 전 직원\n제1조(일비) 일비는 25,000원으로 한다.\n제2조(숙박비) 숙박비는 90,000원으로 한다.');
  assert.deepEqual(counts(p), ['1', '0', '2', '0']);
  assert.deepEqual(marks(p), ['20,000', '25,000', '70,000', '90,000']);
});

test('경계: 이모지를 쪼개지 않고, 떨어진 두 숫자만 표시한다', () => {
  assert.deepEqual(marks(cmp('상태 😀', '상태 😃')), ['😀', '😃']);
  assert.deepEqual(marks(cmp('일비 20,000원, 숙박비 한도 70,000원', '일비 25,000원, 숙박비 한도 90,000원')), ['20,000', '70,000', '25,000', '90,000']);
});

test('경계: 너무 길면 일부만 비교하지 않고 못 했다고 적는다', () => {
  const big = (w) => Array.from({ length: 4100 }, (_, i) => w + i).join('\n'); // 4100 × 4100 = 1,681만 > 1,600만
  const p = cmp(big('가'), big('나'));
  assert.equal(p.text('big'), '비교하지 못함');
  assert.equal(p.$('copy').disabled, true);
});

test('복사: 입력 직후 값, 공백 변경, 실패 안내', async () => {
  const p = open(curated('document-version-diff'));
  const got = p.clipboard();
  p.set('a', '일비 20,000원'); p.set('b', '일비 20,000원'); p.flush();
  p.set('b', '일비 25,000원'); // 타이머가 돌기 전에 누른다
  p.click('copy'); await tick();
  assert.match(got[0], /~ 1행 수정: 일비 20,000원 → 일비 25,000원/);
  p.check('trim', false);
  p.set('a', '  예산'); p.set('b', '예산');
  p.click('copy'); await tick();
  assert.match(got[1], /␣␣예산 → 예산/);
  p.clipboard(false);
  p.click('copy'); await tick();
  assert.match(p.text('toast'), /복사하지 못했습니다/);
});

test('입력한 태그가 요소가 되지 않는다', () => {
  assert.equal(cmp('<img src=x>', '<img src=y>').$('diff').querySelector('img'), null);
});
