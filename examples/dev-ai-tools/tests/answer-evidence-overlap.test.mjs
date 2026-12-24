import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = (a, e) => { const p = open(curated('answer-evidence-overlap')); if (a !== undefined) { p.$('answer').value = a; p.set('evidence', e); } return p; };
const row = (p, i) => p.$('rows').querySelectorAll('tr')[i];
const score = (r) => r.querySelector('.sc').textContent;
const tag = (r) => r.querySelector('select').value;

test('정상: 2글자 묶음 겹침 비율', () => {
  // 가나다라마바 → 가나·나다·다라·라마·마바 5묶음. 자료 '가나다'에는 가나·나다 2묶음 → 2/5 = 40% (25~45% 사이)
  const p = page('가나다라마바', '가나다');
  assert.equal(score(row(p, 0)), '40%'); assert.equal(tag(row(p, 0)), 'partial');
  // 자료 '가나' → 1/5 = 20% → 못 찾음, 비율 1/1 = 100%
  const q = page('가나다라마바', '가나');
  assert.equal(score(row(q, 0)), '20%'); assert.equal(tag(row(q, 0)), 'un');
  assert.equal(q.text('ratio'), '100.0%');
});
test('숫자는 값으로 견준다: 1만2천원 = 12,000원', () => {
  const p = page('한 끼 식대는 1만2천원입니다', '한 끼 식대는 12,000원입니다');
  assert.doesNotMatch(row(p, 0).textContent, /왼쪽에만 있는 숫자/);
  const q = page('한 끼 식대는 1만2천원입니다', '한 끼 식대는 12원입니다');
  assert.match(row(q, 0).textContent, /왼쪽에만 있는 숫자: 1만2천/);
  assert.equal(tag(row(q, 0)), 'partial');
});
test('경계: 부정이 뒤집힌 문장은 겹쳐도 비슷함으로 두지 않는다', () => {
  // 비용은지원됩니다 7묶음 중 비용·용은·은지·지원·니다 5개 겹침 = 71%
  const p = page('비용은 지원됩니다.', '비용은 지원되지 않습니다.');
  assert.equal(score(row(p, 0)), '71%');
  assert.equal(tag(row(p, 0)), 'partial');
  assert.match(row(p, 0).textContent, /부정 표현이 한쪽에만 있음/);
});
test('경계: 빈 답변·빈 자료는 0%나 100%가 아니라 결과 없음', () => {
  assert.equal(page('', '자료입니다').text('ratio'), '–');
  const p = page('답변입니다', '');
  assert.equal(p.text('ratio'), '–'); assert.match(p.text('line'), /근거 자료가 비어/);
});
test('목록 번호는 따로 떼지 않고, 수동 판정은 같은 문장이라도 고른 줄만 바꾼다', () => {
  const p = page('1. 첫째 문장입니다. 2. 둘째 문장입니다.', '첫째 문장입니다.');
  assert.equal(p.$('rows').querySelectorAll('tr').length, 2);
  const q = page('같은 말입니다. 같은 말입니다. constructor', '같은 말입니다.');
  const s = row(q, 1).querySelector('select'); s.value = 'un'; s.dispatch('change');
  assert.deepEqual([0, 1].map((i) => tag(row(q, i))), ['linked', 'un']);
  assert.equal(q.text('cUn'), '2'); // 고른 줄 + constructor
});
test('확인 안내가 결과 옆에 있고 입력은 태그가 되지 않는다', () => {
  const p = page('<img src=x> 문장', '<b>문장</b>');
  assert.equal(p.$('rows').querySelectorAll('img').length, 0);
  assert.match(p.document.querySelector('.right').textContent, /놓칠 수 있으니 사람이/);
});
