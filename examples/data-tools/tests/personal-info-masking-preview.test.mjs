import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
// 아래 번호는 모두 시험용으로 지어낸 값이다
const page = (text, terms = '', part = false) => {
  const p = open(curated('personal-info-masking-preview'));
  if (part) p.check('lvPart');
  if (terms) p.set('terms', terms);
  if (text !== undefined) p.set('src', text);
  return p;
};
const out = (p) => p.$('out').textContent;

test('정상: 가상 샘플 8건을 가린다', () => {
  const p = page();
  // 전화 3(같은 번호 2곳 + 사무실), 이메일 2, 계좌 1, 카드 1, 주민번호 1 = 8
  assert.equal(p.text('total'), '8');
  assert.equal(p.text('sumD'), '8');
  assert.equal(p.text('sumM'), '8');
  assert.match(out(p), /휴대폰 \[전화번호 1\], 사무실 \[전화번호 2\]/);
  assert.match(out(p), /급하면 \[전화번호 1\]/); // 같은 값은 같은 번호
});

test('경계: 부분 가림은 자리 수를 지키고 구분 기호를 남긴다', () => {
  assert.equal(out(page('010-1234-5678', '', true)), '010-****-5678');
  assert.equal(out(page('900101-1234567', '', true)), '900101-*******');
  assert.equal(out(page('카드 1234.5678.9012.3456', '', true)), '카드 ****.****.****.3456');
});

test('경계: 전각 숫자와 국가번호도 찾고, 사업자번호와 날짜는 남겨서 알린다', () => {
  const p = page('０１０－１２３４－５６７８ / +82 10-1234-5678 / 사업자 123-45-67890 / 2026-12-24');
  assert.equal(out(p), '[전화번호 1] / [전화번호 1] / 사업자 123-45-67890 / 2026-12-24');
  assert.match(p.text('state2'), /세지 않은 숫자 2건/);
});

test('경계: 띄어 쓴 긴 숫자는 말없이 넘기지 않는다', () => {
  const p = page('참고 123 456 789012');
  assert.match(p.text('state2'), /세지 않은 숫자 1건/);
  assert.match(p.text('list'), /띄어 쓴 긴 숫자/);
});

test('경계: 0건이어도 안전하다고 하지 않고, 못 찾은 말을 알린다', () => {
  const p = page('안녕하세요 홍길동입니다', '홍길동, 김가상');
  assert.equal(out(p), '안녕하세요 [직접 지정 1]입니다');
  assert.match(p.text('termsMsg'), /찾지 못한 말: 김가상/);
  assert.match(page('안녕하세요').text('state'), /개인정보가 없다는 뜻은 아닙니다/);
});

test('목록에서 푼 값은 결과에 남고 복사할 때 알린다. 태그는 요소가 되지 않는다', async () => {
  const p = page('<img src=x> 010-1234-5678');
  assert.equal(p.$('out').querySelector('img'), null);
  const box = p.$('list').querySelector('input');
  box.checked = false; box.dispatch('change');
  const got = p.clipboard();
  p.click('copy');
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(got[0], '<img src=x> 010-1234-5678');
  assert.match(p.text('copied'), /똑같은 글을 복사/);
});
