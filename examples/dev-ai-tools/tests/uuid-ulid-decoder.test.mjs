import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = (t) => { const p = open(curated('uuid-ulid-decoder')); if (t !== undefined) p.set('src', t); return p; };
const cells = (p, i) => p.$('rows').querySelectorAll('tr')[i].children.map((c) => c.textContent);

test('정상: UUID v7과 v1의 시각', () => {
  // 0x017f22e279b0 = 1,645,557,742,000 ms = 2022-02-22 19:22:22 UTC → +9시간 = 02-23 04:22:22
  const p = page('017f22e2-79b0-7cc3-98c4-dc0c0c07398f\nc232ab00-9414-11ec-b3c8-9f6bdeced846');
  assert.equal(cells(p, 0)[3], '2022-02-23 04:22:22.000');
  // RFC 9562 부록의 같은 시각을 v1으로 적은 값
  assert.equal(cells(p, 1)[3], '2022-02-23 04:22:22.0000000');
  assert.equal(p.text('big'), '2022-02-23 04:22:22.000');
});
test('경계: ULID 첫 글자 7까지, 8부터는 128비트 초과', () => {
  // 7ZZZZZZZZZ = 2^48-1 = 281,474,976,710,655 ms = 10889-08-02 05:31:50.655 UTC → KST 14:31:50.655
  const p = page('7ZZZZZZZZZZZZZZZZZZZZZZZZZ\n80000000000000000000000000\n00000000000000000000000000');
  assert.equal(cells(p, 0)[3], '10889-08-02 14:31:50.655');
  assert.match(cells(p, 1)[6], /128비트 초과/);
  assert.equal(cells(p, 2)[3], '1970-01-01 09:00:00.000');
});
test('경계: 밀리초가 같아도 100나노초 차이로 순위를 가른다', () => {
  // 시각 하위 …00과 …01은 100나노초 차이
  const p = page('c232ab01-9414-11ec-b3c8-9f6bdeced846\nc232ab00-9414-11ec-b3c8-9f6bdeced846');
  assert.deepEqual([cells(p, 0)[5], cells(p, 1)[5]], ['2', '1']);
});
test('중복과 오류 줄, I·L·O 보정', () => {
  const p = page('01ARZ3NDEKTSV4RRFFQ69G5FAV\n01arz3ndektsv4rrffq69g5fav\nO1ARZ3NDEKTSV4RRFFQ69G5FAV\nhello');
  assert.match(p.text('psum'), /4줄 중 3줄 읽음, 오류 1줄, ▲ 중복 1종 3줄/);
  p.check('fix', false);
  assert.match(cells(p, 2)[6], /1번째 글자 O/);
});
test('생성: 개수와 형식, 잘못된 개수는 직전 목록 유지', () => {
  const p = page(); p.set('n', '100');
  const ids = p.$('list').querySelectorAll('.id').map((b) => b.textContent);
  assert.equal(new Set(ids).size, 100);
  assert.ok(ids.every((x) => /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/.test(x)));
  assert.deepEqual([...ids].sort(), ids);
  p.set('n', '1001');
  assert.match(p.text('nerr'), /직전 100개 그대로/); assert.match(p.text('gsum'), /^100개/);
});
test('CSV는 수식으로 시작하는 칸을 막고 태그는 글자로 보인다', () => {
  const p = page('=1+1\n<img src=x>'); p.click('csv');
  assert.match(p.blobs.at(-1), /"'=1\+1"/);
  assert.equal(p.$('rows').querySelectorAll('img').length, 0);
});

// 2차: RFC 9562 4.2절 대조 결과
test('경계: v2는 시각을 읽지 않고 이유를 적는다', () => {
  const p = page('000003e8-9414-21ec-b300-9f6bdeced846');
  assert.equal(cells(p, 0)[2], 'UUID v2'); assert.equal(cells(p, 0)[3], '시각 없음');
  assert.match(p.text('bigsub'), /RFC 9562가 번호만 배정/);
});
