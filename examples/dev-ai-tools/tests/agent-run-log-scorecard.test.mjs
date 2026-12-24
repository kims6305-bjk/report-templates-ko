import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { open, openHtml, curated } from './dom.mjs';
const page = () => open(curated('agent-run-log-scorecard'));
const put = (p, t) => { p.set('raw', t); p.click('btnParse'); };

test('정상: 가상 데이터 20건', () => {
  const p = page();
  // 성공 11, 부분성공 3, 실패 6. 11/20 = 55%
  assert.equal(p.text('rate'), '55%');
  assert.equal(p.text('cSucc'), '11건'); assert.equal(p.text('cPart'), '3건'); assert.equal(p.text('cFail'), '6건');
  // 소요시간 합 4,815초 / 20 = 240.75 → 241초 = 4분 01초
  assert.equal(p.text('avg'), '4분 01초');
  // 유형: 도구 2, 권한 2, 데이터 3, 지시 2 = 9 = 부분성공 3 + 실패 6
  const cnt = p.$('types').querySelectorAll('.cnt').map((e) => parseInt(e.textContent, 10));
  assert.deepEqual(cnt, [2, 2, 3, 2]);
  assert.equal(p.text('srcTag'), '가상 데이터');
});
test('잘못된 소요시간은 일부만 읽지 않고 줄을 빼며 이유를 알린다', () => {
  const p = page();
  put(p, '가\t성공\t1만2천\n나\t성공\t-5\n다\t성공\t1:75\n라\t실패\t10\t도구');
  assert.equal(p.text('fTotal'), '1');          // 라만 남는다
  assert.equal(p.text('rate'), '0%');
  assert.equal(p.text('avg'), '10초');
  assert.match(p.text('msg'), /3줄은 읽지 못해/);
  assert.match(p.text('msg'), /1번 줄: 소요시간을 읽을 수 없습니다: 1만2천/);
  assert.match(p.text('msg'), /2번 줄: 소요시간이 음수입니다/);
});
test('경계: 쉼표 구분에 1,200이 섞이면 1초로 읽지 않는다', () => {
  const p = page();
  put(p, '가,성공,1,200\n나,성공,1분 30초');
  assert.equal(p.text('fTotal'), '1');
  assert.equal(p.text('avg'), '1분 30초');
  assert.match(p.text('msg'), /천 단위 쉼표/);
});
test('경계: 빈 시간은 평균에서만 빠지고, 0건이면 비율이 없다', () => {
  const p = page();
  put(p, '가\t성공\t100\n나\t성공');
  assert.equal(p.text('avg'), '1분 40초');       // 100초, 1건 기준
  assert.match(p.text('avgN'), /1건 기준/);
  p.click('btnClear');
  assert.equal(p.text('rate'), '–%');
});
test('붙여넣은 글자는 태그로 실행되지 않고, 모르는 유형은 알린다', () => {
  const p = page();
  put(p, '<img src=x onerror=1>\t실패\t3\t<b>통신</b>');
  assert.equal(p.$('tbody').querySelectorAll('img').length, 0);
  assert.equal(p.$('msg').querySelectorAll('b').length, 0);
  assert.match(p.text('msg'), /모르는 실패유형/);
  assert.match(p.text('untagNote'), /미지정 1건/);
  assert.equal(p.text('srcTag'), '직접 입력');
});
test('DATA만 바꾸면 표·막대·요약이 따라온다', () => {
  const html = readFileSync(curated('agent-run-log-scorecard'), 'utf8');
  const a = html.indexOf('const DATA=['), b = html.indexOf('\n];', a) + 3;
  assert.ok(a > 0 && b > a);
  const p = openHtml(html.slice(0, a) + "const DATA=[['갑','성공',60],['을','실패',120,'지시'],['병','성공',30],['정','성공',30]];" + html.slice(b));
  assert.equal(p.text('rate'), '75%');           // 3/4
  assert.equal(p.text('avg'), '1분 00초');        // 240/4 = 60
  assert.equal(p.$('tbody').querySelectorAll('tr').length, 4);
  assert.match(p.text('types'), /지시.*1건 · 100%.*을/);
});
