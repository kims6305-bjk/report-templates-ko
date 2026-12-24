import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';

const F = curated('river-bod-algae-season');
const Y = (v) => Array(12).fill(v);
const D = (bods, day = 1) => ({ data: () => ({ firstYear: 2028, reaches: bods.map((_, i) => '구간' + (i + 1)),
  rivers: [{ id: 'r', name: '가상천', bod: bods.map((b) => b.map((v) => (Array.isArray(v) ? v : Y(v)))), algae: bods.map((b) => b.map(() => Y(day))) }] }) });

test('정상: 평균 BOD·등급·일수·추세', () => {
  const p = open(F, D([[1, 2, 3.1], [1, 2, 3.1]]));
  assert.match(p.text('facts'), /3\.1 mg\/L 보통/); // 3 초과 5 이하
  assert.match(p.text('facts'), /▲ 1\.1 나빠짐/); // 3.1-2.0
  assert.equal(p.text('hero'), '24일'); // 하루씩 12달 * 2구간
  assert.match(p.text('verdict'), /네 계절 모두 올랐습니다. 수질이 나빠지는 추세로 보입니다/);
  assert.match(p.text('split'), /\+1\.05 mg\/L/); // (3.1-1)/2
  assert.match(p.document.body.textContent, /놓칠 수 있습니다. 사람이 연도별 값을 확인하세요/);
});
test('경계: 등급 상한과 같은 값은 그 등급에 든다', () => {
  // 상한 1, 2, 3, 5, 8, 10
  const p = open(F, D([1, 1.1, 2, 3, 5, 8, 10, 10.1].map((v) => [v, v, v])));
  const g = p.$('band').children.map((b) => b.querySelector('.gr').textContent);
  assert.deepEqual(g, ['매우 좋음', '좋음', '좋음', '약간 좋음', '보통', '약간 나쁨', '나쁨', '매우 나쁨']);
});
test('경계: 연 0.05는 변화, 0.03은 제자리. 두 해뿐이면 판단하지 않는다', () => {
  assert.match(open(F, D([[1, 1, 1.1]])).text('verdict'), /나빠지는 추세/); // 기울기 (1.1-1)/2 = 0.05
  // 계절마다 한 달만 0.2 올리면 평균 0.0667 상승, 기울기 0.033 → 제자리
  const one = Y(1).map((v, i) => (i % 3 ? v : 1.2));
  const p = open(F, D([[1, 1, one]]));
  assert.match(p.text('verdict'), /네 계절 모두 BOD가 제자리/);
  p.set('from', '2029');
  assert.match(p.text('verdict'), /판단을 미룹니다/);
});
test('경계: 겨울은 전년 12월~2월 세 칸이고, 한 계절만 오르면 계절 요인', () => {
  const winter = [4, 4, 4, ...Array(9).fill(1)];
  const p = open(F, D([[1, 1, winter]]));
  assert.match(p.text('verdict'), /겨울에만 올랐습니다.*계절 요인으로 보입니다/);
  const w = p.document.querySelectorAll('input').find((e) => e.value === '0');
  w.checked = true; w.dispatch('change');
  assert.match(p.text('facts'), /4\.0 mg\/L/);
  assert.equal(p.text('hero'), '3일');
});
test('DATA를 바꾸면 구간 수·연도·동률 표시가 따라온다', () => {
  const p = open(F, D([[2, 2, 2], [2, 2, 2], [2, 2, 2]], 2));
  assert.match(p.text('heroNote'), /^3개 구간/);
  assert.match(p.text('facts'), /구간1·구간2·구간3 24일/); // 2일*12달
  assert.match(p.text('chartT'), /2028~2030년/);
  assert.match(p.text('tbl'), /합계좋음좋음2\.0변동 없음72일/); // 24*3
});
test('법령 대조: 별표 근거와 상수원 구간을 적는다', () => {
  const t = open(F).document.querySelector('main').textContent;
  assert.match(t, /등급 상한은 별표 1 제3호의 값/); assert.match(t, /근거는 물환경보전법 시행령 별표 3입니다/); assert.doesNotMatch(t, /확인하지 못/);
  assert.match(t, /상수원 구간 ‘관심’ 단계/);
  assert.match(t, /2회 연속 기준 이상일 때/);
});
