import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';

const F = curated('air-quality-monthly-trend');
const half = [10, 10, 10, 10, 10, 10, 20, 20, 20, 20, 20, 20];
const reg = (id, name, o = {}) => ({ id, name, pm25: { cur: half, prev: Array(12).fill(16), bad: [3, 5] }, pm10: { cur: Array(12).fill(50), prev: Array(12).fill(50), bad: [7, 7] }, ...o });
const D = (...regions) => ({ data: () => ({ year: 2030, regions }) });

test('정상: 연평균·전년 비교·초과 월', () => {
  const p = open(F, D(reg('a', '갑')));
  // (10*6 + 20*6)/12 = 15.0, 전년 16.0 → -1.0 개선. 기준 15와 같으므로 0.0
  assert.match(p.text('big'), /15\.0㎍\/㎥▼ 1\.0 \(개선\) 2029년 16\.0국내 환경기준 연평균 15㎍\/㎥ 대비 0\.0/);
  assert.match(p.text('side'), /나쁨 이상 일수 · 20303일전년 5일 · ▼ 2일/);
  assert.match(p.text('side'), /기준 초과 월 · 20306\/12/); // 20인 달 6개만 15 초과
});
test('경계: 기준과 정확히 같은 값은 초과가 아니다', () => {
  const p = open(F, D(reg('a', '갑')));
  p.document.querySelector('[data-m="pm10"]').click();
  assert.match(p.text('side'), /기준 초과 월 · 20300\/12/); // 50은 50 초과가 아님
  assert.match(p.text('side'), /나쁨 이상 일수 · 20307일전년 7일과 같음/); // PM10 자체 자료
  assert.match(p.text('big'), /\(전년과 같음\)/);
  assert.equal(p.$('big').querySelectorAll('.over').length, 0);
});
test('경계: WHO 권고로 바꾸면 기준이 5로 바뀐다', () => {
  const p = open(F, D(reg('a', '갑')));
  p.set('std', 'who');
  assert.match(p.text('big'), /연평균 5㎍\/㎥ 대비 \+10\.0/); // 15-5
  assert.match(p.text('chartSub'), /2029년 12개월 → 2030년 12개월/); // 16도, 10과 20도 모두 5 초과
});
test('DATA를 바꾸면 순위·연도·목록이 따라온다', () => {
  const p = open(F, D(reg('a', '갑'), reg('b', '<b>을', { pm25: { cur: Array(12).fill(30), prev: Array(12).fill(30), bad: [0, 0] } })));
  assert.equal(p.text('bars'), '<b>을30.0갑15.0');
  assert.match(p.text('basis'), /2030 · 비교 2029/);
  p.set('region', 'b');
  assert.match(p.text('chartTitle'), /^<b>을 PM2\.5/);
});
test('법령 대조: 나쁨 구간의 상한과 환경기준의 근거 표시', () => {
  const p = open(F, D(reg('a', '갑')));
  // 에어코리아 예보등급표: 나쁨 PM10 81-150, PM2.5 36-75. 화면은 매우나쁨까지 합친다
  assert.match(p.text('src'), /나쁨 이상 일수일평균이 PM2\.5 36 이상 \/ PM10 81 이상인 날\. 예보등급 나쁨\(36~75 \/ 81~150\)과 그보다 높은 매우나쁨을 합침/);
  assert.match(p.document.body.textContent, /국내 환경기준은 환경정책기본법 시행령 별표 1 제1호\(대기\)의 값입니다/);
  assert.doesNotMatch(p.document.body.textContent, /확인하지 못/);
});
test('좌표: 끝 라벨 셋은 선 오른쪽에 있고 서로 겹치지 않는다', () => {
  // 연평균 15, 기준 15, 12월 15 또는 20: 세 라벨의 제자리가 겹치는 경우. 0이면 맨 아래로 몰린다
  for (const cur of [Array(12).fill(15), half, Array(12).fill(0), [...Array(11).fill(40), 15]]) for (const w of [350, 1100]) {
    const p = open(F, D(reg('a', '갑', { pm25: { cur, prev: Array(12).fill(16), bad: [0, 0] } })));
    p.$('trend').clientWidth = w;
    p.document.querySelector('[data-m="pm25"]').click();
    const svg = p.$('trend').querySelector('svg'), [, , W, H] = svg.attrs.viewBox.split(' ').map(Number);
    assert.equal(W, w);
    const end = Math.max(...svg.querySelectorAll('.ln').flatMap((l) => l.attrs.points.split(' ').map((q) => +q.split(',')[0])));
    const L = svg.querySelectorAll('.lab,.labthr,.labmean');
    assert.equal(L.length, 3);
    for (const t of L) {
      assert.ok(+t.attrs.x >= end + 4, '선과 라벨 사이');
      assert.ok(+t.attrs.x + 70 <= W, '오른쪽 넘침'); // "연평균 15.0" = 한글 3*12 + 빈칸 4 + 숫자 4*7 = 68px
      assert.ok(+t.attrs.y >= 12 && +t.attrs.y <= H - 20, '위아래 넘침'); // 달 이름은 H-8에 있다
    }
    const ys = L.map((t) => +t.attrs.y).sort((a, b) => a - b);
    assert.ok(ys[1] - ys[0] >= 14 && ys[2] - ys[1] >= 14, ys.join()); // 12px 글자
  }
});
