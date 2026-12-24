import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = (text) => { const p = open(curated('contract-clause-review')); if (text !== undefined) p.set('src', text); return p; };
const clause = (p, name) => p.document.querySelectorAll('#checkList li').find((l) => l.textContent.includes(name)).textContent;

test('정상: 샘플에서 못 찾은 조항 2개, 주의할 표현 13건', () => {
  const p = page();
  // 샘플 11개 조 제목에 비밀유지, 지식재산권이 없다 → 8 - 6 = 2
  assert.equal(p.text('missN'), '2');
  assert.match(clause(p, '비밀유지'), /못 찾음/);
  assert.match(clause(p, '손해배상'), /제목 찾음.*제7조/);
  // 손으로 센 것: 2조 자동 연장 / 3조 갑의 재량 / 4조 추가 비용 없이, 이의 제기 / 6조 사전 통지 없이, 일방적으로, 즉시 해지
  // / 7조 모든 손해, 무제한 책임, 어떠한 경우에도 / 8조 1일당 1% / 10조 전속 관할 / 11조 갑의 해석 = 13
  // 높음 = 이의 제기, 사전 통지, 일방적으로, 모든 손해, 무제한, 어떠한 경우 = 6, 주의 = 7
  assert.match(p.text('subLine'), /13건 · 높음 6 · 주의 7/);
});
test('판정 옆과 복사 글에 사람이 확인하라고 적는다', () => {
  const p = page();
  assert.match(p.text('caution'), /놓치거나.*사람이 확인/);
  assert.match(p.get('resultText(analyze(SAMPLE))'), /사람이 확인/);
  assert.doesNotMatch(p.document.querySelector('title').textContent, /리스크 태깅|필수/);
});
test('경계: "제3조에 따라"로 시작하는 본문은 조 제목이 아니다', () => {
  const p = page('제5조 (검수)\n제3조에 따라 갑은 즉시 해지할 수 있다.\n제3조 및 제4조에 따라 자동 연장한다.');
  assert.deepEqual(p.document.querySelectorAll('#riskBody .loc').map((e) => e.textContent), ['제5조', '제5조']);
});
test('경계: 본문 언급과 제목을 구분하고 제목을 앞세운다', () => {
  const p = page('제1조 (목적)\n본 계약 해지 시 손해배상은 별도로 정한다.\n제7조의2 (손해배상)\n을은 배상한다.');
  assert.match(clause(p, '해지'), /본문 언급.*제1조/);
  assert.match(clause(p, '손해배상'), /제목 찾음.*제7조의2/);
});
test('경계: 빈 원문은 개수를 내지 않고, 넣은 태그는 실행되지 않는다', () => {
  assert.equal(page('').text('missN'), '—');
  const p = page('<img src=x onerror=alert(1)> 갑의 재량');
  assert.equal(p.document.querySelectorAll('img').length, 0);
  assert.match(p.text('paper'), /<img src=x/);
});
