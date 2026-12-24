import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = (d, s) => { const p = open(curated('json-schema-error-locator')); if (d !== undefined) { p.$('data').value = d; p.set('schema', s); } return p; };
const S = JSON.stringify;

test('정상: 주문 가상 데이터 60건 검사 중 오류 5건', () => {
  const p = page();
  // 검사 수: 루트 1+필수 6, 주문번호 2, 주문시각 2, 상태 1, 고객 1+3+2+2=8, 품목 배열 2,
  // 품목 3개 × (타입 1+필수 3)=12, 품목별 값 7+5+7, 배송 1+1+2+1=5, 합계 2 → 60
  assert.match(p.text('sub'), /검사 60건 중 통과 55건/);
  assert.equal(p.text('eTitle'), '오류 5건');
  assert.equal(p.text('rate'), '91.6%'); // 55/60 = 91.66…, 버림
});
test('오류 위치: 배열의 두 번째 항목을 정확히 고른다', () => {
  const p = page();
  const b = p.$('errTable').querySelectorAll('button').find((x) => x.textContent === '$.items[1].qty');
  b.click();
  const t = p.$('data').value, first = t.indexOf('"qty"'), second = t.indexOf('"qty"', first + 1);
  assert.equal(p.$('data').selectionStart, second);
  assert.equal(p.$('data').selectionEnd, second + 5);
});
test('경계: 오류가 1건이라도 100%로 올리지 않는다', () => {
  // 타입 1 + 정수 3,000개 검사 = 3,001건, 오류 1건 → 99.966…% → 99.9%
  const p = page(S([...Array(2999).fill(1), 'x']), S({ type: 'array', items: { type: 'integer' } }));
  assert.equal(p.text('rate'), '99.9%');
});
test('검사하지 못한 키워드가 있으면 통과라고 하지 않는다', () => {
  const p = page('{"a":"x"}', S({ type: 'object', properties: { a: { type: 'string', format: 'email' } } }));
  assert.match(p.text('notes'), /검사하지 않은 스키마 항목: \$\.a?.*format/);
  assert.doesNotMatch(p.text('errTable'), /모든 검사를 통과/);
  const q = page('{}', '{}');
  assert.equal(q.text('rate'), '—');
});
test('잘못된 스키마는 멈추거나 건너뛰지 않고 알린다', () => {
  for (const s of [{ required: 'a' }, { type: 'strng' }, { pattern: '(' }, { minLength: -1 }, 5]) {
    const p = page('"a"', S(s));
    assert.match(p.text('sErr'), /스키마 오류 1건/, S(s)); assert.equal(p.text('rate'), '—');
  }
});
test('enum은 키 순서를 따지지 않고, 상속 이름 필드도 정의되지 않은 필드로 잡는다', () => {
  assert.equal(page('{"b":1,"a":2}', S({ enum: [{ a: 2, b: 1 }] })).text('rate'), '100%');
  const p = page('{"constructor":1}', S({ additionalProperties: false, properties: {} }));
  assert.equal(p.text('eTitle'), '오류 1건');
});
test('문법 오류 위치와 겹친 키', () => {
  const p = page('{\n  "a": 1,\n}', '{}');
  assert.match(p.text('dErr'), /3행 1열 · 마지막 항목 뒤에 쉼표/);
  assert.match(page('{"a":1,"a":2}', '{"type":"object"}').text('notes'), /\$\.a 키가 겹쳐/);
  assert.equal(page('{"a":"<img src=x>"}', '{"properties":{"a":{"type":"integer"}}}').$('errTable').querySelectorAll('img').length, 0);
});
