import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = (t) => { const p = open(curated('prompt-template-filler')); if (t !== undefined) p.set('tpl', t); return p; };
const copy = (p) => { let got; p.document.execCommand = () => { got = p.document.body.children.at(-1).value; return true; }; p.click('copy'); return got; };

test('정상: 변수 세기와 완성본', () => {
  const p = page('{{이름}}님, {{ 이름 }}의 {{날짜}} 일정');
  assert.equal(p.text('miss'), '2'); assert.equal(p.text('total'), '2개');
  p.set('v0', '가온'); p.set('v1', '1일');
  assert.equal(p.text('miss'), '0');
  assert.equal(copy(p), '가온님, 가온의 1일 일정');
  assert.match(p.text('msg'), /완성된 글입니다/);
});
test('경계: 닫는 중괄호가 빠지면 완성이라고 하지 않는다', () => {
  const p = page('납품처: {{납품처}');
  assert.equal(copy(p), '납품처: {{납품처}');
  assert.match(p.text('msg'), /아직 완성본이 아닙니다/); assert.doesNotMatch(p.text('msg'), /완성된 글입니다/);
  assert.equal(page('첫 줄\n납품처: {납품처}}').text('brace').slice(0, 5), '2번째 줄');
});
test('경계: 중첩 JSON의 }}는 경고하지 않는다', () => {
  assert.equal(page('다음 JSON 형식으로 답해 줘.\n{"결과":{"상태":"완료"}}').$('brace').hidden, true);
  assert.equal(page('{"a":{"b":{"c":"{{값}}"}}}').$('brace').hidden, true);
  assert.equal(page('{"a":1}}').$('brace').hidden, false);
});
test('줄바꿈만 선택하면 지우지 않고 거부한다', () => {
  const p = page('요청\n\n조건'); p.$('tpl').setSelectionRange(2, 4); p.click('wrap');
  assert.equal(p.$('tpl').value, '요청\n\n조건'); assert.match(p.text('msg'), /선택해 주세요/);
  p.$('tpl').setSelectionRange(4, 6); p.click('wrap');
  assert.equal(p.$('tpl').value, '요청\n\n{{조건}}');
});
test('복사가 막히면 정상 복사와 같은 글을 보여 준다', () => {
  const p = page('안녕하세요, {{거래처}} 담당자님.'); p.click('copy');
  assert.equal(p.$('manual').hidden, false);
  assert.equal(p.$('manual').value, '안녕하세요, {{거래처}} 담당자님.');
});
test('개인정보 경고와 태그 입력', () => {
  const p = page('{{a}}'); p.set('v0', '010-1234-5678'); assert.match(p.text('w0'), /휴대전화 번호/);
  p.set('v0', '<img src=x>'); assert.equal(p.$('lines').querySelectorAll('img').length, 0);
  assert.match(p.document.querySelector('.ban').textContent, /놓칠 수 있습니다.*사람이 확인/);
});
