import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
// 화면의 입력 칸에 넣고 출력 칸을 읽는다
const yaml = (s) => { const p = open(curated('yaml-toml-converter')); p.set('src', s); return p; };
const toml = (s) => { const p = open(curated('yaml-toml-converter')); p.click('clear'); p.click('swap'); p.set('src', s); assert.equal(p.text('inFmt'), 'TOML'); return p; };
const out = (p) => p.$('out').value;

test('정상: 중첩 맵과 목록', () => {
  const p = yaml('# 머리말\n\nserver:\n  port: 8080 # 내부\n  tags: [a, "1"]\njobs:\n  - name: x\n    n: 1\n');
  assert.equal(out(p), '# 머리말\n\n[server]\nport = 8080 # 내부\ntags = ["a", "1"]\n\n[[jobs]]\nname = "x"\nn = 1\n');
  assert.match(p.text('round'), /값이 모두 같습니다/);
});
test('블록 문자열 끝 줄바꿈: |+는 있는 만큼만, |는 하나', () => {
  assert.equal(out(yaml('message: |+\n  ready\n')), 'message = """\nready\n"""\n');
  assert.equal(out(yaml('message: |+\n  ready\n\n')), 'message = """\nready\n\n"""\n');
  assert.equal(out(yaml('message: |\n  ready\n\n\n')), 'message = """\nready\n"""\n');
});
test('경계: 64비트 정수 최댓값은 받고 하나 크면 오류', () => {
  assert.equal(out(toml('limit = 9223372036854775807')), 'limit: 9223372036854775807\n'); // 2^63-1
  const p = toml('limit = 9223372036854775808');
  assert.equal(out(p), ''); assert.equal(p.text('count'), '오류 1건'); assert.equal(p.text('round'), '');
});
test('007은 십진 정수 7, 따옴표가 있으면 글자', () => {
  assert.equal(out(yaml('workers: 007')), 'workers = 7\n');
  assert.equal(out(yaml('workers: "007"')), 'workers = "007"\n');
});
test('경계: 윤초는 UTC 23:59:60에만, 윤일은 윤년에만', () => {
  assert.equal(toml('t = 2026-12-31T12:34:60Z').text('count'), '오류 1건');
  assert.equal(toml('t = 2026-12-31T23:59:60Z').text('count'), '오류 0건');
  assert.equal(toml('t = 2027-01-01T08:59:60+09:00').text('count'), '오류 0건'); // 9시간 빼면 23:59:60Z
  assert.equal(toml('t = 2028-02-29').text('count'), '오류 0건');
  assert.equal(toml('t = 2026-02-29').text('count'), '오류 1건');
});
test('여러 줄 평문은 공백으로 접는다', () => {
  assert.equal(out(yaml('message: closing batch\n  runs every night\n')), 'message = "closing batch runs every night"\n');
  assert.equal(yaml('host: a\n   port: 80\n').text('count'), '오류 1건'); // 키처럼 보이면 들여쓰기 오류로 둔다
});
test('블록보다 얕은 주석은 블록을 끝낸다', () => {
  assert.equal(out(yaml('message: |\n  ready\n # status\nactive: true\n')), 'message = """\nready\n"""\n# status\nactive = true\n');
});
test('인라인 맵의 병합 키는 오류', () => {
  const p = yaml('server: {<<: {port: 8080}}');
  assert.equal(p.text('count'), '오류 1건'); assert.match(p.text('log'), /1번 줄.*병합 키/); assert.equal(out(p), '');
});
test('인라인 목록의 주석을 같은 항목에 옮긴다', () => {
  assert.equal(out(yaml('items: [\n  one, # first entry\n  two\n]\n')), 'items = [\n  "one", # first entry\n  "two",\n]\n');
});
test('YAML 출력 4칸은 배열 항목의 키에도 적용된다', () => {
  const p = toml('jobs = [{name = "daily", retry = 3}]'); p.set('optStep', '4');
  assert.equal(out(p), 'jobs:\n    -   name: daily\n        retry: 3\n'); // 4칸 + 다음 단계 8칸
  assert.match(p.text('round'), /모두 같습니다/);
});
test('입력은 태그로 실행되지 않는다', () => {
  const p = yaml('a: 1\n<img src=x>'); assert.equal(p.$('log').querySelectorAll('img').length, 0); assert.equal(p.text('count'), '오류 1건');
});

// 2차: RFC 3339 부록 D 대조 결과
test('경계: 윤초는 UTC로 그 달 말일일 때만 받는다', () => {
  const n = (v) => toml('t = ' + v).text('count');
  assert.equal(n('2026-12-24T23:59:60Z'), '오류 1건');      // 말일이 아님
  assert.equal(n('2026-06-30T23:59:60Z'), '오류 0건');
  assert.equal(n('1990-12-31T15:59:60-08:00'), '오류 0건');  // 15:59 + 8시간 = 23:59 UTC, 12월 31일
  assert.equal(n('2026-12-31T08:59:60+09:00'), '오류 1건');  // 9시간 빼면 12월 30일 23:59:60Z
  assert.equal(n('2028-02-28T23:59:60Z'), '오류 1건');      // 윤년 2월의 말일은 29일
  assert.equal(n('2028-02-29T23:59:60Z'), '오류 0건');
});
test('받은 윤초는 시행 여부를 확인하지 못했다고 알린다', () => {
  assert.match(toml('t = 2026-12-31T23:59:60Z').text('log'), /실제로 시행됐는지는 확인하지 못/);
  assert.match(toml('t = 2026-12-31T12:34:60').text('log'), /확인하지 못/); // 시간대가 없는 60초
  assert.match(yaml('t: 2026-12-31T23:59:60Z').text('log'), /확인하지 못/);
  assert.doesNotMatch(toml('t = 2026-12-31T23:59:59Z').text('log'), /윤초/);
});
test('64비트 범위는 도구의 제한, 앞자리 0은 코어 스키마 기준이라고 적는다', () => {
  assert.match(toml('a = 9223372036854775808').text('log'), /이 도구가 받지 않습니다/);
  assert.match(yaml('a: 007').text('log'), /코어 스키마.*다른 도구는 다르게/);
});
